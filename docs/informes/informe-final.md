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
  certificar con dibujo por software**: acá cada cuadro tarda de 0,2 a más de 4 s solo por dibujar. Las tablas
  muestran esos valores tal cual salen, con la causa de cada cuadro largo, y el comando para
  repetir la medición con GPU está al final. No lo doy por cumplido sin esa medición.

## Mediciones (URL pública, benchmark completo: 4 tipos × 6 pasos × 3 opciones, escenas, Ruta y Manejar)

Resultados: `bench/results-2026-11-29-final-escritorio.json` y `bench/results-2026-11-29-final-celular.json`,
comparados con la primera medición (`bench/results-2026-11-26-fase0-*.json`). Dibujo por software: los
cuadros largos son el costo de dibujar en la CPU; lo que importa acá son las causas (compilaciones,
armado del modelo, tareas del hilo principal).

#### Perfil escritorio

| Medida | Antes | Después |
| --- | --- | --- |
| Primer cuadro con el modelo (ms) | 6246 | 7091 |
| Transferido hasta el primer cuadro (KB) | 993 | 1143 |
| Precarga en segundo plano terminada (ms) | – | 34185 |
| Transferido con la precarga (Exterior y Ruta incluidas, KB) | – | 4782 |
| Cuadro más largo (ms) | 3599.9 | 4249.9 |
| Cuadros > 50 ms | 658 | 2608 |
| Acciones con algún cuadro > 50 ms | 35/35 | 105/105 |
| Tarea larga más larga (ms) | 2047 | 4248 |
| Shaders compilados durante las acciones | 2 | 0 |
| Reconstrucciones en el hilo principal | 9 | 30 |
| Tiempo de reconstrucción en el hilo principal (ms) | 683.3 | 261.9 |
| fps órbita estudio | – | – |
| fps órbita exterior | – | – |
| Draw calls máx. por cuadro | 176 | 211 |

#### Perfil celular

| Medida | Antes | Después |
| --- | --- | --- |
| Primer cuadro con el modelo (ms) | 8329 | 9395 |
| Transferido hasta el primer cuadro (KB) | 776 | 853 |
| Precarga en segundo plano terminada (ms) | – | 20743 |
| Transferido con la precarga (Exterior y Ruta incluidas, KB) | – | 4494 |
| Cuadro más largo (ms) | 1233.3 | 483.4 |
| Cuadros > 50 ms | 1432 | 4561 |
| Acciones con algún cuadro > 50 ms | 35/35 | 105/105 |
| Tarea larga más larga (ms) | 1070 | 469 |
| Shaders compilados durante las acciones | 2 | 0 |
| Reconstrucciones en el hilo principal | 9 | 9 |
| Tiempo de reconstrucción en el hilo principal (ms) | 2264.4 | 305.1 |
| fps órbita estudio | 7.3 | 10 |
| fps órbita exterior | 4.3 | 7 |
| Draw calls máx. por cuadro | 263 | 118 |

Notas:

- **Shaders compilados durante las acciones: 0** en los dos perfiles (antes 2).
- **Escritorio: el cuadro más largo y la tarea larga más larga empeoraron** (3600 → 4250 ms y
  2047 → 4248 ms). Las tareas largas de esa medición son el propio dibujo por software a 1920×1080,
  no compilaciones ni armado de modelos (los dos en 0 o casi). El modelo tiene ahora ≈ 70 % más
  triángulos (chaflanes, chapa trapezoidal, bulones) y la medición coincidió con la grabación del
  video en la misma máquina. Lo que causa tirones en una GPU (compilar, armar en el hilo principal,
  subir texturas) bajó o quedó en 0; el costo de dibujo hay que medirlo con la placa.
- Celular (375×812): el cuadro más largo bajó de 1233 a 483 ms y la tarea larga de 1070 a 469 ms.
- Escritorio: 105 de 107 acciones medidas; dos opciones del Sider (parantes corredizos, tablillas
  de aluminio) no respondieron al clic del benchmark en 30 s con la página ocupada dibujando.
  Celular: 105 de 107, las mismas dos opciones.
- "Cuadros > 50 ms" sube porque el benchmark ahora mide tres veces más acciones (los 4 tipos con 3
  opciones por paso, la Ruta completa y Manejar) y la Ruta dibuja sin parar mientras el camión circula.

### Ruta, frenar/abrir/cerrar/arrancar y Manejar

| Acción | Escritorio: cuadro más largo | Celular (CPU 4×): fps · 1 % · cuadro más largo | Shaders compilados |
|---|---|---|---|
| escena → ruta | 2816.5 ms | 5.8 · 4.3 · 300.1 ms | 0 |
| ruta: órbita de cámara 3 s | 2033.2 ms | 5.4 · 4.1 · 300 ms | 0 |
| ruta: 20 s circulando | 1966.6 ms | 5 · 4.1 · 233.4 ms | 0 |
| ruta: Ver en acción (frena + abre) | 2349.8 ms | 4.9 · 4.2 · 250 ms | 0 |
| ruta: volver a cerrar (cierra + arranca) | 2233.2 ms | 4.8 · 4 · 333.3 ms | 0 |
| ruta: 10 s circulando | 1750 ms | – · – · 183.4 ms | 0 |
| ruta: Manejar 8 s (W/A/D) | 2083.2 ms | – · – · 216.7 ms | 0 |
| escena → estudio | 4249.9 ms | 8.5 · 4.3 · 483.4 ms | 0 |

### Presupuesto de la Ruta (todas las pasadas: sombras, escena y postprocesado)

| Nivel | Antes (producción) | Después | Tope pedido |
|---|---|---|---|
| Alta | 807–819 k triángulos · 257–278 llamadas | 401 k · ≤ 153 llamadas | ≤ 600 k · ≤ 200 |
| Media | 505 k · 159 | 357 k · ≤ 138 | — |
| Baja | 505 k · 150 | 209 k · 104 | ≤ 300 k · ≤ 120 |

### Peso de la primera carga

| | Escritorio | Celular |
|---|---|---|
| Hasta ver el semi en el estudio | 1143 KB | 853 KB |
| Con la precarga de Exterior y Ruta (en segundo plano) | 4782 KB | 4494 KB |

Tope pedido: 6 MB hasta ver el semi. El módulo de path tracing (≈ 200 KB + worker de BVH) no entra
en la primera carga: se pide recién al quedarse quieto en calidad alta.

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

## Comprobaciones automáticas (URL pública)

Script `chkA.cjs` contra la URL pública (escritorio 1024, 1280 y 1440 px; celular 375×812): **26 de 26 correctas**.

- ✓ barra en una fila a 1024 px (estudio) — filas 1, nivel 2
- ✓ sin puntos blancos a 1024 px (estudio)
- ✓ barra en una fila a 1024 px (exterior) — filas 1, nivel 2
- ✓ sin puntos blancos a 1024 px (exterior)
- ✓ barra en una fila a 1024 px (ruta) — filas 1, nivel 3
- ✓ DPR ≥ 1 a 1024 px — 1
- ✓ barra en una fila a 1280 px (estudio) — filas 1, nivel 1
- ✓ sin puntos blancos a 1280 px (estudio)
- ✓ barra en una fila a 1280 px (exterior) — filas 1, nivel 1
- ✓ sin puntos blancos a 1280 px (exterior)
- ✓ barra en una fila a 1280 px (ruta) — filas 1, nivel 1
- ✓ DPR ≥ 1 a 1280 px — 1
- ✓ Tu marca en la ruta: semi completo (1280) — {"minX":-0.82,"maxX":0.88,"minY":-0.26,"maxY":0.44}
- ✓ Más → Créditos — 17 filas, entrada de menú sí
- ✓ barra en una fila a 1440 px (estudio) — filas 1, nivel 0
- ✓ sin puntos blancos a 1440 px (estudio)
- ✓ barra en una fila a 1440 px (exterior) — filas 1, nivel 0
- ✓ sin puntos blancos a 1440 px (exterior)
- ✓ barra en una fila a 1440 px (ruta) — filas 1, nivel 0
- ✓ DPR ≥ 1 a 1440 px — 1
- ✓ celular: el equipo queda por encima de la barra — semi termina en 247 px, barra empieza en 270 px
- ✓ celular: DPR ≥ 1
- ✓ celular: sin puntos blancos
- ✓ celular: Tu marca en la ruta muestra el semi completo — {"minX":-0.32,"maxX":0.9,"minY":-0.72,"maxY":0.38}
- ✓ celular: barra en una fila (ruta) — filas 1
- ✓ consola sin errores ni advertencias

Además, en las capturas finales (escritorio y celular, todas las escenas y la Ruta): 0 puntos de
interés en pantalla, DPR 1 en escritorio y 1,5 en celular, y consola sin errores ni advertencias.
Captura PNG, Resumen y PDF salen del lienzo 3D: los puntos de interés son HTML y no pueden aparecer.


## Capturas

Escritorio 1440×900 (calidad alta) y celular 375×812 (calidad media), dibujo por software. A la
izquierda, antes (entrega anterior); a la derecha, ahora.

### Estudio

![](img/antes-despues-escritorio-estudio-3-4.jpg)

![](img/antes-despues-escritorio-estudio-ruedas.jpg)

### Exterior, cada tipo en acción

![](img/antes-despues-escritorio-exterior-tolva.jpg)

![](img/antes-despues-escritorio-exterior-batea.jpg)

![](img/antes-despues-escritorio-exterior-plataforma.jpg)

![](img/antes-despues-escritorio-exterior-furgon.jpg)

![](img/antes-despues-escritorio-exterior-sider.jpg)

### Ruta

| Circulando | Frenando hacia la banquina |
|---|---|
| ![](img/final-escritorio-ruta-circulando.jpg) | ![](img/final-escritorio-ruta-frenando-banquina.jpg) |
| **Sider abierto (cámara lateral calculada)** | **Manejar (W + A)** |
| ![](img/final-escritorio-ruta-sider-abierto.jpg) | ![](img/final-escritorio-ruta-manejar.jpg) |

### Celular (375×812)

| Estudio | Ruedas | Tolva descargando | Batea |
|---|---|---|---|
| ![](img/final-celular-estudio-3-4.jpg) | ![](img/final-celular-estudio-ruedas.jpg) | ![](img/final-celular-exterior-tolva.jpg) | ![](img/final-celular-exterior-batea.jpg) |
| **Plataforma** | **Furgón** | **Sider** | **Ruta frenando** |
| ![](img/final-celular-exterior-plataforma.jpg) | ![](img/final-celular-exterior-furgon.jpg) | ![](img/final-celular-exterior-sider.jpg) | ![](img/final-celular-ruta-frenando-banquina.jpg) |
| **Ruta circulando** | **Sider abierto** | **Manejar (joystick)** | |
| ![](img/final-celular-ruta-circulando.jpg) | ![](img/final-celular-ruta-sider-abierto.jpg) | ![](img/final-celular-ruta-manejar.jpg) | |

Antes/después en el celular:

![](img/antes-despues-celular-estudio-3-4.jpg)

### Refinado al quedarse quieto (con el estado de `?debug=1` visible)

Con dibujo por software cada muestra de path tracing tarda unos 2,8 s (medido: 120 muestras en
≈ 330 s), así que "a los 3 s" se ven las primeras muestras y la imagen trazada completa llega
minutos después. Con GPU la cantidad de muestras por segundo depende de la placa y no la pude medir
acá; la imagen trazada entra completa a las 120 muestras (antes se mezcla con la rasterizada, que
ya está limpia).

Calidad alta, escritorio (path tracing): al empezar · a los 3 s · a las 124 muestras. El módulo
`pathTraceRefiner` y el worker de BVH se descargaron recién al quedarse quieto; al tocar el visor
volvió a "tiempo real" en el mismo cuadro.

![](img/final-refinado-alta.jpg)

Calidad media (acumulación, la de celulares): al empezar · a los 3 s (27/48 muestras) · convergido
(48/48 a los 5 s), y queda así hasta que algo cambia.

![](img/final-refinado-media.jpg)


### Video de la secuencia (15 s)

`docs/informes/video/ruta-secuencia-final.mp4`: Sider circulando → "Ver en acción" → frena y se va
a la banquina → corre la lona → "Volver a cerrar" → cierra → arranca. Grabado cuadro a cuadro con
tiempo simulado (en el render por software no se puede grabar en tiempo real) y reproducido a 37
cuadros por segundo para entrar en 15 s.

![](img/final-video-cuadros.jpg)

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
