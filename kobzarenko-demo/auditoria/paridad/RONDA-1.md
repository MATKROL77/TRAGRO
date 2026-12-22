# Auditoría de paridad con las referencias — ronda 1

- **Demo auditada:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=2f749dfeef` (configurador 3D del semirremolque Kobzarenko ATLANT TZP, 7 modelos, inglés, EUR). En adelante **KZ**; `U` = esa URL.
- **Referencias (vara de calidad, no se auditan):** configurador de semirremolques (`https://configurador-semirremolques.matiascolimodio.workers.dev`, en adelante **semi**) y fibo Collect (`https://fibo-collect-demo.matiascolimodio.workers.dev`, en adelante **fibo**).
- **Fecha:** 22/12/2026. **Método:** caja negra sobre los sitios publicados, Chromium con render por software (SwiftShader, sin GPU), un solo navegador a la vez, clics reales de mouse, teclado y toques. El gancho `window.__kz` se usó solo para leer estado. Capturas JPG calidad 85 en 1440×900 y 390×844 (más 320, 360 y 412 de ancho en KZ), abiertas y miradas lado a lado.
- **Evidencia:** 192 archivos (191 capturas JPG y el PNG descargado con "Save image") en `/home/user/tragro/kobzarenko-demo/auditoria/paridad/capturas/` (nombre `<sitio>-<d|m>-<momento>.jpg`; todas las rutas de este informe son relativas a `/home/user/tragro/kobzarenko-demo/auditoria/paridad/`). Guiones en `scripts/`.
- **Formulario:** 0 envíos reales (de los 2 permitidos no se usó ninguno). Todos los `POST /api/quote` de KZ se interceptaron con `page.route`. En las referencias no se envió ni cambió nada (0 pedidos no-GET salieron del navegador).
- **Diferencias pedidas que NO se reportan como faltante:** solo inglés, solo EUR, marca Kobzarenko, sin selector de idioma ni de unidades, botón principal "Order", línea "Indicative price, excl. VAT".

## 1. Resumen

- **Verificaciones:** 49 filas de paridad (sección 2) + 78 requisitos del manual, secciones 2, 3 y 4 (sección 4) = **127 verificaciones**.
- **Hallazgos:** 26 en total — **0 BLOQUEANTE · 4 ALTA · 8 MEDIA · 14 BAJA** (de las BAJA, 5 son de criterio y están marcadas así).
- **Manual (78 requisitos numerados):** 56 cumple · 9 parcial · 5 no cumple · 8 no verificable en caja negra o en este contenedor. Los 5 que no cumple: mensajes de 429/500 y cuatro de realismo 3D (aristas vivas, sombra, entorno, vehículo de escena).

**Lectura corta.** La demo de Kobzarenko es, en interfaz y funciones, un calco fiel de fibo: misma estructura, mismos controles, mismo comparador, mismo formulario, y carga más rápido y pesa menos que las dos referencias. Donde queda claramente por debajo es en **lo que el cliente mira primero: el 3D**. El semirremolque y el tractor son cajas lisas, el campo es un plano borroso con una hilera de árboles, el equipo no proyecta sombra (parece flotar, sobre todo en Studio) y la secuencia "See it in action" se ve de lejos y termina con el semirremolque cortado por el borde derecho. Además, del configurador de semirremolques —que el dueño pidió tomar como criterio— faltan piezas que allí le dan cierre comercial: resumen con número, fecha, vistas y PDF; cámara interior y superior; menú con reiniciar, ocultar precios y atajos; y una primera pantalla de celular donde ya se ven opciones.

**Lo que está bien (y conviene no romper):** estructura completa de la familia; precio en vivo con desglose; opciones bloqueadas con motivo; aviso cuando se autoagrega o se recorta algo (fibo recorta en silencio: acá KZ es mejor); link compartible que reproduce selección y total y aguanta URLs inválidas e inyección; última configuración restaurada con "Start new"; comparador con miniaturas, diferencias y prearmados; validación del formulario y un solo envío por doble clic; sin WebGL y pérdida de contexto bien resueltas; movimiento reducido respetado; teclado, foco visible, objetivos de 44 px y contraste correctos en la muestra; 320/360/412 px sin desborde; presupuestos de peso holgados.

## 2. Tabla de paridad

Veredicto: **Paridad** (igual o equivalente a la mejor referencia aplicable) · **Mejor** · **Por debajo** (con el hallazgo) · **No comparable**.

| # | Función o criterio | Semirremolques | fibo Collect | Kobzarenko | Veredicto |
|---|---|---|---|---|---|
| 1 | Primera carga: qué se ve | Póster del producto + "Preparando tu equipo… 75 %" + qué está cargando | Logo + "Loading 3D view…" + barra; panel usable al instante | Igual a fibo: logo + "Loading 3D view…" + barra; panel usable al instante | Paridad con fibo; por debajo de semi (P-019) |
| 2 | Tiempo hasta escena lista (en frío, escritorio, render por software) | 9–11 s | 7,7–15,5 s | 3,8–7,8 s | Mejor |
| 3 | Peso transferido en frío | 2.179 KB (JS 704 KB) | 380 KB (JS 321 KB) | 286 KB (JS 212 KB) + ~435 KB de texturas diferidas | Mejor |
| 4 | Encabezado | Logo, idioma, unidades, Comparar, Compartir, Más opciones | Logo, título, bajada, chip "Concept demo", Share | Igual a fibo | Paridad con fibo; falta el menú general de semi (P-008) |
| 5 | Tarjeta de precio | Precio con punto de semáforo legal y "Ver datos técnicos" | Tarjeta flotante: monto, línea fija, 3 datos, Price details, Save to compare, Summary, Order | Igual a fibo, más el rótulo "INDICATIVE PRICE" | Paridad (redundancia de textos: P-018) |
| 6 | Detalle del precio | Tabla por sección dentro del resumen, "De serie" | Popover con líneas, total y notas | Popover con línea base, extras, total y notas | Paridad |
| 7 | Pasos | 6 pasos en píldoras numeradas | 6 pasos con círculos y nombre | 5 pasos (Model, Rear unit, Body, Running gear, Summary), pie Previous · n/5 · Next: paso | Paridad |
| 8 | Tipos de control | Tarjetas, deslizadores con máximo legal en rojo, 58 colores RAL con buscador, logo propio, texto en la caja | Tarjetas, contadores − / +, rango, 6 colores | Tarjetas de modelo, tarjetas radio con chip de precio, filas sí/no | Por debajo (P-025, criterio: los datos publicados no traen más) |
| 9 | Opción bloqueada con motivo | Sí (máximo legal explicado) | Sí | Sí: "Not available for this model" en la misma tarjeta | Paridad |
| 10 | Aviso al autoajustar o recortar | Notas en el paso | Al bajar de modelo recortó vibradores 4→2 sin avisar | Aviso emergente + `aria-live` en ambos casos | Mejor que fibo; el aviso dura muy poco (P-010) |
| 11 | Resumen | N.º de configuración, fecha, plazo estimado, 3 vistas del equipo, validación legal, tabla por sección, PDF, link, guardar A/B | Modal: ficha + desglose agrupado con líneas "Included", Copy summary, Share, Order | Modal: ficha + desglose agrupado, Copy summary, Share, Order | Por debajo de semi (P-007); casi fibo (P-021) |
| 12 | Descarga en PDF | Sí | No | No | Por debajo de semi (P-007) |
| 13 | Formulario de pedido: campos | N.º de configuración y precio, provincia, CUIT, WhatsApp o email | Nombre, empresa, email, teléfono, país, mensaje, consentimiento | Igual a fibo, con recuadro "Your configuration: … Total …" | Paridad con fibo |
| 14 | Formulario: validación | No se probó (no se envía en referencias) | No se probó | Mensaje por campo, foco al primer error, email inválido detectado | No comparable; KZ cumple |
| 15 | Formulario: éxito y errores | No se probó | No se probó | Éxito con referencia debajo del formulario lleno; 429 y 500 con el mismo mensaje genérico | No comparable; ver P-011, P-015 |
| 16 | Comparador | Tarjetas A/B | Tabla Current/A/B con miniaturas, diferencias de precio, "Show differences only", prearmados | Igual a fibo (7 prearmados con "Select this model") | Paridad (mejor que semi) |
| 17 | Compartir | Link + "Enviar por WhatsApp" + "Para tu web" (código para insertar) | Diálogo con link y "Copy link" | Igual a fibo; "Link copied" | Paridad con fibo; por debajo de semi (P-022, criterio) |
| 18 | El link reproduce la configuración | No se probó ida y vuelta | No se probó ida y vuelta | Sí: misma selección y total (€62.600) en contexto nuevo | KZ cumple |
| 19 | Datos técnicos | Tabla + validación legal con semáforo (ancho, alto, largo con tractor, peso, carga) | Tabla ITEM / VALUE / STATUS | Tabla con estado "Published", descarga, equipo de serie, pie de demo | Paridad con fibo; sin validación (P-023, criterio) |
| 20 | Barra del visor | Cámaras, Estudio/Exterior/Ruta, acción, tractor, Más | See it in action, Cameras, Site/Studio, Dimensions, Vehicle, ···, captura, pantalla completa | Igual a fibo (Field/Studio, Tractor) | Paridad |
| 21 | Cámaras | 7 presets con atajos 1–7, incluye Superior e Interior de caja | Popover con presets | 5: Overview, Side, Rear unit, Axles, Drawbar | Por debajo de semi (P-012) |
| 22 | Escenas | Estudio, Exterior, Ruta (con camión y modo "Manejar") | Site, Studio | Field, Studio | Paridad con fibo; por debajo de semi (P-024, criterio) |
| 23 | Escena de sitio: credibilidad | Silos, playón de hormigón; ruta con banquina y alambrados | Predio con galpones, árboles, cercos, calle marcada, cartelería, pallets | Campo plano y borroso con una hilera de árboles en el horizonte | Por debajo (P-002) |
| 24 | Escena de estudio | Fondo neutro con sombra suave bajo el equipo | Losa de hormigón bajo la planta | Vacío gris moteado, sin sombra ni piso legible | Por debajo (P-003) |
| 25 | Detalle del producto en 3D | Dibujo de neumáticos, bulones, cinta reflectiva, tolvas, volantes, matafuego, escalera, lona | Planta con muchas piezas y materiales, logo, barandas | Caja de paneles lisos, neumáticos de baja resolución, pocos accesorios | Por debajo (P-001) |
| 26 | Vehículo o accesorio de escena | Tractor de ruta opcional (tecla T) | Camión realista (modelo externo) | Tractor agrícola genérico, blanco, de bloques | Por debajo (P-001) |
| 27 | Sombra del equipo sobre el piso | Sí, clara | Sí | No se ve en el nivel bajo; en High solo en Field | Por debajo (P-003) |
| 28 | Cotas | No se vio control de cotas en la barra del visor (medidas en Datos técnicos) | Dimensions | Dimensions: Body 9.6 m, H 3.57 m, W 2.7 m, L 11.6 m | Paridad con fibo |
| 29 | "See it in action": existe y qué muestra | Abre y cierra bocas de tolva ("Volver a cerrar") | Secuencia con primer plano del mecanismo y un vehículo que recibe la carga | Secuencia de 21,3 s con leyenda por etapa; distinta según la unidad trasera | Paridad en alcance (mejor que semi) |
| 30 | "See it in action": encuadre y cierre | Cámara cercana | Primer plano cinematográfico y vuelta a una vista bien encuadrada | Vista aérea lejana; al terminar el semirremolque queda cortado | Por debajo (P-004, P-005) |
| 31 | "See it in action": credibilidad | — | La carga cae en el vehículo | Sinfín y cargador de remolacha descargan al piso | Por debajo (P-006) |
| 32 | Captura de imagen | No se probó la descarga | No se probó la descarga | PNG 1020×839 sin interfaz, nombre `kobzarenko-tzp-TZP-39.png` | KZ cumple; no comparado |
| 33 | Pantalla completa | Sí | Sí | Sí (queda tarjeta, barra y Compare) | Paridad |
| 34 | Menú "más" del visor | Tractor, Luces, Puntos de interés, Acercar al cambiar | Rotación automática, calidad Auto/Low/High, créditos | Igual a fibo | Paridad con fibo (extras de semi: P-024) |
| 35 | Ayuda y atajos de teclado | Diálogo de atajos (1–7, A/Espacio, L, E, H, P, F, ←/→, R) | No | No (ninguna tecla hace nada) | Por debajo de semi (P-008) |
| 36 | Ocultar precios (modo vendedor) | Sí | No | No | Por debajo de semi (P-008) |
| 37 | Reiniciar / empezar de nuevo | "Reiniciar demo" siempre a mano | Solo en el aviso de restauración | Solo en el aviso de restauración ("Start new") | Por debajo de semi (P-008) |
| 38 | Recordar la última configuración | No se verificó | Sí (según manual) | Sí: "Your last configuration was restored." + "Start new" | KZ cumple |
| 39 | Comparador vacío | Tarjetas vacías | Explicación en 3 pasos + "Save current configuration here" | Igual a fibo | Paridad |
| 40 | Sin WebGL | No se probó | No se probó | Logo + "Your browser cannot display the 3D view. You can still configure the trailer and order it."; panel y precio funcionan | KZ cumple |
| 41 | Pérdida del contexto gráfico | No se probó | No se probó | "Restoring 3D view…" y vuelve sola | KZ cumple |
| 42 | Celular: estructura | Visor 304 px (36 %), píldoras de pasos, barra con precio + "Ver datos técnicos" + "Siguiente" | Visor 473 px (56 %), pestañas, fila de pasos, barra con precio + Next | Igual a fibo | Paridad con fibo |
| 43 | Celular: primera pantalla | Se ven 4 o más tarjetas de opción | Solo se ve el título del paso; ninguna opción (pero la planta llena el visor) | Solo se ve el título del paso; ninguna opción | Paridad con fibo; por debajo de semi (P-009) |
| 44 | Celular: 320 / 360 / 412 px | No se probó | No se probó | Sin desborde; pasos y barra entran | KZ cumple |
| 45 | Celular: hoja del precio | Datos técnicos como hoja inferior | Hoja inferior con desglose | Igual a fibo | Paridad |
| 46 | Textos y tono | Rioplatense, directo | Inglés claro | Inglés claro y orientado al uso ("What will it do?") | Paridad (detalles: P-010, P-018, P-020) |
| 47 | Presencia del 3D en el visor (escritorio) | El equipo llena el ancho | La planta llena el visor | El conjunto ocupa 906 de 1.020 px de ancho y 303 de 839 px de alto | Paridad |
| 48 | Segunda visita sin red | No se probó | Abre, sin modelos de entorno ni cielo | Abre, sin cielo, pasto ni árboles | Paridad con fibo (P-013) |
| 49 | Fluidez | — | — | — | No comparable (render por software) |

## 3. Hallazgos

Formato: id · severidad · pasos · URL · viewport · esperado / obtenido · captura · cómo repetir la vista. Todos se reprodujeron al menos 2 veces (se indica cuántas y dónde).

### ALTA

**P-001 · ALTA · El semirremolque y el tractor tienen mucho menos detalle que las referencias**
- Pasos: abrir `U` y esperar la escena. Luego Cameras → Drawbar. Luego paso 4 (Running gear). Repetir con ··· → Graphics quality → High.
- URL: `U`. Viewport: 1440×900 (también se ve en 390×844).
- Esperado: un equipo al nivel del configurador de semirremolques (dibujo de neumáticos, bulones, cinta reflectiva, herrajes, lona, escalera con baranda) y un vehículo de escena al nivel del camión de fibo. El manual pide bordes biselados, materiales con suciedad y desgaste, y vehículo "con ruedas reales, vidrios con reflejo, interior".
- Obtenido: caja de paneles verdes lisos con costillas simples, sin marca ni rotulado a la vista en los laterales; neumáticos con textura de baja resolución que se ve pixelada de cerca; chasis de prismas; tractor blanco genérico de bloques con aristas vivas, guardabarros facetados y cabina oscura sin interior. En High mejora la luz, no el modelo (74.344 triángulos contra un tope de 600.000; en Low 25.736 contra 150.000: hay margen de sobra).
- Capturas: `capturas/kz-d-01-inicio.jpg`, `capturas/kz-d-20-high-inicio.jpg`, `capturas/kz-d-21-cam-drawbar.jpg`, `capturas/kz-d-20-high-paso4.jpg`, `capturas/kz-d-05-paso4.jpg`; comparar con `capturas/semi-d-01-inicio.jpg`, `capturas/semi-d-03-paso2.jpg`, `capturas/fibo-d-01-inicio.jpg`, `capturas/fibo-d-20-high-inicio.jpg`.
- Repetir: `__kz.look([16.9,5.2,-19.06],[5.1,0.88,-0.18])` (general) · `__kz.look([4.74,4.78,-8.84],[5.8,0.9,-0.19])` (lanza y tractor) · `__kz.look([-3.93,1.47,-10.24],[-1.39,0.74,-0.06])` (ejes).
- Reproducido: 6 cargas distintas, niveles Low y High. Límite del entorno: el render por software quita suavizado y sombras, pero la geometría y las texturas son las mismas en cualquier equipo.

**P-002 · ALTA · La escena "Field" no parece un campo real**
- Pasos: abrir `U`; mirar el fondo. Alejar con la rueda del mouse hasta el tope.
- URL: `U`. Viewport: 1440×900.
- Esperado: "entorno de predio real" (manual §3): piso hasta el horizonte con bruma, camino o campo creíble, alambrados, fondo lejano. fibo tiene galpones, árboles, cercos, calle marcada y pallets; semi tiene silos y una ruta.
- Obtenido: un plano de pasto borroso (textura de 512 px estirada), cielo de baja resolución con bandas visibles y una sola hilera de arbolitos planos en el horizonte. No hay rastrojo, huellas, camino, alambrado, galpón ni ningún objeto que dé escala. Al alejar se ve el vacío completo con el equipo diminuto en el medio.
- Capturas: `capturas/kz-d-01-inicio.jpg`, `capturas/kz-d-21-zoom-out.jpg`, `capturas/kz-d-21b-zoom-out.jpg`, `capturas/kz-d-20-high-inicio.jpg`; comparar con `capturas/fibo-d-01-inicio.jpg`, `capturas/semi-d-14-exterior.jpg`, `capturas/semi-d-14b-ruta.jpg`.
- Repetir: `__kz.look([16.9,5.2,-19.06],[5.1,0.88,-0.18])` y `__kz.look([62.32,21.87,-91.75],[5.1,0.88,-0.18])`.
- Reproducido: en todas las cargas, Low y High.

**P-003 · ALTA · El equipo no proyecta sombra: parece flotar (sobre todo en Studio)**
- Pasos: abrir `U` (nivel Low automático en este equipo) y mirar bajo las ruedas. Clic en Studio. Repetir con ··· → High.
- URL: `U`. Viewport: 1440×900.
- Esperado: manual §3: "sombras suaves en high y sombra de contacto en los niveles bajos". En semi la sombra bajo el equipo es nítida en Estudio; en fibo el Studio tiene una losa.
- Obtenido: en Low no se ve ninguna sombra bajo el tractor ni el semirremolque, ni en Field ni en Studio (`__kz.debug()` informa `shadows:false` y una malla `contact:shadow` que no se percibe). En Studio el fondo es un gris moteado sin piso legible y el conjunto queda suspendido. En High aparece sombra en Field (`capturas/kz-d-20-high-paso2.jpg`), pero en Studio sigue sin verse sombra ni apoyo (`capturas/kz-d-20-high-studio.jpg`).
- Capturas: `capturas/kz-d-01-inicio.jpg`, `capturas/kz-d-14-studio.jpg`, `capturas/kz-d-20-high-studio.jpg`; comparar con `capturas/semi-m-03-paso2.jpg`, `capturas/semi-d-01-inicio.jpg`, `capturas/fibo-d-14-studio.jpg`.
- Repetir: `__kz.look([16.9,5.2,-19.06],[5.1,0.88,-0.18])` en Field y en Studio.
- Reproducido: 5 cargas en Low, 2 en High. Límite del entorno: no se pudo ver el nivel intermedio que le tocaría a una notebook común; el selector solo ofrece Auto / Low / High.

**P-004 · ALTA · Al terminar "See it in action" el semirremolque queda cortado por el borde derecho**
- Pasos: abrir `U`, paso 1, cámara general. Clic en "See it in action". Esperar a que termine (unos 22 s, botón "Play again"). No tocar nada.
- URL: `U`. Viewport: 1440×900.
- Esperado: al terminar, volver al encuadre general de antes (todo el conjunto visible bajo la tarjeta de precio).
- Obtenido: la cámara vuelve a la misma posición (`__kz.pose()` = `[16.9,5.2,-19.06,5.1,0.88,-0.18]`), pero la vista queda corrida hacia la derecha y arriba: `__kz.frame()` pasa de `subject [57,343,963,646]` a `subject [248,215,1154,519]` en un visor de 1.020 px de ancho, es decir, 134 px del semirremolque quedan fuera de la pantalla y la cola no se ve. Se arregla recién al cambiar una opción o de paso.
- Capturas: `capturas/kz-d-16-accion-f.jpg`, `capturas/kz-d-16-accion-fin-2.jpg`, `capturas/kz-d-16-accion-fin-3.jpg`, `capturas/kz-d-16-accion-fin-4.jpg`; se corrige en `capturas/kz-d-16-tras-cambio.jpg`.
- Repetir: `__kz.action.play()`, esperar `__kz.action.state === 'done'`, leer `__kz.frame()`.
- Reproducido: 3 veces en 1440×900. No ocurre en 390×844 (`capturas/kz-m-16-accion-fin.jpg`) ni con movimiento reducido (`capturas/kz-d-25-mov-reducido.jpg`).

### MEDIA

**P-005 · MEDIA · "See it in action" se ve de lejos y desde arriba; el equipo queda chico y arrinconado**
- Pasos: abrir `U`, clic en "See it in action", mirar entre los segundos 5 y 15.
- URL: `U` (igual con `U&rear_unit=reloading_auger&shaft_set=1` y `U&rear_unit=beet_reloader`). Viewport: 1440×900.
- Esperado: como en fibo, un primer plano del mecanismo que trabaja (acá, la pared frontal empujando la carga y el piso móvil) y después una vista general.
- Obtenido: toma aérea a unos 30 m (`pose` `[-27.24,13.5,-16.67,-4.12,0,0.76]`). El conjunto ocupa 409×297 px de un visor de 1.020×839 (14 % del área), arriba a la izquierda, con el tractor parcialmente detrás de la tarjeta de precio y más de la mitad de la pantalla en pasto vacío. La pared frontal y el piso móvil, que son el diferencial del producto, casi no se distinguen.
- Capturas: `capturas/kz-d-16-accion-b.jpg`, `capturas/kz-d-16-accion-c.jpg`, `capturas/kz-d-16h-auger-2.jpg`, `capturas/kz-d-16h-beet-2.jpg`; comparar con `capturas/fibo-d-16-accion-b.jpg`, `capturas/fibo-d-16-accion-d.jpg`.
- Repetir: `__kz.action.seek(10.7)` o `__kz.look([-27.24,13.5,-16.67],[-4.12,0,0.76])`.
- Reproducido: 4 corridas, 3 unidades traseras.

**P-006 · MEDIA · Con sinfín y con cargador de remolacha la carga cae al piso**
- Pasos: paso 2, elegir "Reloading auger" (o "Beet reloader"), clic en "See it in action".
- URL: `U&rear_unit=reloading_auger&shaft_set=1` · `U&rear_unit=beet_reloader`. Viewport: 1440×900.
- Esperado: el sinfín es para trasvasar grano a otro equipo y el cargador, según su propia tarjeta, "Loads trucks up to 4.5 m high": el cliente espera ver un camión o una sembradora recibiendo, como en fibo, donde un vehículo recibe la descarga.
- Obtenido: el grano cae al suelo junto a las ruedas y forma un óvalo amarillo plano; la remolacha se apila en un montón en el campo. No hay vehículo receptor. Contradice el texto de la opción y resta credibilidad.
- Capturas: `capturas/kz-d-16-auger-a.jpg`, `capturas/kz-d-16-auger-b.jpg`, `capturas/kz-d-16h-auger-2.jpg`, `capturas/kz-d-16-beet-a.jpg`, `capturas/kz-d-16h-beet-2.jpg`; comparar con `capturas/fibo-d-16-accion-e.jpg`.
- Repetir: `__kz.set({rear_unit:'reloading_auger'}); __kz.action.play(); __kz.action.seek(12.7)`.
- Reproducido: 2 veces cada unidad.

**P-007 · MEDIA · El resumen no tiene número de configuración, fecha, vistas del equipo ni PDF**
- Pasos: clic en "Summary" (tarjeta de precio) y también ir al paso 5.
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado (criterio de semirremolques): que el cliente se lleve algo presentable: número de configuración (en semi "TO-0ZVTWGQ"), fecha, 3 vistas del equipo configurado y "Descargar PDF".
- Obtenido: modal con ficha y desglose, "Copy summary", "Share" y "Order". No hay identificador, fecha, imagen del equipo ni descarga. El pedido tampoco muestra un número antes de enviarse.
- Capturas: `capturas/kz-d-08-resumen.jpg`, `capturas/kz-d-06-paso5.jpg`; comparar con `capturas/semi-d-08-resumen.jpg`, `capturas/semi-d-08b-resumen-vistas.jpg`, `capturas/semi-d-08c-resumen-fin.jpg`.
- Reproducido: modal y paso 5, escritorio y celular.

**P-008 · MEDIA · No hay menú general: ni reiniciar, ni ocultar precios, ni atajos de teclado**
- Pasos: buscar en el encabezado y en "···" del visor una forma de empezar de cero, de ocultar precios o de ver ayuda. Con el foco en el visor, apretar `?`, `2`, `F`, `→`, `A`, `H`, `R`.
- URL: `U`. Viewport: 1440×900.
- Esperado (criterio de semirremolques): menú "Más opciones" con "Reiniciar demo", "Ocultar precios" (para mostrarlo a un cliente sin precios), "Atajos de teclado" y créditos; teclas 1–7 para cámaras, flechas para pasos, F para pantalla completa.
- Obtenido: el "···" solo tiene rotación automática, calidad y créditos. Ninguna tecla hace nada (cámara, paso, acción y pantalla completa sin cambios tras cada tecla). "Start new" solo aparece dentro del aviso de configuración restaurada, que se va; después no hay forma visible de volver al equipo base.
- Capturas: `capturas/kz-d-17-mas-visor.jpg`, `capturas/kz-d-19-ayuda.jpg`, `capturas/kz-d-22-restaurada.jpg`; comparar con `capturas/semi-d-17-mas-header.jpg`, `capturas/semi-d-17b-sin-precios.jpg`, `capturas/semi-d-19-atajos.jpg`.
- Reproducido: 2 corridas de teclado (7 teclas) y menú visto en escritorio y celular. fibo tampoco lo tiene.

**P-009 · MEDIA · En el celular la primera pantalla no muestra ninguna opción**
- Pasos: abrir `U` en 390×844 (y 320, 360, 412). Mirar sin desplazar.
- URL: `U`. Viewport: 390×844 y 320×780.
- Esperado (criterio de semirremolques): visor más bajo (304 px, 36 % del alto) con el equipo llenando el ancho, y 4 o más tarjetas de opción visibles apenas abre.
- Obtenido: el visor ocupa 473 px (56 %); el conjunto tractor + semirremolque, que es apaisado, queda chico en el medio con pasto arriba y abajo; debajo entran las pestañas, la fila de pasos y solo el título "Choose your ATLANT". Ninguna tarjeta de modelo se ve hasta desplazar.
- Capturas: `capturas/kz-m-01-inicio.jpg`, `capturas/kz-w320-inicio.jpg`, `capturas/kz-w360-inicio.jpg`; comparar con `capturas/semi-m-01-inicio.jpg`, `capturas/semi-m-03-paso2.jpg`, `capturas/fibo-m-01-inicio.jpg`.
- Reproducido: 4 anchos. fibo tiene la misma proporción, pero su planta es alta y llena el visor.

**P-010 · MEDIA · Los avisos duran entre 1,5 y 2,5 s, tapan la barra del visor y uno es ambiguo**
- Pasos: (a) paso 2, elegir "Reloading auger"; (b) abrir `U&suspension=hydraulic` y elegir ATLANT TZP-46.
- URL: `U` y `U&suspension=hydraulic`. Viewport: 1440×900.
- Esperado: que un aviso que cambia el pedido y el precio se alcance a leer (4 a 6 s o hasta cerrarlo) y no tape controles. Que diga qué se sacó.
- Obtenido: (a) "Shaft set added: this rear unit is driven by the tractor PTO." visible unos 2 a 2,5 s; (b) "Suspension is not available for the ATLANT TZP-46 and was removed." visible 1,5 s. El aviso aparece en `[503,832]–[936,876]`, encima de la barra del visor (`[102,826]–[918,886]`). El texto (b) se lee como si el semirremolque quedara sin suspensión; lo que se quitó es la suspensión hidráulica (vuelve a ballestas). Después no queda rastro del cambio salvo el precio.
- Capturas: `capturas/kz-d-07-aviso-auger.jpg`, `capturas/kz-d-07d-aviso-modelo.jpg`, `capturas/kz-m-07-toast.jpg`, `capturas/kz-d-07e-toast-14s.jpg` (a los 14 s ya no está).
- Reproducido: 3 mediciones (muestreo cada 1 s y cada 250 ms). El texto queda en `aria-live`, eso está bien.

**P-011 · MEDIA · Un 429 y un 500 muestran el mismo mensaje genérico**
- Pasos: Order → completar con datos de prueba → "Send order", con la respuesta del servidor simulada como 429 y luego como 500.
- URL: `U`. Viewport: 1440×900.
- Esperado (manual §2, función 7): "mensajes claros para 429 y 500": al que pidió demasiadas veces, que espere un momento; al error del servidor, que reintente o use otro canal.
- Obtenido: en los dos casos "Sorry, something went wrong. Please try again later." El formulario conserva los datos y se puede reintentar (bien).
- Capturas: `capturas/kz-d-09e-pedido-error-429.jpg`, `capturas/kz-d-09e-pedido-error-500.jpg`.
- Reproducido: 1 vez cada estado, mismo resultado. **A confirmar:** la respuesta simulada llevaba `{ok:false,error:'rate_limited'|'server_error'}`; si el Worker real responde con otro formato, el texto podría diferir. No se gastó ningún envío real para provocarlo.

**P-012 · MEDIA · No hay cámara superior ni interior: el piso móvil y la pared frontal no se pueden ver**
- Pasos: clic en "Cameras".
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado (criterio de semirremolques, 7 cámaras con "Superior" e "Interior de caja"): poder mirar dentro de la caja, que es donde está lo que distingue a este semirremolque (descarga por empuje, sin volcar).
- Obtenido: 5 presets, todos exteriores: Overview, Side, Rear unit, Axles, Drawbar. Con la órbita libre se puede subir, pero no hay preset ni indicación.
- Capturas: `capturas/kz-d-13-camaras.jpg`, `capturas/kz-m-13-camaras.jpg`; comparar con `capturas/semi-d-13-camaras.jpg`.
- Reproducido: escritorio y celular.

### BAJA

**P-013 · BAJA · Sin red, la segunda visita abre sin cielo, pasto ni árboles**
- Pasos: abrir `U`, esperar 15 s, cortar la red, recargar.
- URL: `U`. Viewport: 1440×900.
- Esperado (manual §4): "la segunda visita abre sin red" con el nivel activo precacheado.
- Obtenido: abre y se puede configurar, pero fallan `/env/kd_2k.jpg`, `/tex/field_512.webp` y `/tex/trees_512.webp` (el caché del service worker guarda 16 entradas, ninguna de esas): cielo gris liso y piso amarillo liso. fibo tiene el mismo problema (fallan sus modelos de entorno y el cielo).
- Capturas: `capturas/kz-d-27-sin-red.jpg`, `capturas/kz-d-27b-sin-red.jpg`, `capturas/fibo-d-27b-sin-red.jpg`.
- Reproducido: 2 veces.

**P-014 · BAJA · Rueda del mouse: se puede alejar hasta unos 110 m**
- Pasos: abrir `U`, girar la rueda hacia atrás hasta el tope.
- URL: `U`. Viewport: 1440×900.
- Esperado: un tope que mantenga el equipo legible (fibo frena a unos 70 m con una planta de 12 m de alto).
- Obtenido: `pose` `[62.32,21.87,-91.75,…]` y `[106.48,7.13,-29.63,…]`: el conjunto queda de unos 80 px en un campo vacío. Hacia abajo el límite funciona (no pasa bajo el piso).
- Capturas: `capturas/kz-d-21-zoom-out.jpg`, `capturas/kz-d-21b-zoom-out.jpg`, `capturas/fibo-d-21b-zoom-out.jpg`.
- Repetir: `__kz.look([62.32,21.87,-91.75],[5.1,0.88,-0.18])`.
- Reproducido: 2 veces.

**P-015 · BAJA · El éxito del pedido queda como una línea debajo del formulario lleno**
- Pasos: Order → completar → "Send order" (respuesta 200 simulada).
- URL: `U`. Viewport: 1440×900.
- Esperado: una confirmación que reemplace el formulario, con la referencia destacada y qué pasa después.
- Obtenido: el formulario sigue a la vista con los datos y la casilla tildada; debajo, en texto corriente, "Thank you, your order has been sent. Kobzarenko will contact you shortly. Reference: KZ-AUDIT-0001" y el botón "Close". Es fácil no verlo.
- Capturas: `capturas/kz-d-09d-pedido-exito.jpg`, `capturas/kz-d-09f-pedido-exito-2.jpg`.
- Reproducido: 2 veces. No comparable con las referencias (no se envía en ellas); es probable que fibo se comporte igual.

**P-016 · BAJA · La casilla de consentimiento del pedido es la nativa del navegador**
- Pasos: Order; mirar el final del formulario.
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado (manual §2, "nunca controles nativos feos"): el mismo tilde propio que usan las filas sí/no del panel.
- Obtenido: casilla nativa azul de 13 px, sola en una línea, con el texto en la línea siguiente. fibo tiene el mismo defecto.
- Capturas: `capturas/kz-d-09-pedido.jpg`, `capturas/kz-m-09-pedido.jpg`, `capturas/fibo-d-09-pedido.jpg`.
- Reproducido: 4 aperturas del formulario.

**P-017 · BAJA · El paso 2 deja parte del semirremolque detrás de la tarjeta de precio; el paso 4 muestra los neumáticos pixelados**
- Pasos: Next hasta el paso 2 y hasta el paso 4.
- URL: `U`. Viewport: 1440×900.
- Esperado: que lo que se edita quede entero en la zona libre del visor y con textura acorde al primer plano.
- Obtenido: paso 2, `pose` `[-11.58,3.22,-4.41,-3.85,1.16,0.04]`: el frente de la caja y el tractor quedan tapados por la tarjeta. Paso 4, `pose` `[-3.93,1.47,-10.24,-1.39,0.74,-0.06]`: primer plano de tres ruedas con la textura de goma en baja resolución.
- Capturas: `capturas/kz-d-03-paso2.jpg`, `capturas/kz-d-20-high-paso2.jpg`, `capturas/kz-d-05-paso4.jpg`, `capturas/kz-d-20-high-paso4.jpg`.
- Repetir: `__kz.look([-11.58,3.22,-4.41],[-3.85,1.16,0.04])` · `__kz.look([-3.93,1.47,-10.24],[-1.39,0.74,-0.06])`.
- Reproducido: 3 veces (Low y High). El encuadre del paso 2 es en parte cuestión de gusto.

**P-018 · BAJA · La tarjeta dice dos veces lo mismo: "INDICATIVE PRICE" arriba y "Indicative price, excl. VAT" abajo**
- Pasos: abrir `U`; mirar la tarjeta de precio y la barra inferior del celular.
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado: la línea de abajo es la pedida; el rótulo de arriba debería aportar otra cosa (el modelo, por ejemplo) o no estar, como en fibo.
- Obtenido: rótulo y línea repiten "indicative price"; en el celular ocupan dos de las tres líneas de la barra inferior.
- Capturas: `capturas/kz-d-01-inicio.jpg`, `capturas/kz-m-01-inicio.jpg`; comparar con `capturas/fibo-d-01-inicio.jpg`.
- Reproducido: siempre.

**P-019 · BAJA · La pantalla de carga no muestra el producto ni un porcentaje**
- Pasos: abrir `U` en frío y mirar el visor el primer segundo.
- URL: `U`. Viewport: 1440×900.
- Esperado (criterio de semirremolques): póster del equipo, porcentaje y una línea que diga qué se está cargando.
- Obtenido: logo, "Loading 3D view…" y una barra. Cumple el manual (marca y progreso) y carga en 4 a 8 s, por eso es BAJA.
- Capturas: `capturas/kz-d-load-300.jpg`; comparar con `capturas/semi-d-load-1500.jpg`.
- Reproducido: 3 cargas en frío.

**P-020 · BAJA · La leyenda final de la secuencia dice "Unloaded · 40 m³ load"**
- Pasos: "See it in action" hasta el final.
- URL: `U`. Viewport: 1440×900.
- Esperado: una frase sin contradicción (descargó 40 m³).
- Obtenido: "Unloaded · 40 m³ load" + "Illustrative sequence": "descargado" y "carga de 40 m³" en la misma línea.
- Capturas: `capturas/kz-d-16-accion-f.jpg`, `capturas/kz-d-25-mov-reducido.jpg`.
- Reproducido: 4 veces.

**P-021 · BAJA · El modal de resumen no lista lo incluido por grupo**
- Pasos: clic en "Summary".
- URL: `U`. Viewport: 1440×900.
- Esperado: como en fibo, una línea "Included: …" por grupo dentro del modal.
- Obtenido: lo incluido aparece en "Price details" y en el paso 5, no en el modal.
- Capturas: `capturas/kz-d-08-resumen.jpg`; comparar con `capturas/fibo-d-08-resumen.jpg`.
- Reproducido: escritorio y celular.

**P-022 · BAJA (criterio) · Compartir solo ofrece copiar el link**
- Pasos: clic en "Share".
- URL: `U`. Viewport: 1440×900 y 390×844.
- Esperado (semirremolques): además del link, envío directo (allí WhatsApp; para este mercado podría ser email) y código para insertar en una web.
- Obtenido: campo con el link y "Copy link" (con confirmación "Link copied"). Igual a fibo.
- Capturas: `capturas/kz-d-11-compartir.jpg`, `capturas/kz-d-11b-copiado.jpg`; comparar con `capturas/semi-d-11-compartir.jpg`, `capturas/semi-d-11b-embed.jpg`.

**P-023 · BAJA (criterio) · No hay validación de circulación con semáforo**
- Pasos: pestaña "Technical data".
- URL: `U`. Viewport: 1440×900.
- Esperado (semirremolques): indicador verde/amarillo/rojo de ancho, alto, largo con tractor y peso. Este equipo mide 2.695 mm de ancho: es un dato que un comprador europeo va a mirar.
- Obtenido: tabla de datos con estado "Published", sin ninguna lectura de si circula o no. Es criterio porque el fabricante no publica esos límites y la regla es no inventar.
- Capturas: `capturas/kz-d-12-tecnicos.jpg`; comparar con `capturas/semi-d-12-tecnicos.jpg`.

**P-024 · BAJA (criterio) · Sin tercera escena ni extras del visor de semirremolques**
- Pasos: mirar el selector de escena y el menú "···".
- URL: `U`. Viewport: 1440×900.
- Esperado (semirremolques): Estudio / Exterior / Ruta con modo "Manejar", luces, puntos de interés sobre el equipo y "Acercar al cambiar".
- Obtenido: Field / Studio, como fibo; sin puntos de interés ni luces. El manual acepta dos escenas.
- Capturas: `capturas/kz-d-17-mas-visor.jpg`; comparar con `capturas/semi-d-14b-ruta.jpg`, `capturas/semi-d-15-puntos-interes.jpg`, `capturas/semi-d-17-mas-visor.jpg`.

**P-025 · BAJA (criterio) · No se puede personalizar el aspecto (color, logo, rotulado)**
- Pasos: recorrer los 5 pasos.
- URL: `U`. Viewport: 1440×900.
- Esperado (semirremolques): color de carrocería entre 58 RAL, logo propio y texto en la caja; (fibo) 6 colores, contadores y rango.
- Obtenido: solo tarjetas de elección y filas sí/no; el semirremolque es siempre verde. Es criterio: según `SUPUESTOS.md` Kobzarenko no publica colores ni más opciones.
- Capturas: `capturas/kz-d-04-paso3.jpg`, `capturas/kz-d-05-paso4.jpg`; comparar con `capturas/semi-d-06-paso5.jpg`, `capturas/fibo-d-06-paso5.jpg`.

**P-026 · BAJA (criterio) · El selector de calidad no tiene nivel medio**
- Pasos: "···" → Graphics quality.
- URL: `U`. Viewport: 1440×900.
- Esperado (manual §2, función 13): low / medium / high con selector manual.
- Obtenido: Auto / Low / High. Igual a fibo.
- Capturas: `capturas/kz-d-17-mas-visor.jpg`, `capturas/fibo-d-17-mas-visor.jpg`.

**Observaciones sin número (no son defectos para el cliente):** al abrir "Share" la aplicación reescribe la dirección y se pierde `?v=2f749dfeef` (el link compartido tampoco lo lleva, lo cual es correcto para un cliente). "Save image" descarga sin ningún aviso en pantalla. El cielo del nivel bajo es una imagen de 2.048 px (276 KB) cuando el manual indica 512 px para ese nivel; las texturas se sirven en WebP/JPG, no en KTX2 (fibo, igual).

## 4. Lista de control del manual (secciones 2, 3 y 4) sobre Kobzarenko

C = cumple · P = parcial · N = no cumple · NV = no verificable en caja negra o en este contenedor.

### Sección 2 — Escritorio

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 1 | Encabezado fino: logo, nombre, bajada, chip "demo", Share | C | `capturas/kz-d-01-inicio.jpg` |
| 2 | Visor 3D a la izquierda a todo el alto | C | ídem |
| 3 | Tarjeta flotante: rótulo, monto animado, flecha para plegar | C | `capturas/kz-d-02b-tarjeta-plegada.jpg` |
| 4 | Línea fija bajo el monto | C | "Indicative price, excl. VAT" (ver P-018) |
| 5 | 3 datos clave del modelo | C | Payload / Volume / Tractor; cambian con el modelo (`capturas/kz-d-22-restaurada.jpg`) |
| 6 | Price details, Save to compare, Summary y botón principal | C | `capturas/kz-d-02-precio-detalle.jpg` |
| 7 | Barra del visor en una fila que se compacta | C | 1440, 390 y 320 px (`capturas/kz-w320-inicio.jpg`) |
| 8 | "See it in action" | C | `capturas/kz-d-16-accion-a.jpg` |
| 9 | Cameras con presets | C | 5 presets (ver P-012) |
| 10 | Escena sitio / estudio | C | Field / Studio |
| 11 | Dimensions | C | `capturas/kz-d-15c-cotas-field.jpg` |
| 12 | Vehículo o accesorio | C | Tractor (`capturas/kz-d-15b-sin-tractor.jpg`) |
| 13 | Menú ··· con rotación, calidad y créditos | C | `capturas/kz-d-17-mas-visor.jpg`; la rotación gira (pose cambia en 4 s) |
| 14 | Captura PNG | C | `capturas/kz-descarga-kobzarenko-tzp-TZP-39.png` |
| 15 | Pantalla completa | C | `capturas/kz-d-18-pantalla-completa.jpg` |
| 16 | Botón Compare flotante con guardadas, prearmados, diferencias y "Select this model" | C | `capturas/kz-d-10c-comparar-2.jpg`, `capturas/kz-d-10d-prearmados.jpg` |
| 17 | Pestañas Configure / Technical data | C | `capturas/kz-d-12-tecnicos.jpg` |
| 18 | Pasos numerados con título y bajada | C | `capturas/kz-d-03-paso2.jpg` |
| 19 | Pie Previous · n/N · Next: paso; en el último, el botón principal | C | `capturas/kz-d-06-paso5.jpg` |
| 20 | La cámara va al preset de lo que se edita | C | `frame().preset` = rear / side / axles / overview por paso |
| 21 | Pie con nota de demo, privacidad y créditos | C | `capturas/kz-d-12-tecnicos.jpg` |

### Sección 2 — Celular

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 22 | Visor arriba, barra flotando sobre el canvas, opciones abajo | C | `capturas/kz-m-01-inicio.jpg` (ver P-009) |
| 23 | Barra inferior con precio, línea fija y botón (Next / CTA) | C | `capturas/kz-m-06-paso5.jpg` |
| 24 | Tocar el precio abre el desglose como hoja inferior | C | `capturas/kz-m-02-precio-hoja.jpg` |
| 25 | 320 / 360 / 390 / 412 px: sin desborde, pasos y barra entran, nada tapa el botón | C | `scrollWidth` = ancho en los 4; `capturas/kz-w320-inicio.jpg`, `capturas/kz-w320-paso2-scroll.jpg`, `capturas/kz-w360-inicio.jpg`, `capturas/kz-w412-inicio.jpg` |

### Sección 2 — Controles

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 26 | Sin `<select>` nativo | C | No hay ninguno; el país es texto libre |
| 27 | Nunca controles nativos feos | P | Casilla nativa en el pedido (P-016) |
| 28 | Elegir uno: tarjetas con título, detalle y chip de precio | C | `capturas/kz-d-03-paso2.jpg` |
| 29 | Sí/no: fila-tarjeta con tilde propio y chip | C | `capturas/kz-d-04-paso3.jpg`, `capturas/kz-m-03b-paso2-abajo.jpg` |
| 30 | Cantidad: pastilla − / + | NV | El producto no tiene opciones de cantidad |
| 31 | Rango con máximo legal en rojo | NV | No hay opciones de rango |
| 32 | Color: muestras con anillo y nombre | NV | No se ofrecen colores (P-025) |
| 33 | Deshabilitado: explicado en la misma tarjeta, con candado y motivo | P | Hay motivo ("Not available for this model") en la tarjeta; no se ve candado (`capturas/kz-d-07c-bloqueada.jpg`) |
| 34 | Modelo: tarjetas con ícono lineal por familia y "from €…" | C | `capturas/kz-d-01-inicio.jpg` |
| 35 | Roles, teclado completo y foco visible | C | 26 tabulaciones con contorno de 2 px; enlaces "Skip to options / summary"; `capturas/kz-d-26-foco.jpg` |
| 36 | Objetivos de 44 px o más | C | Mínimo medido 44×44 (escritorio); 72×48 el botón del celular |
| 37 | `aria-live` para avisos | C | `#live`: "… Total updated: €66,200" |
| 38 | Contraste 4,5:1 o más | C | 17 textos medidos: mínimo 5,89:1 |
| 39 | `prefers-reduced-motion` respetado | C | La secuencia salta al final sin animar (`capturas/kz-d-25-mov-reducido.jpg`) |

### Sección 2 — Funciones que no pueden faltar

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 40 | 1. Precio en vivo con desglose que suma exacto | C | TZP-27 + discos + extensiones + plataforma = €62.600 en tarjeta, link y reapertura |
| 41 | 2. Autoajuste con aviso | P | Avisa, pero 2 s y sobre la barra (P-010) |
| 42 | 2. Bloqueadas con motivo | C | `capturas/kz-d-07c-bloqueada.jpg` |
| 43 | 2. Avisar qué se recortó al cambiar de modelo | P | Avisa, texto ambiguo y 1,5 s (P-010) |
| 44 | 3. Link con solo lo distinto del default, que reproduce selección y total | C | `?model=TZP-27&rear_unit=manure_spreader_discs&shaft_set=1&extensions=1&cover=platform`; `capturas/kz-d-11c-link-abierto.jpg` |
| 45 | 3. URLs inválidas se corrigen, sin errores ni inyección | C | `model=TZP-99`, `<script>`, `onerror`, neumático no disponible: queda `?suspension=hydraulic`, 0 errores, 0 diálogos; `capturas/kz-d-11d-url-invalida.jpg` |
| 46 | 4. Recordar la última configuración, con versión | C | `kobzarenko-tzp:last-config` = `{"v":1,"query":"?model=TZP-46","step":0}` |
| 47 | 4. Aviso "Your last configuration was restored" + "Start new" | C | `capturas/kz-d-22-restaurada.jpg` |
| 48 | 4. El link manda sobre lo guardado | NV | No se llegó a probar la combinación (ver sección 6) |
| 49 | 4. Sin datos del formulario guardados, sin cookies | C | Una sola clave en `localStorage`; 0 cookies |
| 50 | 5. Summary: modal con desglose agrupado, Copy y CTA | C | `capturas/kz-d-08-resumen.jpg` (ver P-007, P-021) |
| 51 | 5. Technical data con el estado de cada dato | C | `capturas/kz-d-12-tecnicos.jpg` |
| 52 | 6. Comparador: guardar, persistir, renombrar, cargar, quitar, prearmados | C | `capturas/kz-d-10b-guardado-toast.jpg`, `capturas/kz-d-10c-comparar-2.jpg` |
| 53 | 7. Pedido al Worker (`POST /api/quote`) | C | Cuerpo interceptado con config, contacto, total, locale |
| 54 | 7. Guardado en D1 | NV | 0 envíos reales |
| 55 | 7. Validación, consentimiento y honeypot | C | `capturas/kz-d-09b-pedido-validacion.jpg`, `capturas/kz-d-09c-pedido-email-malo.jpg`; campo oculto `website` |
| 56 | 7. Un solo envío por doble clic | C | 1 solo POST en 3 pruebas |
| 57 | 7. Mensajes claros para 429 y 500 | N | Mismo texto genérico (P-011, a confirmar) |
| 58 | 7. Referencia en el éxito | C | "Reference: KZ-AUDIT-0001" (ver P-015) |
| 59 | 8. "See it in action" muestra el equipo trabajando | P | Existe y varía por unidad; encuadre, cierre y credibilidad flojos (P-004, P-005, P-006) |
| 60 | 8. Se corta con movimiento reducido, al cambiar de opción y de paso | C | Estado `idle` tras cambiar de paso y de opción |
| 61 | 9. Escena de sitio real y escena de estudio neutra | P | Existen las dos; el sitio no es creíble y el estudio no tiene apoyo (P-002, P-003) |
| 62 | 10. Pantalla de carga con marca y progreso; shell instantáneo | C | Primer pintado 0,3 s; `capturas/kz-d-load-300.jpg` |
| 63 | 11. Sin WebGL: mensaje y configurador usable | C | `capturas/kz-d-23-sin-webgl.jpg`; el precio cambia al elegir modelo |
| 64 | 12. Contexto perdido: "Restoring 3D view…" y se recrea | C | `capturas/kz-d-24-contexto-perdido.jpg`, `capturas/kz-d-24b-recuperado.jpg`; `lost:1, recreated:1` |
| 65 | 12. Pestaña oculta 25 s: libera la GPU y deja póster | NV | El navegador sin pantalla no oculta la pestaña |
| 66 | 12. Si todo falla: "The 3D view stopped…" con "Reload 3D view" | NV | No se pudo forzar 3 pérdidas seguidas |
| 67 | 13. Niveles low / medium / high con selector manual | P | Selector Auto / Low / High, sin medio (P-026) |
| 68 | 14. Gancho `window.__kz` y `dataset.scene` | C | Todos los métodos del brief responden; estados `ready`, `restoring`, `fallback` vistos |

### Sección 2 — Textos, tono y piel

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 69 | Idioma y moneda del cliente, con formato local | C | Inglés, "€55,500" |
| 70 | Todos los textos salen del JSON | NV | Requiere leer el código |
| 71 | Botón principal "Order" / "Send order" / "Thank you, your order has been sent…" | C | `capturas/kz-d-09-pedido.jpg` |
| 72 | Piel del fabricante: colores, tipografía, logo | C | Verde y amarillo, Montserrat, logo en encabezado y carga |

### Sección 3 — Realismo 3D

| # | Requisito | Estado | Evidencia |
|---|---|---|---|
| 73 | Bordes biselados, nada de cubos con aristas vivas | N | Tractor y chasis de bloques (P-001) |
| 74 | Materiales con suciedad por altura y desgaste | P | Hay barro en las ruedas; la caja es un verde plano (P-001) |
| 75 | Cielo como fondo y entorno; sombras en high y sombra de contacto en niveles bajos | N | Sin sombra visible en Low; en Studio tampoco en High (P-003) |
| 76 | Entorno de predio real: piso con bruma, campo creíble, cercos, fondo lejano | N | P-002 |
| 77 | Mecánica creíble: lo que se mueve, como en la realidad | P | El empuje de la pared está; la descarga al piso con sinfín y cargador, no (P-006). Choques entre piezas: no auditados acá (es tarea de la auditoría visual) |
| 78 | Vehículo de escena al nivel del resto: ruedas reales, vidrios con reflejo, interior | N | Tractor genérico sin interior (P-001) |
| — | Encuadre inicial 3/4 a altura de persona y límites de cámara | P | El encuadre inicial está bien; no pasa bajo el piso; se aleja demasiado (P-014) |

### Sección 4 — Rendimiento

| Requisito | Estado | Evidencia |
|---|---|---|
| Shell instantáneo, 3D con carga diferida | C | DOM a 0,65 s, primer pintado a 0,3 s, lienzo a 1,7 s |
| Service worker que precachea; segunda visita sin red | P | Abre sin red, sin texturas del entorno (P-013) |
| Escena visible en menos de 3,5 s en un celular medio | NV | Acá 3,8 a 7,8 s con render por software; no hay celular real |
| JS inicial ≤ 60 KB | C | 29 KB |
| Código 3D ≤ 280 KB | C | 183 KB |
| Assets ≤ 2,5 MB en low | C | ~435 KB (cielo 276 KB + pasto 43 KB + árboles 116 KB) |
| Texturas 512 px en low | P | Pasto y árboles en 512; el cielo en 2.048 |
| Triángulos ≤ 150 mil (low) / 600 mil (high) | C | 25.736 / 74.344 |
| Draw calls ≤ 150 | C | 46 / 47 |
| Render a demanda (0 cuadros en reposo) | C | El contador pasó de 82 a 83 en 5 s sin tocar nada |
| Cambios de opción sin tareas de más de 50 ms; `compileAsync`; KTX2 | NV / N | Tiempos no medibles con render por software; las texturas son WebP y JPG, no KTX2 |

(Las filas de la sección 4 y la última de la sección 3 son verificaciones de apoyo; el recuento de 78 corresponde a los requisitos numerados.)

## 5. Las 10 mejoras, ordenadas por impacto para un cliente que la abre por primera vez

1. **Que el semirremolque y el tractor se vean como un producto real**, al nivel del configurador de semirremolques: neumáticos, herrajes, rotulado, marca, lona, tractor creíble (P-001).
2. **Un campo creíble y sombra bajo el equipo**: rastrojo o camino, alambrado, galpón o silo de fondo, y apoyo visible en Field y en Studio (P-002, P-003).
3. **Que "See it in action" termine bien encuadrado y se vea de cerca**: hoy cierra con el semirremolque cortado y se mira desde 30 m (P-004, P-005).
4. **Que la secuencia muestre el empuje desde adentro y descargue en algo**: camión o equipo receptor para sinfín y cargador de remolacha (P-006, P-012).
5. **Celular: opciones a la vista apenas abre** y el equipo llenando el visor, como en semirremolques (P-009).
6. **Un resumen para llevarse**: número de configuración, fecha, vistas del equipo y PDF (P-007).
7. **Cámaras superior e interior** para ver el piso móvil y la pared frontal (P-012).
8. **Avisos que se alcancen a leer**, que no tapen la barra y que digan qué se quitó (P-010).
9. **Menú general con reiniciar, ocultar precios y atajos de teclado**, como en semirremolques (P-008).
10. **Cierre del pedido prolijo**: confirmación clara con la referencia, mensajes distintos para "demasiados pedidos" y "error del servidor", tilde propio en el consentimiento (P-011, P-015, P-016).

## 6. Qué no se pudo probar o comparar, y por qué

- **Fidelidad y fluidez con GPU real.** Todo se vio con render por software: sin suavizado fino, sombras apagadas en Low, reloj lento. No se midieron cuadros por segundo ni tirones. El juicio sobre geometría, texturas, entorno y encuadres no depende de la GPU; el de sombras en Low sí puede variar en un equipo real y conviene confirmarlo ahí.
- **Nivel intermedio de calidad.** No existe en el selector y "Auto" eligió Low en este contenedor; se comparó Low y High forzado.
- **Formularios de las referencias.** No se envían por regla: no hay comparación de validación, éxito ni errores. En KZ todo fue interceptado; no se usó ninguno de los 2 envíos reales, así que no se verificó el guardado en D1, la referencia real ni el texto real de un 429 o 500 (P-011 queda a confirmar).
- **Pestaña oculta 25 s y mensaje de fallo total de la GPU.** El navegador sin pantalla no cambia la visibilidad y no se pudo provocar la tercera pérdida seguida.
- **"El link manda sobre lo guardado".** Se probó el link y la restauración por separado, no la combinación.
- **Celular real.** Se usó emulación táctil de Chromium en 320/360/390/412; no hay iPhone ni Android reales (barras del navegador, zonas seguras, rendimiento).
- **Semirremolques en celular.** Se capturaron inicio, pasos 2 y 3, hoja técnica y menús; no se recorrió el pedido ni el resumen en celular.
- **Descarga de imagen, sin WebGL, pérdida de contexto, sin red y anchos en las referencias.** Solo se probó "sin red" en fibo; el resto se probó únicamente en KZ.
- **Datos contra el JSON, modelo por modelo, matriz completa de opciones, choques entre piezas y pruebas aleatorias.** Son alcance de las auditorías funcional y visual, no de esta.
- **Requisitos de código** (textos desde el JSON, `compileAsync`, tareas largas, límites del build): no se leyó el código, por regla.
- **Audio.** El contenedor no tiene salida de sonido; ninguna de las tres pareció usarlo.
- **Zoom del navegador al 150 % y lector de pantalla.** No se probaron.

## 7. Guiones usados

`scripts/lib.mjs` (utilidades y bloqueo de envíos), `scripts/explore.mjs` (primera carga), `scripts/run.mjs` (recorrido por acciones), `scripts/perf.mjs` (tiempos y pesos), `scripts/checklist-kz.mjs` (anchos, link, restauración, sin WebGL, contexto, movimiento reducido, teclado, captura, sin red), `scripts/repro2.mjs` (segundas reproducciones), `scripts/mob-kz.json`, `scripts/form.json`.
