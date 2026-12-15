# Plan de desarrollo — Aportes, imágenes y sincronización CATALOG

- Repositorio: infogpstech/GPSpedia
- Rama: GPSpedia2.6_work
- Rama protegida: GPSpedia2.2.5_work (no modificar)
- Fecha: 2026-12-14
- Documento rector: Proceso de desarollo.md
- Auditoría de origen: PLAN_AUDITORIA_APORTES_IMAGENES_CATALOGO.md
- Estado: implementación iniciada; no desplegar servicios.

## Objetivo
Reducir el tiempo de respuesta percibido y real en cuatro recorridos concretos: (1) carga y reemplazo de imágenes; (2) actualización de información desde los formularios de `HTML/add_cortes.html`; (3) aportes ejecutados desde el botón «+» del modal de detalle; y (4) edición dentro del modal para el rol Desarrollador.

El catálogo debe reflejar cada cambio confirmado mediante actualizaciones incrementales de los registros afectados, sin recargar, reiniciar ni borrar el caché completo. Se conservarán la integridad de datos, autoría, validaciones, idempotencia, recuperación offline, concurrencia, trazabilidad, proyección física/proyectada y compatibilidad de los contratos existentes.

## Alcance exclusivo de esta auditoría
La auditoría de rendimiento y las nuevas implementaciones de este plan se limitan a:
- El ciclo completo de carga/reemplazo de imágenes, desde la selección/preparación del archivo hasta su persistencia, publicación y visualización.
- Los formularios de actualización de información en `HTML/add_cortes.html`.
- Las operaciones de aporte del botón «+» en el modal de detalle.
- La edición in-modal habilitada para el rol Desarrollador.

No se abrirán auditorías generales de otras áreas ni se optimizarán rutas ajenas a estos cuatro flujos. Si una dependencia compartida debe revisarse porque participa directamente en uno de ellos, la revisión se limitará a las funciones, contratos y efectos que esos recorridos consumen.

## Reglas de ejecución y seguridad
1. Auditar función por función los recorridos exactos del alcance antes de cambiar cada archivo y registrar/actualizar el hallazgo correspondiente en `Auditoría.txt`.
2. Conservar una referencia exacta del contenido original antes de editar.
3. Medir y separar, cuando sea posible, el tiempo de preparación en navegador, solicitudes HTTP, procesamiento backend, Drive/Sheets, publicación CATALOG y aplicación visual del delta.
4. Reutilizar respuestas, proyecciones, IDs, carpetas, archivos y resultados ya obtenidos durante la misma operación, siempre que correspondan al mismo registro y versión confirmada.
5. Ejecutar en paralelo únicamente operaciones independientes. No paralelizar pasos con dependencias de estado, escrituras sobre el mismo registro, reservas/leases, confirmaciones ni transiciones del journal.
6. Eliminar solicitudes redundantes solo cuando la respuesta anterior sea autoritativa y cubra exactamente la validación o dato que se pretendía volver a consultar. Mantener fallbacks cuando la respuesta no incluya evidencia suficiente.
7. Priorizar deltas dirigidos y actualización del elemento afectado. No reconstruir el catálogo completo ni invalidar todo el caché para propagar un cambio individual.
8. No retirar comprobaciones de MIME, tamaño, hash, token, carpeta, permisos, unicidad, capacidad, sesión, autoría, idempotencia, concurrencia, confirmación física ni recuperación.
9. No reutilizar snapshots entre operaciones distintas ni almacenar índices/cachés persistentes sin estrategia de invalidación demostrable.
10. Verificar sintaxis, pruebas aisladas, comparación contra el original, diff y Code Review; registrar límites de evidencia y mediciones no disponibles.
11. Actualizar `ChangesLogs.txt`, `Tareas.txt` y `checkpoint.md` conforme se completen cambios. No crear otro archivo de plan ni otro archivo de auditoría.
12. No modificar la rama protegida ni desplegar servicios sin autorización expresa.

## Hallazgos y decisiones técnicas que guían el nuevo plan
- Ya se ejecutaron optimizaciones puntuales de preparación paralela de imágenes, reutilización de carpeta, reutilización de Blob, eliminación de doble verificación, reducción de lecturas del journal y reutilización de proyección física en respuestas de publicación. Deben tratarse como base existente y no repetirse.
- `HTML/add_cortes.html` ya elimina una consulta `getVehicleProjection` posterior a `addSupplementaryInfo`; y para nuevas publicaciones de Cortes reutiliza la proyección física devuelta por CATALOG. Los casos de duplicado, recuperación o ausencia de proyección conservan fallback.
- Los aportes del botón «+» conservan almacenamiento/recuperación idempotente y el refresco del catálogo se ejecuta en segundo plano después de la confirmación de WRITE. No se debe volver a bloquear la respuesta del formulario esperando un refresco global.
- El feed CATALOG ya usa deltas dirigidos para Cortes y Tutoriales y el polling exitoso fue reducido a 3 segundos. El siguiente avance debe reducir trabajo y solicitudes por operación, no aumentar el sondeo indiscriminadamente.
- No hay mediciones productivas de latencia ni pruebas contra Drive/Sheets reales en los registros consultados. Por tanto, las mejoras anteriores son reducciones verificadas de trabajo/llamadas en código o simulaciones, no promesas de milisegundos ahorrados.
- La estrategia de sustitución de imagen seguirá creando un archivo con fileId/URL nuevos. No se implementará reemplazo in-place con ID constante ni una invalidación general del caché.

## Nuevo plan de implementación

### Fase 1 — Medición por etapas y mapa de solicitudes (T-020)
- [x] Auditar los cuatro recorridos y dibujar la secuencia real de llamadas, dependencias y respuestas utilizadas.
- [x] Identificar solicitudes duplicadas, lecturas repetidas, esperas secuenciales evitables y trabajo de interfaz que bloquea la confirmación.
- [ ] Añadir medición ligera por etapa en navegador y correlacionarla con la telemetría POST ya existente, sin registrar payloads ni datos personales.
- [ ] Separar duración total percibida, tiempo de red, procesamiento backend, operaciones Drive/Sheets, publicación y aplicación del cambio en UI.
- [ ] Establecer una línea base reproducible; si no hay entorno real, declarar las mediciones como pendientes y no inventar resultados.

### Registro parcial de T-020 — auditoría estática inicial (2026-12-14)
- [x] Revisar el flujo del botón «+» del modal y su publicación incremental: se encontró una descarga posterior de `getCatalogData(forceRefresh:true)` aunque WRITE/CATALOG puede devolver `catalogVehicleProjection`.
- [x] Revisar la edición in-modal de Desarrollador: `updateVehicleField` devuelve confirmación de materialización física y eventId, pero el frontend ejecuta después otro `getVehicleProjection`.
- [x] Revisar publicación ADMIN: `updateVehicleField` y `uploadAdminImage` disparan reset wildcard del feed, no delta dirigido.
- [x] Revisar preparación de imágenes Stage 3: dos lecturas FileReader independientes se esperan secuencialmente; Stage 2 ya usa Promise.all().
- [x] Revisar cargas Drive backend: se mantienen secuenciales y no se considera seguro convertir APIs síncronas de Apps Script en Promise.all() sin protocolo staged.
- [x] Revisar costo del snapshot CATALOG: la proyección dirigida del registro todavía lee Cortes y AportesVehiculo globales para preservar ID/VIN y validaciones.
- [x] Confirmar instrumentación existente: duración/bytes por acción en navegador y telemetría POST backend; no existe desglose completo por etapa ni medición productiva.
- [ ] Añadir medición segmentada y línea base reproducible en entorno de pruebas autorizado.
- [x] Completar análisis de las rutas de recuperación de imágenes y variaciones de concurrencia antes de cerrar T-020.
- Registro detallado: Auditoría.txt, entrada A-018.
- Estado: auditoría estática inicial registrada; T-020 continúa en curso. No se modificó código ni se desplegó.

### Fase 2 — Optimización del ciclo de imágenes (T-021)
- [x] Auditar selección, conversión, preparación, carga, recuperación, verificación, almacenamiento, publicación y renderizado.
- [x] Reutilizar resultados de preparación y metadatos dentro de la misma operación; aprovechar paralelismo para archivos independientes y operaciones previas que no dependan del resultado de otra.
- [x] Comprobar si la carga de dos imágenes independientes puede solaparse sin competir por una reserva, carpeta o transición de estado compartida.
- [x] Evitar consultas repetidas a Drive/Sheets cuando la misma operación ya dispone de un resultado validado y vigente.
- [x] Separar la confirmación de la escritura del trabajo visual posterior, sin informar éxito antes de que la persistencia requerida esté confirmada.
- [x] Mantener verificación integral de cada archivo, recuperación de cargas interrumpidas, detección de duplicados y manejo de conflictos.
- [x] T-021.1: reutilizar el mismo Blob dentro de `JS/Services/admin.js` `verifyImageUploadFile_()` para calcular hash y token; evitar una segunda llamada remota `file.getBlob()` sin retirar verificaciones.
- Estado T-021.1: implementado y revisado estáticamente; simulación aislada PASS. Queda pendiente continuar la auditoría del resto del ciclo de imágenes, medición productiva y validación real de Drive/Sheets.

### Fase 3 — Formularios add_cortes.html y botón «+» del modal (T-022)
- [x] Auditar los formularios y sus rutas normal, error, reintento y recuperación offline.
- [x] Reutilizar en la respuesta de WRITE los datos/proyecciones que el cliente solicita inmediatamente después, siempre que la respuesta sea autoritativa y corresponda al registro actualizado.
- [x] Agrupar solicitudes independientes o ejecutarlas en paralelo cuando no exista dependencia entre sus resultados; evitar llamadas secuenciales de solo lectura que puedan concurrir.
- [x] Mantener una única operación lógica idempotente para cada aporte; no dividir escrituras dependientes ni permitir duplicados por reintentos.
- [x] Mostrar confirmación tras la persistencia requerida y continuar en segundo plano con trabajo no crítico para la respuesta, como la propagación visual.
- [x] Actualizar la ficha afectada con el delta/proyección confirmada, sin refrescar el catálogo completo.
- [x] T-022.2: las conversiones FileReader de `imgCableAlimen` e `imgApertura` en Stage 3 se inician juntas con `Promise.all()`; se conservan la caché WeakMap, las validaciones y el mapeo de cada resultado al mismo campo del payload.
- Estado T-022.2: implementación y simulación aislada PASS; pruebas de navegador/dispositivo pendientes.

### Fase 4 — Edición in-modal del rol Desarrollador (T-023)
- [x] Auditar el flujo de edición de campos e imágenes, confirmación ADMIN, materialización en Cortes y publicación CATALOG.
- [x] Reutilizar la respuesta ADMIN y la proyección física/materializada cuando incluyan el valor y la versión/evento que acaba de confirmarse.
- [x] T-023.1: para campos ordinarios, reutilizar la respuesta ADMIN únicamente si `materializedInCortes=true`, `projectionVerification=verified_backend`, `eventId=currentSourceEventId`, `currentValue` existe y coincide con el valor solicitado. VIN e imágenes conservan GET dirigido.
- Estado T-023.1: implementación, revisión estática y simulación aislada PASS; validación real de ADMIN/Sheets pendiente.
- [x] Eliminar GET posteriores que repitan una confirmación ya autoritativa; mantener fallback dirigido cuando la respuesta no pueda demostrar el estado físico.
- [x] Paralelizar únicamente preparación de archivos y lecturas independientes; serializar las escrituras que compiten por el mismo vehículo/campo.
- [x] T-023.2: en la reconciliación previa al descarte de cambios, consultar en paralelo el journal ADMIN/Drive (`getAdminImageUploadStatus`) y la fila física CATALOG/Cortes (`getVehicleProjection`). Son lecturas independientes; la validación de ID, estado del journal, integridad del archivo, sesión y reintento permanece sin cambios.
- Estado T-023.2: implementado y revisado estáticamente; simulación aislada PASS. No se paralizaron escrituras ni decisiones de reconciliación. Pruebas reales Apps Script/Drive/Sheets pendientes.
- [x] T-023.3: habilitar reutilización de la respuesta ADMIN para VIN solo cuando la materialización física está confirmada, eventId/currentSourceEventId coinciden y el valor normalizado coincide exactamente. El validador especializado de VIN en backend permanece intacto; entradas no equivalentes mantienen GET dirigido.
- Estado T-023.3: revisión estática y simulación aislada PASS; pruebas reales de ADMIN/Sheets pendientes.
- [x] T-023.4: al confirmar un reemplazo de imagen, propagar el mismo `currentSourceEventId/eventId` junto con la URL en `catalogData.cortes`, `cortesPhysical`, `originalItemBackup` y `editedItemBuffer`. Si no existe un eventId autoritativo (p. ej. reconciliación de cancelación), conservar el anterior.
- Estado T-023.4: implementación, diff estático y simulación aislada PASS; IndexedDB/navegador real pendientes.
- [x] T-023.5: aplicar el campo confirmado a `catalogData.cortes` y `catalogData.cortesPhysical` en una sola actualización de estado, conservando `contributionSources.eventId`; la ficha permanece abierta y no se reconstruyen las colecciones.
- Estado T-023.5: revisión estática y simulación aislada PASS; navegador real y sincronización entre sesiones pendientes. No desplegado.

### Fase 5 — Propagación incremental y caché del catálogo (T-024)
- [x] Auditar cómo cada uno de los cuatro flujos publica un cambio y cómo las sesiones lo reciben y aplican.
- [x] Asegurar que cada mutación publique un delta mínimo con identidad del registro, campos modificados y versión/eventId suficiente para descartar eventos antiguos.
- [x] Reutilizar el snapshot/proyección calculado durante la escritura/publicación; no reconstruirlo otra vez en el cliente ni ejecutar una segunda lectura si ya fue devuelto.
- [x] Aplicar el delta sobre el estado en memoria y actualizar únicamente la ficha/tarjeta/imagen afectada; preservar ordenamientos y contadores derivados que sí cambien.
- [x] Mantener el snapshot completo solo para carga inicial, recuperación de secuencia perdida o reset explícito; no usarlo para cada actualización individual.
- [x] Revisar invalidación de miniaturas por fileId/URL nuevos y evitar reutilización de recursos visuales obsoletos.
- [x] Mantener BroadcastChannel/Web Locks/polling y backoff existentes; evaluar mejoras de propagación con medición, sin generar consultas excesivas.

### Fase 6 — Pruebas comparativas, revisión y cierre (T-025)
- [ ] Probar cada recorrido normal, error, reintento, doble envío, operación concurrente y recuperación offline.
- [ ] Verificar que el catálogo de otra sesión recibe el delta sin recarga manual, borrado de caché ni reinicio.
- [ ] Comparar solicitudes HTTP, lecturas/escrituras Drive/Sheets, tiempo por etapa y tiempo total antes/después.
- [ ] Verificar integridad de autoría, contenido, imágenes, IDs, orden, conteos, proyección física y estado del modal.
- [ ] Revisar cada diff y ejecutar Code Review; corregir cualquier hallazgo mediante el ciclo de auditoría correspondiente.
- [ ] Registrar resultados reales y límites de prueba; actualizar checkpoint. No desplegar sin autorización.

## Criterios de priorización
1. Primero eliminar una solicitud o lectura duplicada cuya respuesta ya exista y sea válida.
2. Después solapar preparación o lecturas realmente independientes.
3. Luego reducir el tamaño/alcance del dato procesado mediante deltas dirigidos y lecturas acotadas.
4. Finalmente evaluar mecanismos de propagación más rápidos solo si la medición muestra que el polling actual es el cuello de botella.
5. No introducir paralelismo si aumenta el riesgo de carreras, duplicados, escritura fuera de orden o consumo de cuotas.

## Primera implementación histórica (T-001)
Esta selección corresponde al inicio del plan anterior y se conserva como historial; las siguientes tareas activas se rigen por el alcance exclusivo y las fases T-020 a T-025 definidos arriba.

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


### Plan de implementación inmediata — T-022.1: refresco incremental del botón «+» (2026-12-14)

**Objetivo:** eliminar la descarga y reconstrucción completa de CATALOG que actualmente se dispara después de guardar un aporte desde el botón «+» del modal, cuando la respuesta de WRITE/CATALOG ya contiene `catalogVehicleProjection` válida para el mismo vehículo.

**Archivos principales previstos:**
- `JS/Frontend/ui.js`: `completeVehicleExpansionSave_()`, `refreshVehicleDetailAfterExpansion_()` y helpers de estado/renderizado del detalle.
- `JS/Frontend/api-config.js`: contrato y propagación de `catalogVehicleProjection` desde la respuesta de WRITE/CATALOG.
- Pruebas/harness existentes que cubran el estado local del catálogo y la actualización del detalle.

**Secuencia de implementación:**
1. Volver a leer las funciones y consumidores exactos en la versión actual de la rama; identificar la forma completa de `catalogData`, las claves de identidad, los campos derivados y los efectos de renderizado.
2. Definir una validación estricta de la proyección recibida: respuesta confirmada, objeto utilizable, colección Cortes, ID canónico no vacío y coincidencia exacta con el vehículo del modal. Rechazar proyecciones ausentes, parciales o de otro registro.
3. Incorporar la proyección sobre el registro correspondiente del estado local, sin reemplazar el catálogo completo. Preservar las demás colecciones, vehículos, metadatos de sincronización y propiedades locales que no estén representadas por la proyección física.
4. Recalcular únicamente los derivados que dependan de los campos actualizados y actualizar/renderizar el detalle abierto sin cerrar ni reabrir el modal. Evitar insertar un duplicado si el ID ya existe y no modificar el orden salvo que los criterios de ordenamiento hayan cambiado.
5. Si la proyección no existe, no coincide, falla la validación o la publicación CATALOG queda pendiente, ejecutar el fallback dirigido `getVehicleProjection` para el mismo ID. No usar `getCatalogData(forceRefresh:true)` como fallback ordinario.
6. Reservar la descarga completa de `getCatalogData` exclusivamente para una señal verificable de recuperación global: secuencia perdida, reset explícito, identidad irresoluble o estado local que no pueda reconciliarse con seguridad.
7. Revisar carreras con el feed/polling: una proyección o evento más antiguo no debe sobrescribir una versión posterior. Respetar eventId/versión/secuencia cuando estén disponibles; si no se puede demostrar el orden, conservar el mecanismo de reconciliación existente.
8. Ejecutar pruebas aisladas y revisión del diff antes de cerrar la tarea; registrar de forma explícita los escenarios que no puedan reproducirse fuera de Apps Script.

**Matriz mínima de pruebas/aceptación:**
- Proyección válida del mismo ID: se actualiza el vehículo y no se llama a `getCatalogData`.
- Proyección ausente, inválida o de ID distinto: se realiza únicamente `getVehicleProjection` dirigido.
- Publicación pendiente/error: se conserva el estado de sincronización y se ejecuta la recuperación dirigida sin declarar una confirmación no recibida.
- Otros vehículos y colecciones permanecen intactos; no aparecen IDs duplicados.
- El modal permanece abierto y muestra los campos/imágenes confirmados; se conservan campos locales y derivados no incluidos en la proyección.
- Evento antiguo que llega después de uno nuevo: no revierte el dato más reciente.
- Reset/secuencia perdida real: se conserva la ruta de recuperación completa existente.

**Fuera de alcance:** modificar el backend de carga Drive, cambiar el esquema del feed, introducir caché persistente, acelerar polling, alterar otras pantallas o desplegar servicios.

**Criterio de cierre:** diff limitado y revisado; pruebas de cada rama disponibles; conteo de solicitudes antes/después documentado (objetivo: eliminar un GET completo en el camino normal y no sustituirlo por otro GET cuando la proyección sea válida); fallback dirigido probado; checkpoint actualizado. La medición productiva y la validación con servicios reales se declararán pendientes si no se ejecutan.

**Estado de T-022.1:** implementación realizada en `JS/Frontend/ui.js`. La respuesta `catalogVehicleProjection` se valida por ID y se aplica exclusivamente a `catalogData.cortesPhysical`, porque el contrato entrega la fila física del modal y no la proyección general enriquecida. Si falta, no coincide o la publicación queda pendiente, se usa `getVehicleProjection` dirigido. Se eliminó `getCatalogData(forceRefresh:true)` de este refresco. La colección `cortes`, los demás datos y metadatos locales se preservan para que el feed CATALOG aplique su delta general. Revisión estática del diff y simulación aislada de siete escenarios PASS. Pendientes: navegador real, servicios Apps Script/Sheets, carreras entre sesiones y medición productiva. No desplegado. Commit de implementación: `c2e84ca5d34aa2657690a9184ed574c29f52a5f5`; ajuste de compatibilidad del consumidor de aprobación de vídeo: `0ea962c98a9a320a43e26dbf6920d7600d1f87b2`; ajuste final de validación/compatibilidad: `870ee3084c003bff5f3114abf13da16b09ddd3d7`.


### T-024.3 — Persistencia incremental de IndexedDB y CacheStorage (A-036)
**Estado:** IMPLEMENTACIÓN Y PRUEBAS LOCALES AISLADAS COMPLETADAS; pruebas de navegador real pendientes.
**Objetivo:** evitar serializar y escribir las cuatro colecciones completas en cada delta pequeño, sin perder atomicidad del cursor, compatibilidad offline ni recuperación.
**Diseño:** mantener DB_VERSION y object store catalog; introducir claves por generación para cortes, tutoriales, relay, logos y cortesPhysical, junto con manifiesto activo. En una transacción IndexedDB, leer generación vigente, comparar colecciones, escribir únicamente las modificadas y publicar manifiesto/cursor juntos. Mantener lectura heredada de current/syncCursor.
En CacheStorage, almacenar entradas inmutables por generación y publicar el manifiesto al final. Validar que todas las colecciones existan antes de aceptar generación; conservar lectura del JSON heredado. Mantener saveCatalog() como snapshot completo sin cursor, saveCatalogCursor() como actualización exclusiva del cursor y getCatalog()/getCatalogSyncState() como contratos compatibles.
Un reset, generación incompleta, manifiesto inválido o divergencia conserva recuperación por snapshot completo. Limpiar generaciones anteriores solo después de publicar la nueva. PyS-only no reescribe colecciones; Cortes debe persistir cortesPhysical cuando esté presente.
**Pruebas de aceptación pendientes:** migración heredada; lectura en ambos almacenes; cambios por colección; Cortes+cortesPhysical; cursor nulo/válido; PyS-only; interrupción antes del manifiesto; manifiesto incompleto/corrupto; fallback sin IndexedDB; escrituras concurrentes; limpieza de generaciones.
**Respaldos exactos:** offline.js 1595785958edb137317c7ccef721553df99ebc1d; auth.js 1d8a59224806825e0c76dfa1831cf403eda449c4.
**Límite:** no cambiar feed backend, esquema de eventos, BroadcastChannel, polling ni desplegar servicios.
- **Implementación parcial:** JS/Frontend/offline.js incorpora manifiesto por generación y persistencia selectiva para IndexedDB y CacheStorage. El contrato público consumido por auth.js se conserva. Comparación estática limitada al archivo previsto; delimitadores balanceados. La limpieza de generaciones antiguas y las pruebas reales de navegador/almacenamiento siguen pendientes. No desplegado.

- **Pruebas locales 2026-12-14:** parser V8 PASS para offline.js y módulos directos; IndexedDB/CacheStorage simulados PASS para migración, escritura selectiva, cursor, recuperación de extras, lectura heredada, concurrencia serializada e interrupción antes del manifiesto. Se corrigieron los defectos descubiertos. No existe pipeline de build; index.html usa módulos ES nativos. Pendientes pruebas en navegador real, multi-pestaña y limpieza segura de generaciones.


### T-024.3.1 — Purga transaccional de generaciones huérfanas en IndexedDB (A-038)
**Objetivo:** evitar acumulación indefinida de claves de generaciones antiguas en el object store catalog sin comprometer lecturas concurrentes ni recuperación.
**Alcance:** exclusivamente JS/Frontend/offline.js. Al completar persistCatalogGenerationInStore_(), construir el conjunto de claves referenciadas por el manifiesto final (cortes, tutoriales, relay, logos, cortesPhysical opcional y extrasGeneration) y solicitar getAllKeys() dentro de la misma transacción readwrite. Eliminar solo claves con prefijo exacto catalog:v2:data: que no pertenezcan al conjunto activo. No tocar current, syncCursor ni otras claves.
**Seguridad:** la publicación del manifiesto y la purga pertenecen a la misma transacción IDB; si getAllKeys() falla, el manifiesto no es válido o no puede construirse el conjunto activo, abortar la transacción en lugar de borrar parcialmente. No ejecutar purga desde saveCatalogCursor(). Las lecturas IDB obtienen manifiesto y colecciones en una sola transacción readonly, por lo que la exclusión transaccional protege sus referencias.
**CacheStorage:** no purgar generaciones en esta subtarea. El manifiesto y las entradas se leen mediante operaciones asíncronas separadas y no existe lease cross-tab; eliminar una entrada antigua podría interferir con una lectura iniciada antes de publicar el nuevo manifiesto. Se conserva el histórico de entradas hasta diseñar un protocolo seguro.
**Aceptación:** solo permanecen claves de datos referenciadas por el manifiesto activo; se preservan todas las colecciones, cortesPhysical y extras activos; se eliminan huérfanas de escrituras anteriores/interrumpidas; se mantienen current/syncCursor y claves ajenas; saveCatalogCursor() no purga; fallo de enumeración aborta sin publicar manifiesto/cursor ni borrar datos. Revisión del diff contra respaldo exacto y parser V8. Las pruebas nativas del navegador y multi-pestaña se reservan para despliegue.
**Respaldo:** offline.js SHA 7ae2eb3c6085c23255db2a616eb106c39b402e00.
**Estado:** plan registrado; implementación pendiente.


**Resultado T-024.3.1 / A-038:** implementación completada en JS/Frontend/offline.js. La purga de claves huérfanas se ejecuta dentro de la misma transacción readwrite que publica manifiesto y cursor; retiene todas las claves referenciadas por las colecciones, cortesPhysical y extras activos, y solo elimina claves con el prefijo versionado que quedaron sin referencia. Si falla la enumeración o el manifiesto no valida, se aborta la transacción. saveCatalogCursor() no realiza limpieza. CacheStorage mantiene generaciones históricas deliberadamente hasta disponer de un mecanismo cross-tab que permita demostrar que no hay lecturas en curso. Parser V8 y simulación aislada del helper PASS; IndexedDB nativo, navegador y multi-pestaña se comprobarán durante despliegue. Respaldo comparado: 7ae2eb3c6085c23255db2a616eb106c39b402e00. No desplegado.


### T-023.6 — Corregir limpieza local de reemplazo de imagen cancelado (A-039)
**Objetivo:** permitir que la reconciliación de una operación de imagen confirmada como cancelada finalice sin ReferenceError y sin asignar una versión de campo que no existe.
**Archivo:** JS/Frontend/ui.js. En removePendingAdminImageUploadConfirmed_(), retirar la asignación a adminModalFieldVersions que referencia currentImageUrl y response.eventId inexistentes en ese ámbito. El baseline con URL físico ya fue persistido por commitAdminImageReplacementBaseline_() antes de llamar al helper.
**Regla de versión:** una cancelación no genera un nuevo evento de campo. No inferir un eventId desde la respuesta del journal (handleGetAdminImageUploadStatus devuelve currentSourceEventId vacío deliberadamente). Conservar la versión esperada que ya tiene el modal; si la fila física cambió, el siguiente compare-and-set debe detectar el conflicto y no sobrescribirlo.
**Fuera de alcance:** modificar backend, respuesta del journal, carga de imagen normal, estado de Drive, política de reintentos o la eliminación idempotente por propietario/opId.
**Aceptación:** cancelación confirmada actualiza baseline y elimina la operación local; el helper no lanza ReferenceError; conserva adminModalFieldVersions; si la limpieza IDB falla se mantiene el comportamiento actual de relectura/reintento; las demás ramas linked/not_found/requires_review no cambian. Parser V8, simulación aislada y diff contra respaldo.
**Respaldo:** ui.js SHA 0354be48e0efd5265571c10b53e65d08fc322822.
**Estado:** auditoría y respaldo completados; implementación pendiente.


**Resultado T-023.6 / A-039:** completado en JS/Frontend/ui.js. removePendingAdminImageUploadConfirmed_() ya no intenta usar currentImageUrl ni response.eventId fuera de ámbito, evitando el ReferenceError en la rama de cancelación confirmada. Se conserva adminModalFieldVersions porque la cancelación no crea un evento nuevo; commitAdminImageReplacementBaseline_() ya guardó la URL física antes de la limpieza. La verificación de sesión y el fallback de eliminación IndexedDB permanecen intactos. Parser V8 y simulaciones aisladas de eliminación directa/fallback PASS; validación nativa reservada para despliegue. Respaldo comparado: 0354be48e0efd5265571c10b53e65d08fc322822. No desplegado.


### T-023.7 — Reutilizar proyección física al reconciliar varias imágenes pendientes (A-040)
**Objetivo:** evitar una consulta CATALOG repetida por cada reemplazo pendiente del mismo vehículo y reducir rondas secuenciales al reconciliar antes de descartar cambios.
**Archivo:** JS/Frontend/ui.js, resolvePendingAdminImageOperationsBeforeDiscard_(). Todas las operaciones ya están filtradas por el mismo ownerVehicleKey (propietario/vehículo) y usan campos distintos.
**Implementación:** si no hay operaciones, salir sin consultas. En otro caso, solicitar una sola getVehicleProjection para el vehículo y lanzar en paralelo getAdminImageUploadStatus para cada opId. Capturar fulfillment/rejection de cada journal sin rechazar anticipadamente el lote; procesar los resultados en el orden original y detenerse al llegar al primer error, como en el flujo actual. Mantener submitAdminImageUploadOperation(), commitAdminImageReplacementBaseline_() y la eliminación local estrictamente secuenciales.
**Seguridad:** no paralelizar escrituras; mantener las comprobaciones de sesión posteriores a las lecturas y por operación; una falla de proyección detiene el lote antes de cambios. La escritura de imágenes mantiene compare-and-set para detectar versiones concurrentes.
**Aceptación:** cero operaciones = cero llamadas; una operación = una proyección y un estado de journal; N operaciones = una proyección y N estados de journal concurrentes; resultados procesados en orden original; error en una operación posterior no impide completar las anteriores; no se limpian operaciones posteriores al error; escrituras y baselines siguen secuenciales.
**Respaldo:** ui.js SHA 32f735acf25a21039a29b527def1042d2468426f.
**Estado:** auditoría y respaldo completados; implementación pendiente.


**Resultado T-023.7 / A-040:** completado en JS/Frontend/ui.js. La reconciliación de operaciones de imagen pendientes consulta una sola vez la fila física del vehículo y ejecuta en paralelo las consultas de journal independientes por opId. Los resultados se procesan en el orden original; errores posteriores no impiden completar las operaciones anteriores, y las operaciones posteriores al error permanecen pendientes. Las escrituras, actualizaciones de baseline y limpiezas siguen secuenciales. Simulaciones aisladas PASS para cero, una/múltiples operaciones y fallo intermedio; parser V8 PASS. Validación de navegador/Apps Script real reservada para despliegue. Respaldo comparado: 32f735acf25a21039a29b527def1042d2468426f. No desplegado.


### T-023.8 — Usar proyección física dirigida al iniciar el descarte (A-041)
**Objetivo:** evitar descargar el catálogo completo para identificar los campos editables que deben restaurarse en un solo vehículo.
**Archivo:** JS/Frontend/ui.js, rama !saveChanges de exitModalEditMode(). El backup se crea desde activeItem de cortesPhysical; por tanto, la comparación debe usar la misma fuente física.
**Implementación:** reemplazar la primera routeAction("getCatalogData") por routeAction("getVehicleProjection",{vehicleId,...getDeveloperSessionPayload()}); validar status success, objeto vehicle y coincidencia exacta de vehicle.id; pasar vehicle a getEditBackupFieldsToRestore().
**Límite:** conservar la segunda lectura getCatalogData() posterior a las restauraciones, que verifica el resultado y actualiza el catálogo global. No cambiar el orden de las escrituras ni la whitelist.
**Aceptación:** el descarte hace una consulta dirigida en vez de un snapshot completo para la comparación inicial; ID incorrecto/ausente detiene la restauración; campos restaurados y verificación final conservan comportamiento; diff limitado a la primera lectura y validación.
**Respaldo:** ui.js SHA be002190eeac45abd9500ae179cdcbf3fe082223.
**Estado:** auditoría y respaldo completados; implementación pendiente.


**Resultado T-023.8 / A-041:** completado en JS/Frontend/ui.js. La primera lectura del descarte utiliza getVehicleProjection() para obtener la fila física de Cortes, en lugar de descargar el catálogo completo solo para comparar los campos editables. Se valida el ID antes de iniciar la restauración. La lectura completa final se conserva para verificar los campos y sincronizar el catálogo global. Parser V8 y simulación aislada de comparación física PASS. Validación real de CATALOG/Sheets y navegador reservada para despliegue. Respaldo comparado: be002190eeac45abd9500ae179cdcbf3fe082223. No desplegado.


## GP-IMG-722 — optimización segura de escritores ADMIN restantes (2026-12-14)

### Objetivo
Reducir transferencia y procesamiento en las confirmaciones posteriores al append de eventos ADMIN en AportesVehiculo, sin alterar el resultado ni las garantías de integridad.

### Archivos y funciones
- `JS/Services/admin.js` — `appendAdminVehicleFieldUpdateLocked_()`.
- `JS/Services/admin.js` — `handleResolveVehicleContributionCandidate_()`.

### Secuencia
1. Capturar y conservar el último número de fila antes del append.
2. Mantener sin cambios la validación de encabezados, la búsqueda global de idempotencia y las verificaciones de candidato/resolución.
3. Ejecutar append y flush como en el flujo actual.
4. Leer las filas incorporadas desde el límite previo hasta el límite posterior; localizar el eventId generado.
5. Verificar los mismos campos que verifica actualmente cada escritor. Si no aparece el evento o sus datos no coinciden, fallar sin comunicar éxito.
6. No reutilizar la lectura del intervalo para comprobar qué evento es el más reciente: esa decisión conserva su lectura independiente y completa.
7. Comparar el archivo contra el blob original y revisar que el diff se limite a las dos confirmaciones post-append.
8. Actualizar registros y commit.

### Pruebas de aceptación
- Un append propio en la primera fila nueva se localiza y valida.
- Uno o varios anexos concurrentes dentro de la ventana no ocultan el evento propio.
- El evento ausente o con opId, sourceEventId o estado diferente no produce éxito.
- Rango vacío o límites inconsistentes fallan cerrados.
- La detección de duplicados y resoluciones previas conserva el ledger completo.
- La materialización continúa detectando un evento aceptado posterior y no sobrescribe una versión más reciente.
- No cambian las escrituras, permisos, validaciones, resultados ni el orden de operaciones dependientes.

### Fuera de alcance
No cambiar el algoritmo de materialización, la lectura global de referencias, los estados de reconciliación, el esquema de AportesVehiculo, los contratos de API ni los servicios productivos.

### Evidencia pendiente
Parser del archivo, simulaciones aisladas, diff exacto y Code Review. Las pruebas reales de Apps Script, Sheets, Drive, concurrencia entre proyectos y medición de latencia se reservan para el entorno desplegado. No desplegar.


### GP-IMG-722 — estado de implementación (2026-12-15)
Implementación aplicada en JS/Services/admin.js: ambas confirmaciones posteriores al append consultan el intervalo incorporado desde el último número de fila previo hasta el límite posterior a flush. La búsqueda del evento se mantiene por eventId y falla cerrada ante intervalo vacío/inválido o evento no encontrado. Se conservan las lecturas completas previas necesarias para idempotencia, detección de resoluciones y protección contra eventos posteriores en la materialización. Pendientes: simulaciones aisladas, parser, diff exacto y Code Review; validaciones reales de Apps Script/Sheets/Drive y medición productiva no ejecutadas. No desplegado.


### GP-IMG-722 — resultado de revisión (2026-12-15)
Simulación aislada 6/6 PASS; diff exacto limitado a dos bloques de confirmación post-append (11 adiciones, 4 eliminaciones); Code Review estático PASS. Se mantienen pendientes parser del archivo completo y pruebas reales de Apps Script/Sheets/Drive, concurrencia entre proyectos y medición productiva. No desplegado.


### GP-IMG-722 — cierre de validación estática (2026-12-15)
Parser V8 del archivo completo PASS; seis simulaciones aisladas PASS; diff exacto y Code Review estático PASS. Tarea completada a nivel de código y revisión estática. Permanecen pendientes las pruebas de runtime real de Apps Script/Sheets/Drive, concurrencia entre proyectos y medición productiva. No desplegado.


### T-025 — preparación de validación (2026-12-15)
Inspección del árbol completo de la rama: no se encontraron package.json, directorios test/tests/spec/specs ni workflows de CI. No se identificó suite automatizada existente. La fase T-025 debe registrar por separado simulaciones locales, pruebas de navegador y validaciones de Apps Script/Sheets/Drive, concurrencia entre sesiones y medición productiva. No desplegar sin autorización.


### T-025.1 — suite local de reintentos, telemetría e invalidación (2026-12-15)
Se añadió tests/local-regression.mjs (135 líneas), usando Node.js nativo y cargando los módulos reales catalogRequest.js, serviceTelemetry.js y sessionCacheInvalidation.js desde rutas relativas. Diez pruebas locales PASS (Node v22.16.0): reintentos, errores 4xx/5xx, timeout/abort, límites de intentos, separación de operaciones lógicas/intentos HTTP, privacidad y retención de telemetría, normalización de claves, invalidación paralela y fallo parcial. No usa servicios externos ni modifica producción. T-025 sigue en curso; faltan pruebas reales de navegador, almacenamiento, servicios Google, concurrencia entre pestañas y medición productiva.


### T-025.2 — regresión local de cola de miniaturas (2026-12-15)
Se añadieron seis pruebas a tests/local-regression.mjs para la cola real de JS/Frontend/thumbnailCompressionQueue.js. La suite acumulada ejecuta 16 pruebas y obtuvo 16 PASS en Node v22.16.0. Se verifican límite concurrente, drenado, prioridad/FIFO, promociones, cancelación de overrides, recuperación tras error y métricas. No prueba coordinación entre pestañas ni compresión de imágenes real. Sin cambios de producción.


### T-025.3 — cobertura local de deltas offline (2026-12-15)
Se añadieron seis pruebas para validar snapshots/IDs, diff de colecciones, aplicación de upsert/delete, preservación de colecciones no afectadas, tratamiento de PyS, reset y entradas inválidas. La suite aislada alcanzó 22/22 PASS en Node v22.16.0. Los casos se ejecutaron contra los bloques objetivo extraídos de offline.js; queda pendiente validar el loader con el módulo completo en checkout y ejecutar APIs nativas de navegador. No se modificó la zona segura de persistencia.


### T-025.4 — pruebas locales de journal/lease WRITE (2026-12-15)
Se añadió tests/write-image-journal-regression.mjs con cinco casos para append/rango nuevo, validación de evento, agrupación de búsquedas, proyección de estados y lease. Suite combinada local 27/27 PASS en Node v22.16.0. El test loader extrae los bloques del servicio real en checkout; la ejecución local de esta sesión utilizó fixture y queda pendiente validar el extractor contra el write.js completo. No se modificó producción ni se usaron servicios Google reales.


### T-025.5 — regresión local ADMIN post-append (2026-12-15)
Se incorporó tests/admin-postappend-regression.mjs con seis escenarios mock de las dos funciones ADMIN optimizadas: verificación del intervalo nuevo con filas intercaladas, idempotencia, resolución, requestId repetido y fallos cerrados. Suite acumulada 33/33 PASS en Node v22.16.0. El resultado local utilizó fixture; la extracción desde admin.js completo queda pendiente de ejecutar en checkout. No se modificó producción.


### Cierre de pruebas Node/mock T-025.1–T-025.5 (2026-12-15)
Se creó workflow de GitHub Actions limitado a GPSpedia2.6_work y ejecución manual. Run 49447444570: 33/33 PASS, 0 FAIL, Node.js v22, 90.783 ms. La ejecución validó los loaders contra offline.js completo y los bloques de WRITE/ADMIN extraídos de sus archivos completos. La cobertura abarca CATALOG/reintentos/telemetría, invalidación, cola de miniaturas, deltas offline, journal/lease WRITE y post-append ADMIN. No cubre servicios Google reales ni APIs nativas del navegador; la siguiente fase es T-025.6 en entorno de integración autorizado, junto con la medición T-020.


Revalidación de CI: run 49447671450 sobre d9dbc05a439f75b7eaaaf9e7f2d8105edbc7a88c, 33/33 PASS, 0 FAIL, Node v22, 87.725 ms. Se mantiene pendiente T-025.6 de integración real y T-020 de medición productiva.


### T-025.6a — protocolo de sincronización entre pestañas
Se añadieron seis pruebas sobre funciones reales extraídas de auth.js. CI run 49449046372: suite acumulada 39/39 PASS, 0 FAIL, Node v22, 150.887 ms. Cubre BroadcastChannel, fallback storage, cursor, revisiones, aislamiento de sesión, PyS y recuperación por snapshot. No sustituye pruebas reales de navegador; T-025.6b queda pendiente.


## T-025.6b / T-025.7 — matriz de integración y rendimiento pendiente

### Entorno requerido
- Despliegue de pruebas aislado de Apps Script con el código de GPSpedia2.6_work; no usar el despliegue productivo.
- Spreadsheet de pruebas con las pestañas y encabezados de Cortes y AportesVehiculo; carpeta de Drive exclusiva para imágenes de prueba.
- Dos contextos de navegador independientes para el mismo usuario y, en otra ejecución, usuarios distintos. Acceso a DevTools/Network y Cloud Logs.
- Cuentas con permisos mínimos necesarios; identificadores de prueba y limpieza separados de los datos reales.
- Inventario de repositorio en commit 04a71e8e8d4657b6cb8477a33a6f1b5dc44cab39: no existen appsscript.json, .clasp.json/clasp.json, package.json, Playwright/Cypress ni configuración de integración. No se encontró configuración de entorno de pruebas en el árbol.

### Matriz de navegador — T-025.6b
1. Mismo usuario, dos pestañas: publicar cambio de Cortes en A; B debe aplicar el delta y actualizar catálogo/proyección física sin borrar caché ni descargar el catálogo completo.
2. Forzar ausencia de BroadcastChannel: verificar propagación por evento storage/localStorage.
3. Suspender/reabrir B tras varios cambios: comprobar recuperación por snapshot cuando el cursor no coincide.
4. Cambiar usuario/sesión en B: no aceptar mensajes del usuario anterior ni mutar el catálogo de la nueva sesión.
5. Persistencia: recargar online/offline y comprobar snapshot/cursor IndexedDB; provocar snapshot incompleto o generación divergente y confirmar fallback seguro.
6. Reemplazo de imagen: comprobar invalidación por fileId/URL, referencias físicas y ausencia de miniatura obsoleta; no exigir invalidación global.

### Matriz Apps Script / Sheets / Drive — T-025.7
1. WRITE: dos solicitudes simultáneas con el mismo opId y contenido; confirmar una sola operación lógica, lease exclusiva, journal append-only y un archivo físico.
2. WRITE: mismo opId con contenido distinto; debe rechazar conflicto sin sobrescribir el archivo existente.
3. Recuperación: inyectar fallo después de reservar, después de crear archivo y antes de enlazar referencias; repetir con el mismo opId y comprobar reconciliación sin duplicados.
4. Integridad: archivo eliminado/movido, fileId duplicado, MIME/hash/tamaño/folderId no coincidentes; debe conservar fallo cerrado o requires_review según el contrato.
5. ADMIN: dos actualizaciones simultáneas con el mismo expectedSourceEventId; no debe materializar una versión obsoleta sobre una más reciente.
6. ADMIN resolución: repetir requestId y enviar dos resoluciones concurrentes; debe conservar append-only e idempotencia, sin doble aceptación.
7. Confirmación de Sheets: verificar encabezados, rango post-append, lectura completa previa de idempotencia y materialización final en Cortes.
8. Permisos/cuotas: denegación de Drive/Sheets, timeout y fallo transitorio; comprobar mensajes, registros sin PII y recuperación.

### Medición T-020
- Ejecutar recorridos equivalentes en baseline y rama optimizada, en condiciones frías y cálidas.
- Registrar por operación: llamadas HTTP por endpoint, ejecuciones Apps Script, lecturas/escrituras Sheets, operaciones Drive, tamaño de payload, duración total y etapas; reportar p50/p95 y errores/reintentos.
- Separar caché hit/miss, delta/full snapshot, una imagen/dos imágenes y operación normal/recuperación.
- Comparar funcionalidad y datos antes de comparar latencia. No aceptar reducción de tiempo si produce duplicados, pérdida de eventos, estado obsoleto o menor integridad.
- Los umbrales de mejora se fijarán a partir de la línea base medida; no se inventarán porcentajes ni tiempos.

### Criterios de aceptación
- Cero eventos aceptados perdidos, cero archivos duplicados para la misma operación idempotente y cero sobrescrituras de versiones más recientes.
- La pestaña receptora converge sin borrar caché; si no puede aplicar el delta, recupera snapshot completo.
- Los permisos y la separación por usuario se conservan; los errores recuperables no dejan leases o reservas permanentes.
- Las llamadas/lecturas redundantes y la latencia se comparan contra baseline con p50/p95 y conteos por servicio.
- Limpiar solo los datos creados en el entorno aislado; nunca modificar ni limpiar datos productivos.

No ejecutar estas pruebas hasta disponer de entorno de staging y credenciales autorizadas. No desplegar a producción.
