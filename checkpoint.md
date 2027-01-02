# Checkpoint — T-036 nomenclatura de imágenes de cortes (2026-12-24)

## Estado
- Repositorio: infogpstech/GPSpedia.
- Rama de trabajo: GPSpedia2.6_work.
- Rama protegida: GPSpedia2.2.5; no modificada.
- HEAD funcional: 9510bcd5dc0fa40f0de53c049cf3ca6c58c9bb52; HEAD de pruebas: 5fa915556e0f2bffe1bd48c3bd98809375372a66; documentación y Code Review: 854c70411d77b826263603d97356f7e008fd4337.
- Archivo funcional: JS/Services/admin.js.
- Regla de nombre: Modelo_Versión-o-Encendido_AñoDesde_AñoHasta_TipoCorteNúmero.
- El segmento de versión usa versionesAplicables si no está vacío; en caso contrario usa tipoEncendido. Comas, diagonales, punto y coma y barra vertical se convierten en separadores del nombre.
- El número del sufijo es el slot físico de la imagen: imgCorte1→1, imgCorte2→2, imgCorte3→3. Tipos funcionales: ignicion, bomba y boton.
- Prueba: tests/admin-image-nomenclature-regression.mjs; incluye extracción de funciones reales y comprobación node --check de admin.js.
- Respaldo específico previo de admin.js: blob 1c9d2cb99f1e3380c14883efd8c9ac27a4ea2b37. El diff se revisó contra ese estado; no se creó respaldo de todo el repositorio.
- No se ha desplegado Apps Script. La confirmación en Sheets/Drive reales sigue pendiente.

---

# Checkpoint — T-028 editores enriquecidos y persistencia de colores (2026-12-15)

## Estado de implementación
- Rama: GPSpedia2.6_work.
- HEAD de código validado: 411e81aa3e3cba0380daf75222e7307d161aa1a5.
- Respaldo previo: backup/GPSpedia2.6_work-T028-rich-text-20261215.
- Selección de color: las barras compacta y completa guardan el rango antes del selector y aplican el color una sola vez en change.
- Editor común: Inbox reutiliza createRichTextEditor() de rich-text.js; getRichTextTextLength() cuenta texto visible para validaciones.
- Persistencia: WRITE, ADMIN, FEEDBACK e Inbox sanitizan los campos enriquecidos, conservan colores/fuentes/entidades seguras y miden longitud visible. ADMIN trata ubicacionCorte1/2/3 como campos enriquecidos.
- CSS: los estilos de editores se centralizaron en rich-text.css; style.css y button-system.css ya no contienen las reglas de editores. index.html y add_cortes.html cargan la hoja compartida.
- JavaScript: la lógica de add_cortes se movió a JS/Frontend/add-cortes.js; se retiraron los scripts y atributos de evento inline. No se eliminaron funciones ni controles del editor.
- Pruebas finales: GitHub Actions run 49633711238, job 152861507367, commit 10bd98f23d3eaa40da9c52aa57e5973f55b82c82; success, 90/90 PASS, 0 FAIL, 0 skipped, Node v22.23.5. Incluye node --check para los ocho módulos JavaScript modificados.
- GitHub Pages: run 49632899877, mismo commit, success.
- No se desplegó Apps Script. Los cambios de WRITE, ADMIN, FEEDBACK e Inbox siguen pendientes de publicación autorizada.

## Validación pendiente
1. Publicar los servicios Apps Script por el procedimiento autorizado; no publicar desde esta sesión.
2. Probar en Android y escritorio: seleccionar texto, aplicar color, cambiar fuente/tamaño, listas, enlaces e imágenes; guardar, cerrar y volver a abrir cada editor.
3. Confirmar que la presentación coincide antes y después de guardar en los campos de cortes, apertura/alimentación/nota, tutoriales, PyS, sugerencias, contacto e Inbox.
4. Revisar consola y Network para descartar errores de carga de rich-text.css/add-cortes.js y errores de sanitización.
5. Si algún campo pierde color, identificar primero el servicio y payload concreto antes de cambiar allowlists.

## Referencias y límites
- MDN contenteditable, Selection, Range, input type=color y execCommand están listados en Auditoría.txt.
- No se dispuso de navegador web en esta sesión para búsqueda en vivo ni se ejecutó navegador real.
- document.execCommand permanece para comandos de formato heredados; la aplicación de color usa el rango guardado y el evento change.
- La suite Node/mock no acredita escritura real en Apps Script, Sheets o Drive.

---

# Checkpoint — T-027 alta de vehículo y finalización opcional (2026-12-15)

## Estado
- Rama: GPSpedia2.6_work.
- Corrección: si el usuario deja vacíos apertura, alimentación, nota e imágenes en el paso 3, el frontend termina el flujo sin llamar addSupplementaryInfo.
- Recuperación: solo se limpia un snapshot addSupplementaryInfo vacío del mismo usuario y vehículo. Las operaciones principales y los snapshots con contenido se conservan.
- Backend: se mantiene SUPPLEMENTARY_EMPTY_PAYLOAD como validación de solicitudes vacías.
- Rendimiento: métricas de cliente para preparación de imágenes, checkOperation, WRITE y total; métricas de WRITE para carpeta, cada carga de imagen, materialización en Cortes y linking.
- El código fuente WRITE se modificó en la rama de trabajo, pero no se publicó/desplegó Apps Script. El backend WRITE requiere publicación independiente para que sus nuevos Logger estén activos.
- No se declara reducida la demora de 1:50 hasta medir el tramo dominante en el servicio desplegado.

## Archivos y respaldos
- HTML/add_cortes.html — blob previo 50335a09a1a8757affadef7e55b95cc20f4ba6ef.
- JS/Services/write.js — blob previo c21e285269bb5d0ff2ffc948849ccd53d5ee6cbc.
- tests/add-cortes-supplementary-regression.mjs — seis escenarios nuevos.
- Documentación: Auditoría.txt entrada 004, ChangesLogs.txt T-027, Tareas.txt T-027, CodeReview.txt T-027.

## Validación pendiente
- CI final: GitHub Actions run 49633711238, job 152861507367, commit 10bd98f23d3eaa40da9c52aa57e5973f55b82c82; 90/90 PASS, 0 FAIL, 0 skipped.
- GitHub Pages: run 49633570032, success; el HTML del frontend está publicado por el flujo automático.
- Probar el alta de vehículo nuevo con paso 3 vacío y con información suplementaria.
- Publicar WRITE por el procedimiento autorizado para activar Logger segmentado.
- Realizar un alta controlada con las dos imágenes y comparar consola del navegador con Cloud Logs de WRITE.
- Optimizar únicamente el tramo que aparezca como dominante, preservando las verificaciones de integridad e idempotencia.

---

# Checkpoint — Corrección de errores de consola (2026-12-15)

## Estado
- Rama: GPSpedia2.6_work.
- Implementación: CORS de feed CATALOG corregido al retirar encabezados no simples del GET; chequeo de salud migrado de JSONP a fetch GET por defecto; formulario de recuperación ahora incluye username/autocomplete y asocia el identificador verificado.
- Archivos: JS/Frontend/api-config.js, index.html, JS/Frontend/main.js.
- Pruebas: tests/browser-console-regression.mjs (4 nuevas).
- GitHub Actions: run 49597920659, job 152732873481, commit probado 6b1a1e40c595ecef8f7ba3b0ba23fb78a4a62370; 74/74 PASS, 0 FAIL, 0 skipped.
- CI verde confirma los contratos simulados. No se pudo probar CORS real desde navegador ni acceder a Apps Script por limitación de red del entorno.
- No se modificó el backend Apps Script ni se hizo despliegue manual.

## Verificación pendiente
Después de que el frontend de esta rama esté publicado, recargar la aplicación sin caché y confirmar:
1. GET de catalogFeed sin solicitud OPTIONS ni error CORS.
2. Feed devuelve JSON y se establece cursor inicial sin RouteActionError.
3. No aparecen las advertencias document.write de las comprobaciones de salud.
4. Chrome ya no muestra el aviso de username en password-recovery-reset-form.
Si CORS persiste sin preflight, revisar permisos/despliegue del web app CATALOG (ejecutar como propietario y acceso adecuado) y la respuesta/redirect real del endpoint; no se puede corregir esa configuración desde este repositorio.

---

# Checkpoint actual — GPSpedia 2.6_work (2026-12-15)

## Estado verificado
- Repositorio: infogpstech/GPSpedia.
- Rama activa: GPSpedia2.6_work.
- HEAD de código/pruebas validado: 1d514c276f6e1baa57de316a910acdea42ac6859.
- Workflow: .github/workflows/regression-tests.yml.
- Última ejecución: GitHub Actions run 49452411377, job 152228889574, success.
- Resultado: 70 pruebas, 70 PASS, 0 FAIL, 0 skipped; Node v22.23.5; 339.079 ms.
- No se modificó código productivo, no se desplegó y no se modificó la rama protegida/base.

## Pruebas completadas en alcance Node/mock
- tests/local-regression.mjs: 22 pruebas de solicitudes, telemetría, invalidación, miniaturas y deltas offline.
- tests/catalog-cross-tab-regression.mjs: 18 pruebas de delta/cursor, idempotencia, secuencias, sesiones, fallos asíncronos, BroadcastChannel/storage, fallback y PyS.
- tests/catalog-ui-sync-regression.mjs: 4 pruebas sobre performSilentSync() real extraído de ui.js, incluida carrera de dos deltas con la misma generación.
- tests/catalog-persistence-regression.mjs: 8 pruebas sobre bloques reales de offline.js con IndexedDB/CacheStorage simulados: round-trip, cursor, generaciones, purga, manifiesto, fallos parciales y recuperación legacy.
- tests/write-image-journal-regression.mjs + tests/write-image-recovery-regression.mjs: 12 pruebas de journal/lease/Drive: append, contrato, búsqueda por bloques, proyección, exclusividad, verificación de un Blob, recuperación temporal, idempotencia, conflicto, file_missing y linked repetido.
- tests/admin-postappend-regression.mjs: 6 pruebas de append, concurrencia intercalada, idempotencia y resolución ADMIN.
- Suite acumulada: 70/70 PASS.

## Estado de tareas
- T-025.1 a T-025.6a/6c/6d/6e/6f: completadas en alcance Node/mock.
- T-025.6b: pendiente de navegador real con dos pestañas, eventos BroadcastChannel/storage nativos, IndexedDB/CacheStorage reales, suspensión/reapertura y cambios de sesión.
- T-025.7: pendiente de integración real Apps Script/Sheets/Drive: concurrencia WRITE/ADMIN, permisos/cuotas, integridad, recuperación y materialización.
- T-020: pendiente de instrumentación/medición segmentada y baseline p50/p95 en entorno desplegado.
- La suite no acredita comportamiento real de navegador ni servicios Google; los mocks solo validan la lógica extraída y contratos simulados.

## Siguiente paso operativo
No quedan más pruebas Node/mock necesarias para la matriz actualmente disponible. El siguiente paso corresponde al despliegue de prueba autorizado en staging aislado, con spreadsheet y carpeta Drive dedicados y dos contextos de navegador. Ejecutar T-025.6b, T-025.7 y después T-020. No usar datos productivos, no desplegar automáticamente desde esta rama y no modificar GPSpedia2.2.5.

---

# Checkpoint — GPSpedia 2.2.5

## Estado de continuidad
- Repositorio: `infogpstech/GPSpedia`.
- Rama de trabajo: `GPSpedia2.2.5_work`.
- Rama base protegida: `main` (no modificar).
- Incidencias activas: persistencia de ediciones del modal en `Cortes` y aislamiento de la fuente de datos del modal para que use exclusivamente la hoja oficial `Cortes`.

## Diagnóstico confirmado en el código
- `handleUpdateVehicleField()` validaba los datos y llamaba a `appendAdminVehicleFieldUpdate_()`.
- Esa función anexaba y verificaba un evento `vehicle_update` en `AportesVehiculo`, pero no escribía el campo en `Cortes`.
- `handleUploadAdminImage()` subía el archivo a Drive y registraba el evento en `AportesVehiculo` / `ImageUploadEvents`, pero delegaba la persistencia del campo a la misma función append-only; por eso la imagen podía existir en Drive sin que la celda de `Cortes` cambiara.
- La proyección del catálogo aplicaba los eventos aceptados de `AportesVehiculo`, por lo que el ledger y la hoja física podían quedar divergentes.

## Cambio aplicado
- Commits:
  - `ead45f9a93829c669b60ae14a9b2945bb63288dd` — `Persist modal vehicle edits to Cortes`.
  - `9b0452436d1795ce3487ac42cbb10d48c9b85900` — `Return materialized vehicle field version`.
  - `e7f537441022fcc28e23f75b929ebeecb8e73fdd` — `Protect materialized edits from stale retries`.
  - `e9c35d4a9397f1d8710b4e5a9509c4aaffdc82ef` — `Reject superseded admin image uploads`.
  - `bd957a5778da874831604d6ac9bb863cec27386a` — `Serialize admin field append and materialization`.
- Archivo: `JS/Services/admin.js`.
- Se añadió `materializeAdminVehicleFieldUpdateInCortes_()`: localiza de forma única el vehículo, resuelve la columna (incluido el encabezado dinámico VIN), escribe el valor y comprueba la celda mediante lectura posterior.
- Las ediciones nuevas y los reintentos idempotentes llaman al materializador. La respuesta de éxito incluye `materializedInCortes` y `projectionVerification: "verified_backend"`.
- La respuesta también devuelve `currentValue` y `currentSourceEventId`, necesarios para que el flujo de reemplazo de imagen registre el valor nuevo y su evento fuente (en lugar de conservar por error la URL anterior).
- Antes de escribir, el materializador vuelve a comprobar el último evento aceptado del mismo vehículo/campo para impedir que un reintento antiguo sobrescriba una edición posterior. Las cargas de imagen supersedidas se marcan como no activas y pasan a reconciliación.
- La anexión del evento y su materialización ahora comparten el mismo bloqueo de script, evitando que dos ediciones administrativas concurrentes intercalen la escritura de la hoja.
- Si el evento ya se anexó pero la escritura física falla, la operación ya no comunica éxito: informa que el evento quedó en `AportesVehiculo` y que requiere reconciliación.


## Corrección de fuente de datos del modal de detalle
- Commits:
  - `d20e8b3c877157347f190dfd1f5649fc03c943b4` — `Build detail modal records only from Cortes`.
  - `c0b5f42f7183ca75eadcda6e593a05fa9e6e9449` — `Use only Cortes data in vehicle detail modal`.
  - `2ac2a778a33bc4d2c51e46e16dd07f4568bc28fa` — `Read directed vehicle details only from Cortes`.
  - `0aa47a4dfde4098a9e5a03d34db44928171b3444` — `Verify modal edits against physical Cortes rows`.
- Diagnóstico: el modal ya consultaba `cortesPhysical`, pero después mezclaba encima todos los campos editables de `item`, que procedía de la proyección del catálogo construida con `AportesVehiculo`. Además, las verificaciones posteriores a la edición consultaban `getVehicleProjection`, que reconstruía la ficha con `AportesVehiculo` y `FeedbackLikes`. No se encontró una lectura directa de `ImageUploadEvents` desde `ui.js` ni desde `catalog.js`; esa hoja es un journal de cargas en el servicio administrativo.
- `catalog.js` ahora construye `cortesPhysical` directamente desde las filas y columnas de `Cortes`, sin aplicar eventos de `AportesVehiculo`, votos de `FeedbackLikes`, ni ordenamiento de cortes derivado de otras hojas. La proyección complementaria permanece separada para el catálogo general.
- `mostrarDetalleModal()` ahora usa únicamente la fila física de `cortesPhysical`. Ya no superpone campos ni imágenes del objeto de navegación y no abre una ficha si no puede encontrar el vehículo en la fuente física; muestra un aviso para actualizar el catálogo.
- `getVehicleProjection` ahora devuelve una sola fila mapeada directamente desde `Cortes`, sin consultar `AportesVehiculo`, `FeedbackLikes` ni `ImageUploadEvents`.
- La verificación de campos y la reconciliación de imágenes del frontend comparan sus resultados directamente con esa fila física de `Cortes`; ya no dependen de `contributionSources` ni de la proyección del ledger.
- La hoja `ImageUploadEvents` queda reservada al seguimiento, integridad y reconciliación de cargas; no es fuente de imágenes ni datos de la ficha.

## Validación pendiente
- Confirmar los diffs y la ubicación exacta de los commits en la rama de trabajo.
- Ejecutar comprobación de sintaxis JavaScript y revisión de cambios no relacionados; la ejecución local de Node no estuvo disponible en el entorno de trabajo.
- Verificar en la hoja real `Cortes` una edición de texto, una edición VIN y un reemplazo de imagen; comprobar además que `AportesVehiculo` conserva el evento y que el catálogo proyecta el mismo valor.
- Confirmar el despliegue del servicio backend correspondiente: el README indica que los microservicios operativos se despliegan de forma independiente.

## Próximo paso
- Revisar el cambio comprometido y completar la validación de escritura física. No modificar `main` ni declarar resuelta la incidencia hasta verificar las celdas reales de `Cortes`.


## Corrección en curso — aportes desde el botón + del modal
- Commit: `e96163c4c60240ff58b1ff62717268d3ce4d7bed` — `Send modal vehicle contributions directly to WRITE`.
- Archivo: `JS/Frontend/ui.js`.
- Los formularios de corte, apertura y alimentación del botón + ya no consultan ni dependen de la cola local compartida para habilitar un aporte nuevo. Los identificadores idempotentes se conservan en memoria durante el intento y su reintento dentro del modal.
- Se retiró el aviso visible «Operación guardada localmente. Se está enviando al servidor con una clave única de recuperación» y los bloqueos de formularios provocados por operaciones locales ajenas.
- El cierre exitoso del aporte se presenta como «Aporte registrado con éxito». La sincronización visual posterior no transforma una escritura confirmada en una solicitud de aprobación.
- Pendiente: ajustar WRITE para que los aportes del botón + se materialicen directamente en la fila física de `Cortes` y nunca se devuelvan como candidatos pendientes; validar sintaxis y revisar diffs.


## Continuación — materialización directa en Cortes
- Commit: `a279a6479be29e937379d6fbb7eff87da704de1f` — `Materialize modal contributions directly in Cortes`.
- Archivo: `JS/Services/write.js`.
- Los cortes del botón + se materializan en un espacio libre de la fila del vehículo incluso si existe una colisión concurrente del VIN; esa validación ya no convierte el corte en candidato de aprobación. Si no se confirma un espacio físico, WRITE devuelve un error real en lugar de éxito pendiente.
- La alimentación suplementaria exige que la materialización en `Cortes` devuelva un espacio físico. Si no se confirma, WRITE devuelve error y no comunica que el aporte quedó registrado para revisión.
- Pendiente: comprobar sintaxis de los archivos modificados, revisar diff completo y confirmar los commits en la rama. La verificación contra la Spreadsheet real requiere ejecutar el servicio desplegado.


## Revisión del flujo de aportes del botón + — 2026-12-11
- Alcance confirmado: optimizar el tiempo de respuesta sin perder contenido, imagen, vehículo de destino, identidad del colaborador ni trazabilidad del aporte.
- En `JS/Frontend/ui.js` se restauró la persistencia local y recuperación idempotente de las operaciones del modal que se habían retirado indebidamente. Se conserva el mismo identificador y el mismo contenido al reintentar; no se eliminan los mecanismos que evitan duplicados o pérdida de aportes.
- El aviso de almacenamiento local ya no se presenta al usuario. La confirmación visible de éxito es `Aporte registrado con éxito.`.
- La actualización completa del catálogo después de la escritura ya no bloquea la respuesta del formulario: se ejecuta en segundo plano después de que WRITE confirma el aporte. Así el refresco visual no añade su latencia al tiempo de espera del usuario.
- Auditoría de rutas: los aportes nuevos de corte, apertura y alimentación se materializan directamente en `Cortes`; no requieren aprobación humana cuando hay un espacio disponible. Se mantienen la validación de sesión/colaborador, el ledger append-only con actor y payload, la idempotencia, los bloqueos de concurrencia, la comprobación de capacidad y la verificación de escritura. Estos controles preservan autoría, contenido y consistencia, no son una aprobación.
- Las listas oficiales de tipo de corte y configuración relay siguen cargándose desde el servicio porque son validaciones del catálogo, no una aprobación. La recuperación de operaciones pendientes es local y se conserva para permitir reintentos seguros.
- Pendiente de esta revisión: confirmar la ruta de errores de imagen para los tres formularios, revisar el caso de conflicto concurrente de apertura/alimentación y validar sintaxis/diff. No modificar `main`.

- Revisión de concurrencia: el flujo suplementario vuelve a calcular la disponibilidad de apertura/alimentación bajo el bloqueo de escritura antes de anexar el evento; si el espacio deja de estar disponible, la operación no se confirma como éxito. La materialización escribe directamente en `Cortes` y conserva el actor y el contenido en `AportesVehiculo`.
- En los formularios de corte, apertura y alimentación, los fallos de carga/lectura de imagen muestran únicamente `Error al subir imagen.`; los detalles técnicos permanecen en la consola/logs y los identificadores/datos de reintento se conservan.
- El refresco del catálogo completo quedó desacoplado del tiempo de respuesta del aporte: el formulario muestra éxito tras la confirmación de WRITE y el refresco continúa en segundo plano. El refresco no se elimina porque mantiene actualizada la ficha abierta.
- Commits de esta revisión: `3b89572a66c73b336d2dfd788e075ad1db4cff7f` y `7815c868c48f3399f97cbc52108bded0bf6ecf8a`.

- Ajuste adicional en `JS/Services/write.js` (`6c70379d28991c5a127b33acbc51649cb528090b`): una colisión concurrente de VIN ya no impide materializar el corte nuevo en un espacio libre ni lo convierte en candidato de aprobación. El corte se registra en `Cortes`; la colisión del VIN se conserva como estado separado. El cambio está limitado a la ruta del botón + para cortes; las demás rutas mantienen su validación habitual.

## Aclaración de continuidad sobre los commits anteriores
- La descripción histórica del commit `e96163c4c60240ff58b1ff62717268d3ce4d7bed` quedó supersedida parcialmente: la persistencia local, la recuperación y el reintento idempotente de los formularios se restauraron en `3b89572a66c73b336d2dfd788e075ad1db4cff7f`. Solo se ocultó el aviso técnico al usuario y se desacopló el refresco del catálogo.
- El cambio de `JS/Services/write.js` del commit `a279a6479be29e937379d6fbb7eff87da704de1f` se conserva tras revisión porque cumple el plan `PLAN_IMPLEMENTACION_SIN_APROBACION.md`: los aportes nuevos se escriben directamente en `Cortes`, no esperan aprobación; los conflictos de capacidad se rechazan. Se verificó que la autoría y el payload se mantienen en `AportesVehiculo` mediante `actorId`, `actorName` y `payloadJson`.
- El commit `6c70379d28991c5a127b33acbc51649cb528090b` evita que una comprobación de VIN repetida durante la materialización impida guardar el corte independiente: el VIN se valida antes de anexar el evento bajo el bloqueo de escritura; una colisión posterior se informa por separado y no convierte el corte en una aprobación.


## Ajuste del encabezado del modal de detalle de corte — 2026-12-11
- Se actualizó `style.css` con el bloque `GP-UX-DETAIL-BRAND-LOGO-80`.
- El logo de marca conserva una altura fija de 66 px en escritorio y móvil; el ancho permanece automático para mantener la proporción original y queda limitado a un máximo del 80 % del ancho horizontal disponible en el encabezado.
- Los controles de compartir, editar, imprimir y cerrar quedan en una capa superior, anclados a la esquina superior derecha del encabezado. No participan en el flujo de altura del logo ni pueden ser desplazados fuera del encabezado por una imagen de proporciones extremas.
- El título del modelo y el divisor quedan debajo del área del logo; se mantiene el alcance limitado al modal de detalle de corte (`data-modal-type="corte"`).
- Commit: `ceff99cf9d29277d1ee5c6a11b1594fcb9af5efc`.


## Corrección del encabezado del modal de detalle de corte — 2026-12-11
- A petición del usuario, se revirtieron los cambios de distribución introducidos en `style.css` por el bloque `GP-UX-DETAIL-BRAND-LOGO-80`: ya no se fuerzan nuevas filas, alineación superior, posición absoluta de acciones, dimensiones de botones ni cambios de posición del título/divisor.
- Se conserva exclusivamente la regla de ancho máximo del logo: `max-width:80% !important`. Las reglas anteriores de altura, ancho automático, alineación y distribución vuelven a gobernar el encabezado.
- Se conserva el comportamiento JavaScript existente que coloca el nombre del modelo junto al logo y solo lo mueve debajo cuando no cabe horizontalmente.
- Commit de reversión: `b17734de402f18d8b5e979d91b6ef8ff2a54b22a`.


## Capa superior y anclaje de acciones del modal de corte — 2026-12-11
- Se añadió el bloque `GP-UX-DETAIL-HEADER-ACTIONS-OVERLAY` en `style.css`.
- La barra de herramientas del encabezado establece el contexto de posicionamiento; el grupo de acciones queda anclado con `top:0` y `right:0`, en una capa superior (`z-index:30`) al logo.
- Los botones de compartir, editar e imprimir, y especialmente el botón de cierre, permanecen en la capa superior. El cierre queda al extremo derecho del grupo y no depende del ancho intrínseco del logo, evitando que una imagen grande lo empuje fuera del viewport.
- Se mantiene la regla previa de ancho máximo del logo al 80 % y no se cambian la altura, alineación ni el flujo del título.
- Commit: `cb99b0c1d579d8cf0913ec7dc4cb012b6cd95c2b`.


## Alineación uniforme de acciones del modal de corte — 2026-12-11
- Se corrigió el desplazamiento vertical del botón de cierre: se neutralizan explícitamente `top`, `right`, `bottom`, `left` y `transform` heredados del estilo global del cierre.
- Todos los botones dentro de `.detail-modal-header-actions` se mantienen en una sola fila, centrados verticalmente y con cajas de igual tamaño: 40 px en escritorio y 36 px en móvil.
- El grupo conserva el anclaje superior derecho y la capa sobre el logo. No se modifica el límite de anchura del logo (80 %) ni la disposición logo/título.
- Commit: `0a2001bf018aa8e8b7c1e4b592a73d302b7f16b5`.


## Alineación superior derecha de acciones del modal de corte — 2026-12-11
- Se ajustó el bloque `GP-UX-DETAIL-ACTIONS-ALIGN-01` para que el grupo de acciones se alinee verticalmente arriba (`align-items:flex-start`, `align-content:flex-start`) y horizontalmente a la derecha mediante el anclaje existente `top:0; right:0`.
- Los botones mantienen una sola fila, dimensiones uniformes y la misma capa superior sobre el logo. No se cambia el tamaño máximo del logo ni la distribución de su título.
- Commit: `8626403c82b0b3b40d0c74af76f3076e49cdfcef`.


## Corrección de alineación del botón cerrar — modal de detalle de corte
- Commit CSS: `3fea7e83edd96986de5dd7527ddc91da7b4b5350` — `Align cut detail modal close button with header actions`.
- Archivo: `style.css`.
- Se corrigió únicamente el botón `.info-close-btn` dentro de `.detail-modal-header-actions` del modal de corte: se fuerza alineación al inicio de la fila (`align-self:flex-start`), centrado interno del icono, tamaño de 40×40 px, posición estática dentro del flex y eliminación de transformaciones heredadas.
- El botón X comparte ahora el borde superior y la fila de acciones de compartir, editar e imprimir; no se alteraron el logo, el título, el límite de anchura ni la posición del resto de botones.
- Pendiente: comprobación visual en móvil y escritorio.


## Alineación conjunta de acciones del modal de detalle de corte
- Commit CSS: `f12799236a2b2106a500ee7cee7326eca91636df` — `Anchor cut detail actions top right in one aligned row`.
- Archivo modificado: `style.css`.
- El contenedor de acciones (compartir, editar, imprimir y cerrar) queda anclado en `top: 0; right: 0`, en una sola fila horizontal y alineado al borde superior.
- Todos los botones comparten la misma alineación superior y caja uniforme: 40×40 px en escritorio y 36×36 px en móvil. El icono X queda centrado dentro de su botón, sin desplazamientos independientes.
- Se conserva la capa superior respecto al logo. No se modifican el tamaño, la posición ni la distribución del logo y del nombre del modelo.
- Verificación realizada: revisión estática del bloque CSS y su prioridad al final de la hoja. Pendiente comprobación visual en móvil y escritorio.


## Prioridad Z de acciones sobre el logo — modal de detalle de corte
- Commit CSS: `b224c5de8e31f6c5dd1df3e8196aebdc05e649cf` — `Raise cut detail header actions above brand logo`.
- Archivo: `style.css`.
- Único cambio funcional: prioridad de apilamiento del grupo de acciones y sus botones. Contenedor `z-index:9999`, botones `z-index:10000` y botón X `z-index:10001`.
- No se modificaron propiedades de posición, coordenadas, dimensiones, alineación, márgenes, separación ni tamaño del logo. Se conserva exactamente la posición XY existente.
- Verificación: diff limitado a tres declaraciones `z-index`; sin pruebas visuales en dispositivo.


## Anclaje independiente de botones del modal de corte — 2026-12-11
- Commit CSS: `1f6724a47efae4db2c04f5a86dee08b631bf76b9` — `Anchor cut detail actions independently of brand logo width`.
- El grupo de compartir, editar, imprimir y cerrar deja de usar la barra del encabezado como referencia de posicionamiento. Se ancla en la esquina superior derecha del panel estable `#detalleCompleto`, con `top:0; right:0`.
- La barra conserva su disposición Grid; solo deja de ser el bloque de referencia para el posicionamiento absoluto de las acciones. El panel se establece como referencia de posicionamiento sin alterar su geometría.
- No se modifican el logo, el título, sus tamaños, dimensiones, transformaciones, alineación ni el contenido del encabezado. Tampoco se cambian las dimensiones ni el orden de los botones; conservan la capa Z superior ya aplicada.
- Objetivo: que el ancho intrínseco del archivo de logo no pueda desplazar horizontalmente el grupo ni sacar el botón X del viewport.
- Verificación: cambio CSS aislado al anclaje de acciones; pendiente comprobación visual en móvil y escritorio.


## Margen interior de acciones del modal de detalle de corte — 2026-12-11
- Se añadió únicamente `padding:6px 6px 0 0` al grupo `.detail-modal-header-actions` anclado a `#detalleCompleto`: deja 6 px de separación respecto al borde superior y al derecho.
- Se mantienen sin cambios la posición de anclaje, el tamaño y orden de los botones, el gap entre ellos, sus capas Z, el logo y el resto del encabezado.
- Archivo: `style.css`.
- Commit: `0b334d06fe41479a65320531de77f5f07d5f91ef` — `Restore detail styles and add small action inset`.
- Recuperación: el archivo de estilos se restauró íntegramente desde el commit previo `e6675eaf0ade7ecbc1e5226925de4a62de07578a` antes de aplicar el margen, preservando las reglas anteriores.
- Validación: cambio CSS acotado; pendiente comprobación visual en móvil y escritorio.



## Corrección de sincronización del catálogo y caché de imágenes — 2026-12-14

### Cambios implementados
- `service-worker.js`:
  - Commit `a2e46f85f530a1ab52087b1a6be33d61fe1df289`: nueva estrategia de red primero para imágenes; la caché local queda como respaldo offline. Las solicitudes de imágenes fuerzan revalidación de la caché HTTP para permitir reemplazos que conservan la URL.
  - Commit `8bcdc25cd2586f4319ea5951bb52bac2283f625b`: se aceptan respuestas de imagen opacas como respuestas de red válidas; de lo contrario el Service Worker podía sustituirlas por una copia antigua almacenada.
  - Se incrementó la versión del caché del Service Worker a `gpsepedia-cache-v93`, conservando la precarga de recursos esenciales y la recuperación offline.
- `JS/Services/catalog.js`:
  - Commit `2e455658dc5a8fa9f899bfb9a2d98b88f3de58f4`: los deltas de `cortes` incluyen tanto el snapshot proyectado del catálogo como `__physicalSnapshot`, que contiene la fila física de `Cortes` utilizada por la ficha/modal.
  - Commit `fb12792a4d031ea40f22e7ac7251a71f11c15fee`: límite de tamaño del evento incremental aumentado de 7.500 a 20.000 caracteres para admitir ambos snapshots sin superar el límite de celda de Google Sheets.
- `JS/Frontend/auth.js`:
  - Commit `f4cb38db485f21c0348f7017feeebe7041a78513`: al recibir deltas de vehículos, separa el snapshot físico del proyectado, actualiza `cortes` y `cortesPhysical` en la misma operación y conserva el modo incremental. Si un evento antiguo no incluye el snapshot físico, se solicita una instantánea completa para evitar dejar la ficha desactualizada.
  - Commit `98101cd2f5a6e7f7275311bd82224901feb87d9b`: compara las imágenes de la instantánea anterior y la nueva e invalida únicamente las miniaturas asociadas a URLs sustituidas mediante la función existente `offline.removeThumbnail()`. No se vacía la caché completa.

### Alcance de la solución
- Altas de vehículos y aportes nuevos: el feed incremental actualiza el catálogo y la fuente física de detalle.
- Ediciones administrativas de texto e imágenes: el evento reset ya existente provoca la reconciliación completa cuando el cambio no se publica como delta.
- Imágenes: se solicita la versión de red mientras hay conexión y se conserva la copia almacenada como respaldo offline.
- Offline: no se modificó el esquema ni la estructura de IndexedDB; se conservan las instantáneas locales y la caché del App Shell.

### Validación pendiente
- Los archivos modificados fueron recuperados nuevamente desde la rama de trabajo después de cada commit para confirmar que los cambios quedaron publicados en `GPSpedia2.2.5_work`.
- Pendiente ejecutar pruebas funcionales con dos sesiones/dispositivos: aporte de apertura, alta de vehículo, edición de campo, reemplazo de imagen y navegación offline/online.
- Pendiente verificar el despliegue de los microservicios CATALOG y ADMIN/WRITE; el repositorio del App Shell no despliega automáticamente esos servicios.
- `NORMAS_DESAROLLO.md` y `contexto_personal.md` no se encontraron en la rama/rutas consultadas. No se modificó `JS/Frontend/offline.js`, zona protegida de IndexedDB.
- No se modificó `main`.

- Commit adicional `7a678157c06e6056c699265c048930fa5ecc266d` en `JS/Frontend/auth.js`: el arranque instala los listeners de sincronización antes de cualquier salida temprana. Si existe una instantánea local completa y el dispositivo está offline, se muestra inmediatamente sin esperar el timeout del feed; el evento `online` programa la sincronización al recuperar conexión.


## Continuidad de implementación — GPSpedia 2.6 — 2026-12-14

- Rama nueva: `GPSpedia2.6_work`.
- Base de creación: HEAD de `GPSpedia2.2.5_work`, commit `4c5acaeb3a24dd1e3769ab4a5e9456c5678c56cd`.
- La rama protegida `GPSpedia2.2.5` y la rama `main` no se modificaron.
- Documento rector de hallazgos: `PLAN_AUDITORIA_APORTES_IMAGENES_CATALOGO.md`, sección 11 para el registro de implementación.

### Implementado en GPSpedia2.6_work

1. Feed CATALOG vacío: cursor cero/revisión cero ya no fuerza reset.
2. ADMIN: corregida la respuesta de estado sin eventos.
3. Sondeo duplicado de CATALOG retirado de UI; AUTH conserva la coordinación principal.
4. Web Locks como exclusión entre pestañas cuando está disponible; fallback por pestaña sin afirmar que localStorage sea atómico.
5. Reservas temporales por operationKey en cargas de imagen WRITE y ADMIN.
6. Búsquedas del journal por token/operación mediante TextFinder.
7. Reutilización del mapa de referencias para grupos de imágenes en WRITE y ADMIN.
8. Paginación de ImageUploadEvents en reconciliación ADMIN.
9. Telemetría CATALOG separa operación lógica de intentos HTTP.
10. Log de compatibilidad para la ruta suplementaria heredada sin contributionOpIds.

### Validación realizada

- Sintaxis de los módulos modificados comprobada.
- Pruebas aisladas de feed vacío, feed con historial ausente, estado ADMIN sin evento, reservas concurrentes, reintentos/telemetría, caché del mapa de referencias y cursor de paginación.
- No se ejecutaron Apps Script desplegados, Spreadsheet real ni Drive real.
- No se cambió IndexedDB ni su zona segura.
- No se modificó la rama protegida ni se desplegaron servicios.

### Pendientes de implementación

- Reducir la reconstrucción amplia del snapshot canónico en CATALOG sin perder la proyección ni el snapshot físico de Cortes.
- Evaluar el índice/paginación de referencias en Cortes y AportesVehiculo; la paginación del journal ya está incorporada.
- Definir migración o retiro de la ruta suplementaria heredada según los logs de uso.
- Completar pruebas de concurrencia con Drive/Sheets y verificación de cargas interrumpidas.
- Verificar en entorno de pruebas la sincronización de dos sesiones y la sustitución de imágenes con URL constante.
- Revisar los límites de telemetría: los transportes internos entre servicios no se observan desde el navegador.
- Las normas `NORMAS_DESAROLLO.md`, `contexto_personal.md` y `Tareas_Activas.md` no se localizaron en esta rama.

## Continuidad de implementación — GPSpedia 2.6 — 2026-12-14 (optimización FeedbackLikes)
- Rama activa: `GPSpedia2.6_work`; no se modificó `GPSpedia2.2.5_work` ni `main`.
- Se crearon los registros `Auditoría.txt`, `ChangesLogs.txt`, `Tareas.txt`, el plan `PLAN_DESARROLLO_APORTES_CATALOGO.md` y el informe `CodeReview.txt`.
- `JS/Services/catalog.js`, función `readFeedbackLikeEventCounts_()`: la lectura de encabezados de `FeedbackLikes` se limita a 7 columnas. Se mantienen las lecturas de filas de 6 columnas para el esquema actual y 7 para el heredado.
- Commit de código: `97f3255b66cc51102933b4ad643839189d1f1ab6`.
- Prueba aislada con mocks de ambos esquemas: aprobada; se comprobó ancho de encabezados, ancho de filas y conteos esperados.
- Code Review estático registrado como aprobado para este cambio. No se ejecutó un parser completo ni servicios Apps Script, Sheets o Drive reales; no se desplegó.
- Siguiente tarea: auditar la construcción del snapshot canónico CATALOG y diseñar una reducción segura de reconstrucciones globales, preservando la proyección de aportes y el snapshot físico del modal.


## Continuación de desarrollo — T-002 / Snapshot canónico CATALOG (2026-12-14)
- Rama: GPSpedia2.6_work. No modificar GPSpedia2.2.5_work ni main.
- Auditoría A-002 registrada en Auditoría.txt.
- Código: JS/Services/catalog.js, commit 91cd08067e881c7b419594475cabfdf87e743229.
- Se añadió buildCatalogCortesSnapshot_(). Los deltas de Cortes ya no ejecutan la reconstrucción global handleGetCatalogData({forceRefresh:true}).
- El constructor conserva una lectura coherente de Cortes, el contexto global ID/VIN, FeedbackLikes completo, AportesVehiculo completo y projectVehicleContributionEvents_() sin filtrar eventos. Solo mapea completamente el vehículo solicitado y conserva __physicalSnapshot separado.
- Pruebas aisladas con mocks: equivalencia contra el constructor global para registro base, voto + aporte aceptado y conflicto VIN; reset/delete cuando no existe registro; parser JavaScript V8 PASS.
- Code Review estático aprobado para la ruta Cortes. No se ejecutó Apps Script, Spreadsheet, Drive ni servicios desplegados.
- El respaldo temporal exacto se eliminó después de la revisión.
- T-002 sigue en curso: falta auditar e implementar la resolución dirigida de tutoriales. T-003 a T-007 continúan pendientes.
- No se desplegó ningún servicio.


## Cierre de T-002 — Resolución dirigida de deltas CATALOG (2026-12-14)
- Rama: GPSpedia2.6_work. Rama protegida GPSpedia2.2.5_work y main sin modificar.
- Cortes: buildCatalogCortesSnapshot_() en JS/Services/catalog.js, commit 91cd08067e881c7b419594475cabfdf87e743229. Conserva lectura coherente de Cortes, contexto global ID/VIN, FeedbackLikes/AportesVehiculo completos, proyección íntegra y __physicalSnapshot independiente.
- Tutoriales: buildCatalogTutorialSnapshot_() en JS/Services/catalog.js, commit be4004e23e32a23d57a9411c83dee51579e2dbe2. Conserva primera fila física, eventos completos de edición/renombrado, validaciones y deduplicación.
- PyS ya tenía resolución dirigida por ID.
- Pruebas aisladas con mocks: equivalencia contra handleGetCatalogData global para Cortes base, voto/aporte, conflicto VIN y tutorial con edición/renombrado vigentes y duplicado; eventos obsoletos no pisan datos; encabezados incompatibles rechazados; reset/delete conservados. Parser JavaScript V8 PASS.
- Code Review estático aprobado para ambas rutas. No se ejecutó Apps Script, Spreadsheet, Drive ni servicio desplegado.
- Los deltas de Cortes y tutoriales ya no reconstruyen colecciones ajenas. La carga inicial y los resets globales siguen usando el snapshot completo. No se añadió caché granular.
- Respaldo temporal exacto eliminado después de revisión.
- T-002 cerrada. Próxima tarea: T-003, auditoría de lecturas repetidas e índices en Cortes, AportesVehiculo e ImageUploadEvents.
- No se desplegó ningún servicio.


## Cierre de T-003 — Lecturas repetidas e índices (2026-12-14)
- Rama: GPSpedia2.6_work.
- Auditoría A-004 registrada en Auditoría.txt para JS/Services/write.js, JS/Services/admin.js y JS/Services/catalog.js.
- Cambio: JS/Services/admin.js, commit 81598cc855d6988a3d497f66e2db7b368469ed79. groupImageUploadEventsByTokensForAdmin_() agrupa todos los eventos de los tokens de una página tras una única lectura de la columna token, conservando orden, coincidencia exacta y sensibilidad a mayúsculas.
- Pruebas con mocks comparadas contra TextFinder: salida equivalente; una lectura de columna sustituye tres búsquedas TextFinder en el caso probado; filas completas coincidentes iguales. Parser V8 PASS.
- Cortes/AportesVehiculo: se conservaron lecturas necesarias para detectar IDs duplicados, conflictos VIN/opId, orden del ledger y referencias de imágenes. No se creó índice persistente por falta de invalidación demostrable en todas las rutas.
- WRITE: relecturas alrededor de Drive/anexos y confirmaciones de eventId permanecen por concurrencia.
- Code Review estático aprobado. No se ejecutó ADMIN/Sheets/Drive reales ni se desplegó.
- T-003 cerrada. Próxima tarea: T-004, auditar la ruta suplementaria heredada sin contributionOpIds.


## Cierre de T-004 — Ruta heredada sin contributionOpIds (2026-12-14)
- Auditoría A-005 registrada en Auditoría.txt.
- Cliente activo HTML/add_cortes.html genera opId y contributionOpIds; cola offline JS/Frontend/offline.js los exige; API configura addSupplementaryInfo en WRITE.
- WRITE acepta temporalmente solicitudes sin contributionOpIds, registra un Logger específico y ejecuta escritura física directa en Cortes sin eventos opening/feed en AportesVehiculo. Esta ruta no tiene idempotencia equivalente: un reintento de cable podría ocupar otro slot y duplicar contenido.
- Existe una UI histórica en Olds/GPSpedia 2.2 sin contributionOpIds; no demuestra uso desplegado. No se dispone de logs de producción ni inventario de clientes.
- Decisión: conservar la ruta temporalmente; no retirar ni relajar la validación offline de snapshots antiguos. Retirada condicionada a telemetría real, ventana sin uso y versión mínima de cliente.
- Sin cambios de código. No se consultaron deployments ni logs reales.
- T-004 cerrada. Próxima tarea: T-005, pruebas aisladas de concurrencia y recuperación de cargas de imágenes.


## Cierre de T-005 — Pruebas aisladas de cargas de imágenes (2026-12-14)
- Auditoría y matriz A-006 en Auditoría.txt.
- Se ejecutaron funciones reales de JS/Services/write.js en un harness V8 con mocks de SpreadsheetApp, DriveApp, LockService, PropertiesService y Utilities.
- PASS: repetición operationKey/contenido conserva URL/fileId y no duplica archivo/eventos; contenido distinto con misma operationKey se rechaza; lease activa devuelve IMAGE_UPLOAD_IN_PROGRESS; recuperación desde reserved + archivo temporal reutiliza fileId; conflicto de dos fileId produce requires_review; fileId ausente anexa file_missing; linked repetido no duplica transición.
- Sin cambios de código. No hubo dos ejecuciones Apps Script reales en paralelo ni pruebas con Drive/Sheets productivos.
- T-005 cerrada. Próxima tarea: T-006, sincronización entre sesiones y reemplazo de imagen con URL/fileId constante en entorno de pruebas.


## Estado T-006 — Sincronización y fileId constante (2026-12-14)
- Auditoría A-007 en Auditoría.txt.
- Las sesiones se sincronizan por BroadcastChannel entre pestañas y polling del feed en cada sesión. Reemplazo ADMIN actual crea un archivo nuevo y cambia fileId/URL; ese cambio se detecta y purga miniaturas anterior/nueva.
- El reemplazo con fileId constante no está soportado: compareCatalogSnapshots() ignora cambios de cortesPhysical y no detecta contenido Drive si los campos siguen iguales; performSilentSync() retorna sin render; invalidateChangedCatalogImageThumbnails_() no purga; claves de miniatura IndexedDB/ObjectURL usan fileId+ancho sin contentHash.
- Pruebas aisladas: mismo ID -> sin diff, sin acciones DOM y sin purga; ID nuevo -> diff, actualización de tarjeta/modal/estado y purga; clave de miniatura estable por fileId/ancho.
- No existe API Drive in-place en el código actual; no se modificó ni se reemplazó contenido en Drive. Sin entorno real conectado.
- T-006 queda bloqueada hasta decidir entre conservar reemplazo con ID nuevo o implementar versionado/hash de contenido y actualización Drive in-place.


## Cierre de T-007 — Telemetría backend (2026-12-14)
- Auditoría A-008 y CodeReview en Auditoría.txt y CodeReview.txt.
- Logger JSON por POST añadido en WRITE, FEEDBACK, ADMIN y CATALOG. Registra service, action, transportRequestId por intento, logicalOperationId cuando existe, adminAuditEventId, durationMs, outcome, code y longitudes.
- No registra userId, sessionToken, VIN, URLs, nombres, hashes ni payload. Omite ping e invalidación de sesión; GET de polling no instrumentados.
- No crea hojas ni escrituras extra. No cambia respuestas ni contratos.
- Parser V8 y harness de helper/wrapper: PASS. No se desplegó; Cloud Logs reales pendientes.
- T-007 cerrada. T-006 sigue bloqueada por decisión sobre reemplazo con fileId constante.


## Decisión T-006 y comienzo T-008 (2026-12-14)
- Decisión autorizada por el usuario: conservar reemplazo de imágenes con archivo y fileId/URL nuevos. No se implementa reemplazo in-place.
- A-009 auditó JS/Frontend/auth.js: el polling estable era 5.000 ms, backoff máximo 30.000 ms; pestañas ocultas no sondean; Web Locks evita polling duplicado entre pestañas compatibles; el feed GET lee estado y hasta 50 eventos.
- T-008: se implementará intervalo estable de 3.000 ms y backoff máximo de 15.000 ms. Espera máxima teórica entre sondeos se reduce 40%; consultas estables aumentan aprox. 67%. No reduce la duración interna de WRITE.


## Cierre T-008 — Menor espera de propagación (2026-12-14)
- Commit de código: 48fb07076003221cafcf6c8ba7d46ae7fbb86b02.
- JS/Frontend/auth.js líneas 114–115: intervalo estable 5.000 → 3.000 ms; backoff máximo 30.000 → 15.000 ms.
- Diff exacto: dos constantes, ninguna otra línea; parser V8 PASS; Web Locks, pausas hidden/offline, deltas y fallback de snapshot conservados.
- Code Review estático aprobado. Espera máxima teórica entre sondeos 40% menor; aprox. 67% más GET del feed por sesión activa.
- No se midió latencia real, no se ejecutó Apps Script ni se desplegó.
- T-006 cerrada con la decisión de conservar reemplazo por archivo/fileId nuevo. T-008 cerrada a nivel de código.


## T-009 — Eliminación de lectura redundante tras aporte suplementario (2026-12-14)
- Rama: GPSpedia2.6_work.
- Auditoría A-010 registrada en Auditoría.txt.
- Archivo: HTML/add_cortes.html.
- Commit: 1be16134c01d7d221712f645ce3c735fa8b157a2.
- Se eliminó verifySupplementaryCatalogWrite_() y sus dos llamadas posteriores a addSupplementaryInfo (flujo normal y recuperación). La función generaba una solicitud HTTP getVehicleProjection a CATALOG; sus fallos se capturaban y no alteraban el resultado del flujo.
- Se conservaron las confirmaciones de WRITE, vehicleId, eventId/contributionOpIds, slotIndex para alimentación, idempotencia y recuperación.
- Diff revisado: solo HTML/add_cortes.html. Relectura posterior: no quedan referencias al helper.
- No se ejecutaron parser V8, pruebas de navegador ni Apps Script/Sheets/Drive reales. No se midió latencia productiva. No se desplegó.
- Revisión estática registrada en CodeReview.txt; validación dinámica pendiente.


## Cierre T-010 — Reutilización de proyección física (2026-12-14)
- Auditoría A-011 y adenda de implementación en Auditoría.txt.
- Archivos: JS/Services/catalog.js, JS/Frontend/api-config.js y HTML/add_cortes.html.
- Commits: 0c2334c3558e917ca14c4a07c519c954cd19bd33; b92a9b723afc19101ed4efabe30ef473e007666d; 6ee9764878092b7ff49bbcd3affe6b3dbdefa029.
- Una publicación nueva de Cortes devuelve la proyección física que ya estaba dentro de __physicalSnapshot. api-config.js la adjunta al resultado WRITE y el formulario la reutiliza para actualizar state.matches, evitando getVehicleProjection adicional en el flujo normal.
- Duplicados, recuperación y respuestas sin proyección conservan el GET; se evita usar snapshots antiguos.
- No cambia el esquema del feed ni sus eventos persistidos.
- Respaldos pre-T010 verificados por SHA y eliminados después de Code Review.
- Revisión estática PASS. No se ejecutó parser V8, harness, navegador ni Apps Script/Sheets/Drive reales. No se midió latencia productiva. No se desplegó.


## Cierre T-011 — Reutilización del Blob en la verificación de imágenes (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/write.js.
- Commit: 6c4877543734af2ae3163ecc261a0a30f70aad76.
- verifyImageUploadFile_() ahora obtiene file.getBlob() una sola vez y reutiliza el mismo Blob para validar bytes/hash y calcular el token.
- Se conservan todas las comprobaciones de integridad; no se modifica el journal ni la recuperación.
- Revisión estática PASS. Pruebas dinámicas, validación real con Drive/Sheets y medición productiva pendientes. No se desplegó.


## Cierre T-012 — Lectura paralela de imágenes en el formulario (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: HTML/add_cortes.html.
- Commit: 52034d177a3659787fa1fde98282c8fb54292035.
- La lectura Base64 de imagenVehiculo e imgCorte1 ahora se inicia en paralelo y se espera con Promise.all().
- Se conserva la lógica de tipo «No recomendado», state.savedFiles, state.restoredFiles, caché por File y validaciones existentes.
- Revisión estática PASS. Prueba en navegador/dispositivo y medición real pendientes. No se desplegó.


## Cierre T-013 — Reutilización de carpeta en cargas dobles (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/write.js, handleAppendExistingVehicleCut_().
- Commit: 5099254a1f929452672c385ed90e4aea4d4b4287.
- La carpeta obtenida desde folderInfo se reutiliza para la imagen del corte y la del vehículo en la misma operación.
- Cada imagen conserva su identidad y verificaciones independientes.
- Revisión estática PASS. Pruebas reales de Drive/Sheets y medición productiva pendientes. No se desplegó.


## Cierre T-014 — Acotar la confirmación de eventos nuevos del journal (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/write.js, appendImageUploadEvent_().
- Commit: 01d07d65f323c7728ac9b60f4018d59e2f7c3e03.
- La búsqueda de UUID se limita a las filas nuevas desde antes de appendRow() hasta después de flush(); conserva coincidencia única y fallo cerrado.
- Revisión estática PASS. Pruebas concurrentes reales y medición productiva pendientes. No se desplegó.


## Cierre T-015 — Evitar lectura duplicada de metadatos durante búsqueda Drive (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/write.js, findExistingImageUpload().
- Commit de código: b29f2160afec23af63584566774c265ed1cecf90.
- Los archivos encontrados por nombre temporal se guardan por fileId. Cuando el recorrido completo de carpeta vuelve a encontrarlos, se omite la segunda lectura getDescription().
- Se conserva el recorrido completo para detectar archivos renombrados mediante token; no se usa búsqueda indexada de Drive. Se mantienen deduplicación, error cerrado ante múltiples coincidencias y verifyImageUploadFile_().
- Simulación aislada de cinco escenarios: PASS. Revisión estática PASS.
- No se ejecutaron Drive/Sheets reales ni medición productiva. No se desplegó.


## Cierre T-016 — Evitar doble verificación de archivos recuperados (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivos: JS/Services/write.js y JS/Services/admin.js.
- findExistingImageUpload() ahora acepta verifyBeforeReturn opcional. La verificación interna se mantiene por defecto; los seis consumidores actuales la omiten allí porque todos ejecutan verifyImageUploadFile_() inmediatamente después.
- Se mantiene la validación de MIME, tamaño, SHA-256, carpeta, token y metadatos en cada flujo. La reconciliación sigue clasificando archivos alterados para revisión.
- La definición ADMIN también incorpora el Map/fileId de T-015, evitando la lectura duplicada de descripción sin omitir el recorrido completo.
- Revisión estática PASS: seis llamadas verificadas y seis verificaciones posteriores confirmadas.
- Commits de código: d6b1a5e956778685b1283ec52e227fae13f95974; 71690e996f87a3cdb2e38374ab43244f88cf34d4; 58af3477df17918a85e9b1a21d4001fb3549c376; 1a18478138fb0e46ad00ec4a9319e3c44dd599e6.
- Pruebas reales Drive/Sheets y medición productiva pendientes. No se desplegó.


## Cierre T-017 — Lectura agrupada de eventos contiguos en ADMIN (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/admin.js, groupImageUploadEventsByTokensForAdmin_().
- Commit de código: 140a351a9560bad0a42875585dbc388103d69d70.
- Se sustituyeron lecturas individuales por fila por lecturas agrupadas de bloques contiguos de filas coincidentes. Se conserva la lectura inicial de tokens, la coincidencia exacta, el orden, los índices reales y el ancho de columnas del journal.
- Simulación aislada PASS en cuatro escenarios: contiguos, intercalados, varios bloques y sin coincidencias. Revisión estática PASS.
- No hay pruebas reales de Apps Script/Sheets ni medición productiva. No desplegado.


## Cierre T-018 — Lectura acotada del mapa de referencias ADMIN (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/admin.js, getImageUploadReferenceMap_().
- Commit de código: f5ae3f33fe7f239418232be46d307ba2a99a6747.
- Cortes limita la lectura al ancho máximo requerido por los ocho campos de imagen, sin transferir columnas extra. Los aportes conserva el recorrido histórico completo y reutiliza el Set de campos fijos fuera del bucle.
- Se mantienen los campos, extracción de ID, índices y reglas de referencias; no se añade caché/paginación.
- Simulación aislada de equivalencia PASS en cuatro escenarios; revisión estática PASS. Sin pruebas reales de Sheets/Apps Script ni medición productiva. No desplegado.


## Cierre T-019 — Confirmación append-only ADMIN acotada (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivo: JS/Services/admin.js, appendImageUploadEventForAdmin_().
- Commit de código: 6814a26f61f6484aff6082bcc0b9ff4a2e55f31a.
- La confirmación del UUID se limita a filas nuevas desde previousLastRow + 1 hasta currentLastRow, conservando flush, TextFinder exacto, anexos concurrentes y exigencia de coincidencia única.
- Simulación aislada PASS en cinco escenarios; revisión estática PASS. Sin pruebas reales de Sheets/Apps Script ni medición productiva. No desplegado.


## T-020 — Auditoría estática inicial A-018 (2026-12-14)
- Rama: GPSpedia2.6_work.
- Archivos revisados: HTML/add_cortes.html; JS/Frontend/api-config.js; JS/Frontend/ui.js; JS/Frontend/auth.js; JS/Services/write.js; JS/Services/admin.js; JS/Services/catalog.js.
- Hallazgo prioritario del botón «+»: routeAction WRITE publica delta y puede devolver catalogVehicleProjection, pero completeVehicleExpansionSave_() inicia refreshVehicleDetailAfterExpansion_(), que usa getCatalogData(forceRefresh:true) y sustituye el catálogo completo.
- Edición modal Desarrollador: ADMIN devuelve currentValue/currentSourceEventId/eventId/materializedInCortes y projectionVerification=verified_backend; saveFieldSilently() ejecuta después getVehicleProjection adicional. Investigar supresión segura en campos ordinarios y conservar rutas especiales/fallback.
- Publicación ADMIN: updateVehicleField y uploadAdminImage generan catalogResetRequired; api-config publica reset wildcard. CATALOG ya permite las acciones en allowlist ADMIN, pero publishCatalogChangeForActor_() solo admite FEEDBACK/WRITE y falta mapa de colección ADMIN. Propuesta: deltas de Cortes restringidos a estas dos acciones y fallback reset ante ambigüedad/mutaciones masivas.
- add_cortes Stage 3: fileToBase64(imgCable) y fileToBase64(imgApertura) se esperan secuencialmente; Stage 2 ya usa Promise.all. Candidato directo de paralelismo seguro en navegador.
- WRITE backend: uploads de imgCorte1/imagenVehiculo y imgApertura/imgCableAlimen se realizan secuencialmente. APIs Apps Script síncronas; no introducir Promise.all ficticio. Requiere protocolo staged idempotente para separar solicitudes.
- CATALOG buildCatalogCortesSnapshot_() aún lee dataRange completo de Cortes, FeedbackLikes y AportesVehiculo para proyectar un solo registro. T-002 preservó estas lecturas por contexto ID/VIN y conflictos; cualquier reducción exige nueva prueba de invariantes.
- Los helpers de imagen leen archivo original Data URL/Base64; no se observó compresión/redimensionamiento previo. Medir peso/dimensiones antes de evaluar compresión para no degradar imágenes técnicas.
- Instrumentación disponible: recordBrowserServiceTraffic() mide duración/bytes por acción; T-007 mide POST backend. No hay desglose completo de etapas ni latencia productiva registrada.
- Estado: hallazgos A-018 registrados en Auditoría.txt. T-020 sigue en curso; falta medición segmentada y revisión completa de recuperación/concurrencia. No se modificó código ni se desplegó.


## Cierre de tarea de planificación y siguiente implementación — T-022.1 (2026-12-14)
- **Tarea realizada y completada:** diseño del plan específico para corregir el refresco del botón «+» del modal. El plan quedó registrado dentro de `PLAN_DESARROLLO_APORTES_CATALOGO.md`; no se creó otro archivo de plan.
- **Decisión técnica:** reutilizar `catalogVehicleProjection` cuando la respuesta confirmada corresponda al mismo ID; aplicar el cambio únicamente al registro afectado y refrescar el detalle abierto. Si la proyección falta o no supera validaciones, consultar `getVehicleProjection` para ese ID. Mantener `getCatalogData` completo solo para recuperación global verificable.
- **Archivos de implementación previstos:** `JS/Frontend/ui.js` y revisión del contrato en `JS/Frontend/api-config.js`, más el harness/pruebas existentes.
- **Siguiente tarea exacta:** T-022.1 — implementar el refresco incremental del botón «+», cubrir proyección válida, fallback dirigido, publicación pendiente, preservación de otros registros/colecciones y protección frente a eventos antiguos.
- **Estado del código:** todavía sin cambios para T-022.1. Esta actualización registra el plan; no representa implementación ni pruebas de código.
- **Estado de T-020:** continúa en curso hasta completar medición segmentada y análisis de recuperación/concurrencia. No se desplegó ningún servicio.


## Cierre de implementación T-022.1 — refresco incremental del botón «+» (2026-12-14)
- **Tarea realizada:** se eliminó del refresco posterior al aporte el GET completo `getCatalogData(forceRefresh:true)`.
- **Implementación:** `JS/Frontend/ui.js` valida `catalogVehicleProjection` por ID y la aplica únicamente a `catalogData.cortesPhysical`, que es la fuente física usada por `mostrarDetalleModal()`. Se identificó que esa respuesta no es la proyección general enriquecida; por tanto, no se copia sobre `catalogData.cortes`. El feed CATALOG continúa aplicando el delta general a esa colección.
- **Fallback:** cuando falta la proyección, su ID no coincide o la publicación queda pendiente, se consulta `getVehicleProjection` para el vehículo específico. No se llama a `getCatalogData` desde este helper.
- **Preservación:** se conserva la referencia y contenido de `cortes`, logos, tutoriales, relay, contadores, ordenamientos y metadatos locales; se reemplaza solo la fila física coincidente. Si no existe en el arreglo local, se incorpora una sola vez; si hay IDs duplicados, se falla sin mutar el estado.
- **Compatibilidad:** `syncApprovedVehicleVideoDetail_()` se adaptó para pasar sus dependencias al nuevo contrato y mantener su política de reabrir el detalle solo cuando corresponde.
- **Validación:** revisión estática de los diffs PASS. Simulación aislada PASS en siete escenarios (proyección directa sin GET; fallback dirigido; publicación pendiente; fila local ausente; duplicados locales; proyección con ID distinto; respuesta dirigida inválida).
- **Pendiente de validación externa:** navegador/dispositivo real, Apps Script/Sheets/Drive, concurrencia entre sesiones y medición productiva. No se desplegó.
- **Commits:** implementación `c2e84ca5d34aa2657690a9184ed574c29f52a5f5`; compatibilidad del consumidor de vídeo `0ea962c98a9a320a43e26dbf6920d7600d1f87b2`; ajuste final `870ee3084c003bff5f3114abf13da16b09ddd3d7`.
- **Siguiente tarea exacta:** T-021 — optimizar el ciclo de carga/reemplazo de imágenes. T-022 continúa en curso para los demás recorridos de formularios `add_cortes.html`. T-020 sigue en curso para completar la medición segmentada y el análisis de recuperación/concurrencia.


## T-021.1 — Reutilización de Blob en verificación de imágenes ADMIN (2026-12-14)
- **Tarea realizada:** se corrigió una lectura remota duplicada en `JS/Services/admin.js`, función `verifyImageUploadFile_()`.
- Antes: `file.getBlob()` se invocaba una vez para obtener bytes/hash y otra vez para generar el token.
- Ahora: se obtiene un Blob una sola vez y se reutiliza para ambas operaciones.
- Se mantienen las verificaciones de MIME, tamaño, hash, carpeta, token, metadatos y papelera. Nueve referencias al helper fueron localizadas en ADMIN.
- **Pruebas:** revisión estática PASS; simulación aislada PASS con una llamada getBlob() en el caso válido y comprobación de fallos MIME/tamaño/hash/carpeta/papelera.
- **Pendiente:** Drive/Sheets reales, medición productiva y revisión del resto de las rutas de carga/reemplazo. No desplegado.
- **Commit:** `b5a8af6a08f8e21c97d2bc69707054322874d335`.
- **Siguiente paso dentro de T-021:** continuar la revisión de cargas ADMIN/WRITE para localizar otras lecturas remotas repetidas que puedan eliminarse sin omitir controles de integridad ni recuperación.


## T-022.2 — Preparación paralela de imágenes suplementarias en Stage 3 (2026-12-14)
- **Tarea realizada:** `HTML/add_cortes.html`, `handleStage3Submit()` ahora inicia en paralelo las lecturas FileReader de `imgCableAlimen` e `imgApertura` mediante `Promise.all()`.
- **Preservación:** no se modificó `fileToBase64()`, su WeakMap de promesas por objeto File, validaciones de tamaño/MIME/archivo vacío, payload, selección de slot, opIds, journal ni recuperación offline.
- **Validación:** revisión estática PASS; simulación aislada PASS al comprobar que ambas lecturas se inician antes de esperar y cada valor conserva su asignación.
- **Pendiente:** prueba real en navegador/dispositivo y medición del tiempo de preparación. No desplegado.
- **Commit:** `5392fb7027158f02810b6fe097d3e0e04338f17a`.
- **Estado general:** T-022 sigue en curso; quedan otros recorridos de formulario. T-021 sigue en curso; su sub-tarea T-021.1 (reutilización del Blob en verificación ADMIN) ya quedó registrada.
- **Siguiente análisis:** continuar T-021 revisando las rutas de carga, recuperación y reconciliación ADMIN/WRITE; no introducir paralelismo de Drive mientras las APIs síncronas y los journals compartidos no tengan un protocolo staged probado.


## T-023.1 — Reutilización de respuesta ADMIN en edición de campos del modal (2026-12-14)
- **Tarea realizada:** se eliminó el GET redundante `getVehicleProjection` del camino normal de edición de campos ordinarios cuando ADMIN ya confirmó la materialización física.
- **Condición estricta del camino rápido:** `materializedInCortes === true`, `projectionVerification === "verified_backend"`, `eventId) y `currentSourceEventId) coinciden, existe `currentValue` y su valor normalizado coincide con el solicitado.
- **Fallback conservado:** VIN, imágenes, candidato pendiente, superseded, evento/versión distinta, valor no coincidente o respuesta incompleta consultan `getVehicleProjection` dirigido.
- **Integridad:** no se modificó el compare-and-set `expectedCurrentValue`/`expectedSourceEventId`, el ledger de eventos ni la materialización backend.
- **Validación:** revisión estática PASS; simulación aislada PASS con un caso rápido sin GET y ocho escenarios especiales/inconsistentes que conservan fallback.
- **Pendiente:** pruebas reales ADMIN/Sheets, concurrencia entre usuarios y medición productiva. No desplegado.
- **Commit:** `1eba4fbd39ed00ebb6d31c6738ba58b264546389`.
- **Siguiente paso:** completar T-023 revisando los flujos de imagen/VIN y los efectos locales de eventos concurrentes; T-021 y T-022 continúan con validación externa y tareas restantes.


## T-023.2 — Lecturas paralelas durante recuperación de reemplazos ADMIN (2026-12-14)
- **Tarea realizada:** en `JS/Frontend/ui.js`, `resolvePendingAdminImageOperationsBeforeDiscard_()` inicia en paralelo `getAdminImageUploadStatus` y `getVehicleProjection`.
- **Motivo:** son lecturas independientes: una consulta el journal de carga y verifica el archivo en Drive; la otra devuelve la fila física vigente de Cortes. Antes se ejecutaban secuencialmente, sumando ambas esperas.
- **Seguridad:** las decisiones siguen esperando ambas respuestas. Se conserva la validación del ID, el estado del journal, integridad del archivo, comprobación de sesión, política de candidato/superseded, baseline local, limpieza IndexedDB y reintento con el mismo opId. No se paralelizaron escrituras ni cambios de estado.
- **Validación:** diff revisado PASS; simulación aislada PASS para inicio concurrente, ID incorrecto y estado inválido del journal. No equivale a prueba real de servicios.
- **Pendiente:** Apps Script/Drive/Sheets reales, carreras de sesión, latencia productiva y otros casos especiales de imagen/VIN. No desplegado.
- **Commit:** `a1da0563cf5605b94ed2ca6fa7f3d9736719892f`.
- **Siguiente paso exacto:** continuar T-023 auditando las rutas especiales VIN e imagen y el refresco local tras edición, sin duplicar las lecturas ya cubiertas. Luego T-024: propagación incremental del delta en sesiones.


## T-023.3 — Reutilización condicionada de confirmación para VIN (2026-12-14)
- **Tarea realizada:** se retiró la exclusión absoluta de VIN del camino rápido del frontend.
- **Fundamento:** VIN usa el validador especializado `handleUpdateVehicleVinCollection_()`, pero termina en `appendAdminVehicleFieldUpdate_()), que realiza compare-and-set, materializa en Cortes y devuelve los mismos campos de confirmación versionada.
- **Condición:** solo se evita `getVehicleProjection` si ADMIN confirma materialización física, `projectionVerification=verified_backend`, mismo `eventId/currentSourceEventId), existe `currentValue` y el normalizador de arreglos confirma equivalencia exacta con el valor solicitado.
- **Fallback:** formatos que no coinciden tras normalización, respuesta incompleta, conflicto/superseded, candidato pendiente, evento distinto o falta de materialización siguen consultando Cortes de forma dirigida. Imágenes permanecen excluidas.
- **Integridad:** no se modificó el validador VIN backend, límites de versiones, protección de posiciones, detección de duplicados ni compare-and-set.
- **Validación:** revisión estática PASS; simulación aislada PASS para JSON equivalente, formato no equivalente, eventId distinto y materialización ausente. No se probaron ADMIN/Sheets reales ni concurrencia. No desplegado.
- **Commit:** `95877cc078628fd781dd196467fc7a0bdf6ba04b`.
- **Siguiente paso exacto:** continuar T-023 con los casos de reemplazo de imagen y la propagación local de sus eventId; después completar T-024.


## T-023.4 — Sincronización de eventId tras reemplazo de imagen (2026-12-14)
- **Tarea realizada:** el reemplazo de imagen ahora actualiza la URL y el eventId fuente como una misma versión lógica en las copias locales.
- **Antes:** `applyAdminImageToLocalCatalog_()` cambiaba el campo de URL, pero no `contributionSources[fieldName].eventId`. Al reabrir el modo edición, el mapa de versiones se reconstruía con el eventId anterior y podía enviar un compare-and-set obsoleto.
- **Ahora:** se propaga `currentSourceEventId/eventId` a `catalogData.cortes`, `cortesPhysical`, `originalItemBackup`, `editedItemBuffer` y `adminModalFieldVersions`. `contributionSources` se actualiza solo con un eventId disponible; las reconciliaciones sin eventId nuevo conservan el anterior.
- **Solicitudes:** no se añadió ninguna. Se reutiliza la respuesta de `uploadAdminImage`.
- **Validación:** revisión estática PASS; simulación aislada PASS para URL/eventId en ambas colecciones y baseline. Navegador/IndexedDB real y concurrencia pendientes. No desplegado.
- **Commit:** `527e417c8eae0b9658fc2730910c132bfd4c650d`.
- **Siguiente paso exacto:** terminar la revisión de imagen/VIN y cerrar T-023 solo después de revisar las rutas de reconciliación y errores; después iniciar T-024 (propagación incremental en sesiones).


## Cierre T-021.2 — eliminar verificaciones duplicadas de Drive en WRITE y ADMIN (2026-12-14)
- **Tarea realizada:** se retiró una llamada redundante a `verifyImageUploadFile_()` en cada una de las rutas de carga WRITE y ADMIN cuando el journal permite recuperar el archivo por `fileId`.
- **Archivos:** `JS/Services/write.js`, `uploadImageToDriveWithShortLedgerLocks_()`; `JS/Services/admin.js`, `uploadImageToDrive()`.
- **Comportamiento conservado:** la llamada común a `verifyImageUploadFile_()` posterior al bloque condicional sigue verificando todos los casos: recuperación por `fileId`, búsqueda por nombre/token y creación nueva. Se mantienen MIME, tamaño, SHA-256, carpeta, token, metadatos, papelera, leases, journal, confirmaciones y manejo de errores.
- **Respaldo:** blobs originales inmutables creados antes de editar: WRITE `2c746cea86a150c7ee505d33a4aad63f0b235848`; ADMIN `935c0241e660b2441842bd95aafd9279a3d18bff`.
- **Comparación post-edición:** PASS. Cada archivo coincide exactamente con su respaldo salvo la eliminación de la llamada interior redundante y su rama `else` asociada.
- **Code Review estático:** PASS. Los diffs de ambos commits contienen únicamente la eliminación prevista. La verificación común continúa antes de generar URL, actualizar descripción o continuar el journal.
- **Simulación de rutas:** PASS para archivo recuperado por ID, encontrado por búsqueda temporal y recién creado. Cada ruta ejecuta la verificación común una sola vez.
- **Commits:** WRITE `50259b739abde16cde530fdcea263f5ac4bbaecc`; ADMIN `4ce20823edef7f6f4b82d8c622f8eca1210e29fc`.
- **Validación externa pendiente:** ejecución real en Apps Script/Drive/Sheets, pruebas de concurrencia y medición de latencia. No desplegado.
- **Estado:** T-021.2 completada a nivel de código y revisión estática. T-021 permanece en curso.
- **Siguiente paso exacto:** continuar T-021 con auditoría de reutilización de lecturas del journal y del mapa de referencias entre llamadas relacionadas, sin introducir caché compartida entre ejecuciones ni acotar el historial de reconciliación.


## Cierre T-021.3 — agrupar lecturas contiguas del journal ADMIN (2026-12-14)
- **Tarea realizada:** se optimizó `findImageUploadEventsByColumnValueForAdmin_()` en `JS/Services/admin.js`, helper compartido por la búsqueda por token y por operationKey.
- **Antes:** TextFinder encontraba las filas exactas, pero cada coincidencia generaba una llamada independiente `getRange(row,1,1,...).getValues()`.
- **Ahora:** se conservan TextFinder con coincidencia exacta y sensible a mayúsculas; se ordenan los índices de fila, se agrupan bloques estrictamente contiguos y se lee cada bloque una vez. Solo las filas que pertenecen al conjunto de coincidencias se agregan al resultado.
- **Integridad:** se conserva el orden ascendente, índices reales, ancho completo del journal, detección de todos los eventos y exclusión de filas intermedias. No se acotó ni paginó el historial.
- **Comparación post-edición:** PASS. El archivo coincide con su versión previa fuera del helper modificado.
- **Code Review estático:** PASS. Se confirmó que ambos wrappers continúan usando el helper común.
- **Simulación aislada:** equivalencia PASS en siete escenarios válidos de TextFinder: sin coincidencias, una fila, bloque contiguo, filas intercaladas, bloques múltiples, última fila y varias coincidencias separadas.
- **Commit:** `7c18518c351f20bd967e4a6d1e02eb894f28ce27`.
- **Validación externa pendiente:** Apps Script/Sheets reales, concurrencia y medición productiva. No desplegado.
- **Estado:** T-021.3 completada a nivel de código y revisión estática. T-021 permanece en curso.
- **Siguiente paso exacto:** continuar T-021 auditando la lectura y confirmación del journal en las rutas de vinculación/reconciliación, sin reutilizar snapshots que puedan ocultar transiciones concurrentes.


## Cierre T-021.4 — agrupar lecturas contiguas del journal WRITE (2026-12-14)
- **Tarea realizada:** se añadió `findImageUploadEventsByColumnValue_()` en `JS/Services/write.js` y se conservaron los contratos de `readImageUploadEventsByToken_()` y `findImageUploadEventsByOperationKey_()` como wrappers.
- **Optimización:** TextFinder sigue realizando la búsqueda exacta en la columna correspondiente. Los índices encontrados se ordenan y se agrupan solo si son contiguos; cada bloque se lee una vez y solo se devuelven filas coincidentes.
- **Integridad:** se conservan coincidencia exacta/sensible a mayúsculas, orden, índices reales, ancho del journal y exclusión de filas intermedias. No se carga el journal completo ni se acota el historial.
- **Code Review:** se detectó y corrigió la eliminación accidental del comentario JSDoc de `projectImageUploadEvents_()`. A-026 registra la observación; el comentario y su espaciado original fueron restaurados. La comparación final confirma que fuera de los dos helpers reemplazados no hay diferencias.
- **Simulación aislada:** equivalencia PASS en seis escenarios: vacío, una fila, bloque contiguo, filas intercaladas, varios bloques y última fila.
- **Commits:** implementación `feb607c2d197c534000bfc9fe672b3bf09dbf32d`; restauración documental `7b67ab53dc36187c49a7bb47ac3c7a72e1e691ae`; ajuste de espaciado `c642086f45d432b376ba4cd76216c759487b48f9`.
- **Validación externa pendiente:** Apps Script/Sheets reales, concurrencia y medición productiva. No desplegado.
- **Estado:** T-021.4 completada a nivel de código y revisión estática. T-021 continúa en curso.
- **Siguiente paso exacto:** terminar el barrido de las rutas `markImageUploadLinked()` y reconciliación para distinguir lecturas realmente repetidas de lecturas de confirmación necesarias ante concurrencia; después cerrar T-021 o registrar nuevas sub-tareas con evidencia.


## Cierre de T-021 y T-022 a nivel de código (2026-12-14)
- **T-021 — ciclo de carga/reemplazo de imágenes:** completada a nivel de código y revisión estática. Subtareas T-021.1 a T-021.4 implementadas: reutilización de Blob; eliminación de verificaciones duplicadas en WRITE/ADMIN; agrupación de lecturas contiguas del journal en ADMIN y WRITE. El barrido final A-027 confirmó que las lecturas restantes de descripción, journal y referencias se necesitan para validar metadatos actuales, detectar conflictos concurrentes y conservar referencias históricas; no se retiraron.
- **T-022 — formularios add_cortes.html y aportes del botón «+»:** completada a nivel de código y revisión estática. T-022.1 actualiza solo la proyección física del vehículo y evita el GET completo ordinario; T-022.2 paraleliza las imágenes suplementarias de Stage 3. A-028 confirmó que Stage 2 ya prepara en paralelo imagenVehiculo e imgCorte1 y que Stage 1 no tiene otra conversión de imagen en su envío.
- **Validación externa pendiente para ambas:** Drive/Sheets/Apps Script reales, navegador/dispositivo, concurrencia y medición productiva. No desplegado.
- **Siguiente tarea:** T-024 — auditar y optimizar la propagación incremental de CATALOG entre sesiones, conservando snapshot completo solo para carga inicial, recuperación o reset explícito. T-020 continúa pendiente de medición segmentada y revisión de recuperación/concurrencia; T-023 conserva pendiente el barrido final de rutas especiales y validación externa.


## Cierre T-024.1 — aplicación incremental del feed CATALOG (2026-12-14)
- **Implementación:** `JS/Frontend/auth.js`, `JS/Frontend/ui.js`, `JS/Frontend/state.js`.
- El feed entrega deltas validados; `performSilentSync()` aplica la última revisión por recordId directamente a tarjetas afectadas y refresca Tutoriales/Relay/Logos solo cuando su colección cambió. El camino completo conserva `compareCatalogSnapshots()` para carga inicial, reset, recuperación y fallback.
- Se eliminó trabajo redundante: normalización y recálculo de categorías cuando Cortes no cambió; reconstrucción de `cortesPhysical` sin cambios físicos; invalidación de miniaturas en deltas ajenos a Cortes. Para Cortes se conserva normalización y conteo.
- Páginas PyS-only no reconstruyen ni reescriben el snapshot CATALOG; solo persisten el cursor. Eventos desconocidos o incompletos fuerzan snapshot completo.
- **Concurrencia:** `state.js` expone revisión monotónica de catalogData. `auth.js` exige cursor y revisión alineados; revalida tras invalidación asíncrona, después de awaits del DOM y tras persistencia. Los mensajes cross-tab PyS-only solo avanzan cursor si coincide el cursor anterior.
- **Code Review:** PASS. A-031 fue corregida; comparación confirmó que fuera de las funciones/rangos previstos auth.js y ui.js permanecen idénticos al baseline; state.js solo contiene la revisión monotónica prevista.
- **Pruebas:** simulaciones aisladas PASS para coalescencia, altas/modificaciones/bajas, colecciones desconocidas, PyS-only, cursor/generación y carreras de persistencia. Balance estático de delimitadores/cadenas PASS. No hay suite de pruebas, scripts ni GitHub Actions en la rama. Apps Script/Sheets, navegador/dispositivo y concurrencia real pendientes. No desplegado.
- **Commits:** implementación y salvaguardas registradas en ChangesLogs.txt y CodeReview.txt; commit documental de cierre `5e3419e82725b5cc41ca6423aacc0966b396d27d`, auditoría `d778347e4a1024ec8308f0cf4c9c88f93e324e22`, tareas `c72b9a5f363f9526460791cb96e88626ad6aaf46`.
- **Siguiente tarea:** T-024.2 — propagar deltas a otras pestañas mediante BroadcastChannel con validación de cursor anterior/nuevo; fallback completo cuando no haya alineación demostrable.


## Cierre T-024.2 — propagación incremental entre pestañas (2026-12-14)
- Rama verificada: GPSpedia2.6_work; HEAD al cierre de esta revisión: a4356f6e09523492e5c37311417756f650b937eb (Validate duplicate cross-tab payload before accepting and recheck cursor after UI apply).
- Implementación: JS/Frontend/auth.js. BroadcastChannel transmite catalogChanges, physicalChanges, revisions, previousCursor, cursor y deltaVersion=1. El receptor aplica el delta antes del fallback IndexedDB solo cuando la secuencia es contigua y cursor/generación/sesión coinciden.
- Seguridad/fallback: proyecciones físicas validadas por revisión e ID; payload máximo 750 000 caracteres; mensajes grandes, antiguos, incompletos o desalineados usan la recuperación completa. PyS-only continúa independiente. Invalidaciones físicas coalescen el último cambio por Corte.
- Code Review: PASS estático; commits revisados desde 7ae13b8 hasta a4356f6. La validación del payload precede al retorno idempotente; el cursor se revalida tras el await de la aplicación visual.
- Pruebas: simulación aislada 9/9 PASS. No hay workflows ni suite de pruebas en la rama; no se ejecutaron node --check, navegador, BroadcastChannel, IndexedDB real ni concurrencia entre pestañas. No desplegado.
- Documentación: A-035 cerrada; ChangesLogs, CodeReview y Tareas actualizados.
- Siguiente tarea: T-024.3 — persistencia incremental. La auditoría inicial detectó que JS/Frontend/offline.js marca IndexedDB como ZONA SEGURA y que el snapshot se guarda bajo current junto con el cursor syncCursor en una transacción. CacheStorage conserva una copia completa. La modificación requiere autorización expresa y diseño de migración antes de tocar esa zona.

## Continuidad normativa
- En la raíz de esta rama no existe NORMAS_DESAROLLO.md; el procedimiento obligatorio disponible es Proceso de desarollo.md, consultado para esta iteración.
- contexto_personal.md y .github/workflows/ no existen en la rama.
- El estado del repositorio no debe confundirse con GPSpedia2.2.5_work; esta iteración continuó la línea de trabajo activa GPSpedia2.6_work.


## Auditoría inicial T-024.3 — A-036
- Se inspeccionó el contrato completo de persistencia local en JS/Frontend/offline.js y sus consumidores en auth.js.
- IndexedDB usa DB_VERSION 6 y el object store catalog. La clave current contiene el snapshot completo; syncCursor guarda el cursor. getCatalogSyncState() lee ambos en una transacción y saveCatalogWithCursor() los escribe en una transacción, conservando atomicidad.
- getCatalog() depende de current. saveCatalog() reemplaza el snapshot y anula el cursor. CacheStorage guarda además una copia JSON completa; auth.js solicita su actualización junto a la persistencia de IndexedDB.
- Una persistencia incremental real debe modificar los dos mecanismos o definir una política explícita para que el fallback siga siendo recuperable. Debe conservar lectura heredada, migración atómica, snapshot/cursor consistentes y recuperación ante interrupciones.
- La cabecera de offline.js declara IndexedDB como ZONA SEGURA y exige autorización expresa. No se modificó código ni datos de almacenamiento.
- A-036 registrada en Auditoría.txt. T-024.3 permanece pendiente de autorización para intervenir esta zona.


## Cierre T-023.5 — aplicar campo ADMIN confirmado a ambas proyecciones (2026-12-14)
- Rama: GPSpedia2.6_work. Tarea A-037 registrada en Auditoría.txt.
- Implementación: JS/Frontend/ui.js, applyAdminFieldToLocalCatalog_() ahora aplica el campo confirmado tanto a catalogData.cortes como a catalogData.cortesPhysical, cuando esta última existe, y publica ambas en una sola llamada setState().
- Se conserva actualización inmutable por ID, referencias de registros no afectados y contributionSources.eventId. No se crea cortesPhysical cuando no existe.
- La ficha de edición permanece abierta; no se invoca mostrarDetalleModal(), no se solicita snapshot completo ni se reconstruyen colecciones.
- Respaldo exacto del archivo original generado antes de editar; comparación final limitada al bloque previsto.
- Code Review: PASS estático. Simulación aislada PASS para actualización doble, preservación de registros ajenos y eventId vacío.
- No se ejecutaron pruebas reales de navegador, Apps Script/Sheets, sincronización cross-tab ni concurrencia. No desplegado.
- Siguiente tarea: continuar T-024.3 (persistencia incremental) con auditoría y diseño de migración de IndexedDB/CacheStorage; cualquier cambio de contrato deberá seguir el procedimiento de Zona Segura.

- Commit de implementación T-023.5: `16cfbd9a98247628e5139194592f2bd2094afe35`. Auditoría previa A-037: `ade06fa1fc79929c7332752c2e91b7d3d686c6b7`.


## Autorización y diseño T-024.3 — 2026-12-14
- El usuario autorizó expresamente la modificación de la ZONA SEGURA de persistencia IndexedDB y su contrato en GPSpedia2.6_work.
- Auditoría A-036 ampliada: inspección de offline.js, auth.js y state.js; referencias del contrato confirmadas. Se identificaron escrituras completas duplicadas en IndexedDB y CacheStorage, además de requisitos de migración, atomicidad y recuperación.
- Diseño registrado en Auditoría.txt y PLAN_DESARROLLO_APORTES_CATALOGO.md: claves versionadas por generación, manifiesto activo, escritura selectiva por colección, cursor publicado atómicamente en IndexedDB, manifiesto final en CacheStorage y lectura heredada de current/syncCursor y catalog-snapshot.json.
- Respaldos exactos previos a editar: offline.js SHA 1595785958edb137317c7ccef721553df99ebc1d; auth.js SHA 1d8a59224806825e0c76dfa1831cf403eda449c4.
- No se ha modificado código en esta fase de auditoría. Siguiente: implementar T-024.3 exclusivamente en persistencia local y consumidor de fallback, comparar contra respaldos y probar migración/interrupción/concurrencia.

## Implementación parcial T-024.3 — 2026-12-14
- Rama: GPSpedia2.6_work.
- Commits de implementación: 146ee2f660590a76ce2a039498116f719121f659; 3042f95d1541c9a17ff75880920f5fad52f6a37e; 236a0533f33e67c702727756d4901b39c4b311b5; dd20f8ca2fc3338b120ff72199123927d80902c3; abc50ddad5554960f99d0b93331b36a941c5fe0d; 9da2bb881a14d20b784f6130e985876414051740; fd6a6c3a2762c3579a356d4509fa7b4db4482c6e.
- Archivo modificado: JS/Frontend/offline.js. auth.js conserva sus llamadas y contratos públicos.
- IndexedDB utiliza claves versionadas por generación para colecciones; manifiesto y cursor se escriben en una sola transacción. Las colecciones sin cambios reutilizan la generación existente. Se conserva lectura de current/syncCursor para instalaciones sin manifiesto.
- CacheStorage escribe entradas inmutables por generación y publica manifiesto al final; mantiene lectura del JSON heredado. PyS-only conserva saveCatalogCursor() y no reescribe colecciones.
- La proyección cortesPhysical y los metadatos extras también se guardan y se comparan para reutilización.
- Revisión estática: delimitadores/cadenas balanceados. Comparación del diff desde el diseño: solo offline.js tiene cambios funcionales.
- Code Review provisional PASS estático. Pendientes: node --check/parser, navegador/IndexedDB/CacheStorage real, migración, interrupción, concurrencia entre pestañas, medición y limpieza segura de generaciones antiguas. No desplegado.
- T-024.3 permanece EN CURSO; no declarar cierre hasta completar pruebas y revisar cualquier observación.


## Pruebas locales T-024.3 — 2026-12-14
- HEAD previo al registro de pruebas: e7632d91018d83ee45464fcd91c91bad0d9faf27.
- Fuente probada: JS/Frontend/offline.js; parser V8 PASS (import/export retirados solo en la cadena de análisis, no en el archivo). También PASS para JS/Frontend/main.js, thumbnailCompressionQueue.js y adminImageUploadIsolation.js.
- IndexedDB simulado: migración de current, generación inicial, cursor, cambio selectivo de relay, reutilización de colecciones y cortesPhysical no modificados, y reparación de extras faltante: PASS.
- CacheStorage simulado: round-trip, cursor, reutilización, lectura de snapshot heredado, dos escrituras concurrentes serializadas e interrupción antes de publicar manifiesto conservando snapshot anterior: PASS.
- Durante las pruebas se corrigió la ruta de recuperación de CacheStorage al faltar extras, la reutilización de extras ausente en IndexedDB y la recuperación de current cuando la generación v2 es ilegible.
- Construcción: no existe package.json, lockfile ni configuración de bundler; index.html carga JS/Frontend/main.js como módulo ES nativo. No hay comando build. Sintaxis del entrypoint y módulos de dependencia directos comprobada.
- Límite de las pruebas: store IndexedDB y CacheStorage simulados en V8; no se ejecutó navegador real ni API nativa, service worker, bloqueo por otra pestaña o medición de rendimiento.
- Las pruebas nativas de navegador, IndexedDB y sincronización entre pestañas se reservan para el despliegue, conforme a la indicación del usuario. La purga transaccional de generaciones huérfanas IDB quedó implementada en T-024.3.1; CacheStorage conserva generaciones anteriores deliberadamente por seguridad cross-tab. T-024.3 está completada a nivel de código; no desplegado.


## T-024.3.1 — limpieza segura de generaciones IndexedDB (A-038)
- Rama: GPSpedia2.6_work.
- Auditoría A-038 y plan de implementación registrados antes de editar. Respaldo exacto de JS/Frontend/offline.js: blob SHA 7ae2eb3c6085c23255db2a616eb106c39b402e00.
- Implementación: helper purgeOrphanedCatalogGenerationsInStore_() en JS/Frontend/offline.js. Se invoca dentro de persistCatalogGenerationInStore_(), después de encolar manifiesto y cursor, en la misma transacción readwrite.
- Se conservan las referencias del manifiesto final para cortes, tutoriales, relay, logos, cortesPhysical (si existe) y extras. Se eliminan únicamente claves no referenciadas cuyo nombre comienza exactamente por catalog:v2:data:.
- current, syncCursor y claves de otros módulos permanecen intactas. saveCatalogCursor() no purga. Si el manifiesto no valida o getAllKeys() falla, la transacción se aborta.
- CacheStorage conserva generaciones anteriores intencionalmente: no hay lease cross-tab ni transacción multi-entry que permita borrar con seguridad mientras otra pestaña puede estar leyendo una generación anterior.
- Verificación: parser V8 PASS; simulación aislada del helper PASS (seis referencias activas conservadas, huérfana eliminada, claves ajenas conservadas, error de enumeración aborta). Comparación exacta contra respaldo: cambios limitados al helper y su llamada.
- No se ejecutaron pruebas nativas de navegador/IndexedDB/BroadcastChannel; quedan para despliegue según indicación del usuario. No desplegado.
- Commit de auditoría/plan: 932e3836b7961712cefb21167380e1a8bab68112. Commit de implementación y registros: c7b9b72380456179d94ed0f233e190de19727b38.


## T-023.6 — limpieza de reemplazo de imagen cancelado (A-039)
- Auditoría A-039 y plan registrados antes de editar. Respaldo exacto de JS/Frontend/ui.js: blob SHA 0354be48e0efd5265571c10b53e65d08fc322822.
- Hallazgo: removePendingAdminImageUploadConfirmed_() referenciaba currentImageUrl y response.eventId fuera de ámbito. Se invoca desde la rama de cancelación confirmada después de guardar el baseline físico.
- Implementación: se retiró esa asignación inválida. Se conserva adminModalFieldVersions sin inventar un evento nuevo; una cancelación no materializa una nueva versión de campo.
- Verificación: parser V8 PASS; simulación aislada PASS para eliminación directa y fallback tras resultado false, preservando el eventId esperado. Comparación contra respaldo: cambio limitado al helper auditado.
- No se ejecutaron pruebas nativas de navegador/IndexedDB; quedan para despliegue. No desplegado.
- Commit de auditoría/plan: 612c391065c415616fc8616ad6772db7139deb1e. Commit de implementación y registros: 7a65ec17256d47ffa7c7e38fe3aab3992cbe1bf8.


## T-023.7 — reconciliación agrupada de imágenes pendientes (A-040)
- Auditoría A-040 y plan registrados antes de editar. Respaldo exacto de JS/Frontend/ui.js: blob SHA 32f735acf25a21039a29b527def1042d2468426f.
- Implementación: resolvePendingAdminImageOperationsBeforeDiscard_() obtiene una sola proyección física por vehículo y consulta en paralelo cada journal de ImageUploadEvents por opId.
- El procesamiento conserva el orden original y detiene el lote en el primer error. Las escrituras de imagen, actualizaciones del baseline y eliminaciones locales no se paralelizan.
- Verificación: parser V8 PASS; simulación aislada PASS para cero operaciones, tres operaciones y fallo de journal en la segunda. La primera operación termina y la tercera permanece sin procesar.
- Comparación contra respaldo: cambio limitado al bloque de consultas de la función auditada. No se ejecutaron pruebas nativas de navegador ni Apps Script. No desplegado.
- Commit de auditoría/plan: 1ae3ed4ccc2d2368fc2ccccd6c0dee649205241b. Commit de implementación y registros: 19e6bccabffa27b4f7e5d20a36ff67eda104a2f8.


## T-023.8 — lectura física dirigida durante descarte (A-041)
- Auditoría A-041 y plan registrados antes de editar. Respaldo exacto de JS/Frontend/ui.js: blob SHA be002190eeac45abd9500ae179cdcbf3fe082223.
- Implementación: la lectura inicial de exitModalEditMode(false) ahora solicita getVehicleProjection() para el vehículo; valida status, vehicle e ID exacto antes de calcular los campos a restaurar.
- La lectura final getCatalogData() se mantiene para verificar la restauración y sincronizar el catálogo global.
- Verificación: parser V8 PASS; comparación aislada de campos editables contra la fila física PASS; respuesta ausente/ID no coincidente no permite iniciar restauración. Diff limitado a la primera consulta.
- No se ejecutaron pruebas reales de CATALOG/Sheets ni navegador. No desplegado.
- Commit de auditoría/plan: 5949ffa7f7c3dacf5fddedb29e96d791ff0a563b. Commit de implementación y registros: 070c385ae032006b5dc644b26e1c154433f434e8.


## Cierre T-023 — edición in-modal del rol Desarrollador
- Subtareas T-023.1 a T-023.8 completadas a nivel de código. La fase 4 del plan quedó marcada como completada.
- Se corrigió la limpieza de reemplazos cancelados (A-039), se consolidaron las lecturas de journal/proyección para múltiples imágenes pendientes (A-040) y se sustituyó la lectura inicial de catálogo completo del descarte por getVehicleProjection dirigido (A-041).
- Las escrituras, actualizaciones de baseline y limpiezas continúan secuenciales; solo se agrupan lecturas independientes. La lectura final completa del descarte se conserva para verificar restauración y sincronizar el catálogo global.
- No se ejecutaron pruebas nativas de navegador, Apps Script/Sheets ni Drive. Se realizarán durante despliegue, como indicó el usuario. No desplegado.
- Último commit funcional T-023.8: 070c385ae032006b5dc644b26e1c154433f434e8. Commit de actualización de checkpoint T-023.8: ab53a110c969db863129ff0c1ea901a50aca4ffc.


## Cierre T-024 — propagación incremental y persistencia local CATALOG
- Subtareas T-024.1, T-024.2, T-024.3 y T-024.3.1 completadas a nivel de código y revisión estática. La fase 5 del plan quedó marcada como completada.
- Los deltas se aplican a los elementos/colecciones afectados; la propagación entre pestañas valida cursor, secuencia, revisión monotónica, sesión y generación. Los resets, secuencias perdidas y divergencias conservan recuperación por snapshot completo.
- IndexedDB persiste por generaciones y purga huérfanas en la transacción que publica manifiesto/cursor. CacheStorage escribe por generación y conserva entradas históricas deliberadamente porque no hay protocolo cross-tab que permita demostrar que no existen lecturas en curso.
- La invalidación de miniaturas se conserva para cambios de fileId/URL nuevos. No se implementa reemplazo in-place con fileId constante.
- No se ejecutaron pruebas nativas de navegador, IndexedDB, CacheStorage, BroadcastChannel, Apps Script/Sheets ni mediciones productivas. Quedan para despliegue. No desplegado.
- Commits funcionales principales: T-024.1 (cadena A-030–A-034), T-024.2 (A-035), T-024.3 (cadena de implementación y correcciones hasta d8596273313df5f3d3c961cba2e67e4745548f3c) y T-024.3.1 (c7b9b72380456179d94ed0f233e190de19727b38). Último registro de checkpoint T-024.3.1: d56e26b16c37c8999e97eb3809988f616b6046cd.


## Estado de T-020 y siguiente etapa
- La auditoría estática A-018 de los cuatro recorridos y la identificación de solicitudes/esperas duplicadas están completadas. Los hallazgos implementables se atendieron mediante T-021, T-022, T-023 y T-024.
- El análisis de recuperación y concurrencia se completó con T-023.6–T-023.8 y T-024.1–T-024.3. No se paralelizaron escrituras dependientes.
- T-020 permanece EN CURSO únicamente por instrumentación segmentada y línea base reproducible en entorno desplegado. T-025 queda para pruebas reales de latencia, Drive/Sheets, navegador, almacenamiento, concurrencia y sincronización entre sesiones durante despliegue.
- No se afirmarán ahorros de milisegundos ni resultados productivos antes de medir la plataforma desplegada. No desplegado.


## Inicio GP-IMG-722 — auditoría y plan registrados (2026-12-14)
- Rama verificada: `GPSpedia2.6_work`; HEAD de inicio: `af53019977c5bbd7753428fc82d37a4efbd4094e`.
- Rama protegida `GPSpedia2.2.5_work`: HEAD `5308cf5777c2b9d7358474c72143522339780054`; no se modifica.
- Último commit del checkpoint previo: `d56e26b16c37c8999e97eb3809988f616b6046cd`. El HEAD actual se verificó mediante comparación de refs: `af53019977c5bbd7753428fc82d37a4efbd4094e`.
- `NORMAS_DESAROLLO.md` y `Tareas_Activas.md` no están presentes en la raíz de esta rama. Se leyó `Proceso de desarollo.md` (11.135 caracteres), `README.md`, este checkpoint, `Tareas.txt`, `Auditoría.txt`, `CodeReview.txt` y el plan vigente.
- El registro de tareas previo no contenía GP-IMG-722; se añade como tarea en curso.
- Auditoría estática inicial y plan GP-IMG-722 registrados. Hallazgos: confirmaciones post-append de dos escritores leen nuevamente todo AportesVehiculo; pueden limitarse al intervalo añadido sin reutilizarlo para decisiones de vigencia.
- Se mantienen completas las lecturas globales necesarias para idempotencia, conflictos, eventos posteriores y referencias físicas.
- No se modificó código ni se ejecutaron escrituras productivas en esta fase.
- Siguiente paso: respaldar por blob el archivo original `JS/Services/admin.js` (`fae0166933614e1be46b053f8d8b24b66b7cb4b8`), implementar ambos cambios acotados, simular concurrencia y verificar el diff.


## Continuidad verificada — 2026-12-15
- Rama de trabajo real: GPSpedia2.6_work.
- HEAD anterior a GP-IMG-722: 9ef5d6a52892e71c5a36c2b6ade333da7b49526a.
- Rama protegida GPSpedia2.2.5 sin modificaciones.
- GP-IMG-722: implementación aplicada en JS/Services/admin.js. Las confirmaciones post-append de los dos escritores ADMIN consultan únicamente el intervalo nuevo y fallan cerradas si no encuentran el evento esperado.
- Se conservaron las lecturas completas previas de idempotencia/resoluciones y la lectura completa independiente para detectar eventos aceptados posteriores antes de materializar Cortes.
- Respaldo de comparación del archivo: blob original fae0166933614e1be46b053f8d8b24b66b7cb4b8.
- Siguiente paso exacto: ejecutar pruebas aisladas de los rangos (una fila, varias filas por anexos concurrentes, evento ausente, rango vacío/límites inválidos), validar sintaxis, comparar el diff contra el respaldo y realizar Code Review. Corregir cualquier observación reiniciando el procedimiento desde auditoría. Después actualizar los registros y crear commit final.
- No se ejecutaron Apps Script, Sheets ni Drive reales. No desplegado.


## Verificación y revisión — GP-IMG-722 (2026-12-15)
- Simulaciones aisladas: 6/6 PASS (append único, varias filas/evento propio primero, varias filas/evento propio al final, evento ausente, intervalo vacío y límites invertidos).
- Diff contra el blob original: únicamente dos bloques funcionales en JS/Services/admin.js; 11 adiciones y 4 eliminaciones. Sin cambios funcionales ajenos.
- Code Review estático: PASS; no se detectaron regresiones en bloqueo, idempotencia, resolución ni protección contra eventos posteriores.
- Pendiente: ejecutar parser/node --check del archivo completo cuando haya entorno local disponible. Apps Script, Sheets, Drive, concurrencia entre proyectos y medición de latencia siguen pendientes de entorno desplegado.
- Estado: implementación y revisión estática completadas; tarea no se declara validada en runtime ni desplegada.
- Siguiente paso: validar sintaxis del archivo completo; después continuar con la siguiente tarea pendiente registrada.


## Cierre estático de GP-IMG-722 — 2026-12-15
- Parser V8 del archivo completo JS/Services/admin.js: PASS (1.021.337 caracteres).
- Simulaciones aisladas: 6/6 PASS; diff exacto: PASS; Code Review estático: PASS.
- GP-IMG-722 queda completada a nivel de código y revisión estática. No equivale a validación de servicios reales ni a despliegue.
- HEAD de la rama tras los commits de GP-IMG-722: b6f3603bdf1376fadfff472473314e3d6065d6cc; la actualización de este checkpoint se registrará en el siguiente commit.
- Siguiente trabajo registrado en Tareas.txt: T-025 (pruebas comparativas de latencia/solicitudes, regresión, concurrencia, reintentos y sincronización entre sesiones) y completar la medición segmentada/línea base de T-020. Ambos requieren entorno desplegado; no desplegar sin autorización.


## Estado de continuidad actualizado — 2026-12-15
- Rama: GPSpedia2.6_work.
- HEAD verificado: 1f6158283ce41cc916eb1ff3509cdbab81fe56ff.
- GP-IMG-722: completada a nivel de código y revisión estática. Parser V8, seis escenarios aislados, diff y Code Review estático PASS.
- Siguiente fase registrada: T-025 (pruebas comparativas de latencia/solicitudes, regresión, concurrencia, reintentos y sincronización entre sesiones). T-020 conserva pendiente la medición segmentada y línea base productiva.
- Inspección del árbol completo del repositorio: no se encontró package.json, directorio tests/specs ni workflow de CI. No existe una suite automatizada del proyecto identificada en esta rama.
- No se realizó despliegue. Las validaciones reales de Apps Script/Sheets/Drive y la medición productiva siguen pendientes de entorno desplegado y autorización.


## T-025.1 — harness local creado y ejecutado (2026-12-15)
- Rama: GPSpedia2.6_work. Commit de auditoría previa: f603a223db7bb6c11cd11ac15c61f836bb0201e3.
- Nuevo archivo permanente: tests/local-regression.mjs (135 líneas), basado únicamente en node:test/assert y módulos fuente ESM cargados directamente desde JS/Frontend.
- Fuentes ejecutadas verificadas byte por byte por Git blob SHA: catalogRequest.js 262cd512f43ec65bb1eb4dbcfb6261caa63ede82; serviceTelemetry.js f4d9b697110f7260cba47abd6c51f1483b3d7208; sessionCacheInvalidation.js 759a923413675f47c0bf580ec63b144352698b01.
- Resultado Node v22.16.0: 10/10 PASS, 0 FAIL. Cobertura: éxito/reintento/no-reintento/límite/timeout/abort; métricas lógicas vs intentos HTTP; privacidad y retención acotada; claves de invalidación, seis servicios paralelos y fallo parcial.
- No se modificaron módulos de producción ni configuraciones de build. No se ejecutaron navegador, Service Worker, IndexedDB/CacheStorage nativos, Apps Script, Sheets, Drive, múltiples pestañas reales ni pruebas de red/latencia.
- Siguiente paso: revisar el harness y su diff; añadirlo al repositorio y dejarlo listo para ejecución repetible. Después extender T-025 a pruebas de regresión de flujos WRITE/ADMIN/CATALOG y sincronización de catálogo; mantener T-020 para medición segmentada real. No desplegar.


## T-025.2 — pruebas locales de cola de miniaturas (2026-12-15)
- Se amplió tests/local-regression.mjs de 135 a 220 líneas con seis pruebas adicionales de JS/Frontend/thumbnailCompressionQueue.js.
- Blob fuente verificado: ff4ee0cbfd14f589278adcb1e23ebc8fc8f52ad4.
- Resultado acumulado: Node v22.16.0, 16/16 PASS. Casos: concurrencia máxima, drenado, prioridad/FIFO, promoción de tareas pendientes, no promoción de activas, override futuro/cancelación, recuperación tras error y métricas.
- No se cambió el módulo de producción. La cola opera dentro de una pestaña/instancia; pruebas locales no demuestran sincronización entre pestañas/dispositivos ni rendimiento real de compresión.
- Siguiente paso: ampliar pruebas sobre deltas y proyecciones del catálogo offline (sin tocar persistencia IndexedDB protegida), y después preparar cobertura de los recorridos WRITE/ADMIN con mocks. T-020 sigue pendiente de medición real.


## T-025.3 — pruebas de deltas offline (2026-12-15)
- Se añadieron seis pruebas de snapshots, IDs, diff de colecciones, upsert/delete, referencias no afectadas, PyS, reset y validación de datos del feed en tests/local-regression.mjs.
- Suite aislada: 22/22 PASS (Node v22.16.0). Los casos nuevos ejecutaron los bloques objetivo extraídos de JS/Frontend/offline.js con stubs de importación; no se invocó persistencia.
- Limitación: no se cargó el archivo completo de 123 KB desde un checkout local en esta sesión. El test loader del repositorio sí apunta al módulo completo y elimina sus dos imports para sustituirlos por stubs; validar ese camino en checkout sigue pendiente.
- No se modificó offline.js ni IndexedDB/CacheStorage. Siguiente paso: validar el loader sobre el archivo completo desde checkout y continuar con pruebas mock de WRITE/ADMIN. Después, pruebas de navegador/almacenamiento y servicios reales requerirán sus entornos respectivos.


## Checkpoint de continuidad — T-025 (2026-12-15)
- Rama verificada: GPSpedia2.6_work.
- HEAD verificado antes de este checkpoint: 2ada78a9fef74c0a99772a69ad7a0aec90bb7a29.
- tests/local-regression.mjs contiene 22 pruebas. Dieciséis se ejecutaron contra módulos fuente cuyo SHA coincide con GitHub; seis pruebas de deltas se ejecutaron en fixture local aislado con bloques objetivo revisados. Resultado de esa ejecución: 22/22 PASS (Node v22.16.0).
- El archivo de prueba del repositorio carga offline.js completo al ejecutarse desde un checkout y sustituye únicamente sus dos imports por stubs inertes; ese camino de carga del módulo completo no se ejecutó desde esta sesión porque no hay checkout completo local.
- No se modificó código productivo. No se ejecutaron navegador real, IndexedDB/CacheStorage nativos, Apps Script, Sheets, Drive, dos pestañas/dispositivos ni medición productiva.
- T-025.1 y T-025.2 completadas en alcance local; T-025.3 con pruebas añadidas y validación parcial. T-025 y T-020 siguen en curso.
- Siguiente paso: ejecutar la suite en un checkout completo de GPSpedia2.6_work para validar la carga real de offline.js; después auditar y preparar pruebas mock de WRITE/ADMIN reutilizando los escenarios de idempotencia/recuperación de A-006. Las pruebas de integración real y la medición de T-020 requieren entorno autorizado. No desplegar.


## T-025.4 — harness de journal/lease WRITE (2026-12-15)
- Nuevo archivo: tests/write-image-journal-regression.mjs (155 líneas). Extrae bloques delimitados del servicio WRITE y ejecuta funciones reales en vm con mocks locales.
- Cinco escenarios: append confirmado en rango nuevo con intercalación concurrente, validación de evento, agrupación de búsquedas contiguas, proyección linked/requires_review y lease exclusiva/liberable solo por propietario.
- Resultado local de fixture: 5/5 PASS. Suite combinada local: 27/27 PASS (Node v22.16.0).
- Límite: no se ejecutó el extractor contra el write.js completo de 248 KB desde un checkout local. La suite comprometida está preparada para extraer los bloques directamente del archivo al ejecutarse desde el repositorio; esa validación queda pendiente. No se modificó write.js ni se usaron servicios Google reales.
- Siguiente paso: ejecutar ambos archivos de prueba desde checkout completo para verificar los extractores contra los módulos reales; después ampliar la matriz ADMIN y validar integración/navegador cuando exista entorno autorizado. T-020 y la medición productiva siguen pendientes.


## T-025.5 — pruebas mock ADMIN post-append (2026-12-15)
- Nuevo archivo: tests/admin-postappend-regression.mjs (130 líneas), extrae bloques auditados del servicio ADMIN y ejecuta las funciones en vm con mocks.
- Seis escenarios: append normal con filas intercaladas, repetición idempotente sin nueva fila, intervalo vacío/evento ausente, resolución con append intercalado, requestId repetido e intervalo vacío de resolución.
- Resultado de fixture local: 6/6 PASS. Suite combinada: 33/33 PASS (Node v22.16.0).
- Límite: la sesión ejecutó fixture local de los bloques auditados; el test comprometido extrae las funciones desde el admin.js completo al correr en checkout, pero esa extracción no se ejecutó aquí. No se modificó producción ni se probaron servicios Google reales.
- Siguiente paso: ejecutar la suite completa en checkout para validar los extractores contra los archivos reales. Después preparar matriz de pruebas de integración para navegador/Apps Script y medición de T-020, sin despliegue no autorizado.


## Validación CI completa — T-025.1 a T-025.5 (2026-12-15)
- Rama: GPSpedia2.6_work.
- Commit de código/pruebas/workflow validado: 1569cd58f4c1076850aa15424330ceb905e9c1d0.
- Workflow .github/workflows/regression-tests.yml; run 49447444570; job 152212164529.
- Resultado: success; 33 tests, 33 pass, 0 fail, 0 skipped; Node.js v22; 90.783 ms.
- Se ejecutaron los loaders contra offline.js completo y se extrajeron los bloques auditados desde los archivos completos write.js y admin.js. Los resultados anteriores basados en fixtures quedan sustituidos por esta validación CI.
- T-025.1 a T-025.5 completadas en alcance de pruebas Node/mock. La suite no ejecuta Apps Script real, servicios Sheets/Drive, navegador/IndexedDB/CacheStorage ni coordinación entre pestañas/dispositivos.
- Siguiente paso: T-025.6, preparar validación de integración en entorno autorizado y medición segmentada T-020. No desplegar sin autorización.


## Última verificación CI y continuidad — 2026-12-15
- HEAD de GPSpedia2.6_work antes de este checkpoint: d9dbc05a439f75b7eaaaf9e7f2d8105edbc7a88c.
- Segunda ejecución CI: run 49447671450, success; 33/33 PASS, 0 FAIL, 0 skipped; Node v22; 87.725 ms.
- Workflow solo ejecuta pruebas Node para la rama de trabajo; no despliega.
- T-025.1–T-025.5 completadas en alcance Node/mock y verificadas contra los módulos completos en GitHub Actions. T-025.6 queda pendiente: integración real en navegador/Apps Script/Sheets/Drive, concurrencia entre ejecuciones, sincronización entre pestañas y medición productiva. T-020 sigue pendiente de línea base segmentada.
- Siguiente paso: preparar matriz de integración y requisitos de entorno seguro; no desplegar ni modificar la rama protegida.


## T-025.6a — protocolo de sincronización entre pestañas (2026-12-15)
- Nuevo archivo: tests/catalog-cross-tab-regression.mjs (126 líneas, seis casos), extrae funciones reales de auth.js.
- CI run 49449046372 / job 152217609326 / commit 01d4e49131b0fa8e6742def045e2622f753cd84e: success, 39/39 PASS, 0 FAIL, 0 skipped; Node v22; 150.887 ms.
- Se validaron delta/cursor, secuencia de revisiones, physicalChanges, aislamiento por usuario/sesión, fallback snapshot, cursor-only/PyS, BroadcastChannel y storage fallback, así como límite de payload.
- El fallo intermedio del run 49448723802 fue causado por transferencia base64 incompleta del test; el archivo se reemplazó y la siguiente ejecución sobre el código completo pasó. El HEAD actual no contiene el archivo defectuoso.
- T-025.1–T-025.6a completadas en alcance Node/mock. Siguiente: T-025.6b, integración de navegador real en dos pestañas/dispositivos con IndexedDB/CacheStorage y eventos reales; después Apps Script/Sheets/Drive concurrentes y medición T-020. No desplegar.


## Matriz de integración T-025.6b/T-025.7 — 2026-12-15
- HEAD previo a esta actualización: 04a71e8e8d4657b6cb8477a33a6f1b5dc44cab39.
- Suite Node/mock CI: run 49449046372, 39/39 PASS. No hay validación de navegador real ni de Apps Script/Sheets/Drive.
- Inspección del árbol: no hay appsscript.json, .clasp.json/clasp.json, package.json, Playwright/Cypress ni configuración de integración. No se identificó un staging configurado.
- Se añadió matriz detallada al plan: entorno requerido, pruebas en dos pestañas, fallback storage, sesión/usuario, IndexedDB, miniaturas, WRITE concurrente/recovery, ADMIN compare-and-set/resolución, permisos/cuotas y medición p50/p95 contra baseline.
- T-025.6b y T-025.7 requieren spreadsheet y carpeta Drive exclusivos, deployment de Apps Script de pruebas y dos contextos de navegador. No desplegar ni modificar datos productivos.
- T-020 sigue pendiente de instrumentación/medición segmentada y línea base real. Siguiente paso al disponer del entorno: ejecutar T-025.6b y T-025.7, luego medir T-020.


## T-029 — corrección del estado del botón al agregar corte (2026-12-16)
- Rama de trabajo: GPSpedia2.6_work.
- Rama protegida GPSpedia2.2.5: no modificada.
- Hallazgo A-054 registrado en Auditoría.txt antes de editar.
- Respaldo: backup/GPSpedia2.6_work-T029-add-cut-button-20261216. Blob original de JS/Frontend/ui.js: aca6a3db877d67a49eed8709fc281f0bb4bd8db8.
- Implementación en JS/Frontend/ui.js: helpers setSubmitLoadingState()/clearSubmitLoadingState(); envío activo con .btn-loading y aria-busy; bloqueo de campos separado del texto de recuperación; recuperación/fallo conserva «Reintentar guardado pendiente».
- Prueba nueva: tests/add-cut-submit-state-regression.mjs.
- CI: run 49963871007 / run 107 / commit 7a0beeae878c6eaee92f384c74d484c640efe892; success, 93/93 PASS, 0 FAIL, 0 skipped, Node v22.23.5.
- Diff revisado contra respaldo: 15 adiciones y 3 eliminaciones en cuatro bloques de JS/Frontend/ui.js; test nuevo separado. Code Review estático PASS.
- Primer intento CI run 106 falló por sintaxis del test (comillas del literal); se corrigió el test antes del run 107. No quedó ese error en HEAD.
- No se ha ejecutado navegador real Android/escritorio ni WRITE/Apps Script/Sheets/Drive reales. No desplegar backend.
- Siguiente paso: validar visualmente el spinner y los estados de reintento en navegador móvil y escritorio. Si no hay observaciones, T-029 queda completada en alcance de código/CI; la validación real permanece pendiente.


## T-030 — compactación del encabezado del modal de detalle de corte (2026-12-16)
- Rama: GPSpedia2.6_work.
- Respaldo: backup/GPSpedia2.6_work-T030-detail-header-spacing-20261216.
- style.css: column-gap 6px→3px; padding superior del toolbar 6px→3px; primera fila 40px→20px. below-logo mantiene 66px; viewport <=340px conserva 72px para el área del encabezado y acciones.
- No se modificaron las reglas de botones/acciones, z-index, posición absoluta, anclaje superior derecho, tamaños, gaps ni padding propio. El bloque final de acciones se comparó exactamente contra el respaldo y permanece idéntico.
- No se modificó JS ni el padding interior de #detalleCompleto.
- Diff: 10 adiciones / 10 eliminaciones en style.css, exclusivamente geometría del encabezado y comentario responsive.
- CI run 49964651692 / run 115 / checkout commit a6ac84071d675aa4450ed03aa8eed4d210be78b6: success, 93/93 PASS, 0 FAIL, 0 skipped.
- Último commit 200a23d1f53e4d5410c0b047a6f6b72d5df1c3a2 solo corrigió un comentario; no cambió reglas.
- Code Review estático PASS. Validación visual real en navegador Android/escritorio pendiente.
- Siguiente paso: revisar el encabezado en móvil y escritorio, especialmente con títulos largos y ancho <=340px. No desplegar backend.


## T-031 — corrección de separación visual logo/modelo (2026-12-16)
- Rama: GPSpedia2.6_work. HEAD de código/pruebas validado por CI: 6163c24f20df590faa3b6687ccb50a284b59b0f1.
- Hallazgo A-056: AUG-146 y GP-UX-CUT-HEADER-ALIGN-04 anulaban los desplazamientos horizontales históricos del nombre del modelo. El column-gap ya estaba en 3px y el padding del contenedor del logo era 0; por eso los cambios anteriores no reducían la separación visual de forma perceptible.
- style.css: desplazamiento horizontal restaurado en -17px escritorio y -13px móvil, solo con logo presente y variante en línea; below-logo excluido. Eje vertical y alineación inferior conservados.
- Respaldo: backup/GPSpedia2.6_work-T031-title-gap-20261216; blob previo de style.css ac797c2a6226b092335829950d89ac426ec8c201.
- Test nuevo: tests/detail-header-title-spacing-regression.mjs. CI run 49965779738 / run 125: 97/97 PASS, 0 FAIL, 0 skipped.
- Bloque de acciones comparado contra respaldo: idéntico. No se modificó JS ni se desplegó backend.
- Code Review estático PASS. Validación visual real Android/escritorio pendiente.
- Siguiente paso: comprobar el encabezado con varios logos, nombres largos y viewport móvil; si la distancia visual aún no es la esperada, ajustar con evidencia de renderizado. No modificar GPSpedia2.2.5.


## T-032 — consolidación de separación logo/modelo (2026-12-16)
- Rama: GPSpedia2.6_work. Auditoría A-057; Code Review estático aprobado.
- style.css: reglas específicas duplicadas/contradictorias del encabezado de corte retiradas y geometría consolidada en un bloque final. Primera columna/logo limitado a 88px escritorio y 72px móvil; gap 3px escritorio y 2px móvil. Se eliminaron offsets translateX(-17px/-13px).
- Se conservan alineación inferior, edición del nombre, below-logo, breakpoints y acciones del encabezado. El bloque de acciones comparado contra el respaldo permanece idéntico (4.781 caracteres). JS/Frontend/ui.js no fue modificado.
- Prueba tests/detail-header-title-spacing-regression.mjs: seis verificaciones. GitHub Actions run 49967786307 / run 138, commit 026d73693e452a083d66cbe70f10a7da9c68ef54: success, 99/99 PASS, 0 FAIL, 0 skipped.
- Respaldo exacto temporal: BACKUP_TEMP/style.css.pre-T032.txt; blob original 0e590d8961be38c094d60337fc5873347041ec3e. Se elimina después de esta revisión.
- Pendiente: confirmar renderizado visual real en Android y escritorio con varios logos, nombres largos y ancho <=340px. No se desplegó backend ni se modificó GPSpedia2.2.5.


ACLARACIÓN Y AJUSTE DE COMPORTAMIENTO — T-032 (2026-12-16)
- Regla confirmada: el nombre del modelo permanece completo en la misma fila que el logo siempre que quepa horizontalmente. Si el ancho natural completo excede el espacio restante, se mueve completo a la fila inferior; no se parte en varias líneas.
- Se corrigió JS/Frontend/ui.js: el umbral ya no supone un espacio fijo de 6px. Ahora obtiene el column-gap y padding-right efectivos con getComputedStyle(), y calcula el espacio restante con las dimensiones reales del encabezado y del contenedor del logo. El criterio sigue comparando el ancho natural completo del nombre contra el espacio disponible (+0.5px de tolerancia).
- Se amplió tests/detail-header-title-spacing-regression.mjs para comprobar que el cálculo use el gap/padding reales y que no permanezca el +6px fijo.
- La geometría CSS T-032 permanece: fit-content(88px) escritorio / fit-content(72px) móvil; gap 3px / 2px. No se cambian botones ni acciones.
- Pendiente ejecutar CI del HEAD final y comprobar renderizado real Android/escritorio; no declarar validación visual hasta hacerla.

Siguiente paso: revisar CI del HEAD que contiene ui.js + test y después validar el renderizado en navegador Android/escritorio. No repetir ni revertir el CSS T-032 sin evidencia visual.


## T-033 — altura real y ancho automático del logo (2026-12-17)
- Rama de trabajo: `GPSpedia2.6_work`; rama protegida `GPSpedia2.2.5` sin modificar. Respaldo previo: `backup/GPSpedia2.6_work-T033-logo-height-20261217`.
- Aclaración del usuario: la altura debe corresponder a la imagen real, no solo al contenedor; reducir el espacio interno del contenedor sin reducir el logo. Todos los logos deben compartir altura, manteniendo su ancho proporcional automático.
- `style.css`: imagen `.brand-logo-modal` con `height:80px` escritorio / `66px` móvil, `width:auto`, `max-width:none`, sin márgenes ni padding. Contenedor sin límites laterales ni espacio interno. Grid usa `max-content`; filas ajustadas a 20+60px escritorio y 20+46px móvil. Gaps 3px/2px preservados.
- `tests/detail-header-title-spacing-regression.mjs`: actualizado para verificar alturas reales, ancho automático, ausencia de topes laterales, salto completo del nombre y balance CSS.
- No se modificaron `JS/Frontend/ui.js`, DOM, botones/acciones, backend ni `GPSpedia2.2.5`.
- Commits de implementación: `ff8d8551b6127976f24bf7e6f566c09796f77ca6` (CSS), `ac20727bb8acee1aaf1a4a5d4346d710bfc3a4b1` (test).
- Pendiente: ejecutar test/CI en el HEAD final, Code Review del diff completo y validación visual real Android/escritorio. No afirmar resultado visual hasta comprobarlo.



## T-034 — alineación derecha del logo y separación logo/modelo (2026-12-17)
- Rama de trabajo: GPSpedia2.6_work. Rama protegida GPSpedia2.2.5 sin modificar.
- Auditoría A-059 registrada antes de la implementación.
- Archivos funcionales: style.css y tests/detail-header-title-spacing-regression.mjs.
- CSS: .detail-modal-title usa justify-content:flex-end; .brand-logo-modal usa object-position:right bottom. Gap del Grid: 6px escritorio y 5px móvil. Se mantienen 80px/66px de altura, width:auto, max-content y modo below-logo.
- El cálculo de salto del nombre y JS/Frontend/ui.js permanecen sin cambios. No se modificaron botones/acciones, su anclaje, posición, z-index, dimensiones ni estilos.
- Respaldos exactos creados para style.css, test y documentación; comparación estática confirmó que el bloque GP-UX-DETAIL-HEADER-ACTIONS-OVERLAY permanece idéntico.
- CI: run 49970988121 / run 169 / job 154028912936; success, 100/100 PASS, 0 FAIL, 0 skipped, Node.js 22.
- Code Review estático PASS. Validación visual real en Android/escritorio pendiente; no declarar resultado visual hasta comprobarlo.
- Commits: CSS 3101657cf641fff5f870bb678e66f101e6325fe6; test/HEAD 55484098cd9583ef69192d6694c3bdb27bb84a86.


## T-035 — altura del logo móvil a 60px (2026-12-17)
- Rama: GPSpedia2.6_work; rama protegida GPSpedia2.2.5 no modificada.
- `style.css`: imagen `.brand-logo-modal` en móvil pasa de 66px a 60px en height/min-height/max-height. Solo se reduce la imagen; contenedor y fila Grid siguen en 66px.
- Se conservan escritorio 80px, width:auto, alineación derecha, object-position:right bottom y gap móvil 5px.
- Prueba `tests/detail-header-title-spacing-regression.mjs` actualizada para 60px.
- No se modificaron JS, DOM, botones, acciones ni z-index.
- Auditoría A-060 y ChangeLog entrada 019 registradas. Respaldos temporales creados para cada archivo editado; eliminar tras comparación limpia.
- Commits funcionales: CSS `3c794c326d4feca237872a07848cd497a0553f6f`; test final `871ec8a8c4a59bde47550afaf2de8f1c7ffc771d`.
- CI del HEAD funcional 6c7cb335: GitHub Actions run 49971346110 SUCCESS, 100/100 PASS, 0 FAIL.


## 2026-12-30 — Logo del encabezado del modal de detalle (frontend)
- Rama de trabajo: `GPSpedia2.6_work`.
- Se consolidó el tamaño y alineación del logo en el bloque T-033 de `style.css`; se retiraron las reglas globales y compartidas duplicadas que redefinían sus dimensiones.
- Única definición de geometría del logo de corte: 80 px escritorio y 60 px móvil, ancho automático, sin max-width restrictivo y alineación derecha.
- Se mantiene el DOM y la lógica JS existentes, incluido `below-logo`; botones y acciones quedan fuera del alcance.
- Prueba ampliada: `tests/detail-header-title-spacing-regression.mjs`. Estado CI pendiente.


## 2026-12-30 — Ajuste móvil del logo del encabezado
- Rama: `GPSpedia2.6_work`.
- En el media query móvil del bloque T-033: logo alineado a la izquierda, margen 8 px, altura máxima 60 px y ancho máximo del 60% del encabezado.
- Nombre del modelo a la derecha con separación de 5 px; ambos alineados por la parte inferior. Se conserva la detección JS de falta de espacio para ubicar el nombre en la fila siguiente.
- Sin cambios en escritorio ni JavaScript. Prueba de regresión ampliada; CI pendiente.



# Checkpoint — T-038 lectura de papelera de Biblioteca de imágenes (2027-01-01)

## Estado de rama y continuidad
- Repositorio: infogpstech/GPSpedia.
- Rama de trabajo: GPSpedia2.6_work.
- HEAD de código/pruebas: cfa698b8c14b9bf0209a28981abd2a5e4349451b. Último HEAD de documentación: 65d1fade42f2e0c8dc0bf3f36083da87b060f885.
- Rama protegida indicada: GPSpedia2.2.5; no modificar. La búsqueda de ramas devolvió GPSpedia2.2.5_work, no el nombre exacto indicado. No se modificó ninguna de esas ramas.
- Punto de control anterior documentado: 2026-12-30, ajustes del encabezado móvil del modal de detalle.
- Tarea nueva prioritaria: T-038, corrección de errores/timeout al consultar la papelera de la Biblioteca de imágenes desde el panel de desarrollador.

## Diagnóstico
- imageLibrary.js podía iniciar loadTrash() mientras loadAll()/loadData() seguía ejecutando getReplacedImages(); las acciones no compartían una promesa global.
- handleGetCortesImageTrash_() usaba getOrCreateReplacedImagesSheet() y ensureReplacedImagesInventoryColumns(), helpers que requieren LockService.getScriptLock().tryLock(0). La lectura competía por el bloqueo de esquema con la inicialización/sincronización del inventario y podía devolver ADMIN_BUSY.
- La compatibilidad heredada ejecutaba una búsqueda global DriveApp.searchFiles("trashed = true and mimeType contains 'image/'") y filtraba después por pertenencia al árbol Cortes.

## Cambios implementados en código
- JS/Services/admin.js: la lectura de papelera utiliza getReplacedImagesReadSchema_() y no crea/migra esquema ni adquiere el bloqueo de esquema. Si la hoja o encabezados requeridos no existen, falla explícitamente sin escribir.
- JS/Services/admin.js: el hallazgo de imágenes heredadas consulta Drive Trash por carpeta padre dentro del árbol Cortes y conserva la validación getSingleParentFolderInsideCortes().
- JS/Frontend/imageLibrary.js: loadAll() y loadTrash() comparten promesas para evitar ejecuciones simultáneas duplicadas; el cambio a Papelera espera una carga general activa.
- Prueba añadida: tests/image-library-trash-regression.mjs.
- Commits de código: 874681cfc14d27193cb954e6d0ebc799b43c2c30, 4d288d404adeb6908c914a226d1f1989aad4ea90 y 2ae8e6693f6ad6d5994255c3b303f08dea29c779. Pruebas: 5ea767ec22e57e174b25ce5d13aefe2f4f196e90, a086b8fa9432b6ef32720138902fa4371652f383, e8de0208683b64db4a7ac456aca0b3fd9fe9bcec y cfa698b8c14b9bf0209a28981abd2a5e4349451b.

## Validación y límites
- Comprobaciones estáticas directas del alcance: 12/12 PASS. Los runs CI 298 y 309 asociados a commits de esta tarea terminaron cancelados por pushes posteriores. No hay ejecución completada registrada para el HEAD de código/pruebas cfa698b8c14b9bf0209a28981abd2a5e4349451b. El intento de reejecutar el run 309 fue rechazado por GitHub (403). No declarar CI PASS.
- No se ejecutaron Apps Script, Google Sheets ni Google Drive reales. No se ha desplegado ADMIN; la corrección del backend requiere publicación autorizada para llegar al servicio desplegado.
- No se modificó la rama protegida GPSpedia2.2.5.

## Siguiente paso
1. Ejecutar la suite Node en el HEAD de código/pruebas cfa698b8c14b9bf0209a28981abd2a5e4349451b mediante un run nuevo de GitHub Actions; los runs 298 y 309 fueron cancelados.
2. Ejecutar la suite Node y revisar el diff de los dos archivos funcionales y la prueba; las 12 comprobaciones estáticas directas ya pasan.
3. Corregir cualquier fallo de CI/Code Review siguiendo el procedimiento completo.
4. Validar en un entorno ADMIN de prueba con operaciones concurrentes de inventario y papelera; después solicitar despliegue autorizado. No desplegar producción.



# Checkpoint — T-039 auditoría e inventario de imágenes Drive (2027-01-02)

## Estado de rama
- Repositorio: infogpstech/GPSpedia.
- Rama de trabajo: GPSpedia2.6_work.
- Rama protegida GPSpedia2.2.5: no modificada.
- HEAD de código/pruebas al crear este checkpoint: f9b2fa88d0106c926cc61fe011266b5b339189d0.
- Alcance funcional: JS/Services/admin.js, JS/Frontend/imageLibrary.js, tests/image-library-trash-regression.mjs. Se corrigieron además dos pruebas preexistentes con marcadores/escape inválidos que impedían ejecutar la suite: tests/admin-logo-id-regression.mjs y tests/detail-header-title-spacing-regression.mjs.

## Implementación
- Auditoría por carpeta: solo Drive files image/* con trashed=false; cursor versionado drive-audit-images-only-v4.
- Snapshot de referencias activas con allowlist positiva de cinco hojas: Cortes, LogosMarca, Tutoriales, Relay y PyS. Cada hoja es obligatoria. Una hoja ausente o cualquier enlace Drive no interpretable impide clasificar archivos como sin uso.
- Imagenes_Reemplazadas solo mantiene historial/estado y no forma parte del conjunto de referencias activas.
- Delete omite el escaneo de referencias únicamente si la fila está confirmada como sin_uso_detectado y conserva los metadatos de procedencia/auditoría/inventario. Registros de otro tipo o no confirmados conservan la comprobación activa.
- Move, restore, delete y permanent delete leen esquema existente con getReplacedImagesReadSchema_() y no inicializan/migran encabezados por operación.
- Enviar a papelera agrupa escrituras del estado y resultado con un flush; mantiene validación Drive y actualización del registro.
- Lotes ADMIN reservan la guarda compartida una sola vez; cada elemento conserva resultado individual. Frontend procesa selecciones/movimientos en chunks de hasta 100.
- Papelera oficial: filas del inventario se muestran solo cuando Drive confirma isTrashed=true; los archivos heredados se buscan por carpetas dentro de Cortes. Permanent delete conserva Drive Advanced Service y verificación de ausencia.
- Vistas cuadrícula/lista, selección individual/total/limpiar, filtros y restauración siguen conservados.

## Pruebas y límites
- tests/image-library-trash-regression.mjs incluye pruebas para referencias obligatorias, fail-closed, eliminación sin relectura solo para filas confirmadas, esquema de mutaciones de solo lectura, guarda única por lote, flush único y chunks frontend de 100.
- GitHub Actions run 337 (commit fd67954...) falló por dos pruebas preexistentes con marcador de comentario/escape inválido y por aserciones de límites de funciones en la nueva prueba. Se corrigieron los dos archivos de pruebas y los marcadores de la prueba T-039 en commits posteriores.
- Run 342 para commit f9b2fa88... estaba queued al iniciar la revisión final; debe comprobarse su conclusión en el siguiente checkpoint. No declarar CI PASS hasta obtener éxito.
- No se ha ejecutado Apps Script/Sheets/Drive reales ni pruebas integradas de concurrencia. No se desplegó ADMIN ni se modificaron datos productivos.

## Siguiente paso
1. Verificar el resultado CI del HEAD actual y corregir cualquier fallo.
2. Revisar diff completo de código/pruebas y actualizar este checkpoint con HEAD final.
3. Ejecutar prueba integrada en entorno ADMIN/Spreadsheet/Drive de prueba autorizado, con casos: referencia activa en cada una de las cinco hojas, hoja ausente, enlace no interpretable, imagen sin uso confirmada, lote parcial, papelera real y eliminación permanente.
4. Solicitar autorización antes de desplegar ADMIN; no desplegar producción desde esta tarea.



## Adenda de validación T-039 — HEAD 2027-01-02
- HEAD funcional de código/pruebas T-039: 0eb3bf502dd2a1fd9a92380219af1f49c602cd44. HEAD actual de rama (incluye documentación): 812ad7d95a488b3cad917e84f0824b4d292c5030.
- GitHub Actions run 353, commit 0eb3bf5: 126 PASS y 2 FAIL. Las dos fallas corresponden exclusivamente a tests/detail-header-title-spacing-regression.mjs (reglas de tamaño/espaciado del encabezado de corte). No pertenecen a T-039; el CSS actual mantiene 65px y 12px mientras el test espera otras medidas. No se modificó style.css porque está fuera del alcance de esta tarea.
- La prueba tests/image-library-trash-regression.mjs no registra fallos en run 353; los contratos de T-039 pasan. tests/admin-logo-id-regression.mjs también pasa tras corregir sus expresiones de extracción/regex.
- CI global no puede declararse PASS debido a las dos fallas de encabezado. Se conserva el diagnóstico, sin ocultar ni desactivar esas pruebas.
- Validación real de Apps Script/Sheets/Drive sigue pendiente; no se desplegó ADMIN.
