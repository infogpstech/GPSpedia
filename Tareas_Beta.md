# GPSpedia — Cierre de validación Beta y backlog residual
**Fecha de cierre:** 2026-11-26  
**Decisión:** fase de pruebas Beta cerrada por instrucción del propietario. No se realizarán nuevas rondas ni se conservarán archivos de pruebas automatizadas.

## Resultado consolidado

- **CI histórica más reciente:** run `45821888314`, 546 suites y 6,485 pruebas aprobadas, 0 fallos. Resultado histórico; las suites se eliminan por decisión expresa y no se mantendrán para futuras ejecuciones.
- **Navegador / Pages:** AUG-146 264/264 en cuatro viewports; login y recuperación de interfaz visibles; 0 errores de página, 0 solicitudes no-GET y 0 llamadas Apps Script en los smoke tests.
- **PWA:** 49/49 recursos core y 4/4 opcionales; login visible en offline frío y caliente. BETA-F020 cerrado.
- **Servicios:** último health GET-only registrado, run `45819572315`, 6/6 servicios disponibles y versiones esperadas. No implica que se hayan validado escrituras.
- **CATALOG:** feed read-only con 5 páginas/5 eventos/3 reset, cursor 0→5, revisión 5; límites y cursores inválidos rechazados; cursor futuro solicita reset.
- **Autorización local:** FEEDBACK trusted actor 7/7, Inbox trusted actor 7/7, WRITE/ADMIN trusted actor 10/10. Estas cifras describen CI histórica y no ejecución remota mutante.
- **ADMIN:** latencia variable; última referencia resumida: mediana de cinco muestras 1,887 ms, una muestra lenta y cero fallidas. No se atribuye causa.
- **YouTube:** el parser y el layout pasaron validaciones locales, pero la reproducción real no se pudo acreditar desde Actions por el challenge `Sign in to confirm`.
- **Mutaciones remotas:** no se ejecutaron operaciones de alta/retirada de útiles, Inbox, WRITE, Drive/Spreadsheet, OAuth ni YouTube API. No hubo escrituras ni cambios remotos durante la fase final registrada.

## Hallazgos y tareas que permanecen

1. **P0 — GP-UTIL-BUTTON-NO-REACTION-01:** el propietario reporta que el botón de útil no reacciona visualmente, no registra el evento y no actualiza el contador del modal. Investigar el flujo completo DOM → frontend/cola → FEEDBACK → respuesta → CATALOG/contador. Es la primera tarea de implementación.
2. **P1 — GP-YOUTUBE-PLAYBACK-01:** confirmar reproducción desde sesión normal autorizada o dispositivo habitual; no usar credenciales automatizadas ni eludir el challenge.
3. **P2 — GP-PWA-OFFLINE-ICONS-01:** sustituir/evaluar fallback local para Font Awesome, que no carga en cold offline y puede dejar iconos sin estilo. No bloquea el login.
4. **P2 — GP-REPO-BRANCH-PROTECTION-01:** la API reportó `protected=false` y no mostró rulesets en `GPSpedia2.2.5`; requiere configuración administrativa. No se modificó la rama base.

## Incidencias cerradas según evidencia registrada

- **BETA-F020:** precache esencial y arranque offline frío/caliente confirmados.
- **BETA-F023:** resumen shell del workflow corregido.
- **BETA-F024:** anomalía de latencia UTILITIES no reproducida; cerrada como transitoria.
- **BETA-F019:** corrección de fuente AUTH y posterior health GET-only 6/6 con versiones esperadas.
- **CATALOG feed:** paginación, límites, cursores y reset read-only aprobados.

Los reportes históricos que ya tienen corrección registrada no se reabren sin evidencia nueva. La nueva incidencia del botón de útil sí es posterior y prevalece sobre las validaciones locales históricas.

## Límites de la evidencia

Las pruebas locales/CI no equivalen a pruebas de escritura real. Los flujos mutables que no se ejecutaron quedan **NO VERIFICADOS**, no aprobados ni declarados defectuosos. La fase Beta se considera cerrada por decisión del propietario y no se reabre automáticamente.

El detalle técnico y el orden de implementación se mantienen en `Tareas_Activas.md`.


## Adenda — GP-UTIL-BUTTON-NO-REACTION-01 (2026-11-26)

- La corrección frontend P0 se publicó en `6628fda16ad534aa2a2ccfae3807ed2c892ea717` y `aec0f21f0a49febd5e96303ca55b84fca2dbcae8`: una lectura fallida de útiles ya no bloquea una escritura idempotente; tras confirmar FEEDBACK, el frontend sincroniza la proyección de CATALOG.
- La revisión estática posterior comprobó el handler DOM, contexto de sesión, ruteo FEEDBACK, actor confiable, ledger `FeedbackLikes`, publicación de delta y lectura CATALOG con `forceRefresh:true`; no se detectó otro defecto reproducible en las fuentes inspeccionadas.
- Pages build/deploy `45833214660` SUCCESS sobre HEAD `d0dae570935401e8147a178e73dbcb71a1b4776c`, que contiene ambas correcciones. No equivale a prueba HTTP/browser del sitio.
- Estado: **COMPLETADA CON VALIDACIÓN DIFERIDA** en código local. Persistencia real FEEDBACK/Spreadsheet, contador después de recarga e interacción de navegador permanecen **NO VERIFICADOS** para una futura Beta autorizada.
- La fase Beta sigue **CERRADA**. No se añadieron suites, fixtures ni workflows; no se invocaron servicios remotos ni se escribieron datos.



## GP-DEV-SERVICE-DIAGNOSTICS-01 — Beta cerrada
- Pruebas previstas: comandos y aliases, allowlist, trace/sanitización, timeout/error health, estados PASS/WARN/FAIL, servicios individuales, regresiones en comandos Drive existentes.
- No se ejecutan mutaciones remotas, Drive/Sheets ni deployments durante esta fase.

- [x] Verificación estática focal y parseo aislado del fragmento implementado (no prueba integrada).


## Adenda — GP-DEV-SERVICE-DIAGNOSTICS-01-FIX (2026-11-29)
- Corrección estática: se separó el alias local `diagnose <servicio>` del comando histórico `service diagnose <servicio>` para que este último vuelva a pasar por el dispatcher backend.
- Parseo aislado de la función del terminal: PASS; conteo de declaraciones de funciones sin variación (263 antes/después).
- No se ejecutaron pruebas de integración ni llamadas a servicios reales; Beta permanece cerrada.


## GP-IMAGE-LIBRARY-INBOX-SUGGESTIONS-01 — validación pendiente
- [ ] Abrir Inbox como Desarrollador, Jefe y Supervisor; confirmar que sugerencias FEEDBACK aparecen en Contribuciones y mantienen su detalle/imagen.
- [ ] Probar aprobación y rechazo con sugerencias de prueba; comprobar estados Feedbacks/Imagenes_Reemplazadas y reintento idempotente.
- [ ] Confirmar que Técnico y Técnico exterior no ven controles de aprobación.
- No ejecutar hasta reabrir Beta y contar con datos/recursos aislados y limpieza autorizada.


## GP-IMAGE-LIBRARY-UX-TOOLBAR-01 — pruebas visuales y funcionales pendientes (Beta cerrada)
- [ ] Verificar en móvil y escritorio que las imágenes aparecen tras consultar inventario, sin pulsar fila/cuadrícula.
- [ ] Comprobar expansión exclusiva de botones, contracción al tocar fuera y accesibilidad por teclado.
- [ ] Confirmar que escaneo Drive no aparece en Biblioteca y su entrada independiente sigue disponible.
- [ ] Confirmar que errores/advertencias solo aparecen en consola de desarrollador.
- [ ] Probar menú contextual en tarjetas, barra contextual superior de selección y cierre por clic fuera/Escape.
- [ ] Probar spinner y bloqueo de doble clic para papelera, eliminación definitiva, restauración, movimiento y acciones de lote; comprobar que otra acción independiente sigue disponible.
- [ ] Verificar sin regresiones filtros, búsqueda, papelera, detalles, lightbox, caché y sesión/roles.
- No ejecutar hasta reapertura explícita de Beta y disponibilidad de datos/recursos de prueba aislados.


## GP-IMAGE-LIBRARY-UX-TOOLBAR-01 — resultados locales y pendientes Beta
- [x] Parseo V8 normalizado de imageLibrary.js y ui.js.
- [x] Harness de exclusión de doble acción, independencia de acción distinta, spinner, liberación del lock, rechazo y reintento.
- [x] Harness de expansión exclusiva de botones.
- [x] Revisión estática: menú tres puntos, barra superior, prioridad de imágenes, ausencia de errores visuales, escáner independiente.
- [x] Comparación contra snapshots y Code Review estático.
- [ ] Verificar visualmente carga inmediata en Android y escritorio.
- [ ] Verificar tacto fuera, accesibilidad, menús, filas/cuadrícula, selección múltiple y reduced-motion en navegador real.
- [ ] Verificar papelera/restauración/movimiento/eliminación con Drive y Spreadsheet aislados.
- No ejecutar pruebas Beta ni deployment mientras la fase permanezca cerrada.


## GP-IMAGE-LIBRARY-FILTER-DEDUP-17 — validación pendiente (Beta cerrada)
- [ ] Confirmar visualmente que solo se muestran dos filtros: Estado de imagen y Categoría.
- [ ] Confirmar las cinco opciones de Estado de imagen: Sin uso, Candidata, Reemplazada, Histórica y No determinada.
- [ ] Confirmar que No determinada solo incluye registros sin afinidad reconocible y que los estados conocidos conservan su clasificación.
- [ ] Confirmar que Categoría carga todas las carpetas hijas directas de Cortes (incluidas No identificados y No confirmados cuando existan), sin incluir la raíz ni subcarpetas como opciones independientes.
- [ ] Crear una carpeta de categoría de prueba en entorno aislado y verificar que aparezca sin modificar código.
- [ ] Probar imágenes en la raíz de categoría y en varios niveles de subcarpetas; deben agruparse en su categoría directa.
- [ ] Probar combinaciones Estado + Categoría, cambios individuales, limpieza y resultado vacío; confirmar que ambos criterios se intersectan y no se reinician mutuamente.
- [ ] Confirmar que Categoría funciona también en papelera y que las acciones de crear carpeta, mover, restaurar y borrar no presentan regresiones.
- [ ] Repetir en Android y escritorio con datos aislados.
- No ejecutar hasta reapertura explícita de Beta y disponibilidad de datos/recursos de prueba aislados. No usar inventario Drive/Spreadsheet de producción ni desplegar sin autorización.
## GP-IMAGE-LIBRARY-BULK-DELETE-01 — validación Beta pendiente
- [ ] En un inventario aislado, seleccionar 2 o más imágenes y comprobar papelera, restauración y eliminación definitiva por lote.
- [ ] Incluir un fallo intermedio y confirmar que las demás imágenes se procesan, que las fallidas permanecen seleccionadas y que pueden reintentarse.
- [ ] Confirmar una sola autorización para el borrado definitivo y comprobar la reconciliación de inventario/caché.
- [ ] Repetir en Android y escritorio.
- No ejecutar mientras Beta permanezca cerrada; no usar inventario Drive/Spreadsheet de producción ni desplegar sin autorización.


## GP-IMAGE-LIBRARY-CANDIDATE-SOURCE-02 — validación diferida (Beta cerrada)
- [ ] Confirmar que una imagen aportada mediante Agregar cortes o el botón + del modal de detalle no aparece como candidata ni en la vista activa/revisión de Biblioteca.
- [ ] Confirmar que una imagen adjunta a una sugerencia de cambio de un reporte de corte existente aparece como Candidata y conserva reportId, vehicleId y corteIndex.
- [ ] Confirmar que las aportaciones `aporte_vehiculo` siguen apareciendo en el Inbox de contribuciones nuevas y que aprobar/rechazar no se afecta.
- [ ] Comprobar que caché previa de IndexedDB no vuelve a mostrar aportes nuevos como candidatas; repetir en Android y escritorio.
- No ejecutar mientras Beta permanezca cerrada. No usar Drive/Spreadsheet de producción, no hacer mutaciones ni deployment sin autorización y recursos aislados.


## GP-IMAGE-LIBRARY-CATEGORY-METADATA-01 — validación diferida (Beta cerrada)
- [ ] Confirmar que las categorías se obtienen desde `ubicacion_actual` (fallback `ubicacion_original`) y que cada imagen se agrupa por el primer directorio posterior a `Cortes`.
- [ ] Probar rutas con separadores `/` y `\\`, diferencias de mayúsculas, rutas anidadas, raíz sin categoría y metadatos vacíos.
- [ ] Confirmar que las categorías aparecen desde inventario, caché, revisión y papelera, sin depender del árbol de carpetas para el filtro.
- [ ] Probar intersección AND con Estado de imagen, búsqueda y categoría; comprobar que cambiar un filtro no reinicia los demás.
- [ ] Confirmar que «Nueva carpeta» sigue creando dentro de la categoría seleccionada y que mover/restaurar/papelera/eliminación definitiva no pierden sincronía del filtro.
- [ ] Repetir en Android y escritorio con datos aislados.
- No ejecutar hasta reapertura explícita de Beta y disponibilidad de datos aislados. No usar Drive/Spreadsheet de producción, no hacer mutaciones ni deployment sin autorización.


## GP-IMAGE-LIBRARY-LIGHTBOX-LAYERS-01 — validación visual diferida (Beta cerrada)
- [ ] Abrir Biblioteca y abrir el menú de tres puntos de una tarjeta; elegir «Detalles» y confirmar que ningún botón/menú contextual queda visible por encima del modal.
- [ ] Confirmar que el modal de detalles queda por encima de menús contextuales y que el visor de imagen queda por encima del modal de detalles cuando se abre.
- [ ] Abrir imágenes JPG y PNG con transparencia; comprobar que los botones −, +, Restablecer y el porcentaje mantienen contraste y legibilidad.
- [ ] Confirmar que Cerrar aparece arriba a la derecha como botón circular rojo con X blanca, que sigue siendo accesible como «Cerrar» y que conserva su comportamiento.
- [ ] Probar en Android/móvil y escritorio, en tema claro/oscuro; revisar foco visible y que los controles no cubren el área útil de imagen.
- No ejecutar hasta reapertura explícita de Beta. No usar Drive/Spreadsheet de producción ni desplegar sin autorización.
