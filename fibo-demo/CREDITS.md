# Créditos de medios (fibo-collect-demo)

Todo lo que no es la planta configurable viene de fotos y modelos con licencia libre (CC0); la planta fibo y sus opciones son paramétricas en código. Se sirven desde KV (`fibo-collect-demo-assets`) y se listan en la app (menú "···" → Credits).

| Archivo | Original | Autor | Fuente | Licencia | Proceso |
|---|---|---|---|---|---|
| `public/env/ds_1k.hdr` | Driving School, HDR 1k | Sergej Majboroda | https://polyhaven.com/a/driving_school | CC0 1.0 | Sin cambios; el disco del sol se recorta a 30 en el worker al decodificar |
| `public/env/ds_{2k,4k,6k}.jpg` | Driving School, JPG tonemapeado 8k | Sergej Majboroda | https://polyhaven.com/a/driving_school | CC0 1.0 | Reducido a 2048/4096/6144 px (Lanczos, JPEG 78–82) |
| `public/models/fence_panel_*.glb`, `fence_post_*.glb` | Modular Chainlink Fence (piezas `fence_double` y `post`) | Poly Haven | https://polyhaven.com/a/modular_chainlink_fence | CC0 1.0 | `scripts/models.mjs`: piezas extraídas, alfa de `wire_alpha` unido al color (MASK), meshopt, WebP 512/1024 |
| `public/models/road_barrier_*.glb` | Concrete Road Barrier | Poly Haven | https://polyhaven.com/a/concrete_road_barrier | CC0 1.0 | meshopt, WebP 512 |
| `public/models/tyre_*.glb` | Old Tyre | Poly Haven | https://polyhaven.com/a/old_tyre | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/utility_box_*.glb` | Utility Box 01 | Poly Haven | https://polyhaven.com/a/utility_box_01 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/security_camera_*.glb` | Security Camera 01 | Poly Haven | https://polyhaven.com/a/security_camera_01 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/barrel_*.glb` | Barrel 02 | Poly Haven | https://polyhaven.com/a/Barrel_02 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/crate_*.glb` | Plastic Crate 02 | Poly Haven | https://polyhaven.com/a/plastic_crate_02 | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/models/cement_bag_*.glb` | Cement Bag | Poly Haven | https://polyhaven.com/a/cement_bag | CC0 1.0 | meshopt, WebP 512/1024 |
| `public/tex/asphalt_*.ktx2` | Asphalt 031 | ambientCG / Lennart Demes | https://ambientcg.com/a/Asphalt031 | CC0 1.0 | KTX2 del repo |
| `public/tex/gravel_*.ktx2` | Gravel 032 | ambientCG / Lennart Demes | https://ambientcg.com/a/Gravel032 | CC0 1.0 | KTX2 del repo |
| `public/tex/galvanized_*.ktx2` | Sheet Metal 002 | ambientCG / Lennart Demes | https://ambientcg.com/a/SheetMetal002 | CC0 1.0 | KTX2 del repo |
| `public/tex/diamond_*.ktx2` | Diamond Plate 001 | ambientCG / Lennart Demes | https://ambientcg.com/a/DiamondPlate001 | CC0 1.0 | KTX2 del repo |
| `public/basis/*` | Transcoder Basis Universal | Binomial LLC (vía three.js) | https://github.com/BinomialLLC/basis_universal | Apache 2.0 | — |

Los modelos se revisaron: ninguno tiene marcas de terceros visibles. Código portado del configurador de semis del mismo repositorio: `hdr-worker.ts`, `env-assets.ts` (parte), `patch.ts`.
