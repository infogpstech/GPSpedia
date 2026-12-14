# Plan de auditoría — Flujo de aportes, imágenes y sincronización del catálogo

- Proyecto: GPSpedia 2.2.5
- Repositorio: `infogpstech/GPSpedia`
- Rama de trabajo: `GPSpedia2.2.5_work`
- Rama protegida: `main` (no modificar)
- Estado: auditoría de solo lectura en curso (primera pasada estática de A–F documentada; pruebas aisladas ejecutadas; contraste con producción y pruebas de navegador/servicios reales pendientes)
- Fecha de inicio: 2026-12-14

## 1. Objetivo

Reconstruir con evidencia el recorrido completo de un aporte desde el formulario hasta su persistencia, publicación en CATALOG y aplicación en los catálogos de otros dispositivos. Determinar llamadas necesarias, condicionales, redundantes o problemáticas; registros obligatorios y auxiliares; integridad de imágenes; y comportamiento de cachés y sincronización incremental.

El resultado debe permitir optimizar el flujo para que los clientes reciban únicamente los cambios afectados, sin borrar la caché general ni exigir recargas manuales.

## 2. Restricciones obligatorias

- No modificar código funcional, HTML, CSS, configuraciones ni archivos de servicios.
- No modificar hojas de cálculo, Drive, registros productivos ni datos de usuarios.
- No ejecutar pruebas que escriban datos, ni provocar publicaciones/reset, cargas, migraciones o despliegues.
- No crear commits de código ni intervenir en `main`.
- La única escritura autorizada en esta etapa es este documento de planificación/registro de auditoría en la rama de trabajo.
- Las pruebas dinámicas que requieran datos se documentarán como pendientes y deberán diseñarse para un entorno aislado.
- Toda conclusión debe distinguir entre evidencia estática del repositorio, configuración declarada, comportamiento desplegado y comportamiento productivo realmente comprobado.

## 3. Alcance y etapas

### Etapa A — Formulario y preparación del aporte
Revisar `HTML/add_cortes.html` y dependencias:
- Validación de datos y selección del vehículo.
- Lectura, conversión, compresión y codificación de imágenes.
- Generación de `opId`, `operationHash` y claves de idempotencia.
- Persistencia local de operaciones pendientes y recuperación tras fallos.
- Secuencia de `checkVehicle`, `checkOperation`, `addOrUpdateCut`, `addSupplementaryInfo` y consultas auxiliares.
- Identificar diferencias entre alta de vehículo, corte adicional, apertura y alimentación.

### Etapa B — Enrutamiento y solicitudes HTTP
Revisar `JS/Frontend/api-config.js` y utilidades relacionadas:
- Mapeo acción → servicio y endpoint.
- Transporte, método, serialización, reintentos, timeouts y autenticación.
- Solicitudes duplicadas o encadenadas y sus condiciones.
- Telemetría disponible para contar solicitudes sin generar tráfico de prueba.
- Separar una solicitud HTTP de las lecturas/escrituras internas que ejecuta el backend.

### Etapa C — Procesamiento WRITE e imágenes
Revisar el código disponible de `JS/Services/write.js` y sus dependencias:
- Validación de sesión, vehículo, operación e idempotencia.
- Orden de escrituras y lecturas en Sheets.
- Escritura en `Cortes` y registro append-only en `AportesVehiculo`.
- Uso de `ImageUploadEvents`: reserva, carga, verificación, vinculación y reconciliación.
- Operaciones de Google Drive, búsqueda/reutilización de archivos, hash, tamaño, MIME, URL y referencias.
- Errores parciales, reintentos, colisiones y concurrencia.
- Determinar qué campos son fuente oficial y cuáles son trazabilidad.

### Etapa D — Publicación y feed CATALOG
Revisar `JS/Services/catalog.js` y las llamadas frontend:
- `publishCatalogChange`, `publishCatalogReset` y `getCatalogChanges`.
- Estructura y obligatoriedad de `CatalogChangeEvents` y `CatalogChangeState`.
- Revisión incremental, cursor, retención, snapshots, operaciones upsert/delete y reset.
- Resolver si WRITE publica directamente, delega publicación o requiere otra llamada.
- Verificar si un cambio de aporte individual puede reconstruirse sin descargar el catálogo completo.

### Etapa E — Aplicación cliente y cachés
Revisar `JS/Frontend/auth.js`, `JS/Frontend/offline.js`, `service-worker.js` y módulos auxiliares:
- Polling, intervalo, backoff, cursores y concurrencia entre pestañas.
- Aplicación de deltas en snapshots y actualización de proyecciones físicas/proyectadas.
- Invalidación selectiva de miniaturas cuando cambia una URL.
- IndexedDB, Cache Storage, caché HTTP y Service Worker.
- Comportamiento con URL de imagen estable y contenido reemplazado.
- Modo offline y reconciliación al recuperar conexión.

### Etapa F — Matriz de llamadas, registros y diagnóstico
Consolidar:
- Diagrama extremo a extremo.
- Inventario de llamadas y operaciones internas.
- Matriz de hojas/campos, origen, finalidad, obligatoriedad y relaciones.
- Inventario de archivos/imágenes y estados.
- Clasificación: necesaria, condicional, redundante, prescindible o problemática.
- Riesgos, evidencia, impacto y grado de certeza.
- Arquitectura objetivo y plan de corrección priorizado, sin implementarlo.

## 4. Escenarios de diagnóstico

Se analizarán estáticamente y se diseñarán pruebas aisladas para:
1. Alta de vehículo nuevo con imagen.
2. Aporte de corte a vehículo existente.
3. Segundo/tercer corte y asignación de espacio.
4. Apertura y alimentación con imágenes.
5. Reemplazo de imagen conservando URL.
6. Reintento de la misma operación e idempotencia.
7. Dos aportes concurrentes al mismo vehículo.
8. Dos dispositivos con snapshots previos.
9. Pérdida y recuperación de conexión.
10. Varias pestañas activas y polling concurrente.

No se ejecutarán escrituras ni cargas reales en producción durante esta auditoría.

## 5. Evidencia inicial y limitaciones

### Documentación y continuidad
- `README.md` y `checkpoint.md` localizados en la rama de trabajo.
- No se localizaron en las rutas raíz consultadas `NORMAS_DESAROLLO.md`, `contexto_personal.md` ni `Tareas_Activas.md`; las rutas documentales alternativas también deben confirmarse. Esta ausencia se mantiene como limitación y no autoriza a ignorar normas no recuperadas.
- El checkpoint registra cambios recientes en el feed, snapshots físico/proyectado, invalidación selectiva de miniaturas y estrategia de red primero para imágenes. Son antecedentes por verificar, no pruebas de eficacia en producción.
- El README describe los microservicios como externos/no incluidos, pero la rama consultada sí expone archivos `JS/Services/write.js` y `JS/Services/catalog.js`. La auditoría debe establecer qué versión y qué archivos son realmente parte del repositorio y no asumir que coinciden con los despliegues.

### Hallazgos preliminares estáticos
- `HTML/add_cortes.html` importa `routeAction` y los mecanismos locales de persistencia/recuperación de operaciones.
- Para el flujo de corte se observa una ruta con `checkOperation` seguida de `addOrUpdateCut`, con una excepción condicionada por `opIdRequiresServerCheck`.
- El flujo suplementario usa `addSupplementaryInfo` y confirma eventos de contribución esperados antes de limpiar la operación pendiente.
- Tras escritura se observa verificación dirigida mediante `getVehicleProjection`; debe determinarse si es obligatoria, redundante o separable del tiempo de respuesta.
- `api-config.js` enruta las acciones de aportes a WRITE y las acciones de publicación/feed a CATALOG.
- `catalog.js` declara las hojas `CatalogChangeState` y `CatalogChangeEvents`, con revisiones y snapshots incrementales.
- `service-worker.js` declara caché `gpsepedia-cache-v93`; las imágenes siguen una ruta de red primero con respaldo local, según el código revisado.
- `offline.js` contiene la zona protegida de IndexedDB. No se modificará.

Estos puntos son pistas iniciales; no constituyen todavía el inventario completo ni demuestran el comportamiento de servicios desplegados o datos reales.

### Hallazgos confirmados en la primera pasada estática

#### Formulario y llamadas
- `fileToBase64()` usa `FileReader.readAsDataURL()` y conserva la imagen como Data URL/Base64. En la ruta examinada no se encontró compresión del archivo original antes del POST. WRITE decodifica el Base64 y aplica un límite de 10 MB por imagen.
- `checkOperation` no se ejecuta siempre: el formulario lo omite cuando acaba de generar un `opId` criptográficamente aleatorio nuevo. Se consulta cuando recupera una operación pendiente o usa un ID derivado de una solicitud de Inbox. No debe clasificarse como llamada redundante universal.
- `checkVehicle` lee el rango completo de `Cortes` para buscar coincidencias. Después de guardar, el formulario usa `getVehicleProjection` para consultar un vehículo concreto, evitando repetir esa búsqueda general.
- `addOrUpdateCut` y `addSupplementaryInfo` devuelven `catalogChange`. `routeActionInternal_` publica automáticamente un segundo POST a CATALOG mediante `publishCatalogChange` antes de devolver el resultado al formulario. Si WRITE no devuelve `catalogChange`, existe un fallback a `publishCatalogReset` para las acciones configuradas.
- La publicación del delta deriva su requestId del `opId`/ID de solicitud. El `catalogVersion` que WRITE calcula como `Date.now()` no se usa como ID de publicación cuando el payload ya contiene `opId`; queda como candidato a dato redundante, sujeto a revisar otros consumidores.
- Tras el POST y la publicación, los formularios hacen una consulta dirigida `getVehicleProjection` para verificar campos/slots y refrescar el vehículo. Es una tercera solicitud de red en esos caminos; debe compararse su utilidad con la confirmación canónica que CATALOG ya hizo al publicar el delta.

#### WRITE y almacenamiento
- `AportesVehiculo` tiene contrato de 11 columnas: `eventId`, `opId`, `vehicleId`, `operationHash`, `kind`, `payloadJson`, `actorId`, `actorName`, `createdAt`, `status`, `supersedesEventId`. La escritura es append-only y comprueba que un mismo `opId` no reaparezca con vehículo, tipo, hash o payload incompatibles.
- `ImageUploadEvents` conserva 14 campos: identificador de evento, token, clave de operación, carpeta, MIME, tamaño, hash, fileId, URL, estado, referencias, nombre, fecha y último error. Estados admitidos: `reserved`, `pending`, `linked`, `file_missing`, `requires_review` y `error`.
- La carga calcula SHA-256, valida tamaño/MIME/carpeta, busca o crea el archivo en Drive y verifica metadatos. La vinculación posterior vuelve a comprobar el archivo y busca referencias en `Cortes` y `AportesVehiculo`.
- Varias funciones de `ImageUploadEvents` leen todas las filas para filtrar por token. `getImageUploadReferences_` también recorre las filas completas de `Cortes` y `AportesVehiculo` por cada archivo vinculado. Son candidatos de alto costo a medir/optimizar si las hojas crecen.
- En reintentos donde el journal ya contiene `fileId`, la ruta puede ejecutar `verifyImageUploadFile_` dentro de la rama de recuperación y volver a ejecutarlo inmediatamente después. La doble lectura/hash del mismo archivo es un candidato concreto a redundancia.
- En `addSupplementaryInfo`, las imágenes se preparan antes del bloqueo de escritura; bajo bloqueo se vuelve a leer el vehículo y se materializan eventos de apertura/alimentación. Después se marcan las imágenes como vinculadas. Esto reduce el tiempo reteniendo el lock, aunque deja una ventana entre carga y persistencia que el journal debe reconciliar.

#### CATALOG y feed incremental
- `CatalogChangeState` usa 4 columnas (`schemaVersion`, `revision`, `minRevision`, `updatedAt`); `CatalogChangeEvents` usa 10 (`revision`, `collection`, `recordId`, `operation`, `snapshotJson`, `createdAt`, `sourceService`, `sourceOperation`, `sourceRequestId`, `resetRequired`). La retención máxima configurada es de 100 eventos.
- La inicialización manual crea las dos hojas y sus encabezados, pero no registra un evento inicial. Cuando no hay eventos, `getChanges()` responde `resetRequired: true`. El cliente interpreta ese resultado como necesidad de instantánea completa. Mientras el feed permanezca vacío, cada ciclo de polling puede volver a descargar el catálogo completo; requiere confirmación en entorno aislado y corrección prioritaria.
- El cliente consulta el feed cada 5 segundos, aumenta progresivamente hasta 30 segundos ante fallos y usa un lease de 60 segundos para evitar polling duplicado entre pestañas del mismo usuario.
- El cliente procesa como máximo 5 páginas de 50 eventos (250). El backend solo conserva/lee los últimos 100, por lo que el máximo del cliente supera el máximo actualmente entregable por el backend.
- El resolvedor de delta para `cortes` ejecuta `handleGetCatalogData({ forceRefresh: true })`, que lee y reconstruye las colecciones completas. La escritura de caché de ese catálogo está deshabilitada por tamaño. Además, `publishChange()` ejecuta el resolvedor dentro del bloqueo del feed. Cada delta provoca una reconstrucción global y mantiene ocupado el lock mientras se leen varias hojas.
- El delta de `cortes` incluye dos vistas: snapshot proyectado para el catálogo y `__physicalSnapshot` para la ficha/modal. El cliente las separa y aplica ambas al snapshot local. Este contrato doble es necesario para no actualizar solo una de las vistas.

#### Cachés e imágenes
- El Service Worker usa `gpsepedia-cache-v93`; para imágenes hace fetch con `cache: 'reload'`, responde primero con red y conserva Cache Storage como respaldo offline.
- La invalidación de miniaturas compara las URLs de las imágenes en los snapshots físicos y purga claves de IndexedDB por ID de archivo cuando la URL cambia.
- Si el contenido de un archivo Drive se reemplaza conservando exactamente la misma URL/fileId, esa comparación no detecta el cambio y no purga la miniatura persistida asociada a ese ID. El Service Worker vuelve a solicitar la imagen original desde red, pero debe verificarse si el renderer actual consume la miniatura IndexedDB antes de confirmar el impacto visible.
- `removeThumbnail()` es selectiva por fileId y variantes de tamaño; no vacía el almacén completo. No se modificó ni se modificará el esquema de IndexedDB.

#### Confirmación de la ruta de miniaturas
- `JS/Frontend/ui.js:setOptimizedImage()` consulta `offline.getThumbnail()` usando una clave basada en `fileId` y tamaño. En la ruta normal inicia la descarga remota y, si la miniatura local llega antes de que cargue la red, puede sustituir la fuente por el Blob almacenado. La Biblioteca también dispone de una opción `cacheFirst`.
- Las miniaturas persistentes tienen TTL de 90 días y se identifican por `fileId::w{size}`. Por tanto, reemplazar el contenido de Drive conservando el mismo fileId/URL deja intacta la clave local; el comparador actual de URLs no dispara `removeThumbnail()`. Esto confirma un riesgo real de mostrar una miniatura antigua, aunque el Service Worker obtenga la imagen original actualizada desde red.
- La invalidación de miniaturas debe contemplar una versión/hash de contenido o una señal explícita de reemplazo, no depender exclusivamente de que cambie la URL. No se propone ni aplica cambio durante esta auditoría.
#### Telemetría y acceso al feed
- `serviceTelemetry.js` mantiene métricas solo en memoria de la pestaña/sesión actual: no las persiste ni las transmite, y conserva como máximo 200 eventos recientes para percentiles. No permite conocer conteos agregados de todos los usuarios ni las lecturas/escrituras internas de Apps Script, Sheets o Drive.
- `getCatalogChanges()` ejecuta hasta 3 intentos HTTP (2 reintentos) dentro de `runCatalogRequestWithRetry()`, pero registra una sola métrica al terminar la llamada lógica. Por ello, el contador local puede subestimar los intentos reales del GET cuando hay fallos/reintentos. La medición de operaciones lógicas debe separarse de los intentos HTTP.
- Aunque `getCatalogChanges()` recibe `sessionPayload`, el GET solo transmite cursor/límite y un parámetro anti-caché; CATALOG procesa el feed desde `doGet` sin validar sesión. El contenido parece orientado a datos del catálogo, pero debe confirmarse expresamente que la exposición pública del feed es intencional.
### Límites de verificación
- Los hallazgos anteriores son análisis estático de `GPSpedia2.2.5_work`. No prueban que WRITE/CATALOG desplegados correspondan a estos archivos, ni que las hojas productivas tengan los encabezados, volúmenes o estados esperados.
- No se consultaron ni modificaron datos productivos, Drive ni hojas de cálculo. No se midieron tiempos reales ni cantidades reales de filas/archivos.
- Debe confirmarse la ruta exacta de lectura de miniaturas en el renderer y revisar despliegues/telemetría sin ejecutar escrituras.

## 6. Segunda etapa — Inventario de llamadas y operaciones internas

### 6.1 Solicitudes HTTP por recorrido

Las cantidades siguientes son solicitudes lógicas del flujo normal, no métricas medidas en producción. Se excluyen reintentos de transporte, validaciones interactivas que el usuario puede activar varias veces y operaciones opcionales de Inbox.

| Recorrido | Solicitudes del navegador | Solicitudes adicionales automáticas | Total base estimado |
|---|---|---|---:|
| Paso 1: comprobar vehículo | `checkVehicle` → WRITE | Ninguna | 1 |
| Paso 2: aporte de corte, `opId` nuevo | `checkOperation` condicional + `addOrUpdateCut` → WRITE | `publishCatalogChange` → CATALOG después de WRITE | 2–3 |
| Paso 2: `opId` recuperado y ya completado | `checkOperation` → WRITE | Ninguna; no repite la mutación ni publica | 1 |
| Paso 3: información suplementaria con `catalogChange` | `addSupplementaryInfo` → WRITE | `publishCatalogChange` → CATALOG | 2 |
| Paso 2/3: verificación/actualización dirigida | `getVehicleProjection` → CATALOG | Ninguna | 1 adicional por verificación |

El recorrido típico de un vehículo nuevo sin VIN y sin recuperación previa supone 5 solicitudes hasta confirmar el primer corte: `checkVehicle`, `checkOperation`, `addOrUpdateCut`, publicación automática del delta y `getVehicleProjection`. La llamada de publicación es una solicitud real adicional aunque esté oculta dentro de `routeAction`.

Con información suplementaria se agregan `addSupplementaryInfo`, su publicación automática y `getVehicleProjection`: 3 solicitudes más. Por tanto, el recorrido completo típico puede alcanzar 8 solicitudes lógicas. El número baja cuando `checkOperation` se omite para un `opId` recién generado, o cambia si se introduce VIN, recuperación de Inbox o reintentos.

### 6.2 Validaciones condicionales

- `checkVehicle`: una solicitud al enviar la primera etapa; WRITE ejecuta `getDataRange().getValues()` sobre `Cortes` y compara marca, modelo, versiones, año y encendido. No es una verificación dirigida por ID.
- `checkVinDuplicate`: se ejecuta si hay VIN. `checkVinDuplicateOnce_()` conserva resultado/promesa por la combinación VIN + vehículo, de modo que el evento de entrada y el envío pueden compartir una misma consulta si la clave no cambia. WRITE revisa duplicados en `Cortes`.
- `checkOperation`: se omite cuando `state.opIdRequiresServerCheck === false`; se consulta al recuperar una operación pendiente o una operación cuyo origen exige comprobar el servidor. Busca primero en `Idempotencia` y, si no encuentra, revisa `Cortes`/`AportesVehiculo`. Es necesaria para recuperación segura; no es necesaria para cada operación recién creada.
- `getVehicleProjection`: el formulario la usa después de confirmar el primer corte para refrescar únicamente el vehículo y determinar disponibilidad. En etapa suplementaria se usa para verificar que los campos escritos se reflejan. No reconstruye el catálogo completo, pero sí es una lectura HTTP adicional.

### 6.3 Publicación automática y fallback

- `routeActionInternal_()` convierte una respuesta exitosa de WRITE/FEEDBACK que incluya `catalogChange` en una segunda solicitud a `publishCatalogChange`. El formulario no necesita llamar directamente al publicador.
- Para acciones WRITE configuradas como mutaciones de catálogo, si no existe `catalogChange` y la operación no es `alreadyPresent` ni `dryRun`, `routeActionInternal_()` puede publicar `publishCatalogReset`. Este fallback es más amplio que un delta y debe conservarse solo para acciones que no puedan proporcionar un snapshot individual.
- `addSupplementaryInfo` en la ruta moderna devuelve tanto `catalogChange` como `catalogResetRequired: true`; el wrapper evalúa primero `catalogChange` y publica el delta. La bandera reset no provoca una segunda publicación en ese mismo camino.
- Si la publicación del delta falla, el resultado de WRITE se conserva con `catalogSyncPending: true` y se emite `gpsepedia:catalog-refresh-pending`. La mutación puede estar persistida aunque la publicación no se haya confirmado; es un estado parcial que requiere reconciliación.
- La publicación CATALOG no recibe el snapshot desde el navegador: solo recibe colección, ID y operación. CATALOG reconstruye el snapshot canónico desde sus hojas.

### 6.4 Operaciones internas de CATALOG por publicación de delta

En `publishChange()`, bajo el ScriptLock del feed, el orden estático observado es:

1. Leer estado (`CatalogChangeState`, una fila) y eventos retenidos (`CatalogChangeEvents`, hasta 100 filas) para revisar duplicados.
2. Si no es duplicado, ejecutar el resolvedor canónico antes de anexar el evento.
3. Para `cortes`/`tutoriales`, `resolveCanonicalCatalogChange_()` llama a `handleGetCatalogData({forceRefresh:true})`.
4. Reconstruir `Cortes`, ledger de aportes, valoraciones, logos, tutoriales, eventos de edición/renombre y Relay; para cortes también construye vistas físicas y proyectadas.
5. Localizar el ID afectado y construir snapshot. En `cortes` incluye `__physicalSnapshot` junto con la proyección del catálogo.
6. Anexar evento, aplicar retención, releer eventos, escribir estado y volver a leer estado/eventos para confirmar.

Esto confirma que el delta que reciben los clientes es selectivo, pero el costo de generarlo no lo es. Además, la reconstrucción canónica se ejecuta dentro del lock del feed; las solicitudes de lectura/publicación del feed pueden esperar o fallar con `feed ocupado` durante el trabajo.

### 6.5 Operaciones internas de WRITE y almacenamiento

#### `checkVehicle` y `checkOperation`
- `checkVehicle` lee el rango completo de `Cortes` en una operación de lectura de rango y hace la comparación en memoria.
- `checkOperation` usa el índice lógico `opId`: consulta `Idempotencia` mediante `findRowByOpId()`; si no encuentra una operación moderna, busca eventos en `AportesVehiculo`; para rutas heredadas puede usar `TextFinder` sobre `Cortes` y después leer la fila física. No equivale a una lectura de catálogo completa.

#### `addOrUpdateCut`
- Para vehículo existente, localiza el ID en `Cortes`, lee la fila completa y sus fórmulas, consulta el registro idempotente por `opId`, prepara la mutación y puede restaurar fila/registro si ocurre un error antes de liberar el lock.
- Para vehículo nuevo, reserva el ID en el ledger de IDs y usa ScriptLock para insertar la fila y el estado idempotente. La ruta de alta nueva tiene más operaciones de reserva/validación que una actualización de vehículo existente.
- La carga de imagen ocurre mediante helpers de Drive/journal. Las imágenes presentes pueden incluir imagen del vehículo y del corte; cada archivo se procesa por separado.
- Después de confirmar y liberar la transacción física, WRITE devuelve `catalogChange` y calcula `catalogVersion`. El frontend usa el identificador de solicitud derivado de `opId` para idempotencia de publicación; `catalogVersion` no reemplaza la revisión oficial de CATALOG.

#### `addSupplementaryInfo`
- La ruta moderna lee el vehículo antes de procesar imágenes; prepara las imágenes fuera del lock; luego toma ScriptLock y vuelve a leer el vehículo para recalcular el plan con el estado más reciente.
- Puede anexar un evento `opening` y otro `feed` en `AportesVehiculo`, leer el ledger completo, materializar eventos pendientes en `Cortes` y, si aplica, escribir `notaImportante`.
- Tras liberar el lock, marca cada imagen como vinculada. El frontend hace una lectura dirigida adicional (`getVehicleProjection`) y comprueba que los campos de apertura/alimentación están presentes.
- La ruta legacy sin `contributionOpIds` escribe directamente la información suplementaria y no sigue el mismo contrato append-only. Debe mantenerse separada en la matriz de compatibilidad hasta determinar si hay clientes que aún la utilizan.

#### `ImageUploadEvents` y Google Drive
- Por cada imagen se calcula SHA-256 y un token estable; se comprueba la clave de operación y se leen eventos del token. La búsqueda por operación usa `TextFinder`; la lectura por token recorre todas las filas de `ImageUploadEvents` en memoria.
- Si no hay reserva, se anexa `reserved`; `appendImageUploadEvent_()` hace `flush()` y busca el ID recién anexado para confirmar. Luego se busca o crea el archivo en Drive, se verifica archivo/carpeta/contenido, se escribe descripción y se lee nuevamente para confirmar.
- Antes de terminar, se vuelve a leer el journal por token; si falta el evento `pending`, se anexa; después se vuelve a leer por token para confirmar el fileId único.
- Tras persistir el aporte, `markImageUploadLinked()` vuelve a abrir el archivo, lee metadatos, carpeta y contenido, recorre las filas de `Cortes` y `AportesVehiculo` para reconstruir referencias, vuelve a leer eventos por token, puede anexar `linked` y finalmente vuelve a leer el journal.
- La ruta de recuperación con fileId ya registrado puede llamar `verifyImageUploadFile_()` dentro de la rama y otra vez al salir de ella. La verificación duplicada del mismo archivo es una redundancia concreta que debe comprobarse con una prueba unitaria aislada antes de proponer su eliminación.

### 6.6 Tabla de costo y clasificación preliminar

| Operación | Costo estático observado | Clasificación provisional |
|---|---|---|
| `checkVehicle` | Lectura completa de `Cortes` por envío de etapa 1 | Necesaria funcionalmente; costosa y candidata a índice/consulta dirigida |
| `checkVinDuplicate` | Consulta de duplicados en `Cortes`; solo si VIN | Condicional; caché local evita repetición inmediata |
| `checkOperation` | Consulta por opId en idempotencia y fallback a ledger/hoja | Condicional y necesaria para recuperación |
| `getVehicleProjection` | Lectura dirigida de una fila/vehículo | Condicional; útil para refresco/confirmación |
| `publishCatalogChange` | Segunda solicitud HTTP + reconstrucción completa del catálogo en CATALOG | Necesaria para delta actual; implementación interna excesivamente amplia |
| `publishCatalogReset` | Evento global que obliga a snapshot completo en clientes | Fallback condicional; problemático si se usa para cambios que admiten delta |
| `ImageUploadEvents` por imagen | Varias lecturas completas del journal, confirmaciones y transiciones | Necesarias para trazabilidad, pero con alto costo de escaneo |
| `markImageUploadLinked` | Verificación Drive + escaneo de Cortes y ledger + nuevas lecturas del journal | Necesaria para reconciliar referencias; costosa y potencialmente duplicada |
| `verifySupplementaryCatalogWrite_` | GET dirigido después de que CATALOG confirmó el snapshot al publicar | Redundante en parte; conserva valor como verificación independiente de persistencia |

### 6.7 Limitaciones de conteo

- No se asignan números absolutos de lecturas/escrituras de Sheets o llamadas Drive por aporte porque dependen de cantidad de imágenes, si el archivo ya existe, estado previo del journal, cantidad de eventos/filas, si hay reintento y si se trata de vehículo nuevo o existente.
- `serviceTelemetry.js` mide tráfico lógico del navegador y bytes/duración, pero no entrega contadores completos de intentos HTTP, llamadas internas Apps Script, operaciones SpreadsheetApp ni operaciones Drive. Los reintentos de transporte pueden quedar agregados en una métrica lógica.
- Los conteos exactos requieren instrumentación pasiva en una versión controlada o pruebas aisladas con mocks/fixtures. No se ejecutarán en producción durante esta auditoría.

## 7. Tercera etapa — Persistencia, idempotencia y ciclo de vida de imágenes

### 7.1 Fuentes de registro y función de cada una

| Registro | Función observada | Papel en la consistencia |
|---|---|---|
| `Cortes` | Estado físico vigente del vehículo, cortes, datos suplementarios y URL de imágenes | Fuente física que consume la proyección del catálogo y la ficha |
| `AportesVehiculo` | Ledger append-only de eventos `cut`, `opening`, `feed`, `vehicle` y `vehicle_update`; conserva payload JSON, actor, hash, estado y relación de reemplazo | Permite reconstruir/materializar aportes aceptados y recuperar una escritura física incompleta |
| `Idempotencia` | Asociación `opId` → vehículo/slot/fecha/estado/hash para el flujo clásico de alta y recuperación | Impide duplicar una mutación y permite reanudar operaciones `pending` |
| `ImageUploadEvents` | Diario append-only por token: reserva, archivo, estado, referencias y errores | Permite reutilizar el mismo archivo en reintentos y detectar asociaciones conflictivas |
| Descripción del archivo Drive | Metadatos `GPSpediaImageUpload|v=2` con token, operación, carpeta, MIME, tamaño, hash, estado y referencias | Copia de metadatos junto al archivo; se valida contra el contenido real |

`Cortes` es el estado visible actual; `AportesVehiculo` es la evidencia durable del evento para las rutas modernas de aportación a vehículos existentes y datos suplementarios. `Idempotencia` cubre especialmente la ruta clásica de alta de vehículo y recuperación. `ImageUploadEvents` no reemplaza a los registros del vehículo: acompaña el archivo y documenta su ciclo de vida.

### 7.2 Ciclo de vida de una imagen

1. El frontend entrega una Data URL/Base64 (o, en rutas compatibles, una URL HTTP). WRITE decodifica el contenido, valida MIME y tamaño máximo de 10 MiB, y calcula SHA-256.
2. Se forma `operationKey` con `opId|vehicleId|fieldName`; el `token` deriva de esa clave, carpeta, MIME y bytes. El token cambia si cambia el contenido, mientras la clave de operación impide reutilizar el mismo campo/opId con contenido distinto.
3. WRITE abre/valida `ImageUploadEvents`. Si no hay eventos para el token, anexa `reserved`. Luego busca un archivo previamente asociado o uno que tenga el nombre temporal/token; si no existe, crea el archivo en Drive.
4. Se verifica MIME, tamaño, hash, carpeta, token y metadatos del archivo. WRITE escribe la descripción Drive y la vuelve a leer.
5. Se registra/recupera el evento `pending` y se relee el journal para confirmar un único `fileId`. La URL de Drive vuelve a la operación principal.
6. WRITE persiste el aporte en `Cortes` o primero en `AportesVehiculo` y luego lo materializa en `Cortes`, según la ruta.
7. `markImageUploadLinked()` vuelve a verificar el archivo, busca referencias en `Cortes` y `AportesVehiculo`, anexa la transición `linked`, relee el journal y actualiza la descripción de Drive.

### 7.3 Idempotencia y recuperación por tipo de aporte

#### Alta de vehículo nuevo (ruta clásica)
- Reserva el ID del vehículo antes de la transacción física y registra `Idempotencia` como `pending` antes de subir imágenes.
- La carga de Drive se realiza fuera del ScriptLock; después se readquiere el lock y se comprueba que la reserva `opId`, vehículo, slot y hash sigan coincidiendo.
- Los datos del vehículo y primer corte se escriben en un lote; luego se confirma la fila y se marca la operación como `completed`.
- Si falla la operación después de liberar el lock para Drive, el código evita rollback destructivo y conserva el `opId` pendiente para reanudar. El reintento busca la fila por `opId`, comprueba hash y repara imágenes faltantes.
- Si falla antes de liberar el lock, existe rollback de la fila y del registro de idempotencia, con verificación de errores de reversión.

#### Corte en vehículo existente (ruta moderna)
- Las imágenes se suben antes de anexar el evento a `AportesVehiculo`.
- El evento `cut` conserva URL de imagen, datos del corte, metadatos nuevos y VIN candidato. Se verifica el append, se vuelve a leer el ledger y se materializan eventos aceptados en `Cortes`.
- El `opId` repetido con mismo vehículo, hash, tipo y payload devuelve el evento existente; el mismo `opId` con contenido distinto genera conflicto.
- Si el evento se anexó pero la materialización física falla, el evento permanece durable y el handler puede devolver error. Un reintento con el mismo `opId` puede reutilizar el evento y volver a intentar materializarlo. La imagen queda sin transición `linked` hasta que la ruta termine correctamente.

#### Información suplementaria
- Las imágenes se preparan antes de anexar los eventos `opening`/`feed` al ledger. Después, bajo ScriptLock, se vuelve a leer el vehículo, se recalcula el plan y se anexan los eventos idempotentes.
- El sistema lee el ledger completo, reconstruye los eventos aceptados y materializa apertura/alimentación en `Cortes`. Solo después del lock intenta marcar las imágenes como `linked`.
- Si la imagen sube correctamente pero falla el append del evento o la materialización, el archivo permanece en Drive con estado `reserved`/`pending` y puede ser reutilizado por el mismo `opId`/campo/contenido. No se encontró una eliminación automática del archivo en el camino auditado.
- En la ruta legacy sin `contributionOpIds`, se persisten directamente los campos suplementarios en `Cortes`; la garantía de recuperación y el contrato append-only no son equivalentes al camino moderno.

### 7.4 Campos obligatorios y auxiliares

- `AportesVehiculo`: los 11 campos forman el contrato versionado validado por `getVehicleContributionLedgerSheet_()`. `eventId`, `opId`, `vehicleId`, `operationHash`, `kind`, `payloadJson`, `createdAt` y `status` son esenciales para identificar, validar y reproducir el evento. `actorId`, `actorName` y `supersedesEventId` son datos de auditoría/atribución y relación, aunque siguen formando parte del esquema requerido.
- `Idempotencia`: las seis columnas `opId`, `vehicleId`, `slotIndex`, `timestamp`, `status` y `operationHash` se validan como contrato. La lectura dirigida por `opId` usa TextFinder y luego lee una fila; el lector general de ledger sí recorre todas las filas, pero la ruta de alta intenta mantener un snapshot dirigido.
- `ImageUploadEvents`: las 14 columnas son exigidas por la validación del encabezado. La identidad técnica de la carga requiere token, operationKey, folderId, MIME, tamaño y SHA-256; `fileId`/`fileUrl` y `state` permiten seguir el archivo; `referencesJson`, nombre, fecha y error aportan trazabilidad y soporte operativo.
- `ImageUploadEvents` se crea automáticamente si no existe al iniciar una carga. Esto evita depender de una migración manual para crear la hoja, pero significa que el primer aporte con imagen puede crear estructura persistente como efecto secundario de la solicitud.
- En WRITE, las rutas activas de carga y vinculación usan `ImageUploadEvents`. Las apariciones de `ImageUploadLedger` encontradas en ese archivo son textos de Logger.log de la ruta suplementaria legacy que avisan de una reconciliación pendiente; no corresponden a una escritura en una hoja con ese nombre. La función `markImageUploadLinked()` sigue delegando en la misma implementación que actualiza `ImageUploadEvents`. En el código consultado no se encontró una implementación separada de `ImageUploadLedger`; esto no sustituye la comprobación de hojas productivas ni de proyectos Apps Script desplegados.

### 7.5 Operaciones repetidas y costo por imagen

| Operación | Repetición/costo observado | Diagnóstico |
|---|---|---|
| `readImageUploadEventsByToken_` | Lee todas las filas y filtra token en memoria; se invoca varias veces por carga y vinculación | Alto costo creciente con el historial; candidato a índice por token |
| `appendImageUploadEvent_` | `appendRow` + `flush` + TextFinder sobre toda la columna eventId para confirmar | Confirmación robusta, pero cada transición añade una búsqueda global |
| `findImageUploadEventsByOperationKey_` | TextFinder sobre toda la columna operationKey y lectura de cada fila coincidente | Necesaria para detectar reutilización incompatible; coste aumenta con el journal |
| `findExistingImageUpload` | Busca por nombre y además recorre todos los archivos de la carpeta para inspeccionar descripciones/token | Costo proporcional a archivos en la carpeta; puede ser caro en carpetas grandes |
| `verifyImageUploadFile_` | Lee blob/contenido, recalcula SHA-256, MIME, tamaño, padres y token | Validación fuerte; lectura del contenido completo es costosa |
| Verificación de archivo recuperado | Si `fileId` ya está en el journal, se verifica dentro de la rama y otra vez al salir; si se recupera con `findExistingImageUpload`, esa función verifica y el caller vuelve a verificar | Doble lectura/hash confirmada en las rutas de recuperación |
| `getImageUploadReferences_` | Por cada imagen lee todas las filas de `Cortes` y de `AportesVehiculo`, parseando payload JSON | Escaneo completo repetido por cada archivo vinculado; alto costo cuando el aporte contiene varias imágenes |
| `markImageUploadLinked` | Revalida Drive, busca referencias, lee journal, anexa `linked`, relee journal y escribe/lee descripción Drive | Necesario para trazabilidad; costoso y ejecutado una vez por imagen |
| `readVehicleContributionLedgerRows_` | Lee todas las filas de `AportesVehiculo` para materializar y resolver slots | Garantiza orden y conflictos, pero el costo crece con todo el historial y se repite en cada aporte moderno |

### 7.6 Riesgos de consistencia y archivos huérfanos

1. **Archivo sin referencia física:** la carga de Drive ocurre antes de anexar/materializar el aporte. Si el paso posterior falla, puede quedar un archivo `reserved`/`pending` sin referencia en `Cortes`. El journal permite reintentar/reconciliar, pero no se encontró una rutina automática de limpieza o expiración en el flujo auditado.
2. **Aporte durable sin materialización física:** `AportesVehiculo` se escribe antes de aplicar campos a `Cortes`. Si falla la escritura física, el evento aceptado permanece y puede ser reproducido en el siguiente intento. Es una estrategia de recuperación válida, pero el estado `accepted` no distingue por sí solo entre materializado y pendiente; se necesita comprobar si otro proceso administrativo expone/reconcilia esa diferencia.
3. **Vinculación no confirmada:** después de persistir `Cortes`, los fallos de `markImageUploadLinked()` se capturan y solo se registran en Logger. La operación principal puede responder éxito aunque `ImageUploadEvents` siga `pending` o la descripción Drive no se haya actualizado. Es un estado parcial deliberado, pero no hay confirmación al usuario ni cola visible en esta función.
4. **Referencias recalculadas desde hojas completas:** `referencesJson` se construye escaneando las hojas al momento de vincular. Es útil para auditoría, pero no es un índice mantenido en tiempo real y puede omitir referencias que todavía no se materializaron.
5. **No se elimina automáticamente un archivo al revertir una fila:** el rollback clásico revierte `Cortes`/`Idempotencia`, pero el archivo creado en Drive no se borra. Esto evita borrar archivos potencialmente reutilizables, aunque deja residuos `pending` que requieren reconciliación.
6. **Conflictos de token:** si un token termina asociado a más de un `fileId`, o hay metadatos incompatibles, la proyección pasa a `requires_review` y el sistema evita escoger arbitrariamente un archivo. Esta protección prioriza integridad sobre disponibilidad automática.

### 7.7 Clasificación preliminar

- **Necesarios:** hash SHA-256; token estable; reserva y estado pending; verificación de MIME/tamaño/carpeta/contenido; asociación de `opId`; evento append-only; materialización protegida por lock; confirmación posterior de escritura.
- **Condicionales:** `Idempotencia` para la ruta clásica y recuperaciones; `AportesVehiculo` para rutas modernas de aportes; VIN y verificación de vehículo; imagen de vehículo/corte/apertura/alimentación según payload.
- **Redundantes concretos:** doble `verifyImageUploadFile_()` en rutas de archivo recuperado; lectura global repetida de `ImageUploadEvents` dentro de una misma carga; recálculo de referencias mediante escaneo completo por cada imagen.
- **No prescindir sin pruebas:** `markImageUploadLinked`, confirmaciones de append y relecturas de escritura. Reducirlas sin un mecanismo equivalente de reconciliación podría ocultar archivos incompletos o registros corruptos.

### 7.9 Persistencia local y recuperación del formulario

- Antes del POST del paso 2, `HTML/add_cortes.html` calcula una huella SHA-256 del payload y guarda una operación pendiente local con `opId`, propietario, tipo, etapa, datos del formulario y payload completo (incluidas las Data URL de imágenes). Solo después de confirmar ese snapshot local consulta `checkOperation` cuando el ID requiere comprobación y envía la mutación.
- El paso 3 hace lo mismo con `addSupplementaryInfo`: guarda localmente `requestData`, `operationHash`, `vehicleId`, `opId` principal y `contributionOpIds` separados para apertura y alimentación antes de enviar. Esto permite reintentar con la misma identidad y no crear eventos distintos por un timeout.
- La recuperación del paso 2 consulta `checkOperation`. Si el servidor confirma la operación, elimina el snapshot local y continúa al paso 3; si no existe, restaura formulario e imágenes para reintentar con el mismo `opId`. Un snapshot local `completed` que el servidor no confirma se conserva para revisión, sin reutilizar su identificador.
- La recuperación suplementaria reenvía el mismo `requestData` y exige que WRITE devuelva los eventos esperados por `contributionOpIds`; después elimina el snapshot local e intenta verificar el catálogo. Si no hay conexión, conserva la operación y espera evento `online`/retorno a primer plano.
- El snapshot local evita perder la única copia de una imagen cuando se pierde la respuesta HTTP, pero almacena Base64 de las imágenes en el almacenamiento de operaciones pendientes. El tamaño, duración de retención, cifrado/alcance por usuario y política de limpieza de ese almacenamiento deben auditarse junto con el módulo offline; no se infiere aquí que la copia local esté cifrada.
- `handleStage3Submit()` y la recuperación llaman `verifySupplementaryCatalogWrite_()` después de que `routeAction` ya recibió la confirmación del WRITE y el wrapper de publicación del delta. Si la verificación falla, se registra diagnóstico pero el flujo sigue hacia el catálogo; es una verificación adicional de consistencia, no una condición que revierta el aporte.
### 7.8 Límites de esta etapa

- Hallazgos basados en lectura estática de `JS/Services/write.js` en `GPSpedia2.2.5_work`; no se consultaron hojas, Drive ni ejecuciones desplegadas.
- No se puede afirmar cuántos archivos huérfanos existen, cuántos eventos están pendientes, si hay duplicados reales ni cuánto tarda cada operación sin datos/telemetría de producción.
- No se ejecutaron cargas, reintentos, rollbacks ni pruebas de concurrencia; los escenarios de fallo descritos son inferencias de rutas de control del código.


### 7.10 Cuarta etapa — Feed incremental y actualización del catálogo

#### 7.10.1 Registro de cambios y revisiones CATALOG

- El feed usa dos hojas: CatalogChangeState (una fila con schemaVersion, revision, minRevision, updatedAt) y CatalogChangeEvents (revisión, colección, ID, operación, snapshot JSON, fecha, servicio/operación/solicitud origen y bandera reset).
- Cada publicación se protege con ScriptLock. Se valida el origen y el identificador de solicitud; se evita duplicar una publicación mediante la combinación sourceService + sourceOperation + sourceRequestId. Un evento nuevo incrementa la revisión, se anexa, se recortan eventos antiguos, se actualiza el estado y se vuelve a leer para confirmar.
- La retención está limitada a 100 eventos (CATALOG_FEED_MAX_EVENTS_). La API permite páginas de hasta 50. Por tanto, el feed no es un historial permanente: un cliente que quede más de 100 revisiones atrás recibe resetRequired y debe obtener un snapshot completo.
- El cliente solicita como máximo cinco páginas de 50 eventos por ciclo (límite teórico de 250), pero el backend solo conserva 100; en condiciones normales el máximo recuperable es dos páginas. Si no logra completar la secuencia o detecta un hueco de revisión, solicita snapshot completo.
- Hallazgo de costo: publishChange() obtiene el estado y busca duplicados; si no encuentra uno, llama a appendEvent_(), que vuelve a obtener el estado y vuelve a buscar el mismo duplicado bajo el mismo lock. La comprobación se repite en una publicación nueva. En el camino duplicado también se reescribe y relee CatalogChangeState aunque la revisión no cambie. Son lecturas/escrituras redundantes que pueden simplificarse sin retirar la protección idempotente.
- El resolvedor canónico de cortes y tutoriales llama a handleGetCatalogData({forceRefresh:true}). Esa función lee y proyecta varias hojas completas (Cortes, ledger de aportes, Likes/feedback, logos, tutoriales y eventos de edición/renombrado, Relay, entre otras rutas auxiliares). Luego selecciona un único registro para guardar el snapshot en el feed. Así, el payload enviado al cliente es selectivo, pero construirlo no es una lectura dirigida. En cortes se empaquetan dos vistas: proyección de catálogo y __physicalSnapshot para la ficha/modal.
- El resolvedor y la escritura del evento se ejecutan dentro del ScriptLock del feed. Una reconstrucción amplia prolonga la sección crítica y puede aumentar la contención de publicaciones concurrentes. El feed no es una cola desacoplada: la publicación espera a que se reconstruya y confirme el evento.
- Caso especial del feed vacío: getChanges() devuelve resetRequired cuando no hay filas de eventos, incluso si currentRevision === 0 y el cursor del cliente también es 0. En un entorno recién inicializado, un cliente que ya guardó snapshot con cursor 0 volverá a descargar el catálogo completo en cada sondeo hasta que exista el primer evento. Es un costo evitable: el estado válido revision=0, minRevision=1, sin eventos, debería poder responder una página vacía sin reset cuando el cursor sea 0. Esta conclusión es estática; no se consultaron hojas productivas.

#### 7.10.2 Aplicación incremental en IndexedDB

- GPSpedia_DB usa el almacén catalog; el snapshot se guarda bajo current y la revisión bajo syncCursor. getCatalogSyncState() lee ambos dentro de una sola transacción readonly para evitar combinar un snapshot con un cursor de momentos distintos.
- saveCatalogWithCursor() escribe snapshot y cursor en una sola transacción readwrite. El cursor no adelanta al snapshot. Si se guarda una instantánea completa sin revisión mediante saveCatalog(), el cursor anterior se pone en null, forzando una sincronización inicial segura.
- applyCatalogChangesToSnapshot() indexa por ID estable solo las colecciones soportadas (cortes, tutoriales, relay, logos). Aplica upsert y delete sobre los mapas, conserva las demás propiedades del snapshot y recalcula categorías cuando cambian Cortes. Si faltan IDs, hay duplicados, aparece una colección no soportada o llega un reset, solicita snapshot completo en vez de inventar claves.
- PyS se excluye del snapshot principal y tiene caché/cursor independientes. Sus eventos avanzan con la misma revisión del feed, pero se aplican mediante pys-data.js; si su caché no está alineada o falla la aplicación, se solicita una actualización propia.
- Un evento de Cortes contiene snapshot de catálogo y snapshot físico. El frontend separa __physicalSnapshot, actualiza cortes y cortesPhysical por el mismo ID y después normaliza el resultado. Esto evita que la lista se actualice mientras la ficha/modal conserva datos anteriores.
- La persistencia de IndexedDB y la copia alternativa de Cache Storage se ejecutan después de procesar el snapshot en memoria. Si IndexedDB falla, el catálogo ya procesado puede seguir disponible durante esa sesión; el cursor no debe considerarse persistido y se requiere reconciliación posterior.

#### 7.10.3 Polling, reconexión y coordinación entre pestañas

- El cliente consulta el feed cada 5 segundos cuando la sesión está activa, la pestaña visible y hay conexión. Si falla, aplica backoff hasta 30 segundos. Pausa el temporizador al quedar offline o la pestaña oculta y reanuda al recibir online o al volver a primer plano.
- Antes de sondear, cada pestaña intenta adquirir una lease en localStorage, con propietario por ID de pestaña y expiración de 60 segundos. Esto reduce las consultas duplicadas, pero no es un mutex atómico: dos pestañas pueden leer simultáneamente una lease vencida/ausente y escribir sus propietarios casi al mismo tiempo. La lectura posterior reduce la carrera, no la elimina en todos los intercalados. Si localStorage falla, el código permite sondear para priorizar no perder cambios.
- La coordinación de cambios usa BroadcastChannel("gpsepedia-catalog-sync"); si no está disponible, usa el evento storage. El mensaje contiene usuario, pestaña origen y si PyS debe refrescarse, no transporta el snapshot. La pestaña receptora lee el snapshot compartido desde IndexedDB y solo actualiza memoria si detecta diferencias y la misma sesión/usuario sigue activa.
- El cursor/snapshot compartido evita que cada pestaña tenga que descargar el feed. La lease reduce llamadas remotas, pero no garantiza exclusión perfecta; una carrera puede producir sondeos duplicados. El procesamiento y la persistencia usan comprobaciones de sesión y de generación de carga para descartar respuestas tardías.
- Si la pestaña está desconectada, conserva el snapshot local y no sondea. Al volver la conexión se reanuda el polling. Si el cursor quedó fuera de la ventana de 100 eventos, el servidor solicita snapshot completo. No se depende de que el usuario borre manualmente la caché.

#### 7.10.4 Imágenes, miniaturas y cachés del navegador

- Antes de aplicar un snapshot nuevo, invalidateChangedCatalogImageThumbnails_() compara cortesPhysical anterior y nuevo por ID y revisa los campos imagenVehiculo, imgCorte1..3, imgApertura y imgCableAlimen/variantes 2 y 3. Cuando cambia una URL, intenta borrar de IndexedDB las miniaturas asociadas tanto a la URL anterior como a la nueva. Las imágenes no modificadas no se invalidan.
- La miniatura persistente está en el almacén IndexedDB thumbnails, con claves por ID/URL normalizada y ancho; TTL de 90 días y máximo de 500 entradas con política LRU. cacheItemImages() precarga campos de imagen de los últimos 15 vehículos del snapshot guardado, y también puede precargar imágenes de elementos vistos recientemente.
- removeThumbnail() elimina variantes de una imagen del almacén IndexedDB, pero no elimina directamente entradas del Cache Storage administrado por el Service Worker ni revoca por sí sola Object URLs en memoria. Por tanto, la invalidación de miniaturas no equivale a purgar todas las capas de caché.
- El Service Worker usa gpsepedia-cache-v93. Para imágenes aplica red primero con fetch(..., {cache:'reload'}); si la red responde correctamente, actualiza Cache Storage como respaldo offline. Conserva hasta 150 respuestas de imagen en esa caché. Si falla la red, puede entregar la respuesta anterior almacenada. Esto ayuda a refrescar la misma URL al estar online, pero una imagen reemplazada que conserva URL puede seguir mostrándose antigua en modo offline hasta que la caché de red se actualice.
- La estrategia del Service Worker es distinta de las miniaturas comprimidas de IndexedDB. Un cambio de URL se refleja al comparar el snapshot; un cambio de contenido manteniendo exactamente la misma URL no puede detectarse comparando campos y depende del comportamiento network-first del Service Worker. Si el proveedor de imágenes/CDN conserva caché HTTP propia, esa capa queda fuera del control de removeThumbnail().
- La activación del Service Worker elimina las versiones anteriores de caché cuyo nombre comienza por gpsepedia-cache-, y conserva la versión actual. La orden explícita GPSEPEDIA_CLEAR_RUNTIME_CACHE elimina recursos runtime de esos caches salvo los assets esenciales. No se ejecuta automáticamente por cada aporte y no debe confundirse con la actualización incremental del catálogo.

#### 7.10.5 Clasificación de hallazgos

| Hallazgo | Efecto | Clasificación |
|---|---|---|
| Reconstrucción completa de hojas para crear delta de Cortes/Tutoriales | El evento es pequeño, pero publicar puede leer gran parte de la base y retener ScriptLock | Principal candidato de optimización backend |
| Estado y búsqueda de duplicado repetidos entre publishChange y appendEvent_ | Lecturas duplicadas por publicación nueva | Redundancia concreta |
| Reescritura de estado en publicación duplicada | Escritura/lectura de estado sin avance de revisión | Redundancia concreta |
| Feed vacío con revisión 0 produce reset | Snapshot completo repetido hasta primer evento | Comportamiento evitable / impacto alto en instalaciones nuevas |
| Retención de 100 eventos | Clientes desconectados por más de 100 cambios deben descargar snapshot completo | Límite funcional, no error |
| Polling 5–30 s y lease localStorage | Mantiene frescura sin polling de todas las pestañas; la lease no es exclusión atómica | Diseño razonable con carrera residual |
| IndexedDB snapshot + cursor en transacción | Evita cursor adelantado respecto al snapshot | Protección necesaria |
| Invalidación de miniaturas solo en IndexedDB | Cache Storage y caches externas pueden retener una copia antigua hasta refrescar por red | Riesgo residual de imagen obsoleta offline |

### 7.11 Límites de la cuarta etapa

- La revisión cubre código fuente de la rama GPSpedia2.2.5_work; no demuestra que los proyectos Apps Script desplegados ni el Service Worker servido en producción coincidan con esta versión.
- No se leyeron las hojas CatalogChangeState/CatalogChangeEvents, IndexedDB de dispositivos, Cache Storage de usuarios, encabezados HTTP/CDN ni registros reales de sondeo. No se afirma que existan eventos perdidos, leases en carrera o imágenes obsoletas en dispositivos reales.
- No se ejecutaron pruebas multi-pestaña, offline/online, feed vacío, vencimiento de retención ni sustitución de imagen con URL constante. Son escenarios identificados por inspección estática y deben validarse con pruebas automatizadas aisladas antes de cambiar el comportamiento.
- La eliminación de miniaturas se hace por URL/ID en IndexedDB; no se considera prueba suficiente de purga del navegador completo. Se requiere una prueba visual con imagen sustituida, misma URL y modo offline/online para determinar qué capa entrega el recurso.



### 7.12 Revisión complementaria — PyS y generación de miniaturas

- PyS mantiene su propio snapshot en localStorage, no en el almacén catalog de IndexedDB. Sus claves separan datos, timestamp y cursor. El feed global transporta sus eventos, pero applyPysCatalogChanges() actualiza la colección por id_problem (formato ISUE-n) y escribe el snapshot/cursor local. Cuando no hay cambios reales, auth.js puede avanzar el cursor con setPysDataCursor() sin descargar la colección completa.
- Si la caché PyS no existe, está invalidada o no puede aplicar un evento, loadPysData() llama getPysData por WRITE/servicio correspondiente; la promesa inFlight evita solicitudes simultáneas dentro de una pestaña y cacheGeneration evita que una respuesta anterior sobrescriba un delta más reciente. El canal entre pestañas indica si PyS debe refrescarse.
- getCatalogChanges() realiza GET con cache no-store y encabezados no-cache/no-store. Cada intento tiene timeout de 5 segundos y se permiten dos reintentos con espera exponencial base de 200 ms (aproximadamente 200 y 400 ms). La telemetría se registra una vez al terminar la operación lógica, no como contador individual de cada intento; por eso no representa necesariamente todos los intentos HTTP.
- cacheItemImages() invoca compressAndStoreThumbnail() para los campos de imagen de cada vehículo precargado. Cuando no existe miniatura válida, esa función puede realizar una descarga fetch adicional de la imagen para convertirla a Blob/Bitmap/Canvas y guardar PNG en IndexedDB. No reutiliza automáticamente la respuesta que el navegador ya descargó para pintar el elemento; existe otra función, compressAndStoreThumbnailFromImage(), diseñada para comprimir desde el elemento ya cargado sin nueva solicitud, pero en el repositorio consultado no se encontró una llamada a esa función fuera de su propia definición.
- La generación está limitada a dos compresiones simultáneas por instancia/pestaña. Hay deduplicación por clave de miniatura y una segunda lectura de IndexedDB cuando el trabajo sale de la cola, para evitar duplicar compresión cuando varias vistas solicitan el mismo recurso. El proceso es opcional y no bloquea la visualización del catálogo; los fallos tienen backoff de cinco minutos por clave.
- La precarga se limita a los últimos 15 registros de Cortes al guardar el catálogo, pero cada registro puede tener varios campos de imagen. El costo real depende de cuántas miniaturas falten en IndexedDB, no equivale a una descarga por cada campo en cada actualización. Para medirlo hay que contar caché hit/miss, bytes y solicitudes de compresión en un perfil de prueba.
- imageObjectUrlCache.js contiene un registro de Object URLs de memoria con presupuesto predeterminado de 64 MiB; libera URL al quedar sin elementos consumidores o cuando los nodos img salen del DOM, y revoca todas al disponer el registro. Esta capa es independiente de IndexedDB y Cache Storage. La inspección de este módulo por sí sola no prueba que todos los componentes de imagen activos lo estén usando ni que una invalidación de miniatura retire inmediatamente un Blob ya asociado a un elemento visible.
- La cola de compresión expone métricas internas de encolado, prioridad, espera, duración, éxitos y fallos, pero no se observó que se integren en serviceTelemetry.js. Esas métricas no deben confundirse con telemetría de solicitudes HTTP ni con datos persistentes de producción.



### 7.13 Síntesis y arquitectura objetivo propuesta (sin implementación)

#### 7.13.1 Flujo objetivo para un aporte con imágenes

1. El formulario genera un opId estable, conserva localmente el payload pendiente y envía la mutación a WRITE.
2. WRITE valida y prepara las imágenes, persiste el aporte durable (Cortes para la ruta clásica o AportesVehiculo para las rutas modernas), confirma la materialización que corresponda y deja identificadas las imágenes vinculadas. Los estados parciales deben seguir siendo recuperables por el mismo opId.
3. WRITE publica a CATALOG únicamente la referencia del cambio: colección, ID estable, operación, requestId y versión/hash del origen. No debe enviar un snapshot que el cliente pueda inventar ni forzar una reconstrucción global.
4. CATALOG construye el snapshot canónico del registro afectado mediante lecturas dirigidas: fila física del vehículo/tutorial, eventos ledger del vehículo o tutorial y dependencias específicas necesarias para esa proyección. La publicación se deduplica y obtiene una revisión monotónica.
5. El feed conserva eventos suficientes para el periodo normal de desconexión. Solo responde reset cuando el cursor es inválido, hay huecos, expiró la retención o el esquema cambió; un feed vacío con revisión cero es una respuesta incremental vacía válida.
6. El cliente aplica upsert/delete por ID, actualiza la vista general y la vista física del vehículo, aplica PyS en su caché separada y guarda snapshot+cursor en una sola transacción IndexedDB.
7. Tras confirmar persistencia, la pestaña emisora notifica a las demás. Las pestañas receptoras leen el snapshot compartido y actualizan memoria sin repetir la descarga de red.
8. Las imágenes usan una versión de contenido estable (hash o imageVersion) en la identidad de caché. Las miniaturas se generan para registros afectados, no se recorren repetidamente registros no modificados. La URL de una imagen reemplazada no debe conservar la misma identidad de caché si el contenido cambió.
9. Un snapshot completo queda reservado para inicio sin caché/cursor, reset real, cursor fuera de retención, evento inválido o incompatibilidad de esquema. El snapshot debe informar la revisión consistente con los datos devueltos o permitir reconciliarla sin perder eventos.

#### 7.13.2 Correcciones priorizadas

| Prioridad | Corrección propuesta | Motivo y validación necesaria |
|---|---|---|
| P0 | Corregir el caso feed vacío/revisión 0 para devolver changes=[] y nextCursor=0 sin reset | Evita que instalaciones nuevas descarguen el catálogo completo en cada sondeo antes del primer aporte. Prueba con feed inicializado sin eventos. |
| P1 | Sustituir la reconstrucción completa de handleGetCatalogData() por constructores canónicos dirigidos por registro | Reduce lecturas de Sheets y duración del ScriptLock. Comparar snapshot dirigido contra snapshot completo para vehículos con ledger, imágenes, VIN, likes y datos suplementarios. |
| P1 | Mantener snapshot y revisión consistentes en la ruta de carga completa | Evita cursor adelantado o desfasado respecto a la instantánea. Pruebas con escritura concurrente entre lectura de revisión y snapshot. |
| P1 | Versionar la identidad de imágenes por contenido (hash/imageVersion) y alinear IndexedDB, Object URLs y Service Worker | Evita que una URL reutilizada sirva una imagen anterior, especialmente offline. Pruebas de reemplazo con misma URL y con URL nueva, online/offline. |
| P1 | Conservar la confirmación de WRITE, el ledger y la idempotencia; agregar reconciliación visible de cargas pending sin referencia | Reduce archivos huérfanos y operaciones parcialmente materializadas sin debilitar recuperación. Simular fallos entre Drive, append, materialización y linked. |
| P2 | Evitar la doble lectura/validación del estado y duplicado entre publishChange() y appendEvent_() | Reduce operaciones Sheets dentro del lock. Pruebas de publicación nueva, duplicada y concurrente. |
| P2 | Enviar al módulo de miniaturas solo IDs/URLs modificados durante un delta | Evita revisar/precargar los últimos 15 vehículos en cada persistencia incremental. Mantener precarga acotada para snapshot inicial. |
| P2 | Reemplazar la lease de polling basada solo en localStorage por Web Locks cuando esté disponible, con fallback robusto | Reduce carreras entre pestañas sin sacrificar la recuperación cuando el navegador no ofrece Web Locks. Prueba de 2–5 pestañas simultáneas. |
| P2 | Medir intentos HTTP individuales, lecturas/escrituras Sheets y operaciones Drive en un entorno de prueba controlado | La telemetría actual registra la operación lógica del navegador, no el costo interno completo ni cada reintento. |
| P3 | Ajustar la retención del feed usando la tasa real de cambios y el tiempo de desconexión esperado | 100 eventos pueden ser insuficientes en periodos de alta actividad; el ajuste requiere métricas reales y límites de Sheets. |
| P3 | Evaluar si la función de compresión desde imagen ya cargada puede reemplazar descargas secundarias de miniaturas cuando el elemento sea CORS-clean | Evita una segunda solicitud cuando ya existe una imagen descargada, sin convertir el caché opcional en requisito de visualización. |

#### 7.13.3 Llamadas que deben conservarse y llamadas candidatas a reducir

- **Conservar:** envío de mutación WRITE; confirmación durable/idempotente; publicación de cambio CATALOG; lectura incremental del feed; lectura de snapshot/cursor local en una transacción; persistencia atómica snapshot+cursor; fallback a snapshot cuando hay reset real; recuperación offline del payload pendiente.
- **Conservar de forma condicional:** consulta checkVehicle/checkOperation según alta y recuperación; lectura getVehicleProjection si la interfaz necesita confirmar una proyección actualizada; refresco de PyS cuando su caché/cursor no coincide; compresión/descarga de miniaturas cuando falta la variante persistida.
- **Reducir o rediseñar:** reconstrucción global del catálogo para un solo ID; doble lectura de estado/deduplicación al publicar; escritura de estado sin cambio en publicación duplicada; snapshot completo ante feed vacío en revisión cero; precarga indiscriminada de imágenes de los últimos 15 vehículos en cada delta; llamadas secundarias de compresión que puedan reutilizar la imagen ya descargada.
- **No contar como equivalentes:** invalidar una miniatura IndexedDB no equivale a borrar Cache Storage, caché HTTP o un Object URL ya asignado; publicar un delta pequeño no significa que el backend lo haya construido con lecturas pequeñas; una métrica lógica no equivale a una llamada HTTP ni a una operación interna de Sheets/Drive.

#### 7.13.4 Reglas de consistencia que no deben sacrificarse

- No avanzar el cursor si el snapshot/delta correspondiente no quedó aplicado y persistido.
- No eliminar un evento durable del ledger solo porque la materialización física falló; debe poder reintentarse.
- No marcar una imagen linked si no se verificó su identidad y al menos una referencia durable.
- No borrar un archivo Drive pending automáticamente sin comprobar que no tenga referencia o una operación recuperable.
- No reemplazar un snapshot completo por un delta cuando falten IDs estables o el tipo de evento no esté soportado.
- No purgar indiscriminadamente la caché local de todos los vehículos para corregir la imagen de un solo aporte.
- No declarar que la producción cumple este flujo hasta contrastar el código desplegado, las hojas y la caché real de al menos un dispositivo de prueba.



### 7.14 Diagramas de extremo a extremo

#### 7.14.1 Aporte, persistencia y publicación

```mermaid
flowchart TD
    A["HTML/add_cortes.html"] --> B["Guardar operación pendiente local: opId + payload + hash"]
    B --> C["POST a WRITE"]
    C --> D["Validar sesión, vehículo, operación e idempotencia"]
    D --> E["Preparar imagen: Base64/URL, MIME, tamaño y SHA-256"]
    E --> F["ImageUploadEvents: reserved"]
    F --> G["Buscar o crear archivo en Drive"]
    G --> H["Verificar archivo y registrar pending"]
    H --> I{"Tipo de aporte"}
    I -->|Alta clásica| J["Cortes + Idempotencia"]
    I -->|Corte/suplementario moderno| K["AportesVehiculo append-only"]
    K --> L["Materializar evento en Cortes"]
    J --> M["Confirmar persistencia"]
    L --> M
    M --> N["Buscar referencias y marcar imagen linked"]
    N --> O["WRITE devuelve catalogChange"]
    O --> P["Segunda solicitud: publicarCatalogChange a CATALOG"]
    P --> Q["Reconstruir snapshot canónico y anexar revisión"]
    Q --> R["Respuesta WRITE / verificación dirigida según ruta"]
    R --> S["Limpiar snapshot local pendiente al confirmar"]
```

#### 7.14.2 Actualización de otros dispositivos

```mermaid
flowchart TD
    A["Pestaña activa: polling 5 s (backoff hasta 30 s)"] --> B["Adquirir lease localStorage"]
    B --> C["GET getCatalogChanges(cursor, limit=50)"]
    C --> D{"Cursor y secuencia válidos"}
    D -->|Sí, hay eventos| E["Aplicar upsert/delete por ID"]
    D -->|Sí, sin eventos| F["Avanzar cursor sin bajar snapshot"]
    D -->|Reset, hueco o cursor vencido| G["GET snapshot completo getCatalogData"]
    E --> H["Actualizar cortes y cortesPhysical"]
    F --> I["Mantener snapshot actual"]
    G --> J["Normalizar snapshot completo"]
    H --> K["Aplicar PyS en caché separada si corresponde"]
    I --> K
    J --> K
    K --> L["IndexedDB: guardar snapshot + cursor en una transacción"]
    L --> M["Guardar copia opcional en Cache Storage"]
    M --> N["BroadcastChannel / storage"]
    N --> O["Otras pestañas leen snapshot local y actualizan memoria"]
```

#### 7.14.3 Ciclo de imagen y caché local

```mermaid
flowchart TD
    A["URL de imagen en snapshot físico"] --> B["Comparar vehículo/campo anterior y nuevo"]
    B --> C{"¿Cambió URL?"}
    C -->|Sí| D["Eliminar variantes antiguas/nuevas de miniatura en IndexedDB"]
    C -->|No| E["Conservar miniatura existente"]
    D --> F["Guardar snapshot y cursor"]
    E --> F
    F --> G["Precarga de imágenes de los últimos 15 vehículos"]
    G --> H["Si falta miniatura: fetch + compresión PNG"]
    H --> I["IndexedDB thumbnails: TTL 90 días / máximo 500"]
    G --> J["Service Worker: imágenes network-first"]
    J --> K["Cache Storage: respaldo hasta 150 imágenes"]
    K --> L["Si no hay red: puede entregar copia offline anterior"]
```

#### 7.14.4 Lectura de los diagramas

- El aporte se confirma primero en WRITE; publicar el delta en CATALOG es una segunda solicitud lógica. La publicación no es una escritura directa del navegador en el feed: CATALOG valida el origen y construye el snapshot.
- El cliente no descarga todas las colecciones en un ciclo incremental normal. Descarga el feed, aplica solo los registros afectados y guarda el snapshot resultante. La descarga completa queda como recuperación ante reset, cursor inválido/vencido, ausencia de caché/cursor o evento no aplicable.
- La caché de imágenes es independiente de la revisión del catálogo. Un delta puede actualizar los datos correctamente y, aun así, una capa de imagen conservar temporalmente una copia anterior si la URL no cambia o el dispositivo permanece offline.

### 7.15 Matriz consolidada de solicitudes y operaciones

| Escenario | Solicitudes HTTP lógicas observadas | Operaciones internas principales | Condición / observación |
|---|---|---|---|
| Alta de vehículo nuevo con corte e imagen | checkVehicle; checkOperation si corresponde; addOrUpdateCut; publishCatalogChange; getVehicleProjection | Validación, Idempotencia pending/completed, Drive, ImageUploadEvents, escritura de Cortes, publicación del snapshot | Estimación estática de hasta 5 solicitudes lógicas en el flujo normal descrito; varía con VIN, recuperación y fallos. |
| Corte adicional en vehículo existente | checkOperation cuando se requiere; addOrUpdateCut; publishCatalogChange; getVehicleProjection | Drive por imagen, ledger AportesVehiculo, materialización en Cortes, ImageUploadEvents linked | El append del ledger es durable; la materialización puede reintentarse con el mismo opId. |
| Apertura/alimentación suplementaria | addSupplementaryInfo; publishCatalogChange; getVehicleProjection/verificación según ruta | Preparar imágenes, append de eventos opening/feed, lectura ledger, materialización, vinculación | La verificación suplementaria posterior no revierte el aporte si falla; algunas rutas legacy escriben directamente en Cortes. |
| Sondeo incremental normal | getCatalogChanges (una página, normalmente) | Leer estado/eventos retenidos, validar secuencia y devolver snapshots por ID | No debe llamar getCatalogData si el cursor está vigente y los eventos son aplicables. |
| Recuperación de más de 50 eventos | getCatalogChanges por página | Hasta dos páginas normalmente dentro de la retención actual de 100; el cliente tiene máximo cinco iteraciones | Si falta una revisión o excede retención, requiere snapshot completo. |
| Snapshot inicial o reset real | getCatalogFeedHead + getCatalogData | Leer revisión actual y reconstruir todas las colecciones; guardar snapshot/cursor | Dos solicitudes CATALOG separadas en la ruta inicial observada; el head no es por sí mismo una lectura del catálogo. |
| PyS desalineado o sin caché | getPysData | Leer colección PyS y guardarla en localStorage | PyS tiene caché independiente; el feed evita esta llamada cuando la colección y cursor ya están alineados. |
| Miniatura faltante para imagen nueva | No forma parte del POST del aporte; fetch de imagen desde el navegador | Descargar imagen, decodificar, comprimir PNG, guardar Blob en IndexedDB | Opcional y asíncrona; máximo dos compresiones simultáneas por pestaña. Puede ser una solicitud de imagen adicional. |

**Advertencia de conteo:** la matriz expresa solicitudes lógicas reconocidas en el código. No equivale a número exacto de intentos HTTP por reintentos, ni a operaciones SpreadsheetApp/Drive dentro de cada servicio. El número real requiere telemetría por intento y pruebas instrumentadas en entorno aislado.



### 7.16 Matriz de registros y campos contractuales

| Registro | Encabezados contractuales observados | Qué debe existir para operar | Papel / obligatoriedad |
|---|---|---|---|
| Cortes | Esquema físico de vehículo y sus campos de catálogo; el mapeo usa encabezados dinámicos para VIN y campos de testigo | Fila del vehículo con ID estable y campos de la operación que se está materializando | Registro físico vigente. Los campos concretos del aporte dependen de tipo de corte, slot, apertura o alimentación. No debe confundirse con el ledger de eventos. |
| AportesVehiculo | eventId, opId, vehicleId, operationHash, kind, payloadJson, actorId, actorName, createdAt, status, supersedesEventId | Las 11 columnas forman el contrato validado; el evento necesita identidad, vehículo, hash, tipo, payload, fecha y estado para ser reproducible | Ledger append-only de las rutas modernas. Actor y supersedes son trazabilidad/relación, pero forman parte del esquema validado. |
| Idempotencia | opId, vehicleId, slotIndex, timestamp, status, operationHash | Las seis columnas forman el esquema. opId, vehicleId, slotIndex, timestamp y status se validan para cada fila activa; operationHash puede estar vacío en registros heredados, pero las nuevas mutaciones lo calculan y comparan | Principalmente para alta clásica y recuperación. El código contempla Idempotencia_Cortes como hoja alternativa si la primaria no es compatible y la alternativa es segura. |
| ImageUploadEvents | eventId, token, operationKey, folderId, mimeType, sizeBytes, contentHash, fileId, fileUrl, state, referencesJson, fileName, createdAt, lastError | Las 14 columnas se validan. Token/operationKey/carpeta/MIME/tamaño/hash identifican la carga; fileId/URL/estado siguen el archivo; referencias, nombre, fecha y error permiten reconciliar | Diario append-only de transiciones por imagen; puede crearse automáticamente al iniciar una carga. No sustituye Cortes ni AportesVehiculo. |
| CatalogChangeState | schemaVersion, revision, minRevision, updatedAt | Una fila de estado válida; revision no negativa y minRevision entre 1 y revision+1 | Controla revisión actual y límite inferior de eventos retenidos. |
| CatalogChangeEvents | revision, collection, recordId, operation, snapshotJson, createdAt, sourceService, sourceOperation, sourceRequestId, resetRequired | Cada evento debe tener revisión consecutiva, operación válida, colección/ID o reset global, origen y solicitud; upsert exige snapshot y delete/reset no lo llevan | Feed incremental con retención móvil de 100 eventos; no es historial permanente. |
| Descripción Drive | Metadatos GPSpediaImageUpload v2: token, operationKey, folderId, mimeType, sizeBytes, contentHash, estado, nombre y referencias | Debe coincidir con el archivo y el evento de ImageUploadEvents; MIME, tamaño, hash, carpeta y token se vuelven a verificar | Metadatos auxiliares junto al archivo; no reemplazan el registro del aporte ni la evidencia del journal. |

#### Reglas para interpretar los campos

- **Columna requerida no significa que todas las filas históricas tengan valor.** En Idempotencia, el esquema exige la columna operationHash, pero el normalizador permite valor vacío en registros heredados; las nuevas operaciones deben suministrar la huella para comprobar que un opId no se reutilice con contenido diferente.
- **AportesVehiculo e ImageUploadEvents son append-only.** Sus filas documentan eventos/transiciones; no se deben tratar como una tabla que se sobrescribe con el último estado. La proyección del estado actual se reconstruye a partir de sus eventos.
- **Cortes es la materialización física actual.** Una fila correcta en AportesVehiculo no prueba por sí sola que Cortes ya esté materializado; ambos estados deben reconciliarse.
- **CatalogChangeEvents es una cola de sincronización con retención limitada.** Si un dispositivo queda fuera de la ventana, el snapshot completo es el mecanismo de recuperación previsto.
- **El archivo Drive no es el registro maestro.** Su descripción y contenido se verifican contra ImageUploadEvents y las referencias de Cortes/AportesVehiculo; no debe considerarse vinculado solo porque exista en la carpeta.



### 7.17 Pruebas aisladas ejecutadas contra código fuente de la rama

Fecha: 2026-12-14. Se extrajeron en memoria las funciones reales de la rama y se ejecutaron con dobles de prueba (fake Spreadsheet/LockService, localStorage compartido, Cache Storage, fetch y tareas diferidas). No se invocaron URLs de Apps Script, hojas reales ni carpetas de Drive. Los SHA indicados identifican exactamente los archivos de origen utilizados.

| Prueba | Archivo / SHA de origen | Resultado | Observación |
|---|---|---|---|
| Feed vacío, cursor 0 | JS/Services/catalog.js — 1d5e0c225a543e1111989fc13f9c99ac88ed6bbd | **FALLA (hallazgo confirmado)** | El código devuelve resetRequired=true, changes=[], currentRevision=0, minRevision=1, nextCursor=0. El resultado correcto para un feed inicializado vacío y cursor 0 sería resetRequired=false, sin cambios y cursor 0. Reproduce el problema detectado en auditoría. |
| Publicación nueva, revisión monotónica y lectura incremental | JS/Services/catalog.js — 1d5e0c225a543e1111989fc13f9c99ac88ed6bbd | **PASA** | La primera publicación crea revisión 1 y el feed devuelve un evento para cursor 0. |
| Idempotencia de publicación repetida | JS/Services/catalog.js — 1d5e0c225a543e1111989fc13f9c99ac88ed6bbd | **PASA con redundancia** | Repetir mismo service + operation + requestId devuelve duplicate=true y no agrega otra fila. Aun así, el camino duplicado vuelve a escribir y confirmar CatalogChangeState aunque la revisión no avance. |
| Retención y cursor vencido | JS/Services/catalog.js — 1d5e0c225a543e1111989fc13f9c99ac88ed6bbd | **PASA** | Con retención simulada de dos eventos, al publicar tres conserva revisiones 2 y 3; cursor 0 recibe reset y cursor 1 recupera ambas revisiones. |
| Snapshot suministrado por el navegador | JS/Services/catalog.js — 1d5e0c225a543e1111989fc13f9c99ac88ed6bbd | **PASA** | publishChange rechaza la propiedad snapshot en change; el servidor conserva la responsabilidad de reconstruir el snapshot canónico. |
| Cursor negativo | JS/Services/catalog.js — 1d5e0c225a543e1111989fc13f9c99ac88ed6bbd | **PASA** | El feed rechaza un cursor negativo antes de consultar eventos. |
| Upsert por ID, conservación de otros vehículos y propiedades | JS/Frontend/offline.js — 1595785958edb137317c7ccef721553df99ebc1d | **PASA** | Actualiza el vehículo objetivo y conserva los demás registros y propiedades del snapshot. |
| Delete por ID | JS/Frontend/offline.js — 1595785958edb137317c7ccef721553df99ebc1d | **PASA** | Elimina solo el registro cuyo ID coincide. |
| Evento PyS dentro del feed principal | JS/Frontend/offline.js — 1595785958edb137317c7ccef721553df99ebc1d | **PASA** | El snapshot principal no cambia; PyS se procesa por su ruta/caché independiente. |
| Reset, colección no soportada, ID base inválido y upsert con ID discordante | JS/Frontend/offline.js — 1595785958edb137317c7ccef721553df99ebc1d | **PASA** | El consumidor solicita reset o rechaza el snapshot/evento inválido, sin inventar claves. |
| Imágenes: red primero y respaldo offline | service-worker.js — b357f23ccff9faf2e1c6fe635de85f184be3918e | **PASA** | Con fetch/Cache Storage simulados, se solicitó una imagen, se reemplazó su contenido manteniendo exactamente la misma URL y se comprobó que la respuesta online actualizó la caché; al desconectar la red, el Service Worker entregó la versión nueva almacenada. Las tres solicitudes usaron cache:'reload'. No se prueba CDN ni caché HTTP real. |
| Límite de compresiones simultáneas | JS/Frontend/thumbnailCompressionQueue.js — ff4ee0cbfd14f589278adcb1e23ebc8fc8f52ad4 | **PASA** | Con cinco tareas diferidas y límite 2, el máximo activo observado fue 2; las cinco finalizaron y la cola terminó vacía. |
| Carrera de lease entre pestañas | JS/Frontend/auth.js — 728becaf87f59045d40de9cb92ab1fd10557a067 | **FALLA (riesgo reproducido)** | Se intercalaron las lecturas iniciales de dos pestañas sobre una lease vacía. Ambas funciones devolvieron true y ambas pudieron iniciar un sondeo; la última escritura quedó como propietaria. La verificación posterior no convierte localStorage en un lock atómico. |

#### 7.17.1 Interpretación de las pruebas

- Las pruebas de feed y aplicación de deltas ejecutaron las funciones de la rama, no una reimplementación conceptual. Las dependencias de Google Apps Script se sustituyeron por dobles en memoria; por eso validan lógica de negocio y no latencia, cuotas, permisos ni comportamiento de Sheets/Drive reales.
- La prueba de Service Worker ejecutó el archivo real con implementaciones simuladas de fetch y Cache Storage. Confirma la estrategia de red primero para imágenes y el respaldo offline; no puede validar cabeceras de Drive/CDN ni el comportamiento de un navegador móvil físico.
- La prueba de lease reproduce un intercalado posible, no mide frecuencia de carrera en producción. Sí demuestra que el algoritmo no garantiza exclusión mutua.
- La cola de compresión limita simultaneidad dentro de una instancia JavaScript; no limita globalmente dos o más pestañas, porque cada pestaña mantiene su propia cola.
- No se ejecutaron pruebas end-to-end del formulario, WRITE, Drive, hojas de Google, Apps Script desplegados, autenticación real, navegador Android ni Cache Storage físico. La clonación local del repositorio mediante Git no fue posible desde el entorno de ejecución por falta de resolución de red hacia github.com; las funciones reales se obtuvieron de GitHub y se ejecutaron en memoria. No se presenta esto como una instalación completa del repositorio en disco.
- No se modificó código de producción ni se enviaron solicitudes a los servicios desplegados. La premisa de equivalencia entre despliegue y repositorio se acepta para el alcance de estas pruebas, pero no se verificó por consulta directa.

#### 7.17.2 Correcciones confirmadas para el plan

1. Corregir getChanges() para aceptar feed sin eventos cuando cursor=0 y currentRevision=0; conservar reset para cursor inválido, vencido, hueco o evento corrupto.
2. Evitar la segunda escritura de estado en el camino de publicación duplicada. Mantener la deduplicación dentro del lock.
3. Evaluar reemplazo de lease localStorage por Web Locks, o una coordinación con fencing token/propietario y verificación que no permita que dos pestañas se consideren propietarias del mismo ciclo.
4. Mantener el diseño de Service Worker red-primero para imágenes y verificar en un navegador real la sustitución de contenido con URL constante; no borrar todas las cachés por cada aporte.
5. Conservar las pruebas de delta por ID como regresión: un cambio de un vehículo nunca debe borrar ni reescribir semánticamente los otros vehículos del snapshot.


### 7.18 Doble sondeo del feed CATALOG y reconstrucciones completas redundantes

Fecha: 2026-12-14. Revisión estática de los archivos actuales de la rama. Este hallazgo se basa en rutas de ejecución y llamadas identificables en el código; no representa una medición de tráfico de producción.

#### Evidencia

- `JS/Frontend/auth.js` mantiene el sincronizador principal de catálogo:
  - `CATALOG_POLL_INTERVAL_MS = 5000` y máximo de 30 segundos.
  - `runCatalogPoll_()` comprueba la sesión, respeta el estado de conexión y adquiere una lease por usuario antes de llamar `loadInitialData(true, { silent: true, fromPoll: true })`.
  - `loadInitialData()` recupera el cursor de `offline.getCatalogSyncState()`, consulta el feed desde ese cursor, aplica deltas por ID y persiste snapshot/cursor. La coordinación entre pestañas usa BroadcastChannel o el evento storage.
- `JS/Frontend/ui.js` declara un segundo sincronizador independiente:
  - Inicializa `catalogFeedCursor_ = 0` y `catalogFeedInitialized_ = false`.
  - Ejecuta `startCentralCatalogChangePolling_()` al evaluar el módulo; no espera a que exista una sesión.
  - Consulta `getCatalogChanges(catalogFeedCursor_, 50)` y repite cada 30 segundos, además de hacerlo al recuperar foco/visibilidad.
  - Cuando detecta cambios, llama `routeAction("getCatalogData", { forceRefresh: true })` y ejecuta `performSilentSync(response.data)`, es decir, descarga y aplica una instantánea completa en vez de aplicar los eventos por ID.
  - Mantiene cursor solo en memoria del módulo: no recupera el cursor persistido de IndexedDB, no comparte la lease del sincronizador de AUTH y no usa el canal de coordinación entre pestañas para evitar su propio sondeo.
- `JS/Frontend/api-config.js` implementa `getCatalogChanges(cursor, limit, sessionPayload, options)` como una solicitud GET directa al endpoint CATALOG. El cuerpo de esta función no incorpora `sessionPayload` a la URL ni a la solicitud; el feed se consulta sin enviar la sesión desde este helper.
- El sondeo de `ui.js` tampoco comprueba `navigator.onLine` antes de consultar. Si no hay conexión, registra el error y vuelve a intentarlo en el siguiente intervalo fijo de 30 segundos; el sondeo de AUTH sí pausa el temporizador cuando recibe el evento offline.

#### Hallazgo y efecto

**Hallazgo confirmado en el código: existen dos rutas de polling activas para el mismo feed CATALOG.**

1. En una misma pestaña pueden ejecutarse el sondeo incremental de AUTH (normalmente cada 5 segundos) y el sondeo independiente de UI (cada 30 segundos). Ambos consultan el mismo feed.
2. Cuando UI detecta cualquier cambio, descarga el catálogo completo. Esto duplica trabajo con AUTH, que ya consulta el mismo evento y puede aplicar el delta por ID sin descargar todas las colecciones.
3. Como el cursor de UI comienza en cero en cada carga del módulo, una página que ya tenga revisiones publicadas puede volver a procesar eventos antiguos y provocar una descarga completa al iniciar, aunque la instantánea local y el cursor persistido ya estén actualizados.
4. El sondeo de UI carece de coordinación entre pestañas. Cada pestaña puede mantener su propio temporizador y solicitar el feed/instantánea completa, incluso cuando AUTH haya elegido una pestaña coordinadora.
5. El sondeo de UI se inicia sin esperar la sesión y el helper GET no envía credenciales de sesión. Esto confirma que el cliente intenta consultar el feed antes del inicio de sesión; no permite concluir, sin revisar el servicio desplegado, qué controles de acceso aplica el backend al endpoint GET.

**Impacto probable:** solicitudes de feed adicionales, lecturas completas de catálogo que no son necesarias para el ciclo incremental, procesamiento repetido de snapshots y mayor consumo de Apps Script/Sheets y ancho de banda. El impacto cuantitativo requiere instrumentación o prueba controlada de navegador.

#### Clasificación

- Doble sondeo del mismo feed: **confirmado por inspección estática**.
- Descarga completa desde UI al detectar cambios: **confirmada por inspección estática**.
- Sondeo UI sin cursor persistido ni coordinación de pestañas: **confirmado por inspección estática**.
- Número de solicitudes duplicadas en producción, latencia y consumo de cuotas: **pendiente de medición**.
- Autorización efectiva del endpoint GET en CATALOG: **no verificable desde el App Shell**; requiere revisar el código desplegado del servicio CATALOG.

#### Recomendación registrada (sin implementación)

Evaluar la consolidación del polling en un único coordinador. La ruta de UI debería dejar de iniciar un sondeo paralelo y consumir las actualizaciones ya aplicadas por AUTH/BroadcastChannel. Mantener el uso de delta por ID para cambios ordinarios y reservar `getCatalogData` completo para reset real, cursor vencido, snapshot ausente/corrupto o evento no aplicable. Antes de retirar la ruta paralela, comprobar si tiene alguna responsabilidad funcional adicional no cubierta por AUTH.

### 7.19 Cobertura incompleta de la telemetría de solicitudes HTTP

Fecha: 2026-12-14. Hallazgo por inspección estática de `JS/Frontend/api-config.js`, `JS/Frontend/catalogRequest.js` y `JS/Frontend/serviceTelemetry.js`.

#### Evidencia

- `routeAction()` registra un evento en `recordBrowserServiceTraffic()` al finalizar la llamada superior, usando el servicio y la acción de esa llamada.
- `routeActionInternal_()` puede ejecutar una segunda solicitud de servicio al publicar un delta o un reset:
  - `publishCatalogChangeAfterMutation_()` llama a `routeActionInternal_("publishCatalogChange", ...)`.
  - `publishCatalogResetAfterMutation_()` también utiliza la ruta interna.
  - Estas llamadas internas no pasan por una nueva envoltura de `routeAction()`; por tanto, la telemetría exterior registra la acción original (por ejemplo WRITE) y no registra necesariamente un evento independiente para la solicitud CATALOG que se ejecutó después.
- `getCatalogChanges()` usa `runCatalogRequestWithRetry()` con timeout de 5 segundos y dos reintentos permitidos. El helper de reintentos puede ejecutar hasta tres intentos de fetch, pero `getCatalogChanges()` llama a `recordBrowserServiceTraffic()` una sola vez en su bloque `finally`, al terminar el conjunto de intentos.
- `serviceTelemetry.js` conserva eventos de la sesión actual en memoria, con un máximo de 200 eventos, y agrega contadores por hora durante una ventana de 24 horas. No persiste ni transmite esas métricas.

#### Hallazgo

**La telemetría no representa de forma completa el número de solicitudes HTTP físicas ni separa todas las llamadas entre servicios.**

1. Una mutación WRITE/FEEDBACK que publique un delta/reset puede generar una solicitud HTTP adicional a CATALOG sin un evento de telemetría separado para esa solicitud interna.
2. Los reintentos internos de `getCatalogChanges()` se agrupan en un solo evento; los intentos fallidos anteriores a la respuesta final no aparecen como eventos individuales.
3. Por lo anterior, los conteos por servicio/acción pueden subestimar el tráfico real y atribuir una operación encadenada solo al servicio de entrada.

#### Consecuencia

Los indicadores del panel de tráfico del navegador no deben usarse como conteo exacto de solicitudes HTTP, ni como desglose completo del tráfico WRITE → CATALOG o FEEDBACK → CATALOG. Sí ofrecen una aproximación de llamadas superiores y resultados agregados, con cobertura distinta según la ruta utilizada.

#### Clasificación y recomendación (sin implementación)

- Subregistro de la publicación interna WRITE/FEEDBACK → CATALOG: **confirmado por inspección estática**.
- Agrupación de reintentos de `getCatalogChanges()` en un único evento: **confirmada por inspección estática**.
- Diferencia numérica real respecto al tráfico de producción: **pendiente de medición**.
- Recomendación: instrumentar cada intento de transporte en el límite HTTP común, asignando un identificador de correlación a la solicitud lógica y un identificador por intento. Registrar también las llamadas internas a CATALOG sin duplicar el evento de la operación superior. Mantener separadas las métricas de operación lógica, solicitud HTTP e intento HTTP.

### 7.20 Error reproducible en la consulta de estado de cargas administrativas sin evento

Fecha: 2026-12-14. Revisión de `JS/Services/admin.js`, función `handleGetAdminImageUploadStatus()`.

#### Evidencia

- La acción `getAdminImageUploadStatus` está registrada en el mapa de acciones de `JS/Frontend/api-config.js` como acción del servicio ADMIN y se despacha en `JS/Services/admin.js`.
- Cuando la hoja `ImageUploadEvents` existe, la función construye `operationKey` y busca los eventos asociados.
- Si no encuentra eventos, retorna `currentImageUrl: materializedImageUrl`.
- En el archivo completo, `materializedImageUrl` aparece una sola vez: en esa expresión. No existe declaración local ni otra definición en el archivo.
- Se ejecutó la función aislada extraída del código de la rama, con parámetros válidos, hoja existente y búsqueda sin resultados. El escenario termina con `ReferenceError: materializedImageUrl is not defined`.

#### Hallazgo

**Error reproducido:** el endpoint de estado falla en la rama `ImageUploadEvents` existente + operación no encontrada, en lugar de responder `not_found`.

La rama en la que la hoja no existe sí devuelve un resultado `not_found` normal. Por tanto, el comportamiento depende de si el journal ya fue inicializado.

Además, cuando sí existen eventos, la función asigna `currentImageUrl = ""` y calcula `superseded` comparando la URL nueva contra esa cadena vacía. Ese indicador no representa la comparación real contra la referencia vigente; el propio comentario de la función indica que la versión vigente debe obtenerse desde CATALOG.

#### Impacto y clasificación

- Error de referencia en la rama sin coincidencias: **confirmado mediante prueba aislada**.
- Indicador `superseded` calculado sin la referencia actual: **confirmado por inspección estática**.
- Uso efectivo de esta consulta por el frontend actual y frecuencia del caso: **pendiente de rastreo E2E**; la acción está expuesta por el router.

Recomendación registrada, sin implementación: devolver un estado `not_found` válido sin referencias a variables inexistentes y calcular `superseded` únicamente después de comparar con la proyección vigente obtenida desde CATALOG.

### 7.21 Falta de exclusión por operación durante la reserva y creación de imágenes

Fecha: 2026-12-14. Revisión de `JS/Services/write.js` y `JS/Services/admin.js`.

#### Evidencia

- En WRITE, `uploadImageToDriveWithShortLedgerLocks_()` se ejecuta fuera del ScriptLock global mediante `runWriteDriveWorkOutsideScriptLock_()` en los flujos de alta/recuperación de cortes y cargas suplementarias.
- Pese al nombre `WithShortLedgerLocks`, el cuerpo de `uploadImageToDriveWithShortLedgerLocks_()` no adquiere `LockService` ni otro mecanismo de exclusión antes de:
  1. buscar eventos por `operationKey`;
  2. leer y proyectar eventos por token;
  3. anexar el estado `reserved`;
  4. buscar archivos en Drive y crear uno si no encuentra;
  5. anexar el estado `pending`.
- En ADMIN, la ruta activa `handleUploadAdminImage()` también llama a `uploadImageToDrive()` antes de anexar el evento de contribución. La función homónima de ADMIN repite la secuencia de lectura, reserva y creación sin adquirir un lock de operación alrededor de ImageUploadEvents/Drive.
- Los append verifican por lectura que se escribió un eventId, pero esa verificación no serializa dos solicitudes que ejecutan la búsqueda y creación al mismo tiempo.
- La proyección detecta más de un `fileId` para un token y lo clasifica como `requires_review`; esto evita elegir silenciosamente un archivo ganador, pero no evita que ambos archivos hayan sido creados.

#### Hallazgo y riesgo

**Riesgo de carrera concurrente confirmado por estructura del código; duplicación física no medida en un entorno E2E.**

Dos solicitudes simultáneas con el mismo `operationKey` y contenido pueden leer un journal todavía vacío, anexar reservas independientes y no encontrar todavía un archivo en Drive. Ambas pueden crear un archivo. La lectura posterior detectaría varios IDs y elevaría la operación a `requires_review`, pero los archivos creados pueden quedar en Drive para reconciliación manual.

La misma condición puede ocurrir si una solicitud se reintenta mientras la primera continúa ejecutando la fase Drive, especialmente porque WRITE libera su ScriptLock para ejecutar ese trabajo.

#### Clasificación y recomendación (sin implementación)

- Ausencia de exclusión en las funciones de carga: **confirmada por inspección estática**.
- Resultado duplicado bajo concurrencia real: **riesgo derivado, pendiente de prueba controlada con dos ejecuciones simultáneas**.
- Recomendación: usar una reserva atómica/lock de corta duración por `operationKey` o token, liberar el lock durante la operación Drive larga y volver a validar la propiedad con un identificador de fencing antes de confirmar. La deduplicación debe cubrir tanto la reserva del journal como la creación/reutilización del archivo.

### 7.22 La reconciliación por lotes no limita el recorrido de ImageUploadEvents ni de referencias

Fecha: 2026-12-14. Revisión de `handleReconcilePendingImageUploads()`, `reconcileImageUploadEventsForAdmin_()` y `getImageUploadReferenceMap_()` en `JS/Services/admin.js`.

#### Evidencia

- `handleReconcilePendingImageUploads()` acepta `startRow` y `limit` (máximo 100) y aplica ese rango únicamente a las filas del ledger heredado `ImageUploadLedger`.
- En cada ejecución, antes de clasificar los registros, construye `referenceMap` recorriendo todas las filas de `Cortes` y todas las filas de `AportesVehiculo`.
- Después llama a `reconcileImageUploadEventsForAdmin_()`, que vuelve a leer todas las filas de `ImageUploadEvents`, agrupa todos los eventos por token y procesa todos los grupos. No recibe `startRow`, cursor ni límite.
- En el flujo normal de carga, `readImageUploadEventsByTokenForAdmin_()` y `findImageUploadEventsByOperationKeyForAdmin_()` llaman a `readImageUploadEventsForAdmin_()`, que lee todas las filas y todas las columnas del journal antes de filtrar por token/operación.
- El journal es append-only: las transiciones se agregan, no sustituyen los eventos anteriores.

#### Hallazgo

**El parámetro de lote no limita el trabajo total de reconciliación.** Aunque el ledger heredado se procese por páginas, cada llamada puede volver a escanear la totalidad de ImageUploadEvents y de las referencias en Cortes/AportesVehiculo. A medida que crezcan las hojas, el costo de cada lote seguirá dependiendo del histórico completo.

También hay lecturas repetidas en una sola carga: búsqueda por operación, lectura por token, lectura posterior a Drive y lectura de confirmación vuelven a cargar el journal completo en la ruta ADMIN. WRITE usa TextFinder para la operación, pero la consulta por token sigue leyendo todas las filas.

#### Clasificación y recomendación (sin implementación)

- Alcance limitado de `startRow/limit` al ledger heredado: **confirmado por inspección estática**.
- Escaneo completo del journal y del mapa de referencias en cada reconciliación: **confirmado por inspección estática**.
- Impacto real en tiempo/cuotas: **pendiente de medición con volúmenes productivos**.
- Recomendación: paginar ImageUploadEvents por rango/cursor, mantener un índice de operación/token y construir el mapa de referencias una sola vez por ejecución o mantener un índice reconciliable. No reducir verificaciones de integridad; reducir lecturas repetidas de los mismos datos.

### 7.23 Ruta heredada de información suplementaria sin ledger append-only

Fecha: 2026-12-14. Revisión de `handleAddSupplementaryInfo()` en `JS/Services/write.js` y del formulario actual `HTML/add_cortes.html`.

#### Evidencia

- Cuando el payload contiene `contributionOpIds`, WRITE valida IDs independientes para apertura y alimentación, anexa eventos `opening`/`feed` en `AportesVehiculo` y materializa esos eventos en `Cortes`.
- Cuando `contributionOpIds` no está presente, la función conserva una ruta alternativa: prepara las imágenes, adquiere ScriptLock y llama directamente a `handleAddSupplementaryInfoLocked()`.
- Esa ruta alternativa persiste los campos suplementarios directamente en la fila física de `Cortes`; no anexa eventos `opening`/`feed` a `AportesVehiculo` ni aplica los identificadores de operación separados de la ruta nueva.
- El formulario actual genera y envía `contributionOpIds` en el flujo suplementario revisado.

#### Hallazgo y alcance

Existe una ruta de compatibilidad que puede producir escrituras físicas sin el historial append-only usado por la ruta actual. No es evidencia de que el formulario actual esté omitiendo los IDs; el riesgo corresponde a clientes antiguos, integraciones o llamadas manuales que sigan enviando el payload anterior.

Esto puede crear diferencias de trazabilidad entre aportes suplementarios, aunque la información física en `Cortes` se haya guardado correctamente.

#### Clasificación y recomendación (sin implementación)

- Existencia de la ruta sin ledger: **confirmada por inspección estática**.
- Uso por clientes en producción: **no verificado**.
- Recomendación: medir/registrar la versión de cliente que llama la acción y definir una política explícita de compatibilidad. Si se conserva la ruta heredada, documentar su menor trazabilidad y asegurar idempotencia equivalente; no retirarla sin verificar que no existan clientes antiguos.

### 7.24 Relectura completa de referencias por cada imagen que se vincula

Fecha: 2026-12-14. Revisión de `markImageUploadLinkedWithShortLedgerLock_()` y `getImageUploadReferences_()` en `JS/Services/write.js`.

#### Evidencia

- Cada llamada a `markImageUploadLinked()` ejecuta `getImageUploadReferences_(fileId)` para confirmar dónde aparece la imagen.
- Para cada imagen, la función lee el rango completo de filas de `Cortes` y todas las columnas utilizadas de la hoja.
- También lee todas las filas de `AportesVehiculo`, incluyendo `payloadJson`, y analiza los payloads para localizar la referencia al archivo.
- Los flujos de alta de vehículo/corte y de información suplementaria llaman a `markImageUploadLinked()` una vez por cada URL cargada, después de terminar la escritura principal.
- Por tanto, si una misma operación carga dos imágenes, el escaneo de Cortes y AportesVehiculo puede repetirse dos veces dentro de esa operación. El mismo patrón se repite en operaciones posteriores, aunque la estructura de las hojas no haya cambiado.

#### Hallazgo

**La confirmación de referencias tiene un costo proporcional al histórico completo y se repite por archivo.** Es una comprobación de integridad válida, pero el mismo conjunto de datos se vuelve a leer para cada imagen. A diferencia de una búsqueda por ID, no se limita a la fila/vehículo relacionado.

#### Clasificación y recomendación (sin implementación)

- Lectura completa de ambas hojas por cada imagen vinculada: **confirmada por inspección estática**.
- Impacto cuantitativo en cuotas/tiempo: **pendiente de medición**.
- Recomendación: construir un mapa de referencias una sola vez por operación de WRITE y reutilizarlo para todas las imágenes de esa operación, o mantener un índice reconciliable. La verificación debe seguir considerando tanto las referencias materializadas en Cortes como los eventos durables de AportesVehiculo.

### 7.25 Cierre de la auditoría estática de código fuente

La auditoría de la rama `GPSpedia2.2.5_work` queda completada en el alcance que permite inspeccionar y ejecutar código fuente aislado, sin modificar el sistema. Se revisaron el formulario de aportes, transporte de acciones, WRITE, ADMIN, CATALOG, feed incremental, registros de idempotencia, ledger de contribuciones, cargas Drive, journal de imágenes, reconciliación administrativa, persistencia offline, Service Worker, miniaturas, sondeo y telemetría.

#### Conclusiones principales

1. **El patrón correcto de actualización selectiva existe:** el feed CATALOG transporta cambios por colección/ID y el cliente aplica upsert/delete sobre el registro afectado. Los otros vehículos se conservan. El reset debe reservarse para cursor vencido, snapshot ausente/inválido o evento no aplicable.
2. **La publicación del delta sigue siendo costosa:** para cortes/tutoriales, CATALOG reconstruye una instantánea amplia desde Sheets para resolver el snapshot canónico. El transporte puede ser selectivo aunque la preparación del evento no lo sea.
3. **El cliente tiene un polling paralelo innecesario:** AUTH y UI consultan el mismo feed con cursores/coordinación diferentes; UI puede forzar una descarga completa.
4. **La telemetría no es un contador HTTP físico:** agrupa reintentos y no separa todas las llamadas internas entre servicios.
5. **La persistencia está dividida por responsabilidad:** Cortes materializa el estado físico; AportesVehiculo conserva eventos de contribución; Idempotencia cubre principalmente altas/recuperación clásica; ImageUploadEvents registra transiciones de archivos; CatalogChangeEvents conserva una ventana móvil para sincronización.
6. **El ciclo de imágenes verifica contenido e identidad:** MIME, tamaño, SHA-256, token, carpeta, archivo y referencias se contrastan. Estas garantías son importantes y no deben eliminarse para reducir llamadas.
7. **Hay costos repetidos y riesgos de concurrencia:** lecturas completas del journal y referencias, escaneo por cada imagen, y ausencia de exclusión por operationKey durante la reserva/creación Drive.
8. **Hay rutas de compatibilidad:** el payload suplementario sin contributionOpIds conserva una ruta que escribe directamente en Cortes sin el ledger moderno.
9. **Se detectó un error reproducible en la consulta de estado administrativo:** la rama sin eventos hace referencia a una variable no definida.
10. **Los dos hallazgos de pruebas previas siguen pendientes:** feed vacío con cursor cero y lease localStorage entre pestañas. No se corrigieron.

#### Prioridades recomendadas, sin implementar

| Prioridad | Hallazgo | Acción a considerar |
|---|---|---|
| Crítica | Feed vacío cursor 0 devuelve reset | Corregir contrato de cursor/feed y agregar regresión |
| Alta | Lease localStorage permite dos propietarios | Sustituir por coordinación realmente exclusiva |
| Alta | Doble polling AUTH/UI y snapshot completo paralelo | Consolidar en un coordinador y delta por ID |
| Alta | Carga de imagen concurrente sin lock por operationKey | Reservar atómicamente y usar fencing antes de confirmar |
| Alta | Estado ADMIN falla cuando no hay evento | Corregir rama not_found y prueba aislada |
| Media | Reconciliación recorre todo el journal pese a limit | Cursor/paginación real de ImageUploadEvents |
| Media | Referencias completas se vuelven a leer por cada imagen | Reutilizar mapa por operación o índice reconciliable |
| Media | Telemetría agrupa reintentos y omite transportes internos | Instrumentar por intento HTTP y correlación |
| Media | Ruta suplementaria heredada omite ledger moderno | Medir clientes antiguos y definir compatibilidad |

#### Límites explícitos del cierre

- El cierre corresponde a auditoría estática y pruebas aisladas sobre funciones reales descargadas de la rama; no equivale a una certificación E2E del despliegue.
- No se ejecutaron solicitudes contra Apps Script desplegados, hojas reales, Drive productivo ni sesiones de usuarios.
- No se verificó directamente que los servicios desplegados correspondan byte por byte con esta rama. La equivalencia se trató como premisa aportada para el análisis, no como hecho medido.
- No se ejecutó navegador Android físico, prueba de dos dispositivos reales ni carrera simultánea contra Drive/Sheets reales.
- Los documentos de gobierno `NORMAS_DESAROLLO.md`, `contexto_personal.md`, `README.md` y `Tareas_Activas.md` no se localizaron en las rutas/rama consultadas; `checkpoint.md` sí fue recuperado. El contenido normativo ausente no se ha supuesto.
- No se modificó código funcional, configuración, hojas ni archivos Drive. Solo se actualizó este documento de auditoría en la rama de trabajo.

## 8. Entregables

1. Diagrama del flujo completo.
2. Inventario de llamadas frontend/backend/Drive/Sheets.
3. Matriz de persistencia y obligatoriedad de campos.
4. Diagrama del ciclo de vida de imagen y estados de `ImageUploadEvents`.
5. Diagnóstico de publicación y feed incremental.
6. Diagnóstico de IndexedDB, miniaturas, Cache Storage, HTTP cache y Service Worker.
7. Lista priorizada de redundancias, fallos y riesgos.
8. Arquitectura optimizada propuesta.
9. Plan de corrección con dependencias y validaciones, sin implementar cambios.

## 9. Registro de avance

| Fecha | Etapa | Actividad | Estado |
|---|---|---|---|
| 2026-12-14 | Inicio | Confirmación de rama y lectura de README/checkpoint | Completado |
| 2026-12-14 | Documentación | Búsqueda de normas, contexto y registro de tareas | Parcial; archivos no localizados en rutas consultadas |
| 2026-12-14 | A | Formulario, idempotencia, imágenes y solicitudes principales | Primera pasada estática completada; matriz detallada pendiente |
| 2026-12-14 | B–E | WRITE, CATALOG, feed incremental, polling y cachés | Primera pasada estática completada; profundización y matrices pendientes |
| 2026-12-14 | B | Inventario de solicitudes HTTP y operaciones de backend | Primera matriz estática completada; conteos exactos pendientes |
| 2026-12-14 | C | Persistencia, idempotencia y ciclo de vida de imágenes | Auditoría estática completada: error de estado reproducido; riesgo de concurrencia, paginación incompleta y lecturas repetidas registrados |
| 2026-12-14 | D | Feed incremental, IndexedDB, miniaturas, Service Worker y coordinación entre pestañas | Primera pasada estática y pruebas aisladas completadas; doble polling CATALOG registrado; navegador/servicios reales pendientes |
| 2026-12-14 | F | Diagramas de extremo a extremo, matrices de solicitudes/registros y arquitectura objetivo | Auditoría estática cerrada; síntesis, prioridades y límites de verificación registrados en 7.25 |

## 10. Criterio de cierre

La auditoría solo se considerará terminada cuando cada conclusión importante tenga referencia al archivo/función y evidencia suficiente; se identifiquen explícitamente las partes no verificables sin acceso a producción; y el informe distinga claramente hechos, inferencias, riesgos y pruebas pendientes.


## 11. Implementación inicial — rama GPSpedia2.6_work

Fecha: 2026-12-14. La implementación de las correcciones derivadas de esta auditoría comenzó en una rama independiente, creada desde el último estado de `GPSpedia2.2.5_work`.

### Cambios registrados

- `JS/Services/catalog.js`: el feed vacío con revisión cero y cursor cero deja de solicitar un reset. Se conserva el reset cuando el cursor está por delante de la revisión actual, el historial retenido ya no cubre el cursor o existen revisiones sin eventos recuperables.
- `JS/Services/admin.js`: la consulta de estado de una carga sin eventos devuelve `not_found` sin acceder a una variable no declarada.
- `JS/Frontend/auth.js`: la coordinación del sondeo entre pestañas utiliza Web Locks cuando el navegador lo admite. Se eliminó la falsa garantía de exclusión basada en una secuencia no atómica de lecturas/escrituras de localStorage. En navegadores sin Web Locks, cada pestaña mantiene su sondeo para no dejar de sincronizar.
- `JS/Frontend/ui.js`: se retiró el segundo sondeo independiente de CATALOG. AUTH queda como coordinador del feed y el cliente conserva la aplicación incremental por ID.
- `JS/Services/write.js` y `JS/Services/admin.js`: se añadieron reservas temporales por operación para evitar que dos solicitudes concurrentes con el mismo identificador ejecuten simultáneamente la fase de reserva/creación de una imagen. La exclusión global se mantiene breve; la operación Drive continúa fuera del bloqueo.
- WRITE y ADMIN: las búsquedas de eventos por token/operationKey se restringieron con TextFinder y lectura de las filas coincidentes.
- WRITE y ADMIN: las operaciones que vinculan varias imágenes reutilizan un mapa de referencias durante la misma ejecución, evitando reconstruirlo por cada archivo.
- ADMIN: la reconciliación de `ImageUploadEvents` ahora admite recorrido por páginas mediante `startRow` y `limit`; la respuesta incluye el siguiente cursor para continuar. El ledger heredado conserva su paginación.
- `JS/Frontend/catalogRequest.js`, `serviceTelemetry.js` y `api-config.js`: la telemetría distingue operaciones lógicas de intentos HTTP físicos para el sondeo del feed CATALOG. Los reintentos se cuentan por separado.
- WRITE: la ruta heredada de información suplementaria se conserva para compatibilidad, pero registra en el log cuándo se utiliza sin `contributionOpIds`. No se retiró porque el uso por clientes antiguos todavía no está descartado.

### Validaciones aisladas ejecutadas

- Comprobación sintáctica de los módulos modificados: correcta.
- Feed vacío en cursor 0/revisión 0: devuelve `resetRequired=false`, sin cambios y cursor 0.
- Feed sin eventos con revisión 5 y cursor 4: solicita reset, como corresponde a un historial no recuperable.
- ADMIN, hoja de journal existente y operación sin eventos: devuelve `operationStatus=not_found`.
- Reservas WRITE y ADMIN: una segunda solicitud para la misma operación queda bloqueada; después de liberar la reserva, una nueva solicitud puede adquirirla.
- Reintentos CATALOG: tres intentos físicos simulados producen dos errores HTTP 503 y un éxito HTTP 200; la telemetría conserva una operación lógica y tres intentos HTTP.
- Mapa de referencias WRITE: dos imágenes consultadas con la misma caché provocan una sola construcción del mapa.
- Paginación de journal ADMIN: una página de tres filas avanza el cursor de 2 a 5 y la página final devuelve cursor nulo.

### Commits de implementación

- `3d805d71a38f0d3288ed08d73fa6ef20ed3d3fb4` — corrección de feed vacío y estado ADMIN.
- `4e70d8090c0de0796f47e109f57d40e75b2b8c56` — sondeo único y Web Locks.
- `c5c9f322194b9b47044993820e1321908fac546e` — reserva de cargas WRITE.
- `6d18a29b4bb02228adb3312726d39899bccf3e94` — reserva de cargas ADMIN.
- `e3f3e9e0465470447e54fbdda8b5ef3da18d71cf` — búsquedas dirigidas del journal.
- `78fb6d9a781d172aab20d02eb831cecd700b98a2` — reutilización del mapa de referencias WRITE.
- `d9f928b10bedd17e0f84aa93e93d1d7ad679e08a` — reutilización del mapa de referencias ADMIN.
- `9bd5b05b7e80fa3956743e14bf6f75235d6bb3bd` — paginación de reconciliación de ImageUploadEvents.
- `f452d490c51f5e5368d53b4cc7d95736a02dc4d1` — telemetría separada de operaciones e intentos HTTP.
- `d39f492319a8e7317dfcda60c41c2f2cb7467937` — registro de uso de la ruta suplementaria heredada.

### Límites y tareas que permanecen

- Estas pruebas son aisladas y utilizan mocks; no certifican el comportamiento de los Apps Script desplegados ni las hojas/archivos reales.
- La construcción del snapshot canónico de CATALOG continúa leyendo datos amplios de Sheets para resolver el cambio. Su optimización requiere conservar exactamente la proyección canónica y los snapshots físicos del modal.
- Los intentos HTTP del feed consultado desde el navegador ahora se distinguen; las llamadas internas entre servicios ejecutadas en backend no aparecen en la telemetría local del navegador.
- La ruta heredada de suplemento sigue existiendo. El log permitirá comprobar su uso antes de decidir su retiro o migración.
- La paginación del journal reduce el conjunto de tokens procesados por lote; la construcción del mapa de referencias de Cortes/AportesVehiculo y la lectura de identificadores del ledger heredado aún requieren optimización independiente.
- La reserva temporal por operación expira automáticamente; las pruebas reales de concurrencia con Drive/Sheets deben confirmar los tiempos y la recuperación tras interrupciones.
- No se desplegaron estos cambios en producción ni se modificaron hojas o archivos Drive.
- Los documentos normativos `NORMAS_DESAROLLO.md`, `contexto_personal.md` y `Tareas_Activas.md` siguen sin estar disponibles en la rama consultada.
