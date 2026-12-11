# Checkpoint — GPSpedia 2.2.5

## Estado de continuidad
- Repositorio: `infogpstech/GPSpedia`.
- Rama de trabajo: `GPSpedia2.2.5_work`.
- Rama base protegida: `main` (no modificar).
- Incidencia activa: las ediciones del modal de detalle mostraban confirmación de éxito, pero no actualizaban la fila física correspondiente en la hoja `Cortes`.

## Diagnóstico confirmado en el código
- `handleUpdateVehicleField()` validaba los datos y llamaba a `appendAdminVehicleFieldUpdate_()`.
- Esa función anexaba y verificaba un evento `vehicle_update` en `AportesVehiculo`, pero no escribía el campo en `Cortes`.
- `handleUploadAdminImage()` subía el archivo a Drive y registraba el evento en `AportesVehiculo` / `ImageUploadEvents`, pero delegaba la persistencia del campo a la misma función append-only; por eso la imagen podía existir en Drive sin que la celda de `Cortes` cambiara.
- La proyección del catálogo aplicaba los eventos aceptados de `AportesVehiculo`, por lo que el ledger y la hoja física podían quedar divergentes.

## Cambio aplicado
- Commits:
  - `ead45f9a93829c669b60ae14a9b2945bb63288dd` — `Persist modal vehicle edits to Cortes`.
  - `9b0452436d1795ce3487ac42cbb10d48c9b85900` — `Return materialized vehicle field version`.
- Archivo: `JS/Services/admin.js`.
- Se añadió `materializeAdminVehicleFieldUpdateInCortes_()`: localiza de forma única el vehículo, resuelve la columna (incluido el encabezado dinámico VIN), escribe el valor y comprueba la celda mediante lectura posterior.
- Las ediciones nuevas y los reintentos idempotentes llaman al materializador. La respuesta de éxito incluye `materializedInCortes` y `projectionVerification: "verified_backend"`.
- La respuesta también devuelve `currentValue` y `currentSourceEventId`, necesarios para que el flujo de reemplazo de imagen registre el valor nuevo y su evento fuente (en lugar de conservar por error la URL anterior).
- Si el evento ya se anexó pero la escritura física falla, la operación ya no comunica éxito: informa que el evento quedó en `AportesVehiculo` y que requiere reconciliación.

## Validación pendiente
- Confirmar los diffs y la ubicación exacta de ambos commits en la rama de trabajo.
- Ejecutar comprobación de sintaxis JavaScript y revisión de cambios no relacionados; la ejecución local de Node no estuvo disponible en el entorno de trabajo.
- Verificar en la hoja real `Cortes` una edición de texto, una edición VIN y un reemplazo de imagen; comprobar además que `AportesVehiculo` conserva el evento y que el catálogo proyecta el mismo valor.
- Confirmar el despliegue del servicio backend correspondiente: el README indica que los microservicios operativos se despliegan de forma independiente.

## Próximo paso
- Revisar el cambio comprometido y completar la validación de escritura física. No modificar `main` ni declarar resuelta la incidencia hasta verificar las celdas reales de `Cortes`.
