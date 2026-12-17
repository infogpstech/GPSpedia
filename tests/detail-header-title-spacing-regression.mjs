import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
const start = css.lastIndexOf("/* T-031 — recupera la proximidad horizontal del modelo al logo");
assert.notEqual(start, -1, "No se encontró el ajuste T-031.");
const block = css.slice(start);

test("el modelo se aproxima al logo en escritorio sin desplazarlo verticalmente", () => {
    assert.match(block, /:not\(\[data-model-title-layout="below-logo"\]\):has\(> \.detail-modal-title \.brand-logo-modal\)/);
    assert.match(block, /transform: translateX\(-17px\) !important;/);
    assert.doesNotMatch(block, /translate\([^)]*,/);
});

test("el ajuste móvil conserva su desplazamiento horizontal específico", () => {
    assert.match(block, /@media \(max-width: 560px\)[\s\S]*?transform: translateX\(-13px\) !important;/);
});

test("el modo below-logo queda excluido y también se contempla el campo de edición", () => {
    assert.match(block, /\.detail-modal-title-input/);
    assert.match(block, /:not\(\[data-model-title-layout="below-logo"\]\)/);
});

test("el CSS mantiene balance de llaves", () => {
    let depth = 0;
    for (const ch of css) {
        if (ch === "{") depth++;
        else if (ch === "}") depth--;
        assert.ok(depth >= 0, "Se encontró una llave de cierre sin apertura.");
    }
    assert.equal(depth, 0);
});
