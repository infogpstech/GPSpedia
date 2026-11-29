# Plan de implementación — GP-IMAGE-LIBRARY-UX-TOOLBAR-01

Fecha: 2026-11-29  
Rama exclusiva: `GPSpedia2.2.5_work`  
Base protegida: `GPSpedia2.2.5` (no modificar)

## Objetivo
Completar la experiencia de la Biblioteca de imágenes en frontend, preservando servicios, contratos, operaciones Drive/Spreadsheet, caché y permisos ya existentes.

## Alcance y etapas
1. **Render inicial inmediato:** revisar el ciclo cache → fetch → render → carga de imágenes; asegurar render inmediato tras recibir inventario y actualizar estado de carga de miniaturas sin depender del toggle grid/list. Mantener render diferido solo cuando realmente falten datos.
2. **Barra de herramientas adaptable:** separar filtros (búsqueda/selectores) de controles de acción. Añadir iconografía Font Awesome ya usada por la app, botones compactos que muestran icono en reposo y expanden texto al activarse; un único botón expandido a la vez, contraer al elegir otro o al tocar fuera. Mismo comportamiento escritorio/móvil, accesible con aria-label/title y foco.
3. **Desacoplar escaneo:** retirar el control y callback `onScan` de `imageLibrary.js` y su inyección desde `ui.js`. Conservar `openAuditDriveModal()` y su acceso independiente en el panel de desarrollador; no cambiar su flujo.
4. **Errores solo en consola:** `logStage_()` debe usar `onDiagnostic`/logger central y `console`, nunca escribir el error en statusLine. No renderizar `warnings` como banners de biblioteca; conservarlos en diagnóstico central. Mantener estados de progreso y confirmaciones no erróneas.
5. **Menú por tarjeta:** reemplazar acciones inferiores por botón icono de tres puntos en esquina superior derecha y menú contextual superpuesto con iconografía, cierre al tocar fuera/Escape. Evitar propagación de eventos al preview/selección.
6. **Acciones de selección:** barra contextual superior cuando exista selección, con mismos iconos, expansión exclusiva y acciones apropiadas según vista activa/papelera.
7. **Ejecución protegida por acción:** controlador de locks por clave de acción + registro; bloqueo del mismo botón/registro durante la promesa, indicador spinner, impedir doble clic, permitir otras acciones independientes. Al completar (éxito/error) liberar lock y restaurar botón. Reusar para lote con lock propio y no duplicar operaciones individuales.
8. **Separación papelera/eliminación:** iconos inequívocos para mover a papelera y eliminar definitivamente; mantener confirmación existente para eliminación permanente. No cambiar contrato ni semántica de backend.
9. **Estilos responsive:** CSS local prefijado `.gpi-library-*`, animación reducida con `prefers-reduced-motion`, menús y toolbars adaptables; evitar tocar reglas globales.

## Backups pre-edición
Antes de cualquier edición, conservar blobs exactos de `imageLibrary.js`, `ui.js` y `style.css` en `Olds/Backups/GP-IMAGE-LIBRARY-UX-TOOLBAR-01-20261129/`. Los blobs originales no se alteran. No se usará backup como fuente de trabajo.

## Verificación
- Parseo sintáctico de los tres módulos/estilos cuando el entorno lo permita; inspección de estructura y balance de bloques.
- Harness efímero en memoria para: render inicial sin toggle, expansión/contracción de controles, cierre del menú contextual, exclusión de reentrada por botón/registro, independencia de locks y liberación ante resolve/reject.
- Comparación completa contra SHA pre-edición: solo bloques relacionados; conteo de funciones y llamadas/contratos de servicio preservados.
- Code Review línea por línea y función por función; si detecta defectos, reiniciar auditoría→hallazgos→backup→corrección según NORMAS_DESAROLLO.md.
- Actualizar Auditoria.txt, ChangesLogs.txt, Tareas_Activas.md, Tareas_Beta.md y checkpoint.md.

## Criterios de aceptación
- Las imágenes aparecen inmediatamente al finalizar la consulta, sin pulsar grid/list.
- Controles icon-only en reposo y expandibles; solo uno expandido; clic fuera/otro botón contrae.
- Escaneo Drive no aparece dentro de Biblioteca y conserva acceso independiente.
- Errores solo en consola del desarrollador/console; no banners de error en Biblioteca.
- Menú de tres puntos en esquina superior derecha; barra superior para selección.
- Papelera y eliminación definitiva diferenciadas; spinner y lock evitan doble ejecución de misma acción, sin bloquear acciones diferentes.
- Sin cambios en servicios, API, datos reales o rama base.

## Límites
Beta cerrada: no ejecutar operaciones remotas mutables, Drive/Spreadsheet reales ni deployment. La validación visual real y pruebas integradas quedan pendientes para reapertura autorizada.
