# Informe · auditoría de diciembre (8 fallas)

Publicado en https://configurador-semirremolques.matiascolimodio.workers.dev · rama `claude/festive-pasteur-15csg6`.

## Lo que no pude hacer, dicho primero

**En esta sesión no hubo GPU.** El contenedor dibuja por software (SwiftShader) y la PC con Windows que figura en
Remote Control no ofrece sus carpetas a sesiones en la nube (lo volví a consultar hoy: "not_available"). Tampoco
hay Blender. Con dibujo por software un cuadro del Estudio tarda 0,3–1 s y uno de la Ruta en escritorio hasta 2 s
**solo por rasterizar en la CPU**, así que:

- **No puedo certificar** "60 fps escritorio", "≥ 30 fps celular", "ningún cuadro > 50 ms" ni "cambio de escena
  ≤ 600 ms en escritorio" con la medición pedida (GPU real, pestaña visible). Esas cifras, medidas acá, salen
  dominadas por el rasterizador y figuran tal cual en las tablas.
- Lo que **no depende de la placa** sí está medido y corregido: el trabajo del hilo principal por cuadro y por
  acción. Agregué al benchmark dos medidas nuevas, independientes de la GPU (ver punto 8): **CPU por cuadro** (todos
  los `useFrame` + todas las pasadas de `renderer.render`) y **la tarea de JavaScript más larga** de cada acción
  (perfil de CPU de V8; las llamadas WebGL —que con SwiftShader esperan al rasterizador— no cuentan). Resultado
  en la URL pública: **escritorio, ninguna acción por encima de 50 ms** (máx. 32,5 ms; CPU por cuadro 2 ms de
  promedio); **celular con CPU 4×, 3 de 201 acciones apenas por encima** (50,8–58,4 ms, cambios de modelo en los que
  cae una recolección de basura; con CPU real son ≈ 13–15 ms). Antes de esta tanda el celular tenía tareas de hasta
  118,6 ms y cuadros de CPU de hasta 529 ms.
- Para cerrar la certificación con GPU hay un solo comando (al final). No lo doy por cumplido sin esa corrida.

## 1 · "Tu marca": lateral iluminado (ΔE < 10 en las tres escenas)

**Qué pasaba.** En la Ruta la cámara de "Tu marca" miraba el lateral del lado de la sombra (el sol de la escena
viene del lado +z): el RAL 3020 se veía casi bordó.

**Qué cambié.** `src/three/RouteController.tsx`: en el paso "Tu marca" la cámara se ubica del lado del sol
(mismo encuadre, espejado) y el rango que despeja los objetos del costado de la ruta (`uClear`) pasa a ese
lado. Estudio y Exterior ya tenían el lateral a la luz (se midieron igual). No toqué luces ni materiales.

**Medición** (`tests/e2e/color.cjs`): parche del lateral promediado en pantalla contra el sRGB del RAL
elegido (RAL 3020 = `#BB1E10`), CIEDE2000.

| Escena | Parche medido | ΔE00 (ΔE76) | Antes |
|---|---|---|---|
| Estudio | rgb(195, 43, 23) | **2,8** (3,2) | 2,8 |
| Exterior | rgb(166, 3, 2) | **5,3** (6,4) | 5,2 |
| Ruta | rgb(166, 18, 4) | **4,7** (6,5) | 21,6 |

Capturas: [`docs/capturas/marca/`](../capturas/marca/) (vista y parche medido por escena).

## 2 · Manejar se apaga solo; joystick y ayuda solo con Manejar

**Qué cambié.**
- `src/state/store.ts` (`setUi`): Manejar se apaga al salir de la Ruta, al entrar a "Tu marca" y al abrir el
  Resumen o la Cotización.
- `src/ui/ViewerToolbar.tsx` y `src/ui/mainAction.ts`: "Ver en acción" con Manejar activo lo apaga y le pide
  la acción al piloto automático (frena → abre).
- `src/ui/DriveJoystick.tsx` + `src/ui/styles.css`: el joystick y la ayuda de teclado solo existen con Manejar
  activo en la Ruta. En el celular: abajo a la izquierda, 64 px, 78 % de opacidad, encima de la barra del visor.

**Verificación** (`tests/e2e/verificacion.cjs`, 26 comprobaciones en verde): las cinco reglas de apagado, "Ver
en acción" con Manejar → piloto automático → `ABRIENDO`, joystick oculto fuera de Manejar (escritorio y
celular), y en el celular: abajo a la izquierda, semitransparente, por encima del borde inferior del visor, sin
tocar la barra y **sin tapar el camión** (rectángulo del camión en pantalla medido en 6 momentos mientras
circula: 0 superposiciones).
Capturas: [`docs/capturas/verificacion/`](../capturas/verificacion/) (`manejar-*`, `joystick-*`).

## 3 · Path tracing sin trabas al prepararse

**Qué cambié.**
- `src/render-kit/refine/ptSceneWorker.ts` (nuevo): la escena del path tracer (fusión de geometrías, BVH, texturas
  de atributos e índices de material) y las tablas de muestreo del entorno se arman **en un Web Worker**, con el
  mismo código de la biblioteca.
- `src/render-kit/refine/pathTraceRefiner.ts`: en el hilo principal solo se suben esas texturas, de a una (y de a
  una capa) por tramo ocioso; el entorno se lee de la GPU con lectura asíncrona; las texturas de los materiales se
  copian de a una capa.
- `src/render-kit/refine/PathTraceRefine.tsx`: la preparación arranca recién **después de la primera
  interacción**, en `requestIdleCallback`, una sola vez. El shader se compila con `renderer.compileAsync`.
- `src/three/Effects.tsx`: **si la GPU no tiene `KHR_parallel_shader_compile`, se usa la opción B** (acumulación
  con sombras suaves, antialiasing temporal y AO), que no compila nada pesado. Decisión: con un shader de este
  tamaño, compilarlo "en tramos" no es posible (la compilación de WebGL es una sola llamada), así que sin
  compilación en paralelo no hay forma de que no trabe.
- `?debug=1` muestra el estado: "path tracing: preparando 40 %" → "listo".

**Medición** (`tests/e2e/pathtracer.cjs`, forzado con `?pt=1` porque SwiftShader no tiene la extensión):
el panel muestra preparando 0 %, preparando 20 %, preparando 45 %, preparando 75 % … → listo. La escena (152 k triángulos) se arma en el worker en 1,7 s fuera del hilo principal. **Tramo de JavaScript más largo de la preparación y del arranque: 35 ms** (criterio: ningún cuadro > 50 ms). Las subidas de textura de esos tramos, con dibujo por software, esperan hasta 121 ms a que el rasterizador termine lo que tiene en cola; con GPU son subidas de una textura por tramo. Captura: `docs/capturas/verificacion/pathtracer-debug.png`.

## 4 · Cartel de carga con progreso real

**Qué cambié.** `src/state/loadProgress.ts` (nuevo): el porcentaje sale de etapas reales —descargas críticas
(HDR del estudio, módulo de efectos), modelo armado y primeros cuadros dibujados—, no de `useProgress`. Las
precargas posteriores (Exterior, Ruta, tractor, path tracer) no cuentan. `src/three/Viewer.tsx` (`ReadySignal`):
"listo" al segundo cuadro con el semi completo; `src/App.tsx` y `src/ui/LoadingScreen.tsx`: el cartel se funde en
ese momento. `src/three/Studio.tsx`: HDR del estudio de 256 px en celular.

**Medición** (`tests/e2e/verificacion.cjs`): en la URL pública el porcentaje avanzó 5 % → 35 % → 50 % → 75 % → 88 % → 100 % sin quedar fijo; el semi quedó completo a los 9,2 s y el cartel empezó a fundirse 1 cuadro después (48 ms con dibujo por software). Transferido hasta ver el semi: **1,15 MB** (2,79 MB sin comprimir) en 14 pedidos.
Capturas: `carga-1-cartel.png`, `carga-2-semi-visible.png`.

## 5 · Cambio de escena con transición

**Qué cambié.** `src/three/Scene.tsx`: si la escena ya está preparada (lo normal: se preparan y compilan en
momentos ociosos después de la carga), el cambio es un fundido cruzado dentro de la GPU; si no, aparece **en el
acto** un velo con indicador (`SceneVeil`, `src/three/Viewer.tsx`) — nunca la escena vieja congelada. Cada cambio
queda medido en `window.__cambiosEscena` (clic → primer cuadro de la escena nueva). Además, la sombra de contacto
del Estudio (`src/three/ContactShadow.tsx`) ya no se recalcula dentro del cuadro del cambio sino en su propia tarea.

**Medición** (`tests/e2e/escenas.cjs`): en la URL pública, con las escenas ya preparadas: celular (CPU 4×) exterior 1,73 s, ruta 0,66 s, estudio 0,71 s; escritorio exterior 3,02 s, ruta 2,83 s, estudio 2,56 s. En frío (clic apenas carga) aparece el velo en el acto (capturas `docs/capturas/escenas/*-frio-transicion.png`). La parte de la app (clic → escena aplicada) es de 3–25 ms; el resto son 3 cuadros de dibujo, que en escritorio con SwiftShader tardan 0,3–1,1 s cada uno.

## 6 · Panel de debug

`src/render-kit/debug/PerfOverlay.tsx`: arriba a la derecha del visor, en el espacio libre a la derecha de la
tarjeta de precio, plegable con su botón (recuerda el estado). Verificado (`verificacion.cjs`): no se superpone con
los botones de escena, la barra del visor, la tarjeta de precio, el panel derecho ni la ayuda de Manejar, en Estudio
y en Ruta con Manejar activo. Capturas: `debug-1-abierto-estudio.png`, `debug-2-abierto-ruta-manejar.png`,
`debug-3-plegado.png`.

## 7 · Realismo en tiempo real (sin refinado)

**Qué cambié** (todo procedural; sin Blender en esta sesión):
- **Lonas** (`src/three/parts/tarp.ts`, `src/three/kit/tex.ts`, `src/three/materials.ts`): la de la tolva apoya en
  cada arco (cresta marcada) y hace panza entre arcos; ondulación fija de la tela; mapa normal de tela (trama +
  pliegues + ruido) con brillo de tela (`sheen`); dobladillo, **ojales cada 40 cm**, correas tensoras con gancho
  cada 1,2 m. Sider: cinco filas de vértices con panza entre correas y las correas/hebillas a la vista.
- **Pintura** (`materials.ts`): laca (`clearcoat` 0,72) con reflejo del HDR, piel de naranja leve en el relieve de
  la laca, desgaste en aristas y suciedad abajo (ya estaban).
- **Ruedas** (`src/three/parts/wheels.ts`, `materials.ts`): dibujo de la banda más profundo en el normal map,
  texto en relieve en el flanco; **mazas y tuercas en metal anisotrópico**; **sombra de contacto bajo cada rueda**
  (también en Exterior y Ruta), que se oculta si el eje está levantado.
- **Detalle**: cadenas de seguridad (`chassis.ts`), cajón de herramientas con bisagras y cerradura
  (`accessories.ts`); soldaduras, bulones, mangueras de freno, calcos de velocidad máxima y bandas reflectivas con
  textura ya estaban. AO horneado por vértice en tiempo real (worker) ya estaba.

**Antes / después, mismo encuadre, tiempo real** (`tests/e2e/realismo.cjs`): [`comparacion.jpg`](../capturas/realismo/comparacion.jpg)
(Estudio 3/4, detalle de rueda, detalle de lona; los originales en `antes/` y `despues/`).

**Presupuesto** (triángulos por cuadro, todas las pasadas, cámara en movimiento = sin refinado):

| Equipo (el más completo de cada tipo) | Estudio | Ruta (calidad alta, con tractor) |
|---|---|---|
| Tolva tridem con todos los accesorios | 318 k | 422 k |
| Sider completo (techo corredizo, parantes corredizos, tridem…) | 329 k | 432 k |
| Térmico (puertas 1 + lateral, cortinas, rieles de carne…) | 359 k (picos 377 k) | 460 k |
| Perforadora | 345 k | 441 k |
| **Límite pedido** | **≤ 400 k** | **≤ 600 k** |

En el Estudio con el tractor a la vista (opcional, no es equipamiento) son 470–510 k.

## 8 · Rendimiento verificado

### Cómo medí sin GPU

`bench/bench.cjs` recorre todo como un comprador: los **8 tipos**, los **6 pasos** con 3 cambios por paso
(medidas, opciones, interruptores, colores), "Ver en acción" en Estudio y Exterior, cambios de escena con órbita,
la Ruta (20 s circulando → frenar + abrir → cerrar + arrancar → 10 s circulando), Manejar 8 s (W/A/D), "Tu marca"
desde la Ruta y la activación y el corte del refinado. Perfiles: escritorio 1920 × 1080 y celular 375 × 812 con
CPU 4× más lenta.

Por cada acción guarda, además de lo de siempre (fps, 1 %, cuadro más largo del navegador y su causa), dos
medidas nuevas que no dependen de la placa:

- **CPU por cuadro**: del primer `useFrame` al final de la última pasada de `renderer.render` (incluye las
  llamadas WebGL). Con GPU, el cuadro dura como mínimo esto.
- **Tarea de JavaScript más larga** (perfil de CPU de V8): tramos continuos de JavaScript y recolección de
  basura; no cuentan las llamadas WebGL (con SwiftShader esperan al rasterizador) ni la serialización del propio
  Playwright.

La corrida completa usa el modo proxy (dibujo a resolución reducida, para que SwiftShader no tape todo); la
corrida comparable repite exactamente la modalidad de la primera medición (fase 0: sin proxy, recorrido corto).

### Lo que encontré y corregí (causa de cada cuadro > 50 ms de CPU)

Corrida de diagnóstico en el celular (CPU 4×) antes de corregir: tareas de JavaScript de **118,6 ms** (cambio de
largo), **80 ms** (cambio de tipo), **69 ms** (ejes), 54 ms (ejes 1+1+1); cuadros de CPU de hasta 529 ms en cambios
de escena. Causas y arreglos:

| Causa | Dónde | Arreglo |
|---|---|---|
| Un cuadro entero cada 2 s sin interacción, solo para contar inactividad | `CameraRig.tsx` | Un temporizador único despierta el render cuando corresponde |
| El esqueleto del modelo normalizaba y fusionaba cientos de triángulos de relleno que después se tiraban | `kit/asm.ts`, `kit/geo.ts` | En modo esqueleto no se fusiona; un único relleno compartido e inmutable |
| La lona nueva (panza + pliegues) recalculaba todo con `computeVertexNormals` | `parts/tarp.ts` | Filas precalculadas, escritura directa, normales de grilla por diferencias |
| La sombra de contacto del Estudio redibujaba la escena (con sombras) dentro del cuadro del cambio | `ContactShadow.tsx` | En su propia tarea y sin redibujar el mapa de sombras |
| Armado del modelo + cuadro del fundido en la misma tarea | `TrailerObject.tsx`, `Tractor.tsx` | El cambio va en la tarea siguiente |
| Layout sincrónico (`scrollTo` + `scrollIntoView`) en el mismo tramo que el render de React del paso | `ui/StepsPanel.tsx` | En el cuadro siguiente |
| Primer uso de cada material (lectura de uniformes + subida de texturas) en el primer cuadro de cada tipo | `precompile/compile.ts`, `Preloader.tsx` | `warmMaterials`: de a tramos de 6 ms en la precarga |
| Primer uso del grano, chorro y polvo en el primer "Ver en acción" | `TrailerObject.tsx` | `warmHidden` en un momento ocioso tras cada modelo |
| Consulta sincrónica del registro de compilación de cada programa | `Viewer.tsx` | `checkShaderErrors` solo con `?debug` |
| Cambio de escena ya preparada que igual esperaba `import()` + `prepare()` (1,1–2,6 s con dibujo por software) | `Scene.tsx` | Se aplica en el acto |
| HDR del exterior decodificado en el hilo principal (60–70 ms) | `outdoor.ts`, `hdrWorker.ts` (nuevo) | En un worker |
| Exterior y Ruta armados en una sola tarea (58–75 ms) | `Exterior.tsx`, `Route.tsx`, `kit/tex.ts` | En tramos; el ruido del piso de a octavas |
| Tabla de muestreo del path tracer barajada en su primer cuadro (35 ms) | `pathTraceRefiner.ts` | En la preparación, en un momento ocioso |
| `compileAsync` sin la extensión: compila igual en el acto y deja un aviso en la consola | `precompile/compile.ts` | `compile` directo cuando falta la extensión |

### Resultado: benchmark completo (URL pública, `bench/results-2026-12-01.json`)

Modo proxy (resolución reducida). Las columnas de fps y cuadro máximo son las de SwiftShader (no representativas); **CPU por cuadro** y **tarea JS** son las que valen sin GPU.

#### Escritorio (1920 × 1080)

| Acción | n | fps prom. | fps 1 % | cuadro máx. (ms) | CPU/cuadro prom. / máx. (ms) | tarea JS máx. (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| Estudio: órbita de cámara | 1 | 1.7 | 1.6 | 1799.9 | 2.3 / 3.6 | 3.9 |
| Estudio: refinado (se activa quieto) | 1 | 1.7 | 1.6 | 666.7 | 3.2 / 17.1 | 3.4 |
| Estudio: corte del refinado al mover | 1 | 1.6 | 1.5 | 683.3 | 2.1 / 3.4 | 4.2 |
| Cambio de tipo | 9 | 1.7 | 0.7 | 1483.2 | 2.2 / 9.5 | 25.1 |
| Cambio de paso | 40 | 1.9 | 1.1 | 850 | 1.8 / 7.4 | 14.8 |
| Cambios de opción (medidas, opciones, colores) | 106 | 1.8 | 0.7 | 1583.3 | 2 / 13.4 | 32.5 |
| Ver en acción / volver (Estudio) | 16 | 2.1 | 1.3 | 750.1 | 1.9 / 6.8 | 7.1 |
| Ver en acción / volver (Exterior) | 16 | 0.8 | 0.7 | 2283.3 | 2.1 / 8.7 | 11 |
| Escena → Exterior (clic → escena: 2036 ms) | 1 | – | – | 2016.6 | 2.3 / 3.2 | 5.6 |
| Exterior: órbita | 1 | 0.8 | 0.7 | 1483.3 | 1.9 / 3.5 | 3.6 |
| Escena → Ruta (clic → escena: 3891 ms) | 1 | 0.9 | 0.7 | 2433.3 | 2.4 / 7.9 | 7.3 |
| Ruta: órbita | 1 | – | – | 1950 | 2.2 / 3.6 | 6 |
| Escena → Estudio (clic → escena: 4303 ms) | 1 | 2.1 | 1.1 | 3816.5 | 1.9 / 5.3 | 9.3 |
| Ruta: circulando | 2 | – | – | 2033.2 | 2.9 / 5.3 | 13.3 |
| Ruta: frenar + abrir | 1 | – | – | 2483.2 | 3.6 / 10 | 12.9 |
| Ruta: cerrar + arrancar | 1 | – | – | 2483.2 | 4 / 19.9 | 22.7 |
| Ruta: Manejar | 1 | – | – | 2066.6 | 5.1 / 13.7 | 11.7 |
| Ruta: Tu marca (apaga Manejar) | 1 | – | – | 1900 | 3.2 / 5.6 | 10.8 |

Acciones: 201 · tarea JS más larga: 32.5 ms · CPU por cuadro máx.: 19.9 ms · acciones con JS > 50 ms: 0 · errores de consola: 0
Carga: primer cuadro con el modelo 8285 ms · 1174 KB · precarga en segundo plano 41826 ms (4068 KB en total)

#### Celular (375 × 812, CPU 4×)

| Acción | n | fps prom. | fps 1 % | cuadro máx. (ms) | CPU/cuadro prom. / máx. (ms) | tarea JS máx. (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| Estudio: órbita de cámara | 1 | 7.2 | 0.7 | 1400 | 8.8 / 37.3 | 35.2 |
| Estudio: refinado (se activa quieto) | 1 | 2.2 | 1.1 | 333.3 | 9.7 / 19.2 | 19 |
| Estudio: corte del refinado al mover | 1 | 8 | 3.2 | 150 | 9.3 / 27.7 | 27 |
| Cambio de tipo | 9 | 7.8 | 1.1 | 433.3 | 7.7 / 36.4 | 52.4 |
| Cambio de paso | 40 | 8.8 | 1.5 | 400.1 | 7.7 / 26 | 39.4 |
| Cambios de opción (medidas, opciones, colores) | 106 | 9.2 | 1.2 | 483.4 | 7.8 / 44.4 | 58.4 |
| Ver en acción / volver (Estudio) | 16 | 11.6 | 2.7 | 516.6 | 7.7 / 25.1 | 22.4 |
| Ver en acción / volver (Exterior) | 16 | 6 | 2.9 | 566.6 | 8.3 / 29 | 20.8 |
| Escena → Exterior (clic → escena: 440 ms) | 1 | 6.3 | 4.5 | 383.4 | 10 / 17.2 | 17.5 |
| Exterior: órbita | 1 | 6.5 | 1.1 | 416.6 | 8.3 / 17.5 | 15.8 |
| Escena → Ruta (clic → escena: 502 ms) | 1 | 3.1 | 1.1 | 450 | 10.5 / 24.9 | 33.4 |
| Ruta: órbita | 1 | 5 | 3.8 | 433.3 | 9.9 / 19.5 | 16.6 |
| Escena → Estudio (clic → escena: 604 ms) | 1 | 6.1 | 1.9 | 716.6 | 8.6 / 14.4 | 23.6 |
| Ruta: circulando | 2 | 4.5 | 3.1 | 533.3 | 11.8 / 38.5 | 37.9 |
| Ruta: frenar + abrir | 1 | 4.6 | 3.6 | 433.3 | 12.3 / 26.6 | 23.5 |
| Ruta: cerrar + arrancar | 1 | 4.5 | 3.6 | 466.6 | 12.4 / 28.9 | 27.5 |
| Ruta: Manejar | 1 | 4.4 | 3.8 | 500 | 13.2 / 23.6 | 20.9 |
| Ruta: Tu marca (apaga Manejar) | 1 | 4.8 | 3.2 | 549.9 | 10.8 / 16 | 38.7 |

Acciones: 201 · tarea JS más larga: 58.4 ms · CPU por cuadro máx.: 44.4 ms · acciones con JS > 50 ms: 3 · errores de consola: 0
Carga: primer cuadro con el modelo 12372 ms · 883 KB · precarga en segundo plano 30346 ms (3777 KB en total)

### Comparación con la primera medición (misma modalidad que la fase 0: sin proxy, recorrido corto)

`bench/results-2026-12-01-comparable.json` contra `bench/results-2026-11-26-fase0-*.json`. Columna "antes": fps promedio · cuadro máximo de la fase 0.

#### Escritorio (1920 × 1080)

| Acción | n | fps prom. | fps 1 % | cuadro máx. (ms) | CPU/cuadro prom. / máx. (ms) | tarea JS máx. (ms) | antes: fps prom. · cuadro máx. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Estudio: órbita de cámara | 1 | – | – | 1766.7 | 2.8 / 9.5 | 7.6 | – · 1233.4 |
| Estudio: refinado (se activa quieto) | 1 | – | – | 666.7 | 2.6 / 6.3 | 6 | – |
| Estudio: corte del refinado al mover | 1 | – | – | 750 | 2.2 / 6.9 | 6.6 | – |
| Cambio de tipo | 3 | – | – | 1383.3 | 2.2 / 6 | 19.3 | – · 2083.2 |
| Cambio de paso | 10 | – | – | 1033.3 | 2 / 12.1 | 19.6 | – · 1816.7 |
| Cambios de opción (medidas, opciones, colores) | 10 | – | – | 1516.6 | 2.1 / 7.2 | 27.6 | – · 1816.6 |
| Ver en acción / volver (Estudio) | 4 | – | – | 666.6 | 2 / 13.1 | 13.2 | – · 1100 |
| Ver en acción / volver (Exterior) | 4 | – | – | 1383.2 | 2.3 / 7 | 6.7 | – · 2049.8 |
| Escena → Exterior (clic → escena: 1921 ms) | 1 | – | – | 1899.9 | 2.1 / 3.5 | 4.9 | – · 1983.2 |
| Exterior: órbita | 1 | – | – | 1466.7 | 1.7 / 2.4 | 3.3 | – · 1750 |
| Escena → Ruta (clic → escena: 4859 ms) | 1 | – | – | 3049.9 | 2.4 / 4.9 | 7 | – |
| Ruta: órbita | 1 | – | – | 1983.2 | 2.2 / 3.4 | 4 | – |
| Escena → Estudio (clic → escena: 4511 ms) | 1 | – | – | 3899.8 | 1.9 / 6 | 10.2 | – · 3599.9 |
| Ruta: circulando | 2 | – | – | 2283.2 | 2.6 / 5.5 | 6 | – |
| Ruta: frenar + abrir | 1 | – | – | 2366.5 | 2.6 / 5.4 | 5.6 | – |
| Ruta: Manejar | 1 | – | – | 2033.2 | 2.2 / 2.9 | 9.9 | – |
| Ruta: Tu marca (apaga Manejar) | 1 | – | – | 2250 | 2.7 / 3.2 | 5.8 | – |

Acciones: 44 · tarea JS más larga: 27.6 ms · CPU por cuadro máx.: 13.1 ms · acciones con JS > 50 ms: 0 · errores de consola: 0
Carga: primer cuadro con el modelo 8900 ms · 1173 KB · precarga en segundo plano 44715 ms (4067 KB en total)

#### Celular (375 × 812, CPU 4×)

| Acción | n | fps prom. | fps 1 % | cuadro máx. (ms) | CPU/cuadro prom. / máx. (ms) | tarea JS máx. (ms) | antes: fps prom. · cuadro máx. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Estudio: órbita de cámara | 1 | 8.3 | 5.7 | 1316.5 | 11.7 / 60.5 | 60.2 | 7.3 · 266.7 |
| Estudio: refinado (se activa quieto) | 1 | 8.7 | 6.9 | 149.9 | 10.6 / 18.2 | 17.7 | – |
| Estudio: corte del refinado al mover | 1 | 7.7 | 5.7 | 183.4 | 11.5 / 23.3 | 18.7 | – |
| Cambio de tipo | 3 | 7.3 | 4.1 | 233.3 | 11.4 / 44.1 | 48.5 | 9.2 · 650 |
| Cambio de paso | 10 | 8.5 | 4.3 | 500 | 10.5 / 32.6 | 39.6 | 8.9 · 166.7 |
| Cambios de opción (medidas, opciones, colores) | 10 | 7.8 | 4 | 333.3 | 10.5 / 43.1 | 70.6 | 8.2 · 633.3 |
| Ver en acción / volver (Estudio) | 4 | 9 | 5.7 | 449.9 | 9.7 / 28 | 22.4 | 9.6 · 183.3 |
| Ver en acción / volver (Exterior) | 4 | 5.4 | 4 | 549.9 | 10 / 25.4 | 24.2 | 4.8 · 316.8 |
| Escena → Exterior (clic → escena: 442 ms) | 1 | 6.2 | 4.2 | 233.3 | 8.2 / 11.1 | 21.8 | 5.1 · 1233.3 |
| Exterior: órbita | 1 | 5.8 | 4 | 266.6 | 9.4 / 19.2 | 14.6 | 4.3 · 300 |
| Escena → Ruta (clic → escena: 619 ms) | 1 | 4.8 | 4 | 433.3 | 12.8 / 33 | 47.9 | – |
| Ruta: órbita | 1 | 4.6 | 4.1 | 566.6 | 13.1 / 21.9 | 30.4 | – |
| Escena → Estudio (clic → escena: 927 ms) | 1 | 7.5 | 4 | 750 | 11.7 / 19.2 | 28.2 | 8.6 · 433.3 |
| Ruta: circulando | 2 | 4.3 | 4 | 683.4 | 12.9 / 25.1 | 20.5 | – |
| Ruta: frenar + abrir | 1 | 4.4 | 4 | 549.9 | 13.8 / 35.2 | 28.4 | – |
| Ruta: cerrar + arrancar | 1 | 4.4 | 4 | 383.4 | 12.9 / 25.9 | 57 | – |
| Ruta: Manejar | 1 | 4.4 | 4 | 649.9 | 14.6 / 33.9 | 40.4 | – |
| Ruta: Tu marca (apaga Manejar) | 1 | 4.6 | 4.1 | 683.3 | 13.3 / 20.8 | 51.3 | – |

Acciones: 45 · tarea JS más larga: 70.6 ms · CPU por cuadro máx.: 60.5 ms · acciones con JS > 50 ms: 4 · errores de consola: 0
Carga: primer cuadro con el modelo 13256 ms · 884 KB · precarga en segundo plano 29453 ms (3779 KB en total)

**Cómo leer las tablas.**
- *fps "–"*: el cálculo de fps solo toma ráfagas de cuadros a menos de 250 ms entre sí; con dibujo por software
  en escritorio no hay ninguna. *Cuadro máx.* es el del navegador con SwiftShader (rasterizar en la CPU), no el de
  una GPU.
- **Contra la fase 0** (misma modalidad): el cuadro más largo bajó en casi todas las acciones de escritorio (cambio
  de tipo 2083 → 1383 ms, de paso 1817 → 1033 ms, "Ver en acción" 1100 → 667 ms, Exterior 2050 → 1383 ms) aun con
  más detalle en los modelos; en el celular los fps quedan iguales o mejores y los cuadros máximos se reparten
  distinto porque ahora la escena también refina y precarga más (sombras de contacto, AO, Exterior y Ruta).
- **Celular, corrida comparable (sin proxy)**: 4 acciones con una tarea de JavaScript > 50 ms (60, 71, 57 y 51 ms).
  Su contenido es recolección de basura (40 ms en la órbita, 24 ms en el cambio de largo) o código anónimo sin
  dirección (el de la propia herramienta de prueba al consultar el estado del camión); con la resolución completa
  del celular el montón crece más y las recolecciones son más largas. En la corrida completa (proxy) quedan 3 de 201.
- **Ruta en escritorio**: con ~0,5 cuadros/s la simulación del camión (que avanza por cuadro) tarda varios minutos en
  completar frenar → abrir → cerrar → arrancar; la fila de la corrida completa sale de una corrida aparte con esperas
  largas (`--solo=ruta --espera-ruta=1500000`, `bench/results-2026-12-01-ruta-escritorio.json`): ciclo completo
  CIRCULANDO → FRENANDO → ABRIENDO → ABIERTO → CERRANDO → DETENIDO → ARRANCANDO → CIRCULANDO. En la comparable no
  llegó a completarse (por eso no tiene "cerrar + arrancar"). En el celular el ciclo completo entra en las esperas.

## Verificación final (URL pública)

| # | Pedido | Resultado |
|---|---|---|
| 1 | Benchmark completo, comparado con la primera medición | `bench/results-2026-12-01.json` (completo, 201 acciones escritorio + 201 celular) y `bench/results-2026-12-01-comparable.json` (misma modalidad que la fase 0); tablas en el punto 8 |
| 2a | "Tu marca" con el lateral iluminado, ΔE en las 3 escenas | ΔE00 estudio 2,8 · exterior 5,3 · ruta 4,7 (todas < 10). Capturas `docs/capturas/marca/` |
| 2b | Joystick oculto fuera de Manejar | Oculto en Estudio, en la Ruta sin Manejar y en el celular sin Manejar; aparece solo con Manejar en la Ruta. Capturas `docs/capturas/verificacion/joystick-*.png`, `manejar-*.png` |
| 2c | Cartel de carga que se va apenas se ve el semi | Se funde 1 cuadro después del semi completo. Capturas `carga-1-cartel.png`, `carga-2-semi-visible.png` |
| 2d | Cambio de escena con transición y tiempo medido | Celular: exterior 1,73 s, ruta 0,66 s, estudio 0,71 s; escritorio (software): exterior 3,02 s, ruta 2,83 s, estudio 2,56 s. Velo en frío; fundido cruzado si está preparada |
| 2e | Panel de debug sin tapar controles | Arriba a la derecha del visor, plegable, sin superponerse con ningún control (Estudio y Ruta con Manejar). Capturas `debug-*.png` |
| 2f | Antes / después del punto 7 | Capturas en `docs/capturas/realismo/` (Estudio 3/4, rueda, lona; mismo encuadre, tiempo real) |
| 3 | Video de 15 s: Ruta → frenar → abrir → cerrar → arrancar → Manejar → Tu marca | `docs/capturas/video/ruta-ciclo-15s.mp4` (15 s, acelerado ×1,8) y `ruta-ciclo-tiempo-real.mp4` (26,8 s): Ruta circulando → "Ver en acción" frena → abre el sider → cierra → detenido → arranca → Manejar (W + A) → Tu marca (Manejar se apaga, lateral al sol). Grabado cuadro a cuadro en la URL pública (con dibujo por software no hay tiempo real); el rótulo arriba a la izquierda indica la etapa y el estado del camión |
| 4 | Consola sin errores ni advertencias nuevas en todo el recorrido | Sin errores ni advertencias propias: suites públicas (verificación, escenas, color), benchmark completo y comparable (errores de consola: 0) y el video (0 propios; 4 avisos del driver de SwiftShader, "GPU stall due to ReadPixels", por las capturas cuadro a cuadro, que ya aparecían antes) |
| 5 | Primera carga ≤ 6 MB hasta ver el semi en el Estudio | **1,15 MB** transferidos hasta ver el semi (límite 6 MB) |

Pruebas: unitarias **124** en verde; de punta a punta en verde contra el build local `flujo`, `ruta`, `tiposNuevos`,
`color`, `pathtracer`, `verificacion` (y `escenas` en el perfil de celular); lint y tipos sin errores.

## Criterios: qué está cumplido y qué no se puede certificar acá

| Criterio | Estado |
|---|---|
| Tu marca ΔE < 10 en Estudio, Exterior y Ruta | **Cumple** |
| Reglas de Manejar, joystick y ayuda | **Cumple** |
| Path tracing: escena y BVH en worker, compilación asíncrona, avance en `?debug=1`; sin compilación en paralelo → opción B | **Cumple** (tramo de JavaScript más largo de la preparación: 35 ms) |
| Cartel de carga con progreso real que se va apenas está el semi | **Cumple** |
| Cambio de escena ≤ 1,5 s en el perfil de celular, con transición | **Cumple salvo el primer cambio a Exterior**: 1,73 s (el segundo, 0,69 s); Ruta 0,47–0,66 s, Estudio 0,57–0,71 s. La app aplica la escena en 12–23 ms; el resto son 3 cuadros de dibujo por software y en ese primer cambio uno tardó ~1,1 s |
| Cambio de escena ≤ 600 ms en escritorio | **No certificable sin GPU**: la parte de la app (clic → escena aplicada) es de 3–5 ms y faltan 3 cuadros; con dibujo por software cada cuadro de escritorio tarda 0,3–1,1 s |
| Panel de debug | **Cumple** |
| Realismo dentro del presupuesto (Estudio ≤ 400 k, Ruta ≤ 600 k) | **Cumple** |
| 60 fps escritorio / ≥ 30 fps celular / ningún cuadro > 50 ms | **No certificable sin GPU.** Lo que no depende de la placa sí: escritorio: tarea de JavaScript más larga **32,5 ms** y CPU por cuadro máx. 19,9 ms (ninguna acción > 50 ms); celular con CPU 4×: tarea JS más larga 58,4 ms — 3 de 201 acciones apenas por encima de 50 ms, todas cambios de modelo con recolección de basura (≈ 13–15 ms con CPU real), CPU por cuadro máx. 44,4 ms |

## Decisiones que tomé

- **Sin `KHR_parallel_shader_compile` no hay path tracing** (opción B). Compilar un shader de ese tamaño "en
  tramos" no es posible en WebGL; cualquier otra cosa traba el hilo principal.
- **Cámara de "Tu marca" del lado del sol** en la Ruta (espejada), en lugar de agregar una luz de relleno: no cambia la
  iluminación de la escena ni el resto de las cámaras.
- **Medidas del benchmark independientes de la GPU** (CPU por cuadro, tarea de JavaScript): sin placa, son lo único
  que permite encontrar y corregir trabas de verdad; el cuadro más largo con SwiftShader se sigue informando tal cual.
- **El precio de las tarjetas de tipo se sigue calculando en el acto.** Probé diferirlo (render interrumpible de React)
  y bajo carga mostraba un instante el precio anterior: lo descarté (las reglas de precios no se tocan).
- **Tractor en el Estudio**: con el tractor a la vista el Estudio llega a 470–510 k triángulos; lo tomé como fuera del
  "equipamiento más complejo" (es un accesorio de presentación, apagado por defecto).

## Lo que no se pudo hacer y qué quedó funcionando

- **Medición con GPU real y pestaña visible**: sin GPU en la sesión y sin acceso a la PC (Remote Control no ofrece sus
  carpetas a sesiones en la nube). Queda el comando listo:

  ```bash
  npm run build && npm run preview
  ```

  ```bash
  node bench/bench.cjs --gpu --headed --cpu
  ```

  ```bash
  node bench/tabla.cjs bench/results-<fecha>.json bench/results-2026-11-26-fase0-escritorio.json
  ```

  y `E2E_GPU=1 node tests/e2e/run.cjs escenas verificacion pathtracer` para los tiempos de cambio de escena y el
  path tracer con compilación en paralelo.
- **Blender**: no está instalado; todo el realismo es procedural (geometría y texturas generadas en código), sin
  recursos externos nuevos (no hizo falta agregar créditos).

## Commits

- `9a8daee` Informe de la auditoría de diciembre, benchmark completo y comparable en la URL pública, video del ciclo de la Ruta y capturas de verificación
- `410ef4b` Benchmark: unir corridas (escritorio, celular y la Ruta aparte)
- `24433be` Benchmark: la Ruta se recorre desde un paso común (en Tu marca el camión se estaciona), opciones que desaparecen quedan omitidas, modo solo Ruta
- `df644ac` Exterior y Ruta armados en tramos (ruido del piso de a octavas): ninguna tarea de la precarga pasa los 50 ms
- `150bd9a` Cambio de escena inmediato si ya está preparada, HDR del exterior decodificado en un worker, Ruta armada en tramos, tabla de muestreo del path tracer preparada antes del primer cuadro; benchmark sin contar llamadas GL como JavaScript y tabla por acción
- `8cb2063` Primer uso de materiales y piezas ocultas preparado en tramos ociosos, precios de tipos en render diferido, sin aviso de compileAsync; suite de verificación (carga, Manejar, joystick, panel de debug)
- `cd01808` Sin tirones de CPU: esqueleto sin fusionar rellenos, lona con normales de grilla, sombra de contacto y cambio de modelo en tareas propias, sin redibujo cada 2 s; benchmark con CPU por cuadro y tarea JS más larga
- `f8b6b86` Mazas y tuercas en metal anisotrópico; capturas antes/después del realismo
- `56f4bd8` Realismo en tiempo real: lonas con arcos marcados, panza y pliegues, sombra de contacto por rueda, laca, cadenas de seguridad y bisagras del cajón
- `f9d8da7` Prueba de escenas: lint
- `c58b642` Carga con progreso real y fundido apenas se ve el semi; velo y medición del cambio de escena
- `6aa5d76` Tu marca iluminada del lado del sol, Manejar se apaga solo, path tracer preparado en un worker y panel de debug arriba a la derecha
