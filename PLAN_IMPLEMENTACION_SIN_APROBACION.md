# Plan de implementación: aportes y edición sin aprobación

Rama de trabajo: `GPSpedia2.2.5_work`  
Rama protegida: `main` (no modificar).

## Objetivo

Permitir que únicamente los usuarios con rol `Desarrollador` accedan al modo de edición in-modal, con la restricción aplicada en el frontend y sin incorporar una validación de rol en backend para esa función. Cualquier usuario con sesión activa puede aportar información nueva desde el botón `+` sin aprobación posterior. Los cambios confirmados deben reflejarse en el catálogo central y sincronizarse automáticamente con los dispositivos conectados.

## Alcance y criterios

1. **Edición in-modal**
   - Mostrar el botón y permitir entrar al modo de edición exclusivamente cuando el rol de la sesión sea `Desarrollador`.
   - Aplicar esta restricción en el frontend; no añadir ni depender de una autorización de rol del backend para esta función.
   - Mantener identificación de sesión, respaldo local, control de concurrencia e integridad de archivos para el flujo permitido.

2. **Aportes del botón `+`**
   - Guardar directamente nuevos cortes, aperturas, cables de alimentación, vídeos de YouTube, VIN y relaciones entre vehículos y problemas.
   - Ninguno de estos aportes debe crear una solicitud pendiente ni requerir aprobación posterior.
   - Completar únicamente espacios vacíos; no reemplazar información existente desde este flujo.
   - Si no existe capacidad disponible, rechazar la operación con un mensaje claro; no crear una aprobación pendiente.
   - Mantener controles de VIN duplicado, capacidad, formatos, sesión e idempotencia.
   - El vídeo subido desde el botón `+` del modal de vehículo se asocia directamente a la ficha. Los demás flujos de subida de YouTube conservan su aprobación.

3. **Sincronización universal del catálogo**
   - Publicar un delta canónico por ID de vehículo después de confirmar el alta de un vehículo, un corte, una apertura, un cable de alimentación o un VIN.
   - El feed debe aceptar publicaciones de WRITE y resolver el snapshot desde CATALOG; el navegador no puede enviar snapshots propios.
   - Aplicar el delta a la colección `cortes` en todos los clientes conectados, sin reconstruir el catálogo completo cuando el cambio afecta a un solo vehículo.
   - Mantener el cursor incremental y la reconciliación completa únicamente cuando el feed indique reset o detecte una caché inconsistente.
   - Reducir el intervalo de consulta de clientes activos a cinco segundos, con reintento progresivo hasta treinta segundos ante fallos temporales; refrescar al recuperar conexión o volver a la pestaña.
   - Mantener la actualización silenciosa del DOM, sin perder búsqueda, scroll ni modales abiertos, y conservar la sincronización entre pestañas del mismo usuario.
   - Mantener los recursos estáticos y el funcionamiento offline del Service Worker.

4. **Validación**
   - Comprobar sintaxis de los servicios y módulos modificados.
   - Probar que los aportes solo ocupen espacios vacíos y que los conflictos de capacidad se rechacen.
   - Verificar que el frontend solo muestre y active la edición in-modal para Desarrollador, mientras que las aportaciones continúen disponibles para cualquier sesión activa válida.
   - Revisar el comportamiento entre dispositivos y los flujos reales de Apps Script antes de dar por concluida la tarea.

## Avance registrado

- [x] Separar permisos de edición de ficha de los permisos administrativos generales.
- [x] Permitir consultar la proyección del vehículo con cualquier sesión activa válida.
- [x] Permitir publicar en el feed las escrituras in-modales sin exigir rol de desarrollador.
- [x] Evitar que el cliente reutilice respuestas HTTP antiguas del feed.
- [x] Añadir consulta periódica del feed y actualización del catálogo cuando cambie la revisión.
- [x] Revalidar dentro de la transacción los campos de apertura y alimentación antes de guardar un aporte nuevo.
- [x] Rechazar nuevos cortes cuando los tres espacios estén ocupados, sin crear un candidato por falta de capacidad.
- [x] Restringir en el frontend el acceso al modo de edición in-modal al rol Desarrollador.
- [x] Separar el vídeo aportado desde el botón + del modal de vehículo del flujo general de aprobación: registrar el vídeo directamente en la ficha.
- [ ] Probar el registro directo de vídeo en Apps Script y confirmar que no crea una fila pendiente en Inbox.
- [ ] Verificar que usuarios con roles distintos de Desarrollador no vean ni puedan activar el modo de edición.
- [ ] Completar pruebas de integración contra los servicios reales de Google Apps Script.
- [x] Emitir deltas canónicos de la colección cortes para altas de vehículos, cortes, aperturas, alimentación y VIN desde WRITE.
- [x] Autorizar en CATALOG la publicación de deltas WRITE y evitar el reset completo cuando la escritura incluye un delta.
- [x] Reducir la consulta del feed para clientes activos a cinco segundos, con backoff de treinta segundos.
- [ ] Verificar en dispositivos distintos la recepción automática de cambios y el refresco de la ficha afectada.
- [x] Revalidar los aportes dentro de la transacción y rechazar conflictos de capacidad o VIN antes de registrar eventos nuevos; los candidatos históricos o los fallos de integridad no se convierten en una aprobación de aportes válidos.

## Limitaciones de las pruebas de esta etapa

Las pruebas realizadas hasta ahora son de sintaxis y lógica aislada. No sustituyen una prueba de integración contra la hoja central, Drive, los servicios desplegados ni dos dispositivos conectados simultáneamente.
