import { routeActionWithRetry } from "./api-config.js";
import * as offline from "./offline.js";
import { thumbnailObjectUrls } from "./imageObjectUrlCache.js";

const LIBRARY_ACTION_TIMEOUT_ = 90000;

export async function openImageLibraryModal({
    options = {},
    requestContext,
    getSessionPayload,
    isCurrentSession,
    getImageUrl,
    onDiagnostic
} = {}) {
    if (!requestContext || typeof getSessionPayload !== "function" ||
        typeof isCurrentSession !== "function" || typeof getImageUrl !== "function") return null;
    if (!isCurrentSession()) return null;

    const prior = document.getElementById("gp-image-library-modal");
    if (prior) prior.remove();

    let active = true;
    let records = [], reviewRecords = [], trashRecords = [], folders = [];
    const actionLocks = new Set();
    let bulkActionInProgress = false;
    let expandedActionButton = null;
    let openCardMenu = null;
    let schemaStatus = "loading", referenceCheckStatus = "unavailable";
    let warnings = [], currentView = "grid", inTrash = false;
    let selectedIds = new Set(), currentCategoryId = "all";
    let currentQuery = String(options.search || "").trim().toLowerCase(), currentImageState = "all";
    let rootFolderId = "";
    let detailOverlay = null, lightboxOverlay = null;
    const ownerId = String(requestContext.userId || requestContext.id || "developer");
    const root = document.createElement("div");
    root.id = "gp-image-library-modal";
    root.className = "gpi-library-overlay";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Biblioteca de imágenes");

    const shell = document.createElement("section");
    shell.className = "gpi-library-shell";
    const header = document.createElement("header");
    header.className = "gpi-library-header";
    const heading = document.createElement("div");
    heading.className = "gpi-library-heading";
    const title = document.createElement("h2");
    title.textContent = "Biblioteca de imágenes";
    const subtitle = document.createElement("p");
    subtitle.textContent = "Inventario de imágenes sin uso, reemplazadas y candidatas";
    heading.append(title, subtitle);
    const closeButton = makeButton_("Cerrar", "gpi-library-icon-button", close);
    closeButton.setAttribute("aria-label", "Cerrar Biblioteca");
    closeButton.textContent = "×";
    header.append(heading, closeButton);

    const toolbar = document.createElement("div");
    toolbar.className = "gpi-library-toolbar";
    const filterBar = document.createElement("div");
    filterBar.className = "gpi-library-filters";
    const actionBar = document.createElement("div");
    actionBar.className = "gpi-library-actions";
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Buscar imagen, vehículo, modelo o campo...";
    search.setAttribute("aria-label", "Buscar imágenes");
    search.value = String(options.search || "");
    const imageStateSelect = makeSelect_("Estado de imagen", [
        ["all", "Todos los estados"],
        ["sin_uso", "Sin uso"],
        ["candidata", "Candidata"],
        ["reemplazada", "Reemplazada"],
        ["historica", "Histórica"],
        ["no_determinada", "No determinada"]
    ]);
    const categorySelect = makeSelect_("Categoría", [["all", "Todas las categorías"]]);
    const gridButton = makeActionButton_("fa-table-cells-large", "Cuadrícula", () => { currentView = "grid"; render(); }, "is-active");
    const rowButton = makeActionButton_("fa-list", "Filas", () => { currentView = "rows"; render(); });
    const trashButton = makeActionButton_("fa-trash-can", "Papelera", () => runLockedAction_(trashButton, "toggle-trash", "library", async () => {
        inTrash = !inTrash;
        selectedIds.clear();
        if (inTrash) {
            try {
                // La carga inicial del inventario y la papelera no deben competir entre sí.
                if (loadAllPromise) await loadAllPromise;
                if (!trashLoaded) await loadTrash();
            } catch (error) { logStage_("library.trash.read", error); }
        }
        refreshCategoryOptions_();
        render();
    }));
    const refreshButton = makeActionButton_("fa-rotate", "Actualizar", () => runLockedAction_(refreshButton, "refresh", "library", loadAll));
    const createFolderButton = makeActionButton_("fa-folder-plus", "Nueva carpeta", () => runLockedAction_(createFolderButton, "create-folder", "library", createFolder));
    filterBar.append(search, imageStateSelect, categorySelect);
    actionBar.append(gridButton, rowButton, trashButton, refreshButton, createFolderButton);
    toolbar.append(filterBar, actionBar);

    const statusLine = document.createElement("div");
    statusLine.className = "gpi-library-status";
    statusLine.setAttribute("aria-live", "polite");
    const bulkBar = document.createElement("div");
    bulkBar.className = "gpi-library-bulkbar";
    bulkBar.setAttribute("aria-label", "Acciones de imágenes seleccionadas");
    const content = document.createElement("main");
    content.className = "gpi-library-content";
    const footer = document.createElement("footer");
    footer.className = "gpi-library-footer";
    const countLabel = document.createElement("span");
    const sourceLabel = document.createElement("span");
    footer.append(countLabel, sourceLabel);
    shell.append(header, toolbar, statusLine, bulkBar, content, footer);
    root.appendChild(shell);
    document.body.appendChild(root);

    search.addEventListener("input", () => { currentQuery = search.value.trim().toLowerCase(); render(); });
    imageStateSelect.addEventListener("change", () => { currentImageState = imageStateSelect.value; render(); });
    categorySelect.addEventListener("change", () => { currentCategoryId = categorySelect.value; render(); });
    root.addEventListener("click", event => {
        if (event.target === root) { close(); return; }
        if (!event.target.closest(".gpi-library-action-button")) {
            if (expandedActionButton) {
                expandedActionButton.classList.remove("is-expanded");
                expandedActionButton.setAttribute("aria-expanded", "false");
                expandedActionButton = null;
            }
        }
        if (!event.target.closest(".gpi-library-card-menu-wrap")) closeCardMenu_();
    });
    const keyHandler = event => {
        if (!active) return;
        if (event.key === "Escape") {
            if (openCardMenu) closeCardMenu_();
            else if (expandedActionButton) { expandedActionButton.classList.remove("is-expanded"); expandedActionButton.setAttribute("aria-expanded", "false"); expandedActionButton = null; }
            else if (lightboxOverlay) closeLightbox();
            else if (detailOverlay) closeDetails();
            else close();
        }
    };
    document.addEventListener("keydown", keyHandler);

    function makeButton_(label, className, handler) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className || "gpi-library-button";
        button.textContent = label;
        if (typeof handler === "function") button.addEventListener("click", handler);
        return button;
    }
    function makeActionButton_(iconName, label, handler, extraClass = "") {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "gpi-library-button gpi-library-action-button " + extraClass;
        button.setAttribute("aria-label", label);
        button.setAttribute("title", label);
        button.setAttribute("aria-expanded", "false");
        const icon = document.createElement("i");
        icon.className = "fa-solid " + iconName;
        icon.setAttribute("aria-hidden", "true");
        const text = document.createElement("span");
        text.className = "gpi-library-action-label";
        text.textContent = label;
        button.append(icon, text);
        if (typeof handler === "function") button.addEventListener("click", event => {
            event.stopPropagation();
            setExpandedAction_(button);
            handler(event);
        });
        return button;
    }
    function setExpandedAction_(button) {
        if (expandedActionButton && expandedActionButton !== button) {
            expandedActionButton.classList.remove("is-expanded");
            expandedActionButton.setAttribute("aria-expanded", "false");
        }
        const collapse = expandedActionButton === button && button.classList.contains("is-expanded");
        expandedActionButton = collapse ? null : button;
        if (!collapse) {
            button.classList.add("is-expanded");
            button.setAttribute("aria-expanded", "true");
        } else {
            button.classList.remove("is-expanded");
            button.setAttribute("aria-expanded", "false");
        }
    }
    async function runLockedAction_(button, action, key, operation) {
        const lockKey = action + ":" + key;
        if (actionLocks.has(lockKey)) return false;
        actionLocks.add(lockKey);
        const previous = button ? button.innerHTML : "";
        if (button) {
            button.disabled = true;
            button.classList.add("is-loading");
            const spinner = document.createElement("i");
            spinner.className = "fa-solid fa-spinner fa-spin";
            spinner.setAttribute("aria-hidden", "true");
            button.prepend(spinner);
        }
        try { await operation(); return true; }
        finally {
            actionLocks.delete(lockKey);
            if (button && button.isConnected) {
                button.disabled = false;
                button.classList.remove("is-loading");
                button.innerHTML = previous;
                if (button.classList.contains("gpi-library-card-menu-toggle")) {
                    button.classList.remove("is-expanded");
                    button.setAttribute("aria-expanded", "false");
                    if (expandedActionButton === button) expandedActionButton = null;
                }
            }
        }
    }
    function closeCardMenu_() {
        if (openCardMenu && expandedActionButton && openCardMenu.contains(expandedActionButton)) {
            expandedActionButton.classList.remove("is-expanded");
            expandedActionButton.setAttribute("aria-expanded", "false");
            expandedActionButton = null;
        }
        if (openCardMenu && openCardMenu.isConnected) openCardMenu.remove();
        openCardMenu = null;
    }
    function makeSelect_(label, values) {
        const select = document.createElement("select");
        select.setAttribute("aria-label", label);
        values.forEach(([value, text]) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = text;
            select.appendChild(option);
        });
        return select;
    }
    function logStage_(stage, error, level = "error") {
        const message = String(error && error.message || error || "Error desconocido");
        const method = console[level] || console.error;
        method.call(console, "[IMÁGENES][Biblioteca][" + stage + "]", message);
        try { if (typeof onDiagnostic === "function") onDiagnostic("[Biblioteca imágenes] [" + stage + "] " + message, level === "warn" ? "warning" : "error"); } catch (diagnosticError) { console.warn("[IMÁGENES][Biblioteca][diagnostic-forward]", diagnosticError); }
    }
    function reportWarnings_() {
        warnings.forEach((warning, index) => {
            try { if (typeof onDiagnostic === "function") onDiagnostic("[Biblioteca imágenes] [warning." + (index + 1) + "] " + String(warning), "warning"); }
            catch (error) { console.warn("[IMÁGENES][Biblioteca][warning-forward]", error); }
        });
    }
    function setStatus_(message, kind = "") {
        statusLine.textContent = String(message || "");
        statusLine.classList.toggle("is-error", kind === "error");
        statusLine.classList.toggle("is-warning", kind === "warning");
        statusLine.classList.toggle("is-success", kind === "success");
    }
    function ensureActive_() {
        if (!active || !isCurrentSession()) {
            if (active) close();
            return false;
        }
        return true;
    }
    async function call_(action, payload = {}, timeoutMs = LIBRARY_ACTION_TIMEOUT_) {
        if (!ensureActive_()) throw new Error("La sesión o la Biblioteca ya no está activa.");
        return routeActionWithRetry(action, { ...getSessionPayload(), ...payload }, {
            timeoutMs, maxAttempts: 2, retryDelayMs: 450,
            shouldContinue: () => active && isCurrentSession()
        });
    }
    function fileId_(item) {
        const raw = String(item && (item.archivo_drive_id || item.driveFileId || item.url_visualizacion || item.url_anterior) || "").trim();
        if (/^[A-Za-z0-9_-]{20,}$/.test(raw)) return raw;
        const match = raw.match(/(?:file\/d\/|[?&]id=|googleusercontent\.com\/d\/)([A-Za-z0-9_-]{20,})/i);
        return match ? match[1] : "";
    }
    function recordKey_(item) {
        return String(item && (item.id_reemplazo || item.archivo_drive_id) || "");
    }
    function typeOf_(item) {
        const type = String(item && (item.tipo_registro || item.origen_registro) || "").trim().toLowerCase();
        const origin = String(item && item.origen_registro || "").trim().toLowerCase();
        if (origin === "aporte_vehiculo") return "aporte_vehiculo";
        if (type === "candidata_aporte" && origin === "feedback_suggestion") return "candidata_aporte";
        if (type.includes("sin_uso") || origin === "auditoria_drive") return "sin_uso_detectado";
        return "reemplazada";
    }
    function isVehicleContributionImage_(item) {
        return String(item && item.origen_registro || "").trim().toLowerCase() === "aporte_vehiculo";
    }
    function statusOf_(item) { return String(item && item.estado || "sin_estado").trim().toLowerCase(); }
    function imageStateOf_(item) {
        const type = String(item && (item.tipo_registro || item.origen_registro) || "").trim().toLowerCase();
        const origin = String(item && item.origen_registro || "").trim().toLowerCase();
        if (type.includes("sin_uso") || origin === "auditoria_drive") return "sin_uso";
        if (type === "candidata_aporte" && origin === "feedback_suggestion") return "candidata";
        if (statusOf_(item) === "historica") return "historica";
        if (type === "reemplazada" || origin === "reemplazo") return "reemplazada";
        return "no_determinada";
    }
    function categoryPathForRecord_(item) {
        const rawPath = String(item && (item.ubicacion_actual || item.ubicacion_original) || "").trim();
        if (!rawPath) return "";
        const segments = rawPath.split(/[\\/]+/).map(segment => segment.trim()).filter(Boolean);
        const rootIndex = segments.findIndex(segment => segment.toLocaleLowerCase() === "cortes");
        if (rootIndex < 0 || !segments[rootIndex + 1]) return "";
        return ("Cortes/" + segments[rootIndex + 1]).toLocaleLowerCase();
    }
    function refreshCategoryOptions_() {
        const selected = currentCategoryId;
        const categories = new Map();
        [records, reviewRecords, trashRecords].forEach(collection => {
            (Array.isArray(collection) ? collection : []).forEach(item => {
                const rawPath = String(item && (item.ubicacion_actual || item.ubicacion_original) || "").trim();
                if (!rawPath) return;
                const segments = rawPath.split(/[\\/]+/).map(segment => segment.trim()).filter(Boolean);
                const rootIndex = segments.findIndex(segment => segment.toLocaleLowerCase() === "cortes");
                if (rootIndex < 0 || !segments[rootIndex + 1]) return;
                const name = segments[rootIndex + 1];
                const key = ("Cortes/" + name).toLocaleLowerCase();
                if (!categories.has(key)) categories.set(key, name);
            });
        });
        categorySelect.replaceChildren();
        const all = document.createElement("option");
        all.value = "all"; all.textContent = "Todas las categorías";
        categorySelect.appendChild(all);
        Array.from(categories.entries()).sort((a, b) => a[1].localeCompare(b[1])).forEach(([key, name]) => {
            const option = document.createElement("option");
            option.value = key; option.textContent = name;
            categorySelect.appendChild(option);
        });
        categorySelect.value = categories.has(selected) ? selected : "all";
        currentCategoryId = categorySelect.value;
    }
    function isInTrash_(item) { return ["en_papelera", "eliminacion_pendiente"].includes(statusOf_(item)); }
    function imageSource_(item) {
        return String(item && (item.url_visualizacion || item.archivo_drive_id || item.url_anterior) || fileId_(item));
    }
    function uniqueRecords_(items) {
        const seen = new Set();
        return (Array.isArray(items) ? items : []).filter(item => {
            const key = recordKey_(item);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }
    async function hydrateCache_() {
        if (typeof offline.getReplacedImagesLibraryCache !== "function") return;
        try {
            const snapshot = await offline.getReplacedImagesLibraryCache(ownerId);
            if (!snapshot || !ensureActive_()) return;
            records = Array.isArray(snapshot.data) ? snapshot.data.filter(item => !isVehicleContributionImage_(item)) : [];
            reviewRecords = Array.isArray(snapshot.review) ? snapshot.review.filter(item => !isVehicleContributionImage_(item)) : [];
            refreshCategoryOptions_();
            schemaStatus = String(snapshot.schemaStatus || "cached");
            warnings = Array.isArray(snapshot.warnings) ? snapshot.warnings : [];
            reportWarnings_();
            setStatus_("Se muestra una copia local mientras se verifica el inventario.", "warning");
            render();
        } catch (error) {
            logStage_("cache.read", error, "warn");
        }
    }
    async function saveCache_() {
        if (typeof offline.saveReplacedImagesLibraryCache !== "function") return;
        try {
            await offline.saveReplacedImagesLibraryCache(ownerId, {
                ownerId, data: records, review: reviewRecords, schemaStatus,
                referenceCheckStatus, warnings, timestamp: Date.now()
            });
        } catch (error) { logStage_("cache.write", error, "warn"); }
    }
    async function loadData() {
        warnings = [];
        setStatus_("Consultando candidatos y registros del inventario...");
        let imageInventoryCandidates = [];
        try {
            const catalog = await call_("getContributionCandidates", {
                limit: 500, includeImageInventoryCandidates: true
            }, 45000);
            if (catalog && catalog.status === "success" && Array.isArray(catalog.imageInventoryCandidates)) {
                imageInventoryCandidates = catalog.imageInventoryCandidates;
            } else throw new Error(catalog && catalog.message || "CATALOG no confirmó los candidatos.");
        } catch (error) {
            logStage_("catalog.candidates", error, "warn");
            warnings = ["No se pudieron actualizar los candidatos desde CATALOG."];
        }
        const response = await call_("getReplacedImages", { imageInventoryCandidates });
        if (!response || response.status !== "success" || !Array.isArray(response.data) || !Array.isArray(response.review)) {
            throw new Error(response && response.message || "ADMIN no devolvió el inventario completo.");
        }
        schemaStatus = String(response.schemaStatus || "error");
        referenceCheckStatus = String(response.referenceCheckStatus || "unavailable");
        warnings = (Array.isArray(response.warnings) ? response.warnings : []).concat(warnings);
        reportWarnings_();
        records = uniqueRecords_(response.data.filter(item => !isInTrash_(item) && !isVehicleContributionImage_(item)));
        reviewRecords = Array.isArray(response.review) ? response.review.filter(item => !isVehicleContributionImage_(item)) : [];
        refreshCategoryOptions_();
        await saveCache_();
        setStatus_(schemaStatus === "ready"
            ? "Inventario actualizado. " + records.length + " imágenes disponibles."
            : "El esquema requiere revisión: " + schemaStatus,
            schemaStatus === "ready" ? "success" : "warning");
    }
    let trashLoaded = false, trashLoadPromise = null;
    async function loadTrash() {
        if (trashLoaded) return;
        if (trashLoadPromise) return trashLoadPromise;
        const request = (async () => {
            setStatus_("Consultando papelera de Drive...");
            const response = await call_("getCortesImageTrash", {});
            if (!response || response.status !== "success" || !Array.isArray(response.data)) {
                throw new Error(response && response.message || "ADMIN no pudo consultar la papelera.");
            }
            trashRecords = uniqueRecords_(response.data);
            refreshCategoryOptions_();
            trashLoaded = true;
            setStatus_(trashRecords.length + " imágenes en papelera.", "success");
        })();
        trashLoadPromise = request;
        try { await request; }
        finally { if (trashLoadPromise === request) trashLoadPromise = null; }
    }
    async function loadFolders() {
        const response = await call_("getCortesImageFolders", {});
        if (!response || response.status !== "success" || !Array.isArray(response.folders)) {
            throw new Error(response && response.message || "No se pudo consultar el árbol de carpetas.");
        }
        folders = response.folders;
        rootFolderId = String(response.rootFolderId || "");
        if (!rootFolderId || !folders.some(folder => String(folder.id) === rootFolderId)) {
            throw new Error("La respuesta de carpetas no identifica la raíz de Cortes.");
        }
        // La jerarquía se conserva para mover/crear carpetas; las categorías del filtro
        // se obtienen exclusivamente de la ruta registrada en cada imagen.
        refreshCategoryOptions_();
    }
    let loadAllPromise = null;
    async function loadAll() {
        if (!ensureActive_()) return;
        if (loadAllPromise) return loadAllPromise;
        trashLoaded = false;
        const request = (async () => {
            try { await loadData(); } catch (error) { logStage_("library.inventory.read", error); }
            if (inTrash) {
                try { await loadTrash(); } catch (error) { logStage_("library.trash.read", error); }
            }
            render();
        })();
        loadAllPromise = request;
        try { await request; }
        finally { if (loadAllPromise === request) loadAllPromise = null; }
    }
    function filteredRecords_() {
        let source = inTrash ? trashRecords : records;
        return source.filter(item => {
            if (!inTrash && isInTrash_(item)) return false;
            if (!inTrash && currentImageState !== "all" && imageStateOf_(item) !== currentImageState) return false;
            if (currentCategoryId !== "all" && categoryPathForRecord_(item) !== currentCategoryId) return false;
            if (currentQuery) {
                const text = [
                    item.nombre_archivo, item.referencia_texto, item.registro_id, item.campo,
                    item.ubicacion_original, item.ubicacion_actual, item.tipo_contenido,
                    item.asociacion_estado, item.asociacion_confianza
                ].join(" ").toLowerCase();
                if (!text.includes(currentQuery)) return false;
            }
            return true;
        });
    }
    let listImagePriority_ = 0;
    function render() {
        if (!ensureActive_() || bulkActionInProgress) return;
        listImagePriority_ = 0;
        closeCardMenu_();
        gridButton.classList.toggle("is-active", currentView === "grid");
        rowButton.classList.toggle("is-active", currentView === "rows");
        trashButton.classList.toggle("is-active", inTrash);
        imageStateSelect.disabled = inTrash;
        content.replaceChildren();
        bulkBar.replaceChildren();
        const visible = filteredRecords_();
        const total = (inTrash ? trashRecords : records).length;
        countLabel.textContent = visible.length + " de " + total + " imágenes";
        sourceLabel.textContent = schemaStatus === "ready" ? "Hoja: Imagenes_Reemplazadas" : "Inventario pendiente de revisión";
        if (selectedIds.size) {
            const count = document.createElement("strong");
            count.textContent = selectedIds.size + " seleccionadas";
            bulkBar.appendChild(count);
            if (inTrash) {
                bulkBar.appendChild(makeActionButton_("fa-rotate-left", "Recuperar seleccionadas", () => runLockedAction_(bulkRestoreButton, "bulk-restore", "selection", () => bulkAction_("restore"))));
                var bulkRestoreButton = bulkBar.lastElementChild;
                bulkBar.appendChild(makeActionButton_("fa-trash", "Eliminar definitivamente", () => runLockedAction_(bulkPermanentButton, "bulk-permanent", "selection", () => bulkAction_("permanent")), "is-danger"));
                var bulkPermanentButton = bulkBar.lastElementChild;
            } else {
                bulkBar.appendChild(makeActionButton_("fa-folder-open", "Mover seleccionadas", () => openMoveDialog_(visible.filter(item => selectedIds.has(recordKey_(item))))));
                bulkBar.appendChild(makeActionButton_("fa-trash-can", "Enviar a papelera", () => runLockedAction_(bulkTrashButton, "bulk-trash", "selection", () => bulkAction_("trash")), "is-danger"));
                var bulkTrashButton = bulkBar.lastElementChild;
            }
            bulkBar.appendChild(makeActionButton_("fa-xmark", "Limpiar selección", () => { selectedIds.clear(); render(); }));
        }
        if (!visible.length) {
            const empty = document.createElement("div");
            empty.className = "gpi-library-empty";
            empty.textContent = inTrash ? "La papelera no contiene imágenes registradas." : "No se encontraron imágenes con estos filtros.";
            content.appendChild(empty);
            return;
        }
        const list = document.createElement("div");
        list.className = "gpi-library-items " + (currentView === "grid" ? "is-grid" : "is-rows");
        visible.forEach(item => list.appendChild(renderItem_(item)));
        content.appendChild(list);
    }
    function renderItem_(item) {
        const card = document.createElement("article");
        card.className = "gpi-library-item";
        const key = recordKey_(item);
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = selectedIds.has(key);
        checkbox.setAttribute("aria-label", "Seleccionar " + String(item.nombre_archivo || "imagen"));
        checkbox.addEventListener("change", () => {
            if (checkbox.checked) selectedIds.add(key); else selectedIds.delete(key);
            render();
        });
        const selectWrap = document.createElement("label");
        selectWrap.className = "gpi-library-select";
        selectWrap.append(checkbox, document.createTextNode("Seleccionar"));
        const imageButton = document.createElement("button");
        imageButton.type = "button";
        imageButton.className = "gpi-library-preview";
        imageButton.setAttribute("aria-label", "Abrir imagen ampliada");
        const image = document.createElement("img");
        const source = imageSource_(item);
        image.alt = String(item.nombre_archivo || "Imagen de Biblioteca");
        image.loading = listImagePriority_++ < 12 ? "eager" : "lazy";
        image.decoding = "async";
        image.referrerPolicy = "no-referrer";
        image.addEventListener("load", () => { image.classList.add("is-loaded"); }, { once: true });
        image.addEventListener("error", () => { image.classList.add("is-broken"); }, { once: true });
        image.src = getImageUrl(source, currentView === "grid" ? 360 : 240);
        imageButton.appendChild(image);
        imageButton.addEventListener("click", () => openLightbox_(item));
        const info = document.createElement("div");
        info.className = "gpi-library-item-info";
        const name = document.createElement("strong");
        name.textContent = String(item.nombre_archivo || fileId_(item) || "Imagen sin nombre");
        const type = document.createElement("span");
        type.className = "gpi-library-tag";
        type.textContent = typeLabel_(item);
        const status = document.createElement("span");
        status.className = "gpi-library-status-tag";
        status.textContent = statusLabel_(item);
        const vehicle = document.createElement("span");
        vehicle.className = "gpi-library-meta";
        vehicle.textContent = String(item.referencia_texto || item.registro_id || "Sin vehículo asociado");
        const field = document.createElement("span");
        field.className = "gpi-library-meta";
        field.textContent = String(item.campo || item.tipo_contenido || "");
        info.append(name, type, status, vehicle, field);
        const menuWrap = document.createElement("div");
        menuWrap.className = "gpi-library-card-menu-wrap";
        const menuToggle = makeActionButton_("fa-ellipsis-vertical", "Acciones", event => {
            event.stopPropagation();
            if (openCardMenu && openCardMenu !== menu) closeCardMenu_();
            if (menu.isConnected) { closeCardMenu_(); return; }
            menuWrap.appendChild(menu);
            openCardMenu = menu;
        });
        menuToggle.classList.add("gpi-library-card-menu-toggle");
        const menu = document.createElement("div");
        menu.className = "gpi-library-card-menu";
        menu.setAttribute("role", "menu");
        const addMenuAction = (icon, label, action, kind = "") => {
            const button = makeActionButton_(icon, label, () => {
                closeCardMenu_();
                runLockedAction_(menuToggle, action, key, () => action === "details" ? showDetails_(item) : action === "move" ? openMoveDialog_([item]) : action === "trash" ? trashItem_(item) : action === "restore" ? restoreItem_(item) : action === "delete-permanent" ? permanentlyDeleteItem_(item) : markInUse_(item));
            }, kind);
            button.classList.add("gpi-library-menu-item");
            button.setAttribute("role", "menuitem");
            menu.appendChild(button);
        };
        addMenuAction("fa-circle-info", "Detalles", "details");
        if (inTrash) {
            addMenuAction("fa-rotate-left", "Recuperar", "restore");
            addMenuAction("fa-trash", "Eliminar definitivamente", "delete-permanent", "is-danger");
        } else {
            addMenuAction("fa-folder-open", "Mover", "move");
            addMenuAction("fa-trash-can", "Enviar a papelera", "trash", "is-danger");
            if (typeOf_(item) !== "candidata_aporte" && statusOf_(item) === "requiere_revision") addMenuAction("fa-circle-check", "Marcar en uso", "mark-in-use");
        }
        menuWrap.appendChild(menuToggle);
        card.append(menuWrap, selectWrap, imageButton, info);
        return card;
    }
    function typeLabel_(item) {
        const type = typeOf_(item);
        const imageState = imageStateOf_(item);
        return type === "sin_uso_detectado" ? "Sin uso detectada" :
            type === "candidata_aporte" ? "Candidata" :
            type === "aporte_vehiculo" ? "Aportación de corte" :
            imageState === "historica" ? "Histórica" :
            imageState === "no_determinada" ? "No determinada" : "Reemplazada";
    }
    function statusLabel_(item) {
        const status = statusOf_(item);
        const labels = {
            sin_uso_detectado: "Sin uso", historica: "Histórica", restablecida: "Restablecida",
            requiere_revision: "Pendiente de revisión", en_uso: "Aprobada / en uso",
            cancelada: "Rechazada", en_papelera: "En papelera",
            eliminacion_pendiente: "Eliminación pendiente"
        };
        return labels[status] || status.replace(/_/g, " ");
    }
    function showDetails_(item) {
        closeDetails();
        detailOverlay = document.createElement("div");
        detailOverlay.className = "gpi-library-detail-overlay";
        const panel = document.createElement("section");
        panel.className = "gpi-library-detail";
        const title = document.createElement("h3");
        title.textContent = "Información de la imagen";
        const closeBtn = makeButton_("Cerrar", "gpi-library-button", closeDetails);
        const head = document.createElement("div");
        head.className = "gpi-library-detail-head";
        head.append(title, closeBtn);
        const image = document.createElement("img");
        image.src = getImageUrl(imageSource_(item), 700);
        image.alt = String(item.nombre_archivo || "Imagen");
        image.className = "gpi-library-detail-image";
        const fields = [
            ["ID de registro", item.id_reemplazo],
            ["ID de Drive", fileId_(item)],
            ["Nombre", item.nombre_archivo],
            ["Origen", item.origen_registro],
            ["Tipo de registro", item.tipo_registro],
            ["Estado", statusLabel_(item)],
            ["Vehículo / modelo", item.referencia_texto || item.registro_id],
            ["ID de vehículo", item.registro_id],
            ["Campo relacionado", item.campo],
            ["MIME", item.tipo_mime],
            ["Formato", item.formato_archivo],
            ["Tamaño (bytes)", item.tamano_bytes],
            ["Fecha de creación", item.fecha_creacion_drive],
            ["Fecha de detección", item.fecha_deteccion],
            ["Fecha de modificación", item.fecha_modificacion_drive],
            ["Ubicación original", item.ubicacion_original],
            ["Ubicación actual", item.ubicacion_actual],
            ["ID de carpeta", item.drive_folder_id],
            ["Estado de asociación", item.asociacion_estado],
            ["Confianza de asociación", item.asociacion_confianza],
            ["Candidatos de asociación", item.asociacion_candidatos_json],
            ["Auditoría", item.ultima_auditoria_id],
            ["Resultado de inventario", item.resultado_inventario],
            ["Detalle", item.detalle_resultado_inventario],
            ["URL de visualización", item.url_visualizacion || item.url_anterior]
        ];
        const grid = document.createElement("dl");
        grid.className = "gpi-library-detail-fields";
        fields.forEach(([label, value]) => {
            if (value === undefined || value === null || value === "") return;
            const term = document.createElement("dt"); term.textContent = label;
            const detail = document.createElement("dd"); detail.textContent = String(value);
            grid.append(term, detail);
        });
        panel.append(head, image, grid);
        detailOverlay.appendChild(panel);
        detailOverlay.addEventListener("click", event => { if (event.target === detailOverlay) closeDetails(); });
        root.appendChild(detailOverlay);
    }
    function closeDetails() {
        if (detailOverlay) { detailOverlay.querySelectorAll("img").forEach(image => thumbnailObjectUrls.release(image)); detailOverlay.remove(); }
        detailOverlay = null;
    }
    function openLightbox_(item) {
        closeLightbox();
        lightboxOverlay = document.createElement("div");
        lightboxOverlay.className = "gpi-library-lightbox";
        const panel = document.createElement("section");
        panel.className = "gpi-library-lightbox-panel";
        const image = document.createElement("img");
        image.src = getImageUrl(imageSource_(item), 1600);
        image.alt = String(item.nombre_archivo || "Imagen ampliada");
        let zoom = 1;
        const zoomLabel = document.createElement("span");
        zoomLabel.textContent = "100%";
        const setZoom = value => { zoom = Math.max(0.5, Math.min(4, value)); image.style.transform = "scale(" + zoom + ")"; zoomLabel.textContent = Math.round(zoom * 100) + "%"; };
        const controls = document.createElement("div");
        controls.className = "gpi-library-lightbox-controls";
        controls.append(
            makeButton_("−", "gpi-library-button", () => setZoom(zoom - 0.25)),
            zoomLabel,
            makeButton_("+", "gpi-library-button", () => setZoom(zoom + 0.25)),
            makeButton_("Restablecer", "gpi-library-button", () => setZoom(1)),
            makeButton_("Cerrar", "gpi-library-button", closeLightbox)
        );
        panel.append(image, controls);
        lightboxOverlay.appendChild(panel);
        lightboxOverlay.addEventListener("click", event => { if (event.target === lightboxOverlay) closeLightbox(); });
        root.appendChild(lightboxOverlay);
    }
    function closeLightbox() {
        if (lightboxOverlay) { lightboxOverlay.querySelectorAll("img").forEach(image => thumbnailObjectUrls.release(image)); lightboxOverlay.remove(); }
        lightboxOverlay = null;
    }
    async function openMoveDialog_(items) {
        if (!items.length) return;
        if (!folders.length) {
            try { await loadFolders(); }
            catch (error) { logStage_("library.folders.read.before-move", error); return; }
        }
        if (!folders.length) return;
        closeDetails();
        const overlay = document.createElement("div");
        overlay.className = "gpi-library-detail-overlay";
        const panel = document.createElement("section");
        panel.className = "gpi-library-dialog";
        const title = document.createElement("h3"); title.textContent = "Mover imágenes";
        const select = makeSelect_("Carpeta de destino", folders.map(folder => [String(folder.id), String(folder.path || folder.name)]));
        const cancel = makeButton_("Cancelar", "gpi-library-button", () => overlay.remove());
        const move = makeActionButton_("fa-folder-open", "Mover", () => runLockedAction_(move, "move", items.map(recordKey_).join(","), async () => {
            try {
                const batchSize = 100;
                let movedCount = 0;
                const failures = [];
                for (let offset = 0; offset < items.length; offset += batchSize) {
                    const batch = items.slice(offset, offset + batchSize);
                    const response = await call_("imageLibraryBatchAction", {
                        operation: "move", targetFolderId: select.value,
                        items: batch.map(item => ({ id_reemplazo: item.id_reemplazo }))
                    });
                    if (!response || response.status !== "success" || !Array.isArray(response.results) ||
                        response.results.length !== batch.length) {
                        throw new Error(response && response.message || "ADMIN no confirmó todos los movimientos del lote.");
                    }
                    response.results.forEach(result => {
                        if (result && result.status === "success") movedCount++;
                        else failures.push(result && (result.message || result.identity) || "Movimiento no confirmado");
                    });
                }
                if (failures.length) {
                    throw new Error(failures.length + " de " + items.length + " movimientos requieren reintento: " + failures.join(" | "));
                }
                overlay.remove();
                setStatus_(movedCount + " imagen(es) movidas mediante " + Math.ceil(items.length / 100) + " lote(s) ADMIN.", "success");
                await loadAll();
            } catch (error) { logStage_("move.drive", error); }
        }), "is-primary");
        panel.append(title, select, cancel, move);
        overlay.appendChild(panel);
        overlay.addEventListener("click", event => { if (event.target === overlay) overlay.remove(); });
        root.appendChild(overlay);
    }
    async function moveItem_(item, targetFolderId) {
        const response = await call_("moveReplacedImage", { id_reemplazo: item.id_reemplazo, targetFolderId });
        if (!response || response.status !== "success") throw new Error(response && response.message || "No se pudo mover la imagen.");
    }
    async function createFolder() {
        const name = window.prompt("Nombre de la nueva carpeta:");
        if (!name || !name.trim()) return;
        const selectedParent = currentCategoryId !== "all"
            ? folders.find(folder => String(folder.path || "").split(/[\\/]+/).filter(Boolean).join("/").toLocaleLowerCase() === currentCategoryId)
            : null;
        const parentFolderId = currentCategoryId !== "all" ? String(selectedParent && selectedParent.id || "") : rootFolderId;
        if (!parentFolderId) { logStage_("folder.parent.missing", new Error("No se encontró la carpeta de la categoría seleccionada.")); return; }
        try {
            const response = await call_("createCortesImageFolder", { name: name.trim(), parentFolderId });
            if (!response || response.status !== "success") throw new Error(response && response.message || "No se pudo crear la carpeta.");
            await loadFolders();
            setStatus_("Carpeta creada.", "success");
        } catch (error) { logStage_("folder.create", error); }
    }
    async function trashItem_(item) {
        try {
            const response = await call_("deleteReplacedImage", { id_reemplazo: item.id_reemplazo });
            if (!response || response.status !== "success" || response.driveTrashed !== true ||
                response.inventoryRowRetained !== true || response.inventoryStatus !== "en_papelera") {
                throw new Error(response && response.message || "ADMIN no confirmó el envío a papelera con fila conservada.");
            }
            records = records.filter(record => recordKey_(record) !== recordKey_(item));
            reviewRecords = reviewRecords.filter(record => recordKey_(record) !== recordKey_(item));
            trashRecords = uniqueRecords_([Object.assign({}, item, {
                estado: "en_papelera", estado_previo_papelera: item.estado || "historica",
                inventoryRecord: true, driveTrashVerified: true
            })].concat(trashRecords));
            selectedIds.delete(recordKey_(item));
            await saveCache_();
            setStatus_("Imagen enviada a papelera; el registro se conservó.", "success");
            render();
        } catch (error) { logStage_("trash.drive/sheet", error); }
    }
    async function restoreItem_(item) {
        try {
            const id = fileId_(item);
            const response = await call_("restoreReplacedImageFromTrash", { fileId: id });
            if (!response || response.status !== "success" || response.driveRestored !== true) {
                throw new Error(response && response.message || "ADMIN no confirmó la restauración.");
            }
            trashRecords = trashRecords.filter(record => recordKey_(record) !== recordKey_(item));
            await loadData();
            setStatus_("Imagen restaurada a su carpeta original.", "success");
            render();
        } catch (error) { logStage_("restore.drive/sheet", error); }
    }
    async function permanentlyDeleteItem_(item) {
        const id = fileId_(item);
        if (!id) return;
        if (!window.confirm("Esta acción eliminará definitivamente el archivo de Google Drive y su registro. ¿Continuar?")) return;
        try {
            const response = await call_("permanentlyDeleteReplacedImage", { fileId: id });
            if (!response || response.status !== "success" || response.permanentlyDeleted !== true ||
                (item.inventoryRecord === true && response.inventoryRowRemoved !== true)) {
                throw new Error(response && response.message || "ADMIN no confirmó la eliminación definitiva del archivo y su registro.");
            }
            trashRecords = trashRecords.filter(record => recordKey_(record) !== recordKey_(item));
            refreshCategoryOptions_();
            if (typeof offline.removeThumbnail === "function") await offline.removeThumbnail(id).catch(() => {});
            await saveCache_();
            setStatus_("Imagen y registro eliminados definitivamente; caché invalidada.", "success");
            render();
        } catch (error) { logStage_("delete.permanent/cache.invalidate", error); }
    }
    async function markInUse_(item) {
        try {
            const response = await call_("markReplacedImageInUse", { id_reemplazo: item.id_reemplazo });
            if (!response || response.status !== "success") throw new Error(response && response.message || "No se pudo marcar la imagen como en uso.");
            await loadData(); render();
        } catch (error) { logStage_("inventory.mark-in-use", error); }
    }
    async function bulkAction_(action) {
        const chosen = (inTrash ? trashRecords : records).filter(item => selectedIds.has(recordKey_(item)));
        if (!chosen.length) return;
        if (action === "permanent" && !window.confirm("Se eliminarán definitivamente " + chosen.length + " archivo(s) de Drive y sus registros. ¿Continuar?")) return;
        if (!["trash", "restore", "permanent"].includes(action)) {
            logStage_("bulk.action.invalid", new Error("Acción por lote no reconocida: " + action));
            return;
        }
        bulkActionInProgress = true;
        const failedKeys = new Set();
        let succeeded = 0;
        try {
            const batchSize = 100;
            for (let offset = 0; offset < chosen.length; offset += batchSize) {
                const batch = chosen.slice(offset, offset + batchSize);
                const items = batch.map(item => action === "trash"
                    ? { id_reemplazo: item.id_reemplazo }
                    : { fileId: fileId_(item) });
                let response;
                try {
                    response = await call_("imageLibraryBatchAction", { operation: action, items });
                    if (!response || response.status !== "success" || !Array.isArray(response.results) ||
                        response.results.length !== batch.length) {
                        throw new Error(response && response.message || "ADMIN no devolvió un resultado individual para cada imagen del lote.");
                    }
                } catch (batchError) {
                    batch.forEach(item => failedKeys.add(recordKey_(item)));
                    logStage_("bulk." + action + ".batch", batchError);
                    continue;
                }
                response.results.forEach((result, index) => {
                    const item = batch[index];
                    const key = recordKey_(item);
                    if (!result || result.index !== index || result.status !== "success") {
                        failedKeys.add(key);
                        logStage_("bulk." + action + ".item", new Error(result && result.message || "ADMIN no confirmó la operación para " + key));
                        return;
                    }
                    succeeded++;
                    if (action === "trash") {
                        records = records.filter(record => recordKey_(record) !== key);
                        reviewRecords = reviewRecords.filter(record => recordKey_(record) !== key);
                        trashRecords = uniqueRecords_([Object.assign({}, item, {
                            estado: "en_papelera", estado_previo_papelera: item.estado || "historica",
                            inventoryRecord: true, driveTrashVerified: true
                        })].concat(trashRecords));
                    } else {
                        trashRecords = trashRecords.filter(record => recordKey_(record) !== key);
                        if (action === "permanent" && typeof offline.removeThumbnail === "function") {
                            const id = fileId_(item);
                            offline.removeThumbnail(id).catch(() => {});
                        }
                    }
                });
            }
        } catch (error) {
            chosen.forEach(item => failedKeys.add(recordKey_(item)));
            logStage_("bulk." + action + ".batch", error);
        } finally {
            bulkActionInProgress = false;
        }
        selectedIds.clear();
        failedKeys.forEach(key => selectedIds.add(key));
        try {
            if (!inTrash) await loadData();
            else await loadTrash();
            await saveCache_();
        } catch (error) { logStage_("bulk.refresh", error); }
        setStatus_(
            succeeded + " de " + chosen.length + " imágenes procesadas correctamente" +
            (failedKeys.size ? "; " + failedKeys.size + " requieren reintento." : "."),
            failedKeys.size ? "warning" : "success"
        );
        render();
    }
    function close() {
        if (!active) return;
        active = false;
        document.removeEventListener("keydown", keyHandler);
        root.querySelectorAll("img").forEach(image => thumbnailObjectUrls.release(image));
        closeDetails();
        closeLightbox();
        root.remove();
    }

    await hydrateCache_();
    if (options && options.status === "trash") inTrash = true;
    await loadAll();
    if (active) {
        const firstBatch = Array.from(content.querySelectorAll(".gpi-library-preview img")).slice(0, 12);
        firstBatch.forEach(image => {
            if (typeof image.decode === "function") image.decode().catch(() => {});
        });
    }
    return { close, refresh: loadAll };
}
