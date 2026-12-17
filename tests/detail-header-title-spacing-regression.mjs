import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
const ui = await readFile(new URL("../JS/Frontend/ui.js", import.meta.url), "utf8");
const marker = "/* T-032 — geometría consolidada del logo y nombre del modelo.";
const start = css.lastIndexOf(marker);
assert.notEqual(start, -1, "No se encontró el bloque consolidado T-032.");
const block = css.slice(start);
const previousRules = css.slice(0, start);

test("el encabezado usa una columna de logo limitada por ancho real en escritorio", () => {
    assert.match(block, /grid-template-columns:\s*fit-content\(88px\) minmax\(0, 1fr\)/);
    assert.match(block, /max-width:\s*88px !important;/);
    assert.match(block, /column-gap:\s*3px;/);
});

test("el encabezado reduce aún más la separación en móvil", () => {
    assert.match(block, /@media \(max-width: 560px\)[\s\S]*?fit-content\(72px\)/);
    assert.match(block, /@media \(max-width: 560px\)[\s\S]*?max-width:\s*72px !important;/);
    assert.match(block, /@media \(max-width: 560px\)[\s\S]*?column-gap:\s*2px;/);
});

test("el título y el campo de edición no usan desplazamientos compensatorios", () => {
    assert.match(block, /\.detail-modal-title-text,[\s\S]*?\.detail-modal-title-input/);
    assert.match(block, /transform:\s*none !important;/);
    assert.doesNotMatch(block, /translateX\(|translate\([^)]*,/);
});

test("la variante below-logo conserva el título debajo del logo", () => {
    assert.match(block, /data-model-title-layout="below-logo"[\s\S]*?grid-column:\s*1 \/ -1/);
    assert.match(block, /data-model-title-layout="below-logo"[\s\S]*?grid-row:\s*3/);
});

test("las reglas antiguas y contradictorias del encabezado fueron retiradas", () => {
    assert.doesNotMatch(previousRules, /#modalDetalle\[data-modal-type="corte"\]\s+\.detail-modal-title(?:\s*\{|\s+\.brand-logo-modal)/);
    assert.doesNotMatch(css, /T-031 — recupera la proximidad|GP-UX-CUT-HEADER-ALIGN-04|GP-UX-DETAIL-BRAND-LOGO-MAX-80/);
});


test("el salto completo del nombre usa el gap y padding reales del Grid", () => {
    assert.match(ui, /const headerLayout = window\.getComputedStyle\(headerDiv\);/);
    assert.match(ui, /const columnGap = Number\.parseFloat\(headerLayout\.columnGap\) \|\| 0;/);
    assert.match(ui, /const paddingRight = Number\.parseFloat\(headerLayout\.paddingRight\) \|\| 0;/);
    assert.match(ui, /headerRect\.right - paddingRight - titleStart/);
    assert.doesNotMatch(ui, /logoRect\.right \+ 6/);
    assert.match(ui, /naturalTitleWidth > availableTitleWidth \+ 0\.5/);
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
