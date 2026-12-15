import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(root, 'JS/Frontend/auth.js'), 'utf8');
function extract(startMarker, endMarker) {
    const start = source.indexOf(startMarker), end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, 'CambiÃ³ un marcador de sincronizaciÃ³n auditado.');
    assert.equal(source.indexOf(startMarker, start + startMarker.length), -1, 'Marcador duplicado: ' + startMarker);
    return source.slice(start, end);
}
const syncCode = [
    extract('async function applyCatalogBroadcastDelta_(', 'async function handleCatalogSyncMessage_('),
    extract('async function handleCatalogSyncMessage_(', 'function ensureCatalogSyncChannel_('),
    extract('function ensureCatalogSyncChannel_(', 'function ensureCatalogPollListeners_()')
].join('\n');

function snapshot() {
    return {
        cortes: [{ id: 'c1', categoria: 'Sedan' }],
        tutoriales: [{ ID: 't1', title: 'Base' }], relay: [{ ID: 'r1' }], logos: [{ id: 'l1' }],
        cortesPhysical: [{ id: 'c1', image: 'old' }]
    };
}
function deltaMessage(overrides = {}) {
    return {
        type: 'catalog-updated', source: 'tab-B', userId: 'user-1', catalogChanged: true,
        deltaVersion: 1, previousCursor: 10, cursor: 11, revisions: [11],
        catalogChanges: [{ revision: 11, collection: 'cortes', operation: 'upsert', recordId: 'c1', snapshot: { id: 'c1', categoria: 'SUV' } }],
        physicalChanges: [{ revision: 11, operation: 'upsert', recordId: 'c1', snapshot: { id: 'c1', image: 'new' } }],
        ...overrides
    };
}
function makeBroadcastClass(channels) {
    return class MockBroadcastChannel {
        constructor(name) { this.name = name; this.listeners = {}; this.sent = []; channels.push(this); }
        addEventListener(type, callback) { this.listeners[type] = callback; }
        postMessage(message) { this.sent.push(message); }
    };
}
function createHarness({ broadcast = true } = {}) {
    const state = { currentUser: { ID: 'user-1' }, catalogData: snapshot(), generation: 5 };
    const channels = [], storage = new Map(), listeners = {}, counters = { silent: 0, invalidations: 0, marks: 0, pys: 0, pysCursor: null };
    let sessionActive = true, fallbackState = null;
    const offline = {
        isCompleteCatalogSnapshot: value => !!value && ['cortes','tutoriales','relay','logos'].every(key => Array.isArray(value[key])),
        applyCatalogChangesToSnapshot(previous, changes) {
            const next = JSON.parse(JSON.stringify(previous));
            for (const change of changes) {
                const key = change.collection, idKey = key === 'cortes' || key === 'logos' ? 'id' : 'ID';
                const index = next[key].findIndex(item => String(item[idKey]) === String(change.recordId));
                if (change.operation === 'delete') { if (index >= 0) next[key].splice(index, 1); }
                else if (index >= 0) next[key][index] = change.snapshot;
                else next[key].push(change.snapshot);
            }
            return { ­ëµªº*Şuö¥±ë'j›!¢ÙŞÆÖ¬Êw zĞšµ©h,§q+ZµêŞ¶êç}©em§$JÖ­yÊ&¥ªŞ	«Z–ˆªl†‹l•çí®(!¶·­º¹ájÀ¡jx°”6ËkŠx")^~