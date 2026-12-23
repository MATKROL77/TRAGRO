# Auditoría de paridad con las referencias — ronda 2

- **Demo auditada:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=7963232be7` (configurador 3D del semirremolque Kobzarenko ATLANT TZP, 7 modelos, inglés, EUR). En adelante **KZ**; `U` = esa URL.
- **Referencias (vara de calidad; solo se miran):** **Piersanti** (`https://piersanti-configurador.matiascolimodio.workers.dev`, configurador del cabezal draper DF2100; la vara principal, en adelante **pier**), configurador de semirremolques (**semi**) y fibo Collect (**fibo**).
- **Fecha:** 23/12/2026. **Método:** caja negra sobre los sitios publicados, Chromium con render por software (SwiftShader, sin GPU), un solo navegador a la vez, clics y toques reales. El gancho `window.__kz` se usó solo para preparar estado y leer. No se leyó el código de ninguna app.
- **Evidencia:** 246 archivos nuevos en `capturas/` con prefijo `r2-` o `r2c-` (`r2-<sitio>-<d|m|l>-<momento>.jpg`; d = 1440×900, m = 390×844, l = 844×390). Guiones en `scripts/r2-*`. Todas las rutas de este informe son relativas a `/home/user/tragro/kobzarenko-demo/auditoria/paridad/`. Todas las capturas citadas se abrieron y se miraron.
- **Formulario:** 0 envíos reales en KZ (de los 2 permitidos no se usó ninguno): los 5 `POST /api/quote` de la prueba se interceptaron. En las tres referencias no salió del navegador ningún pedido que no fuera GET (el guion los bloquea; el registro quedó vacío); no se envió ningún formulario ni se tocó "Guardar". Para recorrerlas se eligieron opciones y se probó "Ocultar precios": eso solo cambia el estado local de un navegador descartable.
- **Alcance real de la comparación:** pier se recorrió entera en escritorio y en celular vertical. De semi y fibo esta ronda solo se volvió a mirar la primera carga en escritorio y celular (siguen iguales a la ronda 1); sus celdas de la tabla salen de las capturas de la ronda 1. Ver sección 7.
- **Diferencias pedidas que no se reportan:** solo inglés, solo EUR, marca Kobzarenko, botón "Order", línea "Indicative price, excl. VAT". **Decisiones ya tomadas** (van como "decidido"): sin colores a elección, sin semáforo legal, sin selector de idioma o moneda, sin código para insertar.

## 1. Resumen

- **Verificaciones: 161** = 26 hallazgos de la ronda 1 comprobados + 57 filas de paridad + 78 requisitos del manual (secciones 2, 3 y 4).
- **Ronda 1 (26 hallazgos): 21 ARREGLADO · 2 PARCIAL (P-005, P-019) · 1 SIGUE (P-024, de criterio) · 2 pasaron a "decidido" (P-023, P-025).** Los 4 de severidad ALTA de la ronda 1 están arreglados.
- **Hallazgos abiertos en la ronda 2: 14 — 0 BLOQUEANTE · 1 ALTA · 4 MEDIA · 9 BAJA** (13 nuevos, P-027 a P-039, más P-019 que sigue parcial; 3 de los BAJA son de criterio).
- **Manual (78 requisitos):** 67 cumple · 4 parcial · 0 no cumple · 7 no verificable o no aplica. En la ronda 1 eran 56 / 9 / 5 / 8.

**Lectura corta.** La demo cambió de categoría. En interfaz y funciones ya está a la par de Piersanti y en varias cosas arriba: avisa lo que autoajusta, tiene atajos de teclado, deshacer al reiniciar, comparador más completo, calidad gráfica a elección, errores del pedido explicados, primera pantalla de celular con opciones a la vista, carga en la mitad del tiempo y pesa un tercio. El semirremolque y el tractor tienen ahora el mismo nivel de detalle que el cabezal de Piersanti, y el campo tiene más cosas que el de Piersanti.

Lo que todavía la separa de Piersanti está casi todo en **"See it in action"**, que es justo lo que Piersanti hace mejor: allá la máquina trabaja sin parar, avanza, se la puede mirar desde cualquier cámara y un cartel muestra cifras en vivo; acá es una película de 21 segundos con el equipo quieto, que se corta si uno elige una cámara y **salta al final si uno arrastra la vista**. Además, la etapa que muestra el diferencial del producto (la pared que empuja) se ve desde 26 m de altura, el camión que recibe la carga es de cajas y no hay puntos de interés sobre el equipo.

**Lo que está bien y conviene no romper:** resumen con número, fecha, tres vistas y PDF que coincide con la configuración; pedido con validación, un solo envío por doble clic, cuatro errores distintos y confirmación que reemplaza el formulario; avisos de 6 a 8 s con cierre, arriba del visor; menú general con Restart + Undo, Hide prices, atajos, créditos y privacidad; 7 cámaras; Studio con piso y sombra; secuencia que termina bien encuadrada; camión receptor y franja esparcida; link que reproduce selección y total y manda sobre lo guardado; segunda visita sin red completa; sin WebGL y pérdida de contexto resueltas; 320/360/390/412 px y celular apaisado sin desborde.

## 2. Comprobación de los hallazgos de la ronda 1

| Id | Sev. R1 | Qué era | Estado | Evidencia en la versión nueva |
|---|---|---|---|---|
| P-001 | ALTA | Semirremolque y tractor con poco detalle | **ARREGLADO** | Costillas, logo y rotulado "KOBZARENKO / ATLANT TZP-39", escalera, mangueras, pie de apoyo, indicador de nivel, cinta reflectiva, luces, neumáticos con inscripción; tractor con cabina, asiento, luces y baliza. `capturas/r2-kz-d-01-inicio.jpg`, `capturas/r2-kz-d-20-high-hitch.jpg`, `capturas/r2-kz-d-20-high-rear.jpg`, `capturas/r2-kz-d-05-paso4.jpg`. 76.892 triángulos en Low, 115.152 en High. Queda un vehículo nuevo por debajo: el camión receptor (P-029). |
| P-002 | ALTA | "Field" no parecía un campo | **ARREGLADO** | Rastrojo con huellas, galpón, silos, árboles sueltos, alambrados, fardos, camino. `capturas/r2-kz-d-01-inicio.jpg`, `capturas/r2-kz-d-21-zoom-out.jpg`. Residual: cielo y arboleda lejana borrosos (P-032). |
| P-003 | ALTA | Sin sombra; flotaba en Studio | **ARREGLADO** | Studio con piso claro y sombra bajo el equipo en Low y en High (`capturas/r2-kz-d-14-studio.jpg`, `capturas/r2-kz-d-20-high-studio.jpg`). Field: sombra de contacto en Low (`debug().contact` = `apoyo:v`), sombra proyectada en High y Medium (`shadows:true`, `map:2048` / `1024`). Nota de criterio en P-037. |
| P-004 | ALTA | Al terminar la secuencia el equipo quedaba cortado | **ARREGLADO** | 4 corridas completas: al terminar `frame().subject` = `[54,389,965,601]`, `[57,343,963,646]`, `[57,365,963,625]`, `[57,349,963,641]` en un visor de 1.020 px; preset `overview`. `capturas/r2-kz-d-16-accion-fin.jpg`, `capturas/r2-kz-d-16-auger-fin.jpg`, `capturas/r2-kz-d-16-beet-fin.jpg`, `capturas/r2-kz-d-16-spreader-fin.jpg`. |
| P-005 | MEDIA | Secuencia de lejos y desde arriba | **PARCIAL** | Ahora son 4 planos y 3 son cercanos (portón, descarga, lateral). El plano de la etapa 1 —la pared que empuja— sigue siendo aéreo: cámara a 26 m de altura, el conjunto ocupa 305×346 px (12 % del visor). Pasa a P-028. `capturas/r2-kz-d-16-accion-1.jpg`, `capturas/r2-kz-d-16-accion-3.jpg`. |
| P-006 | MEDIA | Sinfín y cargador descargaban al piso | **ARREGLADO** | Con sinfín y con cargador de remolacha entra un camión y la carga cae en su caja; los esparcidores dejan una franja. `capturas/r2-kz-d-16-auger-3.jpg`, `capturas/r2-kz-d-16-auger-4.jpg`, `capturas/r2-kz-d-16-beet-3.jpg`, `capturas/r2-kz-d-16-spreader-3.jpg`. |
| P-007 | MEDIA | Resumen sin número, fecha, vistas ni PDF | **ARREGLADO** | "CONFIGURATION NO. KZ-97NW82T", "23 December 2026", vistas Overview / Side / Rear (880×550), "Download PDF". El PDF (1 página, `capturas/r2-kz-descarga-kobzarenko-atlant-tzp-39-KZ-97NW82T.pdf`, vista en `capturas/r2-kz-pdf-pagina-1.png`) trae logo, número, fecha, las 3 vistas, datos clave, desglose y link; coincide con lo configurado (TZP-39 + Reloading auger €9.500 + Shaft set €1.200 = €66.200). `capturas/r2-kz-d-08-resumen.jpg`. |
| P-008 | MEDIA | Sin menú general, reinicio, ocultar precios ni atajos | **ARREGLADO** | Menú `···`: Restart configuration (R), Hide prices (P), Keyboard shortcuts (?), Credits, Privacy. Probado con teclas reales: `2` → cámara side, `6` → top, `→`/`←` → paso 2 / paso 1, `D` → cotas, `P` → "Price on request" (0 importes en tarjetas y resumen), `R` → base con aviso "Undo", `A` → reproduce, `F` → pantalla completa. Undo devuelve la configuración ("Your previous configuration is back."). `capturas/r2-kz-d-17-menu-general.jpg`, `capturas/r2-kz-d-19-atajos.jpg`, `capturas/r2-kz-d-17b-sin-precios.jpg`, `capturas/r2-kz-d-17e-restart.jpg`. |
| P-009 | MEDIA | Celular: ninguna opción en la primera pantalla | **ARREGLADO** | Visor de 304 px (36 %), fijo arriba al desplazar (`position: sticky`; con `scrollY` = 400 el lienzo sigue en y = 0). Sin desplazar se ven 2 tarjetas de modelo enteras y la tercera cortada. `capturas/r2-kz-m-01-inicio.jpg`, `capturas/r2-kz-m-01b-scroll-400.jpg`. |
| P-010 | MEDIA | Avisos de 1,5–2,5 s sobre la barra y texto ambiguo | **ARREGLADO** | "Shaft set added automatically: this rear unit is driven by the tractor PTO." visible unos 6 s; "Hydraulic suspension is not available for the ATLANT TZP-46. Switched to the standard suspension of this model." visible 8 s. Posición `[427,74]–[967,136]` (arriba del visor; la barra está en y = 826), con botón de cierre y copia en `aria-live`. `capturas/r2-kz-d-07-aviso-auger.jpg`, `capturas/r2-kz-d-07d-aviso-tzp46.jpg`, `capturas/r2-kz-m-07-toast.jpg`. |
| P-011 | MEDIA | 429 y 500 con el mismo mensaje | **ARREGLADO** | Respuestas simuladas: 400 "This configuration could not be read by the server…", 429 "Too many orders were sent from this connection. Please wait a minute…", 500 "Our server could not save your order. Please try again in a few minutes…", sin red "There is no connection. Check your network…". En todos conserva los datos. `capturas/r2-kz-d-09e-pedido-error-400.jpg`, `…-429.jpg`, `…-500.jpg`, `…-red.jpg`. Sigue sin confirmarse con el Worker real (0 envíos reales). |
| P-012 | MEDIA | Sin cámara superior ni interior | **ARREGLADO** | 7 presets: Overview, Side, Rear unit, Axles, Drawbar, Top, Inside. `capturas/r2-kz-d-13-camaras.jpg`, `capturas/r2-kz-d-13f-cam-top.jpg`, `capturas/r2-kz-d-13g-cam-inside.jpg`. Residuales: P-035 (en el celular no entran) y P-036 (la vista interior es pobre). |
| P-013 | BAJA | Sin red, sin cielo ni pasto | **ARREGLADO** | Caché con 26 entradas; recarga sin red: escena `ready`, 0 pedidos fallidos, cielo y campo completos. `capturas/r2c-kz-d-27-sin-red.jpg`. |
| P-014 | BAJA | Se alejaba hasta 110 m | **ARREGLADO** | Tope de la rueda a unos 35 m (`pose` `[23.48,7.62,-29.59,5.1,0.88,-0.18]`); el equipo sigue legible. `capturas/r2-kz-d-21-zoom-out.jpg`. |
| P-015 | BAJA | Éxito como una línea bajo el formulario | **ARREGLADO** | Pantalla propia: tilde, "Thank you, your order has been sent", "ORDER REFERENCE KZ-AUDIT-0002", número de configuración, "What happens next" en 3 pasos, Copy reference, Download PDF, Close. `capturas/r2-kz-d-09d-pedido-exito.jpg`. |
| P-016 | BAJA | Casilla nativa en el consentimiento | **ARREGLADO** | Tilde propio verde; la nativa quedó oculta (1×1 px) y el rótulo de 516×44 px es clickeable. `capturas/r2-kz-d-09e-pedido-error-429.jpg`. |
| P-017 | BAJA | Paso 2 tapado por la tarjeta; neumáticos pixelados en paso 4 | **ARREGLADO** | Paso 2: sujeto `[200,315,820,675]` dentro de la zona libre `[0,290,1020,699]`. Paso 4: neumáticos con dibujo e inscripción; de muy cerca la textura sigue algo blanda, no molesta. `capturas/r2-kz-d-03-paso2.jpg`, `capturas/r2-kz-d-05-paso4.jpg`. |
| P-018 | BAJA | "INDICATIVE PRICE" dos veces | **ARREGLADO** | El rótulo de la tarjeta y de la barra del celular es el modelo ("ATLANT TZP-39"). `capturas/r2-kz-d-01-inicio.jpg`, `capturas/r2-kz-m-01-inicio.jpg`. |
| P-019 | BAJA | Carga sin producto ni porcentaje | **PARCIAL** | Ahora: logo, silueta lineal del semirremolque, "Building your ATLANT TZP-39… 53 %" y la pista "Drag to rotate · Scroll or pinch to zoom". Falta lo que tienen pier y semi: una imagen del producto mientras carga. `capturas/r2-kz-d-load-1000.jpg` contra `capturas/r2-pier-d-load-1200.jpg`. |
| P-020 | BAJA | "Unloaded · 40 m³ load" | **ARREGLADO** | "Unloading complete · 40 m³". `capturas/r2-kz-d-16-accion-fin.jpg`. |
| P-021 | BAJA | Resumen sin lo incluido por grupo | **ARREGLADO** | "Included: Tyres: 560/60 R22.5 · Suspension: Leaf springs with reaction rods" en el modal y en el PDF. `capturas/r2-kz-d-08-resumen.jpg`. |
| P-022 | BAJA (criterio) | Compartir solo copiaba el link | **ARREGLADO** | Diálogo con número de configuración, link, "Copy link" y "Send by email". El código para insertar quedó como decidido. `capturas/r2-kz-d-11-compartir.jpg`, `capturas/r2c-kz-d-11b-copiado.jpg`. |
| P-023 | BAJA (criterio) | Sin semáforo de circulación | **DECIDIDO** | No se ofrece; no es hallazgo. |
| P-024 | BAJA (criterio) | Sin tercera escena ni extras del visor | **SIGUE** | Sigue Field / Studio, sin puntos de interés ni escena de ruta. Con Piersanti como vara pesa más: se reabre en P-030 (movimiento y ruta) y P-031 (puntos de interés). |
| P-025 | BAJA (criterio) | Sin personalizar color, logo, rotulado | **DECIDIDO** | No se ofrece; no es hallazgo. |
| P-026 | BAJA (criterio) | Sin nivel medio de calidad | **ARREGLADO** | Auto / Low / Medium / High; Medium probado (`tier: medium`, sombras, mapa 1024). `capturas/r2-kz-d-17-mas-visor.jpg`, `capturas/r2-kz-d-20-medium-inicio.jpg`. |

## 3. Tabla de paridad

Veredicto: **Paridad** · **Mejor** · **Por debajo** (con el hallazgo) · **Decidido** · **No comparable**. Las celdas de semi y fibo marcadas (R1) vienen de la ronda 1.

| # | Función o criterio | Piersanti | Semirremolques | fibo Collect | Kobzarenko | Veredicto |
|---|---|---|---|---|---|---|
| 1 | Primera carga: qué se ve | Imagen del producto + "Preparando tu DF2100… 100 %" | Imagen del producto + "Preparando tu equipo…" (R1) | Logo + "Loading 3D view…" + barra (R1) | Logo + silueta + "Building your ATLANT TZP-39… 53 %" + pista de uso; panel usable al instante | Paridad en lo que informa; sin imagen del producto (P-019) |
| 2 | Tiempo hasta escena lista (frío, escritorio, render por software) | 7,9–12,6 s (6 cargas) | 11,2 s | 10,0 s | 5,2–7,0 s (12 cargas; la primera del día 11,2 s) | Mejor |
| 3 | Peso transferido en frío | 2.948 KB (JS 755 KB) | 2.179 KB (R1) | 380 KB (R1) | 354 KB (JS 258 KB) + 905 KB diferidos (cielo 587 KB, 6 texturas 318 KB) | Mejor |
| 4 | Encabezado | Logo, nombre, Comparar A/B, Compartir, Menú | Logo, idioma, unidades, Comparar, Compartir, Más | Logo, título, bajada, chip, Share | Logo, título, bajada, chip "Concept demo", Share, `···` | Paridad (idioma y unidades: decidido) |
| 5 | Tarjeta de precio | Rótulo, monto, línea fija, 3 datos, Detalle del precio, Resumen, Enviar pedido | Precio con punto de semáforo | Monto, línea, 3 datos, 4 botones | Modelo, monto, línea, 3 datos, Price details, Save to compare, Summary, Order | Paridad |
| 6 | Detalle del precio | Se despliega dentro de la tarjeta: modelo, incluidos, total | Tabla en el resumen (R1) | Popover (R1) | Popover con base, extras, total y notas; hoja inferior en el celular | Paridad |
| 7 | Pasos | 5 | 6 | 6 | 5, con "Previous · n/5 · Next: paso" | Paridad |
| 8 | Tipos de control | Tarjetas de modelo con "desde" y "Recomendada", tarjetas radio con chip, 4 deslizadores | Deslizadores, 58 colores, logo propio (R1) | Contadores, rango, 6 colores (R1) | Tarjetas de modelo, radio con chip, filas sí/no | Decidido (colores); sin configuración recomendada (P-038, criterio) |
| 9 | Opción bloqueada con motivo | "Para este ancho hace falta una cosechadora de más potencia. Elegí un ancho menor o una cosechadora más grande." | Máximo legal explicado (R1) | Sí (R1) | Candado + "Not available for this model" | Paridad en la forma; pier explica mejor el porqué (P-039, criterio) |
| 10 | Aviso al autoajustar o recortar | Al cambiar de ancho el precio pasó de USD 129.580 a 105.380 sin ningún aviso | Notas en el paso (R1) | Recorta sin avisar (R1) | Aviso de 6–8 s arriba del visor, con cierre y `aria-live` | Mejor |
| 11 | Resumen | N.º PS-26-…, fecha, 3 vistas (3/4 delantero, Superior, Transporte), tabla, rendimiento, transporte, Copiar link, Comparar A/B, PDF, Enviar pedido | N.º, fecha, plazo, 3 vistas, validación legal, PDF (R1) | Sin número ni vistas (R1) | N.º KZ-…, fecha, 3 vistas (Overview, Side, Rear), datos clave, desglose por grupo con "Included", Copy summary, Share, Download PDF, Order | Paridad |
| 12 | PDF | Sí; no se llegó a ver ("Generando PDF…" no terminó en 9 s con render por software) | Sí (R1) | No | Sí: 1 página, coincide con la configuración | Paridad (contenido no comparado) |
| 13 | Pedido: qué muestra y qué pide | A la izquierda la configuración completa (plataforma, cosechadora, opciones, total); pide nombre y un teléfono o un email; lo demás opcional | N.º y precio, provincia, CUIT (R1) | Nombre, empresa, email, país, mensaje (R1) | Una línea ("ATLANT TZP-39 · Configuration no. … · Total …"); pide nombre, empresa, email y país | Por debajo de pier (P-034) |
| 14 | Pedido: validación | No se prueba | No se prueba | No se prueba | Mensaje por campo, foco al primero, email inválido detectado | KZ cumple |
| 15 | Pedido: éxito y errores | No se prueba | No se prueba | No se prueba | Confirmación propia con referencia y próximos pasos; 400 / 429 / 500 / sin red con texto distinto; 1 solo POST con doble clic | KZ cumple |
| 16 | Comparador | Tabla A/B con 6 filas, "Usar esta", Guardar como A / B | Tarjetas A/B (R1) | Current/A/B, diferencias, prearmados (R1) | Current/A/B con miniaturas, diferencia de precio, "Show differences only", renombrar, copiar link, 7 prearmados | Mejor |
| 17 | Compartir | Botón sin diálogo (no se vio confirmación); "Copiar link" en menú y resumen | Link, WhatsApp, código para insertar (R1) | Diálogo con link (R1) | Diálogo con n.º, link, Copy link, Send by email | Mejor que pier (insertar: decidido) |
| 18 | El link reproduce la configuración | `?cfg=` con un código ilegible | No probado | No probado | Query legible; ida y vuelta verificada (€62.600) | KZ cumple |
| 19 | Segunda pestaña | "Rendimiento": 4 deslizadores y resultados (ha/h, t/h, por jornada) | Datos técnicos + semáforo (R1) | Tabla ITEM / VALUE / STATUS (R1) | "Technical data" con estado de cada dato, descarga y equipo de serie | Paridad con fibo; sin calculadora (P-038, criterio); semáforo: decidido |
| 20 | Barra del visor | Cámaras, Estudio/Campo/Ruta, Ver cosechando, Cargar en el carro, Más, Captura, Pantalla completa | Cámaras, 3 escenas, acción, tractor, Más (R1) | Acción, Cameras, Site/Studio, Dimensions, Vehicle, `···`, captura, pantalla completa | Igual a fibo (Field/Studio, Tractor) | Paridad |
| 21 | Cámaras | 6 | 7 con teclas (R1) | Presets (R1) | 7 con teclas 1–7 | Paridad (P-035 en celular, P-036 la interior) |
| 22 | Escenas | Estudio, Campo, Ruta | Estudio, Exterior, Ruta | Site, Studio | Field, Studio | Paridad con fibo; sin ruta (P-030) |
| 23 | Escena de sitio | Trigo en pie y rastrojo; una cortina de árboles en la bruma | Silos y playón (R1) | Predio con galpones (R1) | Rastrojo con huellas, galpón, silos, árboles, alambrados, fardos | Paridad (más objetos que pier); cielo borroso (P-032) |
| 24 | Escena de estudio | Fondo claro, sombra nítida | Sombra suave (R1) | Losa (R1) | Piso claro con sombra | Paridad |
| 25 | Detalle del producto en 3D | Molinete con púas, lonas, barra de corte, protecciones, logo | Neumáticos, bulones, lona (R1) | Planta con muchas piezas (R1) | Costillas, rotulado, escalera, mangueras, pie, indicador de nivel, cinta, luces, cilindros | Paridad |
| 26 | Vehículo de escena | Cosechadora completa (cabina con asiento y volante); tractor en Ruta | Tractor de ruta (R1) | Camión realista (R1) | Tractor que cambia de tamaño con el modelo (largo dibujado 4,0 m con TZP-22, 4,65 m con TZP-39 y 4,98 m con TZP-46; el cuarto tamaño no se midió); camión receptor de cajas | Paridad en el tractor; por debajo en el camión (P-029) |
| 27 | Sombra sobre el piso | Nítida, siempre visible | Sí (R1) | Sí (R1) | Contacto en Low, proyectada en Medium y High; en la vista inicial cae detrás del equipo | Paridad (P-037, criterio) |
| 28 | Cotas | En "Más" y al cargar en el carro: Ancho, Alto, Largo con el carro | No en la barra (R1) | Dimensions (R1) | Dimensions: L, W, H, Body | Paridad |
| 29 | Puntos de interés sobre el producto | 5 "puntos técnicos" (Molinete orbital a leva, Lonas fijas y barra flexible, …) | Sí (R1) | No | No | Por debajo (P-031) |
| 30 | "Ver en acción": qué muestra | Cosecha continua: avanza, el cultivo entra, queda rastrojo; en Ruta viaja sobre su carro | Abre y cierra bocas (R1) | Secuencia con vehículo (R1) | 21,3 s en 4 planos: abre el portón, la pared empuja en 2 etapas, vuelve; camión receptor o franja esparcida | Paridad en credibilidad de la carga; el equipo no se mueve (P-030) |
| 31 | "Ver en acción": qué puede hacer el cliente | Sigue hasta "Detener"; se orbita y se cambia de cámara mientras trabaja | — | — | Arrastrar la salta al final; elegir una cámara la corta | Por debajo (P-027) |
| 32 | "Ver en acción": qué informa | Cartel con Velocidad, Capacidad, Cosecha por hora, Ancho de corte | — | — | Leyenda por etapa + 4 segmentos; el mismo texto para las 6 unidades traseras | Por debajo (P-033) |
| 33 | "Ver en acción": encuadre | Persigue de cerca | Cercano (R1) | Primer plano (R1) | 3 planos cercanos y la etapa 1 desde 26 m de altura | Por debajo en la etapa 1 (P-028) |
| 34 | Captura de imagen | Botón presente (no se descargó) | — | — | PNG `kobzarenko-tzp-TZP-39.png` + aviso "Image saved: …" | KZ cumple |
| 35 | Pantalla completa | Sí | Sí | Sí | Sí (queda tarjeta, barra y Compare) | Paridad |
| 36 | Menú "más" del visor | Cosechadora, Puntos técnicos, Cotas, Acercar al cambiar opciones (casillas nativas de 13 px) | Tractor, luces, puntos (R1) | Rotación, calidad, créditos | Rotación automática, calidad Auto/Low/Medium/High, créditos | Paridad |
| 37 | Menú general | Copiar link, Comparar A/B, Ocultar precios, Volver a la configuración inicial | + atajos (R1) | No | Restart (con Undo), Hide prices, Keyboard shortcuts, Credits, Privacy | Mejor |
| 38 | Atajos de teclado | "?" no abrió nada | Sí (R1) | No | 1–7, flechas, A/Espacio, D, T, E, F, P, R, ?, Esc | Mejor que pier |
| 39 | Ocultar precios | "Precio a consultar" | Sí (R1) | No | "Price on request"; sin importes en tarjetas, chips ni resumen | Paridad |
| 40 | Reiniciar | "Volver a la configuración inicial" | "Reiniciar demo" (R1) | Solo en el aviso | Con aviso y "Undo" unos 7 s | Mejor |
| 41 | Recordar la última configuración | Sí (`piersanti:last`) | — | Sí | Sí, con aviso y "Start new"; el link manda sobre lo guardado | Paridad |
| 42 | Comparador vacío | Muestra la opción A = actual con instrucción | — | 3 pasos (R1) | 3 pasos + "Save current configuration here" | Paridad |
| 43 | Sin WebGL / pérdida de contexto | No probado | No probado | No probado | Mensaje y panel usable; "Restoring 3D view…" y vuelve | KZ cumple |
| 44 | Celular: estructura | Visor fijo de 422 px (50 %), pestañas, pasos con nombre, barra con precio + Siguiente | Visor 304 px | Visor 473 px | Visor fijo de 304 px (36 %), pestañas, pasos, barra con precio + Next | Paridad con semi |
| 45 | Celular: primera pantalla | Título y una tarjeta cortada | 4 tarjetas | Ninguna | 2 tarjetas enteras y la tercera cortada | Mejor que pier y fibo |
| 46 | Celular: 320 / 360 / 412 px | No probado | No probado | No probado | `scrollWidth` = ancho en los tres; pasos y barra entran | KZ cumple |
| 47 | Celular apaisado (844×390) | No probado | No probado | No probado | Visor a la izquierda (490×343), panel a la derecha, barra de iconos | KZ cumple |
| 48 | Celular: lista de cámaras | Entran las 6 | — | — | No entran las 7: "Top" e "Inside" quedan fuera de la vista | Por debajo (P-035) |
| 49 | Textos y tono | Rioplatense, directo | Rioplatense | Inglés claro | Inglés claro, orientado al uso | Paridad |
| 50 | Presencia del 3D en el visor (escritorio) | Producto en el centro, unos 700×450 px de 922×842 | Llena el ancho | Llena el visor | 906×303 px de 1.020×839 (conjunto apaisado) | Paridad |
| 51 | Segunda visita sin red | No probado | No probado | Sin entorno (R1) | Abre completa | Mejor |
| 52 | Dirección inexistente | Responde 200 con la aplicación | — | — | 404 con "Page not found" y link al configurador (sin marca) | KZ cumple |
| 53 | Cabeceras de seguridad | No comparado | — | — | CSP, `nosniff`, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy | No comparable |
| 54 | Calidad gráfica a elección | No hay selector | — | Auto / Low / High | Auto / Low / Medium / High | Mejor |
| 55 | Fluidez | — | — | — | — | No comparable (render por software) |
| 56 | Colores, logo propio, rotulado | No | Sí | 6 colores | No | Decidido |
| 57 | Semáforo legal, idioma, moneda, código para insertar | No | Sí | No | No | Decidido |

## 4. Hallazgos

Formato: id · severidad · pasos · URL · viewport · esperado / obtenido · captura · cómo repetir. Todos reproducidos al menos 2 veces.

| Id | Severidad | Hallazgo |
|---|---|---|
| P-027 | ALTA | "See it in action" no se puede mirar con libertad: arrastrar la vista la salta al final y elegir una cámara la corta |
| P-028 | MEDIA | La etapa que muestra la pared que empuja se ve desde 26 m de altura |
| P-029 | MEDIA | El camión receptor es de cajas, muy por debajo del tractor y del semirremolque |
| P-030 | MEDIA | El equipo nunca se mueve: el esparcidor esparce estacionado y no hay traslado |
| P-031 | MEDIA | No hay puntos de interés sobre el producto |
| P-019 | BAJA | (viene de la ronda 1, parcial) La carga no muestra una imagen del producto |
| P-032 | BAJA | Cielo borroso y con bloques, arboleda lejana desenfocada |
| P-033 | BAJA | La leyenda de la secuencia es la misma para las 6 unidades traseras y no da cifras |
| P-034 | BAJA | El pedido no muestra la configuración completa y pide más datos obligatorios que Piersanti |
| P-035 | BAJA | En el celular la lista de cámaras no entra: "Top" e "Inside" quedan ocultas |
| P-036 | BAJA | La cámara "Inside" muestra una caja lisa |
| P-037 | BAJA (criterio) | En la vista inicial no se ve la sombra del equipo |
| P-038 | BAJA (criterio) | Sin calculadora de rendimiento ni configuración recomendada |
| P-039 | BAJA (criterio) | La opción bloqueada no dice por qué ni qué hacer |

### ALTA

**P-027 · ALTA · "See it in action" no se puede mirar con libertad: arrastrar la vista la salta al final y elegir una cámara la corta**
- Pasos: (a) abrir `U`, clic en "See it in action", esperar 3–4 s y arrastrar el 3D con el mouse (de `[500,500]` a `[650,520]`). (b) Volver a reproducir, esperar 5 s y elegir Cameras → Inside (o Top, o la tecla `3`).
- URL: `U`. Viewport: 1440×900.
- Esperado (Piersanti): la máquina sigue trabajando mientras uno gira la vista o cambia de cámara; se detiene con "Detener". Capturas `capturas/r2-pier-d-13b-cam-lateral-campo.jpg`, `capturas/r2-pier-d-13c-cam-superior-campo.jpg`, `capturas/r2-pier-d-13d-cam-lonas-campo.jpg`, `capturas/r2-pier-d-13f-cam-frente-campo.jpg` (cuatro cámaras distintas, todas con la cosecha en marcha).
- Obtenido: (a) al arrastrar, el tiempo de la secuencia pasa de 5,3 s a 20,3 s en menos de 2 s y enseguida queda en "Unloading complete": la descarga no se ve. La cámara queda donde la dejó el arrastre, con el tractor fuera de cuadro. La rueda del mouse no produce el salto (5,0 → 9,0 → 11,6 s, normal). (b) Al elegir una cámara la secuencia se detiene y vuelve a cero (`action.state` = `idle`, `time` = 0). Resultado: no hay forma de ver el empuje desde la cámara "Inside", que es donde mejor se entendería.
- Capturas: `capturas/r2-kz-d-16-accion-drag-b.jpg`, `capturas/r2-kz-d-16-accion-drag.jpg`, `capturas/r2-kz-d-16-accion-drag-c.jpg`, `capturas/r2-kz-d-16-accion-cam-inside.jpg`.
- Repetir: `__kz.action.play()`, a los 4 s arrastrar con el mouse y leer `__kz.action.time`.
- Reproducido: (a) 4 veces en 3 cargas distintas (tiempo de la secuencia antes → después del arrastre: 4 → 20,0 s; 5,3 → 20,3 s; 4,1 → 19,3 s; 7,0 → 21,3 s); un clic sin arrastrar no la altera (4,8 → 6,4 → 8,5 s). (b) 3 veces (Inside, Top, tecla `3`). Límite del entorno: no se puede saber en caja negra si el salto es un error o una decisión ("si el cliente toca, se termina"); en los dos casos el cliente pierde la secuencia con el gesto más natural. Conviene confirmarlo en un equipo con GPU.

### MEDIA

**P-028 · MEDIA · La etapa que muestra la pared que empuja se ve desde 26 m de altura**
- Pasos: abrir `U`, "See it in action", mirar entre los segundos 4 y 10 ("Stage 1: front wall and floor push the load").
- URL: `U` (igual con `U&rear_unit=reloading_auger&shaft_set=1`, `U&rear_unit=beet_reloader`, `U&rear_unit=manure_spreader_discs&shaft_set=1`). Viewport: 1440×900 y 390×844.
- Esperado: que el diferencial del producto —descarga por empuje, sin volcar— se vea de cerca, como el "Detalle de las lonas" de Piersanti con el cultivo pasando (`capturas/r2-pier-d-13d-cam-lonas-campo.jpg`).
- Obtenido: plano cenital, `pose` `[17.9,26,-10.9,0.7,1.9,-0.1]`. El conjunto ocupa 305×346 px de un visor de 1.020×839 (12 % del área), en diagonal, con la tarjeta de precio arriba a la izquierda y el resto en rastrojo. En el celular, 128×144 px de 390×304. Se distingue el piso que queda al descubierto, no la pared ni el cilindro.
- Capturas: `capturas/r2-kz-d-16-accion-1.jpg`, `capturas/r2-kz-d-16-accion-2.jpg`, `capturas/r2-kz-d-16-auger-1.jpg`, `capturas/r2-kz-m-16-accion-a.jpg`.
- Repetir: `__kz.action.play(); __kz.action.seek(7)` o `__kz.look([17.6,25.7,-10.7],[0.7,1.9,-0.1])`.
- Reproducido: 5 corridas (4 unidades traseras) en escritorio y 1 en celular. Es lo que queda de P-005.

**P-029 · MEDIA · El camión receptor es de cajas, muy por debajo del tractor y del semirremolque**
- Pasos: paso 2, elegir "Reloading auger" (o "Beet reloader"), "See it in action", mirar desde el segundo 9.
- URL: `U&rear_unit=reloading_auger&shaft_set=1` · `U&rear_unit=beet_reloader`. Viewport: 1440×900.
- Esperado (manual §3: vehículo de escena "al nivel del resto: ruedas reales, vidrios con reflejo, interior"; fibo usa un camión realista, `capturas/r2-fibo-d-01-inicio.jpg`).
- Obtenido: cabina blanca de prismas con aristas vivas y ventanas planas oscuras, ruedas de disco sin dibujo ni llanta, tanque cilíndrico, caja gris lisa. Al lado del tractor (cabina con asiento, luces, guardabarros curvos) y del semirremolque parece un juguete, y es lo que queda en pantalla al final de la secuencia.
- Capturas: `capturas/r2-kz-recorte-camion.jpg`, `capturas/r2-kz-d-16-auger-4.jpg`, `capturas/r2-kz-d-16-auger-5.jpg`, `capturas/r2-kz-d-16-beet-3.jpg`, `capturas/r2-kz-d-16-beet-fin.jpg`.
- Repetir: `__kz.set({rear_unit:'reloading_auger'}); __kz.action.play(); __kz.action.seek(17)` o `__kz.look([-18.1,13.8,-13.3],[-5.2,1.7,-3])`.
- Reproducido: 2 corridas (sinfín y cargador) más la de celular (`capturas/r2-kz-m-16-accion-fin.jpg`).

**P-030 · MEDIA · El equipo nunca se mueve: el esparcidor esparce estacionado y no hay traslado**
- Pasos: paso 2, elegir "Manure spreading unit with Grazioli discs" (o "Manure spreading unit"), "See it in action".
- URL: `U&rear_unit=manure_spreader_discs&shaft_set=1` · `U&rear_unit=manure_spreader&shaft_set=1`. Viewport: 1440×900.
- Esperado: un esparcidor trabaja andando y deja una franja a lo largo; así lo muestra Piersanti con su máquina, que avanza por el lote (`capturas/r2-pier-d-16-accion-5.jpg`, `capturas/r2-pier-d-14-campo.jpg`) y además viaja por la ruta sobre su carro (`capturas/r2-pier-d-14b-ruta.jpg`). Manual §3: "lo que se mueve en See it in action se mueve como en la realidad".
- Obtenido: tractor y semirremolque quedan clavados en el mismo lugar los 21 s (`plan().tractor` constante `[7.67,12.32,3.2]`); el abono sale y forma una mancha en abanico detrás del equipo parado. Las ruedas no giran en ninguna de las 6 unidades. Tampoco hay una escena o un modo donde el semirremolque circule (sigue Field / Studio).
- Capturas: `capturas/r2-kz-d-16-spreader-3.jpg`, `capturas/r2-kz-d-16-spreader-4.jpg`, `capturas/r2-kz-d-16-spreader2-12s.jpg`.
- Repetir: `__kz.set({rear_unit:'manure_spreader_discs'}); __kz.action.play(); __kz.action.seek(13)`.
- Reproducido: 2 corridas (discos y esparcidor simple). Reabre la parte de P-024 que seguía pendiente.

**P-031 · MEDIA · No hay puntos de interés sobre el producto**
- Pasos: abrir `U` y buscar marcas sobre el 3D, en "···" del visor y en "Cameras".
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado (Piersanti): 5 puntos tocables sobre el equipo —"Molinete orbital a leva", "Lonas fijas y barra flexible", "Barra de corte flexible y flotante", "Preembocador con máscara adaptable", "Ruedas de apoyo"— que se prenden y apagan con "Puntos técnicos". Semirremolques también los tiene. `capturas/r2-pier-d-06-paso5.jpg`, `capturas/r2-pier-d-17-mas-visor.jpg`.
- Obtenido: ninguna marca. Lo que distingue al ATLANT (pared frontal deslizante, piso en dos partes, lanza hidráulica, frenos WABCO, unidad trasera intercambiable) solo aparece como texto en "Technical data"; en el 3D el cliente tiene que adivinarlo.
- Capturas: `capturas/r2-kz-d-01-inicio.jpg`, `capturas/r2-kz-d-17-mas-visor.jpg`.
- Reproducido: escritorio y celular. Límite: en pier se vieron los 5 puntos y sus nombres, pero no se logró abrir su ficha en este entorno (ver sección 7).

### BAJA

**P-019 · BAJA · (parcial, viene de la ronda 1) La carga no muestra una imagen del producto**
- Ver la fila de la sección 2. `capturas/r2-kz-d-load-1000.jpg` contra `capturas/r2-pier-d-load-1200.jpg`. Reproducido en 2 cargas en frío.

**P-032 · BAJA · Cielo borroso y con bloques, arboleda lejana desenfocada**
- Pasos: abrir `U` y mirar el cielo arriba a la derecha. Repetir con ··· → High.
- URL: `U`. Viewport: 1440×900.
- Esperado: un cielo nítido como fondo (manual §3); en Piersanti el fondo es un degradado limpio con bruma.
- Obtenido: las nubes se ven con bloques de compresión y bordes escalonados; es igual en Low y en High forzado. La línea de árboles del horizonte está desenfocada y los árboles cercanos tienen el contorno dentado. El equipo y el piso se ven nítidos, por eso el fondo desentona.
- Capturas: `capturas/r2-kz-recorte-cielo-low-high.jpg` (arriba Low, abajo High, ampliado al 200 %), `capturas/r2-kz-d-01-inicio.jpg`, `capturas/r2-kz-d-20-high-inicio.jpg`.
- Repetir: `__kz.look([16.9,5.2,-19.06],[5.1,0.88,-0.18])`.
- Reproducido: todas las cargas, Low, Medium y High. No depende de la GPU: el archivo del cielo es el mismo.

**P-033 · BAJA · La leyenda de la secuencia es la misma para las 6 unidades traseras y no da cifras**
- Pasos: reproducir la secuencia con "Standard tailgate", "Reloading auger", "Beet reloader" y "Manure spreading unit with Grazioli discs" y leer la leyenda.
- URL: `U` y las tres variantes de P-028. Viewport: 1440×900.
- Esperado (Piersanti): un cartel con datos del trabajo ("Velocidad 7,0 km/h · Capacidad 5,9 ha/h · Cosecha por hora 20,6 t/h · Ancho de corte 12,04 m"). Acá hay datos publicados para usar: 6 t/min y 4,5 m de altura del sinfín, 18 m de ancho de esparcido, camiones de hasta 4,5 m.
- Obtenido: siempre "Opening the rear gate · 40 m³" → "Stage 1: front wall and floor push the load" → "Stage 2: front wall pushes to the rear" → "Front wall and floor return" → "Unloading complete · 40 m³". Con esparcidor o sinfín no hay portón que abrir y nada dice que se está cargando un camión o esparciendo.
- Capturas: `capturas/r2-kz-d-16-auger-3.jpg`, `capturas/r2-kz-d-16-spreader-3.jpg`; comparar con `capturas/r2-pier-d-14-campo.jpg`.
- Reproducido: 5 corridas.

**P-034 · BAJA · El pedido no muestra la configuración completa y pide más datos obligatorios que Piersanti**
- Pasos: clic en "Order".
- URL: `U&rear_unit=reloading_auger&shaft_set=1`. Viewport: 1440×900 y 390×844.
- Esperado (Piersanti, `capturas/r2-pier-d-09-pedido.jpg`): al lado del formulario, la lista completa de lo que se pide con su total ("Revisá tu DF2100 y dejanos tus datos"), y como obligatorio solo el nombre y un teléfono o un email.
- Obtenido: una línea ("Your configuration: ATLANT TZP-39 · Configuration no. KZ-97NW82T · Total €66,200 · Indicative price, excl. VAT") sin la unidad trasera ni los extras; obligatorios nombre, empresa, email y país. Un cliente que entra directo por "Order" firma sin ver qué eligió.
- Capturas: `capturas/r2-kz-d-09-pedido.jpg`, `capturas/r2-kz-m-09-pedido.jpg`, `capturas/r2-kz-d-09b-pedido-validacion.jpg`.
- Reproducido: escritorio y celular. Qué campos son obligatorios es criterio del negocio.

**P-035 · BAJA · En el celular la lista de cámaras no entra: "Top" e "Inside" quedan ocultas**
- Pasos: en 390×844 (o apaisado 844×390) tocar el botón de cámaras.
- URL: `U`. Viewport: 390×844 y 844×390.
- Esperado: ver las 7 cámaras, como en Piersanti se ven las 6 (`capturas/r2-pier-m-13-camaras.jpg`).
- Obtenido: la lista se abre dentro del visor de 304 px y muestra Overview, Side, Rear unit, Axles y "Drawbar" cortada a la mitad; en apaisado llega hasta "Top" cortada. "Top" e "Inside" —las dos nuevas— existen (se llega desplazando la lista) pero nada indica que hay más.
- Capturas: `capturas/r2-kz-m-13-camaras.jpg`, `capturas/r2-kz-l-13-camaras.jpg`.
- Reproducido: 2 orientaciones.

**P-036 · BAJA · La cámara "Inside" muestra una caja lisa**
- Pasos: Cameras → Inside (Low y High).
- URL: `U`. Viewport: 1440×900.
- Esperado: que la vista interior venda el mecanismo: pared frontal con su estructura y cilindro, piso en dos partes, guías.
- Obtenido: dos paredes verdes planas, piso gris con textura estirada y, al fondo, la pared frontal como un panel oscuro con dos rejillas. Sin la secuencia (P-027) no se entiende qué se está mirando.
- Capturas: `capturas/r2-kz-d-13g-cam-inside.jpg`, `capturas/r2-kz-d-20-high-inside.jpg`, `capturas/r2-kz-m-13g-cam-inside.jpg`.
- Repetir: `__kz.look([-2,3.02,-0.45],[3.2,2.27,0])`.
- Reproducido: Low, High y celular.

**P-037 · BAJA (criterio) · En la vista inicial no se ve la sombra del equipo**
- Pasos: abrir `U` (Field, cámara general) y mirar el piso delante del equipo; repetir en High.
- URL: `U`. Viewport: 1440×900.
- Esperado: una sombra visible que asiente el equipo, como la de Piersanti en su vista inicial (`capturas/r2-pier-d-01-inicio.jpg`).
- Obtenido: el sol queda detrás de la cámara (`sun:-13.3,59.6,-51.7`, cámara en z = −19): la sombra cae del otro lado y el costado visible queda iluminado parejo. En Studio y desde otras cámaras sí se ve.
- Capturas: `capturas/r2-kz-d-20-high-inicio.jpg`, `capturas/r2-kz-d-01-inicio.jpg`; se ve en `capturas/r2-kz-d-20-high-studio.jpg`.
- Reproducido: Low, Medium y High. Es criterio de iluminación.

**P-038 · BAJA (criterio) · Sin calculadora de rendimiento ni configuración recomendada**
- Pasos: recorrer las pestañas y las tarjetas de modelo.
- URL: `U`. Viewport: 1440×900.
- Esperado (Piersanti): pestaña "Rendimiento" donde el cliente mueve velocidad, eficiencia, horas y rinde y ve hectáreas y toneladas por hora y por jornada (`capturas/r2-pier-d-12-rendimiento.jpg`); y en cada modelo, "Recomendada: USD …" además del "desde".
- Obtenido: "Technical data" es una tabla; las tarjetas solo dicen "from €…". Un equivalente posible sin inventar datos del fabricante: viajes y toneladas por hora según distancia y carga que pone el cliente.
- Capturas: `capturas/r2-kz-d-12-tecnicos.jpg`, `capturas/r2-kz-d-01-inicio.jpg`.

**P-039 · BAJA (criterio) · La opción bloqueada no dice por qué ni qué hacer**
- Pasos: paso 4 con el TZP-39; mirar "710/50 R26.5" y "850/40 R26.5".
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado (Piersanti): "Para este ancho hace falta una cosechadora de más potencia. Elegí un ancho menor o una cosechadora más grande." (`capturas/r2-pier-d-03-paso2.jpg`).
- Obtenido: candado y "Not available for this model", sin decir en qué modelos sí está.
- Capturas: `capturas/r2-kz-d-05-paso4.jpg`, `capturas/r2-kz-m-05-paso4.jpg`.

**Observaciones sin número.** La descarga en "High" y "Medium" no se guarda sola: la preferencia queda en `kobzarenko-tzp-quality`, correcto. El montón de la descarga es un domo liso de borde duro (`capturas/r2-kz-d-16-accion-3.jpg`): cumple, se ve artificial de cerca. La página 404 no lleva logo ni tipografía de la marca. Justo después de "ready" el contador de cuadros pasó de 3 a 8 en 5 s (texturas diferidas entrando). En la carga del pedido viaja `userAgent` junto con el contacto: es tema de la auditoría funcional. La cabecera `Strict-Transport-Security` no apareció en la respuesta de la página.

## 5. Lista de control del manual (secciones 2, 3 y 4) sobre Kobzarenko

C = cumple · P = parcial · N = no cumple · NV = no verificable en caja negra, en este contenedor, o no aplica al producto. "(R1)" = no se volvió a medir en esta ronda; vale lo de la ronda 1.

### Sección 2 — Escritorio

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 1 | Encabezado fino: logo, nombre, bajada, chip "demo", Share | C | `capturas/r2-kz-d-01-inicio.jpg` |
| 2 | Visor 3D a la izquierda a todo el alto | C | Lienzo `[0,61,1020,839]` |
| 3 | Tarjeta flotante: rótulo, monto, flecha para plegar | C | `capturas/r2-kz-d-02b-tarjeta-plegada.jpg` |
| 4 | Línea fija bajo el monto | C | "Indicative price, excl. VAT" |
| 5 | 3 datos clave del modelo | C | Payload / Volume / Tractor; cambian con el modelo (`capturas/r2-kz-d-22-tzp22.jpg`, `capturas/r2-kz-d-22-tzp46.jpg`) |
| 6 | Price details, Save to compare, Summary y botón principal | C | `capturas/r2-kz-d-02-precio-detalle.jpg` |
| 7 | Barra del visor en una fila que se compacta | C | 1440, 844, 412, 390, 360 y 320 px |
| 8 | "See it in action" | C | `capturas/r2-kz-d-16-accion-0.jpg` (ver P-027, P-028) |
| 9 | Cameras con presets | C | 7 presets (`capturas/r2-kz-d-13-camaras.jpg`) |
| 10 | Escena sitio / estudio | C | Field / Studio |
| 11 | Dimensions | C | "L 11.6 m · W 2.7 m · H 3.57 m · Body 9.6 m" (`capturas/r2-kz-d-15-cotas.jpg`) |
| 12 | Vehículo o accesorio | C | Tractor (`capturas/r2-kz-d-15b-sin-tractor.jpg`) |
| 13 | Menú ··· con rotación, calidad y créditos | C | `capturas/r2-kz-d-17-mas-visor.jpg`; con la rotación activada la pose pasó de `[17.15,…,-18.9]` a `[17.94,…,-18.37]` en 4 s |
| 14 | Captura PNG | C | `capturas/r2-kz-descarga-kobzarenko-tzp-TZP-46.png` + aviso "Image saved" |
| 15 | Pantalla completa | C | `capturas/r2-kz-d-18-pantalla-completa.jpg` |
| 16 | Compare flotante con guardadas, prearmados, diferencias y "Select this model" | C | `capturas/r2-kz-d-10c-comparar-2.jpg`, `capturas/r2-kz-d-10d-prearmados.jpg` |
| 17 | Pestañas Configure / Technical data | C | `capturas/r2-kz-d-12-tecnicos.jpg` |
| 18 | Pasos numerados con título y bajada | C | `capturas/r2-kz-d-03-paso2.jpg` |
| 19 | Pie Previous · n/N · Next: paso; en el último, el botón principal | C | `capturas/r2-kz-d-06-paso5.jpg` |
| 20 | La cámara va al preset de lo que se edita | C | `frame().preset` = rear / side / axles / overview en los pasos 2 a 5 |
| 21 | Pie con nota de demo, privacidad y créditos | C | Créditos y privacidad también en el menú (`capturas/r2-kz-d-17g-creditos.jpg`, `capturas/r2-kz-d-17h-privacidad.jpg`) |

### Sección 2 — Celular

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 22 | Visor arriba, barra sobre el lienzo, opciones abajo | C | `capturas/r2-kz-m-01-inicio.jpg` |
| 23 | Barra inferior con precio, línea fija y botón | C | "Next" y, en el paso 5, "Order" (`capturas/r2-kz-m-06-paso5.jpg`) |
| 24 | Tocar el precio abre el desglose como hoja inferior | C | `capturas/r2-kz-m-02-precio-hoja.jpg` |
| 25 | 320 / 360 / 390 / 412 px sin desborde | C | `scrollWidth` = ancho en los 4; `capturas/r2c-kz-w320-inicio.jpg`, `capturas/r2c-kz-w360-inicio.jpg`, `capturas/r2c-kz-w412-inicio.jpg` |

### Sección 2 — Controles

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 26 | Sin `<select>` nativo | C | Ninguno en los volcados de controles de los 5 pasos y el pedido |
| 27 | Nunca controles nativos feos | C | Tilde propio en el consentimiento (`capturas/r2-kz-d-09e-pedido-error-429.jpg`) |
| 28 | Elegir uno: tarjetas con título, detalle y chip | C | `capturas/r2-kz-d-03-paso2.jpg` |
| 29 | Sí/no: fila-tarjeta con tilde propio y chip | C | `capturas/r2-kz-d-04-paso3.jpg` |
| 30 | Cantidad: pastilla − / + | NV | El producto no tiene opciones de cantidad |
| 31 | Rango con máximo legal | NV | No hay opciones de rango |
| 32 | Color: muestras | NV | Decidido: sin colores |
| 33 | Deshabilitado: candado y motivo en la tarjeta | C | Candado + "Not available for this model" (`capturas/r2-kz-d-05-paso4.jpg`); ver P-039 |
| 34 | Modelo: tarjetas con ícono por familia y "from €…" | C | `capturas/r2-kz-d-01-inicio.jpg` |
| 35 | Roles, teclado completo y foco visible | C | 26 tabulaciones con contorno de 2 px; "Skip to options / summary" (`capturas/r2c-kz-d-26-foco.jpg`) |
| 36 | Objetivos de 44 px o más | C | Mínimo 44×44 en los volcados de escritorio, celular y apaisado |
| 37 | `aria-live` para avisos | C | `#live`: "… Total updated: €66,200" |
| 38 | Contraste 4,5:1 o más | C | Muestra de 8 textos: mínimo 6,34:1 (bajada del paso y pestaña inactiva) |
| 39 | `prefers-reduced-motion` respetado | C | La secuencia pasa directo a "Unloading complete" (`capturas/r2c-kz-d-25-mov-reducido.jpg`) |

### Sección 2 — Funciones que no pueden faltar

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 40 | 1. Precio en vivo con desglose que suma exacto | C | Contra el JSON: TZP-39 55.500 + 9.500 + 1.200 = 66.200; TZP-27 39.000 + 17.500 + 1.200 + 1.600 + 3.300 = 62.600 (tarjeta, link, pedido y PDF) |
| 41 | 2. Autoajuste con aviso | C | P-010 arreglado |
| 42 | 2. Bloqueadas con motivo | C | `capturas/r2-kz-d-05-paso4.jpg` |
| 43 | 2. Avisar qué se recortó al cambiar de modelo | C | `capturas/r2-kz-d-07d-aviso-tzp46.jpg` |
| 44 | 3. Link con solo lo distinto del default | C | `?model=TZP-27&rear_unit=manure_spreader_discs&shaft_set=1&extensions=1&cover=platform` → mismo total al abrirlo (`capturas/r2c-kz-d-11c-link-abierto.jpg`) |
| 45 | 3. URLs inválidas se corrigen, sin errores ni inyección | C | Queda `?suspension=hydraulic`, 0 errores, 0 diálogos y avisa "This link included options that are not valid…" (`capturas/r2c-kz-d-11d-url-invalida.jpg`) |
| 46 | 4. Recordar la última configuración, con versión | C | `{"v":1,"query":"?model=TZP-46","step":0}` |
| 47 | 4. Aviso de restauración + "Start new" | C | `capturas/r2c-kz-d-22-restaurada.jpg` |
| 48 | 4. El link manda sobre lo guardado | C | Con TZP-46 guardado, abrir `…&model=TZP-22&extensions=1` muestra TZP-22 (€33.300) |
| 49 | 4. Sin datos del formulario guardados, sin cookies | C | 0 cookies; claves vistas: `…:last-config`, `…:compare:v1`, `kobzarenko-tzp-quality` |
| 50 | 5. Summary: modal con desglose agrupado, Copy y CTA | C | `capturas/r2-kz-d-08-resumen.jpg` |
| 51 | 5. Technical data con el estado de cada dato | C | `capturas/r2-kz-d-12-tecnicos.jpg` |
| 52 | 6. Comparador: guardar, persistir, renombrar, cargar, quitar, prearmados | C | Tras recargar, el botón dice "Compare · 1"; `capturas/r2-kz-d-10c-comparar-2.jpg` |
| 53 | 7. Pedido al Worker (`POST /api/quote`) | C | Cuerpo interceptado con config, número, contacto, total y locale |
| 54 | 7. Guardado en D1 | NV | 0 envíos reales |
| 55 | 7. Validación, consentimiento y honeypot | C | `capturas/r2-kz-d-09b-pedido-validacion.jpg`; campo oculto `website` |
| 56 | 7. Un solo envío por doble clic | C | Doble clic → 1 POST |
| 57 | 7. Mensajes claros para 429 y 500 | C | P-011 arreglado (respuestas simuladas) |
| 58 | 7. Referencia en el éxito | C | `capturas/r2-kz-d-09d-pedido-exito.jpg` |
| 59 | 8. "See it in action" muestra el equipo trabajando | P | Existe, varía por unidad y descarga en un camión; P-027, P-028, P-030 |
| 60 | 8. Se corta con movimiento reducido, al cambiar de opción y de paso | C | Movimiento reducido y cambio de paso verificados (`idle`); cambio de opción (R1) |
| 61 | 9. Escena de sitio real y escena de estudio neutra | C | `capturas/r2-kz-d-01-inicio.jpg`, `capturas/r2-kz-d-14-studio.jpg` |
| 62 | 10. Pantalla de carga con marca y progreso; shell instantáneo | C | Primer pintado 0,38 s; `capturas/r2-kz-d-load-1000.jpg` |
| 63 | 11. Sin WebGL: mensaje y configurador usable | C | `capturas/r2c-kz-d-23-sin-webgl.jpg`; el precio cambia al elegir modelo |
| 64 | 12. Contexto perdido: "Restoring 3D view…" y se recrea | C | `capturas/r2c-kz-d-24-contexto-perdido.jpg`, `capturas/r2c-kz-d-24b-recuperado.jpg`; `lost:1, recreated:1` |
| 65 | 12. Pestaña oculta 25 s | NV | El navegador sin pantalla no oculta la pestaña |
| 66 | 12. Si todo falla: "The 3D view stopped…" | NV | No se pudo forzar |
| 67 | 13. Niveles low / medium / high con selector manual | C | Auto / Low / Medium / High |
| 68 | 14. Gancho `window.__kz` y `dataset.scene` | C | Todos los métodos del brief responden; `ready`, `restoring`, `fallback` vistos |

### Sección 2 — Textos, tono y piel

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 69 | Idioma y moneda del cliente, con formato local | C | Inglés, "€55,500", "23 December 2026" |
| 70 | Todos los textos salen del JSON | NV | Requiere leer el código |
| 71 | Botón principal "Order" / "Send order" / "Thank you, your order has been sent" | C | `capturas/r2-kz-d-09-pedido.jpg`, `capturas/r2-kz-d-09d-pedido-exito.jpg` |
| 72 | Piel del fabricante | C | Verde y amarillo, Montserrat, logo en encabezado, carga, laterales del equipo y PDF |

### Sección 3 — Realismo 3D

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 73 | Bordes biselados, nada de cubos con aristas vivas | P | Semirremolque y tractor bien; el camión receptor es de cubos (P-029) |
| 74 | Materiales con suciedad y desgaste | C | Barro en ruedas y guardabarros, piso con huellas (`capturas/r2-kz-d-20-high-hitch.jpg`) |
| 75 | Cielo como fondo y entorno; sombras en high y de contacto en niveles bajos | C | `shadows:true` en Medium y High, `apoyo:v` en Low; el cielo se ve borroso (P-032) |
| 76 | Entorno de predio real | C | P-002 arreglado |
| 77 | Mecánica creíble | P | Empuje en 2 etapas, portón, sinfín y cinta bien; `collisions()` vacío en 6 configuraciones; el esparcidor trabaja parado (P-030) |
| 78 | Vehículo de escena al nivel del resto | P | Tractor sí; camión receptor no (P-029) |
| — | Encuadre inicial y límites de cámara | C | Vista 3/4; no pasa bajo el piso; tope de alejamiento a 35 m |

### Sección 4 — Rendimiento

| Requisito | Estado | Evidencia |
|---|---|---|
| Shell instantáneo, 3D con carga diferida | C | DOM 0,57 s, primer pintado 0,38 s, lienzo 1,8 s |
| Service worker; segunda visita sin red | C | 26 entradas en caché; abre completa sin red |
| Escena visible en menos de 3,5 s en un celular medio | NV | Acá 5,2–7,0 s con render por software |
| JS inicial ≤ 60 KB | C | 37 KB |
| Código 3D ≤ 280 KB | C | 221 KB (137 + 74 + 10) |
| Assets ≤ 2,5 MB en low | C | 905 KB diferidos + 77 KB de fuentes |
| Texturas 512 px en low | P | Las 6 texturas son `_512`; el cielo es `kd_3k.jpg` (587 KB) |
| Triángulos ≤ 150 mil (low) / 600 mil (high) | C | 76.892 / 115.152 |
| Draw calls ≤ 150 | C | 61 / 59 |
| Render a demanda | C | 5 cuadros en los 5 s posteriores a "ready"; reposo largo (R1) |
| `compileAsync`, tareas de más de 50 ms, KTX2 | NV / N | No medible en caja negra con render por software; las texturas son WebP y JPG |

(Las filas de la sección 4 y la última de la sección 3 son de apoyo; el recuento de 78 corresponde a los requisitos numerados: 67 C · 4 P · 0 N · 7 NV. Los 4 parciales: 59, 73, 77 y 78.)

## 6. Las 10 mejoras, ordenadas por impacto para un cliente que la abre por primera vez

1. **Que "See it in action" se pueda mirar como en Piersanti**: girar la vista y cambiar de cámara sin que se corte ni salte al final (P-027).
2. **Mostrar de cerca la pared que empuja**: la etapa 1 desde adentro o desde un plano bajo, no desde 26 m (P-028, P-036).
3. **Un camión receptor a la altura del tractor**: ruedas, cabina y caja creíbles (P-029).
4. **Que el equipo se mueva cuando el trabajo lo pide**: el esparcidor avanzando y dejando la franja, ruedas que giran; si se puede, una vista de traslado (P-030).
5. **Puntos de interés sobre el equipo** que expliquen pared deslizante, piso en dos partes, lanza hidráulica y unidad intercambiable (P-031).
6. **Cielo y arboleda nítidos** en Field (P-032).
7. **Leyendas de la secuencia propias de cada unidad y con cifras publicadas**: toneladas por minuto del sinfín, ancho de esparcido, altura de carga (P-033).
8. **El pedido con la configuración completa a la vista** y menos datos obligatorios (P-034).
9. **Celular: la lista de cámaras completa**, con "Top" e "Inside" a la vista (P-035).
10. **Tres terminaciones chicas**: imagen del producto mientras carga (P-019), sombra visible en la vista inicial (P-037) y decir por qué una opción está bloqueada (P-039). Si sobra tiempo, la calculadora de rendimiento (P-038).

## 7. Qué no se pudo probar o comparar, y por qué

- **Semirremolques y fibo no se recorrieron de nuevo.** Esta ronda solo se abrió su primera pantalla en escritorio y celular (4 capturas: `capturas/r2-semi-d-01-inicio.jpg`, `capturas/r2-semi-m-01-inicio.jpg`, `capturas/r2-fibo-d-01-inicio.jpg`, `capturas/r2-fibo-m-01-inicio.jpg`); los controles que se ven son los mismos de la ronda 1. Todo lo demás de sus columnas viene de la ronda 1.
- **Piersanti, lo que quedó sin ver:** el contenido del PDF (quedó en "Generando PDF…"); la ficha de un punto técnico (el clic no abrió nada en 3 intentos; los puntos se mueven con la escena y el render lento no ayudó); la confirmación del botón Compartir; el envío del pedido (por regla); celular apaisado, anchos 320/360/412, sin WebGL, sin red, movimiento reducido; el modo "Ruta" más allá de dos capturas; otros productos si los hay (`localStorage` guarda `piersanti:family`, solo se vio el draper DF2100); teclas sueltas además de "?".
- **Fidelidad y fluidez con GPU real.** Todo se vio con render por software, nivel Low por defecto y High / Medium forzados. No se midieron cuadros por segundo. P-027 (salto de la secuencia al arrastrar) y P-037 (sombra) conviene confirmarlos en un equipo real.
- **Pedido real.** 0 envíos: no se verificó el guardado, la referencia real ni el texto real de un 400 / 429 / 500 del Worker (los cuatro mensajes se vieron con respuestas simuladas).
- **Kobzarenko, lo que no se miró en 3D:** modelos TZP-27-3, TZP-35 y TZP-35-3; neumáticos alternativos; la unidad "Beet conveyor (clamp builder)" solo en dos cuadros de la secuencia (`capturas/r2-kz-d-16-clamp-7s.jpg`, `capturas/r2-kz-d-16-clamp-14s.jpg`); la secuencia en Studio. La matriz completa, choques entre piezas y datos contra el JSON son de las auditorías funcional y visual.
- **Resumen en celular por su botón propio.** En el celular no existe el botón "Summary" de la tarjeta: se llega desde la hoja del precio y desde el paso 5; el modal en sí no se capturó en celular.
- **Salir de pantalla completa con Esc, pestaña oculta 25 s y fallo total de la GPU.** El navegador sin pantalla no los reproduce.
- **Celular real, lector de pantalla, zoom del navegador y audio.** No se probaron.
- **Requisitos de código** (textos desde el JSON, `compileAsync`, tareas largas): no se leyó el código, por regla.

## 8. Guiones usados

`scripts/r2-lib.mjs` (sitios, navegador, bloqueo de todo pedido que no sea GET en las referencias, respuestas simuladas del pedido en KZ), `scripts/r2-run.mjs` (recorrido por acciones), `scripts/r2-kz-a.json` a `r2-kz-h.json` y `r2-kz-m.json` (KZ: panel, 3D, secuencias, pedido, menús, opciones, interacción durante la secuencia, celular), `scripts/r2-pier-a.json` a `r2-pier-d.json` y `r2-pier-m.json` (Piersanti, solo mirar), `scripts/r2-check.mjs` (anchos, link, restauración, link sobre guardado, sin WebGL, contexto, movimiento reducido, teclado, captura, sin red), `scripts/r2-perf.mjs` (tiempos y pesos), `scripts/r2-sheet.sh` (hojas de contacto para comparar lado a lado; ejemplo `capturas/r2-lado-celular-semi-fibo-pier-kz.jpg`).
