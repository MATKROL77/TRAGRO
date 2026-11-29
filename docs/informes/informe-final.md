# Informe final · correcciones de producción e hiperrealismo

Publicado en https://configurador-semirremolques.matiascolimodio.workers.dev · rama `claude/festive-pasteur-15csg6`.

## Antes de leer: la medición con GPU

El pedido pide medir con GPU real y la pestaña visible. **En esta sesión no hubo ninguna GPU
disponible**: el contenedor dibuja por software (SwiftShader) y las carpetas de la PC con Windows
que figuran en Remote Control no se ofrecen a sesiones en la nube, así que no pude conectarla.
Tampoco hay Blender instalado.

Por eso:

- Todo lo que **no depende de la placa** está medido y verificado acá, en la URL pública:
  triángulos y llamadas de dibujo, compilaciones de shaders durante las acciones, trabajo del hilo
  principal (armado de modelos, tareas largas), peso de la primera carga, DPR, encuadres,
  ausencia de puntos de interés, barra en una fila, refinado (que converge y se corta) y consola.
- Los **fps** (60 en escritorio, ≥ 30 en celular) y "ningún cuadro > 50 ms" **no se pueden
  certificar con dibujo por software**: acá cada cuadro tarda 0,4–2 s solo por dibujar. Las tablas
  muestran esos valores tal cual salen, con la causa de cada cuadro largo, y el comando para
  repetir la medición con GPU está al final. No lo doy por cumplido sin esa medición.

{{MEDICIONES}}

## Qué cambié, por punto

| # | Falla | Qué quedó | Archivos |
|---|---|---|---|
| 1 | Puntos blancos | Apagados por defecto en escritorio y celular; se prenden desde **··· → Puntos de interés** (modo explorar) y son más chicos (10 px). Captura PNG, Resumen y PDF salen del lienzo 3D: los puntos son HTML y nunca entran; la imagen og es fija. | `src/state/store.ts`, `src/ui/styles.css`, `tests/e2e/flujo.cjs` |
| 2 | Tolva en Exterior | "Ver en acción" en el predio: compuertas con la cremallera girando **y** lona enrollándose; granos instanciados por boca (estirados según la velocidad), cinta de chorro que se lee a distancia, montón chico sobre la rejilla y polvo leve (solo alta y media), del color del "Producto a cargar". La cámara va a un **3/4 bajo** con bocas y rejilla a la vista. "Volver a cerrar" corta el chorro, cierra y desenrolla. Batea (desde atrás, con la pila), plataforma (3/4 del costado), furgón (desde atrás, puertas a 270°) y Sider (de costado) con su cámara de acción. | `src/ui/mainAction.ts`, `src/ui/ViewerToolbar.tsx`, `src/ui/useShortcuts.ts`, `src/three/bodies/tolva.ts`, `src/three/materials.ts`, `src/three/cargoFx.ts`, `src/three/Scene.tsx`, `src/three/camera.ts`, `src/three/CameraRig.tsx`, `src/three/TrailerObject.tsx` |
| 3 | Refinado | **Opción A** (alta, escritorio, estudio): three-gpu-pathtracer cargado con `import()` recién la primera vez (≈ 200 KB + worker de BVH), escena proxy, filtro de ruido y mezcla dentro del EffectComposer antes del revelado. **Opción B** (media, celulares, Exterior y Ruta): acumulación con jitter subpíxel (AA temporal), disco de luz (sombras suaves acumuladas) y AO. Arranca a los 800 ms, entra con fundido y se corta en el mismo cuadro. Dos errores que explican lo que viste: la acumulación **volvía a empezar de cero cada vez que convergía** (en una GPU, la imagen se refinaba y se "reseteaba" sin parar) y comparaba la cámara con igualdad exacta. `?debug=1` muestra "refinando N/M muestras (modo)" o "tiempo real" y el motivo del último corte. Captura PNG, Resumen y PDF: trazadas en alta/estudio, acumuladas en el resto, con tope de 4 s y barra de progreso. | `src/render-kit/refine/*`, `src/three/ptSource.ts`, `src/three/Effects.tsx`, `src/three/Viewer.tsx`, `src/render-kit/debug/PerfOverlay.tsx`, `package.json` |
| 4 | Ruta fuera de presupuesto | Vidrio del tractor sin transmisión en la ruta (la transmisión redibujaba toda la escena), ruedas en detalle bajo salvo con la cámara cerca, cultivo con densidad por nivel (`instanceCount`, sin regenerar), granos sin dibujar si no hay, ejes fijos en un solo nodo, y en baja solo dan sombra las piezas grandes y la geometría va con chaflanes simples. Árboles del horizonte: impostores; postes, alambrado y cultivo: instanciados en la GPU. | `src/three/Tractor.tsx`, `src/three/parts/tractor.ts`, `src/three/Preloader.tsx`, `src/three/TrailerObject.tsx`, `src/three/Route.tsx`, `src/three/parts/running.ts`, `src/render-kit/quality/shadowBudget.ts`, `src/three/kit/geo.ts` |
| 5 | Resolución | Piso de DPR 1 en todos los niveles (antes 0,75 al mover). La calidad no baja con la pestaña oculta o sin foco, ni en los 2 s siguientes a un cambio de escena. | `src/render-kit/quality/tiers.ts`, `src/render-kit/quality/AdaptiveQuality.tsx`, `src/three/Viewer.tsx` |
| 6 | Tu marca en la Ruta, barra y celular | Cámara lateral a la distancia calculada con el largo del semi, el campo de visión, la proporción del visor y la franja de la barra; lo que queda entre la cámara y el semi (alambrado, postes) no se dibuja. La barra se compacta por escalones (rótulos → lona/eje → captura y pantalla completa → Manejar al menú ···) y entra siempre en una fila. Encuadres con la franja de la barra descontada: en el celular el equipo queda completo por encima. Imágenes de espera regeneradas con el encuadre nuevo. | `src/three/RouteController.tsx`, `src/render-kit/vehicle/roadInstancing.ts`, `src/ui/ViewerToolbar.tsx`, `src/three/camera.ts`, `src/three/CameraRig.tsx`, `public/loading/`, `src/ui/loadingPoses.json` |
| 7 | Hormigón repetido | Dos escalas no conmensurables (una girada) mezcladas por zonas, juntas aserradas a distancias irregulares, tono y rugosidad por losa, manchas, bordes descascarados y desgaste (más oscuro y pulido, con huellas) en la zona de paso. Mismo costo que antes. | `src/three/Exterior.tsx` |
| 8 | Créditos | **Más → Créditos**: autor, fuente y licencia de HDRI (Poly Haven), texturas (ambientCG), tipografías, three.js, pmndrs, postprocessing, N8AO, three-gpu-pathtracer, three-mesh-bvh, Basis, meshoptimizer, jsPDF, r3f-perf. Modelos: propios. | `src/data/credits.ts`, `src/ui/CreditsModal.tsx`, `src/ui/Header.tsx`, `src/App.tsx`, `src/i18n/*.json` (6 claves nuevas), `CREDITS.md` |
| 9 | Manejar | Ya estaba (botón, W/S A/D, joystick táctil, bicicleta + remolque, límites). Ahora vuelve el piloto automático a los **5 s** sin tocar nada y "Ver en acción" manejando suelta los controles y frena a la banquina antes de abrir. Activo en los tres niveles. | `src/three/RouteController.tsx`, `src/render-kit/vehicle/kinematics.ts`, `bench/bench.cjs` |
| 10 | Modelos | Redondeo de 2 segmentos en las piezas grandes y chaflán en las chicas (barras incluidas); chapa trapezoidal real (76 mm) en los laterales del furgón; bulones con arandela y cordones de soldadura en los travesaños; mangueras de freno; desgaste de pintura en los cantos; **AO horneada por vértice** en un worker aparte (BVH con todas las piezas y el piso) que llega a los pocos segundos y se aplica sin recompilar. Ya estaban y se mantienen: dibujo y texto del flanco de las cubiertas (mapa normal), tuercas instanciadas, mazas, barreros, lona con comba y arrugas, correas y hebillas instanciadas del Sider, suciedad por altura, piel de naranja, tractor con vidrio con transmisión, faros, espejos, tanques, quinta rueda y duales. Color RAL y de lona cambian como antes. | `src/three/kit/geo.ts`, `src/three/kit/asm.ts`, `src/three/kit/vertexAO.ts`, `src/three/aoWorker.ts`, `src/three/aoBaker.ts`, `src/three/bodies/furgon.ts`, `src/three/parts/chassis.ts`, `src/three/parts/running.ts`, `src/render-kit/materials/patch.ts`, `src/three/materials.ts`, `tests/unit/presupuesto.test.ts` |

{{CAPTURAS}}

## Decisiones que tomé por mi cuenta

- **Path tracing solo en el estudio.** El predio y la ruta tienen pisos y objetos que ubica o pinta
  un shader (juntas del hormigón, asfalto, alambrado y cultivo que se mueven en la GPU); el path
  tracer no ejecuta esos shaders y los vería en otro lugar o lisos. Ahí corre la opción B.
- **El piso y el fondo del estudio quedan rasterizados** bajo el equipo trazado (fondo transparente
  del path tracer): sin el piso de reemplazo, la imagen trazada se veía más ruidosa y con otro tono.
- **El rotulado del cliente va como calco** en el path tracer (en la pintura se proyecta por shader).
- **AO por vértice en vez de segundo UV:** no hay Blender; los modelos son paramétricos (cambian con
  cada medida), así que se hornea al vuelo, en un worker, para cada configuración.
- **LOD de ruedas con histéresis propia** en vez de `<Detailed>` de drei: las ruedas son instancias.
- **Rotación de vidriera a los 45 s** (antes 20 s), para que la imagen refinada se pueda mirar.
- **Calidad baja con menos detalle geométrico** (chaflanes simples, sin AO por vértice) para que la
  Ruta entre en 300 k triángulos y 120 llamadas.
- **La imagen og sigue fija:** generar una por configuración necesita un servidor que dibuje 3D.

## Lo que no se pudo hacer y qué quedó funcionando

| Qué | Por qué | Alternativa funcionando |
|---|---|---|
| Medir 60 / 30 fps con GPU real | Sin GPU en la sesión ni PC conectable | Medición completa de causas de tirones (CPU) y presupuestos en la URL pública; comando para repetir con GPU abajo |
| AO en un segundo UV con Blender | Blender no está disponible | AO por vértice horneada con rayos en un worker |
| Dibujo de las cubiertas como geometría | Multiplicaría los triángulos por 12 ruedas | Mapa normal con dibujo y texto del flanco |

## Cómo repetir la medición con GPU

```bash
npm run bench -- --gpu --headed --url=https://configurador-semirremolques.matiascolimodio.workers.dev
```

```bash
npm run bench -- --gpu --headed --perfil=celular --url=https://configurador-semirremolques.matiascolimodio.workers.dev
```

Si algún nivel no llega, la técnica se apaga en ese nivel en `src/render-kit/quality/tiers.ts`.
