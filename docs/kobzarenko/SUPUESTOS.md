# Supuestos y preguntas para Kobzarenko (demo de la familia ATLANT TZP)

Todo lo que no está publicado en la web oficial de Kobzarenko está en esta lista. Cada punto se cambia en minutos en `docs/kobzarenko/kobzarenko-tzp-config.json`. Fecha de la investigación: 22/12/2026.

Alcance: los siete modelos de la familia (TZP-22, TZP-27, TZP-27-3, TZP-35, TZP-35-3, TZP-39 y TZP-46). El TZP-39 fue el primero y es el que tiene más datos públicos; es el que abre la demo.

## 1. Precios (todos orientativos)

Kobzarenko no publica precios: la ficha solo tiene el botón "Get price". La demo muestra siempre **"Indicative price, excl. VAT"** junto al total.

### 1.1 Precio base del TZP-39: EUR 55.500 sin IVA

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

### 1.2 Precio base de los otros modelos

Hay muchos menos anuncios que del TZP-39: un precio público para tres modelos y ninguno para los otros tres. Los que no tienen anuncio se escalaron desde el vecino más parecido.

| Modelo | Base en la demo (EUR sin IVA) | De dónde sale | Estado |
|---|---|---|---|
| TZP-22 | 32.000 | Sin anuncio público. Escalado desde el TZP-27 por tamaño (caja de 5,65 m contra 7,1 m). | Supuesto |
| TZP-27 | 39.000 | Un anuncio en la lista de landwirt.com: TZP-27 nuevo, 39.000 EUR netos. | Estimado |
| TZP-27-3 | 47.000 | Sin anuncio público. TZP-27 + 8.000 por el tercer eje con frenos. | Supuesto |
| TZP-35 | 46.000 | Un anuncio en la lista de landwirt.com: TZP 35 de demostración, 43.100 EUR netos; se suma cerca de un 7 % para una unidad nueva. | Estimado |
| TZP-35-3 | 52.500 | Sin anuncio público. TZP-35 + 6.500 por el tercer eje; queda por debajo del TZP-39, que es más largo. | Supuesto |
| TZP-39 | 55.500 | Mediana de cuatro anuncios (punto 1.1). | Estimado |
| TZP-46 | 66.000 | Un anuncio (resultado de búsqueda de landwirt.com): 68.235 EUR netos, 55 m³, 2023, es decir con suplementos; se restan 2.500 de suplementos y se redondea. | Estimado |

Los datos de landwirt.com salen de la lista de anuncios o del resultado de búsqueda: no pude abrir cada anuncio para ver el detalle.

### 1.3 Opciones

Solo una opción tiene un precio público. El resto son estimaciones nuestras, para que la demo sume algo creíble: **hay que reemplazarlas por la lista de Kobzarenko**.

| Opción | Precio en la demo (EUR sin IVA) | De dónde sale |
|---|---|---|
| Esparcidor de estiércol | 14.000 | Foro agrofoto.pl (2017): "adapter do obornika to 14 tys EUR". No dice si es con IVA. |
| Esparcidor con discos Grazioli | 17.500 | Estimación: esparcidor + 3.500. |
| Sinfín de trasvase | 9.500 | Estimación. |
| Cinta para remolacha, hasta 3 m | 16.000 | Estimación. |
| Cargador de remolacha, hasta 4,5 m | 21.000 | Estimación. |
| Suplementos de 380 mm | 1.300 a 2.500 según el modelo (TZP-39: 2.200) | Estimación proporcional al largo de la caja, unos 230 EUR por metro. |
| Lona con guías | 1.900 a 3.600 según el modelo (TZP-39: 3.200) | Estimación proporcional al largo de la caja. |
| Lona con plataforma de inspección | Lona con guías + 900 (TZP-39: 4.100) | Estimación. |
| Neumáticos 650/50 R22.5 | 500 por rueda (TZP-39, 6 ruedas: 3.000) | Estimación: diferencia por rueda contra la de serie, por las ruedas del modelo (4, 6 u 8). |
| Neumáticos 650/55 R26.5 | 1.300 por rueda (TZP-39: 7.800) | Estimación, con llantas de 26,5". |
| Neumáticos 710/50 R26.5 | 1.450 por rueda | Estimación. Solo en TZP-27, 27-3, 35 y 35-3. |
| Neumáticos 850/40 R26.5 | 1.700 por rueda | Estimación. Solo en TZP-22, 27, 35 y 35-3. |
| Suspensión hidráulica | 7.500 | Estimación. Solo en TZP-39. |
| Eje direccional | 6.500 | Estimación. En TZP-27, 27-3, 35, 35-3 y 39. |
| Juego de cardanes | 1.200 | Estimación. |

Los equipos traseros cuestan lo mismo en todos los modelos: no hay ningún dato público que permita diferenciarlos por tamaño.

Busqué listas públicas de opciones de Kobzarenko, de sus revendedores en Polonia y Ucrania y de otros fabricantes de remolques de pared corrediza: no hay ninguna con precios por opción.

### 1.4 Preguntas de precio para Kobzarenko

1. ¿Pueden pasarnos la lista de precios de cada modelo TZP y de cada opción?
2. ¿El precio va en EUR sin IVA y puesto en fábrica?
3. ¿Qué incluye el precio base?

## 2. Opciones y reglas

1. **Neumáticos.** En el TZP-39 la tabla técnica nombra 560/60 R22.5 y 850/40 R26.5; la lista de opciones nombra 650/50 R22.5 y 650/55 R26.5. La demo ofrece para el TZP-39 560/60 (de serie), 650/50 y 650/55. ¿El 850/40 R26.5 se ofrece en el TZP-39? En los otros modelos la demo ofrece las medidas que nombra cada ficha (punto 13). El 850/40 R26.5 no tiene carga publicada.
2. **"Steering axle".** La web dice que el 1.º y el 3.º eje ya son direccionales de serie, y además lista "Steering axle" como opción sin explicarla. La demo la muestra como opción suelta. Un anuncio alemán habla de dirección forzada. ¿Es eso?
3. **Juego de cardanes.** Publicado: el sinfín y el esparcidor van con la toma de fuerza a 540 rpm. Supuesto: al elegirlos, la demo agrega el juego de cardanes y avisa. ¿Es obligatorio o ya viene incluido?
4. **Sinfín.** La ficha del TZP-39 dice Ø 500 mm y 4,5 m de largo; la ficha del sinfín dice Ø 520 mm y 4,5 m de altura de descarga. La demo usa 500 mm.
5. **"Nozzle for a replaceable rear board".** Figura dentro del esparcidor, sin explicación. La demo no la ofrece.
6. **Lona.** "Con guías" o "con plataforma de inspección": no hay fotos ni medidas. ¿Es compatible con los suplementos y con cada equipo trasero? La demo no bloquea ninguna combinación.
7. **Combinaciones prohibidas.** No hay ninguna publicada. La demo permite todas.
8. **Altura con suplementos.** Publicado: 3.570 mm sin equipamiento adicional. Supuesto: con suplementos, 3.950 mm.
9. **Peso de cada opción.** No está publicado. La demo muestra el peso propio de cada modelo solo para la configuración base.
10. **Colores.** Publicado: caja RAL 6003, portón y chasis RAL 7016. La demo no ofrece otros colores. ¿Hay colores a pedido?
11. **"El más vendido".** La web no lo dice: la demo no lo afirma.
12. **Sistema de pesaje.** Lo ofrece un revendedor polaco, no la web de Kobzarenko: no está en la demo.
13. **Qué se ofrece en cada modelo.** La demo sigue lo que nombra cada ficha:
    - Sinfín de trasvase y esparcidor de estiércol: en los siete modelos.
    - Esparcidor con discos Grazioli: TZP-27, 27-3, 35, 35-3 y 39.
    - Cinta para remolacha: todos menos el TZP-22.
    - Cargador de remolacha: TZP-27, 27-3 y 39.
    - Neumáticos: 650/50 en todos menos el TZP-22; 650/55 en 27, 27-3, 35, 35-3 y 39; 710/50 en 27, 27-3, 35 y 35-3; 850/40 en 22, 27, 35 y 35-3.
    - Suspensión hidráulica: solo TZP-39. Eje direccional: 27, 27-3, 35, 35-3 y 39.
    ¿Está bien esa tabla? ¿Qué equipos faltan o sobran en cada modelo?
14. **TZP-22 y TZP-46 sin lista de opciones.** Sus fichas no traen la lista de opciones. La demo ofrece igual la lona y el juego de cardanes (supuesto), y los suplementos porque las dos fichas publican el volumen con suplementos.
15. **TZP-22: pesos que no cierran.** La ficha publica 27.000 kg de peso total, 6.000 kg de tara y 16.500 kg de carga. La demo los muestra tal cual. ¿Cuál es el correcto?
16. **Distancia entre ejes.** Publicada: 1.810 mm en los de dos ejes y 1.525 mm en el TZP-27-3 y el TZP-39. En el TZP-35-3 y el TZP-46 no figura: la demo usa 1.525 mm (supuesto).
17. **Altura con suplementos en los otros modelos.** Igual que el punto 8: altura publicada + 380 mm.

## 3. Medidas para el 3D

Publicadas (y respetadas por el modelo; lo comprueba `tests/plan.test.ts`): largo, ancho y alto totales de cada modelo, caja interior (largo por modelo × 2.300 × 1.950 mm), distancia entre ejes (1.810 o 1.525 mm), cantidad de ejes, medidas de las cinco cubiertas, suplementos de 380 mm, sinfín Ø 500 mm con descarga hasta 4,5 m, cinta de 900 mm con pila de 3 m o descarga a 4,5 m con nariz de 1,5 m, ancho de esparcido de 18 y 24 m.

No publicadas: se dibujaron mirando las fotos de la ficha (no se guardan en el repo). Cada medida está en `src/config/visual-details.json` (ninguna en el código) y hay que confirmarla con Kobzarenko antes de usar el 3D como referencia dimensional:

**Remolque**

- **Alto del piso.** Sale de restar al alto total publicado el alto de la caja y 0,10 m de borde superior y visera (`trailer.top_extra`). Da un piso a 1,44–1,52 m según el modelo.
- **Largo de la lanza.** Sale del largo total publicado menos el largo de la caja y 0,35 m de voladizo del portón (`trailer.rear_overhang`): el ojal queda donde cierra la cuenta. Altura del ojal 0,55 m (`trailer.hitch_height`).
- **Posición del tren rodante.** Centro del bogie a 16 % del largo de la caja detrás de su centro (`trailer.bogie_offset_ratio`). No hay cota publicada.
- **Cubiertas distintas de la de serie.** El remolque sube la diferencia completa de diámetro (con 650/55 R26.5, +14 cm) y el ancho total crece con el ancho de la cubierta. La ficha publica un solo alto y un solo ancho; por eso, con otra cubierta, las cotas de alto y ancho llevan la marca de estimadas.
- **Medidas del armado (una sola cuenta).** Summary, Copy, comparador, PDF, Technical data y las cotas del 3D leen `src/core/dimensions.ts`: largo publicado; alto = alto publicado + diferencia de diámetro de la cubierta elegida + 380 mm si lleva suplementos; ancho = ancho publicado + diferencia de ancho de la cubierta. Lo que no coincide con la ficha se marca «(est.)» y en Technical data va en una fila aparte «as configured · Estimated», debajo del dato publicado del remolque de serie.
- **Trocha.** El ancho total publicado (2,695 m) se toma como el exterior de las cubiertas de serie.
- **Ejes direccionales.** TZP-39 (de serie): primero y último. Con la opción «steering axle» en los demás modelos: solo el último. Se dibujan girados 7° para que se distingan, con barra de acoplamiento y cilindro.
- **Suspensión.** Ballestas de 6 hojas con barra de reacción; la hidráulica (TZP-39) con brazo, cilindro y acumulador por rueda. Formas estimadas.
- **Chasis.** Dos largueros de 320 × 140 mm a 0,5 m del eje, travesaños cada 1,15 m. Estimado.
- **Caja.** Costillas verticales cada 0,64 m, borde superior de 140 mm, riel inferior, postes traseros de 200 mm y regla de nivel pintada adelante. Chapa lisa: los espesores publicados no se ven a escala.
- **Suplementos.** Chapa de 380 mm sobre el borde, con la junta marcada y estacas. La forma real no está en las fotos.
- **Pared corrediza y piso.** La pared arranca a 0,20 m del frente y recorre toda la caja; en la etapa 1 avanza hasta la mitad junto con la mitad delantera del piso, en la etapa 2 sigue sola. Dos cilindros de empuje de Ø 200 mm en el frente. El reparto de recorrido por etapa (mitad y mitad) es un supuesto.
- **Portón trasero.** Tipo capota, abisagrado arriba, abre 78° con un cilindro por lado. Color antracita (como el chasis). Forma y ángulo estimados.
- **Frente.** Bastidor con visera de malla, escalera del lado izquierdo y caja de herramientas sobre el chasis.
- **Guardabarros, luces y paragolpes.** Guardabarros de chapa con faldón y barreros; barra de luces con placas reflectivas y triángulos; paragolpes a 0,52 m. Estimados.
- **Pie de apoyo.** Telescópico, del lado izquierdo de la lanza; levantado con tractor, apoyado sin tractor.
- **Lona.** Las opciones «guides» y «platform» se dibujan con la lona cerrada sobre arcos, dentro del alto publicado; en la secuencia se recoge hacia adelante. Con «platform» se agrega una plataforma con baranda en el frente, a 1,15 m del borde.
- **Juego de cardanes.** Cardán con protector amarillo desde el tractor hasta una caja de mando sobre la lanza. Con el tractor oculto queda recogido y apoyado en una horquilla sobre la lanza, sujeto con una cadena (la horquilla y su posición son dibujo nuestro).
- **Rotulado.** Emblema y marca «KOBZARENKO» (el logo oficial, en blanco) y nombre del modelo en los dos costados (emblema adelante, marca y modelo en el riel inferior) y en el portón. La ubicación y el tamaño salen de las fotos a ojo; calcos amarillos en los puntos de amarre.
- **Señalización.** Cinta reflectiva amarilla a los costados y roja atrás, luces laterales ámbar, faros traseros en la barra, triángulos, tableros de franjas rojas y blancas, portapatente vacío y disco «40» (las cargas de las cubiertas se publican a 40 km/h). Es un dibujo: no se afirma ninguna homologación. Con el esparcidor de discos las luces van sobre la capota trasera, porque los discos taparían la barra.
- **Ruedas.** Cubiertas con tacos en bloque dibujados (no es el dibujo de ningún fabricante) y la medida moldeada en el flanco; llantas de 10 bulones con tapa de maza oscura. Calzas de rueda en un soporte del lado derecho.
- **Lanza.** Vigas que se afinan hacia el ojal, pie con manivela, soporte de mangueras con 7 líneas (hidráulicas, aire y eléctrica) que llegan al tractor; sin tractor cuelgan del soporte. Cantidad y recorrido estimados.
- **Suspensión hidráulica a la vista.** Además del brazo y el cilindro por rueda, una batería de acumuladores (uno por eje) y un bloque de nivelación detrás del bogie, a cada lado, para que la opción se distinga desde afuera. Ubicación estimada.
- **«Steering axle» en un modelo que ya trae ejes direccionales (TZP-39).** Se dibuja como kit de dirección forzada: barra a una bola K50 del tractor, cilindro maestro y dos acumuladores sobre la lanza; en la zona de ejes, dos cilindros esclavos por delante de cada eje direccional con sus rótulas, dos caños por fuera del larguero izquierdo y una unidad de centrado (bloque, dos acumuladores y manómetro) entre el primer guardabarros y la caja de herramientas. Los ejes direccionales (con o sin la opción) llevan barra de acople con rótulas y fuelles y se dibujan con las ruedas giradas unos grados. Es una interpretación (ver punto 2.2); hay que confirmarla con Kobzarenko.
- **Escalera y plataforma.** Sin plataforma la escalera sube pegada al frente hasta el borde de la caja. Con plataforma va por delante de ella, llega al piso de metal desplegado por un vano de la baranda (con cadena) y sus largueros siguen como pasamanos.
- **Color de la lona.** Gris claro (`colors.tarp`), para que se distinga de la caja. No hay color publicado.

**Equipos traseros** (la web tiene texto pero casi no tiene fotos; son esquemas reconocibles, no planos)

- **Todos menos el portón** llevan una compuerta de guillotina que sube 1,05 m con dos cilindros.
- **Sinfín de recarga.** Tolva trasera de 0,8 m y caño de Ø 0,5 m inclinado 50°, que sube en diagonal hacia el costado izquierdo, con la boca a 4,5 m y a más de 1 m del flanco (para un camión parado al lado). El lado, el ángulo y la posición de la base son supuestos: la web no los publica (`rear.auger_side`, `rear.auger_incline_deg`, `rear.auger_base_offset`). La ficha del sinfín dice Ø 520 mm y la del TZP-27 dice Ø 500 mm; se usa 500. En la secuencia el grano cae en la caja de un camión receptor genérico parado al costado (ver «Vehículo receptor»).
- **Esparcidor.** Dos batidores horizontales de Ø 0,56 m con dientes y capota. Con discos: capota cerrada y dos discos de Ø 1,05 m debajo.
- **Cinta remolachera.** Recta, inclinada 27°, hasta 3 m. **Cargador de remolacha:** tramo a 40° y nariz de 1,5 m hasta 4,5 m.
- **Estructura de los equipos (estimada).** Sinfín: pórtico sobre el costado de la caja con cuna bajo el caño, tensor y cilindro de plegado. Cintas: viga reticulada bajo la banda, bastidor que sale del chasis con dos cilindros de levante y tensores desde lo alto de la caja; el cargador suma mástil y tensores para la nariz. Esparcidor: cárter de cadena lateral, cajas angulares y cardán por debajo del chasis; los discos llevan caja propia y árbol transversal.
- **Ubicación de las piezas agregadas (estimada, ajustada para que nada se cruce).** Acumuladores de la suspensión hidráulica en una batería compacta entre el último eje y la barra de luces; con plataforma la escalera va en la esquina izquierda para librar la manivela del pie de apoyo; cuna, tensor y cilindro del sinfín toman el caño por fuera de la tolva; el árbol de mando de los esparcidores corre por debajo de la barra de luces; el bastidor de las cintas baja del larguero con un poste y pasa entre la barra de luces y el paragolpes. Kobzarenko no publica estas posiciones.
- **Tacos de las bandas remolacheras.** Listones cada 0,30 m que avanzan con la banda a 1,6 m/s en la demostración; paso, alto y velocidad son nuestros, no datos del fabricante.
- **Tractor de la escena (genérico, sin marca).** Cabina adelantada sobre el eje trasero con puerta vidriada hasta el piso, capó con rejilla de lamas, faros, rejillas laterales y contrapesos; cubiertas con tacos en V. Proporciones de un tractor de 250–300 hp tomadas como referencia general, no de un modelo en particular.
- **Detalle del camión receptor (genérico, sin marca).** Cabina frontal con parrilla de lamas sin emblema, faros en el paragolpes, espejos, escape vertical, tanque, caja de baterías, tres ejes (simple adelante, duales atrás) con cubiertas de ruta (surcos longitudinales en zigzag, sin tacos agrícolas ni barro), caja con costillas, visera sobre la cabina, portón abisagrado arriba y paragolpes trasero. Todo es dibujo nuestro para dar escala: ni las formas ni las proporciones corresponden a un camión en particular.
- **Interior de la caja (estimado).** Juntas de chapa en laterales y piso, tira de desgaste al pie de los laterales, dos guías sobre el piso fijo, labio de arrastre atornillado en la junta del piso móvil y, en la pared corrediza, marco, nervios, barrotes de las ventanas, deflector superior, flejes de los burletes y tornapuntas por detrás. La chapa de la pared va en un gris más claro que el bastidor (color de pantalla nuestro, no de catálogo). Los cilindros de empuje quedan bajos, debajo de la plataforma de servicio; por eso la pared lleva una tercera ventana de malla en el medio, que baja hasta la horquilla de empuje y deja verlos desde adentro. La cantidad, el paso y la forma de esas piezas son nuestros.

**Escena**

- **Tractor.** Genérico de 250–300 hp, sin marca ni emblemas, blanco y gris oscuro; distancia entre ejes 3,0 m, ruedas traseras de 2,05 m. Es referencia de escala, no una recomendación de tractor. Se dibuja en cuatro portes según la potencia recomendada publicada para cada modelo (escala 0,86 hasta 200 hp; 0,93 hasta 250; 1 hasta 300; 1,07 por encima). Cabina con interior, capó curvo, contrapesos, tres puntos, toma de fuerza y acoples: formas genéricas.
- **Secuencia «See it in action».** Ilustrativa. Con el portón, el sinfín y las cintas el equipo descarga detenido; con los dos esparcidores el conjunto avanza 18 m mientras esparce (`action.spread_travel`, supuesto: unos 5 km/h en los 13 s de descarga), con las ruedas girando, y queda donde llegó; al cortar la secuencia vuelve a su lugar. Con el portón y la cinta remolachera la carga forma una pila detrás (talud 0,62, alto máximo 2,4 m) con el volumen publicado del modelo; con el portón la pila arranca al ras del portón y crece hacia atrás. Con los esparcidores queda en el suelo, a lo largo del recorrido, una franja pareja del ancho de trabajo publicado (18 m con rodillos, 24 m con discos; el borde se difumina en el último 10 %, así que a la vista mide unos 17 y 23 m); detrás de los rotores se abre desde el ancho de la caja hasta ese ancho en unos 6,6 m con rodillos y 5,4 m con discos (el 44 % y el 36 % de `rear.fan_length`, supuesto). El material sale de entre los dos rodillos o del borde de los discos y cae en parábola dentro de la franja; son partículas sueltas, achatadas e irregulares de 3 a 8 cm (estiércol), de hasta 6 cm (picado) y de hasta 4 cm (grano), con tamaño y tono variados (supuesto de dibujo). Con el portón abierto la carga no sale como un bloque: se desmorona en talud de 0,8 hacia el borde del piso (supuesto). Tiempos: 2,4 s para abrir, 6,5 s por etapa, 5,2 s de vuelta (21,3 s en total); no son tiempos reales de descarga.
- **Cámara de la secuencia.** Cuatro tomas (`action.shots`): la apertura de cerca, la pared y el piso empujando vistos de cerca desde adelante y arriba (el plano va del frente de la caja hasta `action.push_behind` detrás de la pared y se abre a medida que la pared avanza; se encuadra en la zona libre más amplia para que entre más máquina), la descarga de cerca y la vuelta a la vista de partida. Ángulos y encuadres elegidos a ojo. Con «reducir movimiento» se muestra directamente el estado final, sin recorrido de cámara: la vista pasa de un corte a la de llegada, que se abre para que entre lo descargado. Si el usuario gira, acerca o elige una vista mientras corre, la secuencia sigue y la cámara queda en sus manos; eligiendo Inside durante la secuencia se mira desde 0,8 m sobre el borde de la caja (`camera.inside.action_*`), porque la caja está llena. La leyenda de cada unidad trasera (`ui.action.units`) describe lo que se ve y sus datos (`ui.action.facts`) son solo los publicados; la pila lleva talud irregular y material desparramado al pie, dibujados a ojo; la de remolacha está cubierta de los mismos bultos que caen de la cinta (remolachas de unos 20 cm, supuesto), igual que la carga de la caja y la del camión con el cargador. En la apertura y en la descarga entra el conjunto entero (tractor incluido) visto de costado, con lo descargado; solo el empuje es un primer plano. Cada toma se encuadra en la zona libre de interfaz que deja la máquina más grande; si esa zona llega al borde de arriba del visor se reservan 100 px para la leyenda (`action.hud_reserve`).
- **Vehículo receptor.** Con el sinfín y con el cargador de remolacha la carga cae en un camión volcador genérico de tres ejes, sin marca ni emblemas (cabina gris clara, caja gris oscura de 6,1 × 2,5 m con borde a 3,3 m; medidas en `receiver`, todas supuestas); sus envolventes de choque incluyen visera, escape, espejos, paragolpes y cola. Con el sinfín se para en paralelo al costado izquierdo, con la boca sobre el frente de su caja: queda 2,2 m más atrás que la boca y 0,4 m más afuera (`receiver.side_back`, `receiver.side_inset`, supuestos), para que tape lo menos posible; además, en la descarga y en la vista de llegada la cámara sube lo necesario (entre 11° y 56° según el modelo y la vista) para que el acoplado se vea al menos en un 80 % con el camión entero. Con el cargador entra marcha atrás por detrás. Es referencia de escala: no es un vehículo de Kobzarenko ni una recomendación. La caja se llena hasta el 82 % (supuesto), no con el volumen exacto del remolque.
- **Carga.** El color cambia con el equipo: silaje (portón), grano (sinfín), estiércol (esparcidores), remolacha (cintas). Solo se ve durante la secuencia.
- **Campo.** Lote de rastrojo con huellas, camino de tierra y cabecera a 21 m del lado izquierdo, alambrado de cinco hilos con postes cada 6 m y tranquera, pastura del otro lado, fardos redondos, galpón con tres silos a más de 110 m, grupos de árboles, parcelas y lomas en el horizonte. Texturas y cielo CC0 (`CREDITS.md`); el resto es geometría en código. Nada de eso está a menos de 44 m del equipo salvo el camino y el alambrado (`field.keep_out`). No representa un lugar real ni un campo de un cliente.
- **Sol y sombras.** La altura del sol sale del cielo fotográfico (48°); en Studio, 32°. El cielo está girado para que el sol quede adelante y a la derecha del equipo: la sombra cae hacia el costado izquierdo, el que miran todas las cámaras, y ese costado lo ilumina una luz de relleno sin sombra (decisión de presentación, no un dato). Los primeros 6° sobre el horizonte se funden en bruma. En todos los niveles hay una sombra de contacto horneada desde abajo (`shadow`); en el nivel bajo, que no calcula sombras en tiempo real, se suma la silueta proyectada según el sol. Opacidades y desenfoques elegidos a ojo.
- **Studio.** Fondo en degradé gris claro sin horizonte y piso que solo recibe sombra (`studio`). Luz principal, relleno frío del lado opuesto y contraluz: intensidades a ojo.
- **Puntos de interés.** Cinco puntos sobre la máquina (pared corrediza, piso móvil, unidad trasera, lanza y tren rodante), ubicados a partir del plano del modelo (`src/three/hotspots.ts`); son indicadores de la demo, no rótulos del fabricante.
- **Cámaras.** Siete vistas: Overview, Side, Rear unit, Axles, Hitch, Top (cenital) e Inside (desde el portón hacia la pared de empuje, a 1,5 m sobre el piso de la caja; con la lona cerrada la exposición se abre mientras la cámara está adentro, para que el interior se lea: es un recurso de imagen, no un dato). El zoom hacia afuera se limita a 1,55 veces la distancia que encuadra el conjunto (tope 96 m); la cámara no baja de 0,45 m del suelo ni entra en la caja ni cruza el alambrado.
- **Cotas del conjunto con equipo trasero.** Además del largo y el alto del remolque (los de `src/core/dimensions.ts`), cuando el equipo trasero sobresale se dibuja una segunda cota de largo y de alto del conjunto, medida sobre el dibujo 3D y marcada «(est.)». No es un dato publicado.

## 4. Marca y textos

1. ¿Podemos usar el logo oficial en la demo pública? Hoy: copia local del SVG de su web, con la nota de que falta su autorización.
2. Tipografía: su web usa Montserrat (libre) y Otoiwo Grotesk para títulos (comercial). La demo usa Montserrat en todo.
3. Los textos en inglés salen de su web en inglés, que tiene errores de traducción automática ("patches" por suplementos, "awning" por lona, "GDP" por toma de fuerza). La demo los corrige. ¿Prefieren otros términos?
4. Botón principal: "Order". Línea bajo el precio: "Indicative price, excl. VAT". A confirmar.
5. ¿A qué dirección tiene que llegar cada pedido? Hoy queda guardado en la base de la demo; el destino se carga como dato privado del servidor, nunca en el código.
6. **Número de configuración (`KZ-XXXXXXX`).** Es un identificador de la demo, calculado a partir de las opciones elegidas (la misma configuración da siempre el mismo número). No es una referencia ni un número de pedido de Kobzarenko.
7. **Opción que el modelo no ofrece.** Se muestra bloqueada con candado y el motivo; en las filas de tarjetas queda elegida la de serie (p. ej. «Leaf springs» en los modelos sin suspensión hidráulica).
8. **Juego de cardanes elegido a mano.** Si el cliente lo marca con el portón estándar, no se quita al pasar por un equipo con toma de fuerza y volver; solo se quita el que agregó la regla (supuesto 2.3).
9. **Pestaña «Productivity» (estimación, no dato del fabricante).** Del fabricante solo entran el volumen de caja (con o sin suplementos) y la carga útil publicados del modelo elegido. Todo lo demás lo pone el cliente y la demo arranca con valores de partida nuestros, editables: distancia al lote 3 km (0,5–30), velocidad media 20 km/h (5–40; el tope coincide con los 40 km/h de la tabla de cubiertas), carga 6 min (1–30), descarga 3 min (1–20), densidad 700 kg/m³ (200–1.200) y jornada de 10 h (4–16). Cuenta: ciclo = carga + 2 × distancia ÷ velocidad + descarga; viajes por hora = 60 ÷ ciclo; toneladas por viaje = volumen × densidad, sin pasar nunca la carga útil; la jornada cuenta solo viajes completos. Kobzarenko no publica tiempos de carga ni de descarga, ni rendimiento por hora: nada de esto es un dato suyo y la pestaña lo dice («Estimate»).
10. **Densidades de referencia de «Productivity».** Los cuatro atajos (trigo 770, maíz grano 720, remolacha 680, silaje de maíz 400 kg/m³) son valores generales a granel para que el cliente no parta de cero; no salen del fabricante y cambian con la humedad y el picado. El control de densidad los pisa.
11. **Puntos de interés («Key features»).** Los cinco textos (pared delantera, piso, equipo trasero, lanza, tren rodante) solo combinan datos publicados: espesores de chapa, descarga por empuje en dos etapas, equipo trasero elegido, potencia de tractor, ejes, cubiertas, frenos WABCO y suspensión. No se agregó ningún dato nuevo. La tecla `H` y el interruptor son de la demo.
12. **Imagen de la pantalla de carga.** Es un render propio de cada modelo (escena de estudio de la demo, especificación estándar, sin tractor), no una foto oficial. Ver `CREDITS.md`.
13. **Pedido: datos obligatorios.** Solo nombre, email y la aceptación de contacto. Empresa, teléfono, país y mensaje son opcionales. El navegador del cliente (`userAgent`) ya no se envía ni se guarda: no se usaba para nada (la columna `user_agent` de la base queda vacía).
14. **Medidas con dos decimales.** Largo, ancho y alto se muestran siempre en metros con dos decimales (11.60 × 2.70 × 3.57 m), redondeando el dato publicado en milímetros (2.695 → 2.70; 7.626 → 7.63). La pestaña «Technical data» conserva el valor publicado.
15. **Pedido: qué se envía y se guarda.** Nombre, email, empresa, teléfono, país y mensaje (los que se completen), la aceptación de contacto, la configuración con su número y el total indicativo, y la fecha y hora. No se envía ni se guarda el idioma del navegador (`locale`) ni su identificador (`userAgent`); la dirección de red solo se usa para limitar envíos repetidos. El texto de «Privacy» lo dice con esas palabras.
