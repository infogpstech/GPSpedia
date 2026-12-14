// ============================================================================
// GPSPEDIA-CATALOG SERVICE (COMPATIBLE WITH DB V2.0)
// ============================================================================
// COMPONENT VERSION: 2.4.1

// ============================================================================
// CONFIGURACIÓN GLOBAL
// ============================================================================
const LOG_INVALID_IDS = false; // Cambiar a true para registrar IDs de imagen inválidos en la consola.
var GPSpediaSpreadsheetId_ = "1_BDp256L6fxmZdyCek9m4A-a_-TjeKJOt3fteXYt3Os";
let spreadsheet = null;
let invalidImageIdsFound = []; // Almacena IDs inválidos para el modo diagnóstico.

function normalizeCatalogRole_(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}
function parseCatalogSessionDate_(value) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
function addCatalogCalendarMonthsUTC_(date, months) {
    const result = new Date(date.getTime()), day = result.getUTCDate();
    result.setUTCDate(1); result.setUTCMonth(result.getUTCMonth() + months);
    const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
    result.setUTCDate(Math.min(day, lastDay)); return result;
}
const CATALOG_SESSION_ACTOR_CACHE_TTL_SECONDS_ = 21600;
function catalogSessionActorCacheKey_(userId, sessionToken) {
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
        String(userId || "").trim() + "\\n" + String(sessionToken || ""), Utilities.Charset.UTF_8);
    return "GPSpedia_CATALOG_SESSION_ACTOR_V1_" +
        digest.map(byte => ((Number(byte) + 256) % 256).toString(16).padStart(2, "0")).join("");
}
function loadCatalogSessionActor_(userId, sessionToken) {
    const ss=getSpreadsheet(),usersSheet=ss.getSheetByName("Users"),sessionsSheet=ss.getSheetByName("ActiveSessions");
    if(!usersSheet||!sessionsSheet)throw new Error("CATALOG no pudo verificar la sesión; faltan Users o ActiveSessions.");
    const users=usersSheet.getDataRange().getValues(),userMatches=users.slice(1).filter(row=>String(row[0]||"").trim()===userId);
    if(userMatches.length!==1)throw new Error("La identidad de la sesión no es única o no existe.");
    const user=userMatches[0],username=String(user[1]||"").trim(),role=normalizeCatalogRole_(user[3]);
    const pending=String(user[7]||"").startsWith("__role_revocation_pending__:");
    if(!username||username.startsWith("__deleted__:")||pending||
        !["desarrollador","jefe","supervisor","tecnico","tecnico_exterior"].includes(role)) {
        throw new Error("La cuenta está inactiva o no tiene un rol válido.");
    }
    const sessions=sessionsSheet.getDataRange().getValues(),matches=sessions.slice(1).filter(row=>String(row[2]||"")===sessionToken);
    if(matches.length!==1||String(matches[0][0]||"").trim()!==userId)throw new Error("La sesión no coincide con un registro único de ActiveSessions.");
    const createdAt=parseCatalogSessionDate_(matches[0][3]),lastActivityAt=parseCatalogSessionDate_(matches[0][5])||createdAt,now=new Date();
    if(!createdAt||!lastActivityAt||now.getTime()>=addCatalogCalendarMonthsUTC_(createdAt,3).getTime()||
        now.getTime()>=addCatalogCalendarMonthsUTC_(lastActivityAt,1).getTime())throw new Error("La sesión expiró; inicia sesión nuevamente.");
    return {userId,role,username,fullName:String(user[6]||""),epoch:1};
}
function getCatalogSessionActor_(userId, sessionToken) {
    const cache=CacheService.getScriptCache(),key=catalogSessionActorCacheKey_(userId,sessionToken);
    const cached=cache.get(key);
    if(cached){
        try{
            const actor=JSON.parse(cached);
            if(actor&&actor.userId===userId&&actor.username&&["desarrollador","jefe","supervisor","tecnico","tecnico_exterior"].includes(actor.role)){
                return actor;
            }
        }catch(error){}
        cache.remove(key);
    }
    const actor=loadCatalogSessionActor_(userId,sessionToken);
    cache.put(key,JSON.stringify(actor),CATALOG_SESSION_ACTOR_CACHE_TTL_SECONDS_);
    return actor;
}
function invalidateCatalogSessionActorCache_(payload) {
    const source=payload&&typeof payload==="object"?payload:{};
    const userId=String(source.userId||"").trim();
    const cacheKeys=Array.from(new Set(Array.isArray(source.cacheKeys)?source.cacheKeys:[]));
    const tokens=Array.isArray(source.sessionTokens)?source.sessionTokens:[];
    if(!userId||userId.length>128)return {status:"error",message:"Datos de invalidación no válidos."};
    const cache=CacheService.getScriptCache();
    if(cacheKeys.length){
        const pattern=/^GPSpedia_CATALOG_SESSION_ACTOR_V1_[a-f0-9]{64}$/;
        if(cacheKeys.length>100||cacheKeys.some(key=>typeof key!=="string"||!pattern.test(key))){
            return {status:"error",message:"Las referencias de caché no son válidas."};
        }
        cacheKeys.forEach(key=>cache.remove(key));
        return {status:"success",invalidated:cacheKeys.length};
    }
    if(!tokens.length||tokens.length>25||tokens.some(token=>typeof token!=="string"||token.length<16||token.length>200)){
        return {status:"error",message:"Datos de invalidación no válidos."};
    }
    const uniqueTokens=Array.from(new Set(tokens));
    uniqueTokens.forEach(token=>cache.remove(catalogSessionActorCacheKey_(userId,token)));
    return {status:"success",invalidated:uniqueTokens.length};
}
function verifyCatalogSessionForRoles_(payload, allowedRoles, roleLabel, purpose) {
    const userId=String(payload&&payload.userId||"").trim(),sessionToken=String(payload&&payload.sessionToken||"").trim();
    if(!userId||!sessionToken)throw new Error("Se requiere una sesión activa para "+purpose+".");
    const actor=getCatalogSessionActor_(userId,sessionToken);
    if(!allowedRoles.includes(actor.role))throw new Error("Se requiere una cuenta activa con rol "+roleLabel+".");
    return true;
}
function verifyCatalogDeveloperSession_(payload) {
    return verifyCatalogSessionForRoles_(payload,["desarrollador"],"Desarrollador","consultar candidatos");
}
function verifyCatalogModalEditSession_(payload) {
    return verifyCatalogSessionForRoles_(payload,["desarrollador","jefe","supervisor"],"Desarrollador, Jefe o Supervisor","consultar funciones administrativas del modal");
}
function verifyCatalogVehicleEditSession_(payload) {
    return verifyCatalogSessionForRoles_(payload,["desarrollador","jefe","supervisor","tecnico","tecnico_exterior"],"una cuenta activa","consultar la proyección del vehículo");
}



const CATALOG_FEED_MAX_EVENTS_ = 100;
// Un delta de Cortes incluye la proyección del catálogo y la fila física del modal.
// El límite sigue por debajo del máximo por celda de Google Sheets.
const CATALOG_FEED_MAX_EVENT_LENGTH_ = 20000;
const CATALOG_FEED_ALLOWED_OPERATIONS_ = Object.freeze({
    WRITE: new Set(["addOrUpdateCut", "addSupplementaryInfo", "addVinToVehicle", "freezeCortesIds"]),
    ADMIN: new Set(["addLogo", "updateVehicleField", "uploadAdminImage", "recoverReplacedImage",
        "normalizeImages", "applyCortesImageReconciliation", "restoreDatabase", "reorganizeDatabase",
        "migrateIdentifiers", "rollbackIdentifiers", "resolveVehicleContributionCandidate"]),
    FEEDBACK: new Set(["recordLike", "suggestYear", "addProblem", "addSolution", "addPrevention",
        "addVehicleToProblem", "removeVehicleFromProblem", "updatePysItem", "updateTutorialItem", "addTutorial"])
});
const CATALOG_FEED_ALLOWED_COLLECTIONS_ = Object.freeze({
    WRITE: Object.freeze({
        addOrUpdateCut: "cortes", addSupplementaryInfo: "cortes", addVinToVehicle: "cortes"
    }),
    FEEDBACK: Object.freeze({
        recordLike: "cortes", suggestYear: "cortes",
        addProblem: "pys", addSolution: "pys", addPrevention: "pys",
        addVehicleToProblem: "pys", removeVehicleFromProblem: "pys", updatePysItem: "pys",
        updateTutorialItem: "tutoriales", addTutorial: "tutoriales"
    })
});

const CATALOG_FEED_STATE_SHEET_ = "CatalogChangeState";
const CATALOG_FEED_EVENTS_SHEET_ = "CatalogChangeEvents";
const CATALOG_FEED_SCHEMA_VERSION_ = 1;
const CATALOG_FEED_STATE_HEADERS_ = Object.freeze(["schemaVersion", "revision", "minRevision", "updatedAt"]);
const CATALOG_FEED_EVENT_HEADERS_ = Object.freeze([
    "revision", "collection", "recordId", "operation", "snapshotJson",
    "createdAt", "sourceService", "sourceOperation", "sourceRequestId", "resetRequired"
]);

function validateCatalogFeedSheet_(sheet, name, headers) {
    if (!sheet || typeof sheet.getRange !== "function" || typeof sheet.getLastRow !== "function") {
        throw new Error("Falta la hoja requerida del feed CATALOG: " + name + ".");
    }
    const actual = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0]
        .map(value => String(value || "").trim());
    if (actual.length !== headers.length || headers.some((header, index) => actual[index] !== header)) {
        throw new Error("El esquema de la hoja " + name + " no coincide con el contrato del feed CATALOG.");
    }
    return sheet;
}

function initializeCatalogChangeFeedSheets_(dependencies) {
    const deps = dependencies && typeof dependencies === "object" ? dependencies : {};
    const spreadsheet = deps.spreadsheet ||
        (typeof deps.getSpreadsheet === "function" ? deps.getSpreadsheet() : getSpreadsheet());
    if (!spreadsheet || typeof spreadsheet.getSheetByName !== "function" ||
        typeof spreadsheet.insertSheet !== "function") {
        throw new Error("CATALOG no pudo resolver una Spreadsheet apta para inicializar el feed.");
    }
    const lockService = deps.lockService || LockService;
    const lock = lockService && typeof lockService.getScriptLock === "function"
        ? lockService.getScriptLock() : null;
    if (!lock || typeof lock.tryLock !== "function" || !lock.tryLock(0)) {
        throw new Error("La inicialización del feed CATALOG está ocupada; vuelve a intentarlo.");
    }
    const specs = [
        [CATALOG_FEED_STATE_SHEET_, CATALOG_FEED_STATE_HEADERS_],
        [CATALOG_FEED_EVENTS_SHEET_, CATALOG_FEED_EVENT_HEADERS_]
    ];
    const created = [], initialized = [];
    try {
        // Preflight completo: una hoja existente incompatible detiene el proceso
        // antes de crear o modificar cualquiera de las dos.
        specs.forEach(([name, headers]) => {
            const existing = spreadsheet.getSheetByName(name);
            if (existing && Number(existing.getLastRow() || 0) > 0) {
                validateCatalogFeedSheet_(existing, name, headers);
            }
        });
        specs.forEach(([name, headers]) => {
            let sheet = spreadsheet.getSheetByName(name);
            if (!sheet) {
                sheet = spreadsheet.insertSheet(name);
                created.push(name);
            }
            if (Number(sheet.getLastRow() || 0) === 0) {
                sheet.getRange(1, 1, 1, headers.length).setValues([headers.slice()]);
                initialized.push(name);
            }
        });
        if (initialized.length && typeof deps.flush === "function") deps.flush();
        specs.forEach(([name, headers]) => {
            validateCatalogFeedSheet_(spreadsheet.getSheetByName(name), name, headers);
        });
        return { status: "success", created, initialized, validated: specs.map(([name]) => name) };
    } finally {
        lock.releaseLock();
    }
}

/**
 * Inicialización manual, una sola vez por Spreadsheet/entorno.
 * Ejecutar desde el editor del proyecto CATALOG; nunca se invoca al leer el feed.
 * Solo crea hojas ausentes o agrega encabezados a hojas completamente vacías.
 * Las hojas existentes con datos/esquema incompatible se conservan sin cambios.
 */
function initializeCatalogChangeFeedSheets() {
    return initializeCatalogChangeFeedSheets_({
        spreadsheet: getSpreadsheet(),
        lockService: LockService,
        flush: () => SpreadsheetApp.flush()
    });
}

function createCatalogChangeFeed_(dependencies) {
    const deps = dependencies || {};
    const spreadsheet = deps.spreadsheet ||
        (typeof deps.getSpreadsheet === "function" ? deps.getSpreadsheet() : getSpreadsheet());
    if (!spreadsheet || typeof spreadsheet.getSheetByName !== "function") {
        throw new Error("CATALOG no pudo resolver la Spreadsheet del feed.");
    }
    const stateSheet = validateCatalogFeedSheet_(
        spreadsheet.getSheetByName(CATALOG_FEED_STATE_SHEET_), CATALOG_FEED_STATE_SHEET_, CATALOG_FEED_STATE_HEADERS_
    );
    const eventsSheet = validateCatalogFeedSheet_(
        spreadsheet.getSheetByName(CATALOG_FEED_EVENTS_SHEET_), CATALOG_FEED_EVENTS_SHEET_, CATALOG_FEED_EVENT_HEADERS_
    );
    const lockService = deps.lockService || LockService;
    const now = typeof deps.now === "function" ? deps.now : function() { return Date.now(); };
    const maxEvents = Number.isInteger(deps.maxEvents) && deps.maxEvents >= 1 && deps.maxEvents <= 100
        ? deps.maxEvents : CATALOG_FEED_MAX_EVENTS_;

    function withLock_(callback) {
        const lock = lockService && typeof lockService.getScriptLock === "function"
            ? lockService.getScriptLock() : null;
        if (!lock || typeof lock.tryLock !== "function" || !lock.tryLock(0)) {
            throw new Error("El feed del catálogo está ocupado; vuelve a intentarlo.");
        }
        try { return callback(); }
        finally { lock.releaseLock(); }
    }

    function readState_() {
        const lastRow = Number(stateSheet.getLastRow() || 0);
        if (lastRow < 2) return { revision: 0, minRevision: 1 };
        if (lastRow > 2) throw new Error("CatalogChangeState debe contener una única fila de estado.");
        const row = stateSheet.getRange(2, 1, 1, CATALOG_FEED_STATE_HEADERS_.length).getValues()[0] || [];
        const schemaVersion = Number(row[0]);
        const revision = Number(row[1]);
        const minRevision = Number(row[2]);
        if (schemaVersion !== CATALOG_FEED_SCHEMA_VERSION_ ||
            !Number.isSafeInteger(revision) || revision < 0 ||
            !Number.isSafeInteger(minRevision) || minRevision < 1 || minRevision > revision + 1) {
            throw new Error("La fila de estado de CatalogChangeState no es válida.");
        }
        return { revision, minRevision };
    }

    function readEvents_() {
        const lastRow = Number(eventsSheet.getLastRow() || 0);
        const count = Math.max(0, lastRow - 1);
        if (!count) return [];
        const readCount = Math.min(count, maxEvents);
        const firstRow = lastRow - readCount + 1;
        const rows = eventsSheet.getRange(firstRow, 1, readCount, CATALOG_FEED_EVENT_HEADERS_.length).getValues();
        return rows.map(row => ({
            revision: Number(row[0]),
            collection: String(row[1] || ""),
            recordId: String(row[2] || ""),
            operation: String(row[3] || ""),
            snapshotJson: String(row[4] === null || row[4] === undefined ? "" : row[4]),
            createdAt: String(row[5] || ""),
            sourceService: String(row[6] || ""),
            sourceOperation: String(row[7] || ""),
            sourceRequestId: String(row[8] || ""),
            resetRequired: row[9] === true || String(row[9]).toLowerCase() === "true"
        }));
    }

    function currentState_() {
        const state = readState_();
        const events = readEvents_();
        const lastEventRevision = events.length && Number.isSafeInteger(events[events.length - 1].revision)
            ? events[events.length - 1].revision : 0;
        const currentRevision = Math.max(state.revision, lastEventRevision);
        const minRevision = events.length && Number.isSafeInteger(events[0].revision)
            ? events[0].revision : state.minRevision;
        return { currentRevision, minRevision, events };
    }

    function writeState_(revision, minRevision) {
        const lastRow = Number(stateSheet.getLastRow() || 0);
        if (lastRow > 2) throw new Error("CatalogChangeState contiene filas inesperadas.");
        stateSheet.getRange(2, 1, 1, CATALOG_FEED_STATE_HEADERS_.length).setValues([[
            CATALOG_FEED_SCHEMA_VERSION_, revision, minRevision, new Date(now()).toISOString()
        ]]);
        const confirmed = readState_();
        if (confirmed.revision !== revision || confirmed.minRevision !== minRevision) {
            throw new Error("La escritura del estado del feed CATALOG no superó la lectura de confirmación.");
        }
    }

    function validateSource_(source) {
        const request = source && typeof source === "object" && !Array.isArray(source) ? source : {};
        const service = String(request.service || "").trim().toUpperCase();
        const operation = String(request.operation || "").trim();
        const requestId = String(request.requestId || "").trim();
        const allowed = CATALOG_FEED_ALLOWED_OPERATIONS_[service];
        if (!allowed || !allowed.has(operation)) throw new Error("La operación no está autorizada para publicar cambios del catálogo.");
        if (!/^[A-Za-z0-9_-]{8,128}$/.test(requestId)) throw new Error("El identificador de publicación del catálogo no es válido.");
        return { service, operation, requestId };
    }

    function findDuplicate_(events, source) {
        let first = null, last = null;
        for (const event of events) {
            if (event.sourceRequestId === source.requestId &&
                event.sourceService === source.service && event.sourceOperation === source.operation) {
                if (first === null) first = event.revision;
                last = event.revision;
            }
        }
        return first === null ? null : { firstRevision: first, lastRevision: last };
    }

    function appendEvent_(source, resolved) {
        const current = currentState_();
        const duplicate = findDuplicate_(current.events, source);
        if (duplicate) {
            writeState_(current.currentRevision, current.minRevision);
            return {
                status: "success", revision: duplicate.lastRevision,
                firstRevision: duplicate.firstRevision, lastRevision: duplicate.lastRevision,
                resetRequired: false, duplicate: true
            };
        }

        const collection = String(resolved.collection || "").trim().toLowerCase();
        const recordId = String(resolved.recordId || "").trim();
        const operation = String(resolved.operation || "").trim().toLowerCase();
        const snapshot = resolved.snapshot === undefined ? null : resolved.snapshot;
        if (!["reset", "upsert", "delete"].includes(operation)) throw new Error("La operación del evento de catálogo no es válida.");
        if (operation === "reset") {
            if (collection !== "*" || recordId !== "*") throw new Error("El evento reset del catálogo no es válido.");
        } else {
            if (!["cortes", "pys", "tutoriales"].includes(collection) || !recordId || recordId.length > 128) {
                throw new Error("La referencia del registro de catálogo no es válida.");
            }
            if (operation === "upsert" && (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot))) {
                throw new Error("El evento upsert del catálogo requiere un snapshot canónico.");
            }
            if (operation === "delete" && snapshot !== null) throw new Error("El evento delete no debe incluir snapshot.");
        }

        const revision = current.currentRevision + 1;
        if (!Number.isSafeInteger(revision)) throw new Error("La revisión del catálogo alcanzó su límite seguro.");
        const event = {
            revision, collection, recordId, operation, snapshot,
            createdAt: new Date(now()).toISOString(),
            sourceService: source.service,
            sourceOperation: source.operation,
            sourceRequestId: source.requestId,
            resetRequired: operation === "reset"
        };
        const serialized = JSON.stringify(event);
        if (serialized.length > CATALOG_FEED_MAX_EVENT_LENGTH_) throw new Error("El evento del catálogo excede el tamaño máximo permitido.");

        eventsSheet.appendRow([
            revision, collection, recordId, operation, JSON.stringify(snapshot),
            event.createdAt, source.service, source.operation, source.requestId, event.resetRequired
        ]);
        const eventCount = Math.max(0, Number(eventsSheet.getLastRow() || 0) - 1);
        if (eventCount > maxEvents) eventsSheet.deleteRows(2, eventCount - maxEvents);
        const retained = readEvents_();
        const minRevision = retained.length ? retained[0].revision : revision + 1;
        writeState_(revision, minRevision);

        const confirmed = currentState_();
        if (confirmed.currentRevision !== revision ||
            !confirmed.events.length || confirmed.events[confirmed.events.length - 1].revision !== revision) {
            throw new Error("El evento del catálogo no superó la lectura de confirmación.");
        }
        const response = {
            status: "success", revision, firstRevision: revision, lastRevision: revision,
            resetRequired: operation === "reset", duplicate: false
        };
        // La proyección física ya forma parte del snapshot canónico persistido.
        // Se devuelve solo en una publicación nueva de Cortes para que el cliente
        // actualice su formulario sin otra lectura HTTP; no se adjunta en duplicados.
        const physicalProjection = collection === "cortes" && operation === "upsert" &&
            snapshot && snapshot.__physicalSnapshot &&
            typeof snapshot.__physicalSnapshot === "object" &&
            !Array.isArray(snapshot.__physicalSnapshot) &&
            String(snapshot.__physicalSnapshot.id || "").trim() === recordId
            ? snapshot.__physicalSnapshot : null;
        if (physicalProjection) response.vehicleProjection = physicalProjection;
        return response;
    }

    function publishReset(source) {
        const normalized = validateSource_(source);
        return withLock_(function() {
            return appendEvent_(normalized, { collection: "*", recordId: "*", operation: "reset", snapshot: null });
        });
    }

    function publishChange(source, resolver) {
        const normalized = validateSource_(source);
        const change = source && source.change && typeof source.change === "object" && !Array.isArray(source.change)
            ? source.change : null;
        if (!change || Object.prototype.hasOwnProperty.call(change, "snapshot")) {
            throw new Error("El navegador solo puede enviar la referencia del cambio; CATALOG reconstruye el snapshot.");
        }
        if (typeof resolver !== "function") throw new Error("No existe un resolvedor canónico para el cambio.");
        return withLock_(function() {
            const current = currentState_();
            const duplicate = findDuplicate_(current.events, normalized);
            if (duplicate) {
                writeState_(current.currentRevision, current.minRevision);
                return {
                    status: "success", revision: duplicate.lastRevision,
                    firstRevision: duplicate.firstRevision, lastRevision: duplicate.lastRevision,
                    resetRequired: false, duplicate: true
                };
            }
            return appendEvent_(normalized, resolver(change));
        });
    }

    function getChanges(payload) {
        const request = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
        const cursor = request.cursor === undefined || request.cursor === null || request.cursor === "" ? 0 : Number(request.cursor);
        const requestedLimit = request.limit === undefined || request.limit === null || request.limit === "" ? 50 : Number(request.limit);
        if (!Number.isSafeInteger(cursor) || cursor < 0) throw new Error("El cursor del catálogo no es válido.");
        if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 50) {
            throw new Error("El límite de cambios debe estar entre 1 y 50.");
        }
        return withLock_(function() {
            const current = currentState_();
            const events = current.events;
            const currentRevision = current.currentRevision;
            const minRevision = events.length ? events[0].revision : current.minRevision;
            const resetPage = function() {
                return { status: "success", resetRequired: true, changes: [], currentRevision, minRevision, nextCursor: currentRevision, hasMore: false };
            };
            if (cursor > currentRevision || (events.length && cursor < minRevision - 1) ||
                (!events.length && cursor < currentRevision)) return resetPage();

            const byRevision = new Map(events.map(event => [event.revision, event]));
            const changes = [];
            const endRevision = Math.min(currentRevision, cursor + requestedLimit);
            for (let revision = cursor + 1; revision <= endRevision; revision++) {
                const row = byRevision.get(revision);
                if (!row || !Number.isSafeInteger(row.revision) ||
                    !["reset", "upsert", "delete"].includes(row.operation)) return resetPage();
                let snapshot;
                try { snapshot = JSON.parse(row.snapshotJson || "null"); }
                catch (error) { return resetPage(); }
                if (row.operation === "upsert" && (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot))) return resetPage();
                if (row.operation !== "upsert" && snapshot !== null) return resetPage();
                if (!row.createdAt || !row.sourceService || !row.sourceOperation || !row.sourceRequestId) return resetPage();
                changes.push({
                    revision: row.revision, collection: row.collection, recordId: row.recordId,
                    operation: row.operation, snapshot, createdAt: row.createdAt,
                    sourceService: row.sourceService, sourceOperation: row.sourceOperation,
                    sourceRequestId: row.sourceRequestId, resetRequired: row.resetRequired
                });
            }
            const nextCursor = changes.length ? changes[changes.length - 1].revision : cursor;
            return {
                status: "success",
                resetRequired: changes.some(change => change.operation === "reset" || change.resetRequired === true),
                changes, currentRevision, minRevision, nextCursor, hasMore: nextCursor < currentRevision
            };
        });
    }

    return { publishReset, publishChange, getChanges };
}

function normalizeCatalogPysImageReference_(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^[A-Za-z0-9_-]{10,110}$/.test(raw)) return "https://drive.google.com/file/d/" + raw + "/view";
    let match = raw.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,110})(?:\/view)?(?:[?#].*)?$/i);
    if (!match) match = raw.match(/^https:\/\/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([A-Za-z0-9_-]{10,110})(?:&[^#]*)?(?:#.*)?$/i);
    if (!match) match = raw.match(/^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,110})(?:=[^\s]*)?$/i);
    if (match) return "https://drive.google.com/file/d/" + match[1] + "/view";
    if (/drive\.google\.com|googleusercontent\.com/i.test(raw)) return "";
    return /^https:\/\//i.test(raw) ? raw : "";
}

function parseCatalogModelosAsociados_(raw) {
    if (raw === null || raw === undefined || raw === "") return [];
    let values;
    if (Array.isArray(raw)) values = raw;
    else {
        const text = String(raw).trim();
        if (!text) return [];
        if (text.startsWith("[") || text.endsWith("]")) {
            try { values = JSON.parse(text); }
            catch (error) { throw new Error("modelos_asociados contiene una lista JSON inválida."); }
            if (!Array.isArray(values)) throw new Error("modelos_asociados debe contener una lista JSON.");
        } else values = text.split(/[,/\\;]+/);
    }
    const seen = new Set(), output = [];
    values.forEach(value => {
        if (value === null || value === undefined) return;
        const id = String(value).trim();
        if (!id) return;
        if (id.length > 100 || /[,/\\;\[\]"'\u0000-\u001F\u007F]/.test(id)) throw new Error("modelos_asociados contiene un identificador con formato inválido.");
        if (!seen.has(id)) { seen.add(id); output.push(id); }
    });
    return output;
}

function buildCatalogPysSnapshot_(recordId) {
    const sheet = getSpreadsheet().getSheetByName(SHEET_NAMES.PYS);
    if (!sheet) throw new Error("No se encontró la hoja PyS para reconstruir el delta.");
    const expectedHeaders = ["id_problem", "Problema", "Descripción", "Se soluciono", "Solucion", "Prevenir", "Imagen", "Video", "Colaborador", "modelos_asociados"];
    if (sheet.getLastColumn() > expectedHeaders.length) throw new Error("El esquema PyS contiene columnas adicionales.");
    const headers = sheet.getRange(1, 1, 1, expectedHeaders.length).getDisplayValues()[0];
    if (expectedHeaders.some((header, index) => String(headers[index] || "") !== header)) throw new Error("Los encabezados de la hoja PyS no coinciden con el contrato de catálogo.");
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return null;
    const target = String(recordId || "").trim().toLowerCase();
    const rows = sheet.getRange(2, 1, lastRow - 1, expectedHeaders.length).getValues();
    const matches = rows.filter(row => String(row[0] || "").trim().toLowerCase() === target);
    if (!matches.length) return null;
    if (matches.length > 1 && matches.some(row => JSON.stringify(row) !== JSON.stringify(matches[0]))) throw new Error("El ID PyS tiene filas duplicadas con contenido contradictorio.");
    const row = matches[0], id = String(row[0] || "").trim();
    if (!/^isue-\d+$/i.test(id)) throw new Error("El ID PyS no tiene un formato persistente válido.");
    return {
        id_problem: id,
        Problema: row[1] === "" || row[1] === undefined ? null : row[1],
        Descripcion: row[2] === "" || row[2] === undefined ? null : row[2],
        Se_soluciono: row[3] === "" || row[3] === undefined ? null : row[3],
        Solucion: row[4] === "" || row[4] === undefined ? null : row[4],
        Prevenir: row[5] === "" || row[5] === undefined ? null : row[5],
        Imagen: normalizeCatalogPysImageReference_(row[6]),
        Video: row[7] === "" || row[7] === undefined ? null : row[7],
        Colaborador: row[8] || "",
        modelosAsociados: parseCatalogModelosAsociados_(row[9] || "")
    };
}

function buildCatalogCortesSnapshot_(recordId, spreadsheetRef) {
    const spreadsheet = spreadsheetRef || getSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
    if (!sheet || Number(sheet.getLastRow()) < 2 || Number(sheet.getLastColumn()) < 1) return null;

    const columnMap = getCortesColumnMap(sheet);
    // Una sola lectura física mantiene alineados ID, VIN y la fila objetivo
    // frente a inserciones/ediciones concurrentes durante la reconstrucción.
    const data = sheet.getDataRange().getValues();
    data.shift();
    const physicalRows = data.filter(row => row && row[0]);
    const target = String(recordId || "").trim();
    const projectionVehicles = [];
    let targetContextIndex = -1;
    let targetRow = null;

    physicalRows.forEach(row => {
        const rawId = String(row[(Number(columnMap.id) || COLS_CORTES.id) - 1] || "").trim();
        let normalizedId = rawId;
        try { normalizedId = normalizeCatalogVehicleId_(rawId, "Proyección de vehículo"); }
        catch (error) { /* conservar IDs históricos igual que el mapper canónico */ }

        if (targetRow === null && normalizedId === target) {
            targetRow = row;
            targetContextIndex = projectionVehicles.length;
        }
        projectionVehicles.push({
            id: normalizedId,
            vin: columnMap.vin ? row[columnMap.vin - 1] : null
        });
    });

    if (targetRow === null || targetContextIndex < 0) return null;

    // Solo se mapea por completo el vehículo solicitado. El resto del contexto
    // físico conserva ID/VIN para detectar colisiones globales sin proyectar
    // todos los registros ni reconstruir otras colecciones del catálogo.
    const feedbackLikeEventCounts = readFeedbackLikeEventCounts_(spreadsheet);
    const targetProjection = mapCatalogVehicleRowForProjection_(
        targetRow, columnMap, feedbackLikeEventCounts, {}
    );
    const physicalSnapshot = mapCatalogVehicleRowForPhysicalModal_(targetRow, columnMap);
    if (!targetProjection || !physicalSnapshot) return null;

    // El proyector recibe el ledger completo y el inventario global de VIN.
    // No se filtran eventos: las validaciones de opId, resoluciones y conflictos
    // entre vehículos forman parte del contrato canónico.
    projectionVehicles[targetContextIndex] = targetProjection;
    const sourceEvents = readVehicleContributionEvents_(spreadsheet);
    const projectedVehicles = projectVehicleContributionEvents_(projectionVehicles, sourceEvents);
    const snapshot = projectedVehicles[targetContextIndex];
    if (!snapshot || String(snapshot.id || "").trim() !== target) return null;

    return {
        collection: "cortes",
        recordId,
        operation: "upsert",
        snapshot: Object.assign({}, snapshot, { __physicalSnapshot: physicalSnapshot })
    };
}
function buildCatalogTutorialSnapshot_(recordId, spreadsheetRef) {
    const spreadsheet = spreadsheetRef || getSpreadsheet();
    const sheet = spreadsheet.getSheetByName(SHEET_NAMES.TUTORIALES);
    if (!sheet) return null;

    const data = sheet.getDataRange().getValues();
    data.shift();
    const editEventsSheet = spreadsheet.getSheetByName("TutorialEditEvents");
    const renameEventsSheet = spreadsheet.getSheetByName("TutorialRenameEvents");
    let editEventRows = [], renameEventRows = [];

    if (editEventsSheet) {
        const editData = editEventsSheet.getDataRange().getValues();
        const expectedHeaders = ["operationId", "payloadHash", "tutorialId", "expectedHash", "snapshotJson", "createdAt"];
        if (!editData.length || expectedHeaders.some((header, index) => String(editData[0][index] || "").trim() !== header)) {
            throw new Error("El esquema de TutorialEditEvents no coincide; no se pudo proyectar el catálogo.");
        }
        editEventRows = editData.slice(1);
    }
    if (renameEventsSheet) {
        const renameData = renameEventsSheet.getDataRange().getValues();
        const expectedRenameHeaders = ["operationId", "payloadHash", "tutorialId", "expectedTitleKey", "title", "createdAt"];
        if (!renameData.length || expectedRenameHeaders.some((header, index) => String(renameData[0][index] || "").trim() !== header)) {
            throw new Error("El esquema de TutorialRenameEvents no coincide; no se pudo proyectar el catálogo.");
        }
        renameEventRows = renameData.slice(1);
    }

    const target = String(recordId || "").trim();
    const targetRow = data.find(row => row && row.some(value => value !== "" && value !== null && value !== undefined) &&
        String(row[0] || "").trim() === target) || null;

    // Los proyectores validan todos los eventos aunque el registro solicitado
    // no exista. Solo reciben la fila objetivo para evitar mapear otros tutoriales.
    const projectedEditRows = projectTutorialCatalogRows_(targetRow ? [targetRow] : [], editEventRows);
    const tutorialReferenceIds = projectedEditRows.map(row => {
        const physicalId = String(row[0] || "").trim();
        const physicalTitle = String(row[1] || "").trim();
        return physicalId || (physicalTitle ? tutorialLegacyIdentity_(physicalTitle) : null);
    });
    const projectedTitleRows = projectTutorialCatalogTitles_(projectedEditRows, renameEventRows);
    const tutorials = dedupeTutorialCatalogRows_(projectedTitleRows.map((row, index) => {
        const tutorial = mapRowToObject(row, COLS_TUTORIALES, IMAGE_FIELDS_TUTORIALES);
        if (tutorial) tutorial.referenceId = tutorialReferenceIds[index] || tutorial.ID || null;
        return tutorial;
    }).filter(Boolean));
    const snapshot = tutorials.find(record => String(record && record.ID || "").trim() === target);
    if (!snapshot) return null;

    return { collection: "tutoriales", recordId, operation: "upsert", snapshot };
}

function resolveCanonicalCatalogChange_(change) {
    const collection = String(change.collection || "").trim().toLowerCase();
    const recordId = String(change.recordId || "").trim();
    const operation = String(change.operation || "upsert").trim().toLowerCase();
    if (!recordId || recordId.length > 128 || !["upsert", "delete"].includes(operation)) throw new Error("El cambio del catálogo contiene una referencia inválida.");
    if (collection === "pys") {
        const snapshot = buildCatalogPysSnapshot_(recordId);
        if (!snapshot) {
            if (operation === "delete") return { collection, recordId, operation: "delete", snapshot: null };
            return { collection: "*", recordId: "*", operation: "reset", snapshot: null };
        }
        return { collection, recordId: snapshot.id_problem, operation: "upsert", snapshot };
    }
    if (!["cortes", "tutoriales"].includes(collection)) throw new Error("La colección no admite deltas desde FEEDBACK.");
    if (collection === "cortes") {
        const resolved = buildCatalogCortesSnapshot_(recordId);
        if (!resolved) {
            if (operation === "delete") return { collection, recordId, operation: "delete", snapshot: null };
            return { collection: "*", recordId: "*", operation: "reset", snapshot: null };
        }
        return resolved;
    }

    const resolved = buildCatalogTutorialSnapshot_(recordId);
    if (!resolved) {
        if (operation === "delete") return { collection, recordId, operation: "delete", snapshot: null };
        return { collection: "*", recordId: "*", operation: "reset", snapshot: null };
    }
    return resolved;
}

function publishCatalogResetForActor_(payload, actor, feed) {
    const source = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
    const userId = String(source.userId || "").trim();
    const sessionToken = String(source.sessionToken || "");
    const service = String(source.service || "").trim().toUpperCase();
    const operation = String(source.operation || "").trim();
    const requestId = String(source.requestId || "").trim();
    if (!userId || !sessionToken) throw new Error("La publicación del catálogo requiere una sesión activa.");
    const allowed = CATALOG_FEED_ALLOWED_OPERATIONS_[service];
    if (!allowed || !allowed.has(operation)) {
        throw new Error("La operación no está autorizada para publicar cambios del catálogo.");
    }
    const role = normalizeCatalogRole_(actor && actor.role);
    const validRoles = ["desarrollador", "jefe", "supervisor", "tecnico", "tecnico_exterior"];
    if (!validRoles.includes(role)) throw new Error("La sesión no tiene un rol válido para publicar cambios del catálogo.");
    if ((service === "ADMIN" && !["updateVehicleField", "uploadAdminImage"].includes(operation) || (service === "WRITE" && operation === "freezeCortesIds") ||
        (service === "FEEDBACK" && ["updatePysItem", "updateTutorialItem", "addTutorial"].includes(operation))) &&
        role !== "desarrollador") {
        throw new Error("Solo Desarrollador puede publicar esta actualización del catálogo.");
    }
    return (feed || createCatalogChangeFeed_()).publishReset({ service, operation, requestId });
}

function handlePublishCatalogReset_(payload) {
    const source = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
    const userId = String(source.userId || "").trim();
    const sessionToken = String(source.sessionToken || "");
    if (!userId || !sessionToken) throw new Error("La publicación del catálogo requiere una sesión activa.");
    const actor = getCatalogSessionActor_(userId, sessionToken);
    return publishCatalogResetForActor_(source, actor, createCatalogChangeFeed_());
}

function publishCatalogChangeForActor_(payload, actor, feed, resolver) {
    const source = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
    const userId = String(source.userId || "").trim();
    const sessionToken = String(source.sessionToken || "");
    const service = String(source.service || "").trim().toUpperCase();
    const operation = String(source.operation || "").trim();
    const requestId = String(source.requestId || "").trim();
    const change = source.change && typeof source.change === "object" && !Array.isArray(source.change) ? source.change : null;
    if (!userId || !sessionToken) throw new Error("La publicación del catálogo requiere una sesión activa.");
    if (!["FEEDBACK", "WRITE"].includes(service)) throw new Error("El servicio no puede publicar deltas del catálogo desde el navegador.");
    const allowed = CATALOG_FEED_ALLOWED_OPERATIONS_[service];
    if (!allowed || !allowed.has(operation)) throw new Error("La operación no está autorizada para publicar cambios del catálogo.");
    const expectedCollection = CATALOG_FEED_ALLOWED_COLLECTIONS_[service][operation];
    if (!change || String(change.collection || "").trim().toLowerCase() !== expectedCollection ||
        !String(change.recordId || "").trim() || String(change.operation || "").trim().toLowerCase() !== "upsert") {
        throw new Error("La referencia del delta no coincide con el contrato de la operación.");
    }
    if (Object.prototype.hasOwnProperty.call(change, "snapshot")) throw new Error("El navegador no puede proporcionar snapshots al feed del catálogo.");
    const role = normalizeCatalogRole_(actor && actor.role);
    const validRoles = ["desarrollador", "jefe", "supervisor", "tecnico", "tecnico_exterior"];
    if (!validRoles.includes(role)) throw new Error("La sesión no tiene un rol válido para publicar cambios del catálogo.");
    if (["updatePysItem", "updateTutorialItem", "addTutorial"].includes(operation) && role !== "desarrollador") {
        throw new Error("Solo Desarrollador puede publicar esta actualización del catálogo.");
    }
    return (feed || createCatalogChangeFeed_()).publishChange(
        { service, operation, requestId, change }, resolver || resolveCanonicalCatalogChange_
    );
}

function handlePublishCatalogChange_(payload) {
    const source = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
    const userId = String(source.userId || "").trim();
    const sessionToken = String(source.sessionToken || "");
    if (!userId || !sessionToken) throw new Error("La publicación del catálogo requiere una sesión activa.");
    const actor = getCatalogSessionActor_(userId, sessionToken);
    return publishCatalogChangeForActor_(source, actor, createCatalogChangeFeed_(), resolveCanonicalCatalogChange_);
}


function getSpreadsheet() {
  if (spreadsheet === null) {
    spreadsheet = SpreadsheetApp.openById(GPSpediaSpreadsheetId_);
    if (!spreadsheet) throw new Error("No se pudo abrir la Spreadsheet central configurada para CATALOG.");
  }
  return spreadsheet;
}

const SHEET_NAMES = {
    CORTES: "Cortes",
    LOGOS_MARCA: "LogosMarca",
    TUTORIALES: "Tutorial",
    RELAY: "Relay",
    PYS: "pys"
};

// Mapas de columnas actualizados al esquema v2.0
const COLS_CORTES = {
    id: 1, categoria: 2, marca: 3, modelo: 4, versionesAplicables: 5, anoDesde: 6, anoHasta: 7, tipoEncendido: 8,
    imagenVehiculo: 9, videoGuiaDesarmeUrl: 10, contadorBusqueda: 11, tipoCorte1: 12, ubicacionCorte1: 13,
    colorCableCorte1: 14, configRelay1: 15, imgCorte1: 16, utilCorte1: 17, colaboradorCorte1: 18,
    tipoCorte2: 19, ubicacionCorte2: 20, colorCableCorte2: 21, configRelay2: 22, imgCorte2: 23,
    utilCorte2: 24, colaboradorCorte2: 25, tipoCorte3: 26, ubicacionCorte3: 27, colorCableCorte3: 28,
    configRelay3: 29, imgCorte3: 30, utilCorte3: 31, colaboradorCorte3: 32,
    apertura: 33, imgApertura: 34, cableAlimen: 35, imgCableAlimen: 36,
    timestamp: 37, notaImportante: 38,
    cableAlimen2: 39, imgCableAlimen2: 40, cableAlimen3: 41, imgCableAlimen3: 42
};

function getCortesColumnMap(sheet) {
    const columnMap = { ...COLS_CORTES };
    const lastColumn = sheet.getLastColumn();
    if (lastColumn < 1) return columnMap;
    const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
    const vinIndex = headers.findIndex(value => String(value || "").trim().toLowerCase() === "vin");
    if (vinIndex >= 0) columnMap.vin = vinIndex + 1;
    ['activaTestigo1', 'activaTestigo2', 'activaTestigo3'].forEach(headerName => {
        const headerIndex = headers.findIndex(value => String(value || '').trim() === headerName);
        if (headerIndex !== -1) columnMap[headerName] = headerIndex + 1;
    });
    return columnMap;
}

const COLS_LOGOS_MARCA = {
    id: 1,
    nombreMarca: 2,
    urlLogo: 3
};

const COLS_TUTORIALES = {
    ID: 1,
    Tema: 2,
    Imagen: 3,
    comoIdentificarlo: 4,
    dondeEncontrarlo: 5,
    Detalles: 6,
    Video: 7,
    Colaborador: 8
};

const COLS_RELAY = {
    ID: 1,
    configuracion: 2,
    funcion: 3,
    vehiculoDondeSeUtiliza: 4,
    pin30Entrada: 5,
    pin85BobinaPositivo: 6,
    pin86bobinaNegativo: 7,
    pin87aComunCerrado: 8,
    pin87ComunmenteAbierto: 9,
    imagen: 10,
    observacion: 11
};



function gpsepediaTransportJsonpGet_(e, output) {
    const parameters = e && e.parameter && typeof e.parameter === "object" ? e.parameter : {};
    const callback = String(parameters.callback || "");
    if (String(parameters.debug || "") !== "true" ||
        !/^window\.__gpsepediaHealthCallbacks\.cb_[A-Za-z0-9_]{12,128}$/.test(callback) ||
        !output || typeof output.getContent !== "function") return output;
    let data;
    try { data = JSON.parse(output.getContent()); } catch (error) { return output; }
    const javascript = callback + "(" + JSON.stringify(data).replace(/</g, "\\u003c") + ");";
    return ContentService.createTextOutput(javascript).setMimeType(ContentService.MimeType.JAVASCRIPT);
}
function gpsepediaTransportReadPostEvent_(e) {
    const parameters = e && e.parameter && typeof e.parameter === "object" ? e.parameter : {};
    const requestId = String(parameters.__gpsepedia_request_id || "");
    if (String(parameters.__gpsepedia_transport || "") !== "iframe" || !/^[A-Za-z0-9_]{12,128}$/.test(requestId)) return { event: e, requestId: "" };
    const body = typeof parameters.__gpsepedia_body === "string" ? parameters.__gpsepedia_body : "{}";
    const cleanParameters = Object.assign({}, parameters);
    const cleanParameterLists = Object.assign({}, e && e.parameters && typeof e.parameters === "object" ? e.parameters : {});
    ["__gpsepedia_transport", "__gpsepedia_request_id", "__gpsepedia_body"].forEach(function(key) {
        delete cleanParameters[key]; delete cleanParameterLists[key];
    });
    const requestEvent = Object.assign({}, e, {
        parameter: cleanParameters, parameters: cleanParameterLists,
        postData: { contents: body, type: "application/json", length: body.length }
    });
    return { event: requestEvent, requestId: requestId };
}
function gpsepediaTransportCreatePostResponse_(requestId, output) {
    let body = "";
    try { body = output && typeof output.getContent === "function" ? String(output.getContent()) : JSON.stringify({status:"error",code:"INVALID_SERVICE_RESPONSE"}); }
    catch (error) { body = JSON.stringify({status:"error",code:"INVALID_SERVICE_RESPONSE"}); }
    const message = JSON.stringify({channel:"gpsepedia-api-response",requestId:String(requestId||""),body:body})
        .replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    const html = "<!doctype html><html><head><meta charset=\"utf-8\"></head><body>" +
        "<script>(function(){var response=" + message + ";window.top.postMessage(response,\"*\");})();</script></body></html>";
    return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doGet(e) { return gpsepediaTransportJsonpGet_(e, doGetRequest_(e)); }
function gpsepediaLogBackendRequestTelemetry_(service, event, transportRequestId, startedAt, output, thrownError) {
    try {
        const requestText = String(event && event.postData && event.postData.contents || "");
        let request = {};
        try { request = JSON.parse(requestText) || {}; } catch (parseError) {}
        const action = String(request && request.action || "unknown");
        if (action === "ping" || action === "__invalidateSessionActorCache") return;

        const payload = request && request.payload && typeof request.payload === "object" ? request.payload : {};
        const rawOperationId = payload.opId || payload.operationId || payload.requestId ||
            payload.eventId || payload.backupId || payload.migrationId ||
            payload.reconciliationId || payload.planId || "";
        const safeId = value => String(value || "").trim()
            .replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 128);

        let responseText = "";
        try { responseText = output && typeof output.getContent === "function" ? String(output.getContent()) : ""; }
        catch (readError) {}
        let responseObject = {};
        try { responseObject = JSON.parse(responseText) || {}; } catch (parseError) {}
        const result = responseObject && responseObject.payload && typeof responseObject.payload === "object"
            ? responseObject.payload : responseObject;
        const outcome = thrownError || String(result && result.status || "").toLowerCase() === "error"
            ? "error" : String(result && result.status || "unknown").toLowerCase();
        const code = safeId(thrownError && thrownError.code || result && result.code || "");
        const record = {
            event: "GPSpediaBackendRequest",
            service: safeId(service),
            action: safeId(action),
            transportRequestId: safeId(transportRequestId),
            logicalOperationId: safeId(rawOperationId),
            adminAuditEventId: safeId(result && result.auditEventId || ""),
            durationMs: Math.max(0, Date.now() - Number(startedAt || Date.now())),
            outcome,
            code,
            requestChars: requestText.length,
            responseChars: responseText.length
        };
        Logger.log("GPSpediaBackendTelemetry " + JSON.stringify(record));
    } catch (telemetryError) {
        try { Logger.log("GPSpediaBackendTelemetryError: " + String(telemetryError && telemetryError.message || telemetryError).slice(0, 160)); } catch (ignore) {}
    }
}

function doPost(e) {
    const transport = gpsepediaTransportReadPostEvent_(e);
    const requestEvent = transport.event;
    const startedAt = Date.now();
    let response;
    let thrownError = null;
    try {
        response = doPostRequest_(requestEvent);
    } catch (error) {
        thrownError = error;
        if (!transport.requestId) {
            gpsepediaLogBackendRequestTelemetry_("CATALOG", requestEvent, "", startedAt, null, error);
            throw error;
        }
        response = ContentService.createTextOutput(JSON.stringify({
            status: "error", code: "SERVICE_ERROR", message: "No se pudo ejecutar la solicitud."
        })).setMimeType(ContentService.MimeType.TEXT);
    }
    gpsepediaLogBackendRequestTelemetry_("CATALOG", requestEvent, transport.requestId, startedAt, response, thrownError);
    return transport.requestId
        ? gpsepediaTransportCreatePostResponse_(transport.requestId, response)
        : response;
}

function doGetRequest_(e) {
    const parameters = e && e.parameter && typeof e.parameter === "object" ? e.parameter : {};
    if (String(parameters.catalogFeed || "") === "1") {
        let response;
        try { response = createCatalogChangeFeed_().getChanges(parameters); }
        catch (error) { response = { status: "error", message: error && error.message ? error.message : "No se pudo consultar el feed del catálogo." }; }
        return ContentService.createTextOutput(JSON.stringify(response))
            .setMimeType(ContentService.MimeType.JSON);
    }
    if (e && e.parameter && e.parameter.debug === 'true') {
        const serviceState = {
            service: 'GPSpedia-Catalog',
            version: '2.4.1',
            status: 'available'
        };
        return ContentService.createTextOutput(JSON.stringify(serviceState))
            .setMimeType(ContentService.MimeType.JSON);
    }
    const defaultResponse = {
        status: 'success',
        message: 'GPSpedia Catalog-SERVICE v2.0 is active.'
    };
    return ContentService.createTextOutput(JSON.stringify(defaultResponse))
        .setMimeType(ContentService.MimeType.TEXT);
}

function doPostRequest_(e) {
  try {
    const internalRequest=JSON.parse(e&&e.postData&&e.postData.contents||"{}");
    if(internalRequest&&internalRequest.action==="__invalidateSessionActorCache"){
      const invalidation=invalidateCatalogSessionActorCache_(internalRequest.payload);
      return ContentService.createTextOutput(JSON.stringify(invalidation)).setMimeType(ContentService.MimeType.JSON);
    }
  } catch(error) {}
  invalidImageIdsFound = []; // Resetear para cada nueva solicitud.
  const isDiagnosticMode = e.parameter.diagnostics === 'true';
  const startTime = new Date();

  try {
    const request = JSON.parse(e.postData.contents);
    const action = String(request.action || "");
    const payload = request.payload || {};

    let result;
    switch (action) {
      case 'publishCatalogReset':
        result = handlePublishCatalogReset_(payload);
        break;
      case 'publishCatalogChange':
        result = handlePublishCatalogChange_(payload);
        break;
      case 'getCatalogChanges':
        result = createCatalogChangeFeed_().getChanges(payload);
        break;
      case 'getCatalogData':
        result = handleGetCatalogData(payload);
        break;
      case 'getDropdownData':
        result = handleGetDropdownData();
        break;
      // Compatibilidad para llamadas directas históricas; routeAction usa WRITE.
      case 'getSuggestion':
        result = handleGetSuggestion(payload);
        break;
      case 'getNavigationData':
        result = handleGetNavigationData();
        break;
      case 'getVehicleProjection':
        result = handleGetVehicleProjection_(payload);
        break;
      case 'getContributionCandidates':
        result = handleGetContributionCandidates_(payload);
        break;
      case 'getVehicleContributionCandidates':
        result = handleGetContributionCandidates_(payload);
        break;
      case 'getMyContributionHistory':
        result = handleGetMyContributionHistory_(payload);
        break;
      default:
        throw new Error(`Acción desconocida: ${action}`);
    }

    // Si el modo diagnóstico está activado, envolver la respuesta.
    if (isDiagnosticMode) {
      const executionTime = new Date() - startTime;
      const diagnosticResult = {
        diagnostics: {
          executionTimeMs: executionTime,
          invalidImageIdsCount: invalidImageIdsFound.length,
          invalidImageIds: invalidImageIdsFound,
        },
        payload: result
      };
      return ContentService.createTextOutput(JSON.stringify(diagnosticResult))
        .setMimeType(ContentService.MimeType.TEXT);
    }

    // Respuesta estándar
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.TEXT);

  } catch (error) {
    const errorResponse = {
      status: 'error',
      message: 'Se ha producido un error en el servidor.',
      details: {
        errorMessage: error.message,
        stack: error.stack
      }
    };
    return ContentService.createTextOutput(JSON.stringify(errorResponse))
      .setMimeType(ContentService.MimeType.TEXT);
  }
}

// ============================================================================
// MANEJADORES DE ACCIONES (HANDLERS)
// ============================================================================

/**
 * @const {Set<string>}
 * @description CONTRATO DE IMÁGENES (Cortes): Define los campos dentro de la hoja 'Cortes'
 * que deben ser tratados como IDs de imagen. El servicio garantiza que los valores
 * en estos campos serán siempre un fileId de Google Drive válido (string) o null.
 * El frontend NUNCA recibirá una URL completa.
 */
const IMAGE_FIELDS_CORTES = new Set(['imagenVehiculo', 'imgCorte1', 'imgCorte2', 'imgCorte3', 'imgApertura', 'imgCableAlimen', 'imgCableAlimen2', 'imgCableAlimen3']);

/**
 * @const {Set<string>}
 * @description CONTRATO DE IMÁGENES (Logos): Define los campos de imagen para la hoja 'LogosMarca'.
 */
const IMAGE_FIELDS_LOGOS = new Set(['urlLogo']);

/**
 * @const {Set<string>}
 * @description CONTRATO DE IMÁGENES (Tutoriales): Define los campos de imagen para la hoja 'Tutorial'.
 */
const IMAGE_FIELDS_TUTORIALES = new Set(['Imagen']);

/**
 * @const {Set<string>}
 * @description CONTRATO DE IMÁGENES (Relay): Define los campos de imagen para la hoja 'Relay'.
 */
const IMAGE_FIELDS_RELAY = new Set(['imagen']);

/**
 * Convierte una fila de hoja de cálculo (array) en un objeto utilizando un mapa de columnas.
 * @param {Array} row - La fila de datos.
 * @param {object} colMap - El objeto que mapea nombres de clave a índices de columna (basado en 1).
 * @param {Set<string>} imageFields - Un Set con los nombres de las claves que deben ser normalizadas como IDs de imagen.
 * @returns {object|null} - El objeto mapeado o null si la fila está vacía.
 */
function mapRowToObject(row, colMap, imageFields = new Set()) {
  if (!row || row.length === 0) {
    return null;
  }
  const obj = {};
  for (const key in colMap) {
    const colIndex = colMap[key] - 1;
    let value = row[colIndex] !== undefined && row[colIndex] !== '' ? row[colIndex] : null;

    // Si el campo es un campo de imagen, normalizar y validar su valor.
    if (imageFields.has(key)) {
      value = normalizeAndValidateImageId(value);
    }

    obj[key] = value;
  }
  return obj;
}


const VEHICLE_CONTRIBUTIONS_SHEET_NAME_ = "AportesVehiculo";
const VEHICLE_CONTRIBUTIONS_HEADERS_ = Object.freeze([
    "eventId", "opId", "vehicleId", "operationHash", "kind", "payloadJson",
    "actorId", "actorName", "createdAt", "status", "supersedesEventId"
]);

function readVehicleContributionEvents_(spreadsheetRef) {
    const ss = spreadsheetRef || getSpreadsheet();
    const sheet = ss.getSheetByName(VEHICLE_CONTRIBUTIONS_SHEET_NAME_);
    if (!sheet) return [];
    if (sheet.getLastRow() < 1 || sheet.getLastColumn() < VEHICLE_CONTRIBUTIONS_HEADERS_.length) {
        throw new Error("La hoja «AportesVehiculo» existe, pero su esquema está incompleto. No se proyectaron aportes.");
    }
    const headers = sheet.getRange(1, 1, 1, VEHICLE_CONTRIBUTIONS_HEADERS_.length)
        .getDisplayValues()[0].map(value => String(value || "").trim());
    if (VEHICLE_CONTRIBUTIONS_HEADERS_.some((header, index) => headers[index] !== header)) {
        throw new Error("La hoja «AportesVehiculo» no coincide con el esquema versionado. No se proyectaron aportes.");
    }
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];
    return sheet.getRange(2, 1, lastRow - 1, VEHICLE_CONTRIBUTIONS_HEADERS_.length).getValues()
        .map((row, offset) => {
            const context = "AportesVehiculo fila " + (offset + 2);
            const eventId = String(row[0] || "").trim();
            const opId = String(row[1] || "").trim();
            const vehicleId = String(row[2] || "").trim();
            const operationHash = String(row[3] || "").trim().toLowerCase();
            const kind = String(row[4] || "").trim().toLowerCase();
            const payloadJson = String(row[5] || "");
            const actorId = String(row[6] || "").trim();
            const actorName = String(row[7] || "").trim();
            const createdAt = String(row[8] || "").trim();
            const status = String(row[9] || "").trim().toLowerCase();
            const supersedesEventId = String(row[10] || "").trim();
            const validContributionKind = ["cut", "opening", "feed", "vehicle"].includes(kind) ||
                (kind === "vehicle_update" && Boolean(actorId) &&
                    (opId.startsWith("OP-ADMIN-") || opId.startsWith("OP-WRITE-VIN-") ||
                        (opId.startsWith("OP-YEAR-") && actorId === "SYSTEM:FEEDBACK_YEAR")));
            if (!eventId || !/^OP-[A-Za-z0-9_-]{1,100}$/.test(opId) || !vehicleId ||
                !/^[a-f0-9]{64}$/.test(operationHash) || !validContributionKind ||
                !createdAt || Number.isNaN(Date.parse(createdAt)) ||
                !["accepted", "review", "retracted"].includes(status)) {
                throw new Error(context + ": identidad, hash, tipo, fecha o estado inválido. No se proyectó el ledger.");
            }
            let payload;
            try { payload = JSON.parse(payloadJson); } catch (error) {
                throw new Error(context + ": payloadJson no es JSON válido. No se proyectó el ledger.");
            }
            if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
                throw new Error(context + ": payloadJson debe contener un objeto. No se proyectó el ledger.");
            }
            return {
                eventId, opId, vehicleId, operationHash, kind, payload,
                actorId, actorName, createdAt, status, supersedesEventId, rowIndex: offset + 2
            };
        });
}

function projectVehicleContributionEvents_(vehicles, sourceEvents) {
    if (!Array.isArray(vehicles)) throw new Error("La proyección requiere una lista de vehículos.");
    const events=Array.isArray(sourceEvents)?sourceEvents.slice().sort((a,b)=>Number(a.rowIndex)-Number(b.rowIndex)):[];
    const byEventId=new Map();events.forEach(e=>{const id=String(e&&e.eventId||"");if(id&&!byEventId.has(id))byEventId.set(id,e);});
    const resolutionsByTarget=new Map();
    events.forEach(e=>{
        const targetId=String(e&&e.supersedesEventId||"").trim();
        if(!targetId||!["accepted","retracted"].includes(String(e.status||"").toLowerCase())||!String(e.actorId||"").trim()||!String(e.opId||"").startsWith("OP-ADMIN-"))return;
        const target=byEventId.get(targetId);
        if(!target||target.eventId===e.eventId||target.vehicleId!==e.vehicleId||target.kind!==e.kind||e.kind==="vehicle_update")return;
        if(!resolutionsByTarget.has(targetId))resolutionsByTarget.set(targetId,[]);resolutionsByTarget.get(targetId).push(e);
    });
    const supersededEventIds=new Set(),conflictingResolutionTargets=new Set();
    resolutionsByTarget.forEach((items,id)=>{if(items.length===1)supersededEventIds.add(id);else conflictingResolutionTargets.add(id);});
    const effectiveEvents=events.filter(e=>{const targetId=String(e&&e.supersedesEventId||"");return !supersededEventIds.has(String(e&&e.eventId||""))&&!conflictingResolutionTargets.has(targetId)&&!(e&&targetId&&String(e.status||"").toLowerCase()==="retracted");});
    const resolvedFieldCandidateIds=new Set();
    events.forEach(e=>{
        if(e.kind!=="vehicle_update"||String(e.status||"").toLowerCase()!=="retracted"||
            !String(e.actorId||"").trim()||!String(e.opId||"").startsWith("OP-ADMIN-"))return;
        const candidateId=String(e.payload&&e.payload.resolvesCandidateEventId||"").trim();
        const candidate=byEventId.get(candidateId);
        if(candidate&&candidate.kind==="vehicle_update"&&candidate.vehicleId===e.vehicleId)resolvedFieldCandidateIds.add(candidateId);
    });
    const byVehicle = new Map();
    const byOpId = new Map();
    const conflictedOpIds = new Set();
    const vinOwners = new Map();
    const readVinPrefixes = raw => {
        if (raw === null || raw === undefined || raw === "") return [];
        let values;
        if (Array.isArray(raw)) values = raw;
        else {
            const text = String(raw).trim();
            if (!text) return [];
            if (text.startsWith("[") || text.endsWith("]")) {
                let parsed;
                try { parsed = JSON.parse(text); } catch (error) {
                    throw new Error("La colección VIN del catálogo contiene JSON inválido; se canceló la proyección.");
                }
                if (!Array.isArray(parsed)) throw new Error("La colección VIN del catálogo debe ser un array.");
                values = parsed;
            } else values = text.split(/[,/\\\\;]+/);
        }
        return values.map(value => String(value || "").trim().toUpperCase()).filter(Boolean);
    };
    const registerVinOwner = (prefix, vehicleId) => {
        const key = String(prefix || "").trim().toUpperCase();
        const owner = String(vehicleId || "").trim();
        if (!key || !owner) return;
        if (!vinOwners.has(key)) vinOwners.set(key, new Set());
        vinOwners.get(key).add(owner);
    };
    vehicles.forEach(vehicle => {
        if (!vehicle || vehicle.id === null || vehicle.id === undefined) return;
        readVinPrefixes(vehicle.vin).forEach(prefix => registerVinOwner(prefix, vehicle.id));
    });
    const eventVinPrefixes = event => {
        if(event&&event.kind==="vehicle_update"&&event.payload&&event.payload.fieldName==="vin")
            return readVinPrefixes(event.payload.value);
        if(event&&event.kind==="vehicle_update"&&event.payload&&event.payload.fieldName==="vin_registration"&&event.payload.value&&typeof event.payload.value==="object")
            return readVinPrefixes(event.payload.value.vin);
        const prefix=String(event&&event.payload&&event.payload.vinPrefix||"").trim().toUpperCase();
        return prefix?[prefix]:[];
    };
    effectiveEvents.forEach(event => {
        if(event&&event.kind==="vehicle_update"&&String(event.status||"").toLowerCase()!=="accepted")return;
        eventVinPrefixes(event).forEach(prefix=>registerVinOwner(prefix,event.vehicleId));
    });
    const conflictedVinEventIds = new Set();
    effectiveEvents.forEach(event => {
        if(event&&event.kind==="vehicle_update"&&String(event.status||"").toLowerCase()!=="accepted")return;
        if(eventVinPrefixes(event).some(prefix=>(vinOwners.get(prefix)||new Set()).size>1))
            conflictedVinEventIds.add(String(event.eventId||""));
    });

    effectiveEvents.forEach(event => {
        if (!event || !String(event.vehicleId || "").trim() ||
            !/^OP-[A-Za-z0-9_-]{1,100}$/.test(String(event.opId || "")) ||
            !/^[a-f0-9]{64}$/i.test(String(event.operationHash || "")) ||
            !["cut", "opening", "feed", "vehicle", "vehicle_update"].includes(String(event.kind || "")) ||
            (event.kind==="vehicle_update"&&(!String(event.actorId||"").trim()||
                !(String(event.opId||"").startsWith("OP-ADMIN-") || String(event.opId||"").startsWith("OP-WRITE-VIN-") ||
                    (String(event.opId||"").startsWith("OP-YEAR-")&&String(event.actorId||"")==="SYSTEM:FEEDBACK_YEAR")))) ||
            !event.payload || typeof event.payload !== "object" || Array.isArray(event.payload)) {
            throw new Error("El ledger contiene un evento de aporte inválido; se canceló la proyección completa.");
        }
        const previous = byOpId.get(event.opId);
        if (previous) {
            if (previous.operationHash !== event.operationHash ||
                previous.vehicleId !== event.vehicleId || previous.kind !== event.kind ||
                JSON.stringify(previous.payload) !== JSON.stringify(event.payload)) {
                conflictedOpIds.add(event.opId);
            }
            return;
        }
        byOpId.set(event.opId, event);
    });

    byOpId.forEach(event => {
        if (conflictedOpIds.has(event.opId)) return;
        if (!byVehicle.has(event.vehicleId)) byVehicle.set(event.vehicleId, []);
        byVehicle.get(event.vehicleId).push(event);
    });

    return vehicles.map(sourceVehicle => {
        if (!sourceVehicle || sourceVehicle.id === null || sourceVehicle.id === undefined) return sourceVehicle;
        const vehicle = Object.assign({}, sourceVehicle);
        const vehicleId = String(vehicle.id).trim();
        const candidates = [];
        const sources = {};
        const materializedCutSlots = new Set();
        const materializedFeedSlots = new Set();
        const vehicleEvents=byVehicle.get(vehicleId)||[];
        events.filter(e=>conflictingResolutionTargets.has(String(e.eventId||""))&&String(e.vehicleId)===vehicleId).forEach(e=>candidates.push({eventId:e.eventId,opId:e.opId,kind:e.kind,reason:"resolution_conflict",payload:e.payload}));
        events.filter(event => conflictedOpIds.has(event.opId) && String(event.vehicleId) === vehicleId)
            .forEach(event => candidates.push({ eventId: event.eventId, opId: event.opId, kind: event.kind, reason: "opId_conflict", payload: event.payload }));

        vehicleEvents.forEach(event => {
            if (event.status !== "accepted") {
                if (event.status === "review") candidates.push({ eventId: event.eventId, opId: event.opId, kind: event.kind, reason: "requires_review", payload: event.payload });
                return;
            }
            const payload = event.payload;
            if (event.kind === "cut") {
                if (conflictedVinEventIds.has(String(event.eventId || ""))) {
                    candidates.push({ eventId: event.eventId, opId: event.opId, kind: event.kind, reason: "vin_conflict", payload });
                    return;
                }
                const slotOccupied = index => ["tipoCorte","ubicacionCorte","colorCableCorte","configRelay","imgCorte","colaboradorCorte"]
                    .some(prefix => String(vehicle[prefix + index] || "").trim() !== "") || vehicle["activaTestigo" + index] === true;
                const slotMatches = index => {
                    const suffix=String(index), actor=String(vehicle["colaboradorCorte"+suffix]||"").trim();
                    return String(vehicle["tipoCorte"+suffix]||"").trim()===String(payload.tipo||"").trim() &&
                        String(vehicle["ubicacionCorte"+suffix]||"").trim()===String(payload.ubicacion||"").trim() &&
                        String(vehicle["colorCableCorte"+suffix]||"").trim()===String(payload.color||"").trim() &&
                        String(vehicle["configRelay"+suffix]||"").trim()===String(payload.configRelay||"").trim() &&
                        String(vehicle["imgCorte"+suffix]||"").trim()===String(payload.image||"").trim() &&
                        Boolean(vehicle["activaTestigo"+suffix]===true) === (payload.activaTestigo===true) &&
                        (!actor || !String(event.actorName||"").trim() || actor===String(event.actorName).trim());
                };
                const matchedSlot=[1,2,3].find(index=>!materializedCutSlots.has(index)&&slotMatches(index));
                const slot=matchedSlot||[1,2,3].find(index=>!materializedCutSlots.has(index)&&!slotOccupied(index));
                if (!slot) {
                    candidates.push({ eventId: event.eventId, opId: event.opId, kind: event.kind, reason: "cut_capacity_full", payload });
                    return;
                }
                materializedCutSlots.add(slot);
                const suffix=String(slot);
                vehicle["tipoCorte"+suffix]=payload.tipo||"";
                vehicle["ubicacionCorte"+suffix]=payload.ubicacion||"";
                vehicle["colorCableCorte"+suffix]=payload.color||"";
                vehicle["configRelay"+suffix]=payload.configRelay||"";
                vehicle["imgCorte"+suffix]=payload.image?normalizeAndValidateImageId(String(payload.image)):null;
                vehicle["utilCorte"+suffix]=vehicle["utilCorte"+suffix]===undefined?0:vehicle["utilCorte"+suffix];
                vehicle["activaTestigo"+suffix]=payload.activaTestigo===true;
                vehicle["colaboradorCorte"+suffix]=String(vehicle["colaboradorCorte"+suffix]||event.actorName||"");
                const cutSource={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                sources["corte"+suffix]=cutSource;
                ["tipoCorte","ubicacionCorte","colorCableCorte","configRelay","imgCorte","activaTestigo","colaboradorCorte"].forEach(prefix=>{sources[prefix+suffix]=cutSource;});
                const metadata=payload.vehicleData&&typeof payload.vehicleData==="object"?payload.vehicleData:{};
                ["categoria","marca","modelo","versionesAplicables","anoDesde","anoHasta","tipoEncendido","imagenVehiculo"].forEach(field=>{
                    if(metadata[field]===undefined||metadata[field]===null||String(metadata[field]).trim()===""||String(vehicle[field]||"").trim())return;
                    vehicle[field]=field==="imagenVehiculo"?normalizeAndValidateImageId(String(metadata[field])):metadata[field];
                    sources[field]={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                });
                const vinPrefix=String(payload.vinPrefix||"").trim().toUpperCase();
                if(vinPrefix){
                    const existingVins=readVinPrefixes(vehicle.vin);
                    if(existingVins.includes(vinPrefix)){sources.vin={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};}
                    else{
                        const versionParts=String(vehicle.versionesAplicables||"").split(/[,/\\;]+/).map(value=>value.trim()).filter(Boolean);
                        const maxAllowed=Math.max(1,Math.min(3,versionParts.length||1));
                        if(existingVins.length>=maxAllowed){candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"vin_capacity_full",payload});return;}
                        existingVins.push(vinPrefix);vehicle.vin=JSON.stringify(existingVins);
                        sources.vin={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                    }
                }
            } else if (event.kind === "opening") {
                // El botón + envía una actualización explícita: prevalece el último
                // evento aceptado, sin convertir la apertura en candidata de aprobación.
                vehicle.apertura=payload.text||"";
                vehicle.imgApertura=payload.image?normalizeAndValidateImageId(String(payload.image)):null;
                const openingSource={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                sources.apertura=openingSource;sources.imgApertura=openingSource;
            } else if (event.kind === "feed") {
                const slotMatches=index=>{
                    const suffix=index===1?"":String(index);
                    return String(vehicle["cableAlimen"+suffix]||"").trim()===String(payload.text||"").trim() &&
                        String(vehicle["imgCableAlimen"+suffix]||"").trim()===String(payload.image||"").trim();
                };
                const slotOccupied=index=>{
                    const suffix=index===1?"":String(index);
                    return Boolean(String(vehicle["cableAlimen"+suffix]||"").trim()||String(vehicle["imgCableAlimen"+suffix]||"").trim());
                };
                const matchedSlot=[1,2,3].find(index=>!materializedFeedSlots.has(index)&&slotMatches(index));
                const slot=matchedSlot||[1,2,3].find(index=>!materializedFeedSlots.has(index)&&!slotOccupied(index));
                if(!slot){
                    candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"feed_capacity_full",payload});
                    return;
                }
                materializedFeedSlots.add(slot);
                const suffix=slot===1?"":String(slot);
                vehicle["cableAlimen"+suffix]=vehicle["cableAlimen"+suffix]||payload.text||"";
                vehicle["imgCableAlimen"+suffix]=vehicle["imgCableAlimen"+suffix]||(payload.image?normalizeAndValidateImageId(String(payload.image)):null);
                const feedSource={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                sources["feed"+slot]=feedSource;sources["cableAlimen"+suffix]=feedSource;sources["imgCableAlimen"+suffix]=feedSource;


            } else if (event.kind === "vehicle") {
                const allowed = ["categoria", "marca", "modelo", "versionesAplicables", "anoDesde", "anoHasta", "tipoEncendido", "imagenVehiculo"];
                allowed.forEach(field => {
                    if (payload[field] === undefined || payload[field] === null || String(payload[field]).trim() === "") return;
                    if (String(vehicle[field] || "").trim()) return;
                    vehicle[field] = field === "imagenVehiculo"
                        ? normalizeAndValidateImageId(String(payload[field])) : payload[field];
                    sources[field] = { eventId: event.eventId, opId: event.opId, operationHash: event.operationHash };
                });
            } else if (event.kind === "vehicle_update") {
                const field=String(payload.fieldName||"");
                const allowed=new Set(["categoria","modelo","versionesAplicables","tipoEncendido","anoDesde","anoHasta","notaImportante","apertura",
                    "cableAlimen","cableAlimen2","cableAlimen3","imagenVehiculo","imgCorte1","imgCorte2","imgCorte3","imgApertura",
                    "imgCableAlimen","imgCableAlimen2","imgCableAlimen3","tipoCorte1","tipoCorte2","tipoCorte3",
                    "ubicacionCorte1","ubicacionCorte2","ubicacionCorte3","colorCableCorte1","colorCableCorte2","colorCableCorte3",
                    "configRelay1","configRelay2","configRelay3","vin","vin_registration"]);
                if(!allowed.has(field)||!Object.prototype.hasOwnProperty.call(payload,"expectedCurrentValue")||
                    !Object.prototype.hasOwnProperty.call(payload,"value"))
                    throw new Error("El ledger contiene una actualización de campo inválida; se canceló la proyección completa.");
                const imageField=["imagenVehiculo","imgCorte1","imgCorte2","imgCorte3","imgApertura","imgCableAlimen","imgCableAlimen2","imgCableAlimen3"].includes(field);
                const vinField=field==="vin";
                const compositeVinField=field==="vin_registration";
                if(compositeVinField){
                    const expected=payload.expectedCurrentValue,next=payload.value;
                    if(!expected||typeof expected!=="object"||Array.isArray(expected)||!next||typeof next!=="object"||Array.isArray(next)||
                        typeof expected.versionesAplicables!=="string"||typeof next.versionesAplicables!=="string"||
                        !Object.prototype.hasOwnProperty.call(expected,"vin")||!Object.prototype.hasOwnProperty.call(next,"vin"))
                        throw new Error("El ledger contiene un registro VIN compuesto inválido; se canceló la proyección completa.");
                    const currentVersions=String(vehicle.versionesAplicables||"").trim();
                    const currentVin=JSON.stringify(readVinPrefixes(vehicle.vin));
                    const nextPrefixes=readVinPrefixes(next.vin);
                    const nextVinJson=JSON.stringify(nextPrefixes);
                    if(conflictedVinEventIds.has(String(event.eventId||""))){
                        candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"vin_conflict",payload});return;
                    }
                    if(currentVersions===String(next.versionesAplicables||"").trim()&&currentVin===nextVinJson){
                        const source={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                        sources.versionesAplicables=source;sources.vin=source;return;
                    }
                    // Las ediciones explícitas desde el modal se aplican sin aprobación.
                    // La detección de VIN duplicado y los límites de capacidad permanecen activos.
                    const prefixes=nextPrefixes;
                    const parts=String(next.versionesAplicables||"").split(/[,/\\;]+/).map(value=>value.trim()).filter(Boolean);
                    const maxAllowed=Math.max(1,Math.min(3,parts.length||1));
                    if(prefixes.length>maxAllowed){
                        candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"vin_capacity_full",payload});return;
                    }
                    vehicle.versionesAplicables=next.versionesAplicables;vehicle.vin=JSON.stringify(prefixes);
                    const source={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                    sources.versionesAplicables=source;sources.vin=source;
                }else{
                    const currentValue=vehicle[field]===undefined||vehicle[field]===null?"":String(vehicle[field]);
                    const currentSource=sources[field];
                    const comparableCurrent=vinField?JSON.stringify(readVinPrefixes(vehicle.vin)):
                        (imageField&&currentValue?normalizeAndValidateImageId(currentValue):currentValue);
                    const comparableNext=vinField?JSON.stringify(readVinPrefixes(payload.value)):
                        (imageField&&payload.value?normalizeAndValidateImageId(String(payload.value)):String(payload.value==null?"":payload.value));
                    if(vinField&&conflictedVinEventIds.has(String(event.eventId||""))){
                        const candidatePayload=Object.assign({},payload,{currentValue:vehicle[field],currentSourceEventId:currentSource&&currentSource.eventId||""});
                        candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"vin_conflict",payload:candidatePayload});return;
                    }
                    if(comparableCurrent===comparableNext){
                        sources[field]={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};return;
                    }
                    // El último evento aceptado del usuario prevalece sobre la instantánea
                    // anterior del modal; una edición normal no queda pendiente de aprobación.
                    if(vinField){
                        const prefixes=readVinPrefixes(payload.value);
                        const versionParts=String(vehicle.versionesAplicables||"").split(/[,/\\;]+/).map(value=>value.trim()).filter(Boolean);
                        const maxAllowed=Math.max(1,Math.min(3,versionParts.length||1));
                        if(conflictedVinEventIds.has(String(event.eventId||""))){
                            const candidatePayload=Object.assign({},payload,{currentValue:vehicle.vin,currentSourceEventId:currentSource&&currentSource.eventId||""});
                            candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"vin_conflict",payload:candidatePayload});return;
                        }
                        if(prefixes.length>maxAllowed){
                            const candidatePayload=Object.assign({},payload,{currentValue:vehicle.vin,currentSourceEventId:currentSource&&currentSource.eventId||""});
                            candidates.push({eventId:event.eventId,opId:event.opId,kind:event.kind,reason:"vin_capacity_full",payload:candidatePayload});return;
                        }
                        vehicle.vin=JSON.stringify(prefixes);
                    }else{
                        const nextValue=imageField?(payload.value?normalizeAndValidateImageId(String(payload.value)):null):
                            (field==="anoDesde"||field==="anoHasta"?Number(payload.value):payload.value);
                        vehicle[field]=nextValue;
                    }
                    sources[field]={eventId:event.eventId,opId:event.opId,operationHash:event.operationHash};
                }

                const resolvedCandidate=String(payload.resolvesCandidateEventId||"").trim();
                if(resolvedCandidate)resolvedFieldCandidateIds.add(resolvedCandidate);
            }
        });
        vehicle.contributionCandidates = candidates.filter(candidate=>!resolvedFieldCandidateIds.has(String(candidate.eventId||"")));
        vehicle.contributionSources = sources;
        vehicle.contributionConflictCount = candidates.filter(item => item.reason === "opId_conflict").length;
        return vehicle;
    });
}

function normalizeFeedbackLikeActorKey_(value) {
    const actorKey = String(value == null ? "" : value).trim();
    if (!actorKey.startsWith("user:")) throw new Error("FeedbackLikes contiene un actor de usuario inválido.");
    const userId = actorKey.slice(5);
    if (!userId || userId.length > 1024) throw new Error("FeedbackLikes contiene un actor de usuario inválido.");
    if (/^[A-Za-z0-9._@-]{1,200}$/.test(userId)) return "user:" + userId;
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, userId, Utilities.Charset.UTF_8);
    return "user:" + digest.map(value => (value & 255).toString(16).padStart(2, "0")).join("");
}

function isValidFeedbackLikeVehicleId_(value){
 try { normalizeCatalogVehicleId_(value, "FeedbackLikes"); return true; }
 catch (error) { return false; }
}
function readFeedbackLikeEventCounts_(spreadsheetRef) {
    const ss = spreadsheetRef || getSpreadsheet();
    const sheet = ss.getSheetByName("FeedbackLikes");
    const counts = new Map();
    counts.schema = "legacy-events";
    if (!sheet || sheet.getLastRow() < 2) return counts;

    const headers = sheet.getRange(1, 1, 1, 7)
        .getValues()[0].map(value => String(value || "").trim());
    const stateHeaders = ["actorKey", "vehicleId", "corteId", "isUseful", "createdAt", "updatedAt"];
    const legacyHeaders = ["actorKey", "vehicleId", "corteIndex", "previousCount", "targetCount", "status", "createdAt"];
    const isStateSchema = stateHeaders.every((value, index) => headers[index] === value);
    const isLegacySchema = legacyHeaders.every((value, index) => headers[index] === value);
    if (!isStateSchema && !isLegacySchema) {
        throw new Error("El esquema de FeedbackLikes no coincide con ningún contrato compatible de CATALOG.");
    }

    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, isStateSchema ? 6 : 7).getValues();
    const states = new Map();
    rows.forEach((row, index) => {
        try {
            const actor = normalizeFeedbackLikeActorKey_(row[0]);
            const vehicle = normalizeCatalogVehicleId_(row[1], "FeedbackLikes");
            const cut = isStateSchema
                ? Number(String(row[2] || "").trim().replace(/^corte/i, ""))
                : Number(row[2]);
            if (!Number.isInteger(cut) || cut < 1 || cut > 3) {
                throw new Error("referencia inválida");
            }
            let active;
            if (isStateSchema) {
                const value = row[3];
                active = value === true || value === 1 ||
                    String(value == null ? "" : value).trim().toLowerCase() === "true" ||
                    String(value == null ? "" : value).trim() === "1";
            } else {
                const status = String(row[5] || "");
                if (!["event", "withdrawn", "completed"].includes(status)) return;
                const previous = states.get(vehicle + "|" + cut + "|" + actor);
                const state = previous || { vehicle, cut, actor, completed: false, status: "" };
                if (status === "completed") state.completed = true;
                state.status = status;
                states.set(vehicle + "|" + cut + "|" + actor, state);
                return;
            }
            states.set(vehicle + "|" + cut + "|" + actor, { vehicle, cut, actor, active });
        } catch (error) {
            if (typeof console !== "undefined" && console.warn) {
                console.warn("FeedbackLikes: fila incompatible ignorada en CATALOG, fila " + (index + 2) + ": " +
                    String(error && error.message || "datos incompatibles"));
            }
        }
    });

    if (isStateSchema) {
        counts.schema = "user-cut-state";
        states.forEach(state => {
            if (state.active) {
                const key = state.vehicle + "|" + state.cut;
                counts.set(key, (counts.get(key) || 0) + 1);
            }
        });
        return counts;
    }

    states.forEach(state => {
        const key = state.vehicle + "|" + state.cut;
        const delta = state.status === "event" && !state.completed ? 1 :
            (state.status === "withdrawn" && state.completed ? -1 : 0);
        if (delta) counts.set(key, (counts.get(key) || 0) + delta);
    });
    return counts;
}

function tutorialEditFieldsHash_(values) {
    const payload = JSON.stringify((values || []).map(value => String(value || "")));
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, payload);
    return digest.map(byte => ((byte < 0 ? byte + 256 : byte).toString(16).padStart(2, "0"))).join("");
}

function projectTutorialCatalogRows_(records, editEventRows) {
    const canonicalRows = [], byId = new Map(), eventsByTutorial = new Map(), operations = new Map();
    (editEventRows || []).forEach((event, index) => {
        const operationId = String(event[0] || "").trim(), payloadHash = String(event[1] || "").trim().toLowerCase();
        const tutorialId = String(event[2] || "").trim(), expectedHash = String(event[3] || "").trim().toLowerCase();
        let snapshot = null;
        try { snapshot = JSON.parse(String(event[4] || "")); } catch (error) {}
        if (!/^tutorial-edit-[a-f0-9]{64}$/.test(operationId) || !/^[a-f0-9]{64}$/.test(payloadHash) ||
            !/^(?:tut-[A-Za-z0-9_-]{20,80}|legacy-[a-f0-9]{64})$/i.test(tutorialId) || !/^[a-f0-9]{64}$/.test(expectedHash) ||
            !Array.isArray(snapshot) || snapshot.length !== 3 || snapshot.some(value => typeof value !== "string")) {
            throw new Error("TutorialEditEvents contiene una fila incompatible; no se pudo proyectar el catálogo.");
        }
        if (operations.has(operationId)) {
            if (operations.get(operationId) !== payloadHash && typeof console !== "undefined" && console.warn) console.warn("TutorialEditEvents: operationId contradictorio ignorado", operationId);
            return;
        }
        operations.set(operationId, payloadHash);
        if (!eventsByTutorial.has(tutorialId)) eventsByTutorial.set(tutorialId, []);
        eventsByTutorial.get(tutorialId).push({ rowNumber: index + 2, operationId, expectedHash, snapshot });
    });
    (records || []).forEach(sourceRow => {
        if (!sourceRow || !sourceRow.some(value => value !== "" && value !== null && value !== undefined)) return;
        const row = sourceRow.slice(), id = String(row[0] || "").trim();
        const identity = id || tutorialLegacyIdentity_(row[1]);
        if (id && byId.has(id)) return;
        if (id) byId.set(id, row);
        const events = eventsByTutorial.get(identity) || [];
        let current = [row[3], row[4], row[5]].map(value => String(value || ""));
        events.forEach(event => {
            if (event.expectedHash === tutorialEditFieldsHash_(current)) current = event.snapshot.slice();
            else if (!event.snapshot.every((value, index) => value === current[index])) {
                // El expectedHash ya no coincide: el evento quedó obsoleto y no pisa la versión vigente.
            }
        });
        row[3] = current[0]; row[4] = current[1]; row[5] = current[2];
        canonicalRows.push(row);
    });
    return canonicalRows;
}

function projectTutorialCatalogTitles_(records, renameEventRows) {
    const events = new Map(), operations = new Map();
    (renameEventRows || []).forEach(event => {
        const operationId = String(event[0] || "").trim(), payloadHash = String(event[1] || "").trim().toLowerCase();
        const tutorialId = String(event[2] || "").trim(), expectedTitleKey = String(event[3] || "").trim();
        const title = String(event[4] || "").trim();
        if (!/^tutorial-rename-[a-f0-9]{64}$/.test(operationId) || !/^[a-f0-9]{64}$/.test(payloadHash) ||
            !/^(?:tut-[A-Za-z0-9_-]{1,80}|legacy-[a-f0-9]{64})$/i.test(tutorialId) ||
            !expectedTitleKey || !title || title.length > 30 ||
            tutorialRenamePayloadHash_(tutorialId, expectedTitleKey, title) !== payloadHash ||
            operationId !== "tutorial-rename-" + payloadHash) {
            throw new Error("TutorialRenameEvents contiene una fila incompatible o un hash alterado; no se pudo proyectar el catálogo.");
        }
        if (operations.has(operationId) && operations.get(operationId) !== payloadHash) {
            throw new Error("TutorialRenameEvents contiene un operationId contradictorio; requiere revisión.");
        }
        if (operations.has(operationId)) return;
        operations.set(operationId, payloadHash);
        if (!events.has(tutorialId)) events.set(tutorialId, []);
        events.get(tutorialId).push({ expectedTitleKey, title });
    });
    return (records || []).map(sourceRow => {
        const row = sourceRow.slice(), id = String(row[0] || "").trim();
        const identity = id || tutorialLegacyIdentity_(row[1]);
        let currentTitle = String(row[1] || "");
        (events.get(identity) || []).forEach(event => {
            if (event.expectedTitleKey === normalizeTutorialCatalogTitle_(currentTitle)) currentTitle = event.title;
        });
        row[1] = currentTitle;
        return row;
    });
}
function tutorialRenamePayloadHash_(tutorialId, expectedTitleKey, title) {
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([tutorialId, expectedTitleKey, title]));
    return digest.map(byte => ((byte < 0 ? byte + 256 : byte).toString(16).padStart(2, "0"))).join("");
}
function normalizeTutorialCatalogTitle_(value) {
    const normalized = Array.from(String(value || "").normalize("NFD"))
        .filter(character => { const code = character.charCodeAt(0); return code < 768 || code > 879; }).join("");
    return normalized.trim().replace(/\s+/g, " ").toLowerCase();
}
function tutorialLegacyIdentity_(title) {
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, normalizeTutorialCatalogTitle_(title));
    const hash = digest.map(byte => ((byte < 0 ? byte + 256 : byte).toString(16).padStart(2, "0"))).join("");
    return "legacy-" + hash;
}


function dedupeTutorialCatalogRows_(records) {
    const byId = new Map(), output = [];
    (records || []).forEach(record => {
        if (!record) return;
        const id = String(record.ID || "").trim();
        if (!id) { output.push(record); return; }
        if (!byId.has(id)) { byId.set(id, record); output.push(record); return; }
        // La primera fila física es la versión canónica; reintentos posteriores quedan proyectados fuera del catálogo.
        const canonical = byId.get(id);
        if (JSON.stringify(canonical) !== JSON.stringify(record)) {
            if (typeof console !== "undefined" && console.warn) console.warn("Tutorial duplicado ignorado por first-write-wins:", id);
        }
    });
    return output;
}


function normalizeCatalogVehicleId_(value, context) {
    const raw = String(value === null || value === undefined ? "" : value).trim();
    const prefixed = /^V-(\d{3,16})$/i.exec(raw);
    const legacy = /^([1-9]\d{0,15})$/.exec(raw);
    const sequence = prefixed ? Number(prefixed[1]) : legacy ? Number(legacy[1]) : null;
    if (!Number.isSafeInteger(sequence) || sequence < 1) {
        throw new Error((context || "CATALOG") + ": se requiere un ID V-### válido.");
    }
    return "V-" + String(sequence).padStart(5, "0");
}
function sameCatalogVehicleId_(left, right) {
    try { return normalizeCatalogVehicleId_(left) === normalizeCatalogVehicleId_(right); }
    catch (error) { return false; }
}

function mapCatalogVehicleRowForProjection_(row, columnMap, feedbackLikeEventCounts, categoryCounts) {
    const vehicle = mapRowToObject(row, columnMap, IMAGE_FIELDS_CORTES);
    if (!vehicle) return null;
    if (vehicle.id !== null && vehicle.id !== undefined && String(vehicle.id).trim()) {
        try { vehicle.id = normalizeCatalogVehicleId_(vehicle.id, "Proyección de vehículo"); }
        catch (error) { /* conservar el dato original para no ocultar filas históricas inválidas */ }
    }
    for (let index = 1; index <= 3; index++) {
        const eventCount = feedbackLikeEventCounts.get(String(vehicle.id || "").trim() + "|" + index) || 0;
        if (eventCount) {
            const storedCount = Math.max(0, parseInt(vehicle["utilCorte" + index], 10) || 0);
            vehicle["utilCorte" + index] = feedbackLikeEventCounts.schema === "user-cut-state"
                ? Math.max(storedCount, eventCount)
                : storedCount + eventCount;
        }
    }
    if (vehicle.categoria) categoryCounts[vehicle.categoria] = (categoryCounts[vehicle.categoria] || 0) + 1;
    if (vehicle.videoGuiaDesarmeUrl) {
        vehicle.Video = normalizeYouTubeUrl(vehicle.videoGuiaDesarmeUrl);
        delete vehicle.videoGuiaDesarmeUrl;
    }

    // Solo se consideran slots ocupados; votos positivos ordenan, empate conserva índice físico.
    const cortes = [1, 2, 3].filter(index => String(vehicle["tipoCorte" + index] || "").trim())
        .map(index => ({ index, util: Math.max(0, parseInt(vehicle["utilCorte" + index], 10) || 0) }));
    const hasUsefulVotes = cortes.some(corte => corte.util > 0);
    if (hasUsefulVotes) cortes.sort((a, b) => b.util - a.util || a.index - b.index);
    else cortes.sort((a, b) => a.index - b.index);

    const orderedVehicle = { ...vehicle };
    const tempCortes = {};
    for (let i = 1; i <= 3; i++) {
        tempCortes[i] = {
            tipo: vehicle["tipoCorte" + i], ubicacion: vehicle["ubicacionCorte" + i],
            color: vehicle["colorCableCorte" + i], config: vehicle["configRelay" + i],
            img: vehicle["imgCorte" + i], util: vehicle["utilCorte" + i],
            activaTestigo: vehicle["activaTestigo" + i], colaborador: vehicle["colaboradorCorte" + i]
        };
    }
    // Limpia los slots proyectados para no propagar campos de cortes vacíos.
    for (let newIndex = 1; newIndex <= 3; newIndex++) {
        orderedVehicle["tipoCorte" + newIndex] = "";
        orderedVehicle["ubicacionCorte" + newIndex] = "";
        orderedVehicle["colorCableCorte" + newIndex] = "";
        orderedVehicle["configRelay" + newIndex] = "";
        orderedVehicle["imgCorte" + newIndex] = "";
        orderedVehicle["utilCorte" + newIndex] = 0;
        orderedVehicle["activaTestigo" + newIndex] = "";
        orderedVehicle["colaboradorCorte" + newIndex] = "";
        orderedVehicle["sourceCorteIndex" + newIndex] = null;
    }
    cortes.forEach((corte, i) => {
        const newIndex = i + 1, oldIndex = corte.index;
        orderedVehicle["tipoCorte" + newIndex] = tempCortes[oldIndex].tipo;
        orderedVehicle["ubicacionCorte" + newIndex] = tempCortes[oldIndex].ubicacion;
        orderedVehicle["colorCableCorte" + newIndex] = tempCortes[oldIndex].color;
        orderedVehicle["configRelay" + newIndex] = tempCortes[oldIndex].config;
        orderedVehicle["imgCorte" + newIndex] = tempCortes[oldIndex].img;
        orderedVehicle["utilCorte" + newIndex] = tempCortes[oldIndex].util;
        orderedVehicle["activaTestigo" + newIndex] = tempCortes[oldIndex].activaTestigo;
        orderedVehicle["colaboradorCorte" + newIndex] = tempCortes[oldIndex].colaborador;
        orderedVehicle["sourceCorteIndex" + newIndex] = oldIndex;
    });
    return orderedVehicle;
}
function mapCatalogVehicleRowForPhysicalModal_(row, columnMap) {
    const vehicle = mapRowToObject(row, columnMap, IMAGE_FIELDS_CORTES);
    if (!vehicle) return null;
    if (vehicle.id !== null && vehicle.id !== undefined && String(vehicle.id).trim()) {
        try { vehicle.id = normalizeCatalogVehicleId_(vehicle.id, "Registro físico de Cortes"); }
        catch (error) { /* conservar IDs históricos para que la validación del modal los rechace si son ambiguos */ }
    }
    // La copia física conserva el orden y los valores de las columnas de Cortes.
    // No incorpora votos, aportes, eventos de imagen ni datos de otras hojas.
    if (vehicle.videoGuiaDesarmeUrl) {
        vehicle.Video = normalizeYouTubeUrl(vehicle.videoGuiaDesarmeUrl);
        delete vehicle.videoGuiaDesarmeUrl;
    }
    return vehicle;
}

function readCatalogContributionProjectionVehicles_(spreadsheetRef, includeSourceEvents = false) {
    const spreadsheet = spreadsheetRef || getSpreadsheet();
    const cortesSheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
    const categoryCounts = {};
    const feedbackLikeEventCounts = readFeedbackLikeEventCounts_(spreadsheet);
    let vehicles = [];
    if (cortesSheet) {
        const columnMap = getCortesColumnMap(cortesSheet);
        const data = cortesSheet.getDataRange().getValues();
        data.shift();
        vehicles = data.filter(row => row && row[0])
            .map(row => mapCatalogVehicleRowForProjection_(row, columnMap, feedbackLikeEventCounts, categoryCounts))
            .filter(Boolean);
    }
    const sourceEvents = readVehicleContributionEvents_(spreadsheet);
    const projectedVehicles = projectVehicleContributionEvents_(vehicles, sourceEvents);
    return includeSourceEvents === true
        ? { vehicles: projectedVehicles, sourceEvents }
        : projectedVehicles;
}

function handleGetCatalogData(payload = {}) {
    const cache = CacheService.getScriptCache();
    const cacheKey = 'catalog_data_v2';
    const forceRefresh = Boolean(payload && payload.forceRefresh === true);
    let cachedData = null;

    // La sincronización posterior a una escritura confirmada omite cualquier caché heredada.
    if (!forceRefresh) {
        try {
            cachedData = cache.get(cacheKey);
        } catch (e) {
            cachedData = null;
        }
    }

    if (cachedData) {
        try {
            // 2. Intento de parseo de datos cacheados con manejo de errores
            const parsedData = JSON.parse(cachedData);
            return { status: 'success', data: parsedData, source: 'cache' };
        } catch (e) {
            // Si el parseo falla, los datos están corruptos, así que se procede a leer de la fuente.
        }
    }

    // Si no hay datos en caché (o están corruptos), procedemos a leer de la hoja de cálculo.
    const spreadsheet = getSpreadsheet();
    const allData = {};

    // Fetch Cortes
    const cortesSheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
    let cortesData = [];
    const categoryCounts = {};
    const feedbackLikeEventCounts = readFeedbackLikeEventCounts_(spreadsheet);

    let cortesPhysicalData = [];
    if (cortesSheet) {
        const cortesColumnMap = getCortesColumnMap(cortesSheet);
        const data = cortesSheet.getDataRange().getValues();
        data.shift();
        const physicalRows = data.filter(row => row && row[0]);
        // Fuente exclusiva del modal: mapeo directo de las filas físicas de Cortes.
        cortesPhysicalData = physicalRows
            .map(row => mapCatalogVehicleRowForPhysicalModal_(row, cortesColumnMap))
            .filter(Boolean);
        // El catálogo general puede conservar sus proyecciones complementarias,
        // pero nunca se reutilizan para construir cortesPhysicalData.
        cortesData = physicalRows
            .map(row => mapCatalogVehicleRowForProjection_(row, cortesColumnMap, feedbackLikeEventCounts, categoryCounts))
            .filter(Boolean);
    }
    // La proyección ledger se conserva únicamente para el catálogo general.
    cortesData = projectVehicleContributionEvents_(cortesData, readVehicleContributionEvents_(spreadsheet));
    allData.cortes = cortesData;
    allData.cortesPhysical = cortesPhysicalData;
    allData.categoryCounts = categoryCounts;

    // Crear y añadir la lista de categorías ordenada por popularidad
    const sortedCategories = Object.keys(categoryCounts).sort((a, b) => categoryCounts[b] - categoryCounts[a]);
    allData.sortedCategories = sortedCategories;

    // Fetch Logos
    const logosSheet = spreadsheet.getSheetByName(SHEET_NAMES.LOGOS_MARCA);
    let logosData = [];
    if (logosSheet) {
        const data = logosSheet.getDataRange().getValues();
        data.shift();
        logosData = data.map(row => mapRowToObject(row, COLS_LOGOS_MARCA, IMAGE_FIELDS_LOGOS));
    }
    allData.logos = logosData;

    // Fetch Tutoriales
    const tutorialesSheet = spreadsheet.getSheetByName(SHEET_NAMES.TUTORIALES);
    let tutorialesData = [];
    if (tutorialesSheet) {
        const data = tutorialesSheet.getDataRange().getValues();
        const editEventsSheet = spreadsheet.getSheetByName("TutorialEditEvents");
        const renameEventsSheet = spreadsheet.getSheetByName("TutorialRenameEvents");
        let editEventRows = [], renameEventRows = [];
        if (editEventsSheet) {
            const editData = editEventsSheet.getDataRange().getValues();
            const expectedHeaders = ["operationId", "payloadHash", "tutorialId", "expectedHash", "snapshotJson", "createdAt"];
            if (!editData.length || expectedHeaders.some((header, index) => String(editData[0][index] || "").trim() !== header)) {
                throw new Error("El esquema de TutorialEditEvents no coincide; no se pudo proyectar el catálogo.");
            }
            editEventRows = editData.slice(1);
        }
        if (renameEventsSheet) {
            const renameData = renameEventsSheet.getDataRange().getValues();
            const expectedRenameHeaders = ["operationId", "payloadHash", "tutorialId", "expectedTitleKey", "title", "createdAt"];
            if (!renameData.length || expectedRenameHeaders.some((header, index) => String(renameData[0][index] || "").trim() !== header)) {
                throw new Error("El esquema de TutorialRenameEvents no coincide; no se pudo proyectar el catálogo.");
            }
            renameEventRows = renameData.slice(1);
        }
        const projectedEditRows = projectTutorialCatalogRows_(data.slice(1), editEventRows);
        const tutorialReferenceIds = projectedEditRows.map(row => {
            const physicalId = String(row[0] || "").trim();
            const physicalTitle = String(row[1] || "").trim();
            return physicalId || (physicalTitle ? tutorialLegacyIdentity_(physicalTitle) : null);
        });
        const projectedTitleRows = projectTutorialCatalogTitles_(projectedEditRows, renameEventRows);
        tutorialesData = dedupeTutorialCatalogRows_(projectedTitleRows.map((row, index) => {
            const tutorial = mapRowToObject(row, COLS_TUTORIALES, IMAGE_FIELDS_TUTORIALES);
            if (tutorial) tutorial.referenceId = tutorialReferenceIds[index] || tutorial.ID || null;
            return tutorial;
        }).filter(Boolean));
    }
    allData.tutoriales = tutorialesData;

    // Fetch Relay
    const relaySheet = spreadsheet.getSheetByName(SHEET_NAMES.RELAY);
    let relayData = [];
    if (relaySheet) {
        const data = relaySheet.getDataRange().getValues();
        data.shift();
        relayData = data.map(row => mapRowToObject(row, COLS_RELAY, IMAGE_FIELDS_RELAY)).filter(Boolean);
    }
    allData.relay = relayData;

    // --- ESCRITURA EN CACHÉ DESHABILITADA ---
    // La siguiente línea se deshabilita para prevenir el error "Argumento demasiado grande".
    // El objeto `allData` excede el límite de 100 KB de CacheService.
    // Una futura estrategia de caché deberá ser más granular (ej. cachear solo metadatos).
    // try {
    //     cache.put(cacheKey, JSON.stringify(allData), 3600);
    // } catch (e) {
    // }

    return { status: 'success', data: allData, source: 'spreadsheet' };
}

function handleGetDropdownData() {
    try {
        const spreadsheet = getSpreadsheet();
        const cortesSheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
        if (!cortesSheet) throw new Error(`Sheet "${SHEET_NAMES.CORTES}" not found.`);

        const uniqueSorted = values => Array.from(new Set(values
            .map(value => String(value == null ? "" : value).trim())
            .filter(Boolean))).sort((a, b) => a.localeCompare(b));
        const lastRow = Math.max(0, Number(cortesSheet.getLastRow()) || 0);
        const readColumn = column => lastRow >= 2
            ? cortesSheet.getRange(2, column, lastRow - 1, 1).getDisplayValues().flat()
            : [];

        // Los cuatro catálogos de formularios tienen una única fuente de verdad:
        // las columnas correspondientes de la hoja Cortes.
        const categorias = uniqueSorted(readColumn(COLS_CORTES.categoria));
        const marcas = uniqueSorted(readColumn(COLS_CORTES.marca));
        const tiposCorte = uniqueSorted([
            ...readColumn(COLS_CORTES.tipoCorte1),
            ...readColumn(COLS_CORTES.tipoCorte2),
            ...readColumn(COLS_CORTES.tipoCorte3)
        ]);
        const tiposEncendido = uniqueSorted(readColumn(COLS_CORTES.tipoEncendido));
        const configuracionesRelay = uniqueSorted([
            ...readColumn(COLS_CORTES.configRelay1),
            ...readColumn(COLS_CORTES.configRelay2),
            ...readColumn(COLS_CORTES.configRelay3)
        ]);

        return {
            status: "success",
            source: SHEET_NAMES.CORTES,
            serviceVersion: "2.4.1",
            dropdowns: {
                categoria: categorias,
                marca: marcas,
                tipoDeCorte: tiposCorte,
                tipoDeEncendido: tiposEncendido,
                configRelay: configuracionesRelay
            }
        };
    } catch (error) {
        return {
            status: "error",
            message: "Failed to get dropdown data.",
            details: { errorMessage: error && error.message ? error.message : String(error) }
        };
    }
}

/**
 * Obtiene los datos mínimos necesarios para la navegación y la carga inicial.
 * Devuelve los conteos de categorías, las categorías ordenadas, la lista de marcas y los logos.
 * Esta acción es LIGERA y está diseñada para ser la primera llamada que hace el frontend.
 */

/**
 * Respuestas dirigidas para consumidores internos. Se conserva la proyección
 * completa como fuente de verdad, pero se evita transferir el snapshot entero
 * cuando ADMIN necesita un solo vehículo o solo candidatos.
 */

function readCatalogVehicleProjection_(vehicleId, spreadsheetRef) {
    const requestedId = normalizeCatalogVehicleId_(vehicleId, "Consulta física dirigida");
    const spreadsheet = spreadsheetRef || getSpreadsheet();
    const cortesSheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
    const lastRow = cortesSheet ? Number(cortesSheet.getLastRow()) || 0 : 0;
    const lastColumn = cortesSheet ? Number(cortesSheet.getLastColumn()) || 0 : 0;
    if (!cortesSheet || lastRow < 2 || lastColumn < 1) {
        throw new Error("El vehículo solicitado no existe en la hoja oficial Cortes.");
    }

    const columnMap = getCortesColumnMap(cortesSheet);
    const idColumn = Number(columnMap.id) || COLS_CORTES.id;
    const rowCount = lastRow - 1;
    const ids = cortesSheet.getRange(2, idColumn, rowCount, 1).getValues();
    const matches = [];
    ids.forEach((row, index) => {
        if (sameCatalogVehicleId_(row && row[0], requestedId)) matches.push(index);
    });
    if (matches.length > 1) {
        throw new Error("El ID del vehículo aparece duplicado en Cortes; no se devolvió una ficha ambigua.");
    }
    if (matches.length !== 1) {
        throw new Error("El vehículo solicitado no existe en la hoja oficial Cortes.");
    }

    const targetRow = matches[0] + 2;
    const fullRow = cortesSheet.getRange(targetRow, 1, 1, lastColumn).getValues()[0];
    const vehicle = mapCatalogVehicleRowForPhysicalModal_(fullRow, columnMap);
    if (!vehicle) throw new Error("No se pudo leer la fila física del vehículo solicitado en Cortes.");
    vehicle.id = requestedId;
    return vehicle;
}
function handleGetVehicleProjection_(payload = {}) {
    verifyCatalogVehicleEditSession_(payload);
    const vehicleId = normalizeCatalogVehicleId_(payload && payload.vehicleId, "Consulta de proyección dirigida");
    const vehicle = readCatalogVehicleProjection_(vehicleId);
    if (!vehicle || !sameCatalogVehicleId_(vehicle.id, vehicleId)) {
        throw new Error("El vehículo solicitado no existe en la hoja oficial Cortes.");
    }
    return { status: "success", vehicle, source: SHEET_NAMES.CORTES, readOnly: true };
}

function normalizeContributionCollaboratorName_(value) {
    return String(value || "")
        .replace(/\s*\[OP-[a-zA-Z0-9_-]+\]/gi, "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

function normalizeContributionVehicleImageId_(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    const match = raw.match(/(?:file\/d\/|[?&]id=|\/d\/)([A-Za-z0-9_-]{20,})/);
    const id = match ? match[1] : raw;
    return /^[A-Za-z0-9_-]{20,}$/.test(id) ? id : null;
}

function projectOwnContributionHistory_(sourceEvents, vehicleRows, actorId, actorFullName, actorUsername) {
    const events = Array.isArray(sourceEvents) ? sourceEvents : [];
    const ownerId = String(actorId || "").trim();
    const ownerNameKeys = new Set([actorFullName, actorUsername, ownerId]
        .map(normalizeContributionCollaboratorName_).filter(Boolean));
    if (!ownerId) return [];

    const eventsById = new Map();
    events.forEach(event => {
        const id = String(event && event.eventId || "").trim();
        if (id && !eventsById.has(id)) eventsById.set(id, event);
    });
    const resolutionsByTarget = new Map();
    const resolvedFieldCandidateIds = new Set();
    events.forEach(event => {
        if (!event || !String(event.actorId || "").trim() ||
            !String(event.opId || "").startsWith("OP-ADMIN-")) return;
        const status = String(event.status || "").toLowerCase();
        const targetId = String(event.supersedesEventId || "").trim();
        const target = targetId ? eventsById.get(targetId) : null;
        if (target && ["accepted", "retracted"].includes(status) &&
            target.vehicleId === event.vehicleId && target.kind === event.kind && event.kind !== "vehicle_update") {
            if (!resolutionsByTarget.has(targetId)) resolutionsByTarget.set(targetId, []);
            resolutionsByTarget.get(targetId).push(event);
        }
        if (event.kind === "vehicle_update" && status === "retracted") {
            const candidateId = String(event.payload && event.payload.resolvesCandidateEventId || "").trim();
            const candidate = eventsById.get(candidateId);
            if (candidate && candidate.kind === "vehicle_update" && candidate.vehicleId === event.vehicleId) {
                resolvedFieldCandidateIds.add(candidateId);
            }
        }
    });
    const resolvedEventIds = new Set();
    resolutionsByTarget.forEach((items, targetId) => {
        if (items.length === 1) resolvedEventIds.add(targetId);
    });

    const cleanText = value => String(value || "")
        .replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
    const vehicleById = new Map();
    (Array.isArray(vehicleRows) ? vehicleRows : []).forEach(row => {
        if (!row || !row[COLS_CORTES.id - 1]) return;
        const id = String(row[COLS_CORTES.id - 1]).trim();
        const years = [row[COLS_CORTES.anoDesde - 1], row[COLS_CORTES.anoHasta - 1]]
            .map(value => cleanText(value)).filter(Boolean);
        const yearLabel = years.length === 2 && years[0] !== years[1] && years[1] !== years[0]
            ? years[0] + "–" + years[1] : years[0] || "";
        vehicleById.set(id, {
            vehicleId: id,
            vehicleLabel: [row[COLS_CORTES.marca - 1], row[COLS_CORTES.modelo - 1], yearLabel]
                .map(cleanText).filter(Boolean).join(" · ") || "Vehículo " + id,
            vehicleImageId: normalizeContributionVehicleImageId_(row[COLS_CORTES.imagenVehiculo - 1])
        });
    });

    // Precargar metadata de vehículos aportados por esta cuenta antes de
    // recorrer otros eventos del mismo vehículo (feed, apertura o cortes).
    events.forEach(event => {
        if (!event || String(event.actorId || "").trim() !== ownerId ||
            String(event.status || "").toLowerCase() !== "accepted" ||
            String(event.kind || "").toLowerCase() !== "vehicle" ||
            resolvedEventIds.has(String(event.eventId || "")) ||
            resolvedFieldCandidateIds.has(String(event.eventId || ""))) return;
        const vehicleId = String(event.vehicleId || "").trim();
        if (!vehicleId) return;
        const payload = event.payload && typeof event.payload === "object" ? event.payload : {};
        const current = vehicleById.get(vehicleId) || {
            vehicleId, vehicleLabel: "Vehículo " + vehicleId, vehicleImageId: null
        };
        const years = [payload.anoDesde, payload.anoHasta].map(cleanText).filter(Boolean);
        const yearLabel = years.length === 2 && years[0] !== years[1]
            ? years[0] + "–" + years[1] : years[0] || "";
        const payloadLabel = [payload.marca, payload.modelo, yearLabel]
            .map(cleanText).filter(Boolean).join(" · ");
        if (payloadLabel && current.vehicleLabel === "Vehículo " + vehicleId) {
            current.vehicleLabel = payloadLabel;
        }
        if (!current.vehicleImageId) {
            current.vehicleImageId = normalizeContributionVehicleImageId_(payload.imagenVehiculo);
        }
        vehicleById.set(vehicleId, current);
    });

    const contributionsByKey = new Map();
    const addContribution = (key, contribution) => {
        if (!key || !contribution || !contribution.vehicleId) return;
        const previous = contributionsByKey.get(key);
        // La atribución física de Cortes añade el número real de slot cuando
        // existe, por lo que prevalece sobre la etiqueta genérica del ledger.
        if (!previous || contribution.source === "Cortes") contributionsByKey.set(key, contribution);
    };
    const cutIdentity = (vehicleId, type, location) => {
        const normalizedType = normalizeContributionCollaboratorName_(type);
        const normalizedLocation = normalizeContributionCollaboratorName_(location);
        if (!normalizedType) return "";
        return "cut|" + vehicleId + "|" + normalizedType + "|" + normalizedLocation;
    };

    // Fuente 1: ledger de aportaciones por usuario. Mantiene feed/alimentación
    // y apertura además de cortes y vehículos aportados por la propia cuenta.
    events.filter(event => event &&
        String(event.actorId || "").trim() === ownerId &&
        String(event.status || "").toLowerCase() === "accepted" &&
        ["cut", "opening", "feed", "vehicle"].includes(String(event.kind || "").toLowerCase()) &&
        !resolvedEventIds.has(String(event.eventId || "")) &&
        !resolvedFieldCandidateIds.has(String(event.eventId || "")))
        .forEach(event => {
            const kind = String(event.kind || "").toLowerCase();
            const payload = event.payload && typeof event.payload === "object" ? event.payload : {};
            const vehicleId = String(event.vehicleId || "").trim();
            const physicalVehicle = vehicleById.get(vehicleId);
            const payloadYears = [payload.anoDesde, payload.anoHasta].map(cleanText).filter(Boolean);
            const payloadYearLabel = payloadYears.length === 2 && payloadYears[0] !== payloadYears[1]
                ? payloadYears[0] + "–" + payloadYears[1] : payloadYears[0] || "";
            const payloadVehicleLabel = [payload.marca, payload.modelo, payloadYearLabel]
                .map(cleanText).filter(Boolean).join(" · ");
            const vehicle = {
                vehicleId,
                vehicleLabel: physicalVehicle && physicalVehicle.vehicleLabel !== "Vehículo " + vehicleId
                    ? physicalVehicle.vehicleLabel : payloadVehicleLabel || "Vehículo " + vehicleId,
                vehicleImageId: physicalVehicle && physicalVehicle.vehicleImageId
                    ? physicalVehicle.vehicleImageId : kind === "vehicle"
                        ? normalizeContributionVehicleImageId_(payload.imagenVehiculo) : null
            };
            let label = "Vehículo aportado", key = "event|" + String(event.eventId || "");
            if (kind === "cut") {
                const type = cleanText(payload.tipo) || "Corte";
                const location = cleanText(payload.ubicacion);
                label = "Corte · " + type;
                key = cutIdentity(vehicleId, type, location);
            } else if (kind === "opening") {
                label = "Apertura";
            } else if (kind === "feed") {
                label = "Alimentación";
            }
            addContribution(key, {
                vehicleId,
                vehicleLabel: vehicle.vehicleLabel,
                vehicleImageId: vehicle.vehicleImageId,
                label,
                createdAt: String(event.createdAt || ""),
                source: "AportesVehiculo"
            });
        });

    // Fuente 2: columnas físicas Colaborador 1/2/3 de la hoja Cortes.
    // La igualdad normalizada es exacta: no se aceptan coincidencias parciales.
    if (ownerNameKeys.size) {
        (Array.isArray(vehicleRows) ? vehicleRows : []).forEach(row => {
            if (!row || !row[COLS_CORTES.id - 1]) return;
            const vehicleId = String(row[COLS_CORTES.id - 1]).trim();
            const vehicle = vehicleById.get(vehicleId);
            if (!vehicle) return;
            const rawDate = row[COLS_CORTES.timestamp - 1];
            const timestamp = rawDate instanceof Date ? rawDate.getTime() : Date.parse(String(rawDate || ""));
            [1, 2, 3].forEach(slot => {
                const collaboratorColumn = COLS_CORTES["colaboradorCorte" + slot];
                const collaborator = normalizeContributionCollaboratorName_(row[collaboratorColumn - 1]);
                const type = cleanText(row[COLS_CORTES["tipoCorte" + slot] - 1]);
                if (!type || !ownerNameKeys.has(collaborator)) return;
                const location = cleanText(row[COLS_CORTES["ubicacionCorte" + slot] - 1]);
                const baseKey = cutIdentity(vehicleId, type, location);
                // Si el ledger ya describe este mismo corte, sustituir su entrada
                // genérica por la atribución física con el número de slot. Cada
                // slot físico conserva identidad propia aunque repita tipo/ubicación.
                if (contributionsByKey.has(baseKey)) contributionsByKey.delete(baseKey);
                addContribution(baseKey + "|slot:" + slot, {
                    vehicleId,
                    vehicleLabel: vehicle.vehicleLabel,
                    vehicleImageId: vehicle.vehicleImageId,
                    label: "Corte " + slot + " · " + type,
                    createdAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "",
                    source: "Cortes"
                });
            });
        });
    }

    return Array.from(contributionsByKey.values())
        .sort((left, right) => Date.parse(right.createdAt || 0) - Date.parse(left.createdAt || 0))
        .map(({ vehicleId, vehicleLabel, vehicleImageId, label }) => ({
            vehicleId, vehicleLabel, vehicleImageId, label
        }));
}

function handleGetMyContributionHistory_(payload = {}) {
    const userId = String(payload && payload.userId || "").trim();
    const sessionToken = String(payload && payload.sessionToken || "").trim();
    if (!userId || !sessionToken) throw new Error("Se requiere una sesión activa para consultar tus aportaciones.");
    const actor = getCatalogSessionActor_(userId, sessionToken);
    if (!["tecnico", "tecnico_exterior"].includes(actor.role)) {
        throw new Error("El historial personal de aportaciones está disponible únicamente para usuarios técnicos.");
    }
    const spreadsheet = getSpreadsheet();
    const events = readVehicleContributionEvents_(spreadsheet);
    const cortesSheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
    const vehicleRows = cortesSheet && cortesSheet.getLastRow() >= 2
        ? cortesSheet.getDataRange().getValues().slice(1) : [];
    const contributions = projectOwnContributionHistory_(events, vehicleRows, actor.userId, actor.fullName, actor.username);
    return { status: "success", contributions, source: "AportesVehiculo+Cortes", readOnly: true };
}

function handleGetContributionCandidates_(payload = {}) {
    const requestedLimit=Number(payload&&payload.limit),limit=Number.isSafeInteger(requestedLimit)?Math.max(1,Math.min(500,requestedLimit)):200;
    const includeImageInventoryCandidates=payload&&(payload.includeImageInventoryCandidates===true||payload.includeImageInventoryEvents===true);
    verifyCatalogModalEditSession_(payload);
    const projectedVehicles=readCatalogContributionProjectionVehicles_();
    if(!Array.isArray(projectedVehicles))throw new Error("CATALOG no pudo construir la proyección vigente de candidatos.");
    const allCandidates=[],imageInventoryCandidates=[];
    projectedVehicles.forEach(vehicle=>{
        if(!vehicle||!Array.isArray(vehicle.contributionCandidates))return;
        vehicle.contributionCandidates.forEach(candidate=>{
            if(!candidate||!String(candidate.eventId||"").trim())return;
            const normalized={eventId:String(candidate.eventId),opId:String(candidate.opId||""),vehicleId:String(vehicle.id||""),
                vehicleLabel:[vehicle.marca,vehicle.modelo].filter(Boolean).join(" ").trim(),kind:String(candidate.kind||""),
                reason:String(candidate.reason||"requires_review"),payload:candidate.payload&&typeof candidate.payload==="object"?JSON.parse(JSON.stringify(candidate.payload)):{},status:"pending_review"};
            allCandidates.push(normalized);
            if(includeImageInventoryCandidates&&["cut","opening","feed"].includes(normalized.kind)&&String(normalized.payload.image||"").trim())
                imageInventoryCandidates.push({eventId:normalized.eventId,vehicleId:normalized.vehicleId,vehicleLabel:normalized.vehicleLabel});
        });
    });
    allCandidates.sort((a,b)=>a.vehicleId.localeCompare(b.vehicleId,undefined,{numeric:true})||a.eventId.localeCompare(b.eventId));
    const response={status:"success",candidates:allCandidates.slice(0,limit),total:allCandidates.length,limit,truncated:allCandidates.length>limit,source:"CATALOG",readOnly:true};
    if(includeImageInventoryCandidates)response.imageInventoryCandidates=imageInventoryCandidates;
    return response;
}

function handleGetNavigationData() {
    const responseData = {};
    const spreadsheet = getSpreadsheet();
    const cortesSheet = spreadsheet.getSheetByName(SHEET_NAMES.CORTES);
    const logosSheet = spreadsheet.getSheetByName(SHEET_NAMES.LOGOS_MARCA);

    // La navegación solo necesita ID, categoría y marca; no leer todas las columnas de Cortes.
    const categoryCounts = {};
    const marcas = new Set();
    const cortesLastRow = cortesSheet ? Number(cortesSheet.getLastRow()) || 0 : 0;
    if (cortesLastRow >= 2) {
        const firstColumn = COLS_CORTES.id;
        const lastColumn = Math.max(COLS_CORTES.categoria, COLS_CORTES.marca);
        const rows = cortesSheet.getRange(2, firstColumn, cortesLastRow - 1, lastColumn - firstColumn + 1).getValues();
        rows.forEach(row => {
            if (!row || !row[0]) return;
            const categoria = row[COLS_CORTES.categoria - firstColumn];
            const marca = row[COLS_CORTES.marca - firstColumn];
            if (categoria) categoryCounts[categoria] = (categoryCounts[categoria] || 0) + 1;
            if (marca) marcas.add(marca);
        });
    }
    responseData.categoryCounts = categoryCounts;
    responseData.marcas = Array.from(marcas).sort();

    // 2. Crear y añadir la lista de categorías ordenada por popularidad.
    responseData.sortedCategories = Object.keys(categoryCounts)
        .sort((a, b) => categoryCounts[b] - categoryCounts[a]);

    // Los logos solo requieren las tres columnas declaradas en COLS_LOGOS_MARCA.
    let logosData = [];
    const logosLastRow = logosSheet ? Number(logosSheet.getLastRow()) || 0 : 0;
    if (logosLastRow >= 2) {
        const firstColumn = COLS_LOGOS_MARCA.id;
        const lastColumn = Math.max(COLS_LOGOS_MARCA.id, COLS_LOGOS_MARCA.nombreMarca, COLS_LOGOS_MARCA.urlLogo);
        const rows = logosSheet.getRange(2, firstColumn, logosLastRow - 1, lastColumn - firstColumn + 1).getValues();
        logosData = rows.map(row => mapRowToObject(row, COLS_LOGOS_MARCA, IMAGE_FIELDS_LOGOS));
    }
    responseData.logos = logosData;

    return { status: 'success', data: responseData, source: 'spreadsheet' };
}


// ============================================================================
// MANEJADOR DE SUGERENCIAS (PARA "QUIZÁS QUISISTE DECIR...")
// ============================================================================
function toComparisonKey(str, isVersion) {
  if (!str) return "";
  var val = String(str).toLowerCase().trim();
  val = val.replace(/[\/\\.,_\-]/g, ' ');
  var words = val.split(/\s+/).filter(Boolean);
  if (isVersion) {
    words.sort();
  }
  return words.join(' ');
}

function handleGetSuggestion(payload) {
    const { term, field, brand } = payload;
    if (!term || !field) {
        throw new Error("El término y el campo son requeridos para obtener una sugerencia.");
    }

    let columnIndex;
    if (field.toLowerCase() === 'marca') {
        columnIndex = COLS_CORTES.marca - 1;
    } else if (field.toLowerCase() === 'modelo') {
        columnIndex = COLS_CORTES.modelo - 1;
    } else {
        throw new Error(`El campo '${field}' no es válido para sugerencias.`);
    }

    const sheet = getSpreadsheet().getSheetByName(SHEET_NAMES.CORTES);
    if (!sheet) return { status: 'success', suggestion: null };

    const data = sheet.getDataRange().getValues();
    data.shift();

    var uniqueValues = [];
    if (field.toLowerCase() === 'modelo' && brand) {
        var compBrand = toComparisonKey(brand, false);
        var rowsForBrand = data.filter(function(row) {
            var rowBrand = row[COLS_CORTES.marca - 1];
            return rowBrand && toComparisonKey(rowBrand, false) === compBrand;
        });

        uniqueValues = Array.from(new Set(rowsForBrand.map(function(row) { return row[columnIndex]; }).filter(Boolean)));

        if (uniqueValues.length === 0) {
            uniqueValues = Array.from(new Set(data.map(function(row) { return row[columnIndex]; }).filter(Boolean)));
        }
    } else {
        uniqueValues = Array.from(new Set(data.map(function(row) { return row[columnIndex]; }).filter(Boolean)));
    }

    const searchTerm = term.trim();
    const searchKey = toComparisonKey(searchTerm, false);

    // 1. Buscar coincidencia exacta por clave de comparación
    for (var i = 0; i < uniqueValues.length; i++) {
        var val = uniqueValues[i];
        if (toComparisonKey(val, false) === searchKey) {
            if (val !== searchTerm) {
                return { status: 'success', suggestion: val };
            } else {
                return { status: 'success', suggestion: null };
            }
        }
    }

    // 2. Buscar coincidencia aproximada usando Levenshtein
    let bestMatch = null;
    let minDistance = Infinity;
    const searchTermLower = searchTerm.toLowerCase();

    for (var i = 0; i < uniqueValues.length; i++) {
        var val = uniqueValues[i];
        var valLower = val.toLowerCase();
        if (valLower === searchTermLower) {
            return { status: 'success', suggestion: null };
        }

        const distance = levenshteinDistance(searchTermLower, valLower);
        if (distance < minDistance) {
            minDistance = distance;
            bestMatch = val;
        }
    }

    var maxDistance = searchTerm.length <= 3 ? 1 : 3;
    if (minDistance <= maxDistance && bestMatch.toLowerCase().indexOf(searchTermLower) === -1) {
        return { status: 'success', suggestion: bestMatch };
    }

    return { status: 'success', suggestion: null };
}


// ============================================================================
// FUNCIONES AUXILIARES
// ============================================================================

/**
 * Normaliza y valida un valor que se espera sea un ID de imagen de Google Drive.
 * Esta función es el GOBERNADOR del contrato de imágenes.
 * - Puede manejar un fileId limpio o una URL completa de Drive, extrayendo el ID.
 * - Devuelve null si el valor es inválido, está vacío o no es un string.
 * - Si LOG_INVALID_IDS es true, registra los valores inválidos en la consola de Apps Script.
 * - Agrega los valores inválidos a la lista `invalidImageIdsFound` para el modo diagnóstico.
 * @param {string} value - El valor original de la celda de la hoja de cálculo.
 * @returns {string|null} - El fileId limpio y validado, o null si es inválido.
 */
function normalizeAndValidateImageId(value) {
    if (!value || typeof value !== 'string' || value.trim() === '') {
        return null;
    }

    const originalValue = value;
    const trimmedValue = value.trim();

    // Expresión regular para extraer el ID de varias URLs de Google Drive.
    const idMatch = trimmedValue.match(/file\/d\/([a-zA-Z0-9_-]+)|id=([a-zA-Z0-9_-]+)|\/d\/([a-zA-Z0-9_-]+)/);

    if (idMatch) {
        const fileId = idMatch[1] || idMatch[2] || idMatch[3];
        if (fileId && fileId.length > 20) {
            return fileId; // ID extraído de URL es válido.
        }
    } else if (trimmedValue.length > 20 && !trimmedValue.includes('/') && !trimmedValue.includes(':')) {
        // Si no es una URL pero parece un ID, se asume que es un fileId limpio.
        return trimmedValue;
    }

    // Si no se pudo normalizar o validar, se considera inválido.
    invalidImageIdsFound.push(originalValue);

    return null;
}

function levenshteinDistance(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;

    const matrix = Array(b.length + 1).fill(null).map(() => Array(a.length + 1).fill(null));

    for (let i = 0; i <= a.length; i++) {
        matrix[0][i] = i;
    }
    for (let j = 0; j <= b.length; j++) {
        matrix[j][0] = j;
    }

    for (let j = 1; j <= b.length; j++) {
        for (let i = 1; i <= a.length; i++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[j][i] = Math.min(
                matrix[j][i - 1] + 1,          // deletion
                matrix[j - 1][i] + 1,          // insertion
                matrix[j - 1][i - 1] + cost    // substitution
            );
        }
    }

    return matrix[b.length][a.length];
}


/**
 * Normaliza cualquier formato de URL de YouTube a un formato de embed estable.
 * Soporta URLs cortas, de búsqueda, de canal y IDs directos.
 */
function normalizeYouTubeUrl(url) {
    if (typeof url !== "string") return null;
    const candidate = url.trim();
    const idPattern = /^[A-Za-z0-9_-]{11}$/;
    if (idPattern.test(candidate)) return "https://www.youtube.com/embed/" + candidate + "?enablejsapi=1";
    const parts = candidate.match(/^https:\/\/([^/?#]+)(\/[^?#]*)?(?:\?([^#]*))?(?:#.*)?$/i);
    if (!parts) return null;
    const authority = parts[1].toLowerCase();
    if (authority.includes("@") || authority.includes(":")) return null;
    const host = authority, path = parts[2] || "/", query = parts[3] || "";
    let videoId = "";
    if (host === "youtu.be") {
        const match = path.match(/^\/([A-Za-z0-9_-]{11})\/?$/);
        videoId = match ? match[1] : "";
    } else if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
        if (path === "/watch") {
            const ids = [];
            try {
                query.split("&").filter(Boolean).forEach(part => {
                    const pair = part.split("=");
                    const key = decodeURIComponent(pair.shift().replace(/\+/g, " "));
                    if (key === "v") ids.push(decodeURIComponent(pair.join("=").replace(/\+/g, " ")));
                });
            } catch (error) { return null; }
            if (ids.length !== 1) return null;
            videoId = ids[0];
        } else {
            const match = path.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/);
            videoId = match ? match[1] : "";
        }
    } else return null;
    if (!idPattern.test(videoId)) return null;
    return "https://www.youtube.com/embed/" + videoId + "?enablejsapi=1";
}

