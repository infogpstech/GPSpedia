# Plan de auditoría — Flujo de aportes, imágenes y sincronización del catálogo

- Proyecto: GPSpedia 2.2.5
- Repositorio: `infogpstech/GPSpedia`
- Rama de trabajo: `GPSpedia2.2.5_work`
- Rama protegida: `main` (no modificar)
- Estado: auditoría de solo lectura en curso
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
| 2026-12-14 | A | Inspección inicial de formulario y operaciones | En curso |
| 2026-12-14 | B–E | Inspección de servicios, feed y cachés | En curso |
| Pendiente | F | Consolidación de informe y propuesta | Pendiente |

## 8. Criterio de cierre

La auditoría solo se considerará terminada cuando cada conclusión importante tenga referencia al archivo/función y evidencia suficiente; se identifiquen explícitamente las partes no verificables sin acceso a producción; y el informe distinga claramente hechos, inferencias, riesgos y pruebas pendientes.
