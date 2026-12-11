# Investigación: Piersanti Draper DF2100 (para demo de configurador 3D)

Fecha de investigación: 11/12/2026. Investigadora: Claude (agente).
Fuentes leídas directamente: la web piersanti.com.ar (HTML + CSS), los folletos PDF oficiales en español e inglés, el logo PNG, las fotos de la página y notas de Maquinac, Cadena 3, Agroads News y Mascus. Agrofy y Agroads (clasificados) devolvieron **403**, así que de esos sitios solo hay datos tomados de fragmentos del buscador. Maquinac bloqueó WebFetch con una verificación anti-bot, pero respondió a curl sin cambiar el User-Agent.

Leyenda de estado: **P** = publicado por Piersanti · **T** = tercero (medio, vendedor, norma) · **I** = inferencia mía · **NE** = no encontrado.

Fuentes principales (se citan por su código en el resto del informe):
- [WEB-ES] https://piersanti.com.ar/draper-df2100/
- [WEB-EN] https://piersanti.com.ar/en/en_df-2100/
- [PDF-ES] https://piersanti.com.ar/wp-content/uploads/2025/06/Draper-DF2100-Digital_compressed.pdf: "Nuevo Draper DF2100 Digital", 7 páginas, creado el 27/05/2025 y modificado el 11/06/2025.
- [PDF-EN] https://piersanti.com.ar/wp-content/uploads/2025/10/DF2100-Ingles.-Web.pdf: 8 páginas, creado el 24/10/2025.

---

## 1. Modelos draper de Piersanti

Menú actual de la web (P, https://piersanti.com.ar/):
- **Draper Flexible:** DF1000, **DF2100**, DHF2000 (hilerador)
- **Draper Rígido:** DRF2000 (rígido flotante, orientado a arroz)
- **Recolector:** CRH 2000. Otros productos del menú: Reforma a lona y Agrupador ROC (merger italiano que Piersanti representa).
- La web en inglés lista además **DR-1000** y **DR-2000** (rígidos) y conserva una referencia vieja a "Flexible Draper Piersanti DF-2000" (P, https://piersanti.com.ar/en/en_draper/ y en_dr-1000).

**El DF2100 es el modelo principal.** La web lo presenta así: *"La línea de cabezales draper DF 2100 es una solución PREMIUM"* (P, WEB-ES). Agroads News lo llama *"el tope de gama de los productos que se fabrican [en] Noetinger"* (T, https://news.agroads.com.ar/el-draper-argentino-estara-presente-una-vez-mas-en-agritechnica/). Maquinac escribe: *"La oferta exportable de Piersanti la encabeza el draper DF2100"* (T, Maquinac 06/11/2026, https://maquinac.com/2026/11/piersanti-presentara-su-tecnologia-draper-en-eima-y-afianza-su-proyeccion-en-europa/).

**Generación "NUEVO Draper DF2100":** es la renovación de la línea DF-2000.
- Cadena 3 (13/06/2025): *"presentó su producto renovado, el Draper, anteriormente conocido como la línea DF-2000"* y *"la transformación a DF-2100 incluye 'un cambio estético'"* (T, https://www.cadena3.com/noticia/industria/el-nuevo-escenario-nivelar-la-cancha-para-poder-competir_432464).
- Maquinac (11/06/2025): *"El draper DF 2100 fue presentad0 en AgroActiva 2025 (4-7 de junio – Armstrong, Santa Fe)"*. La misma nota dice que trae *"mejoras e innovaciones en el molinete a levas"* y que *"La evolución, asimismo, alcanza al sistema de mandos"* (T, https://maquinac.com/2025/06/piersanti-presento-el-draper-df-2100/).
- La DF-2000 era la versión de 2020, *"de menor peso, sin palancas y que incorpora un pre-embocador único dotado de máscaras intercambiables"* (T, https://maquinac.com/productos/plataforma-draper-piersanti/).

**Nomenclatura por ancho (I, con evidencia):** el código del modelo parece ser DF21 + pies.
- Calco "**DF2145**" visible en el brazo del molinete en la foto real de la p.3 de [PDF-ES] y en https://piersanti.com.ar/wp-content/uploads/2025/08/draper-piersanti-df-2100-case_c.jpg.
- "DF2140" aparece en un testimonio de Maquinac (29/12/2025) y en avisos de venta. "DF2135" y "DF2130" aparecen en Mascus.
- En la generación anterior se usaba la misma lógica: "DF2040", en el video de YouTube 25ODEcc7zI4.

Otros modelos, para contexto (P):
- DF1000: 15/17/19/21/23/25 pies, *"Ideal para cosechadoras clase 3, 4 y 5"* (https://piersanti.com.ar/draper-df1000-nueva/).
- DHF2000: 30/35/40/45 pies, *"triple propósito"* (https://piersanti.com.ar/draper-dhf2000-nueva/).
- DRF2000: *"Ancho de corte: 25* – 30 pies, *Solo hilerado central"* (https://piersanti.com.ar/draper-arroz-rigido-flotante/).

## 2. Anchos de corte

- WEB-ES (P): *"Ancho de corte: 30, 35, 37, 40, 42 y 45 pies"*.
- PDF-ES y PDF-EN (P): *"30 - 35 - 37 - 40 - 42 - 45 PIES"*.
- **Discrepancias:**
  - WEB-EN (P) dice *"Cutting Length: 25, 30, 35, 37, 40, 42 and 45 feet"*. Agrega un **25 pies** que no figura en ningún folleto.
  - Maquinac (T) escribe **43** pies en dos notas: 11/06/2025 *"mantiene los anchos de trabajo de 30, 35, 37, 40, 43 y 45 pies"* y 03/12/2026 *"versiones de 30, 35, 37, 40, 43 y 45 pies"* (https://maquinac.com/2026/12/piersanti-plantea-subir-a-un-escalon-superior-en-cosecha/). En cambio, Maquinac 22/10/2025 y 06/11/2026 dicen 42.
  - **Recomendación:** usar los 6 anchos de la tabla del folleto (30/35/37/40/42/45). El 25 pies de la web inglesa parece un arrastre de la ficha del DR-2000, que sí lista 25 (I).

**Tabla oficial "DIMENSIONES"** (P, PDF-ES p.5, transcripta completa; la tabla de PDF-EN p.6 tiene los mismos valores):

| Pies | Largo de corte | Largo total | Ancho total | Diámetro molinete | Circuito excéntrico | Peso aprox. |
|---|---|---|---|---|---|---|
| 30 | 9070 mm | 9540 mm | 2800 mm | 1080 mm | Orbital | 3594 kg |
| 35 | 10600 mm | 11140 mm | 2800 mm | 1080 mm | Orbital | 3898 kg |
| 37 | 11200 mm | 11740 mm | 2800 mm | 1080 mm | Orbital | 4050 kg |
| 40 | 12040 mm | 12580 mm | 2800 mm | 1080 mm | Orbital | 4286 kg |
| 42 | 12725 mm | 13275 mm | 2800 mm | 1080 mm | Orbital | 4520 kg |
| 45 | 13640 mm | 14190 mm | 2800 mm | 1080 mm | Orbital | 5000 kg |

Cómo leer la tabla:
- "Largo" es la medida lateral (ancho de trabajo). "Ancho total" (2800 mm) es la profundidad de adelante hacia atrás (I).
- El largo total supera al largo de corte en 470 a 550 mm, según el ancho (I, calculado).
- Los pies no son nominales exactos: 30 pies teóricos son 9144 mm y el corte real es 9070 mm.

## 3. Medidas y datos técnicos

| Dato | Valor | Estado / fuente |
|---|---|---|
| Ancho total, largo y peso por ancho | ver la tabla de la sección 2 | P, PDF-ES p.5 |
| Ancho de transporte | NE. Inferencia: sobre el carro, la medida transversal sería del orden del "ancho total" de 2,8 m. No hay dato del carro. | I |
| Diámetro del molinete | 1080 mm en todos los anchos. El folleto dice además *"Diámetro del molinete y estructura optimizados para cada tamaño"*, lo que es contradictorio con el valor único de la tabla. | P |
| Tipo de molinete | *"Molinete orbital a leva para alimentación uniforme y suave"*. Una ficha de Maquinac de la línea anterior lo describe *"de formato pentagonal (1,08 metro de diámetro) y sistema de doble excéntrico"* | P (PDF-ES); T (Maquinac productos) |
| Cantidad de púas o barras del molinete | NE. En los renders el molinete tiene 2 tramos. Cuento a ojo 5 o 6 barras porta-púas, sin confirmar. | I |
| Lonas | *"Sistema de lonas fijas con barra de corte flexible y flotante, que proporciona mayor durabilidad de las lonas"*. *"Sistema de mando mecánico de lonas laterales"* | P, PDF-ES |
| Ancho de lonas laterales y central, velocidad de lonas | NE en el DF2100. Solo el DHF2000 publica: *"Piso central de doble lona con un ancho de trabajo de 2 m"* | P (DHF2000) |
| Barra de corte | Flexible y flotante | P |
| Carrera de flexión | NE | NE |
| Accionamiento de cuchilla | *"Transmisión cardánica de cajas de mando de cuchillas, con zafe de protección que optimiza su sincronización"*. La caja **Schumacher es opcional**: *"Sistema de corte Schumacher"* figura en OPCIONALES | P, WEB-ES |
| Transmisión principal | *"correa dentada Marca GATES policahain [sic] GT Carbon de fibra de carbono"* | P, WEB-ES |
| Paso de cuchilla | NE | NE |
| Sinfín central | *"Alimentador sin fin con zafe de protección de sobrecargas"*. Diámetro: NE. Una nota de 2020 sobre la DF-2000 dice que *"el sinfín del pre-embocador presenta el mismo ancho que la lona"* | P; T |
| Ángulo de corte | WEB-ES: *"Por medio de corte por comando eléctrico"*. PDF-EN: *"adjustable from the cab by mean of linear actuators"*. PDF-ES también dice *"Regulación hidráulica del ángulo de corte desde la cabina"*: hay una contradicción entre hidráulico y eléctrico en el mismo folleto | P |
| Sensor de altura / copiado | De serie: *"COPIADOR DE TERRENO WIFI BOX"* (Header Control Wi-Fi Box, con pantalla en cabina). Opcional: *"Sensor de altura: copiador de terreno, corte en altura"*, que en la foto es el palpador amarillo curvo | P; T (Maquinac 22/10/2025: *"opera con el sistema Header Control WiFi Box que incluye una pantalla en la cabina"*) |
| Patín | *"Patín de protección de la caja de mando de la cuchilla. Ancho reducido, menor pisada"* | P |
| Ruedas de apoyo | *"Opcionales en 30, 35 y 37 pies - Estándar en 40, 42 y 45 pies"*. Se regulan *"por medio de pulmones neumáticos"* | P |
| Puntera lateral | WEB-ES dice *"de polipropileno"* y PDF-ES dice *"de polietileno de baja fricción"*: otra contradicción | P |
| Cobertores | *"plásticos rotomoldeados"* | P |
| Hidráulica | NE en detalle. La velocidad del molinete se regula hidráulicamente, según la ficha del DF1000 y la línea en general | P (DF1000) |
| Potencia requerida | Solo se publica la clase: *"Apto para cosechadoras Clase 5 o superiores"*. No hay HP ni kW | P |

## 4. Acoples a cosechadoras

Lo que publica Piersanti:
- *"Adaptable a todas las marcas"* (P, WEB-ES).
- *"PREEMBOCADOR CON MÁSCARA ÚNICA ADAPTABLE A diferentes modelos"* (P, WEB-ES). PDF-ES: *"Preembocador con máscara adaptable a diferentes modelos"*.
- Maquinac 03/12/2026 (T): *"se puede adecuar a diferentes modelos de cosechadoras disponibles en Argentina mediante el pre-embocador exclusivo"*.

Listado de marcas o modelos compatibles: **NE en fuentes de Piersanti**. No publican una tabla de máscaras por marca.

Terceros:
- **Mascus, Piersanti DF2135, año 2026**, vendido por el concesionario húngaro AGROPARK – Euro Noliker Kft. (T, https://www.mascus.es/agricultura/cabezales-de-cosechadoras-combinadas/piersanti-df2135-nem-macdon-nem-convio-flex/ayanbk7x.html). El aviso lista compatibilidad con **Claas, John Deere, Case IH, New Holland, Massey Ferguson y Fendt** y dice *"Available for most combine brands and models"*. Otros datos del aviso: ancho de trabajo 10,6 m, ancho total 11,14 m, peso 3898 kg, garantía de 3 años y carro de transporte con costo extra.
- **Agroads:** fragmentos de búsqueda mencionan un aviso de "Reforma a Lona Piersanti 35 Pies P/jd" y otro *"disponible para cosechadoras - Case - New Holland - JD"*. No pude abrirlos (403).
- **Fotos reales oficiales:** el DF2145 aparece montado en una **Case IH Axial-Flow** roja con calco "Extreme" (P, imágenes case_a/c/d de WEB-ES). En PDF-ES p.3 aparece sobre una cosechadora gris oscuro que no pude identificar con certeza.

Qué cambia según el acople: NE. Piersanti no publica diferencias de cardán, velocidad de entrada ni adaptador por marca. Inferencia: lo que cambia es la **máscara del preembocador**, y quizás el enganche hidráulico y eléctrico al Wi-Fi Box (I).

Límites por clase (P): DF2100 *"Apto para cosechadoras Clase 5 o superiores"* (WEB-ES). DF1000: *"Ideal para cosechadoras clase 3, 4 y 5"*.

Referencia histórica (T, Maquinac 23/07/2015, https://maquinac.com/2015/07/piersanti-expandio-la-linea-de-drapers-con-una-opcion-de-37-pies/):
- El ancho de 37 pies fue *"especialmente desarrollada para cosechadoras de Clase VII"*.
- La nota define *"Clase VII comprende a las cosechadoras de 323 a 374 HP"*, *"VI (268/322 HP)"* y *"Clase VIII (375/410 HP)"*.

No hay una tabla oficial ancho × clase. Para la demo se podría usar una regla inferida, que no está publicada (I): Clase 5–6 → 30/35; Clase 7 → 37/40; Clase 8+ → 42/45.

## 5. Opciones y accesorios

**De serie (P, WEB-ES y PDF-ES "Características"):**
- Regulación del ángulo de corte desde la cabina.
- Patín reducido de la caja de mando.
- Correa dentada Gates Poly Chain GT Carbon.
- Transmisión cardánica de las cajas de mando, con zafe.
- Preembocador con máscara adaptable.
- Copiador de terreno Wi-Fi Box.
- Puntera lateral plástica.
- Cobertores rotomoldeados.
- Molinete orbital a leva.
- Mando mecánico de las lonas laterales.
- Alimentador sinfín con zafe.
- **Ruedas de apoyo** de serie en 40, 42 y 45 pies.
- **Carro transportador**: *"Estructura reforzada. Sistema avantrén. Ruedas duales y ejes reforzados. Paragolpes con luces reglamentarias."* Es carro propio de Piersanti. El modelo y el ancho del carro son NE.

**Opcionales según WEB-ES (P):**
- *"Molinete a levas para condiciones complicadas de cultivo como lotes caídos o acamados."*
- *"Ruedas de apoyo en cabezales menores a los 40 pies."*
- *"Sistema de corte Schumacher."*
- *"Sinfín para legumbres."*
- *"Para arroz: Molinete a levas con púas de acero."*

**Accesorios opcionales según PDF-ES p.6 (P):**
1. **Sinfín transversal**: *"para legumbres o cultivos de alto volumen y bajo peso"*.
2. **Ruedas de apoyo**: opcionales en 30, 35 y 37 pies.
3. **Puntera abridora regulable** vertical y horizontalmente: *"Aplicables a cultivos como arroz, trigo, cebada, y avena."*
4. **Cuchilla de corte vertical**: *"con altura de corte de 1.2 metros … Aplicables a cultivos de colza."* La línea DRF2000 aclara que va *"en uno o ambos puntones laterales"*, y ese dato es del DRF, no del DF2100.
5. **Sensor de altura**: *"copiador de terreno, corte en altura"*.

**Púas:** plásticas de serie (I, por los renders y por "púas originales Piersanti"). Las de acero son opción para arroz (P).

**Molinete partido en dos tramos:** se ve en los renders (I). No se publica como opción.

**No encontrados como producto del DF2100:** kit girasol, kit maíz, alargador de mesa e iluminación extra (más allá de las luces del carro). "Kit soja/trigo/arroz" no existe con ese nombre: se arma combinando opciones (púas de acero, sinfín, puntera abridora). Piersanti ofrece el "alargue de cabezales" solo como servicio dentro de Reforma a lona (P).

## 6. Restricciones (lo más importante)

| Restricción | Estado |
|---|---|
| Anchos disponibles: solo 30/35/37/40/42/45 (6 valores) | P |
| Ruedas de apoyo: **estándar (no removible)** en 40/42/45; **opcional** en 30/35/37 | P (PDF-ES) |
| Cosechadora mínima Clase 5 (para Clase 3–4 corresponde el DF1000) | P |
| Púas de acero: asociadas a la configuración arroz, junto con el molinete a levas | P |
| Cuchilla vertical: orientada a colza. Puntera abridora: arroz, trigo, cebada y avena (sugerencias de cultivo, no exclusiones duras) | P |
| Ancho vs. clase o potencia: no hay tabla. El 37 pies se pensó para Clase VII (2015) | T / I |
| Molinete: se publica 1080 mm para todos los anchos, aunque el texto dice "optimizados para cada tamaño" | P (contradicción) |
| Transporte por ruta en Argentina: el cabezal (9,5 a 14,2 m de largo) siempre va en su carro, a lo largo. Normativa: Anexo LL del Decreto 779/95 y sus modificatorias. Según fragmentos de la Disposición Conjunta 1/2019, autopropulsadas hasta 3,60 m de ancho; el Anexo R fija 2,60 m para carretones agrícolas con carga. El carro Piersanti incluye *"Paragolpes con luces reglamentarias"*. Sin verificar el texto consolidado | T (https://www.argentina.gob.ar/normativa/nacional/322929/texto, https://www.argentina.gob.ar/normativa/nacional/305742/texto) / I |
| Opciones mutuamente excluyentes: NE. Inferencia: molinete orbital de serie vs. "molinete a levas" opcional (para la demo, tratarlos como alternativa); Schumacher vs. cardánica estándar | I |
| Gotcha en las fuentes: hidráulico vs. eléctrico para el ángulo de corte, y polietileno vs. polipropileno para la puntera | P (contradicciones) |

## 7. Precios

- **DF2140, nuevo, año 2025/2026** (T). Vendedor: EMT Maquinarias S.R.L., Cañada de Gómez (Santa Fe), en Agroads y Agrofy. Precio: **U$S 116.622 con 10% OFF; lista U$S 129.580**. Financiación "4 años / 10 cheques sin interés". Según un fragmento, el precio es **+ IVA**, sin confirmar. Fuentes: https://www.agroads.com.ar/detalle.asp?clasi=902776 y https://www.agrofy.com.ar/plataformas-draper-piersanti. Ambas dieron 403 al abrirlas, así que los datos vienen del buscador (consulta del 11/12/2026). La fecha exacta del aviso es NE.
- Reforma a lona Piersanti de 35 pies: U$S 85.500 con 10% OFF (T, fragmento de búsqueda del mismo vendedor). No es DF2100.
- Mascus DF2135, Hungría, 2026: precio no publicado (T).
- Piersanti no publica precios en su web (P: no aparecen). Menciona *"financiamiento de fábrica y nuestros convenios con bancos"* (home).

## 8. Marca

**Colores** (P: extraídos del CSS y de los píxeles del logo oficial):

| Color | Hex | Uso |
|---|---|---|
| Azul institucional | `#214D80` | Texto del logo y hoja azul, títulos H, fondos de sección e íconos sociales en el CSS. Variantes: `#1D4E81`, `#1E4D81`, `#204D80` |
| Rojo | `#DE0C1A` | Hoja roja del logo. En el CSS: `#E10B17`, `#E00B17` (top header) y `#E02B20` (menú activo, por defecto de Divi) |
| Celeste | `#39A2DB` | Hoja celeste del logo. CSS: `#39A4DD` (fondos de fila) |
| Texto | `#666` (body), `#333` | CSS |
| Folleto | negro carbono `#060606`–`#1F1E22` (fondo de fibra de carbono), azul `#224D82`, badges rojos "NUEVO" | P, PDF |
| Máquina (render) | gris claro, aprox. `#949999` / `#7D8487` / `#BEC0BE`; escudos gris muy oscuro a negro; detalles amarillos | I (muestreo de píxeles) |

**Tipografía:**
- Web: `body{font-family:Open Sans,Arial,sans-serif}` y títulos del slider `'Figtree',Helvetica,Arial,Lucida,sans-serif`, ambas de Google Fonts (P, CSS).
- Folleto: **Gotham** (Book, Medium, Bold, BoldItalic) y **Gotham Narrow** (Black, BlackItalic, MediumItalic), según `pdffonts`. Los títulos van en Gotham Narrow Black Italic, en mayúsculas inclinadas (P).

**Logo:**
- https://piersanti.com.ar/wp-content/uploads/2023/10/Piersanti_logo.png (PNG de 487×98: tres hojas roja, celeste y azul, más "PIERSANTI®" en itálica azul).
- Favicon: https://piersanti.com.ar/wp-content/uploads/2020/11/cropped-favico_piersanti-192x192.png
- SVG oficial: NE.

**Slogan:** *"Buenas Cosechas"* (y el hashtag #BuenasCosechas). En el folleto inglés: *"Successful Harvest"*. Tagline: *"Nuestro compromiso es maximizar la cosecha con innovación en sistemas de corte y recolección de cereal."* (P, home).

**Tono:** técnico-comercial, directo, con listas de beneficios ("Menores pérdidas por cabezal", "Ahorro de hasta un 20% de combustible", "Extensión de la jornada laboral hasta 3 horas"). Cercano al productor y al contratista (*"ingenieros a cielo abierto"*) y con orgullo de pyme argentina (40 años, fundada en 1986; primer draper argentino).

**Redes:**
- Facebook: https://business.facebook.com/PiersantiPlataformas
- Instagram: https://www.instagram.com/piersantiplataformas
- YouTube: https://www.youtube.com/@piersantiplataformas
- LinkedIn: https://www.linkedin.com/company/71347724/

## 9. Fotos y videos

**Videos oficiales en YouTube** (títulos verificados con oEmbed):
- https://www.youtube.com/watch?v=6QsmSuAWYpA — "Nueva plataforma draper flexible DF2100 Piersanti" (embebido en WEB-ES).
- https://www.youtube.com/watch?v=esJRBUTUnE8 — "Fernando Campanella de Agro Huangelén SRL," (testimonio, embebido en WEB-ES).
- https://www.youtube.com/watch?v=25ODEcc7zI4 — "DF2040 💪 Data Exprés con Luciano Piermattei" (generación anterior).
- Video autoalojado: https://piersanti.com.ar/wp-content/uploads/2025/10/Gopro-DF2100b.mp4 (toma GoPro en trabajo).

**Imágenes en WEB-ES:**
- Renders: `DF-2100-4.36-1-scaled-...png` (hero diagonal), `DF-2100-4.54.png`, `DF-2100-4.55.png`, `DF-2100-Correa-dentada.png`, `DF-2100-Patines.png`, `DF-2100-Transmision-Cardanica.png`, `WifiBox-4.png` (todas en /wp-content/uploads/2025/06 o /2025/10).
- Fotos reales: `/2025/08/draper-piersanti-df-2100-case_a.jpg` … `case_d-scaled.jpg`.

**Sobre los nombres "4.36, 4.44, 4.53, 4.54, 4.55" (I):** no son anchos. Los anchos reales del DF2100 van de 9,07 a 13,64 m, ninguno es de 4,xx m, y el DF1000 más chico (15 pies) mide unos 4,6 m. Además, en la web los archivos 4.36, 4.54 y 4.55 se usan como vistas distintas (diagonal, frente, etc.) del mismo modelo. Lo más probable es que sean números de render, cámara o versión.

**Lo que se ve en las fotos reales vs. los renders:**
- Render (P): estructura **gris claro**; escudos laterales gris oscuro o negro con panel **azul** con textura de puntos, hojas blancas y "PIERSANTI"; cilindros y cardanes **amarillos**; lonas **negras**; borde de barra de corte con tono cobre/naranja; molinete de **dos tramos** con púas grises y oscuras; palpador amarillo curvo.
- Foto real DF2145 en Case IH (P, case_a/c): estructura y molinete **gris pizarra oscuro** (azulado), bastante más oscuro que el render. Escudo lateral negro con el panel de calco en tono **rojo/bordó** en lugar de azul, lo que sugiere un calco que combina con el color de la cosechadora (I, no confirmado). Calco "DF2145" blanco en el brazo del molinete. Detalles amarillos.
- Foto real en PDF-ES p.3: cosechadora gris oscura con cabezal gris oscuro y panel **azul**.
- Lonas: negras en los renders y oscuras en las fotos.

**Medios y ferias:**
- Presentado en **AgroActiva 2025** (Maquinac 11/06/2025; Cadena 3 13/06/2025).
- Exhibido en **Agritechnica 2025**, Hannover, 9–15/11/2025 (Maquinac 29/10/2025; Agroads News; La Nación https://www.lanacion.com.ar/economia/campo/feria-la-maquinaria-agricola-argentina-se-lucira-en-europa-nid05112025).
- **Expoagro 2026**: Piersanti fue auspiciante, en su 40° aniversario (Maquinac 19/02/2026).
- **EIMA 2026**, Bolonia, 10–14/11/2026 (Maquinac 06/11/2026; Agroverdad, que dio 503 al leerla).
- Testimonio de un DF2140 de Bas Agro, Río Primero (Maquinac 29/12/2025, https://maquinac.com/2025/12/piersanti-empuja-el-paso-de-reformas-a-drapers-nuevos/).
- Instagram y Facebook: no los revisé en profundidad (requieren login). Quedan pendientes.

---

## Tabla final

| Dato | Valor | Fuente | Estado |
|---|---|---|---|
| Modelo principal | DF2100 ("solución PREMIUM", renovación de la DF-2000) | WEB-ES; Cadena 3 13/06/2025 | publicado / tercero |
| Lanzamiento | AgroActiva 2025 (4–7/06/2025) | Maquinac 11/06/2025 | tercero |
| Nomenclatura por ancho | DF21 + pies (DF2130…DF2145) | calco en foto (PDF-ES p.3, case_c.jpg); avisos | inferido |
| Anchos | 30, 35, 37, 40, 42, 45 pies | WEB-ES, PDF-ES, PDF-EN | publicado |
| Anchos (discrepancias) | 25 pies en WEB-EN; "43" en 2 notas de Maquinac | WEB-EN; Maquinac | publicado / tercero (probable error) |
| Largo de corte | 9070 / 10600 / 11200 / 12040 / 12725 / 13640 mm | PDF-ES p.5 | publicado |
| Largo total | 9540 / 11140 / 11740 / 12580 / 13275 / 14190 mm | PDF-ES p.5 | publicado |
| Ancho total (profundidad) | 2800 mm (todos) | PDF-ES p.5 | publicado |
| Peso | 3594 / 3898 / 4050 / 4286 / 4520 / 5000 kg | PDF-ES p.5 | publicado |
| Diámetro del molinete | 1080 mm, orbital | PDF-ES p.5 | publicado |
| Barra de corte | flexible y flotante; lonas fijas | PDF-ES | publicado |
| Transmisión principal | correa Gates Poly Chain GT Carbon | WEB-ES | publicado |
| Mando de cuchillas | cardánico con zafe; Schumacher opcional | WEB-ES | publicado |
| Ángulo de corte | desde la cabina, eléctrico (web/EN) o "hidráulico" (PDF-ES) | WEB-ES / PDF | publicado (contradictorio) |
| Copiado | Wi-Fi Box de serie; sensor de altura opcional | WEB-ES, PDF-ES | publicado |
| Ruedas de apoyo | serie en 40/42/45; opcionales en 30/35/37; con pulmones neumáticos | PDF-ES p.6, WEB-ES | publicado |
| Carro de transporte | propio, avantrén, ruedas duales, luces reglamentarias | WEB-ES | publicado |
| Opcionales | molinete a levas, púas de acero (arroz), sinfín transversal/legumbres, puntera abridora, cuchilla vertical 1,2 m (colza), sensor de altura, Schumacher | WEB-ES, PDF-ES | publicado |
| Clase de cosechadora | Clase 5 o superior | WEB-ES | publicado |
| Marcas compatibles | "Adaptable a todas las marcas" (máscara de preembocador) | WEB-ES | publicado |
| Marcas listadas | Claas, John Deere, Case IH, New Holland, Massey Ferguson, Fendt | Mascus (concesionario de Hungría) | tercero |
| Montaje real fotografiado | Case IH Axial-Flow ("Extreme") | case_a/c/d.jpg en WEB-ES | publicado |
| Tabla ancho × cosechadora | — | — | no encontrado |
| Lonas (ancho y velocidad), carrera de flexión, paso de cuchilla, diámetro del sinfín, HP, hidráulica | — | — | no encontrado |
| Ancho de transporte | — (aprox. 2,8 m por la profundidad del cabezal) | — | no encontrado / inferido |
| Precio | DF2140: U$S 129.580 de lista, U$S 116.622 con 10% OFF, probablemente + IVA | Agroads/Agrofy, EMT Maquinarias (fragmento de buscador, 11/12/2026) | tercero |
| Color azul | `#214D80` | logo PNG + CSS | publicado |
| Color rojo | `#DE0C1A` (logo) / `#E10B17` (CSS) | logo + CSS | publicado |
| Color celeste | `#39A2DB` / `#39A4DD` | logo + CSS | publicado |
| Tipografías | Web: Open Sans + Figtree; folleto: Gotham / Gotham Narrow Black Italic | CSS; pdffonts | publicado |
| Logo | https://piersanti.com.ar/wp-content/uploads/2023/10/Piersanti_logo.png (sin SVG) | web | publicado |
| Slogan | "Buenas Cosechas" / "Successful Harvest" | home, PDF | publicado |
| Video principal | youtube.com/watch?v=6QsmSuAWYpA | WEB-ES | publicado |
| Color real de la máquina | gris pizarra oscuro (foto) vs. gris claro (render); panel de calco azul o rojo según la unidad | fotos WEB-ES / PDF | publicado / inferido |
| Renders "4.36/4.54/4.55" | nombres de render o vista, no anchos | WEB-ES (nombres de archivo) | inferido |
