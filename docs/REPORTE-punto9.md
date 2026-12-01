# Reporte — carga, LODs, materiales, 4 máquinas en el generador, escenas y CAD

Fecha: 2026-12-01 · Rama `claude/focused-babbage-97zile` · Producción: https://surco-configurador.matiascolimodio.workers.dev

Todas las mediciones y capturas se hicieron en este contenedor **sin GPU**: Chromium con WebGL por software
(SwiftShader). Ahí compilar los shaders y dibujar un cuadro a 1920×1080 cuesta ~1 s, así que los tiempos de "modelo
visible" e "interactivo" son mucho peores que en una PC o un celular reales. La red sí es la real (Cloudflare).

## 1. Tiempos de carga (3 corridas sin caché, producción)

`node bench/load.mjs --url https://surco-configurador.matiascolimodio.workers.dev --runs 3 --label despues`
(antes: `bench/load-antes.json`, después: `bench/load-despues.json`). Desktop = 1920×1080 sin limitar; celular =
390×844, CPU 4× más lenta y red "Fast 4G" (9 Mbps, 60 ms). Segundos desde el inicio de la navegación; el "antes" no
tenía marcas, sus valores son los medidos desde afuera.

| Marca | Desktop antes | Desktop después | Celular antes | Celular después |
|---|---|---|---|---|
| js-ready | 0,9 / 0,6 / 0,6 | 1,7 / 0,3 / 0,3 | 4,0 / 3,8 / 3,9 | 1,7 / 1,7 / 1,7 |
| manifest | 7,9 / 7,9 / 7,2 | 1,7 / 0,7 / 0,6 | 10,5 / 10,3 / 10,2 | 2,1 / 3,2 / 2,1 |
| lod2-visible | 27,3 / 32,0 / 32,3 | **5,7 / 4,0 / 3,9** | 22,3 / 21,9 / 21,4 | **6,6 / 7,6 / 6,8** |
| lod0-visible | 27,3 / 32,0 / 32,3 | 18,0 / 15,2 / 15,3 | 42,3 / 42,1 / 43,2 | 20,0 / 20,4 / 19,3 |
| interactive | 9,3 / 9,5 / 8,4 | 8,8 / 6,8 / 6,9 | 10,4 / 10,8 / 10,0 | 9,1 / 10,2 / 9,3 |

- La red ya no bloquea: manifest, LOD2 de la máquina de `?maquina=`, `studio.hdr` y el wasm de Basis se piden en
  paralelo desde el `<head>` (precarga + `fetch` que la reutiliza) y llegan en ~0,3 s en desktop.
- **Objetivo ≤ 2,5 s / ≤ 5 s: no se cumple en esta máquina.** Lo que queda entre `manifest` y `lod2-visible` es
  compilación de shaders y el primer dibujo en el renderizador por software (perfil de CPU: >80 % en SwiftShader).
  No hay GPU acá para medirlo en hardware real; con GPU esa etapa es de decenas de milisegundos.
- `?debug=1` muestra las marcas en pantalla (js-ready, manifest, lod2-visible, lod0-visible, interactive).

## 2. LODs sin salto visual

`node scripts/lod-check.mjs` (corre también al final de `npm run models:build`, y si falla corta el build): misma
cámara con `?lod=0/1/2`, diferencia de color media por zona en grilla 8×8 contra el LOD0, límite 5 %.

| Máquina | LOD1 zona peor | LOD2 zona peor |
|---|---|---|
| Sembradora | 0,83 % | 1,57 % (antes 7,09 %) |
| Cabezal | 2,41 % | 3,52 % |
| Pulverizadora | 0,11 % | 0,22 % |
| Tolva | 1,54 % | 2,46 % |
| Mixer | 2,28 % | 2,55 % |

Comparación: `docs/capturas/reporte/lods-comparacion.jpg` (y cada LOD en `docs/capturas/lods/`).

Qué lo arregló:
- Los LOD1/LOD2 heredan la máscara del LOD0 (oclusión, desgaste, tierra) con un horneado "selected to active"
  (`core.transfer_masks`), sin margen por pieza (pisaba islas vecinas).
- Las tolvas de los cuerpos de siembra se deformaban en el LOD2: el decimado bajaba a 2 % para llegar a un
  presupuesto imposible. Ahora no se deciman piezas de ≤ 160 triángulos, el decimado tiene piso 0,35 y el presupuesto
  LOD2 del cuerpo pasó de 1400 a 2400 (`specs/umbral-ux.json`; el generador avisa que el peor caso queda en 3270).
- Tanques de la sembradora: el LOD2 conserva biseles y paneles del LOD1.

Posters: `public/posters/<máquina>.jpg` desde el LOD0 con la configuración recomendada (`tools/report/posters.mjs`,
parte de `npm run models:build`): sembradora 34 KB, cabezal 22 KB, pulverizadora 9 KB, tolva 18 KB, mixer 19 KB.

## 3. Materiales

Rugosidades: metal_bare 0,40 · metal_disc 0,34 con rayado radial · galvanizado 0,45 con ruido · cromo 0,07. Máscaras
de desgaste/tierra más intensas en paint_main/accent/dark (visibles a 1920×1080, ver capturas de detalle). Brillo
especular de discos y ejes con el refinado activo: `*-estudio-detalle-desktop.png`.

## 4. Las 4 máquinas en el generador

`specs/umbral-{cabezal,pulverizadora,tolva,mixer}.json` → `tools/generator/gen/machines.py`, mismo pipeline (LOD0/1/2,
KTX2, materiales compartidos, calcomanías, AO horneado). Encuadre automático por caja a ~70 % del ancho útil.
El mixer queda en ~45 % del ancho: es más alto que ancho y el encuadre no corta el alto.

## 5–8. Escenas, panel de Campo, config por máquina, refinado

- Ruta → Estudio vuelve a trabajo salvo plegado manual; cotas sólo en Ruta o con el botón "Cotas de transporte"
  (`tests/scene-state.test.ts`).
- Panel de Campo compacto (≤ 56 px, una fila) en ventanas de < 600 px de alto o < 900 px de ancho:
  `sembradora-campo-mobile.png`.
- `?maquina=X` sin `cfg` abre la última configuración guardada de esa máquina, o la recomendada.
- Verificación (`node tools/report/verify-idle.mjs`, resultado en `docs/capturas/reporte/verificacion.json`), con la
  ventana visible y con foco, después de un arrastre corto:

  | Máquina | Refinado arranca tras (quietud) | Cuadro (software) | Etiquetas se ocultan tras puntero quieto | Vuelven al mover | Arrastre corta el refinado | Luminancia p5–p95 |
  |---|---|---|---|---|---|---|
  | Sembradora | 1,71 s | 0,61 s | 6,5 s | 20 ms | sí | 65–244 |
  | Cabezal | 0,97 s | 0,50 s | 5,6 s | 200 ms | sí | 91–244 |
  | Pulverizadora | 1,80 s | 0,39 s | 5,4 s | 220 ms | sí | 189–244 |
  | Tolva | 0,88 s | 0,43 s | 5,1 s | 20 ms | sí | 90–244 |
  | Mixer | 0,93 s | 0,48 s | 5,5 s | 160 ms | sí | 70–244 |

  El refinado espera 0,8 s de escena quieta (medido desde el inicio del cuadro); lo que se ve por encima es la cola
  de cuadros del renderizador por software (el navegador no arranca un cuadro hasta terminar de dibujar los
  anteriores en la CPU). Las etiquetas se ocultan cuando hay 1 s de puntero quieto **y** el refinado ya tiene 2
  muestras: acá eso tarda 4–6 s porque cada muestra es un cuadro de ~0,5 s; con GPU es ~1 s. Fondo de estudio:
  luminancia 191–195. La pulverizadora tiene poco contraste porque casi todo el encuadre es el tanque blanco y un
  botalón fino.
- Errores encontrados y corregidos al verificar: el ruido de punto flotante de OrbitControls cortaba el refinado para
  siempre (ahora se compara con tolerancia); la inercia de la cámara dependía de los cuadros por segundo (con pocos
  fps duraba muchos segundos; ahora dura lo mismo a cualquier fps); si llegaba un cuadro antes de los 0,8 s el
  refinado perdía un ciclo (ahora reprograma la espera), y la espera se contaba desde el fin del dibujo y no desde el
  inicio del cuadro.

## Pruebas

- `npm run typecheck`, `npm run lint`, `npm test` (77 pruebas, incluye `tests/scene-state.test.ts`): OK.
- `npx playwright test e2e/flow.spec.ts e2e/machines.spec.ts e2e/screens.spec.ts`: 14 pasan, 3 omitidas por diseño
  (variantes de celular), 1 falló y se corrigió: el flujo esperaba cotas al plegar en Estudio, que el punto 5 sacó;
  ahora verifica que no aparecen y que se prenden con "Transport dimensions" (pasa). Las capturas de referencia de
  `screenshots/` se regeneraron con los modelos nuevos.
- `node scripts/lod-check.mjs`: las 5 máquinas < 5 %. `node tools/report/cad-e2e.mjs`: pasa.

## Capturas

`docs/capturas/reporte/` — 1920×1080 (`-desktop`) y 390×844 (`-mobile`):
- 5 máquinas en Estudio refinado: `<máquina>-estudio-34-*.png` y detalle `<máquina>-estudio-detalle-*.png`
- Sembradora en Campo y Ruta: `sembradora-campo-*.png`, `sembradora-ruta-*.png`
- LOD0/1/2: `lods-comparacion.jpg`

Se generan con `node tools/report/report-shots.mjs --url <sitio>` (movimiento reducido para que la rotación lenta de
inactividad, que arranca a los 20 s, no corte el refinado del renderizador por software).

## CAD (`npm run cad:import`)

Funciona de punta a punta. `node tools/report/cad-e2e.mjs --import`:
1. `npm run cad:import -- --in tools/cad-import/test/sembradora-4s.step --spec specs/cliente-demo.json`
   → 213 piezas, cuerpo de siembra detectado por repetición (4 instancias, 0,70 m), 142 s.
2. GLB LOD0/1/2 + máscaras KTX2 + `public/models/cliente-demo/manifest.json`.
3. `?brand=cliente-demo`: pide los GLB y máscaras de `/models/cliente-demo/` (todos 200), la biblioteca termina sin
   fallar y 31 mallas usan la máscara horneada del CAD, en desktop y celular.

Capturas: `docs/capturas/cad/cad-desktop.png`, `cad-detalle-desktop.png`, `cad-mobile.png`; resultado
`docs/capturas/cad/cad-e2e.json`.

## Archivos tocados (esta tanda)

- Carga: `src/boot/preload.ts`, `src/boot/family.ts`, `scripts/vite-preload.mjs`, `vite.config.ts`, `src/main.tsx`,
  `src/three/glb/library.ts`, `src/three/MachineView.tsx`, `src/three/loadPhase.ts`, `src/three/Viewer.tsx`,
  `src/three/PostFX.tsx`, `src/three/StudioScene.tsx`, `src/render-kit/{textures,lighting,quality}.ts(x)`,
  `src/ui/LoadMarks.tsx`, `bench/load.mjs`
- LODs y generador: `tools/generator/build.py`, `tools/generator/gen/{core,machines,shapes,frame}.py`,
  `scripts/lod-check.mjs`, `scripts/models-generate.mjs`, `scripts/lib/{pipeline,ao-stats,model-post}.mjs`,
  `specs/umbral-*.json`, `public/models/umbral/*`, `public/posters/*`, `tools/report/posters.mjs`
- Materiales: `src/three/glb/glbMaterials.ts`, `src/three/materials.ts`
- Máquinas: `src/machines/common/GenericMachine.ts`, `src/machines/{header,sprayer,cart,mixer}/*Model.ts`,
  `src/three/CameraRig.tsx`
- Escenas/UI: `src/state/{store,bootstrap}.ts`, `src/ui/ViewerUI.tsx`, `src/three/TransportDims.tsx`,
  `src/ui/styles.css`, `src/three/LabelVisibility.tsx`, `src/render-kit/refine.tsx`
- Pruebas/reporte: `tests/scene-state.test.ts`, `tools/report/{verify-idle,report-shots,cad-e2e}.mjs`

## Comandos

```
npm run typecheck && npm run lint && npm test
npm run models:build -- --spec specs/umbral-ux.json            # y specs/umbral-{cabezal,pulverizadora,tolva,mixer}.json
node scripts/lod-check.mjs --out docs/capturas/lods
node tools/report/posters.mjs
npm run build && python3 deploy/deploy-worker.py
node bench/load.mjs --runs 3 --label despues
node tools/report/verify-idle.mjs --url http://localhost:5199
node tools/report/report-shots.mjs --url http://localhost:5199
node tools/report/cad-e2e.mjs --url http://localhost:5199
npx playwright test e2e/flow.spec.ts e2e/machines.spec.ts e2e/screens.spec.ts
```

## Lo que no se pudo y por qué

- **≤ 2,5 s / ≤ 5 s de LOD2 visible:** no verificable sin GPU. Medido 3,9–5,7 s (desktop) y 6,6–7,6 s (celular),
  con la red ya fuera del camino; el resto es el renderizador por software.
- **Encuadre del mixer** a ~45 % del ancho (limita el alto, no se corta).
- **Presupuesto de triángulos del cuerpo de siembra:** LOD1 3696 (presupuesto 3000) y LOD2 3270 (2400) en el peor
  caso; las piezas que giran (discos, ruedas) no se deciman para no perder la forma ni el brillo.
- **Texto nuevo:** el botón de cotas necesitó la clave `toolbar.dims` en los 4 idiomas.
