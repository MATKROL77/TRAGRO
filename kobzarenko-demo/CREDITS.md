# Créditos de medios (demo ATLANT TZP)

El semirremolque, sus opciones, el tractor genérico y la carga son geometría paramétrica en código (`src/three/`): no hay modelos descargados. Los únicos medios externos son el cielo, la textura del campo y el atlas de árboles del horizonte, todos CC0. Se listan por nivel de calidad en `src/three/media-tiers.json`.

| Archivo | Original | Autor | Fuente | Licencia | Proceso |
|---|---|---|---|---|---|
| `public/env/kd_1k.hdr` | Kloofendal 48d Partly Cloudy (con horizonte), HDR 1k | Greg Zaal | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | CC0 1.0 | Sin cambios; el disco del sol se recorta a 30 en el worker al decodificar |
| `public/env/kd_{2k,4k,6k}.jpg` | Kloofendal 48d Partly Cloudy, JPG tonemapeado 8k | Greg Zaal | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | CC0 1.0 | Reducido a 2048/4096/6144 px (Lanczos, mozjpeg 78–80); fondo en el infinito, el piso es 3D |
| `public/tex/field_{512,1k}.webp` | Aerial Grass Rock (diffuse 2k) | Rob Tuytel | https://polyhaven.com/a/aerial_grass_rock | CC0 1.0 | Reducido a 512/1024 px, saturación 0,62, WebP q76; campo 3D hasta el horizonte (15 m por repetición, antirrepetición en shader) |
| `public/tex/trees_{512,1k}.webp` (2 vistas laterales + cenital, fila de arriba) | Jacaranda Tree | Poly Haven | https://polyhaven.com/a/jacaranda_tree | CC0 1.0 | Vistas ortográficas renderizadas del modelo para la demo anterior del repo; `scripts/surroundings-assets.mjs` saca la imagen del GLB de esa demo sin recodificarla. Se usa en tarjetas a más de 260 m |
| `public/tex/trees_{512,1k}.webp` (fila de abajo) | Island Tree 02 | Poly Haven | https://polyhaven.com/a/island_tree_02 | CC0 1.0 | Ídem |

Ninguno tiene marcas de terceros. El tractor de la escena es genérico (blanco y gris oscuro), sin marca, emblemas ni colores de un fabricante. Las fotos oficiales de Kobzarenko se miraron para dibujar el remolque y no están en el repositorio.

Código heredado del configurador anterior del mismo repositorio: `hdr-worker.ts`, `env-assets.ts` (cielo), `patch.ts`, `post.ts`, `quality.ts`, `kit.ts` (base).
