import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
async function loadSource(path) {
    const source = await readFile(resolve(root, path), 'utf8');
    const encoded = Buffer.from(source, 'utf8').toString('base64');
    return import(`data:text/javascript;base64,${encoded}`);
}
const catalogRequest = await loadSource('JS/Frontend/catalogRequest.js');
const telemetry = await loadSource('JS/Frontend/serviceTelemetry.js');
const invalidation = await loadSource('JS/Frontend/sessionCacheInvalidation.js');

test('CATALOG: resuelve en el primer intento y registra un único intento exitoso', async () => {
    let calls = 0; const attempts = [];
    const result = await catalogRequest.runCatalogRequestWithRetry(async () => { calls++; return { status: 200, data: 'ok' }; }, {
        retries: 2, timeoutMs: 500, baseDelayMs: 0, onAttempt: event => attempts.push(event)
    });
    assert.equal(result.status, 200); assert.equal(calls, 1);
    assert.equal(attempts.length, 1); assert.equal(attempts[0].outcome, 'success');
});

test('CATALOG: reintenta 503 una vez y conserva el orden de intentos', async () => {
    let calls = 0; const attempts = [];
    const result = await catalogRequest.runCatalogRequestWithRetry(async () => {
        calls++; if (calls === 1) { const error = new Error('unavailable'); error.status = 503; throw error; }
        return { status: 200 };
    }, { retries: 1, timeoutMs: 500, baseDelayMs: 0, onAttempt: event => attempts.push(event) });
    assert.equal(result.status, 200); assert.equal(calls, 2);
    assert.deepEqual(attempts.map(x => [x.attempt, x.outcome]), [[1, 'error'], [2, 'success']]);
});

test('CATALOG: no reintenta 400 y respeta el límite máximo de tres reintentos', async () => {
    let calls = 0;
    await assert.rejects(catalogRequest.runCatalogRequestWithRetry(async () => {
        calls++; const error = new Error('bad request'); error.status = 400; throw error;
    }, { retries: 3, timeoutMs: 500, baseDelayMs: 0 }), /bad request/);
    assert.equal(calls, 1);
    calls = 0;
    await assert.rejects(catalogRequest.runCatalogRequestWithRetry(async () => {
        calls++; const error = new Error('unavailable'); error.status = 503; throw error;
    }, { retries: 99, timeoutMs: 500, baseDelayMs: 0 }), /unavailable/);
    assert.equal(calls, 4);
});

test('CATALOG: timeout aborta el transporte y permite un reintento recuperable', async () => {
    let calls = 0; const attempts = []; let firstSignalAborted = false;
    const result = await catalogRequest.runCatalogRequestWithRetry(signal => {
        calls++;
        if (calls === 1) return new Promise((resolve, reject) => signal.addEventListener('abort', () => {
            firstSignalAborted = true; const error = new Error('transport aborted'); error.name = 'AbortError'; reject(error);
        }, { once: true }));
        return Promise.resolve({ status: 200 });
    }, { retries: 1, timeoutMs: 15, baseDelayMs: 0, onAttempt: event => attempts.push(event) });
    assert.equal(result.status, 200); assert.equal(calls, 2); assert.equal(firstSignalAborted, true);
    assert.equal(attempts[0].outcome, 'error'); assert.equal(attempts[1].outcome, 'success');
});

test('CATALOG: una cancelación externa no genera un reintento', async () => {
    const controller = new AbortController(); controller.abort(); let calls = 0;
    await assert.rejects(catalogRequest.runCatalogRequestWithRetry(async () => { calls++; return { status: 200 }; }, {
        signal: controller.signal, retries: 3, timeoutMs: 500, baseDelayMs: 0
    }), error => error.name === 'AbortError');
    assert.equal(calls, 0);
});

test('telemetría: separa operaciones lógicas de intentos HTTP y no conserva payload/token', () => {
    const now = Date.now();
    telemetry.recordBrowserServiceTraffic({ service: 'CATALOG', action: 'getCatalogData', requestType: 'logical', outcome: 'success', durationMs: 80, timestamp: now, requestBytes: 20, responseBytes: 200, payload: { secret: true }, token: 'private' });
    telemetry.recordBrowserServiceTraffic({ service: 'CATALOG', action: 'getCatalogData', requestType: 'http_attempt', attempt: 1, outcome: 'error', durationMs: 30, timestamp: now, httpStatus: 503, token: 'private' });
    telemetry.recordBrowserServiceTraffic({ service: 'CATALOG', action: 'getCatalogData', requestType: 'http_attempt', attempt: 2, outcome: 'success', durationMs: 50, timestamp: now, httpStatus: 200 });
    const snapshot = telemetry.getBrowserServiceTrafficSnapshot('catalog', { now, deviceType: 'mobile' });
    assert.equal(snapshot.metrics.requests, 1); assert.equal(snapshot.metrics.successes, 1);
    assert.equal(snapshot.metrics.httpAttempts, 2); assert.equal(snapshot.metrics.httpAttemptErrors, 1);
    assert.equal(snapshot.metrics.averageDurationMs, 80); assert.equal(snapshot.metrics.averageHttpAttemptDurationMs, 40);
    assert.equal(snapshot.events.some(event => 'token' in event || 'payload' in event), false);
});

test('telemetría: descarta servicio inválido, limita historial a 200 muestras y recorta buckets antiguos', () => {
    const now = Date.now();
    assert.equal(telemetry.recordBrowserServiceTraffic({ service: 'UNKNOWN', timestamp: now }), null);
    for (let i = 0; i < 205; i++) telemetry.recordBrowserServiceTraffic({ service: 'UTILITIES', timestamp: now, durationMs: i, outcome: 'success' });
    const recent = telemetry.getBrowserServiceTrafficSnapshot('UTILITIES', { now });
    assert.equal(recent.metrics.requests, 205); assert.equal(recent.metrics.percentileSampleCount, 200);
    assert.equal(recent.events.length, 200);
    telemetry.recordBrowserServiceTraffic({ service: 'FEEDBACK', timestamp: now - 26 * 60 * 60 * 1000, durationMs: 1 });
    telemetry.recordBrowserServiceTraffic({ service: 'FEEDBACK', timestamp: now, durationMs: 2 });
    const fresh = telemetry.getBrowserServiceTrafficSnapshot('FEEDBACK', { now });
    assert.equal(fresh.metrics.requests, 1);
});

test('invalidación: no hace llamadas cuando no hay claves y señala dependencias ausentes', async () => {
    let calls = 0;
    const notRequired = await invalidation.invalidateSessionActorCaches({ sessionCacheKeys: { userId: 'u1', shared: [], catalog: [] }, routeAction: () => calls++, routeActionWithRetry: () => calls++ });
    assert.equal(notRequired.status, 'not_required'); assert.equal(calls, 0);
    const partial = await invalidation.invalidateSessionActorCaches({ sessionCacheKeys: { userId: 'u1', shared: ['s'], catalog: [] } });
    assert.equal(partial.status, 'partial'); assert.equal(partial.failedServices.length, 6);
});

test('invalidación: enruta claves CATALOG separadas y conserva ejecución paralela de servicios', async () => {
    const seen = []; let active = 0; let maxActive = 0;
    const result = await invalidation.invalidateSessionActorCaches({
        sessionCacheKeys: { userId: 'user-7', shared: ['shared-a', 'shared-a', 7, 'x'.repeat(129)], catalog: ['catalog-b'] },
        routeAction: async (action, payload, service) => { seen.push({ action, payload, service }); return { status: 'success', invalidated: payload.cacheKeys.length }; },
        routeActionWithRetry: async (action, payload, options) => {
            active++; maxActive = Math.max(maxActive, active);
            try { return await options.routeAction(action, payload); } finally { active--; }
        }
    });
    assert.equal(result.status, 'success'); assert.equal(result.invalidatedServices.length, 6);
    assert.equal(maxActive, 6);
    assert.equal(seen.length, 6);
    for (const call of seen) {
        assert.equal(call.action, '__invalidateSessionActorCache');
        assert.deepEqual(call.payload.cacheKeys, call.service === 'CATALOG' ? ['catalog-b'] : ['shared-a']);
        assert.equal('token' in call.payload, false);
    }
});

test('invalidación: un fallo parcial no oculta servicios confirmados', async () => {
    const result = await invalidation.invalidateSessionActorCaches({
        sessionCacheKeys: { userId: 'user-8', shared: ['shared'], catalog: ['catalog'] },
        routeAction: async (action, payload, service) => ({ status: 'success', invalidated: payload.cacheKeys.length }),
        routeActionWithRetry: async (action, payload, options) => {
            const service = payload.cacheKeys[0] === 'catalog' ? 'CATALOG' : 'OTHER';
            if (service === 'CATALOG') throw new Error('catalog unavailable');
            return options.routeAction(action, payload);
        }
    });
    assert.equal(result.status, 'partial'); assert.deepEqual(result.failedServices, ['CATALOG']);
    assert.equal(result.invalidatedServices.length, 5);
});

const thumbnailQueue = await loadSource('JS/Frontend/thumbnailCompressionQueue.js');
function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
}

test('cola de miniaturas: nunca supera el límite y continúa al liberar una tarea', async () => {
    const limiter = thumbnailQueue.createConcurrencyLimiter(2);
    const gates = [deferred(), deferred(), deferred()];
    let active = 0, maxActive = 0, started = 0;
    const jobs = gates.map((gate, index) => limiter.run(async () => {
        active++; maxActive = Math.max(maxActive, active); started++;
        await gate.promise; active--; return index;
    }));
    await Promise.resolve();
    assert.deepEqual(limiter.getStats(), { limit: 2, active: 2, queued: 1 });
    assert.equal(started, 2);
    gates[0].resolve(); assert.equal(await jobs[0], 0);
    await Promise.resolve(); assert.equal(started, 3);
    gates[1].resolve(); gates[2].resolve();
    assert.deepEqual(await Promise.all(jobs), [0, 1, 2]);
    assert.equal(maxActive, 2); assert.deepEqual(limiter.getStats(), { limit: 2, active: 0, queued: 0 });
});

test('cola de miniaturas: ordena por prioridad y conserva FIFO en prioridades iguales', async () => {
    const limiter = thumbnailQueue.createConcurrencyLimiter(1);
    const gate = deferred(), order = [];
    const first = limiter.run(() => gate.promise.then(() => order.push('active')));
    const lowA = limiter.run(() => order.push('low-a'), { priority: 1 });
    const high = limiter.run(() => order.push('high'), { priority: 5 });
    const lowB = limiter.run(() => order.push('low-b'), { priority: 1 });
    gate.resolve(); await Promise.all([first, high, lowA, lowB]);
    assert.deepEqual(order, ['active', 'high', 'low-a', 'low-b']);
});

test('cola de miniaturas: promueve una tarea pendiente pero no una activa', async () => {
    const limiter = thumbnailQueue.createConcurrencyLimiter(1);
    const gate = deferred(), order = [];
    const active = limiter.run(() => gate.promise.then(() => order.push('active')), { key: 'active' });
    const normal = limiter.run(() => order.push('normal'), { key: 'normal', priority: 1 });
    const other = limiter.run(() => order.push('other'), { priority: 4 });
    assert.equal(limiter.promote('active', 99), false);
    assert.equal(limiter.promote('normal', 8), true);
    gate.resolve(); await Promise.all([active, normal, other]);
    assert.deepEqual(order, ['active', 'normal', 'other']);
});

test('cola de miniaturas: aplica override futuro y permite cancelarlo', async () => {
    const limiter = thumbnailQueue.createConcurrencyLimiter(1);
    const gate = deferred(), order = [];
    const first = limiter.run(() => gate.promise);
    assert.equal(limiter.promote('future', 10), true);
    const promoted = limiter.run(() => order.push('promoted'), { key: 'future', priority: 0 });
    assert.equal(limiter.promote('cancelled', 10), true);
    assert.equal(limiter.clearPromotion('cancelled'), true);
    assert.equal(limiter.clearPromotion('cancelled'), false);
    const normal = limiter.run(() => order.push('normal'), { key: 'cancelled', priority: 0 });
    gate.resolve(); await Promise.all([first, promoted, normal]);
    assert.deepEqual(order, ['promoted', 'normal']);
    const metrics = limiter.getMetrics();
    assert.equal(metrics.priorities['10'].promoted, 1);
});

test('cola de miniaturas: una tarea fallida no bloquea las siguientes y actualiza métricas', async () => {
    const limiter = thumbnailQueue.createConcurrencyLimiter(1);
    const gate = deferred();
    const failed = limiter.run(() => gate.promise.then(() => { throw new Error('compression failed'); }), { priority: 2 });
    const next = limiter.run(() => 'continued', { priority: 1 });
    gate.resolve();
    await assert.rejects(failed, /compression failed/);
    assert.equal(await next, 'continued');
    const metrics = limiter.getMetrics();
    assert.equal(metrics.active, 0); assert.equal(metrics.queued, 0);
    assert.equal(metrics.priorities['2'].failed, 1); assert.equal(metrics.priorities['1'].completed, 1);
});

test('cola de miniaturas: normaliza límites y rechaza tareas inválidas', async () => {
    assert.equal(thumbnailQueue.createConcurrencyLimiter(0).getStats().limit, 2);
    assert.equal(thumbnailQueue.createConcurrencyLimiter(1.9).getStats().limit, 1);
    const limiter = thumbnailQueue.createConcurrencyLimiter(1);
    await assert.rejects(limiter.run(null), TypeError);
    assert.deepEqual(limiter.getStats(), { limit: 1, active: 0, queued: 0 });
});

async function loadOfflineCatalogModule() {
    const source = await readFile(resolve(root, 'JS/Frontend/offline.js'), 'utf8');
    const imports = source.match(/^import\s.+;\s*$/gm) || [];
    assert.equal(imports.length, 2, 'Las importaciones de offline.js cambiaron; revisar loader y dependencias antes de continuar.');
    const withoutImports = source.replace(/^import\s.+;\s*$/gm, '');
    const stubs = `
const thumbnailCompressionQueue = { run: task => Promise.resolve().then(task) };
const getAdminImageUploadPendingKey = () => '';
const getLegacyAdminImageUploadPendingKey = () => '';
const getQuarantinedAdminImageUploadPendingKey = () => '';
const createAdminImageUploadPendingSnapshot = () => null;
const isAdminImageUploadPendingOwnedBy = () => false;
`;
    const encoded = Buffer.from(stubs + withoutImports, 'utf8').toString('base64');
    return import(`data:text/javascript;base64,${encoded}`);
}
const offlineCatalog = await loadOfflineCatalogModule();
function catalogSnapshot() {
    return {
        cortes: [{ id: 'c1', categoria: 'Sedan', year: 2020 }, { id: 'c2', categoria: 'SUV', year: 2021 }],
        tutoriales: [{ ID: 't1', title: 'Base' }],
        relay: [{ ID: 'r1', title: 'Relay base' }],
        logos: [{ id: 'l1', title: 'Logo base' }],
        cortesPhysical: [{ id: 'c1', physical: true }],
        extraCollection: [{ id: 'extra-1' }]
    };
}

test('catálogo offline: valida snapshots completos e IDs estables únicos', () => {
    const valid = catalogSnapshot();
    assert.equal(offlineCatalog.isCompleteCatalogSnapshot(valid), true);
    assert.equal(offlineCatalog.isCompleteCatalogSnapshot({ ...valid, logos: undefined }), false);
    assert.equal(offlineCatalog.isCompleteCatalogSnapshot({ ...valid, cortes: [{ id: 'c1' }, { id: 'c1' }] }), false);
    assert.throws(() => offlineCatalog.indexCatalogItemsById([{ id: ' ' }]), /sin ID estable/);
    assert.throws(() => offlineCatalog.indexCatalogItemsById([{ id: 'c1' }, { id: 'c1' }]), /duplicado/);
});

test('catálogo offline: compara altas, cambios, eliminaciones y colecciones completas', () => {
    const previous = catalogSnapshot();
    const next = catalogSnapshot();
    next.cortes = [{ id: 'c1', categoria: 'Pickup', year: 2022 }, { id: 'c3', categoria: 'SUV', year: 2024 }];
    next.tutoriales = [{ ID: 't1', title: 'Base' }, { ID: 't2', title: 'Nuevo' }];
    next.relay = [];
    const diff = offlineCatalog.compareCatalogSnapshots(previous, next);
    assert.deepEqual(diff.cortes.added.map(x => x.id), ['c3']);
    assert.deepEqual(diff.cortes.modified.map(x => x.id), ['c1']);
    assert.deepEqual(diff.cortes.removed.map(x => x.id), ['c2']);
    assert.deepEqual(diff.collections, { tutoriales: true, relay: true, logos: false });
    assert.equal(diff.hasChanges, true);
    assert.equal(offlineCatalog.areCatalogCollectionsEqual([{ b: 2, a: 1 }], [{ a: 1, b: 2 }]), true);
    assert.equal(offlineCatalog.areCatalogCollectionsEqual([{ a: 1 }, { a: 2 }], [{ a: 2 }, { a: 1 }]), false);
});

test('catálogo offline: aplica upsert/delete por ID y conserva colecciones no afectadas', () => {
    const previous = catalogSnapshot();
    const result = offlineCatalog.applyCatalogChangesToSnapshot(previous, [
        { revision: 1, collection: 'cortes', operation: 'upsert', recordId: 'c1', snapshot: { id: 'c1', categoria: 'Pickup', year: 2022 } },
        { revision: 2, collection: 'cortes', operation: 'delete', recordId: 'c2' },
        { revision: 3, collection: 'cortes', operation: 'upsert', recordId: 'c3', snapshot: { id: 'c3', categoria: 'SUV', year: 2024 } },
        { revision: 4, collection: 'tutoriales', operation: 'upsert', recordId: 't2', snapshot: { ID: 't2', title: 'Nuevo' } },
        { revision: 5, collection: 'relay', operation: 'delete', recordId: 'r1' },
        { revision: 6, collection: 'pys', operation: 'upsert', recordId: 'p1', snapshot: { ID: 'p1' } }
    ]);
    assert.equal(result.resetRequired, false);
    assert.deepEqual(result.snapshot.cortes.map(x => x.id), ['c1', 'c3']);
    assert.equal(result.snapshot.cortes[0].categoria, 'Pickup');
    assert.deepEqual(result.snapshot.tutoriales.map(x => x.ID), ['t1', 't2']);
    assert.deepEqual(result.snapshot.relay, []);
    assert.deepEqual(result.snapshot.logos, previous.logos);
    assert.equal(result.snapshot.cortesPhysical, previous.cortesPhysical);
    assert.equal(result.snapshot.extraCollection, previous.extraCollection);
    assert.deepEqual(result.snapshot.categoryCounts, { Pickup: 1, SUV: 1 });
    assert.deepEqual(result.snapshot.sortedCategories, ['Pickup', 'SUV']);
    assert.equal(previous.cortes.length, 2, 'el snapshot anterior no debe mutarse');
});

test('catálogo offline: pys no reconstruye colecciones y reset/tipo desconocido solicitan snapshot completo', () => {
    const previous = catalogSnapshot();
    const pysOnly = offlineCatalog.applyCatalogChangesToSnapshot(previous, [
        { revision: 1, collection: 'pys', operation: 'upsert', recordId: 'p1', snapshot: { ID: 'p1' } }
    ]);
    assert.equal(pysOnly.resetRequired, false);
    assert.equal(pysOnly.snapshot.cortes, previous.cortes);
    assert.equal(pysOnly.snapshot.tutoriales, previous.tutoriales);
    const reset = offlineCatalog.applyCatalogChangesToSnapshot(previous, [
        { revision: 2, collection: 'cortes', operation: 'reset', recordId: 'all' }
    ]);
    assert.deepEqual(reset, { resetRequired: true, snapshot: null });
    const unknown = offlineCatalog.applyCatalogChangesToSnapshot(previous, [
        { revision: 3, collection: 'unknown', operation: 'upsert', recordId: 'x', snapshot: { id: 'x' } }
    ]);
    assert.deepEqual(unknown, { resetRequired: true, snapshot: null });
});

test('catálogo offline: rechaza revisiones, IDs y upserts inconsistentes', () => {
    const previous = catalogSnapshot();
    assert.throws(() => offlineCatalog.applyCatalogChangesToSnapshot(previous, [{ revision: 0, collection: 'cortes', operation: 'delete', recordId: 'c1' }]), /revisión inválida/);
    assert.throws(() => offlineCatalog.applyCatalogChangesToSnapshot(previous, [{ revision: 1, collection: 'cortes', operation: 'delete', recordId: ' ' }]), /ID vacío/);
    assert.throws(() => offlineCatalog.applyCatalogChangesToSnapshot(previous, [{ revision: 1, collection: 'cortes', operation: 'upsert', recordId: 'c1', snapshot: { id: 'different' } }]), /upsert inválido/);
    assert.throws(() => offlineCatalog.applyCatalogChangesToSnapshot(previous, [{ revision: 1, collection: 'cortes', operation: 'merge', recordId: 'c1' }]), /upsert inválido/);
});

test('catálogo offline: IDs incompletos o duplicados en colecciones del feed activan reset seguro', () => {
    const duplicate = catalogSnapshot(); duplicate.tutoriales = [{ ID: 't1' }, { ID: 't1' }];
    const missing = catalogSnapshot(); missing.relay = [{ title: 'no id' }];
    const changes = [{ revision: 1, collection: 'tutoriales', operation: 'delete', recordId: 't1' }];
    assert.deepEqual(offlineCatalog.applyCatalogChangesToSnapshot(duplicate, changes), { resetRequired: true, snapshot: null });
    assert.deepEqual(offlineCatalog.applyCatalogChangesToSnapshot(missing, [{ revision: 1, collection: 'relay', operation: 'delete', recordId: 'r1' }]), { resetRequired: true, snapshot: null });
});
