# Auditoría funcional · Ronda 6 (cierre final)

- URL auditada: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a581957561`
- Fecha: 24-12-2026. Caja negra, clics y toques reales; `__kz` solo para preparar y leer.
- 1.016 verificaciones en 5 corridas. Sin envíos reales. Cero errores de consola y de página.
- Resultado: F-401, F-402 y lo de alrededor confirmados; P-040 parcial; un hallazgo nuevo. **Quedan 2 pendientes, los dos de severidad BAJA** (lista al final).

## Estado de la lista

| Punto | Estado | Evidencia |
|---|---|---|
| P-040 · Ficha de un punto en celular | **PARCIAL** | 360×740 y 390×844, 10 configuraciones (7 modelos con portón; TZP-39 con cinta recargadora, sinfín y apilador), 5 fichas, 2 pasadas. Ninguna ficha tapa el círculo de un punto y ninguna tiene desplazamiento interno (200 de 200). Las fichas de «front wall» y «floor» ahora miden 101 px, igual que las demás. En 390×844 tampoco tapan el área táctil (separación de 5 a 18 px). En 360×740 sí, en 4 de las 10 configuraciones. Ver P-040 abajo. |
| F-401 · Encuadre al cortar con Dimensions cambiado durante la secuencia | **CONFIRMADO** | TZP-39 con cinta recargadora y con sinfín, 1440×900, 2 pasadas, cortando con Escape y con Stop (72 de 72). Prendido con D a los 3 s: la vista vuelve con el mismo encuadre que en reposo con Dimensions prendido (diferencia 0) y las 6 cotas en su lugar, a 44 px del borde con cinta y 54 px con sinfín. Caso inverso (prendido antes, apagado durante): vuelve con el encuadre sin cotas (diferencia 0). Sin tocar Dimensions, apagado o prendido: devuelve exactamente la vista de partida (diferencia 0). `capturas/r6/f401-beet_reloader-prendido-durante-Escape-p1.png` contra `f401-beet_reloader-reposo-con-cotas-p1.png`. |
| F-402 · Cotas con el camión del sinfín | **CONFIRMADO** | Etapa 2 desde la cámara de la secuencia: ninguna etiqueta (6 de 6 lecturas) y ninguna línea en las 3 capturas revisadas. Top con la secuencia terminada: ninguna etiqueta (6 de 6) ni línea en las 2 capturas revisadas. Toma de llegada: las 6 cotas a la vista del costado libre, dentro del visor, sin encimarse (6 de 6); las etiquetas aparecen recién cuando la cámara ya cruzó al costado libre. Al cortar con Escape vuelven las 6 y se ven en Overview, Top, Rear y Side. El botón Dimensions y la tecla D no cortan la secuencia (3 de 3 corridas con cada uno) y el botón queda marcado. `capturas/r6/f402-etapa2-p1.png`, `f402-llegada-p1.png`, `f402-top-terminada-con-p1.png`, `f402-tras-cortar-p1.png`. |
| Alrededor de los arreglos | **CONFIRMADO** | Sinfín en TZP-39, sin cotas y con cotas: «Play again» arranca desde el principio del costado de partida; Escape en marcha y Escape con la secuencia terminada devuelven exactamente la vista de partida, con las cotas en su lugar si estaban prendidas. Cambio de modelo con un clic real durante la secuencia, con Dimensions prendido antes o durante (sinfín a TZP-46, cinta recargadora a TZP-27): corta con «Sequence stopped.», cambia el modelo y queda con el encuadre y las cotas de reposo del modelo nuevo (diferencia 0, margen 49–51 px). 26 de 26. `capturas/r6/alrededor-cambio-reloading_auger-durante.png`. |

## Pendientes

### P-040 · En 360×740 la ficha todavía tapa unos píxeles del área táctil de dos puntos — BAJA
- URL: `?v=a581957561&model=TZP-39&rear_unit=beet_reloader` (también con `reloading_auger`). Celular 360×740, vertical.
- Pasos: menú `···` → Key features; tocar cualquiera de los 5 puntos.
- Esperado: la ficha no tapa el círculo ni el área táctil de ningún punto a la vista.
- Obtenido: el círculo queda entero en todos los casos; con cinta recargadora y con sinfín el borde de la ficha queda justo contra el círculo de «drawbar». Del área táctil de 44 px la ficha tapa:
  - TZP-39 con cinta recargadora: 10 px de «drawbar» y 4 px de «running gear».
  - TZP-39 con sinfín: 10 px de «drawbar» y 5 px de «running gear».
  - TZP-39 con apilador: 2 px de «drawbar».
  - TZP-22 con portón: 2 px de «running gear» (4 de las 5 fichas).
  - Los otros 6 modelos con portón: nada (separación de 0 a 1 px).
- Mismo resultado en las 2 pasadas. En la ronda 5 tapaba hasta 26 px y parte del círculo.
- Capturas: `capturas/r6/p040-360x740-TZP-39-beet_reloader-floor.png`, `capturas/r6/p040-360x740-TZP-22-tailgate-floor.png`.

### F-501 (nuevo) · En la toma de llegada del sinfín, si Dimensions se prendió durante la secuencia, una cota queda pegada al borde — BAJA (visual)
- URL: `?v=a581957561&model=TZP-39&rear_unit=reloading_auger`. Escritorio 1440×900.
- Pasos: con Dimensions apagado, «See it in action»; a los 3 s tecla D (o botón Dimensions); esperar la toma de llegada.
- Esperado: el encuadre que usa la toma de llegada cuando Dimensions ya estaba prendido antes de arrancar, donde la cota más cercana al borde queda a 38 px.
- Obtenido: la toma de llegada usa el encuadre sin cotas y «H 5.08 m (est.)» queda a 3 px del borde izquierdo del visor. Se lee entera y la línea se ve completa. 5 de 5 (2 con botón, 3 con tecla). Es el mismo caso que F-401, pero dentro de la secuencia en vez de al cortar.
- Capturas: `capturas/r6/f402b-llegada-tecla-p1.png` contra `capturas/r6/f402-llegada-p1.png`.

## Observación (no es hallazgo)

- Si con la secuencia terminada se elige una cámara (probé Top) y después se corta con Escape, la cámara queda en la elegida y no vuelve a Overview. Las cotas vuelven igual.

## Corridas y falsas alarmas

| Corrida | Verificaciones | Fallas | Qué son las fallas |
|---|---|---|---|
| `r6-10-final` f401 | 72 | 0 | |
| `r6-10-final` f402 | 30 | 2 | Falsas alarmas mías: las lecturas después de prender y apagar cayeron fuera de la etapa 2. |
| `r6-11-f402-etapa2` | 44 | 8 | 4 reales (F-501). 4 falsas alarmas mías: cada clic en el botón tarda unos 4,5 s de secuencia en este contenedor y la tercera lectura cayó en la llegada; la secuencia seguía en marcha. Con la tecla D las tres lecturas cayeron en la etapa 2. |
| `r6-10-final` alrededor | 26 | 0 | |
| `r6-10-final` p040 | 844 | 38 | Reales: P-040. |

## Cierre

**Quedan 2 pendientes, los dos de severidad BAJA:**
1. P-040: en 360×740 la ficha tapa de 2 a 10 px del área táctil de «drawbar» y «running gear» en 4 de 10 configuraciones; el círculo ya no se tapa.
2. F-501: en la toma de llegada del sinfín, con Dimensions prendido durante la secuencia, «H 5.08 m (est.)» queda a 3 px del borde.

Carpeta: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/` — guiones `scripts/r6-10-final.mjs` y `scripts/r6-11-f402-etapa2.mjs`, resultados en `resultados-r6/`, 72 capturas en `capturas/r6/`.
