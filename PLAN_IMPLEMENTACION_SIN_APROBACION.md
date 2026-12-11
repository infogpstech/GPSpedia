# Plan de implementación: aportes y edición sin aprobación

Rama de trabajo: `GPSpedia2.2.5_work`  
Rama protegida: `main` (no modificar).

## Objetivo

Permitir que cualquier usuario con una sesión activa edite información de un vehículo desde el modo in-modal y agregue información nueva desde el botón `+`, sin autorización de administrador ni revisión previa. Los cambios confirmados deben reflejarse en el catálogo central y sincronizarse automáticamente con los dispositivos conectados.

## Alcance y criterios

1. **Edición in-modal**
   - Aplicar directamente los cambios de texto, datos e imágenes.
   - No exigir rol de administrador para autorizar la edición.
   - Mantener identificación de sesión, auditoría, control de concurrencia e integridad de archivos.

2. **Aportes del botón `+`**
   - Guardar directamente los aportes nuevos y completar únicamente campos vacíos.
   - No reemplazar información existente desde este flujo.
   - Si no existe capacidad disponible, rechazar la operación con un mensaje claro; no crear una aprobación pendiente.
   - Mantener controles de VIN duplicado, capacidad, formatos e idempotencia.

3. **Sincronización**
   - Publicar una revisión en el feed central después de confirmar cada escritura.
   - Consultar el feed sin utilizar respuestas HTTP almacenadas en caché.
   - Actualizar el estado local cuando se detecten revisiones nuevas, sin pedir que se borre la caché manualmente.
   - Mantener los recursos estáticos y el funcionamiento offline del Service Worker.

4. **Validación**
   - Comprobar sintaxis de los servicios y módulos modificados.
   - Probar que los aportes solo ocupen espacios vacíos y que los conflictos de capacidad se rechacen.
   - Verificar que la edición y la publicación del feed acepten sesiones activas de los roles operativos.
   - Revisar el comportamiento entre dispositivos y los flujos reales de Apps Script antes de dar por concluida la tarea.

## Avance registrado

- [x] Separar permisos de edición de ficha de los permisos administrativos generales.
- [x] Permitir consultar la proyección del vehículo con cualquier sesión activa válida.
- [x] Permitir publicar en el feed las escrituras in-modales sin exigir rol de desarrollador.
- [x] Evitar que el cliente reutilice respuestas HTTP antiguas del feed.
- [x] Añadir consulta periódica del feed y actualización del catálogo cuando cambie la revisión.
- [x] Revalidar dentro de la transacción los campos de apertura y alimentación antes de guardar un aporte nuevo.
- [x] Rechazar nuevos cortes cuando los tres espacios estén ocupados, sin crear un candidato por falta de capacidad.
- [ ] Completar pruebas de integración contra los servicios reales de Google Apps Script.
- [ ] Verificar en dispositivos distintos la recepción automática de cambios.
- [x] Revalidar los aportes dentro de la transacción y rechazar conflictos de capacidad o VIN antes de registrar eventos nuevos; los candidatos históricos o los fallos de integridad no se convierten en una aprobación de aportes válidos.

## Limitaciones de las pruebas de esta etapa

Las pruebas realizadas hasta ahora son de sintaxis y lógica aislada. No sustituyen una prueba de integración contra la hoja central, Drive, los servicios desplegados ni dos dispositivos conectados simultáneamente.
