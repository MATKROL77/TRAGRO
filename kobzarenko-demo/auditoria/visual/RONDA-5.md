# Auditoría visual 3D — Ronda 5 (cierre)

- **URL auditada:** https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9e01e0f3b6
- **Método:** caja negra, Chromium headless con render por software, clics/toques/teclas reales para lo que se prueba; `__kz` solo para preparar estado y leer. Sin envíos del pedido (no se abrió el formulario).
- **Capturas:** `auditoria/visual/capturas/r5/` · **guiones:** `auditoria/visual/scripts/r5/` · **registros:** `auditoria/visual/notas/r5/`
- Errores de consola: 0 en todos los lotes. 612 capturas, 9 guiones.

## 1. Estado de cada punto

Resumen: 8 comprobaciones confirmadas y 2 parciales con un resto BAJA de criterio cada una. La tabla completa y la lista de pendientes están en la sección 6; el detalle, en las secciones 2 y 3.

## 2. Detalle por punto

### V-030 (resto) — punto de la unidad trasera con apilador y cargador de remolacha: CONFIRMADO

- Casos: apilador en TZP-27, TZP-39 y TZP-46; cargador en TZP-27 y TZP-39. Key features prendido con clic real; cámara Rear y Overview elegidas con clic real en Cameras; además cuatro vistas desde atrás (recta, 3/4 izquierda, 3/4 derecha, alta) y un arrastre real del mouse partiendo de Rear. 7 vistas por caso, 35 en total.
- Desde Rear y desde atrás en general el punto cae **sobre la cinta** (sobre la banda o su bastidor) en las 5 configuraciones y en las 6 vistas traseras de cada una (30 de 30). Ya no flota sobre el suelo al lado de la punta.
  - Posición en pantalla desde Rear (1440×900): apilador TZP-27 (634, 512), TZP-39 (658, 516), TZP-46 (670, 523); cargador TZP-27 (591, 509), TZP-39 (611, 512). En la ronda 4, TZP-39 con apilador estaba en (762, 536), sobre el suelo.
- Desde adelante (Overview) sigue sobre el canto trasero del lateral: TZP-39 con apilador tiene los 5 puntos en el mismo píxel que en la ronda 4.
- Con las otras cuatro unidades no cambió: portón (TZP-39), sinfín (TZP-39) y discos (TZP-27) tienen los 5 puntos en el mismo píxel que en la ronda 4, desde Rear y desde Overview; esparcidor de batidores (TZP-35) igual que en la ronda 4 desde Rear.
- Clic real sobre el punto desde Rear (TZP-39 con apilador): abre la ficha correcta («Interchangeable rear unit … Fitted now: Beet conveyor (clamp builder)»).
- Capturas: `capturas/r5/01-puntos/_sheet-cintas.jpg`, `_sheet-otras-unidades.jpg`, `39-clamp__rear.jpg`, `39-clamp__atrasAlto.jpg`, `27-reloader__rear.jpg`, `27-reloader__atrasDer.jpg`, `39-clamp__rear-ficha.jpg`; posiciones en `capturas/r5/01-puntos/log.jsonl`.

### V-032 — cotas con un camión en escena: PARCIAL (lo medible está arreglado; queda un resto de vista, BAJA)

Casos: sinfín en TZP-22, TZP-39 y TZP-46; cinta recargadora en TZP-27 y TZP-39. Dimensions prendido con clic real; secuencia con clic real en «See it in action»; tres pasadas por caso (cámara propia de la secuencia; etapa 2 mirada desde arriba, de costado y de atrás; toma de llegada mirada desde arriba, de costado y de atrás). 70 capturas.

Lo que quedó bien:

- **Ninguna línea queda dentro del camión.** Mirado desde arriba en la etapa 2 (t = 13 s) y en la llegada (t = 21,3 s), 5 de 5 casos:
  - con sinfín, largos, altos y ancho están del costado opuesto al camión; la línea de ancho arranca a algo menos de 1 m del camión (estimado sobre `39-auger__t13-arriba.jpg`);
  - con cinta recargadora, ancho y altos quedan pegados a la cola del remolque, entre el remolque y la culata del camión, y la línea de largo total corre por el suelo al costado del camión, fuera de su caja (`27-reloader__t13-arriba.jpg`, `27-reloader__t13-atras3q.jpg`, `39-reloader__t21_3-atras3q.jpg`).
- **Toma de llegada con sinfín:** limpia en los 3 modelos; las cotas quedan del lado de la cámara, sobre el suelo, y el camión detrás (`22-auger__t21_3-toma.jpg`, `39-auger__t21_3-toma.jpg`, `46-auger__t21_3-toma.jpg`).
- **Al cortar vuelven a su lugar:** Escape con la secuencia terminada (5 de 5): estado `idle`, botón «See it in action», las 6 etiquetas en el mismo píxel que en reposo y la cámara en la vista de partida (0,00 m). Stop en la etapa 2 y Escape al final después de haber movido la cámara (10 cortes más, las 10 capturas miradas): las cotas vuelven a su lugar (`*__corte2-stop-t13.jpg`, `*__corte3-escape-fin.jpg`).
- **En reposo están donde estaban:** la captura en reposo de TZP-22 y TZP-46 con sinfín y de TZP-27 y TZP-39 con cinta recargadora es igual a la de la ronda 4 (difieren 443 a 492 píxeles de 855 780, menos de 0,06 %, ruido de compresión). Control sin camión (TZP-35 con esparcidor, t = 13 y 21,3 s): las cotas siguen al equipo como antes.

Lo que queda (ver hallazgo V-032 resto en la sección 3): con sinfín, en las tomas propias de la secuencia anteriores a la llegada la cámara mira desde el costado del camión, y las líneas, que se pintan por encima de todo, se ven cruzando la imagen del camión aunque estén del otro lado.

Capturas: `capturas/r5/02-cotas/_sheet-cotas.jpg`; posiciones de las etiquetas y resultado de cada corte en `capturas/r5/02-cotas/log.jsonl`.

### N-1 — recorrido de la cámara con sinfín: CONFIRMADO

7 modelos en escritorio (1440×900) y 7 en celular (390×844). Secuencia iniciada con clic o toque real; la cámara se leyó cada 0,1 s entre 0 y 2,5 s y entre 16,1 y 18,3 s, más puntos intermedios (58 lecturas por modelo); además 3 modelos en tiempo real sin tocar el reloj (14 lecturas cada uno en los primeros 6,5 s).

- **Arranque:** la cámara sube y se aleja por el mismo costado de partida. TZP-22: partida (15,2; 6,0; −19,5) → t 0,3 s (11,1; 13,6; −20,5) → t 0,5 s (5,6; 22,6; −21,7) → t 1 s (−6,4; 33,7; −24,1). TZP-46: partida (18,8; 6,6; −22,9) → t 0,5 s (6,8; 21,0; −29,4) → t 1 s (−8,3; 28,8; −37,1). En los 7 modelos la distancia lateral al eje del equipo nunca baja de 15,7 m en los primeros 3 s: no pasa por encima de la carga. En tiempo real (TZP-22, 39 y 46): 0 lecturas del costado opuesto en los primeros 6,5 s.
- **Cambio de costado solo al final:** el primer instante del otro costado es t = 17,0–17,1 s en los 7 modelos y la cámara queda quieta en la toma de llegada desde t = 17,8 s hasta el final (21,3 s).
- **Sin atravesar el equipo ni bajar del suelo:** al pasar sobre el eje del equipo la cámara está a 19,9–22,4 m de altura (el equipo mide 3,4–5,1 m); la altura mínima de todo el recorrido es 6,2–6,5 m (la de partida y la de llegada). Capturas del cruce en TZP-22, TZP-35 y TZP-46: `capturas/r5/03-camara/_sheet-cruce.jpg`.
- **Toma de llegada:** remolque entero adelante, tractor y sinfín a la vista y camión detrás, en los 7 modelos en escritorio y en los 7 en celular (`_sheet-escritorio.jpg`, `_sheet-celular.jpg`).
- **Escape con la secuencia terminada** (cambio de esta versión): cierra el final y devuelve la vista de partida. 7 de 7 en escritorio y 7 de 7 en celular: estado `idle`, botón «See it in action», cámara a 0,00 m de la partida, sin camión ni carga descargada (`_sheet-tras-escape.jpg`).
- En celular el recorrido es el mismo: en los primeros 2 s la cámara se aleja por el costado de partida (TZP-22: de −17,4 a −21,8 m; TZP-46: de −21,7 a −35,4 m) y a t = 18 s ya está en la llegada.
- Sigue igual que en la ronda 4 (no es hallazgo): durante unas décimas de segundo del cruce (t ≈ 17,1–17,3 s) el equipo queda en parte fuera de cuadro.

Registro completo de posiciones: `capturas/r5/03-camara/log.jsonl`.

### Ficha de un punto en celular — 390×844: CONFIRMADO · 360×740: PARCIAL (resto BAJA)

Toques reales sobre los puntos (Key features prendido desde el menú «…»), 9 fichas por tamaño en la primera pasada (TZP-39 con portón: los 5 puntos; TZP-27 con cargador y TZP-46 con apilador: unidad trasera y piso) y 14 más en 360×740 (7 configuraciones × las dos fichas largas).

- **Más compacta y legible:** la ficha mide 101–102 px de alto (tres de las cinco) o 117 px (piso y pared delantera, que tienen un renglón más); ancho completo menos 8 px por lado; título, dos o tres renglones y un renglón en negrita; sin texto cortado ni barra de desplazamiento (alto del contenido = alto de la ficha en las 18 mediciones de la primera pasada). Queda al pie del visor, encima de la barra (decisión ya tomada).
- **390×844:** 9 de 9 con los 5 puntos a la vista por encima de la ficha (borde superior de la ficha en y = 236–251; punto más bajo en y = 224).
- **360×740, fichas cortas** (unidad trasera, tren rodante, lanza): los 5 puntos a la vista en 5 de 5.
- **360×740, fichas largas** (piso y pared delantera): los dos puntos de abajo (lanza y tren rodante) quedan cortados por el borde superior de la ficha. Ver hallazgo V-033 en la sección 3.

Capturas: `capturas/r5/05-ficha-leyenda/_sheet-ficha-390.jpg`, `_sheet-ficha-360.jpg`, `_sheet-ficha-360b.jpg`; medidas en `capturas/r5/05-ficha-leyenda/log.jsonl`.

### Leyenda de la secuencia en 568×320: CONFIRMADO

- 6 unidades (sinfín, apilador, esparcidor, cinta recargadora, discos, portón) × 4 momentos (1,5 s, 5 s, 13 s y final) = 24 capturas en 568×320, más 8 en 844×390 (sinfín y cinta recargadora). Secuencia iniciada con toque real.
- **Ningún texto sale del recuadro** en las 32: cada renglón queda dentro del recuadro y el recuadro no tiene desplazamiento. En 568×320 el recuadro mide 170 px de ancho (138 px al terminar, al lado de «Play again») y 82–109 px de alto; el título parte en 2 o 3 renglones y el subtítulo en 2 a 4. En 844×390 mide 372 px × 47–59 px.
- **Se lee:** título en 11 px y subtítulo en 10 px, texto claro sobre fondo oscuro translúcido. Queda arriba a la derecha del visor, entre el botón de la secuencia y el borde; el equipo se ve por debajo en las 32 capturas.
- **Puntos de interés** (Key features prendido, 568×320; sinfín, portón y cinta recargadora): con la secuencia en marcha los puntos se esconden, así que la leyenda no tapa ninguno. Al terminar vuelven junto con la leyenda final; ver la nota 4 de la sección 4.
- Detalle menor (no es hallazgo): al terminar, con el recuadro angosto, el título puede dejar «m³» solo en el segundo renglón («Truck loaded · 22 / m³»).

Capturas: `capturas/r5/05-ficha-leyenda/_sheet-leyenda-568.jpg`, `_sheet-leyenda-844.jpg`.

### Regresión alrededor de los arreglos: CONFIRMADO

- **Colisiones:** 30 combinaciones al azar (semilla nueva; 7 modelos, 6 unidades traseras, 3 coberturas, con y sin extensiones, con y sin tractor), dos pasadas: **0 colisiones en las 30, las dos veces**. En 16 el configurador ajustó por sus reglas el cardán o la suspensión pedidos; las colisiones se leyeron sobre lo que quedó aplicado. Capturas de 5 de ellas: `capturas/r5/06-regresion/_sheet-regresion.jpg`; datos en `colisiones.json` y `colisiones-pasada2.json`.
- **Lona desde Inside** (clic real en Cameras → Inside): TZP-39 con lona sobre guías y TZP-22 con lona, plataforma y extensiones, en Field y en Studio (4 capturas): techo limpio, solo los arcos; sin cinchas ni piezas sueltas a la vista (`capturas/r5/06-regresion/inside-*.png`).
- Lo demás que rodea a los arreglos se cubrió en cada punto: las cuatro unidades sin cambio en los puntos de interés, cotas en reposo y sin camión, toma de llegada y cortes de la secuencia.

### Ayuda de gestos en celular apaisado (568×320 y 844×390): CONFIRMADO

- Carga limpia (sin la marca de «ayuda vista») con pantalla táctil, 2 cargas por tamaño más una en 390×844 de referencia; la posición se leyó al quedar lista la escena y se sacó una captura natural en ese momento.
- **568×320:** la ayuda «Drag to rotate · Scroll or pinch to zoom» queda arriba, entre el botón de la secuencia (x 10–54) y Compare (x 234–278): ocupa x 64–224, y 57–97, en dos renglones centrados. El equipo empieza más abajo (y ≈ 115 en la captura): no lo toca. 2 de 2.
- **844×390:** un solo renglón arriba, x 64–426, y 57–83, al lado de Compare (x 436–480); el equipo empieza en y ≈ 120: no lo toca. 2 de 2. En este tamaño el botón de la secuencia está en la barra de abajo, así que a la izquierda de la ayuda queda un hueco de 64 px; se ve prolijo igual.
- **Dura lo justo:** aparece al quedar lista la escena y se va sola 5,0–5,1 s después (5 de 5 cargas); no recibe toques (no estorba el arrastre).
- 390×844 (referencia): sigue al pie del visor, sobre la barra, en un renglón (x 62–328, y 255–289).
- Capturas: `capturas/r5/04-ayuda/_sheet-ayuda3-568.jpg`, `_sheet-ayuda3-844.jpg`, `_sheet-ayuda3-390.jpg` (`nat-*` = captura natural al quedar lista; `sost-*` = la misma pantalla con la ayuda sostenida por una regla de estilo de auditoría, solo para verla junto al equipo ya sin la pantalla de carga).

## 3. Hallazgos que quedan

### V-032 (resto) — con sinfín y Dimensions prendido, las líneas de cota se ven pintadas sobre el camión en las tomas de la secuencia — BAJA (criterio)

- **URL:** https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9e01e0f3b6 · **Pantalla:** 1440×900.
- **Pasos:** elegir un modelo (probado en TZP-22, TZP-35, TZP-39 y TZP-46) → paso de unidad trasera → Reloading auger → volver a la vista Overview → clic en Dimensions → clic en «See it in action» → mirar sin tocar la cámara entre los 5 y los 16 s.
- **Esperado:** con el camión en escena, ninguna línea de cota sobre el camión.
- **Obtenido:** las cotas están del costado opuesto al camión (bien, medido desde arriba), pero la cámara propia de la secuencia mira desde el costado del camión hasta la toma de llegada, y las líneas se dibujan por encima de todo. Resultado en pantalla:
  - etapa 1 (t = 5 y 9 s): la línea de ancho «W 2.70 m» termina sobre el techo de la cabina del camión y las dos líneas de largo cruzan la carga del remolque y el techo de la cabina del tractor;
  - etapa 2 (t = 13 s): la línea «W 2.70 m» y su etiqueta quedan sobre la caja del camión, encima del grano; las líneas de largo cruzan el interior del remolque.
- **Repetido:** 2 pasadas, 4 modelos (TZP-22, TZP-39 y TZP-46 en la primera; TZP-22, TZP-35 y TZP-39 en la segunda), 12 de 12 capturas de etapa 1 y 2.
- **No pasa:** en la toma de llegada (limpia), con cinta recargadora (las cotas de la cola quedan por delante del camión, no dentro), ni sin secuencia.
- **Por qué BAJA y de criterio:** hace falta tener Dimensions prendido y lanzar la secuencia; ninguna línea está dentro del camión y la decisión tomada ya admite etiquetas cerca del camión según el ángulo. Lo anoto porque acá el ángulo no lo elige el cliente: es la toma propia de la secuencia, y lo que se ve es una línea de ancho «midiendo» la caja del camión.
- **Capturas:** `capturas/r5/02-cotas/_sheet-cotas-rep2.jpg`, `39-auger__t13-toma.jpg`, `46-auger__t5-toma.jpg`, `22-auger__t13-toma.jpg`; comparación con la vista desde arriba: `39-auger__t13-arriba.jpg`.
- **Cómo repetir:** `node auditoria/visual/scripts/r5/r5-vis-04-ayuda-y-repeticion.mjs H`.

### V-033 (nuevo) — en 360×740 las dos fichas largas tapan los puntos de abajo — BAJA (criterio)

- **URL:** la misma · **Pantalla:** 360×740 táctil (no pasa en 390×844).
- **Pasos:** elegir modelo y unidad trasera → menú «…» del visor → Key features → tocar el punto del piso («Two-part moving floor») o el de la pared delantera («Sliding front wall»).
- **Esperado:** con la ficha abierta, los otros puntos siguen a la vista para poder pasar de uno a otro.
- **Obtenido:** esas dos fichas miden 117 px (las otras tres, 101 px) y su borde superior queda en y = 198. Los puntos de la lanza y del tren rodante están en y = 189–207:
  - con sinfín (TZP-22, TZP-46) y con cinta recargadora (TZP-27, TZP-39) el punto de la lanza queda tapado casi entero, y en TZP-22 y TZP-27 también el del tren rodante (el centro del punto queda 3 a 9 px por debajo del borde de la ficha);
  - con apilador (TZP-27), portón (TZP-22) y esparcidor (TZP-35) esos dos puntos quedan cortados en parte por el borde.
- **Repetido:** 14 de 14 (7 configuraciones × 2 fichas), más el caso de la primera pasada (TZP-27 con cargador).
- **Por qué BAJA:** la ficha se lee bien y al cerrarla (X, toque afuera) los puntos vuelven; la decisión tomada ya admite que la ficha tape parte del equipo en 320 px y en apaisado. En 360 px de ancho (un tamaño de celular muy común) no estaba decidido.
- **Capturas:** `capturas/r5/05-ficha-leyenda/_sheet-ficha-360b.jpg`, `ficha360b-22-auger__floor.jpg`, `ficha360b-27-reloader__front_wall.jpg`; con ficha corta, sin problema: `ficha-360-27-reloader__rear_unit.jpg`.
- **Cómo repetir:** `node auditoria/visual/scripts/r5/r5-vis-05-ficha-360.mjs`.

## 4. Notas (no son hallazgos)

- Con la cámara movida durante la secuencia (en esta prueba, llevada con el gancho de pruebas para mirar desde otros ángulos), al cortar (Stop o Escape) la cámara queda donde la dejó el usuario y las cotas vuelven a su lugar; la vuelta automática a la vista de partida ocurre cuando la cámara la venía llevando la secuencia (5 de 5 con cotas, 14 de 14 en el recorrido con sinfín).
- En el cruce final con sinfín el equipo queda en parte fuera de cuadro durante unas décimas de segundo (igual que en la ronda 4).
- En la leyenda de 568×320, al terminar, «m³» puede quedar solo en un segundo renglón del título.
- En 568×320 con Key features prendido, al terminar la secuencia el borde inferior de la leyenda final tapa la mitad del punto de la unidad trasera en 2 de las 3 unidades probadas (portón en TZP-35 y cinta recargadora en TZP-27; con sinfín en TZP-22 no). Una pasada. Se va al tocar «Play again», Escape o cualquier opción. Va en la línea de lo ya decidido para celular apaisado; lo dejo anotado por si se quiere mirar (`capturas/r5/05-ficha-leyenda/_sheet-leyenda-puntos-568.jpg`).

## 5. Límites de esta ronda

- Render por software: justo después de quedar lista la escena, con calidad alta, los primeros cuadros demoran varios segundos y una captura pedida en ese momento se resuelve cuando la ayuda de gestos ya se fue. Por eso las capturas naturales de la ayuda se hicieron con calidad baja (la posición se leyó también con calidad alta y coincide; la duración solo se pudo medir bien con calidad baja). No es un defecto de la app.
- La duración exacta de la ayuda y los tiempos del recorrido de cámara se leyeron del estado de la página; en un equipo real los cuadros son fluidos y no se midió la sensación de movimiento.
- No se probó en un celular físico: los tamaños 360×740, 390×844, 568×320 y 844×390 son emulados (táctil, densidad 2).
- No se abrió ni se envió el formulario de pedido.
- Errores de consola: 0 en los 9 lotes.

## 6. Cierre

| Punto | Estado |
|---|---|
| V-030 (resto): punto de la unidad trasera con apilador y cargador | CONFIRMADO |
| V-032: cotas con camión en escena | PARCIAL: ninguna línea dentro del camión, llegada limpia, cortes y reposo bien; queda el resto de vista con sinfín (BAJA, criterio) |
| N-1: recorrido de la cámara con sinfín (7 modelos, escritorio y 390×844) | CONFIRMADO |
| Escape con la secuencia terminada (cambio de esta versión) | CONFIRMADO (19 de 19) |
| Ayuda de gestos en 568×320 y 844×390 | CONFIRMADO |
| Ficha de un punto en 390×844 | CONFIRMADO |
| Ficha de un punto en 360×740 | PARCIAL: compacta y legible; las dos fichas largas tapan los puntos de abajo (V-033, BAJA, criterio) |
| Leyenda en 568×320 | CONFIRMADO (no desborda y se lee; una observación menor en la nota 4) |
| Colisiones en 30 combinaciones al azar (2 pasadas) | CONFIRMADO: 0 |
| Lona desde Inside | CONFIRMADO: limpia |

**2 pendientes, los dos BAJA y de criterio:**

1. V-032 (resto): con sinfín y Dimensions prendido, en las tomas de la secuencia las líneas de cota se ven pintadas sobre el camión y el interior del remolque, aunque están del otro lado.
2. V-033: en 360×740 las fichas del piso y de la pared delantera tapan los puntos de la lanza y del tren rodante mientras están abiertas.

Ningún bloqueante, ninguno ALTA ni MEDIA.

## 7. Guiones

| Guion | Qué hace |
|---|---|
| `r5-vis-01-puntos-cotas.mjs` | A: puntos de interés con apilador y cargador desde atrás y desde adelante, y controles. B: cotas con camión (3 pasadas por caso, cortes, reposo). |
| `r5-vis-02-camara.mjs` | Recorrido de la cámara con sinfín en 7 modelos (escritorio y 390×844), tiempo real y Escape al final. |
| `r5-vis-03-celular-regresion.mjs` | D: primera prueba de la ayuda. E: ficha en 360 y 390, leyenda en 568 y 844. F: 30 combinaciones y lona desde Inside. |
| `r5-vis-04-ayuda-y-repeticion.mjs` | G: posición de la ayuda al quedar lista. H: segunda pasada de cotas con sinfín vistas por la cámara de la secuencia. |
| `r5-vis-05-ficha-360.mjs` | Alcance de las fichas largas en 360×740 (7 configuraciones). |
| `r5-vis-06-ayuda-diag.mjs` | Serie de capturas para ver cuánto dura la ayuda. |
| `r5-vis-07-colisiones-rep.mjs` | Segunda pasada de las 30 combinaciones, con los ajustes que hizo el configurador. |
| `r5-vis-08-ayuda-captura.mjs` | Capturas naturales y sostenidas de la ayuda en apaisado. |
| `r5-vis-09-leyenda-puntos.mjs` | Leyenda y puntos de interés a la vez en 568×320. |
