# Paridad Kobzarenko ↔ Piersanti — Ronda 4 (confirmación)

- Versión auditada: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a9d46d984e` (abreviada `U`).
- Método: caja negra, clics y toques reales, `__kz` solo para preparar estado y leer. Render por software. Sin envíos del pedido (ninguna petición que no sea GET salió del navegador). Piersanti no se tocó en esta ronda: la comparación usa la captura de solo lectura de la ronda 3.
- Consola: 0 errores en todas las corridas.

## 1. Veredicto

**«A la altura, con salvedades menores»:** (a) en 360×740 la ficha más larga («Two-part moving floor») todavía tapa la mitad inferior del equipo y su propio punto; (b) con sinfín, el encuadre desde el costado opuesto al camión dura solo el primer instante y la toma de llegada estable sigue siendo del lado del camión. Las dos son BAJA y ninguna cambia la comparación con Piersanti.

## 2. Estado de la lista

| Punto | Estado | Evidencia |
|---|---|---|
| P-033 Leyenda con cifras en celular | **CONFIRMADO** | 390×844 y 360×740: la leyenda trae la segunda línea en las cinco unidades probadas (textos abajo). Sin desborde horizontal. `capturas/r4-kz-m-16-porton-a.jpg`, `r4-kz-m-16-auger-a.jpg`, `r4-kz-m-16-rolls-a.jpg`, `r4-kz-m-16-discs-a.jpg`, `r4-kz-s-16b-beet.jpg` |
| P-040 Ficha al pie del visor, 390×844 | **CONFIRMADO** | Las 5 fichas quedan pegadas al pie del visor y no pisan la caja del equipo (0 % en las 5). Con la más larga se pierden las ruedas y dos puntos vecinos. `capturas/r4-lado-ficha-celular-kz-pier.jpg` |
| P-040 Ficha al pie del visor, 360×740 | **PARCIAL** | 3 de 5 fichas dejan el equipo y los 5 puntos a la vista. «Sliding front wall» tapa dos puntos vecinos. «Two-part moving floor» tapa el 11 % inferior de la caja del equipo, su propio punto y otros dos. `capturas/r4-kz-s-15c-hotspot-floor.jpg` |
| P-041 Los 5 puntos en la vista inicial | **CONFIRMADO** | 1440×900, 1280×800 y 390×844 (y 360×740): 5 puntos con opacidad 1, todos reciben el clic. `capturas/r4-lado-puntos-1440-1280-390.jpg` |
| Toma de llegada con sinfín | **PARCIAL** | Ver N-1. El encuadre «remolque adelante, camión detrás» aparece solo en el primer instante; la toma estable de la llegada es alta y del lado del camión. Al cortar, la cámara vuelve a la vista de partida: confirmado. |
| Cámara Inside con lona | **CONFIRMADO** | Techo de lona parejo con sus arcos, sin manchas, en Low y High, con las dos lonas. `capturas/r4-lado-inside-lona-low-high.jpg` |

### Mediciones

**P-033** (texto de `#action-hud`, visor de 390 px y de 360 px de ancho):

| Unidad | Segunda línea |
|---|---|
| Portón | Hydraulically opened tailgate · Horizontal unloading in two stages |
| Sinfín | Ø 500 mm auger · 4.5 m unloading height · 6 t/min |
| Rodillos | Spreading width up to 18 m · Tractor PTO 540 rpm |
| Discos | Grazioli spreading discs · Driven by the tractor PTO (sin ancho, según lo decidido) |
| Cargador de remolacha | Conveyor with a 1.5 m nose · Loads trucks up to 4.5 m high · Hydraulic drive |

La leyenda ocupa `[108,67]–[380,140]` en 390×844 (3 o 4 renglones). Corridas: 390×844 con cuatro unidades y otra con sinfín; 360×740 con cuatro unidades.

**P-040** (rectángulo de `#hotspot-card`, visor y caja del equipo según `__kz.frame().subject`):

| Viewport | Visor (y) | Equipo (y) | Ficha corta (y) | Ficha más larga (y) |
|---|---|---|---|---|
| 390×844 | 57–361 | 87–203 | 238–353 | 206–353 |
| 360×740 | 57–323 | 72–180 | 201–315 | 168–315 |

- En la ronda 3 la ficha estaba en y 65–280 y tapaba los 5 puntos; ahora empieza debajo del equipo en 9 de las 10 combinaciones.
- La ficha tapa la barra del visor mientras está abierta (decidido). Cierra con su botón y con Escape, y el foco vuelve al punto.
- Comparación con Piersanti (390×844): su ficha también va abajo, deja la barra libre y tapa la parte baja de la cosechadora. Con las fichas cortas KZ deja más equipo a la vista que Piersanti; con la larga, menos.
- Corridas: 2 en 390×844 (3 y 5 fichas) y 2 en 360×740 (1 y 5 fichas).

**P-041**: posición de los 5 puntos en la vista inicial, todos con opacidad 1 y encima de cualquier otro elemento.

| Viewport | front_wall | floor | rear_unit | drawbar | running_gear |
|---|---|---|---|---|---|
| 1440×900 | 512,405 | 670,512 | 927,408 | 454,561 | 808,545 |
| 1280×800 | 426,377 | 559,467 | 778,378 | 377,508 | 677,494 |
| 390×844 | 184,130 | 244,171 | 341,132 | 161,190 | 296,184 |

Corridas: 2 en cada tamaño de escritorio, 3 en 390×844. La ficha del punto trasero se abre desde la vista inicial (`capturas/r4-kz-d-15-hotspot-rear_unit.jpg`).

**Inside con lona**: paso 3, clic real en «Awning system with guides» (€58.700) y en «Awning system with observation deck» (€59.600), cámara Inside con la tecla 7. Capturas `r4-kz-d-13g-inside-lona-guides.jpg`, `r4-kz-d-13g-inside-lona-platform.jpg`, `r4-kz-d-13g-inside-lona-high.jpg`. En High aparecen unos parches claros en el piso junto al portón (`capturas/r4-kz-recorte-inside-lona-high-piso.jpg`); se leen como sol que entra por la rejilla del portón, no como manchas del techo.

## 3. Hallazgo nuevo

### N-1 · BAJA · Con sinfín, el encuadre desde el costado opuesto dura un instante y la cámara cruza por encima de la carga

- Pasos: `U` → elegir «Reloading auger» → «See it in action».
- URL: `U&rear_unit=reloading_auger&shaft_set=1`. Viewports: 1440×900 y 390×844.
- Esperado (según lo decidido): la llegada del camión se ve desde el costado opuesto al camión, con el remolque adelante.
- Obtenido: en t = 0 la cámara está del lado opuesto (z = +21,1 a 6,3 m de altura; remolque adelante, camión detrás). En menos de 1 s cruza por encima de la carga hasta una toma alta del lado del camión (z = −33, a 29 m de altura) y se queda ahí de t ≈ 1,0 a 2,4 s, que es casi toda la llegada. En esa toma el camión queda más cerca de la cámara que el remolque. El remolque igual se ve entero.
- Con portón y con cargador de remolacha la cámara no cambia de lado al arrancar (z siempre negativa), así que el cruce es propio del sinfín.
- Reproducido: 4 corridas con reproducción natural (2 en 1440×900, 2 en 390×844), mismo recorrido en todas.
- Límite de la medición: el render por software no alcanza a capturar el primer segundo en reproducción natural. Las posiciones de cámara salen del registro cuadro a cuadro; las tres imágenes del primer medio segundo se tomaron posicionando la línea de tiempo.
- Capturas: `capturas/r4-kz-d-16f-auger-seek-0_02.jpg` (t = 0,02, costado opuesto), `r4-kz-d-16f-auger-seek-0_3.jpg` y `r4-kz-d-16f-auger-seek-0_5.jpg` (cruce por arriba), `r4-kz-d-16d-auger-llegada-1.jpg` (toma estable, reproducción natural), `r4-lado-auger-llegada-y-etapa1.jpg`.

Lo que sí quedó confirmado del sinfín: al cortar con Escape o con Stop la cámara vuelve exactamente a la vista de partida, desde Overview (escritorio y celular) y desde Side (solo probado en escritorio): misma posición antes y después, 2 corridas en cada tamaño de escritorio y 2 en 390×844. `__kz.collisions()` vacío. La toma final («Truck loaded») sí es del costado opuesto, con el remolque adelante (`capturas/r4-kz-d-16-auger-fin.jpg`).

## 4. Alrededor de los arreglos

Sin roturas en lo que toca cada arreglo:

- Fichas: abren las 5 en escritorio y celular, cierran con botón y Escape, la tecla H apaga los puntos, el punto activo se marca en verde.
- Menú de cámaras en 360×740: 7 cámaras en 3 columnas, sin recorte (`capturas/r4-kz-s-15b-cam-menu.jpg`).
- Leyenda en escritorio: sigue con sus dos líneas y los cuatro segmentos de avance.
- Sin desborde horizontal en 390 y 360 con ficha abierta ni con la secuencia en marcha.
- Totales sin cambios: sinfín €66.200, rodillos €70.700, discos €74.200, cargador de remolacha €76.500.

## 5. Cierre

**2 pendientes, ambos BAJA:**

1. P-040 en 360×740: la ficha «Two-part moving floor» tapa la mitad inferior del equipo y su propio punto.
2. N-1: con sinfín, la toma de llegada estable sigue siendo del lado del camión y el arranque cruza la cámara por encima de la carga.

## 6. Guiones

En `scripts/`: `r4-lib.mjs`, `r4-run.mjs`, `r4-arrival.mjs`, `r4-arrival-pose.mjs`, `r4-arrival2.mjs`, y las listas de acciones `r4-kz-desk.json`, `r4-kz-desk2.json`, `r4-kz-auger.json`, `r4-kz-auger2.json`, `r4-kz-auger3.json`, `r4-kz-mob.json`, `r4-kz-mob2.json`, `r4-kz-mob3.json`.
