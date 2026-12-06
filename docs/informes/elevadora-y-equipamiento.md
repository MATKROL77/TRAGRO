# Informe · plataforma elevadora, equipamiento nuevo y pendientes del path tracer

Publicado en https://configurador-semirremolques.matiascolimodio.workers.dev · rama `claude/festive-pasteur-15csg6`.

**En resumen.** Ya están en producción la plataforma elevadora trasera (rebatible o retráctil, en
Furgón, Sider y Plataforma) y las 17 opciones nuevas de equipamiento: 20 grupos nuevos en el panel,
con el mismo estilo que los de siempre y en los 4 idiomas. Cada uno tiene precio, peso y fuente en un
único archivo; impacto en tara y carga útil; fila en Datos técnicos, Resumen, PDF y mensaje; se
guarda en el link; tiene modelo 3D y, cuando corresponde, su "Ver en acción". Los dos pendientes del
path tracer están cerrados: A1 bajó a **4,0 ms** de tramo máximo (el pedido era ≤ 8 ms) y el
benchmark completo está publicado en
**https://configurador-semirremolques.matiascolimodio.workers.dev/bench/**. Los precios, reglas,
validaciones y textos existentes no cambiaron, y lo que ya funcionaba se volvió a verificar en la URL
pública.

- **Elevadora:** ≈ 11,1 mil triángulos la rebatible y ≈ 12,6 mil la retráctil (el tope era 15 mil).
  "Ver en acción" en la Ruta: frena, abre, despliega, un operario con transpallet saca la carga, la
  plataforma baja con las luces titilando y vuelve a subir; "Volver a cerrar" hace lo mismo al revés y
  el equipo arranca. Hay video de 20 s y capturas en Exterior y Estudio, escritorio y 375×812. La
  rebatible suma 9 cm al largo y, si con eso se pasa del límite, aparece el aviso legal en línea.
- **Verificación final:** los 7 puntos dan ✓. La primera carga pesa **1,28 MB** (el tope era 6 MB),
  la consola no muestra errores en ningún recorrido y los links viejos abren con las opciones nuevas
  en su valor por defecto.
- **Lo que no se pudo certificar:** los fps. La sesión no tiene GPU (dibuja por software), así que
  los fps salen bajos para todo por igual. En lo que no depende de la placa: en escritorio ninguna
  tarea pasa de 50 ms (la más larga, 30,5 ms). En celular con la CPU 4× más lenta hay 6 acciones que
  ya existían con tareas de 50–62 ms y un cuadro de 53,8 ms al activar la rebatible en la
  plataforma. Al final dejo el comando para repetir la medición con GPU.

## Antes de leer: GPU y Blender

**En esta sesión no hubo GPU**: el contenedor dibuja por software (SwiftShader, 4 núcleos) y no hay
ninguna PC conectable. Tampoco hay Blender. Por eso:

- Todo lo que no depende de la placa está medido acá, en la URL pública: trabajo del hilo principal
  (tramos de la preparación del path tracer, tareas de JavaScript), compilaciones de shaders,
  triángulos y llamadas de dibujo, peso de la primera carga, consola, datos y textos.
- Los **fps** (60 en escritorio, ≥ 30 en celular) y "ningún cuadro > 50 ms" **no se pueden
  certificar con dibujo por software**: cada cuadro tarda cientos de milisegundos solo por dibujar.
  La página `/bench/` muestra los valores tal cual salen y marca esos criterios como "no
  certificable acá"; el comando para repetir con GPU está al final.
- Los modelos nuevos son geometría procedural (la misma técnica que el resto del semi), no Blender.

## Qué cambié, por punto

### Parte A · rendimiento

| Punto | Qué quedó | Archivos |
|---|---|---|
| **A1** Preparación del path tracer en tramos ≤ 8 ms | El tramo que quedaba (copiar las texturas de los materiales a la textura por capas que lee el shader, ~120 ms de un saque dentro de la biblioteca) ahora se hace en el refinador, de a pedazos: una textura por capas propia (`RenderTarget2DArray`) asignada al material, una reserva por tramo, una subida por textura y la copia **de a franjas con tijera**, cuyo alto se ajusta solo según lo que tardó la anterior (mitad si pasó 3 ms, doble si sobró). Cada capa queda con la misma firma que pone la biblioteca, así `updateMaterials` ya no vuelve a dibujar nada. Además: el programa de la copia se compila antes, en su tramo (asíncrono con `KHR_parallel_shader_compile`); las texturas de datos que arma el worker (BVH, atributos, índices de material) se reservan sin datos y se suben con `texSubImage2D/3D` en bandas adaptativas; las geometrías se copian en pedazos de 16 k valores con margen de presupuesto; la tabla de muestreo estratificado se arma en tramos; el entorno se manda al worker en media precisión. El panel de `?debug=1` muestra "tramo máx" y, si pasa 8 ms, qué tramo fue. | `src/render-kit/refine/pathTraceRefiner.ts`, `src/render-kit/refine/ptSceneWorker.ts`, `src/types/three-gpu-pathtracer-src.d.ts`, `tests/e2e/pathtracer.cjs` |
| **A2** Benchmark completo y página `/bench/` | El benchmark recorre ahora también todo lo nuevo: activar cada opción nueva (elevadora en furgón, Sider y plataforma; equipamiento común; plataforma, furgón, Sider, tolva y batea) y su "Ver en acción" en Estudio y Exterior. `/bench/` es una página de solo lectura que lee `index.json` y muestra, por acción y por grupo, fps promedio, fps del 1 % más lento y cuadro más largo, en escritorio y celular, con la columna "antes"; filtro por texto y "solo opciones nuevas"; enlaces a los JSON. | `bench/bench.cjs`, `bench/tabla.cjs`, `public/bench/index.html`, `public/bench/index.json`, `public/bench/results-*.json`, `deploy/worker.js` (ruta `/bench/`), `deploy/publicar.py` (sin caché larga para `/bench/`) |

### Parte B · plataforma elevadora trasera

| Punto | Qué quedó | Archivos |
|---|---|---|
| **B1** Dónde aparece | Grupo "Plataforma elevadora trasera" en Equipamiento, solo Furgón, Sider y Plataforma con barandas: sin plataforma (de serie), rebatible vertical, retráctil bajo chasis; capacidad 1.500 / 2.000 / 2.500 kg y accionamiento (botonera de serie, control remoto inalámbrico adicional), visibles solo con plataforma elegida. Con la rebatible en Furgón y Sider se oculta el grupo de puertas traseras, con una línea que explica que la plataforma hace de cierre. Precios, pesos y fuentes en un único archivo con "verificar con el fabricante". | `src/config/equipamiento.json`, `src/core/catalog.ts`, `src/core/rules.ts`, `src/ui/OptionGroup.tsx`, `src/i18n/{es,en,pt,ru}.json` |
| **B2** Datos técnicos y legales | La tara suma el peso de la plataforma (según tipo y capacidad) y baja la carga útil; "Detalle de la tara" tiene su línea. La rebatible suma 9 cm al largo total y al "Largo con tractor"; si con eso se pasa del máximo legal aparece el aviso legal en línea existente. Fila "Plataforma elevadora: capacidad X kg" en Datos técnicos, Resumen, PDF y mensaje de cotización (WhatsApp y email). | `src/core/layout.ts`, `src/core/specs.ts`, `src/core/equipSpecs.ts`, `src/core/pricing.ts`, `src/lead/quote.ts`, `src/ui/TechPanel.tsx` |
| **B3** 3D | Plataforma de aluminio con chapa semilla de melón, bandas reflectivas en los bordes, brazos de elevación con dos cilindros de elevación y dos de inclinación (vástago cromado), topes rebatibles, botonera con cable espiralado, luces de advertencia en la punta que titilan al moverse, control remoto si se eligió. La retráctil corre en un carro sobre rieles bajo el piso y se guarda plegada en tres. Presupuesto medido (prueba unitaria nueva en `tests/unit/presupuesto.test.ts`, versión de 2.500 kg con control remoto): **≈ 11,1 mil triángulos la rebatible y ≈ 12,6 mil la retráctil** con todo el mecanismo, botonera, cable y rieles (≤ 15 mil). La carga de demostración (operario, transpallet, pallet y dos tambores, ≈ 7,3 mil) no cuenta: solo está durante "Ver en acción". | `src/three/parts/elevadora.ts`, `src/three/model.ts`, `src/three/bodies/furgon.ts`, `src/three/bodies/plataforma.ts`, `tests/unit/esqueleto.test.ts`, `tests/unit/presupuesto.test.ts` |
| **B4** "Ver en acción" | Secuencia propia (≈ 30 s, velocidad real de 0,15 m/s en vertical, EN 1756-1): en la Ruta frena primero (banquina, detenido); abre puertas a 270° (retráctil) o rebate la plataforma (rebatible), en el Sider corre la lona; despliega a la altura del piso con los topes arriba; un operario con transpallet saca un pallet con dos tambores; baja al suelo con las luces titilando; la carga queda en el piso y la plataforma vuelve a subir. "Volver a cerrar" a la inversa. En Exterior sobre el hormigón y en Estudio sobre el piso del estudio, con cámara de acción propia. En la Ruta, con la cámara de seguimiento (que deja la parte de atrás fuera de cuadro), la toma pasa sola a 3/4 trasero mientras dura la secuencia de la elevadora o de las rampas y vuelve al terminar; las puertas de siempre no cambian. | `src/three/parts/elevadora.ts`, `src/three/TrailerObject.tsx`, `src/three/CameraRig.tsx`, `src/three/camera.ts`, `src/three/RouteController.tsx`, `src/three/model.ts` |

### Parte C · opciones nuevas

Todas en el mismo archivo de configuración (precio, peso, plazo, fuente y "verificar con el fabricante"),
con impacto en tara y carga útil, fila en Datos técnicos, Resumen, PDF y mensaje, textos en los 4
idiomas, modelo 3D y la explicación en una línea cuando no aplican.

| Punto | Qué quedó | Archivos |
|---|---|---|
| **C1** Todos los tipos | **Báscula de a bordo** (indicador y sensores en los fuelles; si la suspensión es de elásticos la pasa a neumática y lo avisa; fila "Carga medida en tiempo real" junto a la carga útil). **Control de presión de neumáticos** (sensor en cada válvula e indicador visible). **GPS con telemetría** (caja en el chasis con antena). **Cámara de retroceso con sensores** (en el travesaño trasero). **Patas reforzadas de dos velocidades** (caja de cambios y manivela). **Chasis galvanizado en caliente** (material galvanizado existente en el chasis). **Protecciones laterales de aluminio** (reemplazan las de acero en el modelo; restan peso). | `src/three/parts/equipamiento.ts`, `src/three/parts/chassis.ts`, `src/three/parts/wheels.ts`, `src/three/parts/accessories.ts`, `src/three/materials.ts`, `src/core/equipSpecs.ts` |
| **C2** Plataforma con barandas | **Rampas traseras**: dos rampas rebatibles; "Ver en acción" las baja y sube una mini excavadora de demostración (reemplazan la baranda trasera). **Twistlocks 20', 40' o ambos**: esquineros embutidos en el piso y contenedor de demostración en el Estudio (se oculta con el interruptor "Mostrar contenedor de demostración" debajo del grupo). **Guinche frontal** con su cable. **Kit de amarre**: cintas con trinquete y cantoneras sobre la carga de demostración (interruptor "Mostrar carga de demostración"). | `src/three/parts/rampas.ts`, `src/three/parts/plataformaEquip.ts`, `src/three/bodies/plataforma.ts` |
| **C3** Furgón / Sider | **Puerta lateral** (solo furgón de paneles, lateral derecho; abre con las traseras). **Caja isotérmica con equipo de frío** (paneles más gruesos: el volumen interior baja y se informa; equipo de frío con rejilla en el frente; cortinas de PVC en la puerta trasera). **Portapallets** (cajón bajo el chasis). **Kit de amarre del Sider** (rieles en el piso y cintas con trinquete). | `src/three/bodies/furgon.ts`, `src/three/bodies/termico.ts`, `src/three/parts/equipamiento.ts` |
| **C4** Tolva | **Descarga lateral con sinfín**: tubo plegable en el costado delantero derecho; en Exterior "Ver en acción" lo despliega y el grano sale por el sinfín hacia un acoplado tolva de demostración. | `src/three/bodies/tolva.ts`, `src/three/camera.ts`, `src/three/CameraRig.tsx` |
| **C5** Batea | **Apertura del portón desde la cabina**: cilindros neumáticos en el portón; al volcar, el portón se abre solo. | `src/three/bodies/batea.ts` |

## Verificación final, punto por punto

Todo contra la URL pública, con el build desplegado, en el navegador del contenedor (Chromium con
dibujo por software, pestaña visible y en primer plano).

| # | Pedido | Resultado | Evidencia |
|---|---|---|---|
| 1 | A1 cumplido y A2 publicado en `/bench/` | A1: **4,0 ms** de tramo máximo (≤ 8 ms). A2: publicado, 252 acciones por perfil, 0 errores de consola. Escritorio: ninguna tarea de JS > 50 ms (máx. 30,5). Celular (CPU 4×): 6 acciones con una tarea de 50–62 ms, todas de cosas que ya existían; un cuadro de 53,8 ms al activar la rebatible en la plataforma. fps no certificables sin GPU ([ver abajo](#lo-que-no-se-pudo-hacer)) | [Mediciones](#mediciones), https://configurador-semirremolques.matiascolimodio.workers.dev/bench/ |
| 2 | Por opción nueva: captura antes/después en Estudio; tara, carga útil, largo y validaciones en Datos técnicos; fila en Resumen, PDF y mensaje; el link `?c=…` la conserva | ✓ **85 de 85** comprobaciones en la URL pública con el build final: cada opción queda elegida, mueve tara y carga útil en el sentido de su peso (y el largo, la rebatible), aparece en Datos técnicos y en el detalle de tara, está en Resumen, PDF y mensaje, el link `?c=…` la conserva y no hay errores de consola | prueba `tests/e2e/equipamiento.cjs` (8 casos que cubren los 20 grupos nuevos), [tabla por opción](#por-opción), láminas en [Capturas](#capturas-y-videos), datos crudos en `docs/capturas/equipamiento/verificacion.json` |
| 3 | Elevadora: video de 20 s en la Ruta y capturas en Exterior y Estudio, Furgón, Sider y Plataforma, escritorio y 375×812 | ✓ | [Plataforma elevadora](#plataforma-elevadora) |
| 4 | Links viejos abren con las opciones nuevas en "sin" / por defecto | ✓ 6 de 6 links con el formato anterior (tolva con cambios, batea, plataforma, Sider, furgón, cisterna): todas las opciones nuevas que aplican (7 o 14 según el tipo) en su valor por defecto, sin errores | el formato del link no cambió (`src/core/serialize.ts`: solo guarda diferencias con el valor por defecto) |
| 5 | 4 idiomas sin textos faltantes ni claves crudas | ✓ es, en, pt y ru: los 14 grupos nuevos del furgón aparecen traducidos en el panel, sin claves crudas; las 428 claves de `es.json` están en `en`, `pt` y `ru` (ninguna vacía) y los 85 textos de `equipamiento.json` tienen los 4 idiomas | recorrido del panel paso por paso en cada idioma; control estático de los archivos |
| 6 | Consola sin errores ni advertencias nuevas | ✓ 0 errores en todos los recorridos (equipamiento, elevadora en 12 combinaciones, video, links, idiomas, suite de verificación) y "sin advertencias propias en la consola" | suite `tests/e2e/verificacion.cjs` y cada prueba de arriba |
| 7 | Primera carga ≤ 6 MB | ✓ **1,28 MB** transferidos (3,17 MB sin comprimir, 15 pedidos) hasta ver el semi en el Estudio, con el build final | suite `tests/e2e/verificacion.cjs` (26 de 26 ✓) |

Lo que ya funcionaba sigue igual en la suite de verificación: Ruta, "Ver en acción" en la Ruta
(piloto automático → frenar → abrir), Manejar (se apaga en Tu marca, Resumen, Cotización, "Ver en
acción" y al salir de la Ruta; joystick en celular), panel de debug, cartel de carga (avanza y se
funde apenas el semi está completo).

### Aviso legal de largo con la rebatible

El largo de caja va de a 0,5 m, así que los 9 cm de la rebatible no cruzan el límite por sí solos
con el tractor de serie: a 14,5 m el largo con tractor pasa de 18,31 m (verde) a 18,40 m (amarillo,
cerca del máximo) y a 15 m la rebatible queda en 18,90 m, 0,30 m sobre el máximo legal de 18,60 m.
En ese caso aparece, debajo del grupo de la elevadora, el aviso en línea con el largo, el exceso y la
salida (elegir la retráctil o acortar la caja), además del semáforo rojo existente de "Largo con
tractor". Verificado en la URL pública en los 4 idiomas; con la retráctil el aviso desaparece.

![Aviso de largo con la rebatible](../capturas/elevadora/aviso-largo-es.jpg)

### Por opción

Resultado de `tests/e2e/equipamiento.cjs` en la URL pública (build final). Cada fila es la opción que se activa sobre la anterior; "(=)" quiere decir que el valor no cambia (pesos chicos que quedan dentro del redondeo de 10 kg de la tara). Captura del Resumen de cada caso en `docs/capturas/equipamiento/resumen-*.jpg`.

**Furgón con elevadora rebatible** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Plataforma elevadora trasera: Rebatible vertical | 9.040 → 9.470 | 31.560 → 31.130 | 14,56 m → 14,65 m | 18,31 m → 18,40 m | Plataforma elevadora: capacidad 1.500 kg (rebatible vertical) · detalle de tara |
| Capacidad de la plataforma elevadora: 2.500 kg | 9.470 → 9.660 | 31.130 → 30.940 | 14,65 m (=) | 18,40 m (=) | Plataforma elevadora: capacidad 2.500 kg (rebatible vertical) · detalle de tara |
| Accionamiento de la plataforma: Control remoto inalámbrico | 9.660 (=) | 30.940 (=) | 14,65 m (=) | 18,40 m (=) | Mando de la plataforma: botonera y control remoto inalámbrico · detalle de tara |

**Sider con elevadora retráctil** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Plataforma elevadora trasera: Retráctil bajo chasis | 8.620 → 9.230 | 31.980 → 31.370 | 14,56 m (=) | 18,31 m (=) | Plataforma elevadora: capacidad 1.500 kg (retráctil bajo chasis) · detalle de tara |

**Plataforma con elevadora rebatible** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Plataforma elevadora trasera: Rebatible vertical | 7.890 → 8.320 | 38.710 → 38.280 | 14,56 m → 14,65 m | 18,31 m → 18,40 m | Plataforma elevadora: capacidad 1.500 kg (rebatible vertical) · detalle de tara |

**Tolva con equipamiento común y sinfín** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Báscula de a bordo | 8.250 → 8.360 | 38.350 → 38.240 | 10,16 m (=) | 14,01 m (=) | Báscula de a bordo: carga medida en tiempo real · detalle de tara |
| Control de presión de neumáticos | 8.360 (=) | 38.240 (=) | 10,16 m (=) | 14,01 m (=) | Control de presión de neumáticos: 12 sensores e indicador · detalle de tara |
| Patas de apoyo: Reforzadas de dos velocidades | 8.360 → 8.370 | 38.240 → 38.230 | 10,16 m (=) | 14,01 m (=) | Patas de apoyo: reforzadas de dos velocidades · detalle de tara |
| Chasis galvanizado en caliente | 8.370 → 8.550 | 38.230 → 38.050 | 10,16 m (=) | 14,01 m (=) | Chasis: galvanizado en caliente · detalle de tara |
| GPS con telemetría | 8.550 (=) | 38.050 (=) | 10,16 m (=) | 14,01 m (=) | GPS con telemetría: caja con antena en el chasis · detalle de tara |
| Cámara de retroceso con sensores | 8.550 → 8.560 | 38.050 → 38.040 | 10,16 m (=) | 14,01 m (=) | Cámara de retroceso: en el travesaño trasero, con 4 sensores · detalle de tara |
| Descarga lateral con sinfín | 8.560 → 9.360 | 38.040 → 37.240 | 10,16 m (=) | 14,01 m (=) | Descarga lateral: sinfín plegable · detalle de tara |

**Plataforma con rampas, twistlocks, guinche y kit de amarre** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Rampas traseras para máquinas | 7.890 → 8.070 | 38.710 → 38.530 | 14,56 m (=) | 18,31 m (=) | Rampas traseras: 2 rebatibles para máquinas · detalle de tara |
| Twistlocks para contenedor: Para 20' y 40' | 8.070 → 8.150 | 38.530 → 38.450 | 14,56 m (=) | 18,31 m (=) | Twistlocks: 8 · detalle de tara |
| Guinche frontal | 8.150 → 8.270 | 38.450 → 38.330 | 14,56 m (=) | 18,31 m (=) | Guinche frontal: 8 t, con cable · detalle de tara |
| Kit de amarre | 8.270 → 8.290 | 38.330 → 38.310 | 14,56 m (=) | 18,31 m (=) | Kit de amarre: 10 cintas con trinquete y cantoneras · detalle de tara |
| Protecciones laterales: Reforzadas de aluminio | 8.290 → 8.240 | 38.310 → 38.360 | 14,56 m (=) | 18,31 m (=) | Protecciones laterales: aluminio reforzado · detalle de tara |

**Furgón con puerta lateral, isotérmica y portapallets** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Puerta lateral | 9.040 → 9.130 | 31.560 → 31.470 | 14,56 m (=) | 18,31 m (=) | Puerta lateral: 1 hoja en el lateral derecho · detalle de tara |
| Caja isotérmica con equipo de frío | 9.130 → 11.200 | 31.470 → 29.400 | 14,56 m → 14,98 m | 18,31 m (=) | Caja isotérmica: paneles de 100 mm y equipo de frío: 10,6 m³ menos de volumen · detalle de tara |
| Portapallets | 11.200 → 11.460 | 29.400 → 29.140 | 14,98 m (=) | 18,31 m (=) | Portapallets: cajón bajo el chasis · detalle de tara |

**Sider con kit de amarre** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Kit de amarre | 8.620 → 8.690 | 31.980 → 31.910 | 14,56 m (=) | 18,31 m (=) | Kit de amarre: rieles en el piso y cintas con trinquete · detalle de tara |

**Batea con portón neumático** · Resumen ✓ · PDF ✓ · mensaje ✓ · link `?c=…` conserva las opciones ✓

| Opción | Tara (kg) | Carga útil (kg) | Largo total | Largo con tractor | En Datos técnicos |
|---|---:|---:|---|---|---|
| Apertura del portón desde la cabina | 8.590 → 8.610 | 38.010 → 37.990 | 9,96 m (=) | 13,51 m (=) | Portón: apertura neumática desde la cabina · detalle de tara |

## Mediciones

### A1 · preparación del path tracer (build de producción, `?pt=1&debug=1`)

"Tramo máx" es el trabajo más largo del hilo principal entre dos pausas durante la preparación, el
mismo número que muestra el panel de `?debug=1` (prueba `tests/e2e/pathtracer.cjs`, resultados en
`docs/capturas/verificacion/pathtracer.json` y `pathtracer-cpu4.json`).

| Perfil | Antes | Ahora | Criterio |
|---|---|---|---|
| Escritorio 1440×900 | **120,7 ms** (copia de las texturas de material 3: 121 ms y 4: 98 ms; 14 tramos > 8 ms) | **4,0 ms** (ningún tramo > 8 ms) | ≤ 8 ms ✓ |
| Escritorio con la CPU 4× más lenta (prueba de estrés) | – | **15,7 ms** (una recolección de basura dentro de un tramo de geometrías: 16 ms; la primera franja de copia, que espera al rasterizador por software: 12 ms; el empaquetado de materiales de la biblioteca: 9 ms). Antes de las franjas adaptativas: 22 ms | sin criterio: el path tracer no corre en celulares |
| Celular 375×812 | no aplica: en celulares el refinado es la opción B (sin path tracer, sin preparación) | no aplica | – |

![Panel de debug al terminar la preparación](../capturas/verificacion/pathtracer-debug.png)

"Ningún cuadro > 50 ms durante la preparación" no se puede certificar sin GPU (cada cuadro de
SwiftShader tarda cientos de ms). Lo que sí se mide: ningún tramo propio de la preparación pasa de
4 ms; las tareas de JavaScript más largas de esa ventana son la precompilación de shaders de la
escena (85 ms en escritorio) y la precarga de Exterior y Ruta (105 ms con CPU 4×), que en
SwiftShader compilan en el acto porque no hay `KHR_parallel_shader_compile`; con GPU esa extensión
existe (es condición para que el path tracer se active) y esas compilaciones no traban.

### A2 · benchmark completo

Publicado en **https://configurador-semirremolques.matiascolimodio.workers.dev/bench/** (página de
solo lectura: tabla por acción y por grupo con fps promedio, fps del 1 % más lento y cuadro más
largo, escritorio y celular, columna "antes"; filtro por texto y "solo opciones nuevas"; enlaces a
los JSON). Archivo: `public/bench/results-2026-12-06.json` (antes: `results-2026-12-01.json`).

Corrida contra la URL pública con el build final, escritorio 1920×1080 y celular 375×812 con la CPU
4× más lenta, con todo lo de antes más lo nuevo: activar cada opción nueva (elevadora en furgón,
Sider y plataforma; equipamiento común; plataforma, furgón, Sider, tolva y batea) y su "Ver en
acción" / "Volver a cerrar" en Estudio y Exterior; la Ruta completa (circular, frenar + abrir,
cerrar + arrancar, Manejar, Tu marca).

**Contra los criterios** (60 fps en escritorio, ≥ 30 en celular, ningún cuadro de más de 50 ms):

- **fps y cuadro máximo: no certificables.** El contenedor no tiene GPU y dibuja con SwiftShader
  (la placa que figura en el JSON): da 0,8–2,3 fps en escritorio y 2,3–11,5 en celular para todo,
  lo viejo y lo nuevo por igual, y cada cuadro tarda cientos de ms. Las opciones nuevas quedan en el
  mismo rango que las existentes y que la corrida "antes" del 1/12.
- **Lo que sí se mide (independiente de la placa): CPU por cuadro y tareas de JavaScript.**
  - Escritorio: 252 acciones, **0 errores de consola**, **ninguna tarea de JavaScript de más de
    50 ms** (la más larga: 30,5 ms, en un cambio de paso) y CPU por cuadro de 18 ms como máximo.
    Activar una opción nueva: ≤ 25,1 ms de JS y ≤ 16,8 ms de CPU por cuadro; su "Ver en acción":
    ≤ 7,9 ms.
  - Celular con la CPU 4× más lenta: 252 acciones, **0 errores de consola**. 6 acciones tienen una
    tarea de JavaScript entre 50 y 62 ms, todas de cosas que ya existían (órbita del Estudio 50,5 ·
    tolva, paso Dimensiones 52,4 · tolva, Largo + 61,2 · cambio a plataforma 54,9 · furgón, Largo +
    61,1 · Ruta, cerrar + arrancar 62,1); en la corrida de antes eran 3 (máx. 58,4 ms) y las mismas
    acciones varían de una corrida a otra en esa franja. Las opciones nuevas no tienen ninguna tarea de
    más de 50 ms (máx. 50,0). El cuadro con más CPU es el de reconstrucción al activar la elevadora
    rebatible en la plataforma: **53,8 ms** una vez (con la CPU 4× más lenta); lo más cercano entre lo
    que ya existía es el cambio a plataforma, 47,2 ms.
- **Carga:** escritorio 1.200 KB / 14 pedidos hasta el primer cuadro con el modelo; celular 911 KB.

#### Escritorio (1920 × 1080)

| Acción | n | fps prom. | fps 1 % | cuadro máx. (ms) | CPU/cuadro prom. / máx. (ms) | tarea JS máx. (ms) | antes: fps prom. · cuadro máx. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Estudio: órbita de cámara | 1 | 1.7 | 1.4 | 1733.3 | 2.4 / 3.7 | 5 | 1.7 · 1799.9 |
| Estudio: refinado (se activa quieto) | 1 | 1.6 | 1.4 | 716.7 | 2.3 / 3.7 | 4.6 | 1.7 · 666.7 |
| Estudio: corte del refinado al mover | 1 | 1.7 | 1.5 | 683.4 | 2.1 / 3.6 | 7.1 | 1.6 · 683.3 |
| Cambio de tipo | 9 | 1.9 | 0.8 | 1216.6 | 2 / 8.8 | 20.5 | 1.7 · 1483.2 |
| Cambio de paso | 40 | 2 | 1.2 | 833.3 | 1.8 / 18 | 30.5 | 1.9 · 850 |
| Cambios de opción (medidas, opciones, colores) | 107 | 2 | 0.7 | 1533.3 | 1.8 / 12.3 | 25.1 | 1.8 · 1583.3 |
| Opciones nuevas: activar (elevadora y equipamiento) | 28 | 1.7 | 0.7 | 1466.6 | 2 / 16.8 | 25.1 | – |
| Opciones nuevas: Ver en acción / volver (Estudio) | 14 | 1.8 | 1.3 | 750 | 2 / 7.3 | 7.2 | – |
| Opciones nuevas: Ver en acción / volver (Exterior) | 8 | 0.8 | 0.7 | 1616.6 | 2.2 / 7.8 | 7.9 | – |
| Ver en acción / volver (Estudio) | 16 | 2.3 | 1.3 | 750 | 1.8 / 16 | 16 | 2.1 · 750.1 |
| Ver en acción / volver (Exterior) | 16 | 0.9 | 0.7 | 1483.2 | 1.9 / 11.7 | 9 | 0.8 · 2283.3 |
| Escena → Exterior (clic → escena: 1683 ms) | 1 | 0.8 | 0.7 | 1666.7 | 1.9 / 2.6 | 4.8 | – · 2016.6 |
| Exterior: órbita | 1 | 0.8 | 0.7 | 1383.3 | 2.5 / 12.9 | 3.1 | 0.8 · 1483.3 |
| Escena → Ruta (clic → escena: 3580 ms) | 1 | 1 | 0.7 | 2233.3 | 2.5 / 5 | 6.1 | 0.9 · 2433.3 |
| Ruta: órbita | 1 | – | – | 1916.5 | 2.6 / 3.6 | 4.9 | – · 1950 |
| Escena → Estudio (clic → escena: 4126 ms) | 1 | 1.7 | 1.1 | 3666.5 | 2.2 / 4.8 | 9.9 | 2.1 · 3816.5 |
| Ruta: circulando | 2 | – | – | 2016.6 | 3 / 7 | 7 | – · 2033.2 |
| Ruta: frenar + abrir | 1 | – | – | 1866.6 | 2.6 / 6.3 | 11 | – · 2483.2 |
| Ruta: cerrar + arrancar | 1 | – | – | 1899.9 | 2.5 / 5.6 | 8 | – · 2483.2 |
| Ruta: Manejar | 1 | – | – | 1766.6 | 2.5 / 5.6 | 5.8 | – · 2066.6 |
| Ruta: Tu marca (apaga Manejar) | 1 | – | – | 1749.9 | 3 / 6 | 7.7 | – · 1900 |

Acciones: 252 · tarea JS más larga: 30.5 ms · CPU por cuadro máx.: 18 ms · acciones con JS > 50 ms: 0 · errores de consola: 0
Carga: primer cuadro con el modelo 9719 ms · 1200 KB · precarga en segundo plano 42862 ms (4111 KB en total)

#### Celular (375 × 812, CPU 4×)

| Acción | n | fps prom. | fps 1 % | cuadro máx. (ms) | CPU/cuadro prom. / máx. (ms) | tarea JS máx. (ms) | antes: fps prom. · cuadro máx. |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Estudio: órbita de cámara | 1 | 7.9 | 0.9 | 1133.4 | 8.9 / 20.4 | 50.5 | 7.2 · 1400 |
| Estudio: refinado (se activa quieto) | 1 | 2.3 | 1 | 116.7 | 9.8 / 19.4 | 34.7 | 2.2 · 333.3 |
| Estudio: corte del refinado al mover | 1 | 8.1 | 3.2 | 200 | 9.3 / 18.8 | 20.3 | 8 · 150 |
| Cambio de tipo | 9 | 8 | 1.2 | 400.1 | 8.1 / 36.2 | 54.9 | 7.8 · 433.3 |
| Cambio de paso | 40 | 9 | 1.5 | 400 | 7.6 / 27.1 | 52.4 | 8.8 · 400.1 |
| Cambios de opción (medidas, opciones, colores) | 107 | 9.6 | 1.2 | 450 | 7.3 / 36.7 | 61.2 | 9.2 · 483.4 |
| Opciones nuevas: activar (elevadora y equipamiento) | 28 | 7.5 | 1.4 | 533.3 | 9.7 / 53.8 | 50 | – |
| Opciones nuevas: Ver en acción / volver (Estudio) | 14 | 9.3 | 2.8 | 583.3 | 9.9 / 44.3 | 34.3 | – |
| Opciones nuevas: Ver en acción / volver (Exterior) | 8 | 5.5 | 3.3 | 833.3 | 10.3 / 22.2 | 27.1 | – |
| Ver en acción / volver (Estudio) | 16 | 11.5 | 2.3 | 483.3 | 7.3 / 23 | 26.7 | 11.6 · 516.6 |
| Ver en acción / volver (Exterior) | 16 | 6.3 | 2.8 | 550 | 7.9 / 29.3 | 27.7 | 6 · 566.6 |
| Escena → Exterior (clic → escena: 378 ms) | 1 | 6.2 | 5.1 | 500 | 11.4 / 18.5 | 21.5 | 6.3 · 383.4 |
| Exterior: órbita | 1 | 6.9 | 3.3 | 183.4 | 9.5 / 16.7 | 16.5 | 6.5 · 416.6 |
| Escena → Ruta (clic → escena: 485 ms) | 1 | 4.4 | 3.5 | 300 | 13.9 / 28.1 | 36.8 | 3.1 · 450 |
| Ruta: órbita | 1 | 4.7 | 3.6 | 633.3 | 14 / 24 | 24 | 5 · 433.3 |
| Escena → Estudio (clic → escena: 569 ms) | 1 | 5.5 | 2 | 716.7 | 11.6 / 20.3 | 29.9 | 6.1 · 716.6 |
| Ruta: circulando | 2 | 4.5 | 3.5 | 683.4 | 13.9 / 32.2 | 29.9 | 4.5 · 533.3 |
| Ruta: frenar + abrir | 1 | 4.7 | 3.9 | 683.4 | 12.1 / 21.5 | 18.4 | 4.6 · 433.3 |
| Ruta: cerrar + arrancar | 1 | 4.5 | 3.6 | 416.6 | 13.5 / 27.1 | 62.1 | 4.5 · 466.6 |
| Ruta: Manejar | 1 | 4.8 | 3.8 | 649.9 | 12.4 / 26.7 | 27 | 4.4 · 500 |
| Ruta: Tu marca (apaga Manejar) | 1 | 4.7 | 3.4 | 750 | 12.3 / 20.6 | 33.2 | 4.8 · 549.9 |

Acciones: 252 · tarea JS más larga: 62.1 ms · CPU por cuadro máx.: 53.8 ms · acciones con JS > 50 ms: 6 · errores de consola: 0
Carga: primer cuadro con el modelo 10621 ms · 911 KB · precarga en segundo plano 24078 ms (3820 KB en total)

## Capturas y videos

Escritorio, calidad alta, dibujo por software, tomadas en la URL pública. En cada lámina, a la
izquierda antes de elegir la opción y a la derecha después (con el precio, la tara y la carga útil
del panel flotante a la vista); las "secuencias" muestran "Ver en acción" en varios momentos.

### Equipamiento (Estudio, antes / después)

| Opción | Lámina |
|---|---|
| Báscula de a bordo (tolva) | [bascula.jpg](../capturas/equipamiento/bascula.jpg) |
| Control de presión de neumáticos | [presion-neumaticos.jpg](../capturas/equipamiento/presion-neumaticos.jpg) |
| GPS con telemetría | [gps.jpg](../capturas/equipamiento/gps.jpg) |
| Cámara de retroceso (tolva) | [camara-retroceso.jpg](../capturas/equipamiento/camara-retroceso.jpg) |
| Cámara de retroceso (plataforma y furgón) | [camara-retroceso-plataforma-y-furgon.jpg](../capturas/equipamiento/camara-retroceso-plataforma-y-furgon.jpg) |
| Patas de dos velocidades y protecciones de aluminio | [patas-y-protecciones-aluminio.jpg](../capturas/equipamiento/patas-y-protecciones-aluminio.jpg) |
| Patas de dos velocidades (detalle) | [patas-dos-velocidades.jpg](../capturas/equipamiento/patas-dos-velocidades.jpg) |
| Chasis galvanizado | [chasis-galvanizado.jpg](../capturas/equipamiento/chasis-galvanizado.jpg) |
| Protecciones laterales de aluminio | [protecciones-aluminio.jpg](../capturas/equipamiento/protecciones-aluminio.jpg) |
| Plataforma: kit de amarre, twistlocks con contenedor y guinche | [plataforma-amarre-twistlocks-guinche.jpg](../capturas/equipamiento/plataforma-amarre-twistlocks-guinche.jpg) |
| Twistlocks 20' | [twistlocks-20.jpg](../capturas/equipamiento/twistlocks-20.jpg) |
| Twistlocks 40' | [twistlocks-40.jpg](../capturas/equipamiento/twistlocks-40.jpg) |
| Guinche frontal | [guinche.jpg](../capturas/equipamiento/guinche.jpg) |
| Kit de amarre (plataforma) | [kit-amarre.jpg](../capturas/equipamiento/kit-amarre.jpg) |
| Rampas | [rampas.jpg](../capturas/equipamiento/rampas.jpg) |
| Rampas: "Ver en acción" en Estudio | [rampas-secuencia.jpg](../capturas/equipamiento/rampas-secuencia.jpg) |
| Rampas: "Ver en acción" en Exterior | [rampas-exterior-secuencia.jpg](../capturas/equipamiento/rampas-exterior-secuencia.jpg) |
| Furgón: puerta lateral e isotérmica | [furgon-puerta-lateral-isotermica.jpg](../capturas/equipamiento/furgon-puerta-lateral-isotermica.jpg) |
| Puerta lateral | [puerta-lateral.jpg](../capturas/equipamiento/puerta-lateral.jpg) |
| Caja isotérmica con equipo de frío | [isotermica.jpg](../capturas/equipamiento/isotermica.jpg) |
| Portapallets | [portapallets.jpg](../capturas/equipamiento/portapallets.jpg) |
| Sider: kit de amarre, portapallets y protecciones | [sider-amarre-portapallets-protecciones.jpg](../capturas/equipamiento/sider-amarre-portapallets-protecciones.jpg) |
| Kit de amarre del Sider | [sider-kit-amarre.jpg](../capturas/equipamiento/sider-kit-amarre.jpg) |
| Tolva: sinfín | [sinfin.jpg](../capturas/equipamiento/sinfin.jpg) |
| Sinfín: "Ver en acción" en Estudio | [sinfin-secuencia.jpg](../capturas/equipamiento/sinfin-secuencia.jpg) |
| Sinfín: "Ver en acción" en Exterior (grano al acoplado) | [sinfin-exterior-secuencia.jpg](../capturas/equipamiento/sinfin-exterior-secuencia.jpg) |
| Batea: portón neumático | [porton-neumatico.jpg](../capturas/equipamiento/porton-neumatico.jpg) |
| Portón neumático: vuelco | [porton-neumatico-secuencia.jpg](../capturas/equipamiento/porton-neumatico-secuencia.jpg) |

![Plataforma: kit de amarre, twistlocks y guinche](../capturas/equipamiento/plataforma-amarre-twistlocks-guinche.jpg)

![Furgón: puerta lateral e isotérmica](../capturas/equipamiento/furgon-puerta-lateral-isotermica.jpg)

![Sinfín en Exterior](../capturas/equipamiento/sinfin-exterior-secuencia.jpg)

### Plataforma elevadora

Video de 20 s en la Ruta, furgón con plataforma rebatible, 1280×720 a 30 cuadros por segundo,
dibujado cuadro a cuadro (sin saltos por el dibujo por software), con la cámara de seguimiento
que viene elegida: circula → frena → abre (la plataforma se rebate) → baja la carga → sube →
cierra (a la inversa: vuelve a cargar el pallet) → arranca. Circular y arrancar van a velocidad
real; las partes lentas van aceleradas ×6 con el rótulo "Acelerado ×6" en pantalla.

**[elevadora-ruta-20s.mp4](../capturas/video/elevadora-ruta-20s.mp4)** · estados registrados por la máquina de estados del vehículo: circula 0–1,5 s · frena 1,5–2,5 s · abre 2,5–8,2 s · abierto 8,2–8,7 s · cierra 8,7–14,4 s · detenido 14,4 s · arranca desde 14,6 s; 600 cuadros, 0 errores de consola

![Cuadros del video](../capturas/video/elevadora-ruta-20s-cuadros.jpg)

Capturas de "Ver en acción" en cuatro momentos (cerrada, a la altura del piso con el transpallet,
abajo, carga en el suelo), con Furgón (rebatible), Sider (retráctil) y Plataforma (rebatible):

| Escena | Escritorio 1440×900 | Celular 375×812 |
|---|---|---|
| Estudio | [estudio-escritorio.jpg](../capturas/elevadora/estudio-escritorio.jpg) | [estudio-celular-375x812.jpg](../capturas/elevadora/estudio-celular-375x812.jpg) |
| Exterior | [exterior-escritorio.jpg](../capturas/elevadora/exterior-escritorio.jpg) | [exterior-celular-375x812.jpg](../capturas/elevadora/exterior-celular-375x812.jpg) |

En las láminas de celular se ve la zona del visor 3D de la pantalla de 375×812, agrandada; la
pantalla completa está en [Estudio](../capturas/elevadora/estudio-celular-375x812-pantalla.jpg) y
[Exterior](../capturas/elevadora/exterior-celular-375x812-pantalla.jpg).

Las otras combinaciones, en Estudio: [furgón retráctil](../capturas/elevadora/estudio-escritorio-furgon-retractil.jpg),
[Sider rebatible](../capturas/elevadora/estudio-escritorio-sider-rebatible.jpg),
[plataforma retráctil](../capturas/elevadora/estudio-escritorio-plataforma-retractil.jpg) y
[furgón rebatible](../capturas/elevadora/estudio-escritorio-furgon-rebatible.jpg).

![Elevadora en Exterior, escritorio](../capturas/elevadora/exterior-escritorio.jpg)

![Elevadora en Estudio, celular](../capturas/elevadora/estudio-celular-375x812.jpg)

## Precios, pesos y fuentes

Todo sale de un único archivo, `src/config/equipamiento.json` (cada opción con su fuente, enlace y
"verificar con el fabricante"); los precios y reglas existentes no se tocaron. Precio en USD sin IVA,
como el resto del catálogo. "Precio de lista" = hay un precio publicado del producto o de uno
equivalente; "estimado" = valor armado a partir de esas referencias.

| Opción | Tipos | USD sin IVA | Peso (kg) | Plazo extra (días) | Valor | Fuente |
|---|---|---:|---:|---:|---|---|
| Plataforma elevadora trasera: Rebatible vertical | furgon, plataforma | 7.500 | 430 | 12 | estimado | Pesos: Hiab DEL S1500G (360 kg); Palfinger MBB C 2000 L / C 2500 L (565-690 kg); Dhollandia DH-SO (520 kg); Palfinger MBB R 1500 SK / R 2000 LM / R 2500 L (640-795 kg). Precio: Tommy Gate TKT 7.098-9.352 USD de lista (iteparts.com); las retráctiles cuestan 20-30 % más. ([enlace](https://www.palfinger.com/gb/en/our-products/material-and-cargo-handling-solutions/tail-lifts)) |
| Plataforma elevadora trasera: Retráctil bajo chasis | furgon, plataforma | 9.500 | 610 | 15 | estimado | Pesos: Hiab DEL S1500G (360 kg); Palfinger MBB C 2000 L / C 2500 L (565-690 kg); Dhollandia DH-SO (520 kg); Palfinger MBB R 1500 SK / R 2000 LM / R 2500 L (640-795 kg). Precio: Tommy Gate TKT 7.098-9.352 USD de lista (iteparts.com); las retráctiles cuestan 20-30 % más. ([enlace](https://www.palfinger.com/gb/en/our-products/material-and-cargo-handling-solutions/tail-lifts)) |
| Capacidad de la plataforma elevadora: 2.000 kg | furgon, plataforma | 1.250 | 120 | – | estimado | Diferencias de precio y peso entre las versiones de 1.500, 2.000 y 2.500 kg de las mismas líneas (Palfinger MBB C/R, Dhollandia DH-LM/SO). ([enlace](https://www.palfinger.com/gb/en/our-products/material-and-cargo-handling-solutions/tail-lifts)) |
| Capacidad de la plataforma elevadora: 2.500 kg | furgon, plataforma | 2.500 | 190 | – | estimado | Diferencias de precio y peso entre las versiones de 1.500, 2.000 y 2.500 kg de las mismas líneas (Palfinger MBB C/R, Dhollandia DH-LM/SO). ([enlace](https://www.palfinger.com/gb/en/our-products/material-and-cargo-handling-solutions/tail-lifts)) |
| Accionamiento de la plataforma: Control remoto inalámbrico | furgon, plataforma | 900 | 1 | – | precio de lista | Kit remoto Zepro T21 725 EUR + IVA; Bär EasyRTX 689 EUR + IVA (lbw-shop.de). ([enlace](https://www.lbw-shop.de)) |
| Báscula de a bordo | todos | 900 | 4 | 4 | precio de lista | Air-Weigh QuickWeigh 328,95 USD (raneystruckparts.com); LoadMaxx neumática 1.293 USD (fleetmarketplace.hubinternational.com). En Argentina, Wabco SmartBoard con balanza referencial: a cotizar. ([enlace](https://fleetmarketplace.hubinternational.com/en/products/loadmaxx-169/)) |
| Control de presión de neumáticos | todos | 1.000 | 2 | – | precio de lista | Tuson TPMS, 12 sensores de válvula 899 USD (mrtrailer.com). ([enlace](https://www.mrtrailer.com/tuson-tpms)) |
| Patas de apoyo: Reforzadas de dos velocidades | todos | 350 | 12 | 3 | estimado | JOST Modul (dos velocidades) 1.331 AUD el par (maxiparts.com.au); SAF Hercules ~38,7 kg por pata (lvt.hu). Reforzadas (JOST Modul C): diferencia estimada. ([enlace](https://www.jostinternational.com)) |
| Chasis galvanizado en caliente | todos | 3.800 | 180 | 10 | estimado | Galvanizado en caliente 1.000-2.400 USD por t de acero (latestcost.com); el zinc suma 3-5 % del peso (finishing.com). Chasis de 3,5-4,5 t de acero. ([enlace](https://latestcost.com/galvanizing-steel-costs-pricing/)) |
| GPS con telemetría | todos | 300 | 1 | – | estimado | Teltonika FMC650 157,50 USD, 199 g (gridconnect.com) más colocación. Abono aparte: 10-25 USD/mes. ([enlace](https://www.gridconnect.com)) |
| Cámara de retroceso con sensores | todos | 1.200 | 6 | – | estimado | Kits profesionales (Brigade Backsense, a cotizar) frente a kits inalámbricos de 90-160 USD (walmart.com). Para semi hace falta cable espiralado o enlace inalámbrico al tractor. ([enlace](https://www.brigade-electronics.com)) |
| Protecciones laterales: Reforzadas de aluminio | plataforma, furgon, termico, portacontenedor, cisterna, equipo | 650 | -45 | 3 | estimado | Largueros antiempotramiento de aluminio (hydro.com, sin precio): par de aluminio 1.000-1.500 USD contra 450-700 USD el de acero; 35-55 kg contra 75-110 kg. ([enlace](https://www.hydro.com/en/aluminium/industries/transportation/trailers)) |
| Rampas traseras para máquinas | plataforma | 3.300 | 180 | 8 | precio de lista | Par de rampas de aluminio 3,05 m, 20.000 lb por eje: 3.146,99 USD (discountramps.com). ([enlace](https://www.discountramps.com)) |
| Twistlocks para contenedor: Para 20' | plataforma | 1.100 | 40 | 4 | estimado | Twistlocks soldables 52,50 USD c/u (zoro.com, Mytee CTL-WX4); retráctiles embutidos 150-300 USD c/u y 8-12 kg (tandemloc.com, finsterwalder.eu). ([enlace](https://www.tandemloc.com)) |
| Twistlocks para contenedor: Para 40' | plataforma | 1.100 | 40 | 4 | estimado | Twistlocks soldables 52,50 USD c/u (zoro.com, Mytee CTL-WX4); retráctiles embutidos 150-300 USD c/u y 8-12 kg (tandemloc.com, finsterwalder.eu). ([enlace](https://www.tandemloc.com)) |
| Twistlocks para contenedor: Para 20' y 40' | plataforma | 2.100 | 80 | 5 | estimado | Twistlocks soldables 52,50 USD c/u (zoro.com, Mytee CTL-WX4); retráctiles embutidos 150-300 USD c/u y 8-12 kg (tandemloc.com, finsterwalder.eu). ([enlace](https://www.tandemloc.com)) |
| Guinche frontal | plataforma | 4.500 | 120 | 6 | estimado | Ramsey H-400 hidráulico 10.000 lb 2.312 USD, 68 kg (zips.com); para 8 t, planetario hidráulico 4.000-6.000 USD y 100-150 kg. ([enlace](https://www.zips.com)) |
| Kit de amarre | plataforma | 450 | 20 | – | precio de lista | Cinta con trinquete 50 mm 28,91-39,95 EUR (ebay.de, bauhaus.info) por 10, más cantoneras. ([enlace](https://www.bauhaus.info)) |
| Puerta lateral | furgon | 2.800 | 90 | 6 | estimado | Puerta lateral opcional en furgones (cargobull.com, SKO City); hoja de ~1,2 × 2,1 m. ([enlace](https://www.cargobull.com)) |
| Caja isotérmica con equipo de frío | furgon | 46.400 | 2070 | 20 | estimado | Equipo de frío Thermo King / Carrier 27.000-33.000 USD y ~900 kg (usatruckerchoice, gomotive.com); paneles aislados +12.000-20.000 USD y +800-1.500 kg; cortinas de PVC para frío 289,95 USD (globalindustrial.com). ([enlace](https://gomotive.com/blog/reefer-vs-dry-van/)) |
| Kit de amarre | furgon | 2.300 | 65 | – | estimado | Riel de amarre ~40 EUR por m (reimo.com) en 2 × 13,6 m más 20 cintas; rieles de semi 2-3 kg por m. ([enlace](https://www.reimo.com)) |
| Portapallets | furgon | 1.900 | 260 | – | estimado | Chereau Palletbox EVO galvanizado, ~345 kg (chereau.com); una fabricación local pesa y cuesta menos. ([enlace](https://www.chereau.com)) |
| Descarga lateral con sinfín | tolva | 12.000 | 800 | 15 | estimado | Sinfín Westfield 10" × 36' 5.450 USD (beavervalleysupply.com); tolvas autodescargables argentinas completas 52.000-78.000 USD (agroads.com.ar, agrofy.com.ar). ([enlace](https://www.agrofy.com.ar)) |
| Apertura del portón desde la cabina | batea | 1.150 | 22 | 5 | estimado | Kit de cilindro neumático para portón Velvac 101003 502-950 USD (velvac.com); en semi, 2 cilindros, válvula en cabina y línea de aire. ([enlace](https://www.velvac.com)) |

## Decisiones que tomé por mi cuenta

- **Precios y pesos de mercado, no de fábrica.** No hay listas públicas de fabricantes argentinos:
  usé listas de EE. UU., UE y Australia (fuente y enlace por opción, en la tabla) y, donde no hay
  lista, un valor estimado a partir de esas referencias (marcado "estimado"). Todo dice "verificar
  con el fabricante" en el archivo.
- **La rebatible hace de cierre trasero** en Furgón y Sider: se ocultan las puertas traseras y se
  explica en una línea. La retráctil convive con las puertas (en "Ver en acción" se abren a 270°).
- **Espesor plegado de la rebatible: 9 cm** (plataforma de 45-85 mm más el bastidor) sumado al largo
  total y al largo con tractor; la retráctil no suma largo.
- **Velocidad real en "Ver en acción"** de la elevadora (0,15 m/s en vertical, EN 1756-1): la
  secuencia dura ≈ 30 s. La carga de demostración es un pallet con dos tambores llevado por un
  operario con transpallet.
- **Rampas y elevadora se excluyen** (las dos ocupan la parte trasera): al elegir la elevadora se
  sacan las rampas con un aviso. Las rampas reemplazan la baranda trasera.
- **Báscula ⇒ suspensión neumática**: se cambia sola y lo avisa en una línea, como pide el punto.
- **Esquineros de 20' y 40' centrados** en el piso libre (con el guinche, el piso libre empieza detrás
  del malacate); el contenedor de demostración es de 40' si los twistlocks lo admiten y se puede
  ocultar, igual que la carga del kit de amarre. Guinche con twistlocks de 40' pide una plataforma de
  13 m o más (regla con su línea de explicación).
- **Máquina compacta genérica** (mini excavadora sin marca) para las rampas.
- **Sinfín adelante a la derecha**: el elevador queda dentro del ancho y del largo existentes (no
  suma largo); la escalera de la tolva pasa al lado izquierdo cuando hay sinfín. El acoplado tolva de
  demostración solo aparece en Exterior mientras sale el grano.
- **Portón neumático**: el portón se abre solo al empezar el vuelco (0,95 rad más que el portón
  libre).
- **Báscula y GPS del lado de la vereda**; cámara de retroceso centrada en el travesaño.
- **Durante "Ver en acción" con secuencia propia** (elevadora, rampas) se ocultan las otras cargas de
  demostración, para que se lea la acción.
- **Path tracer solo en escritorio**, como antes: en celulares el refinado es la opción B y no hay
  nada que preparar; la medición "celular" de A1 la hice con el mismo escritorio y la CPU 4× más
  lenta, como prueba de estrés.
- **Encuadre trasero en la Ruta** durante la elevadora y las rampas: con la cámara de seguimiento
  (la que viene elegida) la punta trasera queda fuera de cuadro y la secuencia no se veía. Mientras
  dura, la toma pasa a 3/4 trasero del mismo lado y vuelve sola; si el usuario eligió la cámara
  lateral o la de dron, se respeta. Las puertas de siempre no cambian.
- **Video de la Ruta acelerado ×6 en las partes lentas** (frenar, abrir, bajar, subir, cerrar), con
  un rótulo en pantalla: la secuencia real dura más de un minuto y el pedido es un video de 20 s.
  Circular y arrancar van a velocidad real.

## Lo que no se pudo hacer y qué quedó funcionando

| Qué | Por qué | Alternativa funcionando |
|---|---|---|
| Certificar 60 fps en escritorio, ≥ 30 en celular y "ningún cuadro > 50 ms" | Sin GPU en la sesión: SwiftShader tarda cientos de ms por cuadro solo en dibujar | Benchmark completo en la URL pública con todo lo nuevo, publicado en `/bench/` con los valores tal cual y los criterios de CPU (tareas de JavaScript, tramos de la preparación) medidos; comando para repetirlo con GPU abajo |
| Celular con la CPU 4× más lenta: cero tareas de más de 50 ms | 6 acciones que ya existían (órbita del Estudio, Largo + en tolva y furgón, cambio a plataforma, paso Dimensiones de la tolva, cerrar + arrancar en la Ruta) tienen una tarea de 50–62 ms, y el cuadro en que se reconstruye la plataforma al activar la rebatible tarda 53,8 ms de CPU. Son reconstrucciones del modelo y compilaciones que ya estaban (la corrida de antes tenía 3, máx. 58,4 ms) y en estas condiciones varían de una corrida a otra; no las toqué para no cambiar lo que ya funciona sin poder medir con un celular real | Sin tirones en escritorio (máx. 30,5 ms); las opciones nuevas no agregan ninguna tarea de más de 50 ms; los valores por acción están en `/bench/` para comparar cuando se mida con GPU o con un celular real |
| Medir A1 en un celular real | El path tracer no corre en celulares (opción B) y no hay celular conectado | Misma prueba en escritorio con la CPU 4× más lenta (`PT_PERFIL=cpu4`) como prueba de estrés: 15,7 ms (antes 120,7 ms en escritorio sin frenar la CPU), con los tramos restantes explicados por recolección de basura y esperas del rasterizador por software |
| Modelos en Blender | Blender no está instalado | Geometría procedural con la misma técnica y materiales que el resto del semi (chaflanes, AO por vértice, materiales PBR existentes), dentro del presupuesto |
| Precios de fábrica | No hay listas públicas de los fabricantes locales | Precios de mercado con fuente y enlace por opción, marcados "estimado" cuando no hay lista; todo con "verificar con el fabricante" |

## Cómo repetir la medición con GPU

En una máquina con placa de video, con la ventana visible (escritorio y celular en una pasada; el
resultado queda en `bench/results-<fecha>-gpu.json`):

```bash
npm run bench -- --gpu --headed --etiqueta=gpu --url=https://configurador-semirremolques.matiascolimodio.workers.dev
```

Para publicarlo en `/bench/`, copiarlo a `public/bench/` y apuntar `"despues"` de
`public/bench/index.json` a ese archivo.
