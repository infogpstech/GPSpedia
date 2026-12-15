import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(root, 'JS/Services/write.js'), 'utf8');
function extract(source, startMarker, endMarker) {
    const start = source.indexOf(startMarker), end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, 'Cambió un marcador de WRITE auditado; revisar extracción antes de probar.');
    assert.equal(source.indexOf(startMarker, start + startMarker.length), -1, 'Marcador inicial duplicado: ' + startMarker);
    return source.slice(start, end);
}
const journalBlock = extract(source, 'const IMAGE_UPLOAD_EVENTS_SHEET_NAME_', 'const IMAGE_UPLOAD_MAX_BYTES');
const leaseBlock = extract(source, 'function acquireWriteImageUploadOperationLease_(', 'function uploadImageToDriveWithShortLedgerLocks_(');

const headers = ['eventId','token','operationKey','folderId','mimeType','sizeBytes','contentHash','fileId','fileUrl','state','referencesJson','fileName','createdAt','lastError'];
class MockSheet {
    constructor() { this.rows = [headers.slice()]; this.rangeCalls = []; this.interleaveNextAppend = null; }
    getLastRow() { return this.rows.length; }
    getLastColumn() { return this.rows[0].length; }
    appendRow(row) {
        if (this.interleaveNextAppend) { this.rows.push(this.interleaveNextAppend); this.interleaveNextAppend = null; }
        this.rows.push(row.slice());
    }
    getRange(firstRow, firstColumn, numRows, numColumns) {
        this.rangeCalls.push({ firstRow, firstColumn, numRows, numColumns });
        const sheet = this;
        const read = () => sheet.rows.slice(firstRow - 1, firstRow - 1 + numRows).map(row => row.slice(firstColumn - 1, firstColumn - 1 + numColumns));
        return {
            getValues: () => read(),
            getDisplayValues: () => read().map(row => row.map(value => String(value == null ? '' : value))),
            createTextFinder(query) {
                let matchCase = false, matchEntireCell = false;
                return {
                    matchCase(value) { matchCase = value === true; return this; },
                    matchEntireCell(value) { matchEntireCell = value === true; return this; },
                    findAll() {
                        const found = [];
                        read().forEach((row, offset) => {
                            const cell = String(row[0] == null ? '' : row[0]), expected = String(query);
                            const left = matchCase ? cell : cell.toLowerCase(), right = matchCase ? expected : expected.toLowerCase();
                            if (matchEntireCell ? left === right : left.includes(right)) {
                                const rowIndex = firstRow + offset; found.push({ getRow: () => rowIndex });
                            }
                        });
                        return found;
                    }
                };
            }
        };
    }
}
function createHarness() {
    const sheet = new MockSheet(), properties = new Map();
    let uuid = 0, flushes = 0;
    const context = {
        Utilities: {
            DigestAlgorithm: { SHA_256: 'SHA_256' },
            getUuid: () => 'uuid-' + (++uuid),
            newBlob: value => ({ getBytes: () => Array.from(Buffer.from(String(value), 'utf8'), byte => byte > 127 ? byte - 256 : byte) }),
            computeDigest: (algorithm, data) => {
                assert.equal(algorithm, 'SHA_256');
                const bytes = Array.from(data, value => (Number(value) + 256) % 256);
                return Array.from(createHash('sha256').update(Buffer.from(bytes)).digest(), byte => byte > 127 ? byte - 256 : byte);
            }
        },
        SpreadsheetApp: { flush: () => { flushes++; } },
        PropertiesService: { getScriptProperties: () => ({
            getProperty: key => properties.has(key) ? properties.get(key) : null,
            setProperty: (key, value) => properties.set(key, String(value)),
            deleteProperty: key => properties.delete(key)
        }) },
        LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
        Logger: { log: () => {} },
        Buffer
    };
    vm.runInNewContext(journalBlock + '\n' + leaseBlock, context, { filename: 'WRITE-image-journal-audited-blocks.js' });
    return { api: context, sheet, properties, getFlushes: () => flushes };
}
function row({ eventId, token = 'token-1', operationKey = 'OP-1|V1|img', fileId = '', state = 'pending', folderId = 'folder-1', mimeType = 'image/png', sizeBytes = 3, contentHash = 'a'.repeat(64), referencesJson = '[]' } = {}) {
    return [eventId, token, operationKey, folderId, mimeType, sizeBytes, contentHash, fileId,
        fileId ? 'https://drive.google.com/uc?export=view&id=' + fileId : '', state, referencesJson, 'front.png', new Date().toISOString(), ''];
}

test('WRITE journal: append valida contrato y confirma UUID en rango nuevo con append concurrente', () => {
    const h = createHarness();
    h.sheet.interleaveNextAppend = row({ eventId: 'IE-external', token: 'external' });
    const result = h.api.appendImageUploadEvent_(h.sheet, {
        token: 'own-token', operationKey: 'OP-OWN|V1|img', folderId: 'folder-1', mimeType: 'image/png',
        sizeBytes: 3, contentHash: 'b'.repeat(64), state: 'reserved', fileName: 'front.png'
    });
    assert.equal(result.eventId, 'IE-uuid1'); assert.equal(result.rowIndex, 3);
    assert.deepEqual(h.sheet.rangeCalls.at(-1), { firstRow: 2, firstColumn: 1, numRows: 2, numColumns: 1 });
    assert.equal(h.getFlushes(), 1);
});

test('WRITE journal: rechaza eventos inválidos antes de escribir', () => {
    const h = createHarness();
    assert.throws(() => h.api.appendImageUploadEvent_(h.sheet, {
        token: '', operationKey: 'OP-1', folderId: 'folder-1', mimeType: 'text/plain',
        sizeBytes: 0, contentHash: 'bad', state: 'unknown'
    }), /contrato de integridad/);
    assert.equal(h.sheet.rows.length, 1); assert.equal(h.getFlushes(), 0);
});

test('WRITE journal: agrupa búsquedas contiguas y mantiene orden e índices exactos', () => {
    const h = createHarness();
    h.sheet.rows.push(row({ eventId: 'IE-2', token: 'wanted' }));
    h.sheet.rows.push(row({ eventId: 'IE-3', token: 'wanted' }));
    h.sheet.rows.push(row({ eventId: 'IE-4', token: 'other' }));
    h.sheet.rows.push(row({ eventId: 'IE-5', token: 'wanted' }));
    h.sheet.rows.push(row({ eventId: 'IE-6', token: 'wanted' }));
    h.sheet.rows.push(row({ eventId: 'IE-7', token: 'other' }));
    h.sheet.rows.push(row({ eventId: 'IE-8', token: 'wanted' }));
    const entries = h.api.readImageUploadEventsByToken_(h.sheet, 'wanted');
    assert.deepEqual(Array.from(entries, entry => entry.rowIndex), [2, 3, 5, 6, 8]);
    const blocks = h.sheet.rangeCalls.filter(call => call.firstColumn === 1 && call.numColumns === 14);
    assert.deepEqual(blocks.map(({ firstRow, numRows }) => [firstRow, numRows]), [[2, 2], [5, 2], [8, 1]]);
});

test('WRITE journal: la proyección acepta linked y pone en revisión identidades/fileId incompatibles', () => {
    const h = createHarness();
    const projection = h.api.projectImageUploadEvents_([
        { values: row({ eventId: 'IE-1', state: 'reserved' }) },
        { values: row({ eventId: 'IE-2', fileId: 'file-1', state: 'pending' }) },
        { values: row({ eventId: 'IE-3', fileId: 'file-1', state: 'linked', referencesJson: '["ref-1"]' }) }
    ]);
    assert.equal(projection.state, 'linked'); assert.equal(projection.fileId, 'file-1');
    assert.equal(projection.referencesJson, '["ref-1"]');
    const duplicate = h.api.projectImageUploadEvents_([
        { values: row({ eventId: 'IE-4', fileId: 'file-1' }) }, { values: row({ eventId: 'IE-5', fileId: 'file-2' }) }
    ]);
    assert.equal(duplicate.state, 'requires_review'); assert.equal(duplicate.fileId, '');
    const conflict = h.api.projectImageUploadEvents_([
        { values: row({ eventId: 'IE-6', fileId: 'file-1' }) }, { values: row({ eventId: 'IE-7', operationKey: 'OTHER', fileId: 'file-1' }) }
    ]);
    assert.equal(conflict.state, 'requires_review');
});

test('WRITE journal: la lease impide duplicar una operación y libera solo al propietario', () => {
    const h = createHarness(), opKey = 'OP-LEASE|V1|img';
    const lease = h.api.acquireWriteImageUploadOperationLease_(opKey);
    assert.throws(() => h.api.acquireWriteImageUploadOperationLease_(opKey), error => error.code === 'IMAGE_UPLOAD_IN_PROGRESS');
    const foreignLease = { propertyKey: lease.propertyKey, owner: 'another-owner' };
    h.api.releaseWriteImageUploadOperationLease_(foreignLease);
    assert.ok(h.properties.has(lease.propertyKey), 'un propietario ajeno no puede liberar la lease');
    h.api.releaseWriteImageUploadOperationLease_(lease);
    assert.equal(h.properties.has(lease.propertyKey), false);
    const next = h.api.acquireWriteImageUploadOperationLease_(opKey);
    assert.ok(next.owner); h.api.releaseWriteImageUploadOperationLease_(next);
});
