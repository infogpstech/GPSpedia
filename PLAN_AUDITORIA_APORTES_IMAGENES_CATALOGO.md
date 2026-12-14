# Plan de auditoría — Flujo de aportes, imágenes y sincronización del catálogo

- Proyecto: GPSpedia 2.2.5
- Repositorio: `infogpstech/GPSpedia`
- Rama de trabajo: `GPSpedia2.2.5_work`
- Rama protegida: `main` (no modificar)
- Estado: auditoría de solo lectura en curso (primera pasada estática de A–E documentada)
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

## 6. Entregables

1. Diagrama del flujo completo.
2. Inventario de llamadas frontend/backend/Drive/Sheets.
3. Matriz de persistencia y obligatoriedad de campos.
4. Diagrama del ciclo de vida de imagen y estados de `ImageUploadEvents`.
5. Diagnóstico de publicación y feed incremental.
6. Diagnóstico de IndexedDB, miniaturas, Cache Storage, HTTP cache y Service Worker.
7. Lista priorizada de redundancias, fallos y riesgos.
8. Arquitectura optimizada propuesta.
9. Plan de corrección con dependencias y validaciones, sin implementar cambios.

## 7. Registro de avance

| Fecha | Etapa | Actividad | Estado |
|---|---|---|---|
| 2026-12-14 | Inicio | Confirmación de rama y lectura de README/checkpoint | Completado |
| 2026-12-14 | Documentación | Búsqueda de normas, contexto y registro de tareas | Parcial; archivos no localizados en rutas consultadas |
| 2026-12-14 | A | Formulario, idempotencia, imágenes y solicitudes principales | Primera pasada estática completada; matriz detallada pendiente |
| 2026-12-14 | B–E | WRITE, CATALOG, feed incremental, polling y cachés | Primera pasada estática completada; profundización y matrices pendientes |
| Pendiente | F | Consolidación de informe y propuesta | Pendiente |

## 8. Criterio de cierre

La auditoría solo se considerará terminada cuando cada conclusión importante tenga referencia al archivo/función y evidencia suficiente; se identifiquen explícitamente las partes no verificables sin acceso a producción; y el informe distinga claramente hechos, inferencias, riesgos y pruebas pendientes.
