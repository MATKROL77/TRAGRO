# Auditoría visual 3D — Ronda 3 (cierre)

- **URL auditada:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327`
- **Fecha:** 24-12-2026.
- **Método:** caja negra sobre la URL pública. Chromium sin cabeza con render por software, una sola instancia a la vez. Viewport 1440×900 salvo donde se indica (390×844 y 844×390 con toque). Clics, toques y teclado reales para lo que se prueba; `__kz` solo para preparar estado y leer. No se envió el formulario de pedido. No se leyó el código de la app.
- **Volumen:** unas 910 capturas nuevas y 59 hojas de contacto en `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/r3/`. Miradas con los ojos: unas 630 capturas en 44 lecturas de imagen (hojas de contacto y primeros planos a tamaño real). Lo que no llegué a mirar está listado al final.
- **Consola:** 0 errores en todos los lotes.

Las rutas de captura de este informe son relativas a `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/`.

## Resumen

La versión cierra casi todo lo que quedaba abierto. De los 13 hallazgos visuales abiertos en la ronda 2: **11 arreglados, 1 parcial (V-019) y 1 cerrado por decisión (V-021)**. Los 8 hallazgos de paridad que son de imagen están arreglados. La regresión por muestreo salió limpia: 175 combinaciones al azar sin colisiones, las 7 cámaras en 3 modelos y 2 escenas, calidad baja y alta, celular vertical y apaisado.

Quedan **1 hallazgo MEDIA nuevo** (manchas negras bajo la lona en la cámara «Inside») y **3 BAJA** (uno heredado y dos nuevos de criterio).

## 1. Estado de los abiertos de la ronda 2 (visual)

| Id | Sev. R2 | Tema | Estado | Evidencia y nota |
|---|---|---|---|---|
| V-007 | MEDIA | Terrones del esparcidor como piedras de 0,5 m | **ARREGLADO** | Partículas chicas, del orden de pocos centímetros. Con rodillos salen de los batidores; con discos salen bajas, a la altura de los discos, hacia atrás y los costados. Los pocos terrones que se ven grandes son los que pasan cerca de la cámara. `r3/05-spread/_sheet-39-spreader.jpg`, `r3/05-spread/_sheet-39-discs.jpg`, `r3/01-seq/_sheet-D-39-spreader.jpg`. |
| V-008 | BAJA | «Steering axle» del TZP-39 no se veía en los ejes | **ARREGLADO** | Con la opción aparecen la unidad de centrado (caja con dos acumuladores) sobre el chasis delante del primer eje, y cilindros con barras en los ejes 1 y 3. Píxeles distintos con/sin opción: 46.179 en el eje 1 de cerca, 17.718 desde abajo, 9.880 bajo el centro, 3.029 en la cámara «Axles» del sitio. Nada flota ni atraviesa otra pieza en las 10 vistas; `collisions()` vacío también con suspensión hidráulica y con 650/55. Las ruedas siguen rectas (el equipo avanza en línea recta). `r3/02-product/_sheet-P1-direccion-39.jpg`, `r3/02-product/_sheet-P1-cerca.jpg`. |
| V-017 | BAJA | Restos de terminación (rejilla como vidrio, polvo en Studio, reverso de banda negro) | **ARREGLADO** | Rejilla de metal desplegado con trama visible; cubiertas negras limpias en «Studio» y con polvo solo en «Field»; cintas con goma texturada, tacos, rodillos de retorno y tambor de cabeza. `r3/02-product/_sheet-P3-rejilla.jpg`, `_sheet-P4-cubiertas-studio.jpg`, `_sheet-P5-cintas.jpg`, `_sheet-P5-cerca.jpg`. |
| V-019 | MEDIA | Con sinfín, el camión tapa el acoplado en la toma final | **PARCIAL** → queda BAJA | El camión sigue estacionando del lado de la cámara. En la toma final desde «Overview» tapa cerca de la mitad trasera del TZP-22, alrededor del 40 % en TZP-27, 27-3, 35 y 35-3, y alrededor del 30 % en TZP-39 y 46 (antes tapaba casi todo el TZP-22). Se ven siempre el tractor, el frente con el logo, la boca del sinfín y el grano cayendo. Con cargador de remolacha (TZP-27, 27-3 y 39) el camión queda detrás y no tapa nada. `r3/01-seq/_sheet-B-final.jpg`. Detalle abajo. |
| V-020 | MEDIA | En la tercera toma el acoplado quedaba chico y tras la tarjeta de precio | **ARREGLADO** | La toma amplia muestra el equipo entero, fuera de la tarjeta, en esparcidores, portón, cintas y cargador. `r3/01-seq/_sheet-A-39-spreader.jpg`, `_sheet-A-39-tailgate.jpg`, `_sheet-A-resto-seleccion.jpg`. |
| V-021 | BAJA | En la segunda toma el tractor quedaba cortado | **Cerrado por decisión** | La segunda toma ahora es el primer plano del empuje, que corta el tractor a propósito (decisión ya tomada). No se cuenta como defecto. `r3/01-seq/_sheet-A-39-tailgate.jpg`. |
| V-022 | BAJA | Al terminar de esparcir no se veía lo esparcido | **ARREGLADO** | La toma final desde «Overview» muestra la franja oscura a la derecha del equipo, con rodillos y con discos. `r3/06-followups/_sheet-F-franja-camaras.jpg` (columna 1), `r3/01-seq/_sheet-A-39-spreader.jpg`. |
| V-023 | BAJA | Franja de 10–12 m, igual con rodillos y discos | **ARREGLADO** | Medición por píxeles sobre vista alta (escala tomada del largo de la caja, error estimado ±10 %): rodillos, unos 18 m de ancho y 18,7 m de largo. Discos: 1,26 a 1,34 veces el ancho de rodillos en tres filas de dos vistas distintas, o sea unos 23–24 m. Coincide con lo publicado (18 y 24 m). `r3/05-spread/39-spreader__fin-franjaAlta.png`, `r3/05-spread/39-discs__fin-franjaDesdeAtras.png`, `r3/01-seq/_sheet-D-franja-cerca.jpg`. |
| V-024 | BAJA | Con cinta clamp la cota de alto no cambiaba | **ARREGLADO** | TZP-35, 39 y 46 con clamp muestran «H 3.71 m (est.)», igual al punto más alto que informa el sitio (3,71 m). Cargador en TZP-27: «H 4.86 m (est.)»; sinfín en TZP-39: «H 5.08 m (est.)». Todas las cotas con dos decimales. `r3/02-product/_sheet-P7-cotas.jpg`. |
| V-025 | BAJA | El cardán desaparecía al ocultar el tractor | **ARREGLADO** | Con el tractor oculto el cardán amarillo queda apoyado en su soporte sobre la lanza, en TZP-22, 27, 39 y 46; sin la opción no aparece. No flota ni atraviesa la lanza. `r3/02-product/_sheet-P2-cardan.jpg`. |
| V-026 | BAJA | En celular vertical la punta del sinfín quedaba bajo «Compare» | **ARREGLADO** | A 390×844 la punta del sinfín se ve entera debajo de la pastilla en TZP-39 y TZP-27. `r3/04-regress/_sheet-vertical.jpg`. |
| V-027 | BAJA | Camión de juguete, pila con aspecto de ripio, carga como bloque rígido | **ARREGLADO** | Camión con cabina, vidrios, parrilla, tanque, chasis, ruedas de ruta y caja con nervaduras que se llena. La remolacha que cae y la pila son el mismo material. Con portón la carga se desmorona en talud y forma la pila. `r3/01-seq/_sheet-C-camion-39-auger.jpg`, `_sheet-C-camion-22-auger.jpg`, `_sheet-E-39-tailgate.jpg`, `_sheet-E-46-clamp.jpg`. |
| V-028 | BAJA | Cámara «Inside» en penumbra con lona | **ARREGLADO** | Con lona el interior se ve claro: paredes, piso con juntas y pared corrediza legibles. Aparece un defecto nuevo en esa misma vista (V-029). `r3/02-product/_sheet-P6-interior.jpg`. |

## 2. Estado de los hallazgos de paridad que son de imagen

| Id | Sev. R2 | Tema | Estado | Evidencia |
|---|---|---|---|---|
| P-028 | MEDIA | La etapa de empuje se veía desde 26 m de altura | **ARREGLADO** | La etapa 1 es un primer plano desde unos 11–13 m, de adelante y arriba, en las 12 combinaciones medidas. `r3/01-seq/_sheet-A-39-tailgate.jpg`, `r3/01-seq/log.jsonl`. |
| P-029 | MEDIA | Camión receptor hecho de cajas | **ARREGLADO** | Ver V-027. `r3/01-seq/_sheet-C-camion-39-auger.jpg`. |
| P-030 | MEDIA | El equipo no se movía al esparcir | **ARREGLADO** | Avanza 18,00 m (valor leído del sitio) mientras esparce y deja la franja. El giro de las ruedas no lo pude comprobar en imagen fija. `r3/05-spread/_sheet-39-spreader.jpg`. |
| P-031 | MEDIA | Sin puntos de interés | **ARREGLADO** | Cinco puntos con tarjeta. Ver sección 3.11 y V-030. `r3/03-hotspots/_sheet-escritorio-cerca.jpg`, `_sheet-escritorio-tarjetas.jpg`, `_sheet-celular.jpg`. |
| P-032 | BAJA | Cielo con bloques, árboles lejanos borrosos | **ARREGLADO** | Cielo con nubes sin bloques en las cuatro direcciones; arboleda nítida. `r3/02-product/_sheet-P8-inicial-cielo.jpg`. |
| P-033 | BAJA | Misma leyenda para los seis equipos, sin cifras | **ARREGLADO** | Leyenda propia por equipo con cifras: «Ø 500 mm auger · 4.5 m unloading height · 6 t/min», «Spreading width up to 18 m · Tractor PTO 540 rpm», «Grazioli spreading discs · Driven by the tractor PTO», «900 mm conveyor · Clamps up to 3 m high · Hydraulic drive», «Conveyor with a 1.5 m nose · Loads trucks up to 4.5 m high». `r3/01-seq/_sheet-A-*.jpg`. |
| P-035 | BAJA | En celular la lista de cámaras no entraba | **ARREGLADO** | Lista en tres columnas; las siete opciones dentro de la pantalla en 390×844 y en 844×390 (posiciones leídas del DOM y toque real en «Inside»). `r3/04-regress/_sheet-vertical.jpg`, `_sheet-apaisado.jpg`. |
| P-036 | BAJA | La cámara «Inside» mostraba una caja lisa | **ARREGLADO** | Juntas de chapa, guías en el piso, pared corrediza con ventanas de malla y luz que entra por ellas. `r3/02-product/_sheet-P6-interior.jpg`. |
| P-037 | BAJA | Sin sombra en la vista inicial | **ARREGLADO** | La sombra del equipo cae hacia la cámara y se ve en la vista inicial de TZP-22, 39 y 46. `r3/02-product/P8-TZP-39__inicial-field.png`. |

P-034, P-038 y P-039 no son de imagen; no los evalué.

## 3. Lo nuevo, mirado de cerca

**3.1 Camión receptor.** Bien. Cabina blanca con parabrisas y ventanillas, parrilla, tanque, chasis, tres ejes con ruedas de ruta, paragolpes trasero con luces, caja gris con nervaduras que se va llenando. Mirado en órbita de 8 direcciones más vistas altas en TZP-39 y TZP-22 con sinfín. Con cargador queda detrás del acoplado y no tapa. Con sinfín tapa parte del acoplado en la toma final (V-019, parcial).

**3.2 Partículas y franja de los esparcidores.** Bien en tamaño, origen y ancho (ver V-007 y V-023). Queda una observación menor sobre la forma de la franja (V-031).

**3.3 Dirección forzada del TZP-39.** Bien. Cilindros, barras y unidad de centrado apoyados en sus piezas, sin flotar ni atravesar (ver V-008).

**3.4 Cardán en su soporte.** Bien (ver V-025).

**3.5 Rejilla de la plataforma, cubiertas en Studio, cintas.** Bien (ver V-017).

**3.6 Interior y cámara «Inside».** Sin lona, bien. Con lona, bien de luz, pero con manchas negras en los arcos (V-029, MEDIA).

**3.7 Pila de remolacha y talud del portón.** Bien. La remolacha cae en chorro desde la punta de la cinta y la pila crece donde cae; el talud del portón se desmorona y la pila queda al cerrar. `r3/01-seq/_sheet-E-39-tailgate.jpg`, `_sheet-E-46-clamp.jpg`.

**3.8 Primer plano del empuje.** Bien. Se ve la pared corrediza avanzar sobre la carga y luego el piso vacío con el cilindro; corta el tractor a propósito.

**3.9 Secuencia sin cortes.** Comprobado con clic real: arrastrar para girar y la rueda del mouse no la detienen (seguía en «playing» después de ambos). Clic real en «Cameras» → «Inside» y luego «Rear» en plena secuencia: siguió corriendo (tiempo 14,7 s → 18,3 s → fin) en TZP-39 esparcidor y TZP-27 sinfín. `r3/01-seq/_sheet-R-real.jpg`, `r3/06-followups/_sheet-S-camaras-en-secuencia.jpg`. Observación que no cuento como hallazgo: con «Inside» durante la etapa 2 la pared corrediza llega hasta la posición de la cámara y por unos segundos se la ve desde atrás.

**3.10 Cielo y sombra.** Bien (ver P-032 y P-037).

**3.11 Puntos de interés.** Bien. En escritorio y en celular los cuatro puntos visibles en la vista inicial caen sobre su pieza en los 7 modelos y con sinfín, clamp, discos, esparcidor con lona y cargador: «front wall» en el borde superior del frontal, «floor» en el borde inferior de la caja, «drawbar» en el enganche, «running gear» sobre las ruedas. Las tarjetas abren con clic y con toque, con el texto del modelo («3 axles…» / «2 axles…», tractor recomendado por modelo). El quinto punto («rear unit») aparece desde la cámara trasera y la superior, y su tarjeta nombra el equipo montado en los cinco equipos probados. El atajo `h` enciende y apaga. Queda una observación (V-030).

**3.12 Cotas.** Bien (ver V-024).

## 4. Regresión por muestreo

| Prueba | Resultado |
|---|---|
| Colisiones | 175 combinaciones al azar (20 a 36 por modelo, los 6 equipos, 82 con tractor, 76 con eje direccional): `collisions()` vacío en las 175, todas aplicadas. `r3/04-regress/colisiones.json`. |
| Cámaras | Las 7 cámaras por clic real en TZP-22 sinfín, TZP-35-3 discos con plataforma y TZP-46 clamp con suplementos y lona, en «Field» y «Studio» (42 vistas): todas encuadran el equipo. `r3/04-regress/_sheet-camaras.jpg`. |
| Calidad | «Low» y «High» en TZP-27 esparcidor y TZP-39 cargador con plataforma (26 vistas): sin diferencias que resten. `r3/04-regress/_sheet-calidad.jpg`. |
| Celular vertical 390×844 | Vista inicial de 4 configuraciones, menú de cámaras, «Inside», secuencia de esparcidor y de sinfín: correcto. `r3/04-regress/_sheet-vertical.jpg`. |
| Celular apaisado 844×390 | Lo mismo, con barra compacta: correcto. `r3/04-regress/_sheet-apaisado.jpg`. |

## 5. Hallazgos abiertos al cierre

| Id | Severidad | Tema | Reproducido en |
|---|---|---|---|
| V-029 | MEDIA | Manchas negras bajo la lona, sobre cada arco, en la cámara «Inside» | TZP-22, 27-3, 35, 35-3, 39 y 46; «Field» y «Studio»; calidad alta y baja |
| V-019 | BAJA (criterio) | Con sinfín el camión sigue tapando entre un tercio y la mitad del acoplado en la toma final | Los 7 modelos |
| V-030 | BAJA (criterio) | El punto «Interchangeable rear unit» no aparece en la vista inicial | Los 7 modelos, escritorio y celular |
| V-031 | BAJA (criterio) | La franja esparcida es un rectángulo de bordes rectos que empieza unos 4 m detrás del equipo y no entra en la cámara «Rear» | TZP-39 rodillos, TZP-39 discos, TZP-35 discos |

### V-029 — Manchas negras bajo la lona en la cámara «Inside» (MEDIA)

- **Pasos:** abrir la URL; elegir TZP-39; en el paso de cobertura elegir lona («guides» o «platform»); clic en «Cameras» → «Inside».
- **URL:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327`. **Viewport:** 1440×900.
- **Esperado:** el techo de lona liso, con los arcos a la vista.
- **Obtenido:** sobre cada arco se ven de tres a cinco manchas negras planas e irregulares, de bordes duros, a lo ancho del techo. Son más de veinte en la imagen y ocupan el tercio superior de la toma. Parecen roturas de la lona o un error de dibujo. Desde afuera la lona se ve bien, con sus correas negras; las manchas coinciden con la posición de esas correas.
- **Por qué MEDIA:** es una cámara propia del sitio con una opción de catálogo, y el techo es lo que domina la toma. No depende del render por software: se repite igual en calidad baja y alta y en las dos escenas.
- **Reproducciones:** TZP-39 con «guides» y con «platform», TZP-46 con suplementos, TZP-22 y TZP-27-3 en «Field» (lote 02); TZP-39 otra vez en «Field», en «Studio» y en calidad baja, y TZP-35 en «Studio» (lote 06); TZP-35-3 y TZP-46 en la regresión de cámaras.
- **Capturas:** `r3/02-product/_sheet-P6-lona-cerca.jpg`, `r3/06-followups/B-39-guides-high-field__inside.png`, `r3/06-followups/B-39-guides-high-studio__inside.png`, `r3/06-followups/B-39-guides-low-field__inside.png`, `r3/06-followups/_sheet-B-otros-modelos.jpg` (TZP-35, 35-3 y 46), `r3/04-regress/_sheet-camaras.jpg` (columna «inside», filas 3 a 6).
- **Para repetir:** `__kz.set({model:'TZP-39', cover:'guides'})` y `__kz.camera('inside')`, o `look([-3.3,4.3,-0.4],[1,2.3,0])`.

### V-019 — Con sinfín el camión todavía tapa parte del acoplado en la toma final (BAJA, criterio; parcial de la ronda 2)

- **Pasos:** elegir cualquier modelo con «Reloading auger»; clic en «See it in action»; esperar el final («Truck loaded»).
- **Viewport:** 1440×900, desde «Overview».
- **Esperado según la lista de cambios:** que el camión no tape el remolque en la toma final.
- **Obtenido:** el camión queda del lado de la cámara, junto a la parte trasera. Tapa cerca de la mitad trasera del TZP-22 (ruedas y base del sinfín incluidas), alrededor del 40 % en TZP-27, 27-3, 35 y 35-3, y alrededor del 30 % en TZP-39 y 46. Mejoró respecto de la ronda 2, donde el TZP-22 quedaba casi oculto.
- **Por qué BAJA:** el camión tiene que estar al lado para recibir el grano; el tractor, el frente del acoplado, la boca del sinfín y el grano cayendo se ven siempre. Es una cuestión de encuadre, no un error.
- **Capturas:** `r3/01-seq/_sheet-B-final.jpg`, `r3/01-seq/B-TZP-22-auger__t21_3.jpg`, `r3/04-regress/_sheet-vertical.jpg` (celular, TZP-22).
- **Para repetir:** `__kz.set({model:'TZP-22', rear_unit:'reloading_auger'})`, `__kz.camera('overview')`, `__kz.action.seek(21.3)`.

### V-030 — El punto «Interchangeable rear unit» no aparece en la vista inicial (BAJA, criterio)

- **Pasos:** abrir la URL; clic en «Key features» (en celular: `···` → interruptor).
- **Viewport:** 1440×900 y 390×844.
- **Esperado:** cinco puntos, o al menos el del equipo trasero cuando el equipo está a la vista.
- **Obtenido:** en la vista inicial se ven cuatro puntos. El del equipo trasero queda oculto en los 7 modelos (opacidad 0 leída del DOM), incluso con sinfín o cinta clamp, que se ven enteros en esa vista. Aparece al pasar a la cámara trasera o a la superior. Desde la cámara lateral solo se ven dos puntos.
- **Por qué BAJA:** el equipo intercambiable es el argumento principal del producto y su punto es el único que no se ofrece al entrar; se encuentra girando la vista.
- **Capturas:** `r3/03-hotspots/_sheet-escritorio-cerca.jpg` (12 configuraciones), `r3/03-hotspots/_sheet-celular.jpg`, `r3/06-followups/_sheet-A-rear-unit.jpg` (el punto visible desde atrás).
- **Para repetir:** `__kz.camera('overview')` con «Key features» encendido; `__kz.hotspots()` devuelve `rear_unit` con `hidden:true`.

### V-031 — Forma y posición de la franja esparcida (BAJA, criterio)

- **Pasos:** TZP-39 con esparcidor de rodillos o de discos; «See it in action» hasta «Spreading complete»; luego «Cameras» → «Rear», o girar hasta ver la franja desde arriba.
- **Viewport:** 1440×900.
- **Esperado:** una franja de bordes irregulares que empieza justo detrás de los batidores.
- **Obtenido:** la franja es un rectángulo con las esquinas cortadas a 45°, de lados rectos. Empieza unos 4 m detrás de la barra de luces, con suelo limpio en el medio. Desde la cámara «Rear» del sitio, al terminar, no entra en el cuadro: se ve el esparcidor sobre suelo limpio con el cartel «Spreading complete».
- **Por qué BAJA:** en la tercera toma de la secuencia y en la toma final desde «Overview» la franja se ve bien y en perspectiva la forma no molesta. Se nota solo al mirar desde arriba o al elegir «Rear» al final.
- **Capturas:** `r3/05-spread/39-spreader__fin-franjaAlta.png`, `r3/05-spread/39-discs__fin-franjaAlta.png`, `r3/06-followups/F-39-spreader-cam-rear.jpg`, `r3/06-followups/_sheet-F-franja-camaras.jpg`, `r3/01-seq/_sheet-R-real.jpg` (segunda imagen).
- **Para repetir:** `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'})`, `__kz.action.seek(21.3)`, `look([-14.8,80,0.1],[-14.8,0,0])` (el sitio la convierte en una vista oblicua desde 37,7 m) y `__kz.camera('rear')`.

## 6. Qué no se pudo probar o no llegué a mirar

- **Fluidez real de la secuencia y de la órbita.** El render por software va a pocos cuadros por segundo; no puedo opinar sobre saltos o tirones.
- **Calidad «auto» y sombras en una placa de video real.** Solo se probaron «low» y «high» forzadas, por software.
- **Gestos táctiles reales** (pellizco, arrastre con dedo) y pantalla completa en un teléfono físico.
- **Secuencia en «Studio»** y secuencia con la cámara «Drawbar»: no repetidas en esta ronda.
- **Puntos de interés en apaisado 844×390** y desde las cámaras «Drawbar» e «Inside»: no probados. En celular vertical se probaron la vista inicial de los 7 modelos y tres tarjetas.
- **Colisiones durante la secuencia** (piezas en movimiento): no muestreadas; las 175 combinaciones son en reposo.
- **320×568:** no repetido.
- **El atajo con mayúscula (`Shift+H`)** no cambió el estado en dos intentos; `h` sí. Lo dejo anotado para quien audite funcionalidad.
- **Hojas generadas y no miradas:** `r3/01-seq/_sheet-A-35-discs.jpg`, `_sheet-A-46-clamp.jpg`, `_sheet-C-camion-39-reloader.jpg`, `_sheet-D-22-spreader.jpg`, `_sheet-D-35-discs.jpg`, `_sheet-E-22-tailgate.jpg`, `_sheet-E-39-clamp.jpg`, `_sheet-E-27-reloader.jpg`; `r3/05-spread/_sheet-22-spreader.jpg`, `_sheet-35-discs.jpg` (de estas dos solo se usaron las mediciones por píxeles); `r3/06-followups/_sheet-B-lona-inside.jpg` (miré seis de sus imágenes a tamaño real).
- **Primer clic en «Studio» recién cargada la página:** en 3 de 3 intentos el primer clic no respondió dentro de 6 s y el segundo sí (`scripts/r3/r3-10-env.mjs`, `r3-11-studio-click.mjs`). Después, «Field» y «Studio» cambiaron bien con clic real. No puedo distinguir si es lentitud del render por software; conviene probarlo una vez en una máquina real.
- **Giro de las ruedas al avanzar** en la secuencia de esparcido: no verificado.
- **Capturas con nombre equivocado por un error mío de selector** (el botón de escena de campo es `data-env="site"`): `r3/06-followups/B-35-platform-high-field__*` y `B-39-none-high-field__inside.png` son en realidad «Studio». En `r3/04-regress/_sheet-camaras.jpg` las filas «field» 3 y 5 se pusieron con el gancho, por eso el botón de escena aparece en «Studio» aunque la escena sea campo; es un efecto de mi método, no del sitio. Con el selector correcto el cambio de escena por clic real funciona (`r3/06-followups/_sheet-G-field-studio.jpg`).
- En el lote de secuencia, las vistas cercanas del esparcidor a t = 12 y 17 s salieron mal apuntadas; se rehicieron bien en `r3/05-spread/` y las malas no se usaron como evidencia.

## 7. Scripts y registros

- Scripts: `/home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r3/` (`r3-00-probe` a `r3-11-studio-click`, `lib.mjs`, `common.mjs`, `run-chain.sh`, `run-chain2.sh`).
- Registros: `/home/user/tragro/kobzarenko-demo/auditoria/visual/notas/r3/` y los `log.jsonl` de cada carpeta de capturas.
