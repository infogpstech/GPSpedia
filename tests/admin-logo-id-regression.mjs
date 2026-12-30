import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(resolve(root, 'JS/Services/admin.js'), 'utf8');

function between(start, end) {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert.notEqual(a, -1, `No se encontró ${start}`);
    assert.notEqual(b, -1, `No se encontró ${end}`);
    return source.slice(a, b);
}

const helpers = [
    between('function parseLogoIdSequence_(', 'function inspectLogoIdHighWater_('),
    between('function inspectLogoIdHighWater_(', '/**\\n * Registro de logotipos')
].join('\\n');
const api = vm.runInNewContext(`${helpers}
function getNextLogoIdLocked_(sheet) {
    if (!sheet) throw new Error("No se encontró la hoja LogosMarca.");
    const logoState = inspectLogoIdHighWater_(sheet);
    const nextSequence = logoState.maxId + 1;
    if (!Number.isSafeInteger(nextSequence) || nextSequence < 1) throw new Error("Se alcanzó el límite seguro de IDs de LogosMarca.");
    return formatLogoId_(nextSequence);
}
({ parseLogoIdSequence_, formatLogoId_, inspectLogoIdHighWater_, getNextLogoIdLocked_ })`);

function mockSheet(ids) {
    const rows = ids.map(id => [id, 'Marca ' + id, '', 'Marca ' + id]);
    return {
        getRange(row, col, height, width) {
            return {
                getValue() { return row === 1 && col === 1 ? 'ID' : ''; },
                getValues() {
                    if (row === 2) return rows.map(r => r.slice(0, width));
                    return [['ID']];
                }
            };
        },
        getLastRow() { return rows.length + 1; },
        getLastColumn() { return 4; }
    };
}

test('IDs LogoMarca: acepta el formato M-### y conserva el consecutivo', () => {
    assert.equal(api.parseLogoIdSequence_('M-001'), 1);
    assert.equal(api.parseLogoIdSequence_('M-027'), 27);
    assert.equal(api.formatLogoId_(28), 'M-028');
    assert.equal(api.getNextLogoIdLocked_(mockSheet(['M-001', 'M-009', 'M-027'])), 'M-028');
});

test('IDs LogoMarca: comienza en M-001 cuando no hay registros', () => {
    assert.equal(api.getNextLogoIdLocked_(mockSheet([])), 'M-001');
});

test('IDs LogoMarca: detiene la asignación si ya hay IDs M-### duplicados', () => {
    assert.throws(() => api.getNextLogoIdLocked_(mockSheet(['M-004', 'M-004'])), /duplicado/);
});

test('Alta de logos: no depende de LogoIdReservations ni de otra hoja para asignar IDs', () => {
    assert.doesNotMatch(source, /LogoIdReservations|LOGO_ID_RESERVATIONS|LOGOS_MARCA_ID_COUNTER/);
    const handler = between('function handleAddLogo(', '\\nfunction ');
    assert.match(handler, /getSheetByName\\(SHEET_NAMES\\.LOGOS_MARCA\\)/);
    assert.match(handler, /getNextLogoIdLocked_\\(sheet\\)/);
    assert.doesNotMatch(handler, /getSheetByName\\(SHEET_NAMES\\.CORTES\\)/);
});

