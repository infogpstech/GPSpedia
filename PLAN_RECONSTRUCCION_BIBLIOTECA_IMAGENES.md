# GP-IMAGE-LIBRARY-REBUILD-01 — reconstrucción integral de la Biblioteca de imágenes

Fecha: 2026-11-29  
Repositorio: infogpstech/GPSpedia  
Rama de trabajo: GPSpedia2.2.5_work  
Rama base: GPSpedia2.2.5 (no modificar)  
HEAD auditado: 9fd98ef29c4c699500011fe8dc706bc9d3168619

## Objetivo
Reconstruir la Biblioteca como un inventario unificado con tres orígenes: imágenes sin uso detectadas por el escáner Drive, imágenes reemplazadas al editar vehículos y candidatas aportadas en respuesta a reportes de cortes no funcionales. La hoja Imagenes_Reemplazadas será la fuente persistente común. La interfaz nueva conservará las funciones solicitadas de visualización, organización, papelera y diagnóstico.

No cambiar el Spreadsheet ID, el ID de la carpeta raíz Cortes, el nombre de la hoja ni el orden/estructura de columnas existentes. Aplicar FindOrCreate: crear la hoja solo si no existe y agregar columnas ausentes al final; nunca borrar, renombrar, desplazar ni sobrescribir datos existentes.

## 1. Auditoría e inventario actual

### Archivos relacionados
| Archivo | Responsabilidad auditada | Acción prevista |
|---|---|---|
| JS/Frontend/ui.js | Modal, carga, grid/list, miniaturas, Lightbox, filtros, selección, operaciones y diagnóstico | Reemplazar el bloque de Biblioteca conservando el export y sus integraciones |
| index.html | Markup del modal, filtros, barra de acciones, lista y Lightbox | Reconstruir el markup de Biblioteca |
| style.css | Estilos de tarjetas, filas, filtros, toolbar y Lightbox | Rehacer solo estilos de Biblioteca |
| JS/Services/admin.js | Esquema, historial, escáner, inventario incremental, asociación, Drive Trash, restauración, movimiento y borrado definitivo | Mantener escáner/contratos válidos y unificar operaciones del inventario |
| JS/Services/feedback.js | Sugerencias de corte con imagen y datos de Inbox | Registrar candidatas en la hoja compartida y sincronizar aprobación/rechazo desde Inbox |
| JS/Services/write.js | Escritura de cortes e información suplementaria | Auditar todos los puntos que sustituyen imágenes; en el HEAD auditado no se encontraron llamadas a recordReplacedImage |
| JS/Services/catalog.js | Proyección de contribuciones de AportesVehiculo | Separar esos aportes de las candidatas de Feedback definidas por este requerimiento |
| JS/Frontend/api-config.js | Enrutamiento de acciones a servicios | Añadir mapeos solo si hacen falta acciones nuevas |
| JS/Frontend/offline.js | IndexedDB y snapshot de Biblioteca | Invalidar caché al borrar, restaurar o cambiar ubicación |
| JS/Frontend/imageObjectUrlCache.js | Caché de object URLs | Reutilizar y liberar URLs al invalidar imágenes |

### Funciones identificadas

**ADMIN**
- getOrCreateReplacedImagesSheet()
- ensureReplacedImagesInventoryColumns(sheet)
- getReplacedImagesReadSchema_()
- recordReplacedImage(data)
- handleGetReplacedImages(payload)
- syncContributionCandidateImageInventory_(currentCandidates)
- handleSaveUnusedImagesInventory(payload)
- handleAuditDriveImagesInCortesCore_(payload)
- handleGetCortesImageTrash_(payload)
- handleDeleteReplacedImage(payload)
- handleRestoreReplacedImageFromTrash_(payload)
- handlePermanentlyDeleteReplacedImageFromTrash_(payload)
- handleRecoverReplacedImage(payload)
- handleMoveReplacedImage(payload)
- handleGetCortesImageFolders(payload)
- handleGetReplacedImageDownloadUrl(payload)

**FEEDBACK / Inbox**
- handleSuggestCutChange(payload) guarda una sugerencia en Feedbacks y una imagen opcional en SugerenciasCortes.
- La sugerencia incluye suggestionOperationId, reportId, vehicleId, corteIndex, imageFileId, imageUrl, MIME, tamaño, hash, valores propuestos y estado pendiente_revision.
- Inbox presenta suggestionData y la acción de crear un corte con la sugerencia. El flujo auditado no registra directamente esa imagen en Imagenes_Reemplazadas.

**Frontend**
- openReplacedImagesModal(options) es el punto de entrada actual.
- Ya existen grid/list, Lightbox, filtros, búsqueda, carpetas, selección múltiple, papelera, mover, recuperar, borrar y caché.
- getReplacedImageCapabilities_ condiciona acciones por tipo/estado.
- loadLibraryThumbnail, getLibraryImageReference e imageObjectUrlCache.js gestionan miniaturas.
- La Biblioteca actual requiere contexto Desarrollador para abrirse. Se revisará el handler de borrar para eliminar confirmaciones y validaciones redundantes solicitadas, conservando integridad del recurso.

### Hallazgos confirmados
1. La hoja conserva 11 columnas base y 24 columnas de inventario.
2. El escáner ya recorre la raíz Cortes, calcula referencias/asociaciones y persiste lotes incrementalmente; debe conservarse.
3. recordReplacedImage() reside en ADMIN y tiene cuatro puntos de llamada en ADMIN. No se encontraron llamadas equivalentes en WRITE en el HEAD auditado.
4. handleSuggestCutChange() guarda sugerencias e imágenes en Feedbacks/Drive, pero no las registra directamente en la hoja de Biblioteca.
5. syncContributionCandidateImageInventory_() importa candidatos desde AportesVehiculo. El nuevo flujo debe identificar como candidatas las imágenes de Feedback ligadas a reportes no funcionales y limitarse a corte, apertura y alimentación.
6. handleDeleteReplacedImage() mueve el archivo a Drive Trash y después elimina su fila de Imagenes_Reemplazadas. El nuevo requisito exige conservarla y marcar estado en_papelera.
7. La papelera actual consulta archivos Drive en papelera; debe reconciliarse con el inventario persistente para evitar registros huérfanos.
8. IndexedDB conserva snapshots; al borrar/restaurar se deben invalidar snapshot, registro individual y object URLs.
9. contexto_personal.md no existe en la rama auditada.
10. Tareas_Activas.md declara Beta cerrada y prohíbe nuevas suites/archivos de prueba.

## 2. Contrato de almacenamiento a preservar

- Spreadsheet ID: 1_BDp256L6fxmZdyCek9m4A-a_-TjeKJOt3fteXYt3Os
- Carpeta raíz Cortes: 1-8QqhS-wtEFFwyBG8CmnEOp5i8rxSM-2
- Hoja: Imagenes_Reemplazadas

**11 columnas base, mismo orden:**  
id_reemplazo, fecha_reemplazo, tipo_contenido, registro_id, campo, archivo_drive_id, nombre_archivo, url_anterior, sustituida_por_url, referencia_texto, estado.

**24 columnas de inventario, mismo orden relativo:**  
origen_registro, tipo_mime, ubicacion_original, fecha_creacion_drive, fecha_deteccion, url_visualizacion, ubicacion_actual, ultima_auditoria_id, tipo_registro, estado_organizacion, error_organizacion, fecha_organizacion, estado_previo_papelera, ultima_operacion_inventario_id, resultado_inventario, detalle_resultado_inventario, drive_folder_id, formato_archivo, tamano_bytes, fecha_modificacion_drive, referencias_catalogo_json, asociacion_estado, asociacion_confianza, asociacion_candidatos_json.

FindOrCreate validará encabezados base, duplicados y columnas faltantes. Las nuevas columnas se agregan al final. Un encabezado base incompatible o duplicado detiene la operación con diagnóstico; no se desplazan datos.

## 3. Modelo funcional nuevo

### Orígenes
1. **Sin uso:** cada imagen que el escáner confirme sin referencias activas se registra individualmente durante el recorrido. Se conserva ID Drive, nombre, MIME/formato, tamaño, fechas, carpeta, URL, auditoría y vehículo/modelo asociado con evidencia y confianza.
2. **Reemplazada:** al sustituir una imagen desde el editor del panel, se registra la imagen anterior en la misma hoja con vehículo, modelo, campo, URL anterior, nueva referencia y metadatos Drive. Se auditará el punto real de escritura; no se supondrá que WRITE ya llama al historial.
3. **Candidata de Feedback:** cuando un usuario responde a un reporte de corte no funcional y aporta una imagen válida, FEEDBACK registra la imagen como candidata. Solo corte, apertura o alimentación. Se conserva reporte, vehículo, corte/campo, usuario, fecha y clave idempotente. La candidata requiere aprobación/rechazo desde Inbox por Desarrollador, Jefe o Supervisor. No incluir fotos de perfil, logos, imágenes de vehículo ni archivos fuera de ese flujo.

### Estados y papelera
- Biblioteca normal: sin uso, reemplazadas y candidatas no enviadas a papelera.
- Papelera: registros con estado en_papelera y archivo Drive confirmado como trashed.
- Enviar a papelera: Drive setTrashed(true), conservar fila, guardar estado previo y marcar en_papelera.
- Recuperar: Drive setTrashed(false), restaurar ubicación original y estado previo.
- Eliminar definitivamente: solo desde papelera; eliminar el archivo Drive, verificar su ausencia, retirar fila y purgar cachés.
- Si Drive y Sheets discrepan, mostrar estado de reconciliación y diagnóstico; no ocultar el fallo ni eliminar datos por suposición.

Estados existentes a preservar: sin_uso_detectado, historica, restablecida, requiere_revision, en_papelera, eliminacion_pendiente, cancelada, en_uso y eliminada. Todo nuevo estado debe ser compatible con consumidores existentes.

## 4. Interfaz nueva
- Cuadrícula y filas con filtros/selección conservados al cambiar de vista.
- Miniaturas mediante el mismo conversor/ruta del catálogo.
- Lightbox con imagen ampliada y zoom.
- Filtros por origen, estado, categoría/sección y carpeta; búsqueda por nombre, vehículo, modelo, campo y metadatos.
- Detalle completo: ID, nombre, MIME, formato, tamaño, fechas, URL, ubicación, origen, estado, vehículo/modelo, campo y evidencia/confianza.
- Navegación de carpetas, mover a carpeta existente o nueva.
- Acciones individuales y múltiples con estado por operación.
- Borrar no debe pedir confirmación adicional ni repetir validación de sesión/usuario dentro del handler de Biblioteca. Se revisará el límite del dispatcher; se conservará la integridad del recurso mediante ID, MIME y pertenencia a Cortes.
- IndexedDB y caché de memoria nunca serán fuente de verdad. Borrar invalida snapshot, registro, miniatura y object URLs. Recuperar invalida papelera y refresca el inventario activo.

## 5. Diagnóstico por etapas
Registrar etapa, duración, resultado, código y contexto no sensible. No registrar tokens, URLs privadas completas ni identificadores de sesión.

Etapas mínimas:
- library.open / cache.read / schema.resolve / inventory.read
- scanner.start / folder.read / references / association / persist.item / complete
- feedback.candidate.persist / approve / reject
- replacement.persist
- thumbnail.convert / thumbnail.load / lightbox.open
- trash.drive / trash.sheet.update / trash.read
- restore.drive / restore.sheet.update
- move.drive / delete.permanent.drive / cache.invalidate / render

Los fallos por elemento no deben convertir elementos confirmados en fallidos.

## 6. Etapas y checkpoints
| Etapa | Alcance | Entregable |
|---|---|---|
| 0 | Auditoría, plan y respaldos exactos | Commit de planificación/backup |
| 1 | Contrato FindOrCreate y modelo de registros | Contrato y pruebas efímeras |
| 2 | Persistencia de escáner, reemplazos y candidatas FEEDBACK | ADMIN/FEEDBACK/WRITE según rutas reales |
| 3 | Papelera, restauración, movimiento, eliminación definitiva y caché | Operaciones Drive + Sheet + cache |
| 4 | UI, markup y estilos nuevos | Grid/list, filtros, detalle y Lightbox |
| 5 | Aprobación/rechazo desde Inbox | FEEDBACK/Inbox integrado |
| 6 | Diagnóstico y pruebas locales | Matriz de resultados y trazas |
| 7 | Code Review, diff contra backups y documentación | Commit por etapa y checkpoint |

Cada etapa funcional requiere auditoría focal, comparación contra backup, validación local efímera y commit/checkpoint. Los respaldos de esta tarea se conservarán permanentemente.

## 7. Criterios de aceptación
- [ ] IDs, nombre de hoja y columnas preservados.
- [ ] FindOrCreate no destructivo para hoja/columnas.
- [ ] Escáner registra cada imagen sin uso en la hoja.
- [ ] Reemplazos registran la imagen anterior.
- [ ] Feedback registra candidatas idempotentes y vinculadas a reporte.
- [ ] Solo corte, apertura y alimentación aparecen como candidatas.
- [ ] Inbox aprueba/rechaza para Desarrollador, Jefe y Supervisor.
- [ ] Biblioteca muestra las tres fuentes y asociación vehículo/modelo.
- [ ] Grid/list, miniaturas, Lightbox, filtros, búsqueda y detalles funcionan.
- [ ] Movimiento conserva ubicación.
- [ ] Borrar envía a Drive Trash y conserva fila con estado en_papelera.
- [ ] Papelera permite recuperar.
- [ ] Eliminación definitiva retira archivo, fila y caché.
- [ ] Caché no resucita imágenes eliminadas.
- [ ] Diagnóstico identifica etapa de fallo.
- [ ] La rama base permanece intacta y no se ejecutan operaciones remotas/deployments sin entorno autorizado.

## 8. Límites
Beta está cerrada. Se permiten auditoría y pruebas locales no mutables; no se harán escrituras reales Drive/Sheets, despliegues Apps Script ni pruebas remotas mutables sin entorno aislado, cleanup y autorización. No crear suites/archivos de prueba; usar harnesses efímeros en memoria. No existe contexto_personal.md en la rama. No modificar GPSpedia2.2.5.


## 9. Ampliación de auditoría comparativa y salvaguarda
La revisión final deberá comparar el snapshot pre-edición de cada archivo contra la versión final. Registrar todos los diffs, identificar funciones ajenas a biblioteca, verificar estructura y comportamiento, revisar efectos de cambios en dependencias compartidas y revertir cambios incidentales. Los SHA de blobs de GitHub antes de cada edición servirán como respaldos exactos inmutables. Si la transferencia de fuentes al entorno local no resulta viable, explorar API de blobs, harnesses efímeros y validación estática por fragmentos, documentando límites y no afirmando pruebas no ejecutadas.

### Hallazgos adicionales en continuidad
- Confirmar que la consola central reciba diagnóstico de cada etapa y no genere modal adicional.
- Comprobar invalidación de caché/object URL en operaciones individuales y por lote, además de restauración/movimiento.
- Validar la consistencia transaccional parcial entre Drive y Sheet, errores/reintentos y reconciliación.
- Comparar contra snapshot funciones ajenas, incluidos los consumidores de datos y la integración con el editor.


## 10. Corrección aplicada: centralización de diagnóstico
Se añadió callback onDiagnostic opcional a openImageLibraryModal() y logStage_() reenvía mensaje/nivel al callback sin perder console ni estado local. La UI enlaza el callback a logDeveloperOperation_(). Diff estático API confirma cambios acotados en estos dos archivos. Parseo local, ejecución browser y test de consola real pendientes.


## 11. Ampliación: consola central de autodiagnóstico para servicios
### Objetivo
Añadir a la consola de desarrollador un catálogo de comandos de diagnóstico reproducibles para FEEDBACK/Inbox y servicios relacionados (WRITE, CATALOG, ADMIN y frontend/API). Cada comando reporta resultado, etapa, duración, traza y mensaje sanitizado al panel central.

### Contrato de diagnóstico
- Resultados: PASS, WARN, FAIL o SKIPPED; incluir servicio, comando, etapa, timestamp/duración, traceId y mensaje útil, sin tokens, secretos, payloads completos, URL de endpoint ni datos personales.
- Comandos read-only o simulados: ping/health; transporte/ruteo; dispatcher/contrato de acciones; permisos/validación de actor sin mutaciones; contratos Inbox y candidatas; reconciliación y persistencia mediante mock; esquema/lectura de inventario mediante mock o local fixture; cache invalidation y render contract.
- La respuesta GET `debug=true` actual se clasifica como comprobación nominal únicamente, no como verificación de dependencias.
- Los comandos reales que requieran acceso a Sheets/Drive se diferencian explícitamente y quedan SKIPPED en Beta cerrada, salvo un entorno aislado autorizado.
- Centralizar los eventos de diagnóstico desde api-config y servicios; errores inesperados y respuestas inválidas deben generar evento sanitizado y conservar error original para debugging local.
- No crear modal nuevo; usar el panel existente. Mantener comandos ejecutables, filtros por servicio/resultado, resumen y ejecución individual o por lote si el panel ya soporta esa estructura.
- Seguridad: no incorporar comandos de mutación al catálogo; validar sesión de desarrollador; límites y timeout; nunca diagnosticar datos sensibles ni ejecutar borrado/restauración/aprobación.

### Auditoría y validación
Auditar dispatcher ADMIN existente, mapeo de acciones/ruteo api-config, respuestas debug nominales WRITE/FEEDBACK/CATALOG, capturas de errores en Inbox y sincronizadores. Antes de editar generar snapshots de blobs. Harness efímero debe probar resultados mixtos, timeout/errores, sanitización, catalogado de comandos y no-mutatibilidad. Comparar todos los diffs y validar no regresión de funciones ajenas.
