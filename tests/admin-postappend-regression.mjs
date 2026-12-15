import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(root, 'JS/Services/admin.js'), 'utf8');
function extract(source, startMarker, endMarker) {
    const start = source.indexOf(startMarker), end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, 'Cambió un marcador ADMIN auditado; revisar extracción antes de probar.');
    assert.equal(source.indexOf(startMarker, start + startMarker.length), -1, 'Marcador inicial duplicado: ' + startMarker);
    return source.slice(start, end);
}
const constantsBlock = extract(source, 'const ADMIN_VEHICLE_CONTRIBUTIONS_SHEET_NAME_', 'function handleResolveVehicleContributionCandidate_(');
const fieldUpdateBlock = extract(source, 'function appendAdminVehicleFieldUpdateLocked_(', 'function handleUpdateVehicleField(');
const resolveBlock = extract(source, 'function handleResolveVehicleContributionCandidate_(', 'function handleMigrateVehicleContributionsSchema(');
const headers = ['eventId','opId','vehicleId','operationHash','kind','payloadJson','actorId','actorName','createdAt','status','supersedesEventId'];

class MockSheet {
    constructor(rows = []) { this.rows = [headers.slice(), ...rows]; this.rangeCalls = []; this.appendMode = 'normal'; }
    getLastRow() { return this.rows.length; }
    getLastColumn() { return headers.length; }
    appendRow(row) {
        if (this.appendMode === 'none') return;
        if (this.appendMode === 'missing') { this.rows.push(['EV-OTHER','OP-OTHER','V9','hash','vehicle_update','{}','other','Other',new Date().toISOString(),'accepted','']); return; }
        if (this.appendMode === 'interleave') this.rows.push(['EV-INTERLEAVED','OP-OTHER','V9','hash','vehicle_update','{}','other','Other',new Date().toISOString(),'accepted','']);
        this.rows.push(row.slice());
    }
    getRange(firstRow, firstColumn, numRows, numColumns) {
        this.rangeCalls.push({ firstRow, firstColumn, numRows, numColumns });
        const sheet = this;
        const read = () => sheet.rows.slice(firstRow - 1, firstRow - 1 + numRows).map(row => row.slice(firstColumn - 1, firstColumn - 1 + numColumns));
        return { getValues: () => read(), getDisplayValues: () => read().map(row => row.map(value => String(value == null ? '' : value))) };
    }
}
function createHarness(rows = []) {
    const sheet = new MockSheet(rows); let uuid = 0, flushes = 0, materializations = 0, inventorySyncs = 0;
    const spreadsheet = { getSheetByName: name => name === 'AportesVehiculo' ? sheet : null };
    const context = {
        Utilities: {
            DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
            getUuid: () => 'uuid' + (++uuid),
            computeDigest: (algorithm, value) => {
                assert.equal(algorithm, 'SHA_256');
                const bytes = Array.isArray(value) ? value.map(v => (Number(v) + 256) % 256) : Buffer.from(String(value), 'utf8');
                return Array.from(createHash('sha256').update(Buffer.from(bytes)).digest(), byte => byte > 127 ? byte - 256 : byte);
            }
        },
        SpreadsheetApp: { flush: () => { flushes++; } },
        Buffer
    };
    vm.runInNewContext(constantsBlock + '\n' + fieldUpdateBlock + '\n' + resolveBlock, context, { filename: 'ADMIN-postappend-audited-blocks.js' });
    context.getSpreadsheet = () => spreadsheet;
    context.materializeAdminVehicleFieldUpdateInCortes_ = () => { materializations++; return { verified: true, superseded: false, rowIndex: 7, currentEventId: '' }; };
    context.withReplacedImagesSchemaLock_ = callback => callback();
    context.syncContributionCandidateImageInventory_ = () => { inventorySyncs++; };
    return { api: context, sheet, getFlushes: () => flushes, getMaterializations: () => materializations, getInventorySyncs: () => inventorySyncs };
}
function existingEvent() {
    return ['EV-EXISTING-12345678','OP-EXISTING','V2','hash','vehicle_update',JSON.stringify({fieldName:'modelo',value:'Old'}),
        'user-old','Old User',new Date().toISOString(),'accepted',''];
}
function candidateEvent() {
    return ['EV-CANDIDATE-12345','OP-CANDIDATE','V1','hash','cut',JSON.stringify({id:'V1',fieldName:'modelo',value:'Civic'}),
        'contributor','Contributor',new Date().toISOString(),'review',''];
}
const modal = { userId: 'admin-1', fullName: 'Admin' };

 test('ADMIN field update: append verifica el eventId en el intervalo nuevo, incluso con filas intercaladas', () => {
    const h = createHarness([existingEvent()]); h.sheet.appendMode = 'interleave';
    const result = h.api.appendAdminVehicleFieldUpdateLocked_('V1','modelo','Civic','Old','EV-SOURCE-12345678',modal);
    assert.equal(result.status, 'success'); assert.equal(result.duplicate, false);
    assert.equal(result.materializedInCortes, true); assert.equal(result.eventId, 'EV-uuid1');
    const fullRead = h.sheet.rangeCalls.find(call => call.firstRow === 2 && call.numRows === 1 && call.numColumns === 11);
    assert.ok(fullRead, 'la lectura completa previa para idempotencia debe conservarse');
    const postAppend = h.sheet.rangeCalls.find(call => call.firstRow === 3 && call.numRows === 2 && call.numColumns === 11);
    assert.ok(postAppend, 'la confirmación posterior debe limitarse a las filas nuevas');
    assert.equal(h.getFlushes(), 1);
});

test('ADMIN field update: repetir el mismo opId devuelve duplicate sin anexar otra fila', () => {
    const h = createHarness([existingEvent()]);
    const args = ['V1','modelo','Civic','Old','EV-SOURCE-12345678',modal];
    const first = h.api.appendAdminVehicleFieldUpdateLocked_(...args);
    const rowCount = h.sheet.rows.length, flushes = h.getFlushes();
    const second = h.api.appendAdminVehicleFieldUpdateLocked_(...args);
    assert.equal(first.eventId, second.eventId); assert.equal(second.duplicate, true);
    assert.equal(h.sheet.rows.length, rowCount); assert.equal(h.getFlushes(), flushes);
    assert.equal(h.getMaterializations(), 2);
});

test('ADMIN field update: intervalo vacío o evento propio ausente falla cerrado', () => {
    const empty = createHarness([existingEvent()]); empty.sheet.appendMode = 'none';
    assert.throws(() => empty.api.appendAdminVehicleFieldUpdateLocked_('V1','modelo','Civic','Old','EV-SOURCE-12345678',modal), /intervalo anexado está vacío/);
    const missing = createHarness([existingEvent()]); missing.sheet.appendMode = 'missing';
    assert.throws(() => missing.api.appendAdminVehicleFieldUpdateLocked_('V1','modelo','Civic','Old','EV-SOURCE-12345678',modal), /No se pudo verificar/);
});

test('ADMIN resolution: append verifica el evento en el rango nuevo con intercalación concurrente', () => {
    const h = createHarness([candidateEvent()]); h.sheet.appendMode = 'interleave';
    const result = h.api.handleResolveVehicleContributionCandidate_({
        eventId: 'EV-CANDIDATE-12345', requestId: 'REQUEST-0000000001', decision: 'accept'
    }, { userId: 'admin-1', fullName: 'Admin' });
    assert.equal(result.status, 'success'); assert.equal(result.duplicate, false);
    assert.equal(result.supersedesEventId, 'EV-CANDIDATE-12345'); assert.equal(result.eventId, 'EV-uuid1');
    const postAppend = h.sheet.rangeCalls.find(call => call.firstRow === 3 && call.numRows === 2 && call.numColumns === 11);
    assert.ok(postAppend, 'la confirmación de resolución debe leer solo el intervalo añadido');
    assert.equal(h.getInventorySyncs(), 1);
});

test('ADMIN resolution: repetir requestId devuelve duplicate y no crea una segunda resolución', () => {
    const h = createHarness([candidateEvent()]);
    const payload = { eventId: 'EV-CANDIDATE-12345', requestId: 'REQUEST-0000000001', decision: 'accept' };
    const first = h.api.handleResolveVehicleContributionCandidate_(payload, { userId: 'admin-1', fullName: 'Admin' });
    const rowCount = h.sheet.rows.length, flushes = h.getFlushes();
    const second = h.api.handleResolveVehicleContributionCandidate_(payload, { userId: 'admin-1', fullName: 'Admin' });
    assert.equal(second.duplicate, true); assert.equal(second.eventId, first.eventId);
    assert.equal(h.sheet.rows.length, rowCount); assert.equal(h.getFlushes(), flushes);
    assert.equal(h.getInventorySyncs(), 2);
});

test('ADMIN resolution: intervalo vacío falla sin confirmar la resolución', () => {
    const h = createHarness([candidateEvent()]); h.sheet.appendMode = 'none';
    assert.throws(() => h.api.handleResolveVehicleContributionCandidate_({
        eventId: 'EV-CANDIDATE-12345', requestId: 'REQUEST-0000000001', decision: 'accept'
    }, { userId: 'admin-1', fullName: 'Admin' }), /intervalo anexado está vacío/);
});
