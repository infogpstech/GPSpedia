import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../style.css", import.meta.url), "utf8");
const ui = await readFile(new URL("../JS/Frontend/ui.js", import.meta.url), "utf8");
const marker = "/* T-033 — altura uniforme de la imagen del logo y ancho proporcional automático.";
const start = css.lastIndexOf(marker);
assert.notEqual(start, -1, "No se encontró el bloque consolidado T-032.");
const block = css.slice(start);
const previousRules = css.slice(0, start);

test("el logo de escritorio mide 80px y conserva ancho automático sin límites laterales", () => {
    assert.match(block, /grid-template-columns:\s*max-content minmax\(0, 1fr\)/);
    assert.match(block, /\.detail-modal-title \.brand-logo-modal[\s\S]*?width:\s*auto !important;/);
    assert.match(block, /\.detail-modal-title \.brand-logo-modal[\s\S]*?height:\s*80px !important;/);
    assert.match(block, /\.detail-modal-title \.brand-logo-modal[\s\S]*?max-width:\s*none !important;/);
    assert.match(block, /\.detail-modal-title[\s\S]*?padding:\s*0 !important;/);
    assert.match(block, /column-gap:\s*6px;/);
    assert.match(block, /\.detail-modal-title[\s\S]*?justify-content:\s*flex-end;/);
    assert.match(block, /object-position:\s*right bottom;/);
    assert.match(block, /\.detail-modal-title-text[\\s\\S]*?justify-self:\\s*start;/);
    assert.match(block, /\.detail-modal-title-text[\\s\\S]*?width:\\s*max-content;/);
});

test("no quedan bloques anteriores que redefinan el tamaño del logo", () => {
    assert.doesNotMatch(previousRules, /(?:^|\n)\s*\.brand-logo-modal\s*\{/);
    assert.doesNotMatch(previousRules, /(?:^|\n)\s*\.detail-modal-title \.brand-logo-modal\s*\{/);
});

test("el logo móvil queda arriba a la izquierda, con máximo de 60px de alto y 60% de ancho", () => {
    const mobile = block.slice(block.indexOf("@media (max-width: 560px)"));
    assert.match(mobile, /grid-template-columns:\s*minmax\(0, max-content\) minmax\(0, 1fr\)/);
    assert.match(mobile, /grid-template-rows:\s*40px 26px auto auto/);
    assert.match(mobile, /\.detail-modal-title[\s\S]*?max-width:\s*60%;/);
    assert.match(mobile, /\.detail-modal-title \.brand-logo-modal[\s\S]*?min-width:\s*clamp\(72px, 20vw, 96px\) !important;/);\n    assert.match(mobile, /\.detail-modal-title \.brand-logo-modal[\s\S]*?max-height:\s*60px !important;/);
    assert.match(mobile, /\.detail-modal-title \.brand-logo-modal[\s\S]*?object-position:\s*left bottom/);
    assert.match(mobile, /padding-left:\s*6px !important/);
    assert.match(mobile, /column-gap:\s*5px;/);
    assert.match(mobile, /align-self:\s*end/);
});

test("editar, imprimir, compartir y cerrar permanecen arriba a la derecha y con la misma altura en móvil", () => {
    const mobile = block.slice(block.indexOf("@media (max-width: 560px)"));
    assert.match(mobile, /\.detail-modal-header-actions[\s\S]*?position:\s*absolute !important;[\s\S]*?top:\s*0 !important;[\s\S]*?right:\s*0 !important;/);
    assert.match(mobile, /\.detail-modal-header-actions[\s\S]*?justify-content:\s*flex-end/);
    assert.match(mobile, /\.detail-modal-header-actions[\s\S]*?align-items:\s*flex-start !important/);
    assert.match(mobile, /\.detail-modal-header-actions \.share-modal-btn,[\s\S]*?\.detail-modal-header-actions > \.info-close-btn[\s\S]*?height:\s*36px !important/);
    assert.match(mobile, /flex-wrap:\s*nowrap/);
    assert.match(mobile, /gap:\s*4px/);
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
