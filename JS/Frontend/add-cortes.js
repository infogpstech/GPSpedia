function showConciseAlert_(message) {
    const detail = String(message || "No se pudo completar la operación.");
    console.error("[ALTA DE CORTE]", detail);
    alert(detail);
}
function escapeHtmlAttribute_(value) {
    return String(value == null ? "" : value)
        .replace(/&/g, "&amp;").replace(/"/g, "&quot;")
        .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function bindAddCutDomActions_() {
    document.getElementById("lightbox")?.addEventListener("click", () => {
        if (typeof window.cerrarLightbox === "function") window.cerrarLightbox();
    });
    document.addEventListener("click", event => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target) return;
        const preview = target.closest(".image-preview");
        if (preview && preview.nextElementSibling && typeof preview.nextElementSibling.click === "function") {
            preview.nextElementSibling.click();
            return;
        }
        const image = target.closest("img[data-lightbox-src]");
        if (image && typeof window.abrirLightbox === "function") {
            window.abrirLightbox(image.dataset.lightboxSrc, "lightbox-img");
        }
    });
    document.addEventListener("error", event => {
        const image = event.target;
        if (image instanceof HTMLImageElement &&
            (image.classList.contains("cut-item-img") || image.classList.contains("match-card-img")) &&
            image.dataset.fallbackApplied !== "true") {
            image.dataset.fallbackApplied = "true";
            image.src = IMAGE_FALLBACK_DATA_URL_;
        }
    }, true);
}
bindAddCutDomActions_();

// COMPONENT VERSION: 2.1.6
        import { routeAction } from './api-config.js';
        import { getAddCutOperationPendingOperation, saveAddCutOperationPendingOperation, removeAddCutOperationPendingOperation } from './offline.js';
        const sourceInboxItemId = typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search || '').get('sourceInboxItemId') || ''
            : '';
        async function resolveSourceInboxReport_(itemId, session, candidateReviewPending) {
            const sourceId = String(itemId || '').trim();
            if (!sourceId || candidateReviewPending === true) return false;
            try {
                const response = await routeAction('markAsResolved', {
                    itemId: sourceId, userId: session.userId, sessionToken: session.sessionToken
                });
                if (!response || response.status !== 'success') throw new Error('REPORT_RESOLUTION_UNCONFIRMED');
                return true;
            } catch (error) {
                diagnostics.warn('cut-operation.source-report-resolution-failed', {
                    stage: 'source-report', errorCode: error && error.name || 'ReportResolutionError'
                });
                alert('Aporte guardado; reporte pendiente.');
                return false;
            }
        }
        import { createDiagnosticLogger } from './diagnosticLogger.js';
        import './lightbox.js';
        import { openYouTubeUploadModal } from './youtubeUpload.js';
        import { createOverlayHistoryManager, overlayHistoryStateKey } from './overlayHistory.js';
        import { createRichTextToolbar, applyRichTextFormat, applyRichTextColor, mountRichTextEditors, syncRichTextEditorFromSource } from './rich-text.js';

        // add_cortes.html funciona como página independiente y no carga main.js.
        // Inicializa el mismo gestor para que el modal YouTube participe en el historial.
        const overlayHistory = createOverlayHistoryManager(window.history);
        window.overlayHistory = overlayHistory;

        const SESSION_KEY = 'gpsepedia_session';
        const diagnostics = createDiagnosticLogger({ debugEnabled: new URLSearchParams(window.location.search).get('gpDebug') === '1' });
        const state = {
            vehicleInfo: {},
            matches: [],
            selectedVehicleId: null,
            userId: '',
            sessionToken: '',
            timestamp: null,
            opId: null,
            // Solo operaciones recuperadas o con ID determinista necesitan preflight remoto.
            opIdRequiresServerCheck: true,
            vinDuplicateCheck: null,
            restoredFiles: {
                imagenVehiculo: null,
                imgCorte1: null
            },
            savedFiles: {
                imagenVehiculo: null,
                imgCorte1: null
            },
            isNewVehicleFlow: false
        };

        function getCurrentSessionForOwner(expectedOwnerId) {
            let session;
            try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
            catch (_) { throw new Error('SESSION_UNAVAILABLE'); }
            const userId = String(session && (session.ID || session.id) || '').trim();
            const sessionToken = String(session && session.SessionToken || '');
            if (!userId || userId !== String(expectedOwnerId || '').trim() || !sessionToken) throw new Error('SESSION_OWNER_MISMATCH');
            state.userId = userId; state.sessionToken = sessionToken;
            return { userId, sessionToken };
        }

        async function checkVinDuplicateOnce_(vinValue) {
            const vin = String(vinValue || "").trim();
            const normalizedVin = vin.toUpperCase().replace(/[^A-Z0-9]/g, "");
            const currentVehicleId = String(state.selectedVehicleId == null ? "" : state.selectedVehicleId).trim();
            const key = normalizedVin + "|" + currentVehicleId;
            const cached = state.vinDuplicateCheck;
            if (cached && cached.key === key) {
                if (cached.result) return cached.result;
                if (cached.promise) return cached.promise;
            }
            const entry = { key, result: null, promise: null };
            state.vinDuplicateCheck = entry;
            entry.promise = routeAction("checkVinDuplicate", { vin, currentVehicleId: state.selectedVehicleId })
                .then(result => {
                    if (!result || !["success", "duplicate"].includes(result.status)) {
                        throw new Error(result && result.message || "No se pudo validar el VIN.");
                    }
                    entry.result = result;
                    entry.promise = null;
                    return result;
                })
                .catch(error => {
                    if (state.vinDuplicateCheck === entry) state.vinDuplicateCheck = null;
                    throw error;
                });
            return entry.promise;
        }

        function createSupplementaryOperationId_(){const c=globalThis.crypto;if(!c||!c.getRandomValues)throw Error("SECURE_RANDOM_UNAVAILABLE");const b=new Uint8Array(16);c.getRandomValues(b);return "OP-"+Date.now()+"-"+Array.from(b,x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();}
        async function computeSupplementaryOperationHash_(p){const c=globalThis.crypto;if(!c||!c.subtle||typeof TextEncoder!=="function")throw Error("SECURE_FINGERPRINT_UNAVAILABLE");const d=p||{},v=["addSupplementaryInfo:v1",String(d.vehicleId||""),String(d.apertura||""),String(d.imgApertura||""),String(d.cableAlimen||""),String(d.cableAlimen2||""),String(d.cableAlimen3||""),String(d.imgCableAlimen||""),String(d.imgCableAlimen2||""),String(d.imgCableAlimen3||""),String(d.notaImportante||""),String(d.timestamp||"")];const hash=await c.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(v)));return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");}
        async function getOrCreateSupplementaryOperation_(payload){
            const owner=String(state.userId||"").trim(),vehicle=String(payload&&payload.vehicleId!=null?payload.vehicleId:"").trim();if(!owner||!vehicle)throw Error("SUPPLEMENTARY_OPERATION_OWNER_OR_VEHICLE_MISSING");
            const hash=await computeSupplementaryOperationHash_(payload),pending=await getAddCutOperationPendingOperation(owner);if(!pending||pending.available!==true)throw Error("SUPPLEMENTARY_OPERATION_STORAGE_UNAVAILABLE");
            let existing=pending.operation;
            if(existing&&existing.operationType==="addOrUpdateCut"&&existing.status==="completed"){
                const removed=await removeAddCutOperationPendingOperation(existing.ownerId,existing.id,existing.operationHash);
                if(!removed||removed.removed!==true)diagnostics.warn("supplementary.previous-confirmed-cut-snapshot-retained",{stage:"stage3",opId:existing.id});
                existing=null;
            }
            if(existing){const old=existing;if(old.operationType!=="addSupplementaryInfo"||old.ownerId!==owner||String(old.vehicleId)!==vehicle||old.operationHash!==hash)throw Error("SUPPLEMENTARY_PENDING_OPERATION_MISMATCH");return old;}
            const id=createSupplementaryOperationId_(),has=x=>typeof x==="string"&&x.trim()!=="",opening=has(payload.apertura)||has(payload.imgApertura),feed=["cableAlimen","cableAlimen2","cableAlimen3","imgCableAlimen","imgCableAlimen2","imgCableAlimen3"].some(k=>has(payload[k])),ids={};
            if(opening)ids.opening=createSupplementaryOperationId_();if(feed)ids.feed=createSupplementaryOperationId_();
            const requestData=Object.assign({},payload,{opId:id,contributionOpIds:ids}),snapshot={id,ownerId:owner,operationType:"addSupplementaryInfo",stage:3,status:"processing",operationHash:hash,vehicleId:vehicle,requestData};
            const saved=await saveAddCutOperationPendingOperation(snapshot);if(!saved||saved.saved!==true)throw Error("SUPPLEMENTARY_OPERATION_SNAPSHOT_NOT_SAVED");return saved.operation||snapshot;
        }

        async function getOrGenerateOpId() {
            const pendingResult = await getAddCutOperationPendingOperation(state.userId);
            if (!pendingResult.available) throw new Error('PENDING_OPERATION_STORAGE_UNAVAILABLE');
            const sourceKey = String(sourceInboxItemId || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);
            const sourceOpId = sourceKey ? 'OP-FEEDBACK-' + sourceKey : '';
            if (pendingResult.operation && pendingResult.operation.operationType !== 'addOrUpdateCut') throw new Error('SUPPLEMENTARY_PENDING_RECOVERY_REQUIRED');
            if (pendingResult.operation) {
                if (pendingResult.operation.status === 'completed') throw new Error('COMPLETED_OPERATION_REQUIRES_RECOVERY');
                if (sourceOpId && pendingResult.operation.id !== sourceOpId) throw new Error('PENDING_OPERATION_ID_MISMATCH');
                if (state.opId && state.opId !== pendingResult.operation.id) throw new Error('PENDING_OPERATION_ID_MISMATCH');
                state.opId = pendingResult.operation.id;
                state.opIdRequiresServerCheck = true;
                return state.opId;
            }
            if (sourceOpId) {
                state.opId = sourceOpId;
                state.opIdRequiresServerCheck = true;
                return state.opId;
            }
            state.opId = null;
            const secureCrypto = globalThis.crypto;
            if (!secureCrypto || typeof secureCrypto.getRandomValues !== 'function') throw new Error('SECURE_RANDOM_UNAVAILABLE');
            const randomBytes = new Uint8Array(16);
            secureCrypto.getRandomValues(randomBytes);
            const randomPart = Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
            state.opId = 'OP-' + Date.now() + '-' + randomPart;
            // Un UUID recién generado no puede tener una operación remota previa.
            // El snapshot local se persiste antes del POST y habilita recovery si se pierde la respuesta.
            state.opIdRequiresServerCheck = false;
            return state.opId;
        }
        function clientFingerprintValue(value) { return value === null || value === undefined ? '' : String(value); }
        function buildClientCutOperationFingerprintPayload(payload) {
            const data = payload && typeof payload === 'object' ? payload : {};
            const vehicle = data.vehicleData && typeof data.vehicleData === 'object' ? data.vehicleData : null;
            const cut = data.cutData && typeof data.cutData === 'object' ? data.cutData : {};
            const vehicleId = data.vehicleId === null || data.vehicleId === undefined || data.vehicleId === '' ? null : String(data.vehicleId).trim();
            return JSON.stringify([
                'addOrUpdateCut:v1', vehicleId,
                vehicle ? [
                    clientFingerprintValue(vehicle.categoria), clientFingerprintValue(vehicle.marca),
                    clientFingerprintValue(vehicle.modelo), clientFingerprintValue(vehicle.versionesAplicables),
                    clientFingerprintValue(vehicle.anoDesde), clientFingerprintValue(vehicle.anoHasta),
                    clientFingerprintValue(vehicle.tipoEncendido), clientFingerprintValue(vehicle.imagenVehiculo)
                ] : null,
                [
                    clientFingerprintValue(cut.tipoCorte1), clientFingerprintValue(cut.configRelay1),
                    clientFingerprintValue(cut.ubicacionCorte1), clientFingerprintValue(cut.colorCableCorte1),
                    cut.activaTestigo1 === true, clientFingerprintValue(cut.imgCorte1), clientFingerprintValue(cut.vin)
                ],
                data.silent === true
            ]);
        }
        async function computeClientCutOperationFingerprint(payload) {
            const secureCrypto = globalThis.crypto;
            if (!secureCrypto || !secureCrypto.subtle || typeof secureCrypto.subtle.digest !== 'function' || typeof TextEncoder !== 'function') throw new Error('SECURE_FINGERPRINT_UNAVAILABLE');
            const bytes = new TextEncoder().encode(buildClientCutOperationFingerprintPayload(payload));
            const digest = await secureCrypto.subtle.digest('SHA-256', bytes);
            return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        }
        function isValidCutVehicleId(value) {
            if (value === null || value === undefined || String(value).trim() === '') return false;
            const normalized = String(value).trim();
            return normalized.length <= 80 && !/[\u0000-\u001f\u007f]/.test(normalized);
        }

        const normalizeVersion = (v) => (v || "").toString().toLowerCase().replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');

        /* TAREA 3 (B31): PERSISTENCIA, RECUPERACIÓN E IDEMPOTENCIA CON OPID */
        let isSubmittingStage1 = false;
        let isSubmittingStage2 = false;
        let isSubmittingStage3 = false;
        let pendingOperationRecoveryPromise = null;
        let pendingOperationRecoveryRequested = false;
        let activeLoadingOperations = 0;

        async function performPendingOperationRecovery() {
            if (!state.userId || !state.sessionToken) return;
            let pendingOp;
            try {
                getCurrentSessionForOwner(state.userId);
                const pendingResult = await getAddCutOperationPendingOperation(state.userId);
                if (!pendingResult.available) throw new Error('PENDING_OPERATION_STORAGE_UNAVAILABLE');
                pendingOp = pendingResult.operation;
            } catch (error) {
                diagnostics.warn('pending-recovery.storage-read-failed', { stage: 'recovery', errorCode: error && error.name || 'StorageError' });
                return;
            }
            if (!pendingOp || pendingOp.ownerId !== state.userId || !['processing', 'failed', 'completed'].includes(pendingOp.status)) return;
            if(pendingOp.operationType==='addSupplementaryInfo'){
                if(!navigator.onLine){diagnostics.info('supplementary-recovery.offline',{stage:'recovery',opId:pendingOp.id});return;}toggleLoading(true);
                try{const session=getCurrentSessionForOwner(pendingOp.ownerId),request=Object.assign({},pendingOp.requestData,{userId:session.userId,sessionToken:session.sessionToken}),result=await routeAction('addSupplementaryInfo',request);
                    if(!result||result.status!=='success'||String(result.vehicleId||'').trim()!==String(pendingOp.vehicleId).trim())throw Error('SUPPLEMENTARY_RECOVERY_WRITE_UNCONFIRMED');
                    const expected=pendingOp.requestData.contributionOpIds||{},events=Array.isArray(result.contributionEvents)?result.contributionEvents:[];
                    for(const kind of ['opening','feed']){const id=String(expected[kind]||'');if(id&&!events.some(e=>e&&e.kind===kind&&e.opId===id&&e.eventId))throw Error('SUPPLEMENTARY_RECOVERY_EVENT_UNCONFIRMED');}
                    const removed=await removeAddCutOperationPendingOperation(pendingOp.ownerId,pendingOp.id,pendingOp.operationHash);if(!removed||removed.removed!==true)diagnostics.warn('supplementary-recovery.cleanup-unconfirmed',{stage:'recovery',opId:pendingOp.id});
                    // La respuesta de WRITE confirma los eventos recuperados; no se repite la lectura dirigida a CATALOG.
                    alert('Aporte recuperado.');window.location.href='../index.html';
                }catch(error){diagnostics.warn('supplementary-recovery.failed',{stage:'recovery',opId:pendingOp.id,errorCode:error&&error.name||'RecoveryError'});}
                finally{toggleLoading(false);}return;
            }
            if (!navigator.onLine) { diagnostics.info('pending-recovery.offline', { stage: 'recovery', opId: pendingOp.id, status: pendingOp.status, online: false }); return; }
            toggleLoading(true);
            try {
                const session = getCurrentSessionForOwner(pendingOp.ownerId);
                // checkOperation pertenece a WRITE también para registros silenciosos.
                const checkRes = await routeAction('checkOperation', {
                    opId: pendingOp.id, operationHash: pendingOp.operationHash,
                    userId: session.userId, sessionToken: session.sessionToken
                });
                getCurrentSessionForOwner(pendingOp.ownerId);
                if (!checkRes || checkRes.status !== 'success') throw new Error('INVALID_CHECK_OPERATION_RESPONSE');
                if (checkRes.exists === true) {
                    if (checkRes.operationHash !== pendingOp.operationHash || !isValidCutVehicleId(checkRes.vehicleId)) throw new Error('RECOVERED_OPERATION_MISMATCH');
                    if (pendingOp.vehicleId !== null && String(pendingOp.vehicleId) !== String(checkRes.vehicleId)) throw new Error('RECOVERED_VEHICLE_MISMATCH');
                    pendingOp.status = 'completed';
                    const terminal = await saveAddCutOperationPendingOperation(pendingOp);
                    if (!terminal || terminal.saved !== true) diagnostics.warn('pending-recovery.completed-snapshot-unconfirmed', { stage: 'recovery', opId: pendingOp.id });
                    const removed = await removeAddCutOperationPendingOperation(pendingOp.ownerId, pendingOp.id, pendingOp.operationHash);
                    if (!removed || removed.removed !== true) diagnostics.warn('pending-recovery.cleanup-unconfirmed', { stage: 'recovery', opId: pendingOp.id });
                    state.vehicleInfo = pendingOp.vehicleInfo || state.vehicleInfo || {};
                    state.opId = null; state.selectedVehicleId = checkRes.vehicleId; state.timestamp = checkRes.timestamp || null;
                    state.restoredFiles = { imagenVehiculo: null, imgCorte1: null };
                    await refreshSelectedVehicleMatch(checkRes.vehicleId, {
                        isNewVehicle: pendingOp.vehicleId === null, slotIndex: pendingOp.vehicleId === null ? 1 : null,
                        cutType: pendingOp.requestData && pendingOp.requestData.cutData && pendingOp.requestData.cutData.tipoCorte1
                    });
                    await resolveSourceInboxReport_(pendingOp.sourceInboxItemId || sourceInboxItemId, getCurrentSessionForOwner(pendingOp.ownerId), checkRes.candidateReviewPending === true);
                    alert(checkRes.candidateReviewPending === true
                        ? "Aporte recuperado para revisión."
                        : "Operación recuperada.");
                    proceedToStage3(checkRes.vehicleId);
                } else {
                    if (checkRes.pending === true && checkRes.operationHash !== pendingOp.operationHash) throw new Error('PENDING_OPERATION_MISMATCH');
                    if (pendingOp.status === 'completed') throw new Error('COMPLETED_SNAPSHOT_UNRESOLVED');
                    state.opId = pendingOp.id; state.opIdRequiresServerCheck = true; state.selectedVehicleId = pendingOp.vehicleId; state.vehicleInfo = pendingOp.vehicleInfo || {};
                    const form2 = document.getElementById('form-stage-2');
                    if (form2) {
                        const data = pendingOp.formData || {};
                        document.getElementById('tipoCorte1').value = data.tipoCorte1 || '';
                        document.getElementById('configRelay1').value = data.configRelay1 || '';
                        document.getElementById('ubicacionCorte1').value = data.ubicacionCorte1 || '';
                        if (typeof syncRichTextEditorFromSource === 'function') syncRichTextEditorFromSource(document.getElementById('ubicacionCorte1'));
                        document.getElementById('colorCableCorte1').value = data.colorCableCorte1 || '';
                        if (document.getElementById('silentRegister')) document.getElementById('silentRegister').checked = !!data.silentRegister;
                        if (document.getElementById('testigoMotor')) document.getElementById('testigoMotor').checked = !!data.testigoMotor;
                        const restoredVehicleImage = pendingOp.requestData.vehicleData && pendingOp.requestData.vehicleData.imagenVehiculo || null;
                        const restoredCutImage = pendingOp.requestData.cutData && pendingOp.requestData.cutData.imgCorte1 || null;
                        state.restoredFiles = { imagenVehiculo: restoredVehicleImage, imgCorte1: restoredCutImage };
                        if (restoredVehicleImage) { const p = document.getElementById('imagenVehiculo_preview'); if (p) p.src = restoredVehicleImage; }
                        if (restoredCutImage) { const p = document.getElementById('imgCorte1_preview'); if (p) p.src = restoredCutImage; }
                        state.isNewVehicleFlow = pendingOp.vehicleId === null;
                        const newVehicleFields = document.getElementById('new-vehicle-fields');
                        if (newVehicleFields) newVehicleFields.style.display = state.isNewVehicleFlow ? 'block' : 'none';
                        const stageTitle = document.getElementById('stage-2-title');
                        if (stageTitle) {
                            const match = (state.matches || []).find(item => String(item.id) === String(pendingOp.vehicleId));
                            const label = match ? match.marca + ' ' + match.modelo : [state.vehicleInfo.marca, state.vehicleInfo.modelo].filter(Boolean).join(' ');
                            stageTitle.textContent = state.isNewVehicleFlow ? 'Paso 2: Agregar Vehículo y Corte' : 'Paso 2: Agregar Corte a ' + label;
                        }
                        const vehicleImageInput = document.getElementById('imagenVehiculo');
                        if (vehicleImageInput) vehicleImageInput.required = state.isNewVehicleFlow && !(state.savedFiles.imagenVehiculo || restoredVehicleImage);
                        toggleNoRecomendado(); showPhase(2);
                    }
                }
            } catch (error) {
                if (error && error.message === 'COMPLETED_SNAPSHOT_UNRESOLVED') showConciseAlert_("Existe una operación marcada como completada localmente, pero el servidor no confirma su resultado. Se conserva para revisión y no se reutilizará su identificador.");
                diagnostics.warn('pending-recovery.failed', { stage: 'recovery', opId: pendingOp && pendingOp.id, status: pendingOp && pendingOp.status, errorCode: error && error.name || 'RecoveryError' });
            } finally { toggleLoading(false); }
        }
        function checkAndRecoverPendingOperation() {
            if (isSubmittingStage1 || isSubmittingStage2 || isSubmittingStage3) {
                pendingOperationRecoveryRequested = true;
                return Promise.resolve(false);
            }
            if (pendingOperationRecoveryPromise) return pendingOperationRecoveryPromise;
            pendingOperationRecoveryRequested = false;
            const recovery = performPendingOperationRecovery();
            const tracked = recovery.finally(() => {
                if (pendingOperationRecoveryPromise === tracked) pendingOperationRecoveryPromise = null;
            });
            pendingOperationRecoveryPromise = tracked;
            return tracked;
        }

        function resumePendingOperationRecovery() {
            if (!pendingOperationRecoveryRequested || isSubmittingStage1 || isSubmittingStage2 || isSubmittingStage3) return Promise.resolve(false);
            if (!navigator.onLine) return Promise.resolve(false);
            pendingOperationRecoveryRequested = false;
            // Mantiene el overlay durante el traspaso entre submit y recuperación.
            toggleLoading(true);
            return checkAndRecoverPendingOperation().finally(() => toggleLoading(false));
        }

        window.addEventListener('online', checkAndRecoverPendingOperation);

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                diagnostics.debug('page.foreground', { stage: 'recovery', status: 'visible' });
                checkAndRecoverPendingOperation();
            }
        });

        // --- INITIALIZATION ---
        document.addEventListener('DOMContentLoaded', init);
        window.addEventListener('storage', event => {
            if (event.key !== SESSION_KEY) return;
            let latest = null;
            try { latest = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (error) {}
            const sameSession = latest &&
                String(latest.ID || latest.id || '') === state.userId &&
                latest.SessionToken === state.sessionToken;
            if (!sameSession) {
                state.userId = '';
                state.sessionToken = '';
                window.location.replace('../index.html');
            }
        });

        // Expose to window for inline onclicks in navigation
        window.showPhase = showPhase;
        window.proceedToStage2 = proceedToStage2;
        window.proceedToStage3 = proceedToStage3;

        async function init() {
            const sessionData = localStorage.getItem(SESSION_KEY);
            if (!sessionData) {
                alert("Tu sesión ha expirado. Por favor, inicia sesión de nuevo.");
                window.location.href = '../index.html';
                return;
            }
            const parsedSession = JSON.parse(sessionData);
            state.userId = String(parsedSession.ID || '').trim();
            state.sessionToken = String(parsedSession.SessionToken || '');
            if (!state.userId || !state.sessionToken) {
                alert("Tu sesión ha expirado. Por favor, inicia sesión de nuevo.");
                window.location.href = '../index.html';
                return;
            }
            const userRole = parsedSession.Privilegios;
            if (userRole === 'Desarrollador') {
                const silentContainer = document.getElementById('silent-container');
                if (silentContainer) silentContainer.style.display = 'flex';
            }

            const urlParams = new URLSearchParams(window.location.search);
            const isSilentParam = urlParams.get('silent') === 'true';
            if (isSilentParam && userRole === 'Desarrollador') {
                const silentCheckbox = document.getElementById('silentRegister');
                if (silentCheckbox) {
                    silentCheckbox.checked = true;
                }
            }

            // Aplicar modo oscuro si está activo
            if (localStorage.getItem('darkMode') === 'true') {
                document.body.classList.add('dark-mode');
            }

            await populateAllDropdowns();
            setupEventListeners();
            await checkAndRecoverPendingOperation();
        }

        function normalizeAddCutDropdownResponse_(response) {
            if (!response || response.status !== 'success' || !response.dropdowns ||
                typeof response.dropdowns !== 'object' || Array.isArray(response.dropdowns)) {
                throw new Error(response && response.details && response.details.errorMessage
                    ? response.details.errorMessage
                    : 'CATALOG no devolvió un objeto de listas válido.');
            }
            if (response.source !== 'Cortes' || response.serviceVersion !== '2.4.1') {
                throw new Error('CATALOG debe estar actualizado a la versión 2.4.1 y leer los catálogos desde la hoja Cortes.');
            }

            const normalized = {};
            const requiredKeys = ['categoria', 'tipoDeEncendido', 'tipoDeCorte', 'configRelay'];
            requiredKeys.forEach(key => {
                const values = response.dropdowns[key];
                if (!Array.isArray(values)) throw new Error('CATALOG no devolvió una lista válida para ' + key + '.');
                normalized[key] = Array.from(new Set(values
                    .map(value => String(value == null ? '' : value).trim())
                    .filter(Boolean))).sort((a, b) => a.localeCompare(b));
                if (!normalized[key].length) throw new Error('La lista oficial de ' + key + ' está vacía en la hoja Cortes.');
            });
            return normalized;
        }

        function clearAddCutDropdowns_() {
            ['categoria', 'tipoEncendido', 'tipoCorte1', 'configRelay1'].forEach(id => {
                populateSelect(id, []);
                const select = document.getElementById(id);
                if (select) select.disabled = true;
            });
        }

        function renderAddCutDropdowns_(dropdowns) {
            if (!dropdowns || typeof dropdowns !== 'object') throw new Error('La respuesta de listas desplegables no es válida.');
            populateSelect('categoria', dropdowns.categoria);
            populateSelect('tipoEncendido', dropdowns.tipoDeEncendido);
            populateSelect('tipoCorte1', dropdowns.tipoDeCorte);
            populateSelect('configRelay1', dropdowns.configRelay);
        }

        async function populateAllDropdowns() {
            toggleLoading(true);
            clearAddCutDropdowns_();
            try {
                const response = await routeAction('getDropdownData');
                const dropdowns = normalizeAddCutDropdownResponse_(response);
                renderAddCutDropdowns_(dropdowns);
            } catch (error) {
                clearAddCutDropdowns_();
                showConciseAlert_("No se pudieron cargar los catálogos oficiales desde la hoja Cortes. Comprueba que CATALOG esté actualizado y vuelve a intentarlo.");
                diagnostics.error('add-cut-dropdowns.load-failed', {
                    stage: 'dropdown-loading',
                    errorCode: String(error && error.message || 'CatalogDropdownLoadFailed')
                });
            } finally {
                toggleLoading(false);
            }
        }

        function isNoRecomendadoValue(val) {
            if (!val) return false;
            const clean = val.toLowerCase()
                             .normalize("NFD")
                             .replace(/[\u0300-\u036f]/g, "")
                             .replace(/[-_]/g, ' ')
                             .trim();
            return clean === 'no recomendado';
        }

        function toggleNoRecomendado() {
            const tipoCorteSelect = document.getElementById('tipoCorte1');
            const configRelaySelect = document.getElementById('configRelay1');
            const ubicacionCorteTextarea = document.getElementById('ubicacionCorte1');
            const colorCableCorteInput = document.getElementById('colorCableCorte1');
            const imgCorteInput = document.getElementById('imgCorte1');
            const uploadLabel = document.querySelector('label[for="imgCorte1"]');

            const isNoRecomendado = tipoCorteSelect && isNoRecomendadoValue(tipoCorteSelect.value);

            if (isNoRecomendado) {
                if (configRelaySelect) {
                    configRelaySelect.disabled = true;
                    configRelaySelect.required = false;
                    configRelaySelect.value = '';
                }
                if (ubicacionCorteTextarea) {
                    ubicacionCorteTextarea.disabled = true;
                    ubicacionCorteTextarea.required = false;
                    ubicacionCorteTextarea.value = '';
                }
                if (colorCableCorteInput) {
                    colorCableCorteInput.disabled = true;
                    colorCableCorteInput.required = false;
                    colorCableCorteInput.value = '';
                }
                if (imgCorteInput) {
                    imgCorteInput.disabled = true;
                    imgCorteInput.required = false;
                    imgCorteInput.value = '';
                }
                const preview = document.getElementById('imgCorte1_preview');
                if (preview) {
                    preview.src = '';
                }
                if (state.savedFiles) state.savedFiles.imgCorte1 = null;
                if (state.restoredFiles) state.restoredFiles.imgCorte1 = null;
                if (uploadLabel) {
                    uploadLabel.classList.add('disabled');
                }
            } else {
                if (configRelaySelect) {
                    configRelaySelect.disabled = false;
                    configRelaySelect.required = true;
                }
                if (ubicacionCorteTextarea) {
                    ubicacionCorteTextarea.disabled = false;
                    ubicacionCorteTextarea.required = true;
                }
                if (colorCableCorteInput) {
                    colorCableCorteInput.disabled = false;
                    colorCableCorteInput.required = false;
                }
                if (imgCorteInput) {
                    imgCorteInput.disabled = false;
                    imgCorteInput.required = !(state.savedFiles && state.savedFiles.imgCorte1 || state.restoredFiles && state.restoredFiles.imgCorte1);
                }
                if (uploadLabel) {
                    uploadLabel.classList.remove('disabled');
                }
            }
        }


        window.applyRichFormat = applyRichTextFormat;
        window.applyRichColor = applyRichTextColor;

        function setupEventListeners() {
            const richToolbarFields = ['ubicacionCorte1', 'apertura', 'cableAlimen', 'notaImportante'];
            richToolbarFields.forEach(targetId => {
                const toolbar = document.getElementById(`${targetId}-rich-toolbar`);
                if (toolbar && toolbar.dataset.richMounted !== 'true') {
                    toolbar.appendChild(createRichTextToolbar(targetId, { mode: 'basic' }));
                    toolbar.dataset.richMounted = 'true';
                }
            });
            mountRichTextEditors(document);

            const btnBackToStage1 = document.getElementById('btn-back-to-stage1');
            if (btnBackToStage1) {
                btnBackToStage1.addEventListener('click', () => {
                    showPhase(state.matches && state.matches.length > 0 ? '1-5' : 1);
                });
            }

            const btnBackToStage2 = document.getElementById('btn-back-to-stage2');
            if (btnBackToStage2) {
                btnBackToStage2.addEventListener('click', () => {
                    state.savedFiles = { imagenVehiculo: null, imgCorte1: null };
                    state.restoredFiles = { imagenVehiculo: null, imgCorte1: null };
                    proceedToStage2(state.selectedVehicleId, false);
                });
            }

            // Form submissions
            document.getElementById('form-stage-1').addEventListener('submit', handleStage1Submit);
            document.getElementById('form-stage-2').addEventListener('submit', handleStage2Submit);
            document.getElementById('form-stage-3').addEventListener('submit', handleStage3Submit);
            /* TAREA 3 (4.2): REGISTRAR UN SEGUNDO CORTE */
            document.getElementById('btn-add-second-cut').addEventListener('click', () => {
                proceedToStage2(state.selectedVehicleId);
            });


            // Suggestions & VIN check
            document.getElementById('marca').addEventListener('blur', (e) => handleSuggestion(e.target, 'marca'));
            document.getElementById('modelo').addEventListener('blur', (e) => handleSuggestion(e.target, 'modelo'));

            /* TAREA 4 (11.3, 11.5): REGISTRO Y VALIDACIÓN DE DUPLICADOS POR VIN EN FORMULARIO */
            const vinInput = document.getElementById('vinInput');
            if (vinInput) {
                vinInput.addEventListener('input', () => { state.vinDuplicateCheck = null; });
                vinInput.addEventListener('blur', async () => {
                    const vinVal = vinInput.value.trim();
                    const warningEl = document.getElementById('vinDuplicateWarning');
                    if (!vinVal) {
                        if (warningEl) warningEl.style.display = 'none';
                        return;
                    }
                    const normalizedVin = vinVal.toUpperCase().replace(/[^A-Z0-9]/g, "");
                    if (!normalizedVin || normalizedVin.length <= 5 || normalizedVin.length > 18) {
                        if (warningEl) { warningEl.textContent = !normalizedVin || normalizedVin.length <= 5
                            ? "El VIN debe contener más de cinco caracteres; los últimos cinco se reservan para el número serial."
                            : "El VIN normalizado no puede superar 18 caracteres."; warningEl.style.display = "block"; }
                        return;
                    }
                    try {
                        const res = await checkVinDuplicateOnce_(vinVal);
                        if (!res || !["success", "duplicate"].includes(res.status)) throw new Error(res && res.message || "No se pudo validar el VIN.");
                        if (res.duplicate) {
                            warningEl.style.display = 'block';
                            warningEl.replaceChildren(document.createTextNode("VIN ya está registrado para: "));
                            const modelButton = document.createElement("button");
                            modelButton.type = "button";
                            modelButton.className = "btn btn-secondary vin-duplicate-model-link";
                            const modelName = String(res.modelName || "");
                            const modelStrong = document.createElement("strong");
                            modelStrong.textContent = modelName;
                            modelButton.appendChild(modelStrong);
                            modelButton.addEventListener("click", () => {
                                window.location.href = "../index.html#search=" + encodeURIComponent(modelName);
                            });
                            warningEl.appendChild(modelButton);
                        } else {
                            warningEl.style.display = 'none';
                        }
                    } catch (err) {
                        diagnostics.warn('vin.validation-failed', { stage: 'vin-validation', errorCode: err && err.name || 'ValidationError' });
                    }
                });
            }

            // "No recomendado" behavior trigger
            const tipoCorteSelect = document.getElementById('tipoCorte1');
            if (tipoCorteSelect) {
                tipoCorteSelect.addEventListener('change', toggleNoRecomendado);
            }

            // Image previews
            setupImagePreview('imagenVehiculo', 'imagenVehiculo_preview');
            setupImagePreview('imgCorte1', 'imgCorte1_preview');
            setupImagePreview('imgApertura', 'imgApertura_preview');
            setupImagePreview('imgCableAlimen', 'imgCableAlimen_preview');

            const imVeh = document.getElementById('imagenVehiculo');
            if (imVeh) {
                imVeh.addEventListener('change', () => {
                    state.restoredFiles.imagenVehiculo = null;
                    if (!imVeh.files || !imVeh.files[0]) {
                        state.savedFiles.imagenVehiculo = null;
                    }
                });
            }
            const imCor = document.getElementById('imgCorte1');
            if (imCor) {
                imCor.addEventListener('change', () => {
                    state.restoredFiles.imgCorte1 = null;
                    if (!imCor.files || !imCor.files[0]) {
                        state.savedFiles.imgCorte1 = null;
                    }
                });
            }

            // Accordion
            document.querySelectorAll('.accordion-header').forEach(header => {
                header.addEventListener('click', () => {
                    const item = header.parentElement;
                    item.classList.toggle('active');
                    const content = header.nextElementSibling;
                    content.style.display = item.classList.contains('active') ? 'grid' : 'none';
                });
            });
        }

        // --- STAGE 1: VEHICLE VERIFICATION ---
        async function handleStage1Submit(e) {
            e.preventDefault();
            if (isSubmittingStage1) return;
            if (pendingOperationRecoveryPromise) { console.warn('[add-cortes] Reconciliación en curso; submit bloqueado.'); return; }
            const form = e.target;
            const btn = form.querySelector('button[type="submit"]');
            state.vehicleInfo = {
                marca: form.querySelector('#marca').value,
                modelo: form.querySelector('#modelo').value,
                anoDesde: form.querySelector('#anoDesde').value,
                tipoEncendido: form.querySelector('#tipoEncendido').value,
                categoria: form.querySelector('#categoria').value,
                versionesAplicables: form.querySelector('#versionesAplicables').value,
            };

            isSubmittingStage1 = true;
            toggleLoading(true);
            if (btn) btn.classList.add('btn-loading');
            try {
                const response = await routeAction('checkVehicle', state.vehicleInfo);
                if (response.status === 'error') throw new Error(response.message);

                state.matches = response.matches || [];
                if (state.matches.length > 0) {
                    displayMatches(state.matches);
                    showPhase('1-5');
                } else {
                    proceedToStage2(null); // No matches, proceed to create new vehicle
                }
            } catch (error) {
                showConciseAlert_("No se pudo verificar el vehículo. Inténtalo de nuevo.");
            } finally {
                isSubmittingStage1 = false;
                if (btn) btn.classList.remove('btn-loading');
                void resumePendingOperationRecovery();
                toggleLoading(false);
            }
        }

        async function handleSuggestion(input, field) {
            const container = document.getElementById(`${field}-suggestion`);
            container.innerHTML = '';
            if (input.value.length < 3) return;
            try {
                const payload = { term: input.value, field };
                if (field === 'modelo') {
                    const brandInput = document.getElementById('marca');
                    if (brandInput && brandInput.value.trim()) {
                        payload.brand = brandInput.value.trim();
                    }
                }
                const { suggestion } = await routeAction('getSuggestion', payload);
                if (suggestion) {
                    const suggestionButton = document.createElement("button");
                    suggestionButton.type = "button";
                    suggestionButton.className = "suggestion-action";
                    suggestionButton.textContent = String(suggestion);
                    suggestionButton.addEventListener("click", () => applySuggestion(field, String(suggestion)));
                    container.replaceChildren(document.createTextNode("Quizás quisiste decir: "), suggestionButton);
                }
            } catch (e) { diagnostics.warn('catalog.suggestion-failed', { stage: 'catalog-refresh', errorCode: e && e.name || 'SuggestionError' }); }
        }

        function applySuggestion(field, suggestion) {
            document.getElementById(field).value = suggestion;
            document.getElementById(`${field}-suggestion`).innerHTML = '';
        }



        // --- STAGE 1.5: DISPLAY MATCHES ---
        const IMAGE_FALLBACK_DATA_URL_ = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="#eef0f2"/><path d="M150 170l35-38 28 29 22-23 40 48H125z" fill="#c2c8ce"/><circle cx="175" cy="100" r="17" fill="#c2c8ce"/><text x="200" y="225" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#68717a">Imagen no disponible</text></svg>'
        );

        function getImageUrl(value, size = 1000) {
            if (typeof value !== 'string' || !value.trim()) return IMAGE_FALLBACK_DATA_URL_;
            const source = value.trim();
            if (/^(?:blob:|data:image\/)/i.test(source)) return source;
            let fileId = source;
            if (/^https?:\/\//i.test(source)) {
                const isDriveUrl = /^https?:\/\/(?:drive\.google\.com|drive\.usercontent\.google\.com)(?:[:/?#])/i.test(source);
                if (!isDriveUrl) return source;
                const queryMatch = source.match(/[?&]id=([A-Za-z0-9_-]+)/i);
                const pathMatch = source.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]+)/i);
                fileId = queryMatch ? queryMatch[1] : (pathMatch ? pathMatch[1] : '');
                if (!fileId) return IMAGE_FALLBACK_DATA_URL_;
            }
            if (!/^[A-Za-z0-9_-]+$/.test(fileId)) return IMAGE_FALLBACK_DATA_URL_;
            return `https://lh3.googleusercontent.com/d/${fileId}`;
        }

        function formatCutInfo(match) {
            let cutsHtml = '';
            for (let i = 1; i <= 3; i++) {
                const type = match[`tipoCorte${i}`];
                const imgUrl = match[`imgCorte${i}`];
                if (type) {
                    cutsHtml += `
                        <div class="cut-item">
                            <div class="cut-item-header">
                                <i class="fas fa-check-circle"></i>
                                <span>Corte ${i}: ${type}</span>
                            </div>
                            ${imgUrl ? `<img src="${escapeHtmlAttribute_(getImageUrl(imgUrl, 400))}" class="cut-item-img" alt="Imagen del corte ${i}" loading="lazy" decoding="async" data-lightbox-src="${escapeHtmlAttribute_(getImageUrl(imgUrl, 1000))}">` : ''}
                        </div>`;
                }
            }
            return cutsHtml || '<p>No hay cortes registrados aún.</p>';
        }

        function getCutAvailability(match) {
            const slots = [1, 2, 3];
            const occupiedSlots = slots.filter(slot => {
                const value = match && match['tipoCorte' + slot];
                return value !== null && value !== undefined && String(value).trim() !== '';
            });
            const unknown = !!(match && match.cutAvailabilityUnknown === true);
            return { occupiedCount: occupiedSlots.length, availableCount: unknown ? 0 : slots.length - occupiedSlots.length,
                nextSlot: unknown ? null : slots.find(slot => !occupiedSlots.includes(slot)) || null,
                hasAvailableSlots: !unknown && occupiedSlots.length < slots.length, isFull: unknown || occupiedSlots.length === slots.length };
        }
        function canAddVideoGuide(match) {
            if (match && match.cutAvailabilityUnknown === true) return false;
            return !(match && String(match.videoGuiaDesarmeUrl || match.Video || '').trim());
        }
        function upsertFallbackVehicleMatch(vehicleId, fallback) {
            const options = fallback && typeof fallback === 'object' ? fallback : {};
            if (!Array.isArray(state.matches)) state.matches = [];
            let match = state.matches.find(item => String(item.id) === String(vehicleId));
            if (!match) { match = { ...(state.vehicleInfo || {}), id: vehicleId }; state.matches.push(match); }
            const slot = Number(options.slotIndex);
            if ([1, 2, 3].includes(slot)) match['tipoCorte' + slot] = String(options.cutType || '').trim() || 'Registrado';
            if (options.isNewVehicle === true) { match.cutAvailabilityUnknown = false; match.videoGuiaDesarmeUrl = ''; }
            else match.cutAvailabilityUnknown = true;
            return match;
        }
        async function refreshSelectedVehicleMatch(vehicleId, fallback, publishedProjection) {
            const requestedId = String(vehicleId == null ? '' : vehicleId).trim();
            try {
                if (!requestedId) throw new Error('VehicleIdMissing');
                // Una publicación nueva de Cortes ya devuelve la proyección física canónica.
                // Se reutiliza solo si el ID coincide; duplicados y recuperaciones conservan el GET.
                let refreshed = publishedProjection && typeof publishedProjection === 'object' &&
                    !Array.isArray(publishedProjection) &&
                    String(publishedProjection.id == null ? '' : publishedProjection.id).trim() === requestedId
                    ? publishedProjection : null;
                if (!refreshed) {
                    const response = await routeAction('getVehicleProjection', { vehicleId: requestedId });
                    refreshed = response && response.status === 'success' ? response.vehicle : null;
                }
                if (!refreshed || String(refreshed.id == null ? '' : refreshed.id).trim() !== requestedId) {
                    throw new Error('VehicleProjectionUnavailable');
                }
                delete refreshed.cutAvailabilityUnknown;
                if (!Array.isArray(state.matches)) state.matches = [];
                const index = state.matches.findIndex(item => String(item.id) === requestedId);
                if (index >= 0) state.matches[index] = refreshed;
                else state.matches.push(refreshed);
                return refreshed;
            } catch (error) {
                diagnostics.warn('catalog.availability-refresh-failed', { stage: 'catalog-refresh', errorCode: error && error.name || 'CatalogRefreshError' });
            }
            return upsertFallbackVehicleMatch(requestedId, fallback);
        }
        function displayMatches(matches) {
            const container = document.getElementById('matches-container');
            container.innerHTML = '<h2>Vehículos Similares Encontrados</h2><p>Hemos encontrado registros que coinciden con tu búsqueda. Selecciona una opción:</p>';

            const userVersionNormalized = normalizeVersion(state.vehicleInfo.versionesAplicables);

            matches.forEach(match => {
                const yearRange = (match.anoHasta && match.anoHasta != match.anoDesde) ? `${match.anoDesde} - ${match.anoHasta}` : match.anoDesde;
                const card = document.createElement('div');
                card.className = 'match-card';

                const vehicleImg = getImageUrl(match.imagenVehiculo, 400);

                const matchVersionNormalized = normalizeVersion(match.versionesAplicables);
                const matchesUserVersion = userVersionNormalized && matchVersionNormalized && (userVersionNormalized === matchVersionNormalized);
                const cutAvailability = getCutAvailability(match);

                card.innerHTML = `
                    <div class="match-card-header">
                        <img src="${escapeHtmlAttribute_(vehicleImg)}" class="match-card-img" alt="Imagen del vehículo ${escapeHtmlAttribute_(match.marca)} ${escapeHtmlAttribute_(match.modelo)}" loading="lazy" decoding="async" >
                        <div class="match-card-info">
                            <h4>${match.marca} ${match.modelo} (${yearRange})</h4>
                            <p><strong>Encendido:</strong> ${match.tipoEncendido}</p>
                            <p><strong>Versión:</strong> ${match.versionesAplicables || 'No especificada'} ${matchesUserVersion ? '<span style="color: var(--gp-color-success); font-weight: bold; font-size: 0.9em;">(Coincide)</span>' : ''}</p>
                            <div class="match-cuts-info">
                                <h5>Cortes Existentes:</h5>
                                ${formatCutInfo(match)}
                            </div>
                        </div>
                    </div>
                    <div class="inline-actions">
                        <p>¿Qué deseas hacer con este vehículo?</p>
                        <button class="btn btn-secondary btn-back-stage1">Volver</button>
                        ${cutAvailability.hasAvailableSlots ? '<button class="btn btn-primary btn-add-cut" data-id="' + match.id + '">Agregar Nuevo Corte</button>' : ''}
                        <button class="btn btn-primary btn-add-info" data-id="${match.id}">Info. Adicional</button>
                    </div>
                `;
                container.appendChild(card);
            });

            const newVehicleOption = document.createElement('div');
            newVehicleOption.className = 'inline-actions';
            newVehicleOption.innerHTML = `
                <p>¿Ninguno coincide con lo que buscas?</p>
                <button class="btn btn-secondary btn-back-stage1">Corregir Datos</button>
                <button class="btn btn-primary btn-create-new">Crear Vehículo Nuevo</button>
            `;
            container.appendChild(newVehicleOption);

            // Attach listeners manually since it's a module
            container.querySelectorAll('.btn-back-stage1').forEach(btn => btn.onclick = () => showPhase(1));
            container.querySelectorAll('.btn-add-cut').forEach(btn => btn.onclick = () => proceedToStage2(btn.dataset.id));
            container.querySelectorAll('.btn-add-info').forEach(btn => btn.onclick = () => proceedToStage3(btn.dataset.id));
            container.querySelector('.btn-create-new').onclick = () => proceedToStage2(null);
        }

        // --- STAGE 2: ADD NEW CUT ---
        /* TAREA 1.3: CORREGIR EL BOTÓN «VOLVER» EN EL FORMULARIO "ADD_CORTE.HTML" */
        function proceedToStage2(vehicleId, isBackNavigation = false) {
            state.selectedVehicleId = vehicleId;
            const form = document.getElementById('form-stage-2');

            if (!isBackNavigation) {
                form.reset();
                resetImagePreviews();

                const urlParams = new URLSearchParams(window.location.search);
                const isSilentParam = urlParams.get('silent') === 'true';
                if (isSilentParam) {
                    const silentCheckbox = document.getElementById('silentRegister');
                    if (silentCheckbox) {
                        silentCheckbox.checked = true;
                    }
                }
            } else {
                // Conservar y restaurar previsualizaciones de imágenes si existen
                if (state.savedFiles && state.savedFiles.imagenVehiculo) {
                    const prevVeh = document.getElementById('imagenVehiculo_preview');
                    if (prevVeh) prevVeh.src = state.savedFiles.imagenVehiculo;
                }
                if (state.savedFiles && state.savedFiles.imgCorte1) {
                    const prevCorte = document.getElementById('imgCorte1_preview');
                    if (prevCorte) prevCorte.src = state.savedFiles.imgCorte1;
                }
            }

            const title = document.getElementById('stage-2-title');
            const newVehicleFields = document.getElementById('new-vehicle-fields');
            const newVehicleImageInput = document.getElementById('imagenVehiculo');

            if (vehicleId) {
                const match = state.matches ? state.matches.find(m => String(m.id) === String(vehicleId)) : null;
                const matchName = match ? `${match.marca} ${match.modelo}` : (state.vehicleInfo ? `${state.vehicleInfo.marca || ''} ${state.vehicleInfo.modelo || ''}` : '');
                title.textContent = `Paso 2: Agregar Corte a ${matchName}`;
                newVehicleFields.style.display = (state.isNewVehicleFlow && !state.selectedVehicleId) ? 'block' : 'none';
                newVehicleImageInput.required = false;
            } else {
                state.isNewVehicleFlow = true;
                title.textContent = 'Paso 2: Agregar Vehículo y Corte';
                newVehicleFields.style.display = 'block';
                newVehicleImageInput.required = !(state.savedFiles && state.savedFiles.imagenVehiculo || state.restoredFiles && state.restoredFiles.imagenVehiculo);
            }
            toggleNoRecomendado();
            showPhase(2);
        }

        /* TAREA 3 (B31): REGISTRO SIN CORTES, PREVENCIÓN DE DUPLICADOS Y RESILIENCIA DE RED */
        let lastConfirmedCutTransitionOpId = "";
        function finishConfirmedCutTransition_(opId, vehicleId) {
            const confirmedOpId = String(opId || "").trim();
            if (!confirmedOpId) return false;
            // Avanzar primero; una alerta no debe bloquear el cambio de etapa.
            try { proceedToStage3(vehicleId); }
            catch (transitionError) {
                diagnostics.error('cut-operation.stage3-transition-failed', {
                    stage: 'stage3-transition', opId: confirmedOpId,
                    errorCode: transitionError && transitionError.name || 'TransitionError'
                });
                try { showPhase(3); } catch (_) {}
                return false;
            }
            if (confirmedOpId !== lastConfirmedCutTransitionOpId) {
                lastConfirmedCutTransitionOpId = confirmedOpId;
                alert("Corte agregado con éxito");
            }
            return true;
        }

        async function handleStage2Submit(e) {
            e.preventDefault();
            if (isSubmittingStage2) return;
            if (pendingOperationRecoveryPromise) { alert('Se está verificando una operación pendiente. Espera a que finalice antes de enviar nuevamente.'); return; }
            try { getCurrentSessionForOwner(state.userId); }
            catch (_) { alert("Tu sesión cambió o expiró. Inicia sesión nuevamente antes de guardar."); window.location.replace('../index.html'); return; }
            isSubmittingStage2 = true;
            const btn = e.target.querySelector('button[type="submit"]');
            toggleLoading(true); btn.classList.add('btn-loading');
            let pendingOp = null, snapshotSaved = false, serverConfirmed = false, confirmedResult = null;
            const stage2Timing = { startedAt: Date.now(), imagePreparationMs: 0, checkOperationMs: 0, writeRequestMs: 0 };
            try {
                const vinInput = document.getElementById('vinInput');
                if (vinInput && vinInput.value.trim()) {
                    const normalizedVin = vinInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
                    if (!normalizedVin || normalizedVin.length <= 5 || normalizedVin.length > 18) {
                        const warningEl = document.getElementById('vinDuplicateWarning');
                        if (warningEl) { warningEl.textContent = !normalizedVin || normalizedVin.length <= 5
                            ? "El VIN debe contener más de cinco caracteres; los últimos cinco se reservan para el número serial."
                            : "El VIN normalizado no puede superar 18 caracteres."; warningEl.style.display = "block"; }
                        alert("El VIN ingresado no cumple con la longitud permitida."); return;
                    }
                    try {
                        const checkVin = await checkVinDuplicateOnce_(vinInput.value.trim());
                        if (!checkVin || !["success", "duplicate"].includes(checkVin.status)) throw new Error(checkVin && checkVin.message || "No se pudo validar el VIN.");
                        if (checkVin.duplicate) {
                            const warningEl = document.getElementById('vinDuplicateWarning');
                            if (warningEl) {
                                warningEl.style.display = 'block';
                                warningEl.textContent = 'VIN ya está registrado para: ';
                                const modelButton = document.createElement('button');
                                modelButton.type = 'button';
                                modelButton.className = 'btn btn-secondary';
                                modelButton.style.padding = '2px 8px';
                                modelButton.style.fontSize = '0.85em';
                                modelButton.style.marginLeft = '5px';
                                const modelLabel = document.createElement('strong');
                                modelLabel.textContent = String(checkVin.modelName || 'Vehículo');
                                modelButton.appendChild(modelLabel);
                                modelButton.addEventListener('click', () => {
                                    window.location.href = '../index.html#search=' + encodeURIComponent(String(checkVin.modelName || ''));
                                });
                                warningEl.appendChild(modelButton);
                            }
                            return;
                        }
                    } catch (err) {
                        diagnostics.warn('vin.pre-submit-validation-failed', { stage: 'vin-validation', errorCode: err && err.name || 'ValidationError' });
                        throw new Error(err && err.message || "No se pudo validar el VIN. El registro no se enviará.");
                    }
                }
                getCurrentSessionForOwner(state.userId);
                const opId = await getOrGenerateOpId();
                const silentVal = document.getElementById('silentRegister') ? document.getElementById('silentRegister').checked : false;
                const serviceOverride = null;
                const checkbox = document.getElementById('testigoMotor');
                const vehFileInput = document.getElementById('imagenVehiculo');
                const vehicleImageFile = vehFileInput && vehFileInput.files[0] ? vehFileInput.files[0] : null;
                const needsCutImage = !isNoRecomendadoValue(document.getElementById('tipoCorte1').value);
                const corteFileInput = needsCutImage ? document.getElementById('imgCorte1') : null;
                const cutImageFile = corteFileInput && corteFileInput.files[0] ? corteFileInput.files[0] : null;

                // Las dos conversiones no dependen entre sí: iniciarlas juntas evita
                // sumar sus tiempos de lectura cuando se adjuntan ambas imágenes.
                const vehicleImageRead = vehicleImageFile
                    ? fileToBase64(vehicleImageFile)
                    : Promise.resolve(state.savedFiles.imagenVehiculo
                        ? state.savedFiles.imagenVehiculo
                        : state.restoredFiles.imagenVehiculo || null);
                const cutImageRead = !needsCutImage
                    ? Promise.resolve(null)
                    : cutImageFile
                        ? fileToBase64(cutImageFile)
                        : Promise.resolve(state.savedFiles.imgCorte1
                            ? state.savedFiles.imgCorte1
                            : state.restoredFiles.imgCorte1 || null);
                const imagePreparationStartedAt = Date.now();
                const [base64Veh, base64Corte] = await Promise.all([vehicleImageRead, cutImageRead]);
                stage2Timing.imagePreparationMs = Date.now() - imagePreparationStartedAt;

                if (vehicleImageFile || (!state.savedFiles.imagenVehiculo && state.restoredFiles.imagenVehiculo)) {
                    state.savedFiles.imagenVehiculo = base64Veh;
                }
                if (needsCutImage && (cutImageFile || (!state.savedFiles.imgCorte1 && state.restoredFiles.imgCorte1))) {
                    state.savedFiles.imgCorte1 = base64Corte;
                }
                // Normaliza una sola vez el selector: null, undefined y cadena vacía
                // representan alta de vehículo nuevo tanto en el payload como en el snapshot.
                const selectedVehicleId = state.selectedVehicleId == null ||
                    String(state.selectedVehicleId).trim() === '' ? null : state.selectedVehicleId;
                state.selectedVehicleId = selectedVehicleId;
                const requestData = {
                    vehicleId: selectedVehicleId,
                    vehicleData: selectedVehicleId === null ? { ...state.vehicleInfo, imagenVehiculo: base64Veh } : null,
                    cutData: {
                        tipoCorte1: document.getElementById('tipoCorte1').value,
                        configRelay1: document.getElementById('configRelay1').value,
                        ubicacionCorte1: document.getElementById('ubicacionCorte1').value,
                        colorCableCorte1: document.getElementById('colorCableCorte1').value,
                        activaTestigo1: checkbox ? checkbox.checked === true : false,
                        imgCorte1: base64Corte, vin: vinInput ? vinInput.value.trim() : ''
                    },
                    silent: silentVal
                };
                const operationHash = await computeClientCutOperationFingerprint(requestData);
                pendingOp = {
                    id: opId, ownerId: state.userId, operationType: 'addOrUpdateCut',
                    operationHash, stage: 2, vehicleId: requestData.vehicleId,
                    vehicleInfo: { ...state.vehicleInfo },
                    formData: {
                        tipoCorte1: requestData.cutData.tipoCorte1, configRelay1: requestData.cutData.configRelay1,
                        ubicacionCorte1: requestData.cutData.ubicacionCorte1, colorCableCorte1: requestData.cutData.colorCableCorte1,
                        silentRegister: silentVal, testigoMotor: requestData.cutData.activaTestigo1, vin: requestData.cutData.vin
                    },
                    requestData, sourceInboxItemId, status: 'processing'
                };
                const saved = await saveAddCutOperationPendingOperation(pendingOp);
                if (!saved || saved.saved !== true) throw new Error(saved && saved.code || 'PENDING_SNAPSHOT_NOT_VERIFIED');
                snapshotSaved = true;
                const activeSession = getCurrentSessionForOwner(pendingOp.ownerId);
                const checkStartedAt = Date.now();
                const checkRes = state.opIdRequiresServerCheck === false
                    ? { status: 'success', exists: false, pending: false }
                    : await routeAction('checkOperation', {
                        opId, operationHash, userId: activeSession.userId, sessionToken: activeSession.sessionToken
                    }, serviceOverride);
                stage2Timing.checkOperationMs = Date.now() - checkStartedAt;
                getCurrentSessionForOwner(pendingOp.ownerId);
                if (!checkRes || checkRes.status !== 'success') throw new Error('INVALID_CHECK_OPERATION_RESPONSE');
                if (checkRes.exists === true) {
                    if (checkRes.operationHash !== operationHash || !isValidCutVehicleId(checkRes.vehicleId)) throw new Error('RECOVERED_OPERATION_MISMATCH');
                    if (requestData.vehicleId !== null && String(requestData.vehicleId) !== String(checkRes.vehicleId)) throw new Error('RECOVERED_VEHICLE_MISMATCH');
                    serverConfirmed = true;
                    confirmedResult = { vehicleId: checkRes.vehicleId, timestamp: checkRes.timestamp || null,
                        candidateReviewPending: checkRes.candidateReviewPending === true, slotIndex: checkRes.slotIndex };
                    pendingOp.status = 'completed';
                    const terminalSaved = await saveAddCutOperationPendingOperation(pendingOp);
                    if (!terminalSaved || terminalSaved.saved !== true) diagnostics.warn('cut-operation.completed-snapshot-unconfirmed', { stage: 'submit', opId });
                    const removed = terminalSaved && terminalSaved.saved === true
                        ? await removeAddCutOperationPendingOperation(pendingOp.ownerId, opId, operationHash)
                        : { removed: false };
                    if (removed && removed.removed === true) snapshotSaved = false;
                    else diagnostics.warn('cut-operation.cleanup-unconfirmed', { stage: 'submit', opId });
                    state.opId = null; state.opIdRequiresServerCheck = true; state.restoredFiles = { imagenVehiculo: null, imgCorte1: null };
                    state.selectedVehicleId = checkRes.vehicleId; state.timestamp = checkRes.timestamp || null;
                    await refreshSelectedVehicleMatch(checkRes.vehicleId, {
                        isNewVehicle: requestData.vehicleId === null, slotIndex: requestData.vehicleId === null ? 1 : checkRes.slotIndex,
                        cutType: requestData.cutData && requestData.cutData.tipoCorte1
                    });
                    console.info('[add-cortes] Operación WRITE previamente confirmada; continuando a información adicional.', { opId });
                    finishConfirmedCutTransition_(opId, checkRes.vehicleId); return;
                }
                if (checkRes.pending === true && checkRes.operationHash !== operationHash) throw new Error('PENDING_OPERATION_MISMATCH');
                const submitSession = getCurrentSessionForOwner(pendingOp.ownerId);
                const writeStartedAt = Date.now();
                const result = await routeAction('addOrUpdateCut', {
                    ...requestData, userId: submitSession.userId, sessionToken: submitSession.sessionToken, opId, operationHash
                }, serviceOverride);
                stage2Timing.writeRequestMs = Date.now() - writeStartedAt;
                getCurrentSessionForOwner(pendingOp.ownerId);
                if (!result || result.status !== 'success' || result.operationHash !== operationHash || !isValidCutVehicleId(result.vehicleId)) {
                    throw new Error('INCOMPLETE_OR_UNVERIFIABLE_SAVE_RESPONSE');
                }
                if (requestData.vehicleId !== null && String(requestData.vehicleId) !== String(result.vehicleId)) throw new Error('SAVED_VEHICLE_MISMATCH');
                serverConfirmed = true;
                confirmedResult = result;
                pendingOp.status = 'completed';
                const terminalSaved = await saveAddCutOperationPendingOperation(pendingOp);
                if (!terminalSaved || terminalSaved.saved !== true) diagnostics.warn('cut-operation.completed-snapshot-unconfirmed', { stage: 'submit', opId });
                const removed = await removeAddCutOperationPendingOperation(pendingOp.ownerId, opId, operationHash);
                if (removed && removed.removed === true) snapshotSaved = false;
                else diagnostics.warn('cut-operation.cleanup-unconfirmed', { stage: 'submit', opId });
                state.opId = null; state.opIdRequiresServerCheck = true; state.restoredFiles = { imagenVehiculo: null, imgCorte1: null };
                state.selectedVehicleId = result.vehicleId; state.timestamp = result.timestamp || null;
                await refreshSelectedVehicleMatch(result.vehicleId, {
                    isNewVehicle: requestData.vehicleId === null, slotIndex: result.slotIndex,
                    cutType: requestData.cutData && requestData.cutData.tipoCorte1
                }, result.catalogVehicleProjection);
                await resolveSourceInboxReport_(pendingOp.sourceInboxItemId || sourceInboxItemId, submitSession, result.candidateReviewPending === true);
                finishConfirmedCutTransition_(opId, result.vehicleId);
            } catch (error) {
                const errorMessageCode = String(error && error.message || '');
                const diagnosticErrorCode = String(error && error.code ||
                    (/^[A-Z][A-Z0-9_]{2,80}$/.test(errorMessageCode) ? errorMessageCode : error && error.name) ||
                    'OperationError');
                diagnostics.error('cut-operation.submit-failed', {
                    stage: 'submit',
                    opId: pendingOp && pendingOp.id,
                    status: pendingOp && pendingOp.status,
                    errorCode: diagnosticErrorCode
                });
                if (pendingOp && snapshotSaved) {
                    pendingOp.status = serverConfirmed ? 'completed' : 'failed';
                    const retained = await saveAddCutOperationPendingOperation(pendingOp);
                    if (!retained || retained.saved !== true) diagnostics.warn('cut-operation.snapshot-status-update-failed', { stage: 'submit', opId: pendingOp.id, status: pendingOp.status });
                }
                if (serverConfirmed && confirmedResult && confirmedResult.vehicleId) {
                    state.opId = null; state.opIdRequiresServerCheck = true;
                    state.selectedVehicleId = confirmedResult.vehicleId; state.timestamp = confirmedResult.timestamp || null;
                    try { await refreshSelectedVehicleMatch(confirmedResult.vehicleId, {
                        isNewVehicle: pendingOp.vehicleId === null, slotIndex: confirmedResult.slotIndex,
                        cutType: pendingOp.requestData && pendingOp.requestData.cutData && pendingOp.requestData.cutData.tipoCorte1
                    }, confirmedResult.catalogVehicleProjection); } catch (refreshError) { diagnostics.warn('cut-operation.confirmed-refresh-failed', { stage: 'submit', opId: pendingOp && pendingOp.id }); }
                    console.warn('[add-cortes] WRITE confirmó el corte; limpieza/reconciliación local pendiente.', { opId: pendingOp && pendingOp.id, errorCode: diagnosticErrorCode });
                    finishConfirmedCutTransition_(pendingOp && pendingOp.id, confirmedResult.vehicleId);
                    return;
                }
                showConciseAlert_("No se pudo agregar el corte, intenta más tarde");
            } finally {
                stage2Timing.totalMs = Date.now() - stage2Timing.startedAt;
                console.info('[add-cortes] stage2 timing (ms)', {
                    total: stage2Timing.totalMs,
                    imagePreparation: stage2Timing.imagePreparationMs,
                    checkOperation: stage2Timing.checkOperationMs,
                    writeRequest: stage2Timing.writeRequestMs
                });
                isSubmittingStage2 = false;
                if (btn) btn.classList.remove('btn-loading');
                void resumePendingOperationRecovery();
                toggleLoading(false);
            }
        }
        // --- STAGE 3: SUPPLEMENTARY INFO ---
        /* TAREA 3 (4.1, 4.3, 4.4): OPCIONES EN ÚLTIMA ETAPA, VÍDEO GUÍA Y DISPONIBILIDAD DINÁMICA */
        function proceedToStage3(vehicleId) {
            // Activar la etapa destino antes de configurar controles auxiliares.
            showPhase(3);
            state.selectedVehicleId = vehicleId;
            const match = (state.matches || []).find(item => String(item.id) === String(vehicleId));
            const cutAvailability = getCutAvailability(match);
            const secondCutAccordion = document.getElementById('second-cut-accordion');
            if (secondCutAccordion) secondCutAccordion.style.display = cutAvailability.hasAvailableSlots ? 'block' : 'none';
            const videoAccordion = document.getElementById('video-accordion');
            if (videoAccordion) videoAccordion.style.display = canAddVideoGuide(match) ? 'block' : 'none';
            const warningContainer = document.getElementById('supplementary-warnings');
            if (warningContainer) warningContainer.innerHTML = '';

            let cableSlot = 1;

            const alimentacionHeader = document.querySelector('#alimentacion-accordion .accordion-header span');
            const alimentacionLabel = document.querySelector('label[for="cableAlimen"]');
            const textareaCable = document.getElementById('cableAlimen');
            const fileCable = document.getElementById('imgCableAlimen');
            const uploadBtn = document.querySelector('#alimentacion-accordion label.btn');

            // Reset disabled states
            if (textareaCable) textareaCable.disabled = false;
            if (fileCable) fileCable.disabled = false;
            if (uploadBtn) {
                uploadBtn.style.pointerEvents = 'auto';
                uploadBtn.style.opacity = '1';
            }

            if (match) {
                if (warningContainer && (match.apertura || match.imgApertura)) {
                    warningContainer.innerHTML += `<div class="info-msg"><i class="fas fa-info-circle"></i> Este vehículo ya cuenta con información de apertura.</div>`;
                }

                const hasCable1 = !!(match.cableAlimen || match.imgCableAlimen);
                const hasCable2 = !!(match.cableAlimen2 || match.imgCableAlimen2);
                const hasCable3 = !!(match.cableAlimen3 || match.imgCableAlimen3);

                if (hasCable1 && hasCable2 && hasCable3) {
                    cableSlot = 4;
                } else if (hasCable1 && hasCable2) {
                    cableSlot = 3;
                } else if (hasCable1) {
                    cableSlot = 2;
                } else {
                    cableSlot = 1;
                }

                if (warningContainer && hasCable1) {
                    warningContainer.innerHTML += `<div class="info-msg"><i class="fas fa-info-circle"></i> Este vehículo ya cuenta con el cable de alimentación 1.</div>`;
                }
                if (warningContainer && hasCable2) {
                    warningContainer.innerHTML += `<div class="info-msg"><i class="fas fa-info-circle"></i> Este vehículo ya cuenta con el cable de alimentación 2.</div>`;
                }
                if (warningContainer && hasCable3) {
                    warningContainer.innerHTML += `<div class="info-msg"><i class="fas fa-info-circle"></i> Este vehículo ya cuenta con el cable de alimentación 3.</div>`;
                }
            }

            state.cableSlotToRegister = cableSlot;

            if (cableSlot === 4) {
                if (alimentacionHeader) alimentacionHeader.textContent = "Cable de Alimentación (Límite de 3 alcanzado)";
                if (alimentacionLabel) alimentacionLabel.textContent = "Límite alcanzado";
                if (textareaCable) textareaCable.disabled = true;
                if (fileCable) fileCable.disabled = true;
                if (uploadBtn) {
                    uploadBtn.style.pointerEvents = 'none';
                    uploadBtn.style.opacity = '0.5';
                }
                if (warningContainer) warningContainer.innerHTML += `<div class="info-msg" style="background-color: #f8d7da; color: #721c24; border-color: #f5c6cb;"><i class="fas fa-exclamation-triangle"></i> Límite de 3 cables de alimentación alcanzado para este modelo.</div>`;
            } else if (cableSlot > 1) {
                if (alimentacionHeader) alimentacionHeader.textContent = `Cable de Alimentación ${cableSlot}`;
                if (alimentacionLabel) alimentacionLabel.textContent = `Detalle de Alimentación ${cableSlot}`;
            } else {
                if (alimentacionHeader) alimentacionHeader.textContent = "Cable de Alimentación";
                if (alimentacionLabel) alimentacionLabel.textContent = "Detalle de Alimentación";
            }

            const stage3Form = document.getElementById('form-stage-3');
            if (stage3Form) stage3Form.reset();
            resetImagePreviews();

            // Configurar botón de subida directa a YouTube en Etapa 3
            const uploadYtBtn = document.getElementById('btn-addcorte-upload-video');
            const videoUrlInput = document.getElementById('videoGuiaUrl');
            if (uploadYtBtn) {
                uploadYtBtn.onclick = () => {
                    if (videoUrlInput && videoUrlInput.value.trim()) {
                        alert('Usa el enlace de YouTube o la subida directa del archivo, no ambas opciones.');
                        videoUrlInput.focus();
                        return;
                    }
                    // Datos del vehículo desde state.vehicleInfo o match
                    const vInfo = state.vehicleInfo || {};
                    const marca = vInfo.marca || (match ? match.marca : '');
                    const modelo = vInfo.modelo || (match ? match.modelo : '');
                    const anoDesde = vInfo.anoDesde || (match ? match.anoDesde : '');
                    const anoHasta = vInfo.anoHasta || (match ? match.anoHasta : '');
                    const rangoAnos = anoHasta && String(anoHasta) !== String(anoDesde) ? `${anoDesde} - ${anoHasta}` : `${anoDesde}`;

                    const rawVers = vInfo.versionesAplicables || (match ? match.versionesAplicables : '');
                    const versionsList = rawVers ? String(rawVers).split(/[\/,\\]/).map(s => s.trim()).filter(Boolean) : [];
                    const hasSingle = versionsList.length === 1;
                    const singleTrim = hasSingle ? versionsList[0] : '';

                    let titleParts = [marca, '-', modelo];
                    if (hasSingle && singleTrim) titleParts.push(singleTrim);
                    if (rangoAnos) titleParts.push(rangoAnos);
                    const initTitle = titleParts.filter(Boolean).join(' ').replace(/\s+-\s+/, ' - ');

                    let initDesc = '';
                    if (hasSingle && singleTrim) {
                        initDesc = `En este video veremos cómo se trabaja ${modelo} ${singleTrim} ${rangoAnos}`.trim();
                    } else {
                        const enc = vInfo.tipoEncendido || (match ? match.tipoEncendido : '') || '';
                        initDesc = `En este video veremos cómo se trabaja ${modelo} ${enc} ${rangoAnos}`.replace(/\s+/g, ' ').trim();
                        if (versionsList.length > 1) {
                            initDesc += `\nVersiones aplicables: ${versionsList.join(' / ')}`;
                        }
                    }

                    openYouTubeUploadModal({
                        initialTitle: initTitle,
                        initialDescription: initDesc,
                        contentType: 'corte',
                        referenceId: state.selectedVehicleId,
                        metadata: {
                            marca,
                            modelo,
                            anoDesde,
                            anoHasta,
                            tipoEncendido: vInfo.tipoEncendido || (match ? match.tipoEncendido : '')
                        },
                        onSuccess: () => {
                            const badge = document.getElementById('video-upload-status-badge');
                            if (badge) badge.style.display = 'block';
                            if (uploadYtBtn) {
                                uploadYtBtn.dataset.approvalSubmitted = 'true';
                                uploadYtBtn.disabled = true;
                                uploadYtBtn.innerHTML = '<i class="fa-solid fa-clock"></i> Solicitud pendiente de aprobación';
                            }
                        }
                    });
                };
            }

        }

        function getStage3YouTubeVideoId_(value) {
            const candidate = String(value || '').trim();
            if (!candidate) return null;
            if (/^[A-Za-z0-9_-]{11}$/.test(candidate)) return candidate;
            let parsed;
            try { parsed = new URL(candidate); } catch (_) { return null; }
            if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) return null;
            const host = parsed.hostname.toLowerCase();
            const pattern = '[A-Za-z0-9_-]{11}';
            let match = null;
            if (host === 'youtu.be') {
                match = parsed.pathname.match(new RegExp('^/(' + pattern + ')/?
            const visible = String(value || '')
                .replace(/<img\b[^>]*>/gi, ' imagen ')
                .replace(/<br\s*\/?\s*>/gi, ' ')
                .replace(/<[^>]*>/g, ' ')
                .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
                .replace(/[\u200B-\u200D\uFEFF]/g, ' ')
                .trim();
            return visible !== '';
        }

        function hasSupplementaryPayloadContent_(payload) {
            const data = payload && typeof payload === 'object' ? payload : {};
            return ['apertura', 'cableAlimen', 'cableAlimen2', 'cableAlimen3', 'notaImportante']
                .some(field => hasSupplementaryEditorContent_(data[field])) ||
                ['imgApertura', 'imgCableAlimen', 'imgCableAlimen2', 'imgCableAlimen3']
                    .some(field => hasSupplementaryEditorContent_(data[field]));
        }

        async function finishWithoutSupplementaryInfo_() {
            // Limpia solo una operación suplementaria vacía de este mismo usuario/vehículo.
            // Nunca elimina una operación principal de corte ni un aporte con contenido.
            try {
                const pendingResult = await getAddCutOperationPendingOperation(state.userId);
                const pending = pendingResult && pendingResult.available === true ? pendingResult.operation : null;
                if (pending && pending.operationType === 'addSupplementaryInfo' &&
                    pending.ownerId === state.userId &&
                    String(pending.vehicleId || '') === String(state.selectedVehicleId || '') &&
                    !hasSupplementaryPayloadContent_(pending.requestData)) {
                    const removed = await removeAddCutOperationPendingOperation(
                        pending.ownerId, pending.id, pending.operationHash
                    );
                    if (!removed || removed.removed !== true) {
                        diagnostics.warn('supplementary.empty-snapshot-cleanup-unconfirmed', {
                            stage: 'supplementary', errorCode: 'CLEANUP_UNCONFIRMED'
                        });
                    }
                }
            } catch (cleanupError) {
                diagnostics.warn('supplementary.empty-snapshot-cleanup-failed', {
                    stage: 'supplementary', errorCode: cleanupError && cleanupError.name || 'CleanupError'
                });
            }
            // La escritura del corte ya fue confirmada en el paso 2; no hay nada más que guardar.
            window.location.href = '../index.html';
        }

        async function handleStage3Submit(e){
            e.preventDefault();if(isSubmittingStage3)return;if(pendingOperationRecoveryPromise){console.warn('[add-cortes] Reconciliación en curso; submit suplementario bloqueado.');return;}
            isSubmittingStage3=true;const btn=e.target.querySelector('button[type="submit"]');toggleLoading(true);if(btn)btn.classList.add('btn-loading');
            try{
                await submitStage3YouTubeLinkForApproval_();
                const cable=document.getElementById('cableAlimen').value,apertura=document.getElementById('apertura').value;
                const nota=document.getElementById('notaImportante').value,cf=document.getElementById('imgCableAlimen'),of=document.getElementById('imgApertura');
                const slot=state.cableSlotToRegister||1;
                const hasOpening=hasSupplementaryEditorContent_(apertura)||Boolean(of&&of.files&&of.files.length);
                const hasFeed=hasSupplementaryEditorContent_(cable)||Boolean(cf&&cf.files&&cf.files.length);
                if(!hasOpening&&!hasFeed&&!hasSupplementaryEditorContent_(nota)){
                    await finishWithoutSupplementaryInfo_();
                    return;
                }
                const [imgCable,imgOpening]=await Promise.all([
                    fileToBase64(cf&&cf.files?cf.files[0]:null),
                    fileToBase64(of&&of.files?of.files[0]:null)
                ]);
                const payload={vehicleId:state.selectedVehicleId,apertura,notaImportante:nota,imgApertura:imgOpening,timestamp:state.timestamp};
                if(slot===1){payload.cableAlimen=cable;payload.imgCableAlimen=imgCable;}else if(slot===2){payload.cableAlimen2=cable;payload.imgCableAlimen2=imgCable;}else if(slot===3){payload.cableAlimen3=cable;payload.imgCableAlimen3=imgCable;}
                const pending=await getOrCreateSupplementaryOperation_(payload),session=getCurrentSessionForOwner(state.userId),request=Object.assign({},pending.requestData,{userId:session.userId,sessionToken:session.sessionToken});
                const result=await routeAction('addSupplementaryInfo',request);if(!result||result.status!=='success'||String(result.vehicleId||'').trim()!==String(state.selectedVehicleId).trim())throw Error(result&&result.message||'WRITE no confirmó el guardado para el vehículo seleccionado.');
                const expected=pending.requestData.contributionOpIds||{},events=Array.isArray(result.contributionEvents)?result.contributionEvents:[];
                const eventsConfirmed=['opening','feed'].every(kind=>{const id=String(expected[kind]||'');return !id||events.some(e=>e&&e.kind===kind&&e.opId===id&&e.eventId);});
                if(!eventsConfirmed)diagnostics.error('supplementary.write-event-unconfirmed',{stage:'supplementary',opId:pending.id});
                else{try{const removed=await removeAddCutOperationPendingOperation(pending.ownerId,pending.id,pending.operationHash);if(!removed||removed.removed!==true)diagnostics.warn('supplementary.pending-cleanup-unconfirmed',{stage:'supplementary',opId:pending.id});}catch(cleanupError){diagnostics.warn('supplementary.pending-cleanup-failed',{stage:'supplementary',opId:pending.id,errorCode:cleanupError&&cleanupError.name||'CleanupError'});}}
                // WRITE confirma la materialización física y los eventos; se evita una lectura HTTP duplicada a CATALOG.
                window.location.href='../index.html';
            }catch(error){diagnostics.error('supplementary.submit-failed',{stage:'supplementary',errorCode:error&&error.name||'SupplementaryError'});showConciseAlert_("No se pudo agregar el corte, intenta más tarde");
            }finally{isSubmittingStage3=false;if(btn)btn.classList.remove('btn-loading');void resumePendingOperationRecovery();toggleLoading(false);}
        }

        // --- UI & UTILITY HELPERS ---
        function showPhase(phaseId) {
            document.querySelectorAll('.form-phase').forEach(p => p.classList.remove('active'));
            document.getElementById(`stage-${phaseId}`).classList.add('active');
        }

        function toggleLoading(isLoading) {
            activeLoadingOperations = isLoading ? activeLoadingOperations + 1 : Math.max(0, activeLoadingOperations - 1);
            const overlay = document.getElementById('loading-overlay');
            if (overlay) overlay.style.display = activeLoadingOperations > 0 ? 'flex' : 'none';
        }

        function populateSelect(id, options, defaultValue = "") {
            const select = document.getElementById(id);
            if (!select) return;
            select.replaceChildren();

            const placeholder = document.createElement('option');
            placeholder.value = "";
            placeholder.textContent = "Selecciona...";
            placeholder.selected = true;
            select.appendChild(placeholder);

            (Array.isArray(options) ? options : []).forEach(value => {
                const optionValue = String(value == null ? "" : value).trim();
                if (!optionValue) return;
                const option = document.createElement('option');
                option.value = optionValue;
                option.textContent = optionValue;
                select.appendChild(option);
            });

            select.disabled = select.options.length <= 1;
            if (defaultValue) select.value = String(defaultValue);
        }

        function setupImagePreview(inputId, previewId) {
            const input = document.getElementById(inputId);
            const preview = document.getElementById(previewId);
            if (!input || !preview) return;
            input.addEventListener('change', () => {
                const file = input.files && input.files[0];
                if (!file) { preview.src = ''; return; }
                preview.src = '';
                if (file.size === 0) {
                    diagnostics.warn('image.preview-empty-file', { stage: 'image-preview', errorCode: 'EmptyFile' });
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    diagnostics.warn('image.preview-too-large', { stage: 'image-preview', errorCode: 'ImageTooLarge' });
                    return;
                }
                fileToBase64(file).then(dataUrl => {
                    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) preview.src = dataUrl;
                }).catch(error => {
                    diagnostics.warn('image.preview-read-failed', { stage: 'image-preview', errorCode: error && error.name || 'FileReadError' });
                });
            });
        }

        function resetImagePreviews() {
            document.querySelectorAll('.image-preview').forEach(img => img.src = '');
        }

        const imageFileReadCache = new WeakMap();
        function fileToBase64(file) {
            if (!file) return Promise.resolve(null);
            if (imageFileReadCache.has(file)) return imageFileReadCache.get(file);
            const readPromise = new Promise((resolve, reject) => {
                if (!file) { resolve(null); return; }
                if (typeof file.size === 'number' && file.size === 0) {
                    const emptyFileError = new Error('FILE_EMPTY');
                    emptyFileError.name = 'FileReadError';
                    reject(emptyFileError);
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    const sizeError = new Error('IMAGE_TOO_LARGE');
                    sizeError.name = 'ImageSizeError';
                    reject(sizeError);
                    return;
                }
                const declaredMime = String(file.type || '').trim().toLowerCase();
                const supportedMimeTypes = new Set([
                    'image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png',
                    'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp', 'image/x-ms-bmp',
                    'image/tiff', 'image/heic', 'image/heif', 'image/avif', 'image/x-icon',
                    'image/vnd.microsoft.icon'
                ]);
                if (!supportedMimeTypes.has(declaredMime)) {
                    const mimeError = new Error('IMAGE_MIME_UNSUPPORTED');
                    mimeError.name = 'ImageMimeError';
                    reject(mimeError);
                    return;
                }
                try {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const result = typeof reader.result === 'string' ? reader.result : '';
                        const match = result.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
                        if (!match || match[1].toLowerCase() !== declaredMime) {
                            const invalidResultError = new Error('FILE_READ_MIME_MISMATCH');
                            invalidResultError.name = 'ImageMimeError';
                            reject(invalidResultError);
                            return;
                        }
                        resolve(result);
                    };
                    reader.onerror = () => {
                        const readError = new Error('FILE_READ_FAILED');
                        readError.name = 'FileReadError';
                        reject(readError);
                    };
                    reader.onabort = () => {
                        const abortError = new Error('FILE_READ_ABORTED');
                        abortError.name = 'FileReadError';
                        reject(abortError);
                    };
                    reader.readAsDataURL(file);
                } catch (_) {
                    const startError = new Error('FILE_READ_START_FAILED');
                    startError.name = 'FileReadError';
                    reject(startError);
                }
            });
            imageFileReadCache.set(file, readPromise);
            readPromise.catch(() => {
                if (imageFileReadCache.get(file) === readPromise) imageFileReadCache.delete(file);
            });
            return readPromise;
        }

        // Ayudas contextuales: se abren al pulsar y pueden cerrarse con Escape o fuera del control.
        const closeContextHelp = (restoreFocus = false) => {
            document.querySelectorAll('.gp-help-trigger[aria-expanded="true"]').forEach(button => {
                const panel = document.getElementById(button.getAttribute('aria-controls'));
                button.setAttribute('aria-expanded', 'false');
                if (panel) panel.hidden = true;
                button.removeAttribute('aria-describedby');
                if (restoreFocus) button.focus();
            });
        };
        document.addEventListener('click', event => {
            const button = event.target instanceof Element ? event.target.closest('.gp-help-trigger') : null;
            if (!button) { if (!(event.target instanceof Element) || !event.target.closest('.gp-help-popover')) closeContextHelp(); return; }
            const panel = document.getElementById(button.getAttribute('aria-controls'));
            if (!panel) return;
            const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
            closeContextHelp();
            if (shouldOpen) { button.setAttribute('aria-expanded', 'true'); button.setAttribute('aria-describedby', panel.id); panel.hidden = false; }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && document.querySelector('.gp-help-trigger[aria-expanded="true"]')) closeContextHelp(true);
        });

        // El lightbox habilita temporalmente el zoom y restaura el viewport restringido al cerrarse.

        // --- LÓGICA DE NAVEGACIÓN (BOTÓN ATRÁS / GESTOS) ---
        window.addEventListener('popstate', (event) => {
            // El lightbox se abrió después del overlay y debe cerrarse primero.
            const lightbox = document.getElementById('lightbox');
            if (lightbox && lightbox.classList.contains('visible')) {
                window.cerrarLightbox(true); // Pasar true para evitar bucle de back()
                return;
            }

            // Después del lightbox, cerrar solo el overlay superior administrado.
            const state = event.state || {};
            if (overlayHistory.getStack().length > 0 ||
                Object.prototype.hasOwnProperty.call(state, overlayHistoryStateKey)) {
                overlayHistory.handlePopState(state);
                return;
            }
        });));
            } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
                if (parsed.pathname === '/watch') {
                    const ids = parsed.searchParams.getAll('v');
                    return ids.length === 1 && new RegExp('^' + pattern + '
            const visible = String(value || '')
                .replace(/<img\b[^>]*>/gi, ' imagen ')
                .replace(/<br\s*\/?\s*>/gi, ' ')
                .replace(/<[^>]*>/g, ' ')
                .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
                .replace(/[\u200B-\u200D\uFEFF]/g, ' ')
                .trim();
            return visible !== '';
        }

        function hasSupplementaryPayloadContent_(payload) {
            const data = payload && typeof payload === 'object' ? payload : {};
            return ['apertura', 'cableAlimen', 'cableAlimen2', 'cableAlimen3', 'notaImportante']
                .some(field => hasSupplementaryEditorContent_(data[field])) ||
                ['imgApertura', 'imgCableAlimen', 'imgCableAlimen2', 'imgCableAlimen3']
                    .some(field => hasSupplementaryEditorContent_(data[field]));
        }

        async function finishWithoutSupplementaryInfo_() {
            // Limpia solo una operación suplementaria vacía de este mismo usuario/vehículo.
            // Nunca elimina una operación principal de corte ni un aporte con contenido.
            try {
                const pendingResult = await getAddCutOperationPendingOperation(state.userId);
                const pending = pendingResult && pendingResult.available === true ? pendingResult.operation : null;
                if (pending && pending.operationType === 'addSupplementaryInfo' &&
                    pending.ownerId === state.userId &&
                    String(pending.vehicleId || '') === String(state.selectedVehicleId || '') &&
                    !hasSupplementaryPayloadContent_(pending.requestData)) {
                    const removed = await removeAddCutOperationPendingOperation(
                        pending.ownerId, pending.id, pending.operationHash
                    );
                    if (!removed || removed.removed !== true) {
                        diagnostics.warn('supplementary.empty-snapshot-cleanup-unconfirmed', {
                            stage: 'supplementary', errorCode: 'CLEANUP_UNCONFIRMED'
                        });
                    }
                }
            } catch (cleanupError) {
                diagnostics.warn('supplementary.empty-snapshot-cleanup-failed', {
                    stage: 'supplementary', errorCode: cleanupError && cleanupError.name || 'CleanupError'
                });
            }
            // La escritura del corte ya fue confirmada en el paso 2; no hay nada más que guardar.
            window.location.href = '../index.html';
        }

        async function handleStage3Submit(e){
            e.preventDefault();if(isSubmittingStage3)return;if(pendingOperationRecoveryPromise){console.warn('[add-cortes] Reconciliación en curso; submit suplementario bloqueado.');return;}
            isSubmittingStage3=true;const btn=e.target.querySelector('button[type="submit"]');toggleLoading(true);if(btn)btn.classList.add('btn-loading');
            try{
                const cable=document.getElementById('cableAlimen').value,apertura=document.getElementById('apertura').value;
                const nota=document.getElementById('notaImportante').value,cf=document.getElementById('imgCableAlimen'),of=document.getElementById('imgApertura');
                const slot=state.cableSlotToRegister||1;
                const hasOpening=hasSupplementaryEditorContent_(apertura)||Boolean(of&&of.files&&of.files.length);
                const hasFeed=hasSupplementaryEditorContent_(cable)||Boolean(cf&&cf.files&&cf.files.length);
                if(!hasOpening&&!hasFeed&&!hasSupplementaryEditorContent_(nota)){
                    await finishWithoutSupplementaryInfo_();
                    return;
                }
                const [imgCable,imgOpening]=await Promise.all([
                    fileToBase64(cf&&cf.files?cf.files[0]:null),
                    fileToBase64(of&&of.files?of.files[0]:null)
                ]);
                const payload={vehicleId:state.selectedVehicleId,apertura,notaImportante:nota,imgApertura:imgOpening,timestamp:state.timestamp};
                if(slot===1){payload.cableAlimen=cable;payload.imgCableAlimen=imgCable;}else if(slot===2){payload.cableAlimen2=cable;payload.imgCableAlimen2=imgCable;}else if(slot===3){payload.cableAlimen3=cable;payload.imgCableAlimen3=imgCable;}
                const pending=await getOrCreateSupplementaryOperation_(payload),session=getCurrentSessionForOwner(state.userId),request=Object.assign({},pending.requestData,{userId:session.userId,sessionToken:session.sessionToken});
                const result=await routeAction('addSupplementaryInfo',request);if(!result||result.status!=='success'||String(result.vehicleId||'').trim()!==String(state.selectedVehicleId).trim())throw Error(result&&result.message||'WRITE no confirmó el guardado para el vehículo seleccionado.');
                const expected=pending.requestData.contributionOpIds||{},events=Array.isArray(result.contributionEvents)?result.contributionEvents:[];
                const eventsConfirmed=['opening','feed'].every(kind=>{const id=String(expected[kind]||'');return !id||events.some(e=>e&&e.kind===kind&&e.opId===id&&e.eventId);});
                if(!eventsConfirmed)diagnostics.error('supplementary.write-event-unconfirmed',{stage:'supplementary',opId:pending.id});
                else{try{const removed=await removeAddCutOperationPendingOperation(pending.ownerId,pending.id,pending.operationHash);if(!removed||removed.removed!==true)diagnostics.warn('supplementary.pending-cleanup-unconfirmed',{stage:'supplementary',opId:pending.id});}catch(cleanupError){diagnostics.warn('supplementary.pending-cleanup-failed',{stage:'supplementary',opId:pending.id,errorCode:cleanupError&&cleanupError.name||'CleanupError'});}}
                // WRITE confirma la materialización física y los eventos; se evita una lectura HTTP duplicada a CATALOG.
                window.location.href='../index.html';
            }catch(error){diagnostics.error('supplementary.submit-failed',{stage:'supplementary',errorCode:error&&error.name||'SupplementaryError'});showConciseAlert_("No se pudo agregar el corte, intenta más tarde");
            }finally{isSubmittingStage3=false;if(btn)btn.classList.remove('btn-loading');void resumePendingOperationRecovery();toggleLoading(false);}
        }

        // --- UI & UTILITY HELPERS ---
        function showPhase(phaseId) {
            document.querySelectorAll('.form-phase').forEach(p => p.classList.remove('active'));
            document.getElementById(`stage-${phaseId}`).classList.add('active');
        }

        function toggleLoading(isLoading) {
            activeLoadingOperations = isLoading ? activeLoadingOperations + 1 : Math.max(0, activeLoadingOperations - 1);
            const overlay = document.getElementById('loading-overlay');
            if (overlay) overlay.style.display = activeLoadingOperations > 0 ? 'flex' : 'none';
        }

        function populateSelect(id, options, defaultValue = "") {
            const select = document.getElementById(id);
            if (!select) return;
            select.replaceChildren();

            const placeholder = document.createElement('option');
            placeholder.value = "";
            placeholder.textContent = "Selecciona...";
            placeholder.selected = true;
            select.appendChild(placeholder);

            (Array.isArray(options) ? options : []).forEach(value => {
                const optionValue = String(value == null ? "" : value).trim();
                if (!optionValue) return;
                const option = document.createElement('option');
                option.value = optionValue;
                option.textContent = optionValue;
                select.appendChild(option);
            });

            select.disabled = select.options.length <= 1;
            if (defaultValue) select.value = String(defaultValue);
        }

        function setupImagePreview(inputId, previewId) {
            const input = document.getElementById(inputId);
            const preview = document.getElementById(previewId);
            if (!input || !preview) return;
            input.addEventListener('change', () => {
                const file = input.files && input.files[0];
                if (!file) { preview.src = ''; return; }
                preview.src = '';
                if (file.size === 0) {
                    diagnostics.warn('image.preview-empty-file', { stage: 'image-preview', errorCode: 'EmptyFile' });
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    diagnostics.warn('image.preview-too-large', { stage: 'image-preview', errorCode: 'ImageTooLarge' });
                    return;
                }
                fileToBase64(file).then(dataUrl => {
                    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) preview.src = dataUrl;
                }).catch(error => {
                    diagnostics.warn('image.preview-read-failed', { stage: 'image-preview', errorCode: error && error.name || 'FileReadError' });
                });
            });
        }

        function resetImagePreviews() {
            document.querySelectorAll('.image-preview').forEach(img => img.src = '');
        }

        const imageFileReadCache = new WeakMap();
        function fileToBase64(file) {
            if (!file) return Promise.resolve(null);
            if (imageFileReadCache.has(file)) return imageFileReadCache.get(file);
            const readPromise = new Promise((resolve, reject) => {
                if (!file) { resolve(null); return; }
                if (typeof file.size === 'number' && file.size === 0) {
                    const emptyFileError = new Error('FILE_EMPTY');
                    emptyFileError.name = 'FileReadError';
                    reject(emptyFileError);
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    const sizeError = new Error('IMAGE_TOO_LARGE');
                    sizeError.name = 'ImageSizeError';
                    reject(sizeError);
                    return;
                }
                const declaredMime = String(file.type || '').trim().toLowerCase();
                const supportedMimeTypes = new Set([
                    'image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png',
                    'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp', 'image/x-ms-bmp',
                    'image/tiff', 'image/heic', 'image/heif', 'image/avif', 'image/x-icon',
                    'image/vnd.microsoft.icon'
                ]);
                if (!supportedMimeTypes.has(declaredMime)) {
                    const mimeError = new Error('IMAGE_MIME_UNSUPPORTED');
                    mimeError.name = 'ImageMimeError';
                    reject(mimeError);
                    return;
                }
                try {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const result = typeof reader.result === 'string' ? reader.result : '';
                        const match = result.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
                        if (!match || match[1].toLowerCase() !== declaredMime) {
                            const invalidResultError = new Error('FILE_READ_MIME_MISMATCH');
                            invalidResultError.name = 'ImageMimeError';
                            reject(invalidResultError);
                            return;
                        }
                        resolve(result);
                    };
                    reader.onerror = () => {
                        const readError = new Error('FILE_READ_FAILED');
                        readError.name = 'FileReadError';
                        reject(readError);
                    };
                    reader.onabort = () => {
                        const abortError = new Error('FILE_READ_ABORTED');
                        abortError.name = 'FileReadError';
                        reject(abortError);
                    };
                    reader.readAsDataURL(file);
                } catch (_) {
                    const startError = new Error('FILE_READ_START_FAILED');
                    startError.name = 'FileReadError';
                    reject(startError);
                }
            });
            imageFileReadCache.set(file, readPromise);
            readPromise.catch(() => {
                if (imageFileReadCache.get(file) === readPromise) imageFileReadCache.delete(file);
            });
            return readPromise;
        }

        // Ayudas contextuales: se abren al pulsar y pueden cerrarse con Escape o fuera del control.
        const closeContextHelp = (restoreFocus = false) => {
            document.querySelectorAll('.gp-help-trigger[aria-expanded="true"]').forEach(button => {
                const panel = document.getElementById(button.getAttribute('aria-controls'));
                button.setAttribute('aria-expanded', 'false');
                if (panel) panel.hidden = true;
                button.removeAttribute('aria-describedby');
                if (restoreFocus) button.focus();
            });
        };
        document.addEventListener('click', event => {
            const button = event.target instanceof Element ? event.target.closest('.gp-help-trigger') : null;
            if (!button) { if (!(event.target instanceof Element) || !event.target.closest('.gp-help-popover')) closeContextHelp(); return; }
            const panel = document.getElementById(button.getAttribute('aria-controls'));
            if (!panel) return;
            const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
            closeContextHelp();
            if (shouldOpen) { button.setAttribute('aria-expanded', 'true'); button.setAttribute('aria-describedby', panel.id); panel.hidden = false; }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && document.querySelector('.gp-help-trigger[aria-expanded="true"]')) closeContextHelp(true);
        });

        // El lightbox habilita temporalmente el zoom y restaura el viewport restringido al cerrarse.

        // --- LÓGICA DE NAVEGACIÓN (BOTÓN ATRÁS / GESTOS) ---
        window.addEventListener('popstate', (event) => {
            // El lightbox se abrió después del overlay y debe cerrarse primero.
            const lightbox = document.getElementById('lightbox');
            if (lightbox && lightbox.classList.contains('visible')) {
                window.cerrarLightbox(true); // Pasar true para evitar bucle de back()
                return;
            }

            // Después del lightbox, cerrar solo el overlay superior administrado.
            const state = event.state || {};
            if (overlayHistory.getStack().length > 0 ||
                Object.prototype.hasOwnProperty.call(state, overlayHistoryStateKey)) {
                overlayHistory.handlePopState(state);
                return;
            }
        });).test(ids[0]) ? ids[0] : null;
                }
                match = parsed.pathname.match(new RegExp('^/(?:embed|shorts|live)/(' + pattern + ')/?
            const visible = String(value || '')
                .replace(/<img\b[^>]*>/gi, ' imagen ')
                .replace(/<br\s*\/?\s*>/gi, ' ')
                .replace(/<[^>]*>/g, ' ')
                .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
                .replace(/[\u200B-\u200D\uFEFF]/g, ' ')
                .trim();
            return visible !== '';
        }

        function hasSupplementaryPayloadContent_(payload) {
            const data = payload && typeof payload === 'object' ? payload : {};
            return ['apertura', 'cableAlimen', 'cableAlimen2', 'cableAlimen3', 'notaImportante']
                .some(field => hasSupplementaryEditorContent_(data[field])) ||
                ['imgApertura', 'imgCableAlimen', 'imgCableAlimen2', 'imgCableAlimen3']
                    .some(field => hasSupplementaryEditorContent_(data[field]));
        }

        async function finishWithoutSupplementaryInfo_() {
            // Limpia solo una operación suplementaria vacía de este mismo usuario/vehículo.
            // Nunca elimina una operación principal de corte ni un aporte con contenido.
            try {
                const pendingResult = await getAddCutOperationPendingOperation(state.userId);
                const pending = pendingResult && pendingResult.available === true ? pendingResult.operation : null;
                if (pending && pending.operationType === 'addSupplementaryInfo' &&
                    pending.ownerId === state.userId &&
                    String(pending.vehicleId || '') === String(state.selectedVehicleId || '') &&
                    !hasSupplementaryPayloadContent_(pending.requestData)) {
                    const removed = await removeAddCutOperationPendingOperation(
                        pending.ownerId, pending.id, pending.operationHash
                    );
                    if (!removed || removed.removed !== true) {
                        diagnostics.warn('supplementary.empty-snapshot-cleanup-unconfirmed', {
                            stage: 'supplementary', errorCode: 'CLEANUP_UNCONFIRMED'
                        });
                    }
                }
            } catch (cleanupError) {
                diagnostics.warn('supplementary.empty-snapshot-cleanup-failed', {
                    stage: 'supplementary', errorCode: cleanupError && cleanupError.name || 'CleanupError'
                });
            }
            // La escritura del corte ya fue confirmada en el paso 2; no hay nada más que guardar.
            window.location.href = '../index.html';
        }

        async function handleStage3Submit(e){
            e.preventDefault();if(isSubmittingStage3)return;if(pendingOperationRecoveryPromise){console.warn('[add-cortes] Reconciliación en curso; submit suplementario bloqueado.');return;}
            isSubmittingStage3=true;const btn=e.target.querySelector('button[type="submit"]');toggleLoading(true);if(btn)btn.classList.add('btn-loading');
            try{
                const cable=document.getElementById('cableAlimen').value,apertura=document.getElementById('apertura').value;
                const nota=document.getElementById('notaImportante').value,cf=document.getElementById('imgCableAlimen'),of=document.getElementById('imgApertura');
                const slot=state.cableSlotToRegister||1;
                const hasOpening=hasSupplementaryEditorContent_(apertura)||Boolean(of&&of.files&&of.files.length);
                const hasFeed=hasSupplementaryEditorContent_(cable)||Boolean(cf&&cf.files&&cf.files.length);
                if(!hasOpening&&!hasFeed&&!hasSupplementaryEditorContent_(nota)){
                    await finishWithoutSupplementaryInfo_();
                    return;
                }
                const [imgCable,imgOpening]=await Promise.all([
                    fileToBase64(cf&&cf.files?cf.files[0]:null),
                    fileToBase64(of&&of.files?of.files[0]:null)
                ]);
                const payload={vehicleId:state.selectedVehicleId,apertura,notaImportante:nota,imgApertura:imgOpening,timestamp:state.timestamp};
                if(slot===1){payload.cableAlimen=cable;payload.imgCableAlimen=imgCable;}else if(slot===2){payload.cableAlimen2=cable;payload.imgCableAlimen2=imgCable;}else if(slot===3){payload.cableAlimen3=cable;payload.imgCableAlimen3=imgCable;}
                const pending=await getOrCreateSupplementaryOperation_(payload),session=getCurrentSessionForOwner(state.userId),request=Object.assign({},pending.requestData,{userId:session.userId,sessionToken:session.sessionToken});
                const result=await routeAction('addSupplementaryInfo',request);if(!result||result.status!=='success'||String(result.vehicleId||'').trim()!==String(state.selectedVehicleId).trim())throw Error(result&&result.message||'WRITE no confirmó el guardado para el vehículo seleccionado.');
                const expected=pending.requestData.contributionOpIds||{},events=Array.isArray(result.contributionEvents)?result.contributionEvents:[];
                const eventsConfirmed=['opening','feed'].every(kind=>{const id=String(expected[kind]||'');return !id||events.some(e=>e&&e.kind===kind&&e.opId===id&&e.eventId);});
                if(!eventsConfirmed)diagnostics.error('supplementary.write-event-unconfirmed',{stage:'supplementary',opId:pending.id});
                else{try{const removed=await removeAddCutOperationPendingOperation(pending.ownerId,pending.id,pending.operationHash);if(!removed||removed.removed!==true)diagnostics.warn('supplementary.pending-cleanup-unconfirmed',{stage:'supplementary',opId:pending.id});}catch(cleanupError){diagnostics.warn('supplementary.pending-cleanup-failed',{stage:'supplementary',opId:pending.id,errorCode:cleanupError&&cleanupError.name||'CleanupError'});}}
                // WRITE confirma la materialización física y los eventos; se evita una lectura HTTP duplicada a CATALOG.
                window.location.href='../index.html';
            }catch(error){diagnostics.error('supplementary.submit-failed',{stage:'supplementary',errorCode:error&&error.name||'SupplementaryError'});showConciseAlert_("No se pudo agregar el corte, intenta más tarde");
            }finally{isSubmittingStage3=false;if(btn)btn.classList.remove('btn-loading');void resumePendingOperationRecovery();toggleLoading(false);}
        }

        // --- UI & UTILITY HELPERS ---
        function showPhase(phaseId) {
            document.querySelectorAll('.form-phase').forEach(p => p.classList.remove('active'));
            document.getElementById(`stage-${phaseId}`).classList.add('active');
        }

        function toggleLoading(isLoading) {
            activeLoadingOperations = isLoading ? activeLoadingOperations + 1 : Math.max(0, activeLoadingOperations - 1);
            const overlay = document.getElementById('loading-overlay');
            if (overlay) overlay.style.display = activeLoadingOperations > 0 ? 'flex' : 'none';
        }

        function populateSelect(id, options, defaultValue = "") {
            const select = document.getElementById(id);
            if (!select) return;
            select.replaceChildren();

            const placeholder = document.createElement('option');
            placeholder.value = "";
            placeholder.textContent = "Selecciona...";
            placeholder.selected = true;
            select.appendChild(placeholder);

            (Array.isArray(options) ? options : []).forEach(value => {
                const optionValue = String(value == null ? "" : value).trim();
                if (!optionValue) return;
                const option = document.createElement('option');
                option.value = optionValue;
                option.textContent = optionValue;
                select.appendChild(option);
            });

            select.disabled = select.options.length <= 1;
            if (defaultValue) select.value = String(defaultValue);
        }

        function setupImagePreview(inputId, previewId) {
            const input = document.getElementById(inputId);
            const preview = document.getElementById(previewId);
            if (!input || !preview) return;
            input.addEventListener('change', () => {
                const file = input.files && input.files[0];
                if (!file) { preview.src = ''; return; }
                preview.src = '';
                if (file.size === 0) {
                    diagnostics.warn('image.preview-empty-file', { stage: 'image-preview', errorCode: 'EmptyFile' });
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    diagnostics.warn('image.preview-too-large', { stage: 'image-preview', errorCode: 'ImageTooLarge' });
                    return;
                }
                fileToBase64(file).then(dataUrl => {
                    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) preview.src = dataUrl;
                }).catch(error => {
                    diagnostics.warn('image.preview-read-failed', { stage: 'image-preview', errorCode: error && error.name || 'FileReadError' });
                });
            });
        }

        function resetImagePreviews() {
            document.querySelectorAll('.image-preview').forEach(img => img.src = '');
        }

        const imageFileReadCache = new WeakMap();
        function fileToBase64(file) {
            if (!file) return Promise.resolve(null);
            if (imageFileReadCache.has(file)) return imageFileReadCache.get(file);
            const readPromise = new Promise((resolve, reject) => {
                if (!file) { resolve(null); return; }
                if (typeof file.size === 'number' && file.size === 0) {
                    const emptyFileError = new Error('FILE_EMPTY');
                    emptyFileError.name = 'FileReadError';
                    reject(emptyFileError);
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    const sizeError = new Error('IMAGE_TOO_LARGE');
                    sizeError.name = 'ImageSizeError';
                    reject(sizeError);
                    return;
                }
                const declaredMime = String(file.type || '').trim().toLowerCase();
                const supportedMimeTypes = new Set([
                    'image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png',
                    'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp', 'image/x-ms-bmp',
                    'image/tiff', 'image/heic', 'image/heif', 'image/avif', 'image/x-icon',
                    'image/vnd.microsoft.icon'
                ]);
                if (!supportedMimeTypes.has(declaredMime)) {
                    const mimeError = new Error('IMAGE_MIME_UNSUPPORTED');
                    mimeError.name = 'ImageMimeError';
                    reject(mimeError);
                    return;
                }
                try {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const result = typeof reader.result === 'string' ? reader.result : '';
                        const match = result.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
                        if (!match || match[1].toLowerCase() !== declaredMime) {
                            const invalidResultError = new Error('FILE_READ_MIME_MISMATCH');
                            invalidResultError.name = 'ImageMimeError';
                            reject(invalidResultError);
                            return;
                        }
                        resolve(result);
                    };
                    reader.onerror = () => {
                        const readError = new Error('FILE_READ_FAILED');
                        readError.name = 'FileReadError';
                        reject(readError);
                    };
                    reader.onabort = () => {
                        const abortError = new Error('FILE_READ_ABORTED');
                        abortError.name = 'FileReadError';
                        reject(abortError);
                    };
                    reader.readAsDataURL(file);
                } catch (_) {
                    const startError = new Error('FILE_READ_START_FAILED');
                    startError.name = 'FileReadError';
                    reject(startError);
                }
            });
            imageFileReadCache.set(file, readPromise);
            readPromise.catch(() => {
                if (imageFileReadCache.get(file) === readPromise) imageFileReadCache.delete(file);
            });
            return readPromise;
        }

        // Ayudas contextuales: se abren al pulsar y pueden cerrarse con Escape o fuera del control.
        const closeContextHelp = (restoreFocus = false) => {
            document.querySelectorAll('.gp-help-trigger[aria-expanded="true"]').forEach(button => {
                const panel = document.getElementById(button.getAttribute('aria-controls'));
                button.setAttribute('aria-expanded', 'false');
                if (panel) panel.hidden = true;
                button.removeAttribute('aria-describedby');
                if (restoreFocus) button.focus();
            });
        };
        document.addEventListener('click', event => {
            const button = event.target instanceof Element ? event.target.closest('.gp-help-trigger') : null;
            if (!button) { if (!(event.target instanceof Element) || !event.target.closest('.gp-help-popover')) closeContextHelp(); return; }
            const panel = document.getElementById(button.getAttribute('aria-controls'));
            if (!panel) return;
            const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
            closeContextHelp();
            if (shouldOpen) { button.setAttribute('aria-expanded', 'true'); button.setAttribute('aria-describedby', panel.id); panel.hidden = false; }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && document.querySelector('.gp-help-trigger[aria-expanded="true"]')) closeContextHelp(true);
        });

        // El lightbox habilita temporalmente el zoom y restaura el viewport restringido al cerrarse.

        // --- LÓGICA DE NAVEGACIÓN (BOTÓN ATRÁS / GESTOS) ---
        window.addEventListener('popstate', (event) => {
            // El lightbox se abrió después del overlay y debe cerrarse primero.
            const lightbox = document.getElementById('lightbox');
            if (lightbox && lightbox.classList.contains('visible')) {
                window.cerrarLightbox(true); // Pasar true para evitar bucle de back()
                return;
            }

            // Después del lightbox, cerrar solo el overlay superior administrado.
            const state = event.state || {};
            if (overlayHistory.getStack().length > 0 ||
                Object.prototype.hasOwnProperty.call(state, overlayHistoryStateKey)) {
                overlayHistory.handlePopState(state);
                return;
            }
        });));
            } else {
                return null;
            }
            return match ? match[1] : null;
        }

        async function submitStage3YouTubeLinkForApproval_() {
            const input = document.getElementById('videoGuiaUrl');
            const rawUrl = String(input && input.value || '').trim();
            if (!rawUrl) return false;
            const uploadButton = document.getElementById('btn-addcorte-upload-video');
            if (uploadButton && uploadButton.dataset.approvalSubmitted === 'true') {
                throw new Error('Ya se envió una solicitud mediante la subida de archivo. No combines ambas opciones.');
            }
            const videoId = getStage3YouTubeVideoId_(rawUrl);
            if (!videoId) throw new Error('Introduce un enlace válido de YouTube.');
            if (input.dataset.approvalSubmittedVideoId === videoId) return true;

            const vehicleId = String(state.selectedVehicleId == null ? '' : state.selectedVehicleId).trim();
            if (!vehicleId) throw new Error('No se pudo identificar el vehículo al que se asociará el vídeo.');
            const session = getCurrentSessionForOwner(state.userId);
            const videoUrl = 'https://www.youtube.com/watch?v=' + videoId;
            const vehicle = state.vehicleInfo || {};
            const marca = String(vehicle.marca || '').trim();
            const modelo = String(vehicle.modelo || '').trim();
            const anoDesde = String(vehicle.anoDesde || '').trim();
            const anoHasta = String(vehicle.anoHasta || '').trim();
            const rangoAnos = anoHasta && anoHasta !== anoDesde ? anoDesde + ' - ' + anoHasta : anoDesde;
            const versions = String(vehicle.versionesAplicables || '').split(/[\\/,]/).map(value => value.trim()).filter(Boolean);
            const singleVersion = versions.length === 1 ? versions[0] : '';
            const title = [marca, '-', modelo, singleVersion, rangoAnos].filter(Boolean).join(' ').replace(/\\s+-\\s+/, ' - ');
            let description;
            if (singleVersion) {
                description = ('En este video veremos cómo se trabaja ' + modelo + ' ' + singleVersion + ' ' + rangoAnos).trim();
            } else {
                description = ('En este video veremos cómo se trabaja ' + modelo + ' ' + String(vehicle.tipoEncendido || '') + ' ' + rangoAnos).replace(/\\s+/g, ' ').trim();
                if (versions.length > 1) description += '\\nVersiones aplicables: ' + versions.join(' / ');
            }

            const storageKey = 'gpsepedia_addcut_video_approval_' + encodeURIComponent(vehicleId) + '_' + videoId;
            let opVideoId = '';
            try {
                opVideoId = String(sessionStorage.getItem(storageKey) || '');
                if (!/^[A-Za-z0-9_-]{20,80}$/.test(opVideoId)) {
                    if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') throw new Error('SECURE_RANDOM_UNAVAILABLE');
                    const bytes = new Uint8Array(16);
                    window.crypto.getRandomValues(bytes);
                    opVideoId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
                    sessionStorage.setItem(storageKey, opVideoId);
                }
            } catch (error) {
                throw new Error('No se pudo conservar el identificador de aprobación. No se envió el enlace para evitar solicitudes duplicadas.');
            }

            const approval = await routeAction('submitVideoForApproval', {
                opVideoId,
                title,
                description,
                contentType: 'corte',
                referenceId: vehicleId,
                metadata: {
                    marca, modelo,
                    versionesAplicables: vehicle.versionesAplicables || '',
                    anoDesde, anoHasta,
                    tipoEncendido: vehicle.tipoEncendido || ''
                },
                videoId,
                videoUrl,
                userId: session.userId,
                sessionToken: session.sessionToken
            });
            if (!approval || approval.status !== 'success' ||
                approval.videoUrl !== videoUrl || approval.opVideoId !== opVideoId) {
                throw new Error('El servidor no confirmó la solicitud de aprobación del enlace.');
            }

            input.dataset.approvalSubmittedVideoId = videoId;
            input.disabled = true;
            try { sessionStorage.removeItem(storageKey); } catch (_) {}
            const badge = document.getElementById('video-upload-status-badge');
            if (badge) {
                badge.style.display = 'block';
                badge.innerHTML = '<i class="fa-solid fa-clock"></i> Solicitud enviada a aprobación. El vídeo solo será visible después de su aprobación.';
            }
            return true;
        }

        function hasSupplementaryEditorContent_(value) {
            const visible = String(value || '')
                .replace(/<img\b[^>]*>/gi, ' imagen ')
                .replace(/<br\s*\/?\s*>/gi, ' ')
                .replace(/<[^>]*>/g, ' ')
                .replace(/&nbsp;|&#160;|&#xA0;/gi, ' ')
                .replace(/[\u200B-\u200D\uFEFF]/g, ' ')
                .trim();
            return visible !== '';
        }

        function hasSupplementaryPayloadContent_(payload) {
            const data = payload && typeof payload === 'object' ? payload : {};
            return ['apertura', 'cableAlimen', 'cableAlimen2', 'cableAlimen3', 'notaImportante']
                .some(field => hasSupplementaryEditorContent_(data[field])) ||
                ['imgApertura', 'imgCableAlimen', 'imgCableAlimen2', 'imgCableAlimen3']
                    .some(field => hasSupplementaryEditorContent_(data[field]));
        }

        async function finishWithoutSupplementaryInfo_() {
            // Limpia solo una operación suplementaria vacía de este mismo usuario/vehículo.
            // Nunca elimina una operación principal de corte ni un aporte con contenido.
            try {
                const pendingResult = await getAddCutOperationPendingOperation(state.userId);
                const pending = pendingResult && pendingResult.available === true ? pendingResult.operation : null;
                if (pending && pending.operationType === 'addSupplementaryInfo' &&
                    pending.ownerId === state.userId &&
                    String(pending.vehicleId || '') === String(state.selectedVehicleId || '') &&
                    !hasSupplementaryPayloadContent_(pending.requestData)) {
                    const removed = await removeAddCutOperationPendingOperation(
                        pending.ownerId, pending.id, pending.operationHash
                    );
                    if (!removed || removed.removed !== true) {
                        diagnostics.warn('supplementary.empty-snapshot-cleanup-unconfirmed', {
                            stage: 'supplementary', errorCode: 'CLEANUP_UNCONFIRMED'
                        });
                    }
                }
            } catch (cleanupError) {
                diagnostics.warn('supplementary.empty-snapshot-cleanup-failed', {
                    stage: 'supplementary', errorCode: cleanupError && cleanupError.name || 'CleanupError'
                });
            }
            // La escritura del corte ya fue confirmada en el paso 2; no hay nada más que guardar.
            window.location.href = '../index.html';
        }

        async function handleStage3Submit(e){
            e.preventDefault();if(isSubmittingStage3)return;if(pendingOperationRecoveryPromise){console.warn('[add-cortes] Reconciliación en curso; submit suplementario bloqueado.');return;}
            isSubmittingStage3=true;const btn=e.target.querySelector('button[type="submit"]');toggleLoading(true);if(btn)btn.classList.add('btn-loading');
            try{
                const cable=document.getElementById('cableAlimen').value,apertura=document.getElementById('apertura').value;
                const nota=document.getElementById('notaImportante').value,cf=document.getElementById('imgCableAlimen'),of=document.getElementById('imgApertura');
                const slot=state.cableSlotToRegister||1;
                const hasOpening=hasSupplementaryEditorContent_(apertura)||Boolean(of&&of.files&&of.files.length);
                const hasFeed=hasSupplementaryEditorContent_(cable)||Boolean(cf&&cf.files&&cf.files.length);
                if(!hasOpening&&!hasFeed&&!hasSupplementaryEditorContent_(nota)){
                    await finishWithoutSupplementaryInfo_();
                    return;
                }
                const [imgCable,imgOpening]=await Promise.all([
                    fileToBase64(cf&&cf.files?cf.files[0]:null),
                    fileToBase64(of&&of.files?of.files[0]:null)
                ]);
                const payload={vehicleId:state.selectedVehicleId,apertura,notaImportante:nota,imgApertura:imgOpening,timestamp:state.timestamp};
                if(slot===1){payload.cableAlimen=cable;payload.imgCableAlimen=imgCable;}else if(slot===2){payload.cableAlimen2=cable;payload.imgCableAlimen2=imgCable;}else if(slot===3){payload.cableAlimen3=cable;payload.imgCableAlimen3=imgCable;}
                const pending=await getOrCreateSupplementaryOperation_(payload),session=getCurrentSessionForOwner(state.userId),request=Object.assign({},pending.requestData,{userId:session.userId,sessionToken:session.sessionToken});
                const result=await routeAction('addSupplementaryInfo',request);if(!result||result.status!=='success'||String(result.vehicleId||'').trim()!==String(state.selectedVehicleId).trim())throw Error(result&&result.message||'WRITE no confirmó el guardado para el vehículo seleccionado.');
                const expected=pending.requestData.contributionOpIds||{},events=Array.isArray(result.contributionEvents)?result.contributionEvents:[];
                const eventsConfirmed=['opening','feed'].every(kind=>{const id=String(expected[kind]||'');return !id||events.some(e=>e&&e.kind===kind&&e.opId===id&&e.eventId);});
                if(!eventsConfirmed)diagnostics.error('supplementary.write-event-unconfirmed',{stage:'supplementary',opId:pending.id});
                else{try{const removed=await removeAddCutOperationPendingOperation(pending.ownerId,pending.id,pending.operationHash);if(!removed||removed.removed!==true)diagnostics.warn('supplementary.pending-cleanup-unconfirmed',{stage:'supplementary',opId:pending.id});}catch(cleanupError){diagnostics.warn('supplementary.pending-cleanup-failed',{stage:'supplementary',opId:pending.id,errorCode:cleanupError&&cleanupError.name||'CleanupError'});}}
                // WRITE confirma la materialización física y los eventos; se evita una lectura HTTP duplicada a CATALOG.
                window.location.href='../index.html';
            }catch(error){diagnostics.error('supplementary.submit-failed',{stage:'supplementary',errorCode:error&&error.name||'SupplementaryError'});showConciseAlert_("No se pudo agregar el corte, intenta más tarde");
            }finally{isSubmittingStage3=false;if(btn)btn.classList.remove('btn-loading');void resumePendingOperationRecovery();toggleLoading(false);}
        }

        // --- UI & UTILITY HELPERS ---
        function showPhase(phaseId) {
            document.querySelectorAll('.form-phase').forEach(p => p.classList.remove('active'));
            document.getElementById(`stage-${phaseId}`).classList.add('active');
        }

        function toggleLoading(isLoading) {
            activeLoadingOperations = isLoading ? activeLoadingOperations + 1 : Math.max(0, activeLoadingOperations - 1);
            const overlay = document.getElementById('loading-overlay');
            if (overlay) overlay.style.display = activeLoadingOperations > 0 ? 'flex' : 'none';
        }

        function populateSelect(id, options, defaultValue = "") {
            const select = document.getElementById(id);
            if (!select) return;
            select.replaceChildren();

            const placeholder = document.createElement('option');
            placeholder.value = "";
            placeholder.textContent = "Selecciona...";
            placeholder.selected = true;
            select.appendChild(placeholder);

            (Array.isArray(options) ? options : []).forEach(value => {
                const optionValue = String(value == null ? "" : value).trim();
                if (!optionValue) return;
                const option = document.createElement('option');
                option.value = optionValue;
                option.textContent = optionValue;
                select.appendChild(option);
            });

            select.disabled = select.options.length <= 1;
            if (defaultValue) select.value = String(defaultValue);
        }

        function setupImagePreview(inputId, previewId) {
            const input = document.getElementById(inputId);
            const preview = document.getElementById(previewId);
            if (!input || !preview) return;
            input.addEventListener('change', () => {
                const file = input.files && input.files[0];
                if (!file) { preview.src = ''; return; }
                preview.src = '';
                if (file.size === 0) {
                    diagnostics.warn('image.preview-empty-file', { stage: 'image-preview', errorCode: 'EmptyFile' });
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    diagnostics.warn('image.preview-too-large', { stage: 'image-preview', errorCode: 'ImageTooLarge' });
                    return;
                }
                fileToBase64(file).then(dataUrl => {
                    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) preview.src = dataUrl;
                }).catch(error => {
                    diagnostics.warn('image.preview-read-failed', { stage: 'image-preview', errorCode: error && error.name || 'FileReadError' });
                });
            });
        }

        function resetImagePreviews() {
            document.querySelectorAll('.image-preview').forEach(img => img.src = '');
        }

        const imageFileReadCache = new WeakMap();
        function fileToBase64(file) {
            if (!file) return Promise.resolve(null);
            if (imageFileReadCache.has(file)) return imageFileReadCache.get(file);
            const readPromise = new Promise((resolve, reject) => {
                if (!file) { resolve(null); return; }
                if (typeof file.size === 'number' && file.size === 0) {
                    const emptyFileError = new Error('FILE_EMPTY');
                    emptyFileError.name = 'FileReadError';
                    reject(emptyFileError);
                    return;
                }
                if (Number.isFinite(file.size) && file.size > 10 * 1024 * 1024) {
                    const sizeError = new Error('IMAGE_TOO_LARGE');
                    sizeError.name = 'ImageSizeError';
                    reject(sizeError);
                    return;
                }
                const declaredMime = String(file.type || '').trim().toLowerCase();
                const supportedMimeTypes = new Set([
                    'image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png',
                    'image/gif', 'image/webp', 'image/svg+xml', 'image/bmp', 'image/x-ms-bmp',
                    'image/tiff', 'image/heic', 'image/heif', 'image/avif', 'image/x-icon',
                    'image/vnd.microsoft.icon'
                ]);
                if (!supportedMimeTypes.has(declaredMime)) {
                    const mimeError = new Error('IMAGE_MIME_UNSUPPORTED');
                    mimeError.name = 'ImageMimeError';
                    reject(mimeError);
                    return;
                }
                try {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const result = typeof reader.result === 'string' ? reader.result : '';
                        const match = result.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
                        if (!match || match[1].toLowerCase() !== declaredMime) {
                            const invalidResultError = new Error('FILE_READ_MIME_MISMATCH');
                            invalidResultError.name = 'ImageMimeError';
                            reject(invalidResultError);
                            return;
                        }
                        resolve(result);
                    };
                    reader.onerror = () => {
                        const readError = new Error('FILE_READ_FAILED');
                        readError.name = 'FileReadError';
                        reject(readError);
                    };
                    reader.onabort = () => {
                        const abortError = new Error('FILE_READ_ABORTED');
                        abortError.name = 'FileReadError';
                        reject(abortError);
                    };
                    reader.readAsDataURL(file);
                } catch (_) {
                    const startError = new Error('FILE_READ_START_FAILED');
                    startError.name = 'FileReadError';
                    reject(startError);
                }
            });
            imageFileReadCache.set(file, readPromise);
            readPromise.catch(() => {
                if (imageFileReadCache.get(file) === readPromise) imageFileReadCache.delete(file);
            });
            return readPromise;
        }

        // Ayudas contextuales: se abren al pulsar y pueden cerrarse con Escape o fuera del control.
        const closeContextHelp = (restoreFocus = false) => {
            document.querySelectorAll('.gp-help-trigger[aria-expanded="true"]').forEach(button => {
                const panel = document.getElementById(button.getAttribute('aria-controls'));
                button.setAttribute('aria-expanded', 'false');
                if (panel) panel.hidden = true;
                button.removeAttribute('aria-describedby');
                if (restoreFocus) button.focus();
            });
        };
        document.addEventListener('click', event => {
            const button = event.target instanceof Element ? event.target.closest('.gp-help-trigger') : null;
            if (!button) { if (!(event.target instanceof Element) || !event.target.closest('.gp-help-popover')) closeContextHelp(); return; }
            const panel = document.getElementById(button.getAttribute('aria-controls'));
            if (!panel) return;
            const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
            closeContextHelp();
            if (shouldOpen) { button.setAttribute('aria-expanded', 'true'); button.setAttribute('aria-describedby', panel.id); panel.hidden = false; }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && document.querySelector('.gp-help-trigger[aria-expanded="true"]')) closeContextHelp(true);
        });

        // El lightbox habilita temporalmente el zoom y restaura el viewport restringido al cerrarse.

        // --- LÓGICA DE NAVEGACIÓN (BOTÓN ATRÁS / GESTOS) ---
        window.addEventListener('popstate', (event) => {
            // El lightbox se abrió después del overlay y debe cerrarse primero.
            const lightbox = document.getElementById('lightbox');
            if (lightbox && lightbox.classList.contains('visible')) {
                window.cerrarLightbox(true); // Pasar true para evitar bucle de back()
                return;
            }

            // Después del lightbox, cerrar solo el overlay superior administrado.
            const state = event.state || {};
            if (overlayHistory.getStack().length > 0 ||
                Object.prototype.hasOwnProperty.call(state, overlayHistoryStateKey)) {
                overlayHistory.handlePopState(state);
                return;
            }
        });