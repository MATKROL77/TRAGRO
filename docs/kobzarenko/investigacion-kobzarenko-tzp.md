# Kobzarenko ATLANT TZP: investigación para el configurador 3D

Fecha: 22/12/2026. Fase 1 del manual (`docs/fabrica/MANUAL.md`): investigación, archivo de datos y supuestos. La investigación empezó por el TZP-39 y se amplió a toda la familia TZP por pedido del usuario (sección 0). El código de la demo está en `kobzarenko-demo/`.

- Datos (fuente única de verdad): `docs/kobzarenko/kobzarenko-tzp-config.json`
- Supuestos, precios y preguntas para el cliente: `docs/kobzarenko/SUPUESTOS.md`

## 0. Ampliación a la familia TZP

El usuario pidió hacer todos los TZP y dejar los demás productos de Kobzarenko para más adelante. Fichas leídas completas, todas en `https://kobzarenko.com/catalog/universal-sliding-semi-trailers-atlant/`:

| Modelo | Ficha | Ejes | Peso total / tara / carga (kg) | Volumen sin / con suplementos (m³) | Largo × alto (mm) | Caja (mm) | Tractor (hp) |
|---|---|---|---|---|---|---|---|
| TZP-22 | `tzp-22/` | 2 | 27.000 / 6.000 / 16.500 (no cierran) | 22 / 26 | 7.626 × 3.490 | 5.650 | 150–200 |
| TZP-27 | `tzp-27-tzp-27-3/` | 2 | 27.000 / 8.200 / 18.800 | 30 / 36 | 9.100 × 3.490 | 7.100 | 220–250 |
| TZP-27-3 | `tzp-27-tzp-27-3/` | 3 | 39.000 / 9.500 / 29.500 | 30 / 36 | 9.100 × 3.570 | 7.100 | 220–250 |
| TZP-35 | `tzp-35-tzp-35-3/` | 2 | 27.000 / 8.600 / 18.400 | 35 / 41 | 10.080 × 3.570 | 8.100 | 220–250 |
| TZP-35-3 | `tzp-35-tzp-35-3/` | 3 | 39.000 / 9.800 / 29.200 | 35 / 41 | 10.080 × 3.570 | 8.100 | 220–250 |
| TZP-39 | `tzp-39/` | 3 | 39.830 / 9.830 / 30.000 | 40 / 47 | 11.600 × 3.570 | 9.600 | 250–300 |
| TZP-46 | `tzp-46/` | 4 | 49.000 / 12.000 / 37.000 | 46 / 55 | 12.865 × 3.570 | 10.800 | 300–350 |

Ancho total 2.695 mm y caja de 2.300 × 1.950 mm en todos. Lo que cambia de un modelo a otro (equipos traseros, neumáticos, suspensión, eje direccional) y lo que no está publicado quedó en `SUPUESTOS.md`, sección 2, puntos 13 a 17. Los precios por modelo, en la sección 1.2.

El resto de este documento es la investigación original del TZP-39, que sigue valiendo para toda la familia (funcionamiento, equipos traseros, marca).

## 1. Pedido

- Cliente: Zavod Kobzarenka (Kobzarenko Plant LLC), Ucrania. Web: kobzarenko.com.ua (ucraniano), kobzarenko.com (inglés), kobzarenko.de, kobzarenko.hu.
- Producto: semirremolques de tractor ATLANT TZP (siete modelos; el pedido original era el TZP-39).
- Piel: marca y colores de Kobzarenko. Idioma: inglés. Moneda: EUR.
- Precios: orientativos, rotulados así en la demo.
- Datos: solo lo publicado en su web. Lo demás, a `SUPUESTOS.md`.

## 2. Fuentes

| Id | Qué | URL | Estado |
|---|---|---|---|
| KZ-EN-TZP39 | Ficha del TZP-39 en inglés | https://kobzarenko.com/catalog/universal-sliding-semi-trailers-atlant/tzp-39/ | Leída completa |
| KZ-UA-TZP39 | Ficha en ucraniano (original) | https://kobzarenko.com.ua/catalog/universalni-zsuvni-napivprychepy-atlant/tzp-39/ | Leída completa; coincide con la inglesa |
| KZ-EN-AUGER | Sinfín de trasvase | https://kobzarenko.com/catalog/universal-sliding-semi-trailers-atlant/the-reloading-auger/ | Leída |
| KZ-EN-SPREADER | Esparcidor de estiércol | https://kobzarenko.com/catalog/universal-sliding-semi-trailers-atlant/fertilizer-spreader/ | Leída |
| KZ-EN-BEET | Cintas para remolacha | https://kobzarenko.com/catalog/universal-sliding-semi-trailers-atlant/beetroot-reloader/ | Leída |
| KZ-EN-FAMILY | Familia Atlant | https://kobzarenko.com/catalog/universal-sliding-semi-trailers-atlant/ | Leída (lista de modelos) |
| KZ-PHOTOS | 25 fotos de la ficha | https://kobzarenko.com/wp-content/uploads/2025/10/tzp-39.jpg y tzp-39-1.jpg a tzp-39-24.jpg | Miradas. No se guardan en el repo (copyright) |
| KZ-VIDEO | Video de la ficha | https://www.youtube.com/watch?v=Vb4wkgkQa-E | No visto (sin acceso a video) |
| KZ-CSS / KZ-LOGO | Estilos y logo | https://kobzarenko.com/wp-content/themes/main/css/main.css · https://kobzarenko.com/wp-content/uploads/2025/11/logo_en.svg | Leídos |

No encontré catálogo en PDF: la página "Catalogs" del sitio en inglés responde 404.

## 3. Qué es el TZP-39

Semirremolque de tractor de tres ejes (tridem) con descarga horizontal por pared corrediza. No vuelca: el piso tiene dos partes. Primero un cilindro corre hacia atrás la parte delantera del piso junto con la pared frontal y empuja la mitad trasera de la carga; después un tercer cilindro lleva la pared hasta el final por sus guías y saca el resto. El portón trasero abre hacia arriba con cilindros hidráulicos.

Lo que lo distingue ("5 trailers in one"): el portón trasero se cambia por un equipo y el mismo remolque hace cinco trabajos.

| Equipo trasero | Trabajo | Datos publicados |
|---|---|---|
| Portón común | Transporte | Apertura hidráulica, compuerta corrediza |
| Sinfín de trasvase | Tolva de trasvase de granos | Ø 500 mm (520 en su propia ficha), 4,5 m, 6 t/min, toma de fuerza 540 rpm, regulador de carga por torsión, compuerta hidráulica |
| Esparcidor de estiércol | Abono orgánico | Ancho de trabajo hasta 18 m (hasta 24 m con cachaza y gallinaza, con lateral rebatible hidráulico), toma de fuerza 540 rpm; variante con discos Grazioli |
| Cinta recta | Armar pilas de remolacha | Hasta 3,0 m, cinta ROPA de 900 mm, motor hidráulico Danfoss OMT-400 |
| Cinta curva | Cargar remolacha a camiones | Hasta 4,5 m, nariz de 1,5 m, cinta ROPA de 900 mm |

Ventajas que publica: estable al descargar en pendientes y en silos bunker; descarga bajo techos de 4,4 m; compacta forraje y carga 30–50 % más; descarga en capa pareja; neumáticos de baja presión.

## 4. Datos técnicos publicados (configuración base)

| Dato | Valor |
|---|---|
| Peso total técnicamente admisible | 39.830 kg |
| Peso propio | 9.830 kg |
| Carga útil | 30.000 kg |
| Peso total / carga útil de homologación | 27.000 (28.000) kg / 17.170 (18.170) kg |
| Volumen | 40 m³; 47 m³ con suplementos |
| Largo × ancho × alto totales | 11.600 × 2.695 × 3.570 mm |
| Caja (largo × ancho × alto) | 9.600 × 2.300 × 1.950 mm |
| Chapa | piso 5 mm, laterales 3 mm, pared corrediza 5 mm, portón 4 mm |
| Ejes | 3 en tridem, ADR 130 × 2150 tubular, separación 1.525 mm, todos con freno, 1.º y 3.º direccionales |
| Suspensión | Elásticos con tensores (ADR, Italia) |
| Neumáticos | 560/60 R22.5 (6.300 kg a 40 km/h), ET-0 |
| Frenos | Neumáticos de 2 circuitos WABCO con regulación automática |
| Enganche | Ojal Ø 40 mm (Scharmüller, Austria), lanza hidráulica, apoyo mecánico |
| Hidráulica | 41 l de aceite, 180 (210) bar |
| Tractor | 250–300 CV |
| Eléctrica | 12 V |
| Pintura | Caja RAL 6003; portón y chasis RAL 7016 |
| De serie | Compuerta corrediza, escalera, guardabarros delanteros y traseros, caja de herramientas |

Nota de la ficha: los datos son sin equipamiento adicional, con tolerancia de ±2 %.

## 5. Opciones publicadas

- Lona ("awning system"): con guías o con plataforma de inspección.
- Suplementos ("patches") de 380 mm.
- Esparcidor de estiércol; esparcidor con discos Grazioli; "nozzle for a replaceable rear board" (sin explicación).
- Sinfín de trasvase, Ø 500 mm y 4,5 m.
- Cargador de remolacha a camiones (con motor hidráulico).
- Juego de cardanes ("shaft set").
- Neumáticos 650/50 R22.5 (6,6 t a 40 km/h) y 650/55 R26.5 (7,5 t a 40 km/h).
- Suspensión hidráulica.
- Eje direccional ("steering axle").

La tabla técnica nombra además 850/40 R26.5 como medida de rueda, sin entrada en las opciones.

## 6. Familia Atlant (contexto; la demo es solo del TZP-39)

TZP-22, TZP-27 / TZP-27-3, TZP-35 / TZP-35-3, TZP-39, TZP-46 y AZP-46 ("automobile sliding semitrailer", 60 m³). Las fichas están en la misma sección de la web. Si el usuario pide la familia completa, hay que leerlas y sumarlas al archivo de datos.

## 7. Qué se ve en las fotos (referencia para el 3D)

- Caja verde oliva con parantes verticales cada ≈ 0,6 m y vigas superior e inferior; interior liso.
- Chasis, lanza, portón trasero y plataforma frontal en gris antracita.
- Portón trasero con forma de capota, articulado arriba, que se levanta con dos cilindros laterales; visor en la parte baja; logo amarillo y gris en el centro.
- Frente: plataforma con visera de malla rebatible, escalera, mangueras hidráulicas y de aire, cilindro grande de la pared corrediza a la vista.
- Tren rodante: tres ejes ADR Teknoax con elásticos, llantas plateadas, neumáticos anchos (en la unidad fotografiada, BKT Ridemax 650/50 R22.5), guardabarros cortos adelante y atrás del tridem.
- Atrás: paragolpes bajo rebatible, luces, triángulo y placas reflectivas rojas y blancas.
- Marca: logo (espiga y engranaje) y "КОБЗАРЕНКО" en blanco sobre los laterales; calcomanía "Зроблено в Україні".
- Tractor de las fotos: rojo, de alta potencia. En la demo va uno genérico sin marca.

Casi no hay fotos del sinfín, el esparcidor y las cintas montados en el TZP-39: esos equipos se dibujan con el texto publicado y quedan como supuesto visual.

## 8. Marca

- Logo: SVG oficial (`logo_en.svg`), gris casi negro #22201e y amarillo #fbbc1c.
- Colores del sitio: tinta #262626, amarillo #f2b800, verdes oliva #3e4430 / #637251 / #355e2c, verde claro #d9e4ce, gris #f2f2f2, blanco.
- Tipografías del sitio: Montserrat (libre, OFL) para texto y Otoiwo Grotesk Wide (comercial) para títulos. La demo usa Montserrat.
- El uso del logo necesita autorización de Kobzarenko.

## 9. Precios

Kobzarenko no publica precios. Base orientativa: **EUR 55.500 sin IVA**, mediana de cuatro precios públicos de unidades nuevas. Solo el esparcidor tiene un precio público (EUR 14.000, foro de 2017); las demás opciones son estimaciones nuestras. Detalle, fuentes y qué páginas se pudieron abrir: `SUPUESTOS.md`, sección 1.

## 10. Propuesta de configurador

Un solo modelo, 4 pasos:

1. **Rear unit**: portón común, sinfín, esparcidor, esparcidor con discos, cinta recta, cargador de remolacha. La cámara va atrás. Es el paso estrella.
2. **Body**: suplementos de 380 mm (40 → 47 m³) y lona.
3. **Running gear**: neumáticos, suspensión, eje direccional.
4. **Finish**: juego de cardanes, resumen y pedido.

"See it in action": la descarga en dos etapas de la pared corrediza, con el portón abierto. Con sinfín, esparcidor o cinta, la descarga pasa por el equipo.

Datos clave de la tarjeta de precio: carga útil (30.000 kg), volumen (40 o 47 m³) y potencia de tractor (250–300 CV).

Escena de sitio: campo de cosecha o playa de un establecimiento, con un tractor genérico enganchado. Escena de estudio neutra.

## 11. Pendiente de decisión del usuario

1. Solo TZP-39 o toda la familia Atlant.
2. Palabra del botón principal ("Order") y línea bajo el precio ("Indicative price, excl. VAT").
3. Publicar un link de avance por fase o recién al final de la auditoría.
