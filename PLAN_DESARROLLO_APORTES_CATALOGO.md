# Plan de desarrollo — Aportes, imágenes y sincronización CATALOG

- Repositorio: infogpstech/GPSpedia
- Rama: GPSpedia2.6_work
- Rama protegida: GPSpedia2.2.5_work (no modificar)
- Fecha: 2026-12-14
- Documento rector: Proceso de desarollo.md
- Auditoría de origen: PLAN_AUDITORIA_APORTES_IMAGENES_CATALOGO.md
- Estado: implementación iniciada; no desplegar servicios.

## Objetivo
Reducir lecturas y trabajo repetido en el recorrido de aportes e imágenes, conservando la integridad de la información, la autoría, la idempotencia, la trazabilidad, la proyección física/proyectada y la sincronización incremental de los clientes.

## Reglas de ejecución
1. Auditar los archivos y funciones del alcance antes de modificarlos.
2. Registrar hallazgos en Auditoría.txt.
3. Conservar una referencia exacta del contenido original antes de editar.
4. Implementar únicamente cambios directamente relacionados con el hallazgo.
5. Verificar sintaxis y comportamiento mediante pruebas aisladas cuando sea posible.
6. Comparar el resultado con el original y revisar cada cambio.
7. Registrar objetivamente archivos y líneas en ChangesLogs.txt.
8. Actualizar Tareas.txt sin borrar el historial.
9. No modificar IndexedDB, zonas seguras, ramas protegidas ni servicios desplegados.
10. Si Code Review detecta cambios necesarios, reiniciar el ciclo de auditoría para los archivos afectados.

## Fases de desarrollo

### Fase 1 — Reducción de lecturas redundantes de encabezados y registros
- [x] Auditar readFeedbackLikeEventCounts_ en JS/Services/catalog.js.
- [x] Limitar la lectura de encabezados de FeedbackLikes a las 7 columnas máximas del contrato.
- [x] Probar los esquemas actuales (6 columnas) y heredado (7 columnas) con mocks aislados.
- [x] Revisar diff y registrar Code Review.
- [ ] Evaluar otros encabezados/lecturas solo después de auditar sus consumidores y contratos.

### Fase 2 — Snapshot canónico CATALOG
- [x] Auditar la resolución actual de deltas y la construcción de snapshots de Cortes; tutoriales, logos y Relay quedan identificados como trabajo separado.
- [x] Diseñar una resolución dirigida para Cortes que conserve el proyector completo, el contexto global ID/VIN y el snapshot físico del modal.
- [x] Implementar el snapshot dirigido para Cortes y retirar su reconstrucción global; tutoriales conserva temporalmente el flujo anterior.
- [x] Mantener reset/delete cuando el registro físico no sea recuperable.
- [x] Probar con mocks la equivalencia de Cortes, votos, aportes, snapshot físico, conflicto VIN, reset y delete.
- [x] Auditar los contratos de Tutorial, TutorialEditEvents y TutorialRenameEvents, incluidas las reglas de first-write-wins.
- [x] Implementar y probar snapshot dirigido de tutoriales sin alterar eventos de edición, renombrado, identidad legacy ni deduplicación.
- [x] No introducir caché granular sin invalidación confiable en todas las rutas de escritura.

### Fase 3 — Índices y referencias de imágenes
- [ ] Auditar lecturas de Cortes, AportesVehiculo e ImageUploadEvents.
- [ ] Identificar lecturas completas repetidas y consumidores reales.
- [ ] Optimizar índices por ejecución o paginación real sin retirar verificaciones de integridad.
- [ ] Mantener comprobación de referencias físicas y eventos durables.

### Fase 4 — Ruta suplementaria heredada
- [ ] Revisar telemetría/logs de uso de llamadas sin contributionOpIds.
- [ ] Mantener compatibilidad hasta contar con evidencia de que no existen clientes antiguos.
- [ ] Definir migración o retiro únicamente con evidencia y pruebas.

### Fase 5 — Integración y concurrencia
- [ ] Preparar pruebas aisladas para cargas interrumpidas, reintentos, reservas vencidas y dos operaciones concurrentes.
- [ ] Probar dos sesiones con snapshots previos y sincronización por delta.
- [ ] Probar reemplazo de imagen conservando URL/fileId.
- [ ] Verificar recuperación online/offline.
- [ ] La validación real con Drive/Sheets requiere entorno de pruebas autorizado; no se ejecutará contra producción desde esta tarea.

### Fase 6 — Telemetría y revisión final
- [ ] Distinguir métricas del navegador de operaciones internas backend.
- [ ] Correlacionar solicitudes lógicas, intentos HTTP y operaciones de servicio cuando la arquitectura lo permita.
- [ ] Code Review completo de cada conjunto de cambios.
- [ ] Actualizar checkpoint con cambios, límites y pendientes.
- [ ] No desplegar sin autorización expresa.

## Primera implementación seleccionada
Archivo: JS/Services/catalog.js
Función: readFeedbackLikeEventCounts_()
Cambio: leer exactamente 7 columnas de encabezados de FeedbackLikes. Los dos esquemas reconocidos tienen un máximo de 7 columnas; los datos continúan leyéndose en 6 o 7 columnas según el esquema detectado.
Motivo: eliminar lectura de encabezados que no se utilizan, sin alterar validación, datos ni conteos.

## Criterio de cierre
Cada fase se cerrará solo con diff revisado, pruebas disponibles registradas y documentación actualizada. Las pruebas no ejecutadas se marcarán explícitamente como pendientes. El cierre de la implementación del repositorio no equivale a despliegue o certificación de los servicios reales.


### Resultado parcial de Fase 2 — Cortes
Los deltas de Cortes ya no reconstruyen las colecciones ajenas. Se mantiene la lectura física completa de Cortes para conservar una vista coherente y el contexto global de VIN; FeedbackLikes y AportesVehiculo siguen leyéndose completos por sus validaciones y efectos sobre la proyección. Tutoriales es el siguiente subalcance de esta fase.


### Cierre de Fase 2 — Resolución de deltas
- PyS ya utilizaba un constructor dirigido por ID.
- Cortes utiliza buildCatalogCortesSnapshot_(); conserva lectura coherente de Cortes, contexto global ID/VIN, FeedbackLikes y AportesVehiculo, pero solo mapea el vehículo solicitado y mantiene __physicalSnapshot.
- Tutoriales utiliza buildCatalogTutorialSnapshot_(); conserva la primera fila física, todos los eventos de edición/renombrado y sus validaciones.
- Los deltas de estas colecciones ya no reconstruyen las colecciones ajenas. Las operaciones que publican reset global y las cargas iniciales siguen usando handleGetCatalogData() completo. LogosMarca y Relay no se transformaron en deltas; su comportamiento de reset permanece sin cambios.
- No se introdujo caché granular. La validación con Apps Script/Sheets/Drive reales sigue pendiente de un entorno de pruebas autorizado.


### T-003 — Resultado de auditoría inicial
Auditoría A-004 completada. Se prioriza eliminar las búsquedas repetidas de la columna token en reconcileImageUploadEventsForAdmin_(): una lectura de tokens por página y lectura de filas completas solo para los tokens solicitados. Las relecturas de WRITE tras anexos/Drive y las lecturas completas del ledger AportesVehiculo se conservan por validación concurrente y conflictos globales. No se añadirá un índice persistente sin invalidación verificable.


### T-003 — Cierre de auditoría e implementación
Se eliminó la repetición de TextFinder por token en la reconciliación ADMIN de ImageUploadEvents mediante una sola lectura de la columna token por lote y agrupación en memoria. Cortes y AportesVehiculo se mantienen sin índices persistentes: las lecturas identificadas conservan controles de duplicidad, orden global, conflictos y referencias de imagen; reutilizar snapshots entre escrituras o etapas concurrentes no sería seguro. Las relecturas de WRITE alrededor de Drive/anexos se mantienen como confirmaciones de estado.


### T-004 — Decisión sobre la ruta heredada
Auditoría A-005 completada. El cliente activo siempre envía contributionOpIds y la cola offline los exige. El backend conserva una ruta sin esos IDs que escribe directamente en Cortes, no registra eventos en AportesVehiculo y no ofrece la misma idempotencia; el código emite un Logger específico para detectar su uso. Se decide conservarla temporalmente: no hay acceso a logs productivos ni inventario de clientes para demostrar uso cero. No se habilita recuperación offline de snapshots antiguos sin IDs porque la repetición podría duplicar contenido. La retirada queda condicionada a evidencia de telemetría y política de versión mínima.


### T-005 — Diseño de pruebas de concurrencia y recuperación
Auditoría A-006 completada. Se probarán idempotencia por operationKey/token, lease activa, contenido distinto bajo la misma operationKey, recuperación después de crear archivo y antes de pending, conflicto de fileId y file_missing. Las pruebas se ejecutarán contra las funciones reales de WRITE cargadas en un harness con mocks; no equivalen a concurrencia real de Apps Script ni a pruebas con Drive/Sheets productivos.


### T-005 — Resultado de pruebas aisladas
La matriz de A-006 se ejecutó contra las funciones reales de JS/Services/write.js con servicios en memoria. Pasaron repetición idempotente, contenido distinto bajo la misma operationKey, lease activa, recuperación tras creación de archivo, conflicto de fileId, file_missing y repetición de linked sin duplicar evento. No hubo cambios de código. La concurrencia entre ejecuciones Apps Script reales y el entorno Drive/Sheets siguen pendientes de un entorno de pruebas autorizado; T-006 aborda sincronización y reemplazo de imagen.


### T-006 — Resultado de auditoría y bloqueo de decisión
Se confirmó que el flujo actual de ADMIN reemplaza una imagen creando un archivo nuevo y cambiando fileId/URL; ese camino activa comparación e invalidación y se sincroniza por BroadcastChannel/polling. El escenario de contenido cambiado con fileId constante no está soportado: el comparador no detecta cambios, no purga miniaturas y las claves IndexedDB/ObjectURL dependen solo de fileId/ancho. No existe API Drive in-place en el repositorio. La implementación queda detenida hasta decidir si se mantiene el reemplazo con ID nuevo o se desarrolla soporte in-place con versionado/hash de contenido y una API Drive autorizada. No se desplegó ni modificó código.


### T-007 — Auditoría de telemetría backend
A-008 detectó que el ID de transporte se pierde antes de doPostInternal_(), WRITE/FEEDBACK no tienen resumen general por operación y ADMIN/CATALOG ya tienen registros persistentes parciales. Se implementará un Logger JSON de una línea por POST en WRITE, FEEDBACK, ADMIN y CATALOG con ID de transporte por intento, ID lógico cuando exista, duración, resultado y código; sin payload ni PII y sin escrituras extra a Sheets.


### T-007 — Cierre de instrumentación backend
Se añadió un resumen Logger JSON por POST en WRITE, FEEDBACK, ADMIN y CATALOG. transportRequestId distingue intentos HTTP; logicalOperationId agrupa reintentos cuando el payload ya proporciona opId/operationId/requestId; AdminOperationAudit aporta eventId persistente. Sin PII, payload ni nuevas escrituras. Los GET de polling no se registran para evitar ruido. La verificación de Cloud Logs reales queda pendiente de despliegue autorizado.


### T-006 — Decisión final
Se conserva el reemplazo de imagen con archivo y fileId nuevos. No se implementa reemplazo in-place porque requiere versionado de contenido y nuevas invalidaciones sin aportar una mejora demostrada al tiempo de publicación. El camino actual ya detecta el nuevo ID y purga miniaturas.

### T-008 — Optimización de propagación entre sesiones
A-009 detectó un sondeo exitoso cada 5 s y backoff hasta 30 s para sesiones de otros usuarios/dispositivos; BroadcastChannel solo cubre el mismo origen/navegador. Se reducirá el sondeo exitoso a 3 s y el backoff máximo a 15 s, manteniendo Web Locks, pestañas ocultas fuera del sondeo, deltas y snapshots de recuperación. Se estima 40% menos de espera máxima y 67% más consultas de feed por sesión activa estable. Esta medida reduce el tiempo hasta que otros clientes reflejan el aporte, no el tiempo de ejecución de la escritura en WRITE.


### T-008 — Cierre de optimización de propagación
En JS/Frontend/auth.js se ajustaron solo las constantes de polling: 5 s → 3 s y backoff máximo 30 s → 15 s. Se mantiene Web Locks, visibilidad, conectividad, deltas y recuperación por snapshot. La espera máxima teórica entre sondeos exitosos baja 40%, a cambio de aprox. 67% más consultas GET de feed por sesión activa estable. Parser V8 y revisión estática aprobados. Medición real y monitoreo de cuotas quedan pendientes de despliegue autorizado.

### Estrategia de reemplazo de imágenes
Se mantiene la sustitución mediante archivo y fileId nuevos. El cambio de ID activa la invalidación de miniaturas existente; el reemplazo in-place con ID constante queda fuera de alcance.


### T-009 — Reducción de solicitud posterior a aporte suplementario
A-010 identificó que el cliente realizaba una consulta getVehicleProjection a CATALOG después de addSupplementaryInfo en WRITE, tanto en el envío normal como en recuperación. La consulta era diagnóstica y sus errores no condicionaban el resultado. Se eliminó el helper y ambas llamadas, conservando validaciones de respuesta WRITE, vehicleId, eventId/contributionOpIds, slotIndex, idempotencia y recuperación. Cambio en HTML/add_cortes.html; commit 1be16134c01d7d221712f645ce3c735fa8b157a2. Se reduce una solicitud HTTP a CATALOG por cada ejecución de esos flujos. Pruebas dinámicas y medición productiva pendientes; no se desplegó.


### T-010 — Reutilizar proyección física en la respuesta de publicación
A-011 identificó que CATALOG ya construye y persiste __physicalSnapshot durante la publicación de un delta nuevo de Cortes, pero el cliente descarta esa proyección y después solicita getVehicleProjection. Se propone devolver vehicleProjection solo en publicaciones nuevas de Cortes, propagarla por publishCatalogChangeAfterMutation_() y reutilizarla en refreshSelectedVehicleMatch() cuando el ID coincide. Las publicaciones duplicadas, recuperaciones y respuestas sin proyección conservarán el fallback HTTP para evitar usar snapshots potencialmente obsoletos. No se cambia el esquema del feed. Objetivo: eliminar una solicitud HTTP CATALOG por alta/actualización de corte en el flujo normal.


### T-010 — Cierre de implementación
Se implementó la reutilización de la proyección física en la respuesta de publicación nueva de Cortes. El formulario evita el GET getVehicleProjection cuando recibe una proyección con ID coincidente; duplicados, recuperaciones y respuestas sin proyección mantienen el fallback. Revisión estática registrada en CodeReview.txt. Pruebas dinámicas, medición productiva y validación en servicios reales pendientes. No se desplegó.


### T-011 — Reducir lectura repetida del contenido de Drive durante verificación
Auditoría A-012 detectó que verifyImageUploadFile_() obtenía dos veces el Blob del mismo archivo en una única verificación. Se modificó para obtenerlo una vez y reutilizarlo al extraer bytes para tamaño/SHA-256 y al calcular el token. No se retiró ninguna validación de integridad. Revisión estática PASS; pruebas dinámicas y medición real de Drive pendientes. Commit: 6c4877543734af2ae3163ecc261a0a30f70aad76.


### T-012 — Preparación paralela de imágenes en el formulario
La auditoría A-013 detectó que el formulario esperaba secuencialmente las conversiones Base64 de imagenVehiculo e imgCorte1 aunque son independientes. Se implementó Promise.all() para iniciar ambas lecturas antes de esperar. Se conservaron las reglas de «No recomendado», la caché WeakMap, las imágenes guardadas/restauradas, validaciones y payload. Revisión estática PASS; prueba en navegador y medición real pendientes. Commit: 52034d177a3659787fa1fde98282c8fb54292035.


### T-013 — Reutilización de carpeta para dos imágenes de una misma operación
A-014 detectó dos llamadas consecutivas a findOrCreateVehicleFolder() con el mismo folderInfo cuando una operación adjunta imagen del corte e imagen del vehículo. Se añadió una caché local de la carpeta dentro de handleAppendExistingVehicleCut_(). Las imágenes conservan operationKey, token, nombres y validaciones independientes. Revisión estática PASS; medición con Drive real pendiente. Commit: 5099254a1f929452672c385ed90e4aea4d4b4287.


### T-014 — Acotar la confirmación del append en ImageUploadEvents
A-015 encontró que appendImageUploadEvent_() buscaba el UUID del evento nuevo en toda la columna histórica. La búsqueda ahora cubre solo las filas agregadas entre la captura previa y la lectura posterior al flush, conservando la comprobación de exactamente una coincidencia y el fallo cerrado. Revisión estática PASS; prueba concurrente en Sheets y medición productiva pendientes. Commit: 01d07d65f323c7728ac9b60f4018d59e2f7c3e03.


### T-015 — Evitar lectura repetida de descripción en la búsqueda de archivos Drive
A-016 detectó que findExistingImageUpload() consultaba getDescription() para archivos ya localizados por nombre temporal y encontrados nuevamente en folder.getFiles(). Se implementó un Map por fileId para omitir esa segunda lectura. El recorrido completo se conserva para recuperar archivos renombrados por token; no se reemplaza por búsquedas indexadas. La deduplicación, el fallo cerrado ante múltiples coincidencias y la verificación final de integridad permanecen. Simulación aislada de cinco escenarios y revisión estática PASS. Drive/Sheets reales y medición productiva pendientes. Commit: b29f2160afec23af63584566774c265ed1cecf90.


### T-016 — Eliminar doble verificación del archivo recuperado
La revisión de WRITE y ADMIN encontró que findExistingImageUpload() verificaba el contenido del archivo y sus consumidores repetían inmediatamente la misma verificación. Se añadió verifyBeforeReturn opcional: la función conserva su verificación por defecto, pero los seis consumidores actuales la omiten internamente porque todos verifican explícitamente después de recuperarla. Se actualizaron ambas definiciones globales; la versión ADMIN también adopta la búsqueda por Map/fileId de T-015. No se retira ninguna comprobación de integridad. Revisión estática PASS; validación con Drive/Sheets reales y medición productiva pendientes. No desplegado.


### T-017 — Agrupar lecturas de filas coincidentes en ImageUploadEvents
En la reconciliación ADMIN, groupImageUploadEventsByTokensForAdmin_() leía la columna de tokens en bloque y después recuperaba cada fila coincidente con una llamada individual. Se cambió para ordenar las filas coincidentes y leerlas en bloques contiguos, reconstruyendo el agrupamiento por token sin cambiar la coincidencia exacta ni los datos utilizados. Esto reduce llamadas cuando hay eventos consecutivos del mismo lote; si las filas están muy dispersas, el ahorro puede ser pequeño. Simulación aislada de cuatro escenarios y revisión estática PASS. Sheets/Apps Script reales y medición productiva pendientes. Commit: 140a351a9560bad0a42875585dbc388103d69d70.


### T-018 — Acotar el ancho del mapa de referencias de imágenes ADMIN
getImageUploadReferenceMap_() recorría correctamente todo el historial de Cortes, pero leía hasta getLastColumn() aunque solo usa ocho columnas de imágenes. Se limitó el ancho de lectura a la última columna realmente necesaria, sin reducir filas ni campos. También se trasladó fuera del bucle el Set fijo de campos de imagen de aportes y se capturaron una sola vez sus límites de hoja. Se conserva el historial completo y no se añade caché para evitar referencias desactualizadas. Simulación de equivalencia PASS en cuatro escenarios y revisión estática PASS; pruebas reales y medición productiva pendientes. Commit: f5ae3f33fe7f239418232be46d307ba2a99a6747.


### T-019 — Acotar confirmación del append de ImageUploadEvents en ADMIN
El helper ADMIN verificaba cada nuevo UUID buscando en todo el historial. Se alineó con WRITE y T-014: captura la última fila antes del append, ejecuta flush y busca el UUID solo en las filas nuevas hasta la última fila observada. Se conserva la coincidencia exacta y el requisito de una única coincidencia, incluyendo filas anexadas concurrentemente en la ventana. Simulación aislada de cinco escenarios y revisión estática PASS; pruebas reales y medición productiva pendientes. Commit: 6814a26f61f6484aff6082bcc0b9ff4a2e55f31a.
