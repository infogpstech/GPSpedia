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
