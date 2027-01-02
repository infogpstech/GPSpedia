import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [admin, frontend, api] = await Promise.all([
    readFile(resolve(root, 'JS/Services/admin.js'), 'utf8'),
    readFile(resolve(root, 'JS/Frontend/imageLibrary.js'), 'utf8'),
    readFile(resolve(root, 'JS/Frontend/api-config.js'), 'utf8')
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


const auditCoreStart = admin.indexOf('function handleAuditDriveImagesInCortesCore_(');
assert.ok(auditCoreStart >= 0, 'No se encontró el inicio de la auditoría Drive');
const auditCore = admin.slice(auditCoreStart);
const moveHandler = block(admin, 'function handleMoveReplacedImage(', '\nfunction ');
const permanentDelete = block(admin, 'function handlePermanentlyDeleteReplacedImageFromTrash_(', '\nfunction ');
const catalogReferences = block(admin, 'function collectCatalogImageReferences(', 'function collectCortesImageReferences(');
const trashHandler = block(admin, 'function handleGetCortesImageTrash_(', 'function handleRestoreReplacedImageFromTrash_(');
const openMove = block(frontend, 'async function openMoveDialog_(', 'async function moveItem_(');

test('Auditoría Drive: recorre solo imágenes activas dentro de la carpeta actual y versiona los cursores', () => {
    assert.match(auditCore, /DriveApp\.searchFiles\(/);
    assert.match(auditCore, /String\(current\.folderId\)/);
    assert.match(auditCore, /mimeType contains/);
    assert.match(auditCore, /trashed = false/);
    assert.match(admin, /DRIVE_AUDIT_SCAN_VERSION_ = "drive-audit-images-only-v4"/);
});

test('Referencias activas: solo se leen las cinco hojas de imágenes del catálogo', () => {
    for (const sheetName of ['SHEET_NAMES.CORTES', 'SHEET_NAMES.LOGOS_MARCA', 'SHEET_NAMES.TUTORIALES', 'SHEET_NAMES.RELAY', 'SHEET_NAMES.PYS']) {
        assert.ok(catalogReferences.includes(sheetName), 'Falta la hoja permitida ' + sheetName);
    }
    assert.doesNotMatch(catalogReferences, /getSheets\(\)/);
});

test('Movimiento y eliminación permanente: los registros confirmados sin uso no repiten el escaneo de referencias', () => {
    assert.match(moveHandler, /if \(type !== "sin_uso_detectado"\)/);
    assert.match(moveHandler, /collectCatalogImageReferences\(false\)/);
    assert.match(permanentDelete, /scannerConfirmedUnused/);
    assert.match(permanentDelete, /if \(!scannerConfirmedUnused\)/);
    assert.doesNotMatch(moveHandler, /collectActiveDriveReferences/);
    assert.doesNotMatch(permanentDelete, /collectActiveDriveReferences/);
});

test('Papelera: las filas desincronizadas con Drive no se muestran como papelera oficial', () => {
    assert.match(trashHandler, /if \(!driveTrashed\)[\s\S]*?warnings\.push[\s\S]*?continue;/);
});

test('Frontend: las carpetas se consultan al iniciar el movimiento, no al abrir la Biblioteca', () => {
    assert.match(openMove, /if \(!folders\.length\)[\s\S]*?await loadFolders\(\)/);
    assert.doesNotMatch(libraryLoader, /await loadFolders\(\)/);
});


const batchHandler = block(admin, 'function handleImageLibraryBatchAction_(', 'function handleGetCortesImageTrash_(');
const bulkFrontend = block(frontend, 'async function bulkAction_(action)', 'function close()');
const moveFrontend = block(frontend, 'async function openMoveDialog_(', 'async function moveItem_(');

test('ADMIN: las operaciones de Biblioteca admiten lotes con resultado individual y fallos parciales', () => {
    assert.match(batchHandler, /items\.length > 100/);
    assert.match(batchHandler, /withSharedReplacedImagesInventoryGuard_/);
    assert.match(batchHandler, /results\.push\(\{ index, identity, status: "success", response \}\)/);
    assert.match(batchHandler, /results\.push\(\{ index, identity, status: "error"/);
    assert.match(batchHandler, /inventoryRowRemoved !== true/);
});

test('Frontend: mover y gestionar selección usan una sola solicitud ADMIN por lote', () => {
    assert.match(bulkFrontend, /call_\("imageLibraryBatchAction"/);
    assert.doesNotMatch(bulkFrontend, /for \(const item of chosen\)/);
    assert.match(moveFrontend, /call_\("imageLibraryBatchAction"/);
    assert.match(moveFrontend, /const batchSize = 100/);
    assert.match(bulkFrontend, /const batchSize = 100/);
    assert.doesNotMatch(moveFrontend, /await moveItem_\(/);
});

test('ADMIN y API: la acción por lote está registrada como mutación ADMIN', () => {
    assert.match(admin, /"imageLibraryBatchAction"/);
    assert.match(admin, /case 'imageLibraryBatchAction':/);
    assert.match(api, /'imageLibraryBatchAction': 'ADMIN'/);
});


const trashMutation = block(admin, 'function handleDeleteReplacedImage(', 'function handleResolveFeedbackImageCandidate_(');
const batchMutation = block(admin, 'function handleImageLibraryBatchAction_(', 'function handleGetCortesImageTrash_(');

test('Auditoría: las cinco hojas activas son obligatorias; una hoja ausente nunca permite falso «sin uso»', () => {
    assert.match(catalogReferences, /throw new Error\("No se encontró la hoja obligatoria/);
    assert.doesNotMatch(catalogReferences, /optional_sheet_missing/);
    assert.match(catalogReferences, /SHEET_NAMES\.TUTORIALES/);
    assert.match(catalogReferences, /SHEET_NAMES\.RELAY/);
    assert.match(catalogReferences, /SHEET_NAMES\.PYS/);
});

test('Eliminación a papelera: solo omite referencias para registros confirmados por auditoría', () => {
    assert.match(trashMutation, /scannerConfirmedUnused/);
    assert.match(trashMutation, /type === "sin_uso_detectado"/);
    assert.match(trashMutation, /status === "sin_uso_detectado"/);
    assert.match(trashMutation, /if \(!scannerConfirmedUnused\)/);
    assert.match(trashMutation, /collectCatalogImageReferences\(false\)/);
    assert.match(trashMutation, /unverifiableReferenceCount/);
    assert.match(trashMutation, /references\.has\(driveId\)/);
    assert.doesNotMatch(trashMutation, /setReplacedImageTrashPreviousStatusVerified_\(/);
    assert.doesNotMatch(trashMutation, /setReplacedImageHistoryStatusVerified_\(/);
    assert.equal((trashMutation.match(/SpreadsheetApp\.flush\(\)/g) || []).length, 1);
});

test('Lotes: la guarda compartida se reserva una vez para todo el lote', () => {
    assert.match(batchMutation, /withSharedReplacedImagesInventoryGuard_\(\(\) => \{/);
    assert.doesNotMatch(batchMutation, /response = withSharedReplacedImagesInventoryGuard_/);
    assert.match(batchMutation, /items\.forEach\(\(item, index\) =>/);
});


test('Mutaciones de Biblioteca: no crean ni migran el esquema durante cada operación', () => {
    const deleteHandler = block(admin, 'function handleDeleteReplacedImage(', 'function handleResolveFeedbackImageCandidate_(');
    const moveHandler = block(admin, 'function handleMoveReplacedImage(', 'function handlePermanentlyDeleteReplacedImageFromTrash_(');
    const restoreHandler = block(admin, 'function handleRestoreReplacedImageFromTrash_(', 'function handlePermanentlyDeleteReplacedImageFromTrash_(');
    assert.match(deleteHandler, /getReplacedImagesReadSchema_\(\)/);
    assert.match(moveHandler, /getReplacedImagesReadSchema_\(\)/);
    assert.match(restoreHandler, /getReplacedImagesReadSchema_\(\)/);
    for (const handler of [deleteHandler, moveHandler, restoreHandler]) {
        assert.doesNotMatch(handler, /getOrCreateReplacedImagesSheet\s*\(/);
        assert.doesNotMatch(handler, /ensureReplacedImagesInventoryColumns\s*\(/);
    }
    const permanent = block(admin, 'function handlePermanentlyDeleteReplacedImageFromTrash_(', 'function ');
    assert.match(permanent, /getReplacedImagesReadSchema_\(\)/);
    assert.doesNotMatch(permanent, /getOrCreateReplacedImagesSheet\s*\(/);
    assert.doesNotMatch(permanent, /ensureReplacedImagesInventoryColumns\s*\(/);
});
