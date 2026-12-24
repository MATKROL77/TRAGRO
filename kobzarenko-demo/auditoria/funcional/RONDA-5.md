# Auditoría funcional · Ronda 5 (cierre)

- URL auditada: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9e01e0f3b6`
- Fecha: 24-12-2026. Caja negra, clics y toques reales; `__kz` solo para preparar y leer.
- 1.941 verificaciones en 10 corridas. Sin envíos reales (todo interceptado).
- Resultado: 6 de 7 puntos confirmados, 1 parcial (P-040 en 360×740) y 2 hallazgos nuevos, los tres de severidad BAJA. **Quedan 3 pendientes** (lista al final).

## Estado de la lista

| Punto | Estado | Evidencia |
|---|---|---|
| F-301 · Leyenda en 568×320 | **CONFIRMADO** | Con portón, sinfín, cinta recargadora y esparcidor, en marcha y terminada (2 pasadas, 16 de 16): todo el contenido queda dentro del recuadro con 10 px de margen derecho; antes sobraban 8 px. El recuadro queda dentro del visor y no pisa el botón de la secuencia. En 320×568, 360×740 y 390×844 no cambió nada (recuadro en marcha `[108,67,310,139]`, `[108,67,350,139]` y el equivalente en 390; en la ronda 4 medía 1 px más de alto). `capturas/r5/f301-leyenda-568x320-tailgate-en-marcha.png` y las otras 31. |
| Escape con la secuencia terminada | **CONFIRMADO** | Portón, sinfín y esparcidor; escritorio 1440×900 (2 veces cada uno) y celular 390×844 con teclado (1 vez cada uno): el botón vuelve a «See it in action», la leyenda se va, lo descargado y el camión desaparecen y la cámara vuelve exactamente a la vista de partida con Overview marcada. Con una ficha de punto, el menú `···`, el menú Cameras o un diálogo abierto (Summary en escritorio, Privacy en celular), Escape cierra eso primero y la secuencia terminada sigue (24 de 24). «Play again» arranca desde el principio (6 de 6); Stop y Escape en marcha cortan y vuelven a la vista de partida (12 de 12). `capturas/r5/escape-reloading_auger-escritorio-terminada.png` y `...-tras-escape.png`. |
| Sinfín: sin cambio de costado al arrancar | **CONFIRMADO** | TZP-22 y TZP-46, escritorio y celular, 2 pasadas (8 de 8), con clic o toque real desde Overview: en los primeros 8 s la cámara no cambia de costado. Hay un solo cambio, entre los 17,0 y 17,3 s de 21,3 s, en la fase de llegada. Termina del costado opuesto, sin cámara marcada. `capturas/r5/sinfin-TZP-22-escritorio-primeros-segundos.png`, `sinfin-TZP-22-escritorio-llegada.png`. |
| P-040 · Ficha de un punto en celular | **PARCIAL** | Sin desplazamiento interno en ningún caso (200 de 200). En 390×844 la ficha no tapa ningún punto en los 7 modelos con portón. En 360×740 las fichas de «front wall» y «floor» siguen tapando parte de dos puntos. Ver P-040 abajo. |
| Ayuda de gestos en celular apaisado | **CONFIRMADO** | 568×320, 667×375 y 844×390, 2 pasadas por modo: no aparece durante la carga, aparece con la escena lista (0 a 0,4 s), arriba (y 57 a 83/97), sin pisar ningún botón y por encima del equipo. Se va sola a los 4,2–5,0 s o 0,2–0,4 s después del primer gesto. En 390×844 y 1366×800 sigue donde estaba en la ronda 4 (`[62,255,328,289]` y `[335,684,611,718]`). `capturas/r5/ayuda-568x320-solo-p1.png`, `ayuda-667x375-solo-p1.png`, `ayuda-844x390-solo-p1.png`. |
| Cotas con camión | **CONFIRMADO**, con dos hallazgos nuevos | Con sinfín y con cinta recargadora (TZP-39), prender Dimensions con el botón o con la tecla D durante la secuencia no la corta (8 de 8). En marcha y terminada las 6 cotas se ven dentro del visor, sin encimarse entre sí ni con la leyenda. Al cortar con Stop o con Escape las cotas vuelven junto al equipo, como en reposo. Ver F-401 y F-402. `capturas/r5/cotas-reloading_auger-en-marcha-p1.png`, `cotas-beet_reloader-terminada-p1.png`. |
| Precios y consola | **CONFIRMADO** | 50 combinaciones al azar (semilla 20261225) contra el oráculo: 922 verificaciones, 0 diferencias. Cero errores de consola y de página en todas las corridas. |

## Pendiente de la lista

### P-040 · En 360×740 dos fichas todavía tapan parte de dos puntos — BAJA
- URL: `?v=9e01e0f3b6&model=TZP-39` (pasa en los 7 modelos). Celular 360×740, vertical.
- Pasos: menú `···` → Key features; tocar el punto «floor» (o «front wall»).
- Esperado: la ficha no tapa ningún punto a la vista.
- Obtenido: la ficha de esos dos puntos mide 117 px de alto (las otras tres, 101) y tapa la parte de abajo de los puntos «drawbar» y «running gear». Con portón tapa 15–16 px del área táctil de 44 px de «drawbar» (3–4 px del círculo visible de 20 px) y 8–18 px de «running gear». Con cinta recargadora tapa 26 px de «drawbar» (14 de los 20 px del círculo) y 20 px de «running gear»; con pinza, 18 y 14 px. 2 de 2 en cada caso.
- Mejoró respecto de la ronda 4: la ficha medía 129 px. En 390×844 no pasa con portón ni con pinza; con cinta recargadora roza 8 px del área táctil de «drawbar» sin tocar el círculo.
- Capturas: `capturas/r5/p040-ficha-360x740-tailgate-floor.png`, `capturas/r5/p040-ficha-360x740-beet_reloader-floor.png`.

## Hallazgos nuevos

### F-401 · Al cortar la secuencia con Dimensions prendido durante ella, el encuadre queda sin lugar para las cotas — BAJA (visual)
- URL: `?v=9e01e0f3b6&model=TZP-39&rear_unit=beet_reloader` (igual con `reloading_auger`). Escritorio 1440×900.
- Pasos: con Dimensions apagado, clic en «See it in action»; a los 3 s, tecla D (o botón Dimensions); cortar con Escape o Stop.
- Esperado: el mismo encuadre que en reposo con Dimensions prendido, donde la cámara se aleja para que entren las cotas.
- Obtenido: la cámara vuelve a la vista de partida sin cotas, más cerrada. Las cotas de altura quedan contra el borde derecho del visor: «H 3.57 m» y «H 4.86 m (est.)» terminan a 3 px del borde y la línea de altura queda sobre el borde. Con sinfín pasa lo mismo con «H 5.08 m (est.)». Apagar y prender Dimensions lo acomoda. Si Dimensions estaba prendido antes de arrancar, al cortar queda bien. 6 de 6 cortando con Escape y 2 de 2 cortando con Stop (2 equipos).
- Capturas: `capturas/r5/cotas-encuadre-beet_reloader-durante-tras-cortar-p1.png` contra `capturas/r5/cotas-beet_reloader-reposo-p1.png`.

### F-402 · Con sinfín, la línea de ancho «W 2.70 m» se ve dibujada sobre la caja del camión — BAJA (criterio)
- URL: `?v=9e01e0f3b6&model=TZP-39&rear_unit=reloading_auger`. Escritorio 1440×900.
- Pasos: «See it in action»; prender Dimensions; mirar en la etapa 2 (cámara de la secuencia, del lado del camión). También con la secuencia terminada eligiendo la cámara Top.
- Esperado, según la decisión tomada: una etiqueta puede verse cerca del camión, pero la línea no queda dentro de él.
- Obtenido: la línea de ancho y su etiqueta se ven encima de la caja cargada del camión. Las demás cotas sí quedan del costado opuesto. Desde la toma de llegada no pasa. Por las capturas no pude establecer si la línea está dentro del camión o detrás de él y se dibuja por encima; lo dejo para que lo decidan. 2 de 2 en la etapa 2 y 2 de 2 desde Top.
- Capturas: `capturas/r5/cotas-reloading_auger-en-marcha-p1.png`, `capturas/r5/cotas-planta-reloading_auger-terminada-top-p1.png`.

## Observaciones (no son hallazgos)

- En 568×320 la leyenda ahora ocupa hasta 109 px de alto de un visor de 273 px (portón, etapa 1), porque el título, las cifras y el subtítulo se parten en varios renglones.
- En 844×390 el botón de la secuencia está en la barra de abajo. La ayuda de gestos igual empieza a 64 px del borde izquierdo y llega hasta Compare, así que queda corrida a la derecha.
- Con cinta recargadora las cotas de la cola quedan junto al remolque, delante del camión, como describe el brief.

## Corridas y falsas alarmas

| Corrida | Verificaciones | Fallas | Qué son las fallas |
|---|---|---|---|
| `r5-10-cierre` leyenda | 164 | 0 | |
| `r5-10-cierre` escape | 75 | 9 | Falsa alarma mía: comparé la escena con una lectura tomada antes de prender los puntos de interés. |
| `r5-10-cierre` sinfin | 40 | 0 | |
| `r5-10-cierre` p040 | 256 | 28 | Reales: P-040. |
| `r5-13-p040-modelos` | 280 | 32 | Reales: P-040 en los 7 modelos. |
| `r5-10-cierre` ayuda | 136 | 16 | Falsas alarmas mías: 12 por usar como «equipo» el recuadro de encuadre, que es más grande que el equipo (miré las 3 capturas); 4 porque en 844×390 el botón de la secuencia está en la barra de abajo. |
| `r5-10-cierre` cotas | 24 | 4 | Reales: F-401. |
| `r5-11-cotas-encuadre` | 20 | 4 | Reales: F-401. |
| `r5-12-cotas-planta` | 24 | 4 | Falsa alarma mía: el gancho de lectura no trae posiciones de las cotas; sirvieron las capturas. |
| `r5-100-aleatorio` (50 combinaciones) | 922 | 0 | |

Notas de método:
- Todas las secuencias corrieron enteras. Probé adelantar con `__kz.action.seek` y deja el reloj detenido, así que no lo usé.
- Entre las 08:00:52 y las 08:02:40 tuve dos navegadores míos abiertos a la vez por un encadenado mal armado; corté el duplicado y repetí esa corrida sola. No toqué procesos de la otra auditora y no quedó ningún navegador mío abierto.
- Escape con la secuencia terminada en celular se probó una vez por equipo (3 equipos), no dos.

## Cierre

**Quedan 3 pendientes, los tres de severidad BAJA:**
1. P-040: en 360×740 las fichas de «front wall» y «floor» tapan parte de los puntos «drawbar» y «running gear».
2. F-401: al cortar la secuencia con Dimensions prendido durante ella, el encuadre deja dos cotas de altura contra el borde del visor.
3. F-402: con sinfín, la línea «W 2.70 m» se ve sobre la caja del camión (a decidir si entra en la decisión ya tomada).

Carpeta: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/` — guiones en `scripts/r5-*.mjs`, resultados en `resultados-r5/`, 123 capturas en `capturas/r5/`.
