# Supuestos y preguntas para Kobzarenko (demo ATLANT TZP-39)

Todo lo que no está publicado en la web oficial de Kobzarenko está en esta lista. Cada punto se cambia en minutos en `docs/kobzarenko/kobzarenko-tzp39-config.json`. Fecha de la investigación: 22/12/2026.

## 1. Precios (todos orientativos)

Kobzarenko no publica precios: la ficha solo tiene el botón "Get price". La demo muestra siempre **"Indicative price, excl. VAT"** junto al total.

### 1.1 Precio base: EUR 55.500 sin IVA

Es la mediana de cuatro precios públicos de unidades nuevas en configuración base, pasados a euros sin IVA y redondeada a 500.

| # | Fuente | Qué es | Precio como figura | En EUR sin IVA | ¿Abrí la página? |
|---|---|---|---|---|---|
| 1 | agriaffaires.pl, anuncio 44965102 (Rakun Sp. z o.o., Polonia) | TZP-39 nuevo, 2025 | 225.000 zł netto | 50.747 | No: el sitio rechaza la lectura automática (403). Dato del resultado de búsqueda; el título del anuncio dice "225000 PLN Polska". |
| 2 | olx.pl, anuncio ID 1046048517 (Rakun Sp. z o.o., Garbno, Polonia) | TZP-39 nuevo de fábrica, 2026, 40 m³, opciones aparte | 237.200 zł, negociable | 53.498 | Sí. No dice si es con o sin IVA: lo tomé como neto, igual que el otro anuncio del mismo vendedor. |
| 3 | agronetto.pl, anuncio 25050817125131337100 (unidad en Ucrania) | TZP 39 | 68.820 € con IVA 20 % | 57.350 | No: el anuncio redirige a otra página. Dato del resultado de búsqueda. |
| 4 | landwirt.com, anuncio 3271068 (Ulenberg Sp. z o.o., Polonia) | TZP 39 nuevo, 2022 | 76.260 € con IVA 23 % (62.000 sin IVA) | 62.000 | No: el anuncio ya no existe (410). Dato del resultado de búsqueda. |

Mediana de 50.747 · 53.498 · 57.350 · 62.000 = 55.424 → **55.500**.

Tipos de cambio usados: 1 EUR = 4,4338 PLN (Banco Central Europeo, 22/12/2026) y 1 EUR = 48,3037 UAH (Banco Nacional de Ucrania, 23/12/2026).

Otros precios públicos que vi y no entran en la mediana (sirven de control):

| Fuente | Qué es | Precio | Por qué no entra |
|---|---|---|---|
| astartat.com.ua (ТОВ «АСТАРТА Т», Mykolaiv). Página abierta. | TZP-39 en stock | 2.930.000 грн, sin aclarar IVA (60.658 € tal cual; 50.548 € si incluye IVA 20 %) | No dice si incluye IVA. |
| ukragrozapchast.com.ua (resultado de búsqueda) | TZP-39 | 2.874.020 грн con IVA (49.583 € sin IVA) | Precio interno de Ucrania; lo dejo como piso. |
| agromentum.com. Página abierta. | TZP-39, 2022 | 60.000 EUR, sin aclarar IVA | No dice si es nuevo ni la base de IVA. |
| topagrar.com, anuncio 7383583 (resultado de búsqueda; ya no existe) | TZP-39 de 45 m³, frenos de aire, dirección forzada | 71.261 € sin IVA 19 % | Trae opciones. Sirve de techo. |
| landwirt.com (resultado de búsqueda) | TZP-39 de 55 m³, 2023 | 68.235 € sin IVA 19 % | Usado y con opciones. |
| agrofoto.pl, foro, 10/04/2017. Página abierta. | Cotización de un concesionario | "53 tys EUR netto" y "53-57 tys EUR" según equipamiento | Tiene 9 años. Coincide con el rango. |
| omx.ua / agroresurs (resultado de búsqueda) | TZP-39 | 1.451.100 грн | Parece un precio viejo. |

Control: base 55.500 + suplementos 2.200 + dirección 6.500 = 64.200. El anuncio alemán con ese equipamiento pedía 71.261 (un 11 % más: flete y margen del concesionario alemán). Es coherente.

### 1.2 Opciones

Solo una opción tiene un precio público. El resto son estimaciones nuestras, para que la demo sume algo creíble: **hay que reemplazarlas por la lista de Kobzarenko**.

| Opción | Precio en la demo (EUR sin IVA) | De dónde sale |
|---|---|---|
| Esparcidor de estiércol | 14.000 | Foro agrofoto.pl (2017): "adapter do obornika to 14 tys EUR". No dice si es con IVA. |
| Esparcidor con discos Grazioli | 17.500 | Estimación: esparcidor + 3.500. |
| Sinfín de trasvase | 9.500 | Estimación. |
| Cinta para remolacha, hasta 3 m | 16.000 | Estimación. |
| Cargador de remolacha, hasta 4,5 m | 21.000 | Estimación. |
| Suplementos de 380 mm | 2.200 | Estimación. |
| Lona con guías | 3.200 | Estimación. |
| Lona con plataforma de inspección | 4.100 | Estimación. |
| Neumáticos 650/50 R22.5 | 3.000 | Estimación (6 ruedas). |
| Neumáticos 650/55 R26.5 | 7.800 | Estimación (6 ruedas con llantas de 26,5"). |
| Suspensión hidráulica | 7.500 | Estimación. |
| Eje direccional | 6.500 | Estimación. |
| Juego de cardanes | 1.200 | Estimación. |

Busqué listas públicas de opciones de Kobzarenko, de sus revendedores en Polonia y Ucrania y de otros fabricantes de remolques de pared corrediza: no hay ninguna con precios por opción.

### 1.3 Preguntas de precio para Kobzarenko

1. ¿Pueden pasarnos la lista de precios del TZP-39 y de cada opción?
2. ¿El precio va en EUR sin IVA y puesto en fábrica?
3. ¿Qué incluye el precio base?

## 2. Opciones y reglas

1. **Neumáticos.** La tabla técnica nombra 560/60 R22.5 y 850/40 R26.5; la lista de opciones nombra 650/50 R22.5 y 650/55 R26.5. La demo ofrece 560/60 (de serie), 650/50 y 650/55. ¿El 850/40 R26.5 se ofrece?
2. **"Steering axle".** La web dice que el 1.º y el 3.º eje ya son direccionales de serie, y además lista "Steering axle" como opción sin explicarla. La demo la muestra como opción suelta. Un anuncio alemán habla de dirección forzada. ¿Es eso?
3. **Juego de cardanes.** Publicado: el sinfín y el esparcidor van con la toma de fuerza a 540 rpm. Supuesto: al elegirlos, la demo agrega el juego de cardanes y avisa. ¿Es obligatorio o ya viene incluido?
4. **Sinfín.** La ficha del TZP-39 dice Ø 500 mm y 4,5 m de largo; la ficha del sinfín dice Ø 520 mm y 4,5 m de altura de descarga. La demo usa 500 mm.
5. **"Nozzle for a replaceable rear board".** Figura dentro del esparcidor, sin explicación. La demo no la ofrece.
6. **Lona.** "Con guías" o "con plataforma de inspección": no hay fotos ni medidas. ¿Es compatible con los suplementos y con cada equipo trasero? La demo no bloquea ninguna combinación.
7. **Combinaciones prohibidas.** No hay ninguna publicada. La demo permite todas.
8. **Altura con suplementos.** Publicado: 3.570 mm sin equipamiento adicional. Supuesto: con suplementos, 3.950 mm.
9. **Peso de cada opción.** No está publicado. La demo muestra el peso propio de 9.830 kg solo para la configuración base.
10. **Colores.** Publicado: caja RAL 6003, portón y chasis RAL 7016. La demo no ofrece otros colores. ¿Hay colores a pedido?
11. **"El más vendido".** La web no lo dice: la demo no lo afirma.
12. **Sistema de pesaje.** Lo ofrece un revendedor polaco, no la web de Kobzarenko: no está en la demo.

## 3. Medidas para el 3D

Publicadas: largo, ancho y alto totales, caja interior 9.600 × 2.300 × 1.950 mm, espesores de chapa, distancia entre ejes 1.525 mm, eje 130 × 2150, medidas de neumáticos, suplementos de 380 mm, cinta de 900 mm, alturas de descarga.

No publicadas: se dibujan mirando las 25 fotos de la ficha (no se guardan en el repo) y se anotan acá a medida que se construye el modelo:

- alto del piso de la caja y largo de la lanza;
- forma y bisagras del portón trasero, y cilindros;
- plataforma frontal con visera de malla y escalera;
- guardabarros, paragolpes trasero, luces y placas reflectivas;
- cilindros de la pared corrediza y recorrido de cada etapa;
- geometría del sinfín, del esparcidor y de las cintas de remolacha (la web tiene texto pero casi no tiene fotos de esos equipos);
- tractor de escena: genérico, sin marca.

## 4. Marca y textos

1. ¿Podemos usar el logo oficial en la demo pública? Hoy: copia local del SVG de su web, con la nota de que falta su autorización.
2. Tipografía: su web usa Montserrat (libre) y Otoiwo Grotesk para títulos (comercial). La demo usa Montserrat en todo.
3. Los textos en inglés salen de su web en inglés, que tiene errores de traducción automática ("patches" por suplementos, "awning" por lona, "GDP" por toma de fuerza). La demo los corrige. ¿Prefieren otros términos?
4. Botón principal: "Order". Línea bajo el precio: "Indicative price, excl. VAT". A confirmar.
5. ¿A qué dirección tiene que llegar cada pedido? Hoy queda guardado en la base de la demo; el destino se carga como dato privado del servidor, nunca en el código.
