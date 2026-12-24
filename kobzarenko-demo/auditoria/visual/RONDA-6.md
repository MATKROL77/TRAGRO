# Auditoría visual 3D — Ronda 6 (cierre final)

- **URL auditada:** https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a581957561
- **Fecha:** 2026-12-24 (UTC)
- **Método:** caja negra sobre la URL pública, Chromium sin pantalla con render por software; clics, teclas y toques reales para lo que se prueba; `__kz` solo para preparar estado, fijar el segundo de la secuencia y leer. No se abrió ni se envió el formulario de pedido.
- **Capturas:** `capturas/r6/` · **Guiones:** `scripts/r6/` · **Salidas:** `notas/r6/`

## 1. Resumen

| Punto | Estado | En una línea |
|---|---|---|
| V-032 (resto): cotas con el camión del sinfín | **CONFIRMADO** | En las tomas de 5, 9 y 13 s no se ve ninguna línea ni etiqueta (24 de 24); en la llegada se ven las 6 del costado libre, limpias (8 de 8); al cortar vuelven a su lugar (8 de 8). En el cruce aparecen las 6 juntas, sin estados a medias. Con cinta recargadora, igual que en la ronda 5. |
| V-033: fichas del piso y de la pared delantera en 360×740 | **CONFIRMADO** | Las dos fichas miden 101 px, igual que las demás, y los 5 puntos quedan a la vista en las 7 configuraciones (14 de 14, más 8 de repetición). En 390×844 sigue bien (15 de 15). En escritorio los textos nuevos se leen completos. |
| Encuadre al cortar con cotas cambiadas durante la secuencia | **CONFIRMADO** | TZP-39 con cinta y con sinfín, 1440×900 y 1280×800: al cortar con Stop, Escape o cambio de escena la vista vuelve con el encuadre que corresponde (0,00 m de diferencia con el de reposo, 15 de 15) y la etiqueta más cercana al borde queda a 29 px o más. |
| Regresión: cotas en reposo | **CONFIRMADO** | 6 configuraciones iguales a la ronda 5 (mismas posiciones al píxel en 5; 403–444 píxeles de 855.780 de diferencia de imagen). |
| Regresión: 20 combinaciones al azar | **CONFIRMADO** | 20 combinaciones × 2 pasadas: 0 colisiones. |

Errores de consola: 0 en las 10 tandas. Capturas: 226.

**Hallazgo nuevo:** uno, de severidad BAJA y de criterio (V-034, sección 3): si las cotas se prenden con la secuencia del sinfín ya en marcha, la toma de llegada queda sin lugar para ellas y dos etiquetas de altura quedan pegadas al borde izquierdo del visor.

**Cierre: 0 pendientes de mi lista.** Queda solo la observación V-034 (BAJA, criterio) para decidir si se atiende o se acepta.

## 2. Detalle por punto

### V-032 (resto) — cotas con el camión del sinfín en escena: CONFIRMADO

Dimensions prendido con clic real, vista de partida Overview, 1440×900. Modelos TZP-22, 35, 39 y 46 con sinfín. Dos pasadas completas por modelo.

| Momento | Qué se ve | Veces |
|---|---|---|
| Tomas propias a los 5, 9 y 13 s (cámara del costado del camión) | Ninguna línea ni etiqueta de cota: 0 de 6 etiquetas a la vista, y en las imágenes no queda ninguna línea sobre el camión, la carga ni el tractor. El botón Dimensions sigue marcado. | 24 de 24 (4 modelos × 3 tomas × 2 pasadas) |
| Toma de llegada (21,3 s, costado libre) | Las 6 cotas, todas del lado libre del remolque, con el camión detrás; ninguna línea pasa por dentro del camión. | 8 de 8 (4 modelos × 2 pasadas) |
| Corte con Escape al terminar | Vuelve a reposo; las 6 etiquetas en el mismo lugar que antes de lanzar (±2 px) y la cámara a 0,00 m de la partida. | 4 de 4 |
| Corte con Stop a los 13 s | Igual: 6 etiquetas en su lugar, cámara a 0,00 m. | 4 de 4 |

**Cruce final de cámara** (barrido cada 0,1 s entre 16,2 y 18,1 s, 4 modelos; y una pasada en tiempo real en TZP-39): las cotas aparecen las 6 juntas en el instante en que la cámara cruza al costado libre (17,0 s), sin estados intermedios: ninguna lectura con parte de las etiquetas, ni con opacidad distinta de 0 o 1. A los 16,9 s hay 0 y a los 17,0 s hay 6, en los 4 modelos. En ese momento la cámara está alta y casi sobre el remolque; las líneas quedan del lado libre y el camión del otro. Durante los 0,8 s que tarda en bajar a la toma de llegada, dos etiquetas de altura pasan cerca del borde izquierdo del visor y se acomodan al llegar; no se ve nada cortado ni pintado sobre el camión. En tiempo real: 0 etiquetas hasta los 16,7 s y 6 desde los 17,7 s.

**Vistas elegidas por el cliente con la secuencia en marcha** (TZP-22 y TZP-39, a los 13 s): desde el costado libre y desde arriba del lado libre se ven las 6 cotas; desde el costado del camión y desde arriba del lado del camión, ninguna. Con la cámara Rear elegida por clic (TZP-39): ninguna, como está decidido. Al cortar desde cualquiera de esas vistas vuelven las 6.

**Con cinta recargadora** (TZP-27 y TZP-39): igual que en la ronda 5. Las 6 cotas siguen a la vista en toda la secuencia (5, 9, 13 y 21,3 s), en los mismos lugares: las capturas de los 13 s y de la llegada difieren de las de la ronda 5 en 460–712 píxeles de 855.780 (ruido del render). Cortes con Escape y con Stop: 6 etiquetas en su lugar, cámara a 0,00 m (4 de 4).

Capturas: `capturas/r6/01-cotas/_sheet-cotas.jpg`, `_sheet-cruce.jpg`, `*-auger__p1-t5-toma.jpg`, `*-auger__p1-t21_3-toma.jpg`, `cruce-39-auger__t17.jpg`.

### V-033 — fichas «Two-part moving floor» y «Sliding front wall» en celular: CONFIRMADO

Toques reales sobre los puntos, con Key features prendido desde el menú del celular, vista Overview.

- **360×740**, las 7 configuraciones de la ronda 5 (TZP-27 y TZP-39 con cinta recargadora, TZP-22 y TZP-46 con sinfín, TZP-27 con apilador, TZP-22 con portón, TZP-35 con esparcidor) × 2 fichas, más una segunda pasada en 4 de ellas: las dos fichas ocupan ahora de y=214 a y=315 (101 px), lo mismo que las demás (antes 117 px, desde y=198). Ningún punto queda con el centro bajo la ficha: 22 de 22. Los 5 puntos se ven enteros en 6 configuraciones (el aro del más bajo queda entre 1 y 11 px por encima de la ficha, aprox.). En TZP-22 con sinfín los puntos de la lanza y del tren rodante quedan a la vista y se pueden tocar, con los 2–4 px inferiores del aro bajo el borde de la ficha; pasa igual con cualquier ficha de ese alto (también con la de la lanza), no es propio de estas dos.
- **390×844** (TZP-27 con cinta, TZP-22 con sinfín, TZP-39 con portón; las 5 fichas): fichas de 102 px (75 px la del tren rodante de 2 ejes, que tiene una línea menos), el punto más bajo queda entre 13 y 43 px por encima: 15 de 15.
- **Textos nuevos**, iguales en celular y escritorio: «Two-part moving floor — Stage 1: front floor and wall move to mid-body. Stage 2: the wall alone pushes on to the rear. — Floor in 5 mm steel sheet, sides in 3 mm.» y «Sliding front wall — The front wall travels the full body length and pushes the load out the rear: no tipping. — Sliding wall in 5 mm steel sheet.» Sin texto cortado ni desbordado (alto y ancho del contenido iguales a los de la caja en las 51 lecturas).
- **Escritorio 1440×900** (TZP-39 con portón y TZP-22 con sinfín, las 5 fichas por clic real): las fichas se abren junto a su punto, 300 px de ancho, letra de 15 px, texto completo y legible en las 10. La del piso mide 177 px y las otras 158 (una línea más por el ancho de la caja); no molesta.

Capturas: `capturas/r6/04-fichas/_sheet-cel360-p1.jpg`, `_sheet-cel360-p2.jpg`, `_sheet-cel390-p1.jpg`, `_sheet-escritorio.jpg`.

### Encuadre al cortar con cotas cambiadas durante la secuencia: CONFIRMADO

TZP-39 con cinta recargadora y con sinfín, en 1440×900 y 1280×800, vista de partida Overview elegida por clic. Referencia: la misma vista en reposo con cotas y sin cotas (la vista con cotas se aleja entre 1,9 y 4,7 m para darles lugar).

| Caso (clic real en Dimensions durante la secuencia) | Corte | Resultado en los 4 casos (2 unidades × 2 tamaños) |
|---|---|---|
| Arranca sin cotas, se prenden a los 5 s | Stop a los 13 s | Vuelve con el encuadre de «con cotas»: 0,00 m de diferencia, las 6 etiquetas en el mismo lugar que en reposo |
| Arranca sin cotas, se prenden a los 9 s | Escape con la secuencia terminada | Igual: 0,00 m, 6 etiquetas en su lugar |
| Arranca sin cotas, se prenden a los 5 s | Cambio de escena a Studio a los 13 s (3 casos) | Igual: 0,00 m, 6 etiquetas en su lugar |
| Arranca con cotas, se apagan a los 5 s | Escape con la secuencia terminada | Vuelve con el encuadre de «sin cotas»: 0,00 m, sin etiquetas |

Total: 15 de 15 cortes. Distancia de la etiqueta más cercana a cada borde del visor después del corte: derecha 44–54 px en 1440×900 y 29–53 px en 1280×800; izquierda, arriba y abajo más de 200 px. Ninguna etiqueta queda sobre la tarjeta de precio, la barra, el botón Compare ni la leyenda.

Capturas: `capturas/r6/02-encuadre/_sheet-encuadre-1440.jpg`, `_sheet-encuadre-1280.jpg`.

### Regresión: CONFIRMADO

- **Cotas en reposo** (Overview, 1440×900): TZP-22, 39 y 46 con sinfín, TZP-27 y 39 con cinta, TZP-35 con esparcidor. Las posiciones de las etiquetas son las mismas que en la ronda 5 al píxel en las 5 que tenía medidas, y las 6 imágenes difieren de las de la ronda 5 en 403–444 píxeles de 855.780. `capturas/r6/01-cotas/_sheet-reposo.jpg`.
- **20 combinaciones al azar** (semilla nueva, los 7 modelos, con y sin tractor), dos pasadas: 0 colisiones en las 40 lecturas. En 14 de las 20 el configurador ajustó alguna opción por sus reglas (suspensión o juego de cardán), como en rondas anteriores; las colisiones se leyeron sobre lo que quedó aplicado. `capturas/r6/03-regresion/`.

## 3. Hallazgo nuevo

### V-034 — Toma de llegada del sinfín sin lugar para las cotas si se prendieron con la secuencia en marcha — BAJA (criterio)

- **URL y tamaño:** `?v=a581957561`, 1440×900 y 1280×800.
- **Pasos:** TZP-39 (o TZP-46) con Reloading auger, Dimensions apagado, vista Overview. Clic en «See it in action». Con la secuencia en marcha (probado a los 9 s y a los 19 s, ya en la toma de llegada), clic en Dimensions. Mirar la toma de llegada (desde los 17,8 s hasta el final).
- **Obtenido:** la toma de llegada usa el encuadre pensado para «sin cotas». Las etiquetas «H 5.08 m (est.)» y «H 3.57 m» quedan a 3 px del borde izquierdo del visor (enteras y legibles, corridas hacia adentro; sus líneas quedan a 8–30 px del borde). TZP-39: 3 px en 1440×900 y en 1280×800. TZP-46: 3 px en 1440×900. En TZP-22 no pasa (43 y 71 px).
- **Esperado:** el mismo lugar que cuando las cotas ya estaban prendidas al lanzar (TZP-39: 60 px en 1440×900 y 30 px en 1280×800; TZP-46: 31 px), o que cuando se prenden con la secuencia terminada, que sí reacomoda la toma (38 y 28 px).
- **Veces:** 9 de 9 en TZP-39 y TZP-46 (3 por modelo y tamaño), más 2 en la prueba de encuadre.
- **Alcance:** solo sinfín, solo si el cliente prende las cotas a mitad de la secuencia, y solo hasta que corta (al cortar el encuadre queda bien, punto anterior). No se pierde ningún dato. Con cinta recargadora no pasa. Por eso BAJA y de criterio.
- **Capturas:** `capturas/r6/05-llegada/1440-39-auger__b-durante-t9.jpg` contra `1440-39-auger__a-antes.jpg`; `_sheet-llegada-1440.jpg`, `_sheet-llegada-1280.jpg`; `capturas/r6/02-encuadre/1440-39-auger__s3-prende-escape-fin-a-durante.jpg`.
- **Cómo repetir:** `node scripts/r6/r6-vis-03-llegada.mjs`.

## 4. Notas (no son hallazgos)

- En el cruce de cámara las cotas aparecen de golpe a los 17,0 s, cuando la cámara pasa sobre el remolque; es un cambio limpio, de un cuadro a otro.
- Desde una vista lateral del costado libre, la línea de altura total se ve por delante del camión que está detrás del remolque; es correcto (la línea está más cerca de la cámara que el camión) y la línea no entra en el camión.
- En escritorio la ficha de un punto se abre junto a él y puede tapar algún punto vecino mientras está abierta, como en rondas anteriores.

## 5. Límites

- Render por software: los tiempos de la secuencia se fijaron con el reloj de pruebas (`action.seek`) para tener tomas repetibles; la pasada en tiempo real del cruce lee un dato por segundo, así que el instante exacto de aparición (17,0 s) sale del barrido con reloj fijo.
- La cámara Rear por clic con el camión en escena se probó en un modelo (TZP-39), una vez; las otras cámaras con nombre no se repasaron (decisión ya tomada).
- TZP-46 en la prueba de la toma de llegada (V-034) se midió solo en 1440×900.
- No se probó en un celular real ni con GPU; no se abrió el formulario de pedido.

## 6. Guiones

| Guion | Qué cubre | Salida |
|---|---|---|
| `scripts/r6/r6-vis-01-cotas.mjs` | V-032 (sinfín, cinta, reposo), encuadre al cortar, 20 combinaciones | `notas/r6/01-cotas.log` |
| `scripts/r6/r6-vis-02-fichas.mjs` | V-033 en 360×740, 390×844 y escritorio | `notas/r6/02-fichas.log` |
| `scripts/r6/r6-vis-03-llegada.mjs` | V-034: toma de llegada según cuándo se prenden las cotas | `notas/r6/03-llegada.log` |
