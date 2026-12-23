# Créditos de medios (demo ATLANT TZP)

El semirremolque, sus opciones, el tractor genérico y la carga son geometría paramétrica en código (`src/three/`): no hay modelos descargados. Los únicos medios externos son el cielo, las texturas del campo (rastrojo, huella de tierra, parcelas lejanas, fardos y chapa del galpón) y el atlas de árboles, todos CC0. El camión receptor de la secuencia, el alambrado, la tranquera, el galpón, los silos y las lomas son geometría paramétrica en código, sin marca. Se listan por nivel de calidad en `src/three/media-tiers.json`.

| Archivo | Original | Autor | Fuente | Licencia | Proceso |
|---|---|---|---|---|---|
| `public/env/kd_1k.hdr` | Kloofendal 48d Partly Cloudy (con horizonte), HDR 1k | Greg Zaal | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | CC0 1.0 | Sin cambios en el archivo; al decodificar, el worker recorta el disco del sol a 30 y neutraliza el hemisferio de abajo (el pasto del original teñía de naranja las caras que miran al piso) |
| `public/env/kd_{3k,4k,6k}.jpg` | Kloofendal 48d Partly Cloudy, JPG tonemapeado 8k | Greg Zaal | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | CC0 1.0 | Reducido a 3072/4096/6144 px (Lanczos, mozjpeg 78–80); fondo en el infinito, el piso es 3D. En el nivel bajo el mismo JPG de 3072 px, reducido en el navegador, da también la luz ambiente |
| `public/tex/field_{512,1k}.webp` | Aerial Grass Rock (diffuse 2k) | Rob Tuytel | https://polyhaven.com/a/aerial_grass_rock | CC0 1.0 | Reducido a 512/1024 px, saturación 0,62, WebP q76; parcelas lejanas y pastura del otro lado del alambrado (antirrepetición en shader) |
| `public/tex/stubble_{512,1k}.webp` | Withered Grass (diffuse 2k) | Charlotte Baglioni | https://polyhaven.com/a/withered_grass | CC0 1.0 | Reducido a 512/1024 px, WebP q78; rastrojo del lote donde está el equipo |
| `public/tex/track_{512,1k}.webp` | Dry Mud Field 001 (diffuse 2k) | Rob Tuytel, Rico Cilliers | https://polyhaven.com/a/dry_mud_field_001 | CC0 1.0 | Reducido a 512/1024 px, WebP q76; camino de tierra, cabecera y huellas |
| `public/tex/straw_512.webp` | Reed Roof 03 (diffuse 2k) | Rob Tuytel | https://polyhaven.com/a/reed_roof_03 | CC0 1.0 | Recorte de la franja central, 512 px, WebP q76; paja de los fardos redondos |
| `public/tex/metal_512.webp` | Corrugated Iron 03 (diffuse 2k) | Charlotte Baglioni | https://polyhaven.com/a/corrugated_iron_03 | CC0 1.0 | Reducido a 512 px, WebP q74; chapa del galpón y de los silos del fondo |
| `public/tex/trees_{512,1k}.webp` (2 vistas laterales + cenital, fila de arriba) | Jacaranda Tree | Poly Haven | https://polyhaven.com/a/jacaranda_tree | CC0 1.0 | Vistas ortográficas renderizadas del modelo para la demo anterior del repo; `scripts/surroundings-assets.mjs` saca la imagen del GLB de esa demo sin recodificarla. Se usa en tarjetas cruzadas para los grupos de árboles del fondo |
| `public/tex/trees_{512,1k}.webp` (fila de abajo) | Island Tree 02 | Poly Haven | https://polyhaven.com/a/island_tree_02 | CC0 1.0 | Ídem |
| `public/tex/loading-tzp-{22,27,27-3,35,35-3,39,46}.webp` | Render propio de cada modelo (especificación estándar, sin tractor) | Demo ATLANT TZP | Captura del propio configurador: escena Studio, vista Overview, calidad alta | Propio (sin medios de terceros) | 880×495 px, WebP q80, 19–24 KB cada uno; imagen de la pantalla de carga (`index.html`, `src/main.ts`). No es foto oficial: es el modelo paramétrico de `src/three/`. Se regeneran abriendo la demo en Studio sin tractor y guardando la vista Overview de cada modelo |

Peso por nivel (los que lista `media-tiers.json`): bajo 0,9 MB; medio 3,8 MB; alto 4,75 MB. Las texturas se regeneran con `node scripts/surroundings-assets.mjs --download`.

Ninguno tiene marcas de terceros. El camión receptor que aparece en "See it in action" con el sinfín y el recargador de remolacha es genérico (cabina gris clara, caja gris oscura), sin marca ni emblemas. El tractor de la escena es genérico (blanco y gris oscuro), sin marca, emblemas ni colores de un fabricante. Las fotos oficiales de Kobzarenko se miraron para dibujar el remolque y no están en el repositorio.

Código heredado del configurador anterior del mismo repositorio: `hdr-worker.ts`, `env-assets.ts` (cielo), `patch.ts`, `post.ts`, `quality.ts`, `kit.ts` (base).
