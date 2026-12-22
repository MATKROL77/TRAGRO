# Créditos de medios (fibo-collect-demo)

Todo lo que no es la planta configurable viene de fotos y modelos con licencia libre (CC0); la planta fibo y sus opciones son paramétricas en código. Se sirven desde KV (`fibo-collect-demo-assets`) y se listan en la app (menú "···" → Credits).

| Archivo | Original | Autor | Fuente | Licencia | Proceso |
|---|---|---|---|---|---|
| `public/env/kd_1k.hdr` | Kloofendal 48d Partly Cloudy (con horizonte), HDR 1k | Greg Zaal | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | CC0 1.0 | Sin cambios; el disco del sol se recorta a 30 en el worker al decodificar |
| `public/env/kd_{2k,4k,6k}.jpg` | Kloofendal 48d Partly Cloudy, JPG tonemapeado 8k | Greg Zaal | https://polyhaven.com/a/kloofendal_48d_partly_cloudy | CC0 1.0 | Reducido a 2048/4096/6144 px (Lanczos, mozjpeg 78–80); fondo en el infinito, el piso es 3D |
| `public/tex/field_{512,1k}.webp` | Aerial Grass Rock (diffuse 2k) | Rob Tuytel | https://polyhaven.com/a/aerial_grass_rock | CC0 1.0 | Reducido a 512/1024 px, saturación 0,62, WebP q76; campo 3D hasta el horizonte (15 m por repetición, antirrepetición en shader) |
| `public/models/road_barrier_*.glb` | Concrete Road Barrier | Poly Haven | https://polyhaven.com/a/concrete_road_barrier | CC0 1.0 | meshopt, WebP 512 |
| `public/models/tyre_*.glb` | Old Tyre | Poly Haven | https://polyhaven.com/a/old_tyre | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/utility_box_*.glb` | Utility Box 01 | Poly Haven | https://polyhaven.com/a/utility_box_01 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/security_camera_*.glb` | Security Camera 01 | Poly Haven | https://polyhaven.com/a/security_camera_01 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/barrel_*.glb` | Barrel 02 | Poly Haven | https://polyhaven.com/a/Barrel_02 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/crate_*.glb` | Plastic Crate 02 | Poly Haven | https://polyhaven.com/a/plastic_crate_02 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/cement_bag_*.glb` | Cement Bag | Poly Haven | https://polyhaven.com/a/cement_bag | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/truck_*.glb` | LCT 3000 '95 - Low poly model | Daniel Zhabotinsky | https://sketchfab.com/3d-models/lct-3000-95-low-poly-model-663a0953c038434a918cb85725c88ffa (vía Objaverse) | CC BY 4.0 | Modificado: caja y puertas quitadas (reemplazadas por una caja volcadora en código), emblemas y patentes quitados, carrocería blanca, texturas recomprimidas (WebP), meshopt |
| `public/models/surround_{512,1k}.glb` (tarjetas de árboles) | Jacaranda Tree | Poly Haven | https://polyhaven.com/a/jacaranda_tree | CC0 1.0 | Vistas ortográficas (2 laterales + cenital) renderizadas del modelo, en un atlas WebP con alfa (256/512 px por vista); `scripts/surroundings-assets.mjs` |
| `public/models/surround_{512,1k}.glb` (tarjetas de árboles) | Island Tree 02 | Poly Haven | https://polyhaven.com/a/island_tree_02 | CC0 1.0 | Ídem |
| `public/models/surround_{512,1k}.glb` (chapa de galpones) | Box Profile Metal Sheet (diffuse + normal 1k) | Poly Haven | https://polyhaven.com/a/box_profile_metal_sheet | CC0 1.0 | Color pasado a gris claro neutro (se tiñe por edificio), 512 px; normal 1024 px (solo medium/high); WebP |
| `public/models/surround_{512,1k}.glb` (pasto de canteros) | Leafy Grass (diffuse 1k) | Poly Haven | https://polyhaven.com/a/leafy_grass | CC0 1.0 | Matiz corrido al verde, 512/1024 px, WebP |
| `public/models/surround_{512,1k}.glb` (veredas) | Concrete Pavement (diffuse 1k) | Poly Haven | https://polyhaven.com/a/concrete_pavement | CC0 1.0 | 256/512 px, WebP |
| `public/models/surround_{512,1k}.glb` (auto estacionado, sedán) | Car low poly | saqib24 | https://sketchfab.com/3d-models/9540ab3579ef46c5a81128f64f07f058 (vía Objaverse) | CC BY 4.0 | Modificado: una sola malla sin texturas, color de cada material pasado a color por vértice, carrocería en blanco para teñirla por instancia, escala a 4,45 m de largo |
| `public/models/surround_{512,1k}.glb` (auto estacionado, compacto) | Mini Car | discodancer | https://sketchfab.com/3d-models/b7e6963f9fa144cc84c3a10f93933f86 (vía Objaverse) | CC BY 4.0 | Ídem, escala a 3,75 m de largo |
| `public/tex/asphalt_*.ktx2` | Asphalt 031 | ambientCG / Lennart Demes | https://ambientcg.com/a/Asphalt031 | CC0 1.0 | KTX2 del repo |
| `public/tex/gravel_*.ktx2` | Gravel 032 | ambientCG / Lennart Demes | https://ambientcg.com/a/Gravel032 | CC0 1.0 | KTX2 del repo |
| `public/tex/galvanized_*.ktx2` | Sheet Metal 002 | ambientCG / Lennart Demes | https://ambientcg.com/a/SheetMetal002 | CC0 1.0 | KTX2 del repo |
| `public/tex/diamond_*.ktx2` | Diamond Plate 001 | ambientCG / Lennart Demes | https://ambientcg.com/a/DiamondPlate001 | CC0 1.0 | KTX2 del repo |
| `public/basis/*` | Transcoder Basis Universal | Binomial LLC (vía three.js) | https://github.com/BinomialLLC/basis_universal | Apache 2.0 | — |

Los modelos se revisaron: ninguno tiene marcas de terceros visibles. Código portado del configurador de semis del mismo repositorio: `hdr-worker.ts`, `env-assets.ts` (parte), `patch.ts`.
