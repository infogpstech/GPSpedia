import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const ui = await readFile(new URL("../JS/Frontend/ui.js", import.meta.url), "utf8");
const buttons = await readFile(new URL("../button-system.css", import.meta.url), "utf8");

function extractBetween(source, start, end) {
    const startAt = source.indexOf(start);
    assert.notEqual(startAt, -1, "No se encontró el inicio del bloque esperado.");
    const endAt = source.indexOf(end, startAt + start.length);
    assert.notEqual(endAt, -1, "No se encontró el final del bloque esperado.");
    return source.slice(startAt, endAt);
}

test("el envío activo usa el indicador compartido de carga", () => {
    assert.match(ui, /const setSubmitLoadingState = \(label\) => \{/);
    assert.match(ui, /submitBtn\.classList\.add\("btn-loading"\)/);
    assert.match(ui, /submitBtn\.setAttribute\("aria-busy", "true"\)/);
    assert.match(ui, /setSubmitLoadingState\(pendingOperation \? "Reintentando\.\.\." : "Guardando\.\.\."\)/);
    assert.match(buttons, /\.btn-loading::after[\s\S]*?animation: spin-button 0\.6s linear infinite/);
});

test("persistir una operación nueva no la presenta como un reintento mientras WRITE está activo", () => {
    const submit = extractBetween(ui, "form.onsubmit = async (e) => {", "\n}\n\n\nasync function refreshVehicleDetailAfterExpansion_");
    const persistBlock = extractBetween(submit, "pendingOperation = operation;\n                persistedForAttempt = true;", "pendingNotice.style.display = "none";");
    assert.match(persistBlock, /editableControls\.forEach\(control => \{ control\.disabled = true; \}\)/);
    assert.doesNotMatch(persistBlock, /lockFormForPendingOperation/);
    assert.match(submit, /routeAction\("addOrUpdateCut"[\s\S]*?opId: pendingOperation\.id/);
});

test("la recuperación y los fallos conservan el texto de reintento y retiran el spinner", () => {
    const lock = extractBetween(ui, "const lockFormForPendingOperation = () => {", "\n    };");
    assert.match(lock, /clearSubmitLoadingState\(\)/);
    assert.match(lock, /submitBtn\.innerText = "Reintentar guardado pendiente"/);
    const clear = extractBetween(ui, "const clearSubmitLoadingState = () => {", "\n    };");
    assert.match(clear, /classList\.remove\("btn-loading"\)/);
    assert.match(clear, /removeAttribute\("aria-busy"\)/);
    assert.match(ui, /catch \(error\) \{\n            console\.error\("Error agregando corte:", error\);\n            clearSubmitLoadingState\(\);/);
});
