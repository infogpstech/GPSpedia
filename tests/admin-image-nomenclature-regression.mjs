import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(root, 'JS/Services/admin.js'), 'utf8');

function between(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start);
    assert.notEqual(start, -1, `No se encontró ${startMarker}`);
    assert.notEqual(end, -1, `No se encontró ${endMarker}`);
    return source.slice(start, end);
}

const helpers = [
    between('function buildCanonicalImageBaseName(', 'function getCanonicalImageExtension('),
    between('function normalizeOrganizerFilePart_(', 'function mapCorteTypeToFunctionCode_('),
    between('function mapCorteTypeToFunctionCode_(', 'function getCorteFunctionSuffix_('),
    between('function getCorteFunctionSuffix_(', 'function buildCortesImageOrganizerTargets_(')
].join('\n');
const api = vm.runInNewContext(`${helpers}\n({ buildCanonicalImageBaseName, getCorteFunctionSuffix_, normalizeOrganizerFilePart_ })`);

const vehicle = {
    modelo: 'Corolla',
    versionesAplicables: 'btn',
    tipoEncendido: 'llave',
    anoDesde: 2020,
    anoHasta: 2025,
    tipoCorte1: 'Ignición',
    tipoCorte2: 'Ignición',
    tipoCorte3: 'Bomba'
};

test('nomenclatura: genera los nombres solicitados por posición física de corte', () => {
    assert.equal(api.buildCanonicalImageBaseName(vehicle, 'imgCorte1'), 'Corolla_btn_2020_2025_ignicion1');
    assert.equal(api.buildCanonicalImageBaseName(vehicle, 'imgCorte2'), 'Corolla_btn_2020_2025_ignicion2');
    assert.equal(api.buildCanonicalImageBaseName(vehicle, 'imgCorte3'), 'Corolla_btn_2020_2025_bomba3');
});

test('nomenclatura: usa tipoEncendido cuando versionesAplicables está vacío o solo contiene espacios', () => {
    assert.equal(api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: '' }, 'imgCorte1'), 'Corolla_llave_2020_2025_ignicion1');
    assert.equal(api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: '   ' }, 'imgCorte1'), 'Corolla_llave_2020_2025_ignicion1');
    assert.equal(api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: '', tipoEncendido: 'llave/btn' }, 'imgCorte1'), 'Corolla_llave_btn_2020_2025_ignicion1');
});

test('nomenclatura: admite varias opciones separadas por coma, diagonal, punto y coma o barra vertical', () => {
    assert.equal(api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: 'btn, llave' }, 'imgCorte1'), 'Corolla_btn_llave_2020_2025_ignicion1');
    assert.equal(api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: 'btn/llave' }, 'imgCorte1'), 'Corolla_btn_llave_2020_2025_ignicion1');
    assert.equal(api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: 'btn; llave|smart' }, 'imgCorte1'), 'Corolla_btn_llave_smart_2020_2025_ignicion1');
    assert.equal(api.normalizeOrganizerFilePart_('btn, / llave'), 'btn_llave');
});

test('nomenclatura: el número corresponde al slot aunque otros tipos estén vacíos o sean distintos', () => {
    assert.equal(api.getCorteFunctionSuffix_(['', 'Ignición', 'Bomba'], [], 2), 'ignicion2');
    assert.equal(api.getCorteFunctionSuffix_(['Ignición', '', 'Bomba'], [], 3), 'bomba3');
    assert.equal(api.getCorteFunctionSuffix_(['Ignición', 'Ignición', 'Bomba'], [], 3), 'bomba3');
    assert.equal(api.getCorteFunctionSuffix_(['Ignición', 'Ignición', 'Bomba'], [], 2), 'ignicion2');
    assert.equal(api.getCorteFunctionSuffix_(['Ignición', 'Ignición', 'Botón'], [], 3), 'boton3');
});

test('nomenclatura: conserva validaciones de tipo de corte, campo y años', () => {
    assert.equal(api.getCorteFunctionSuffix_(['Ignición'], [], 0), '');
    assert.equal(api.getCorteFunctionSuffix_(['Desconocido'], [], 1), '');
    assert.throws(() => api.buildCanonicalImageBaseName({ ...vehicle, tipoCorte1: 'Desconocido' }, 'imgCorte1'), /tipo de corte/);
    assert.throws(() => api.buildCanonicalImageBaseName({ ...vehicle, anoDesde: 2026, anoHasta: 2020 }, 'imgCorte1'), /invertido/);
    assert.throws(() => api.buildCanonicalImageBaseName(vehicle, 'imgCorte4'), /nomenclatura funcional/);
    assert.throws(() => api.buildCanonicalImageBaseName({ ...vehicle, versionesAplicables: '', tipoEncendido: '' }, 'imgCorte1'), /Faltan modelo, versión\/encendido/);
});

test('ADMIN: el archivo completo conserva sintaxis JavaScript válida', () => {
    const result = spawnSync(process.execPath, ['--check', resolve(root, 'JS/Services/admin.js')], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout || 'node --check falló');
});
