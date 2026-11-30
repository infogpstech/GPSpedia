# GPSpedia v2.2.5

Aplicación web progresiva (PWA) para consulta de información técnica vehicular dirigida a técnicos e instaladores.

## Contenido del repositorio

Este repositorio contiene la aplicación cliente: interfaz HTML, estilos, módulos JavaScript del frontend, imágenes y recursos necesarios para ejecutar la PWA.

Los servicios de backend se administran y despliegan de forma independiente; sus fuentes no forman parte de la aplicación cliente.

## Estructura principal

- `index.html`: punto de entrada de la aplicación.
- `HTML/`: vistas auxiliares.
- `JS/Frontend/`: lógica del cliente, navegación, estado, caché y comunicación con servicios.
- `Images/`: recursos gráficos de la aplicación.
- `style.css`: estilos de la interfaz.
- `service-worker.js` y `manifest.json`: soporte PWA e instalación.

## Publicación del frontend

1. Publicar el contenido de la rama de trabajo aprobada mediante GitHub Pages.
2. Mantener la carpeta raíz del repositorio como origen de publicación, de acuerdo con la configuración de Pages del repositorio.
3. Confirmar que los recursos del App Shell se carguen desde la ruta publicada y que el service worker registre la versión vigente.
4. Los servicios backend no se despliegan desde este repositorio ni forman parte de la publicación de Pages.

## Dependencias de terceros

La licencia de `qrcode-generator` se conserva en `ThirdPartyLicenses/qrcode-generator-MIT.txt`.
