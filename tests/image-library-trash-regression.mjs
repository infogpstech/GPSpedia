import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [admin, frontend] = await Promise.all([
    readFile(resolve(root, 'JS/Services/admin.js'), 'utf8'),
    readFile(resolve(root, 'JS/Frontend/imageLibrary.js'), 'utf8')
]);

function block(source, startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, 'Cambió un marcador auditado: ' + startMarker);
    return source.slice(start, end);
}

const trashReader = block(admin, 'function handleGetCortesImageTrash_(', 'function handleRestoreReplacedImageFromTrash_(');
const trashLoader = block(frontend, 'let trashLoaded = false, trashLoadPromise = null;', 'async function loadFolders()');
const libraryLoader = block(frontend, 'let loadAllPromise = null;', 'function filteredRecords_()');

test('ADMIN paperera: la consulta usa esquema de solo lectura y no ejecuta migraciones', () => {
    assert.match(trashReader, /getReplacedImagesReadSchema_\(\)/);
    assert.match(trashReader, /schema\.missingHeaders\.length/);
    assert.ok(trashReader.includes('if (!schema.sheet) throw new Error('));
    assert.doesNotMatch(trashReader, /getOrCreateReplacedImagesSheet\s*\(/);
    assert.doesNotMatch(trashReader, /ensureReplacedImagesInventoryColumns\s*\(/);
    assert.doesNotMatch(trashReader, /withReplacedImagesSchemaLock_\s*\(/);
});

test('ADMIN paperera: la búsqueda heredada de Drive se limita a Cortes e incluye subcarpetas eliminadas', () => {
    assert.match(trashReader, /folderStack\s*=\s*\[rootFolder\]/);
    assert.ok(trashReader.includes("in parents and trashed = true and mimeType contains 'image/'"));
    assert.match(trashReader, /getSingleParentFolderInsideCortes\(file, rootFolderId\)/);
    assert.match(trashReader, /folderStack\.push\(children\.next\(\)\)/);
    assert.match(trashReader, /results\.length < 1000/);
    assert.doesNotMatch(trashReader, /if \(!child\.isTrashed\(\)\)/);
    assert.equal(trashReader.includes('DriveApp.searchFiles("trashed = true and mimeType contains'), false);
});

test('Frontend: la lectura de papelera comparte una única solicitud concurrente', () => {
    assert.match(trashLoader, /if \(trashLoaded\) return/);
    assert.match(trashLoader, /if \(trashLoadPromise\) return trashLoadPromise/);
    assert.match(trashLoader, /finally \{ if \(trashLoadPromise === request\) trashLoadPromise = null; \}/);
});

test('Frontend: inventario, carpetas y papelera no ejecutan dos loadAll simultáneos', () => {
    assert.match(libraryLoader, /if \(loadAllPromise\) return loadAllPromise/);
    assert.match(libraryLoader, /if \(inTrash\)[\s\S]*?await loadTrash\(\)/);
    assert.match(frontend, /if \(loadAllPromise\) await loadAllPromise/);
});
