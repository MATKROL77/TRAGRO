# Auditoría funcional · Ronda 2 · Configurador Kobzarenko ATLANT TZP

- **Sitio auditado:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=7963232be7` (en adelante `BASE`).
- **Fecha:** 23/12/2026. **Método:** caja negra sobre la URL pública, con Chromium sin pantalla y render por software (sin GPU), una sola instancia de navegador a la vez. Clics, teclado y toques reales; el gancho `window.__kz` se usó solo para preparar estado y leer.
- **Oráculo:** `/home/user/tragro/docs/kobzarenko/kobzarenko-tzp-config.json` y `/home/user/tragro/docs/kobzarenko/SUPUESTOS.md`. No leí el código de la app, no usé git y no toqué nada fuera de `/home/user/tragro/kobzarenko-demo/auditoria/funcional/`.
- **Estado del informe:** CERRADO.

## 1. Resumen

- **Verificaciones automáticas:** 64.155 en 26 guiones (detalle en la sección 5). Cada hallazgo se reprodujo al menos 2 veces.
- **Hallazgos nuevos:** 12. **BLOQUEANTE 0 · ALTA 0 · MEDIA 2 · BAJA 10** (de las BAJA, 5 son de criterio y 1 visual).
- **Hallazgos de la ronda 1 (44):** **41 arreglados**, **0 siguen**, **1 parcial** (F-044, del lado del servidor), 1 que no era defecto (F-041) y 1 que no se puede verificar en este entorno (F-042).
- **Precios y reglas:** 0 fallas en 40.064 verificaciones con clics reales sobre los 7 modelos, 300 configuraciones al azar, 63 caminatas de clics al azar y 657 comprobaciones de links. El precio visible, el desglose, el resumen, el PDF, el comparador y el cuerpo del pedido coinciden con el JSON.
- **Envíos reales:** 2 (el máximo). Uno aceptado (201) y uno alterado a propósito que el servidor rechazó (400).
- **Consola y red:** limpias en todas las tandas; ningún pedido a otros dominios; sin cookies.

Lo más importante, en orden:

1. **F-101 (MEDIA):** el link impreso en el PDF sale cortado y, tipeado, abre una configuración distinta y más barata.
2. **F-102 (MEDIA):** en celulares de 320 a 390 px de ancho (iPhone 13 incluido) el aviso largo sale cortado y no se lee entero.
3. **F-112 (BAJA):** el diálogo Summary no se desplaza con teclado desde donde queda el foco; axe lo marca como serio.
4. **F-104 (BAJA):** tras un error de envío del pedido el foco se pierde.
5. **F-103 (BAJA):** en iPhone 13 y 320 px el menú More deja «Credits» y el interruptor de giro debajo de otros controles.

Lo nuevo de esta versión (resumen con número y PDF, menú «···», atajos, cámaras Top e Inside, calidad, secuencia en cuatro planos, tractor en cuatro tamaños, errores del pedido por tipo, celular con visor fijo y apaisado, página 404, cabeceras) funciona. Lo que quedó sin probar está en la sección 7.

## 2. Comprobación de los hallazgos de la ronda 1

Estados: **ARREGLADO** (no se reproduce en la versión nueva, comprobado al menos 2 veces), **PARCIAL** (una parte quedó), **SIGUE**, **NO VERIFICABLE** (no se puede decidir desde afuera o en este entorno).

| Id | Sev. R1 | Qué era | Estado | Evidencia en la versión nueva |
|---|---|---|---|---|
| F-001 | MEDIA | Dimensiones distintas entre cotas 3D, Summary/Copy/Compare y Technical data | ARREGLADO | 8 configuraciones × 2 pasadas: cotas 3D = paso Summary = diálogo Summary = Compare = Copy summary = oráculo, con «(est.)» cuando no es dato publicado (p. ej. TZP-27 + 710/50 + suplementos: 9.1 × 2.85 × 4.01 m (est.)). Technical data separa «standard trailer · Published» de «as configured · Estimated». `resultados-r2/21-r1-escritorio-datos.json` |
| F-002 | MEDIA | Aviso de 52 palabras durante 3 s, sin pausa ni cierre | ARREGLADO | El aviso de 61 palabras duró 23,7–23,8 s, tiene botón de cierre, no se va mientras el puntero está encima y cada fila conserva su nota. Duración y cierre también están bien en celular; lo que aparece ahí es un defecto distinto (el aviso sale cortado): hallazgo nuevo F-102. |
| F-003 | MEDIA | En celular el aviso tapaba las tarjetas de opción | ARREGLADO | En 320, 360, 390, 412 px e iPhone 13 el aviso corto aparece sobre el visor 3D (y 62–143), no sobre las tarjetas ni sobre la barra inferior; tiene botón de cierre de 44 × 44 px. `capturas/r2/movil-*-03-aviso-cardanes.png` |
| F-004 | MEDIA | Botones del pie de «Price details» cortados en ventanas bajas | ARREGLADO | A 1024×600, 911×512 y 1366×800 los botones del pie se ven y reciben el clic (2 pasadas). |
| F-005 | MEDIA | Botón Share del celular sin nombre accesible | ARREGLADO | Tiene nombre en los 5 tamaños verticales y 3 apaisados. |
| F-006 | BAJA | Campos del pedido con letra de 15 px en celular | ARREGLADO | Todos los campos ≥ 16 px en los 8 tamaños. |
| F-007 | BAJA | Objetivos táctiles menores a 44 px | ARREGLADO | Ningún control visible menor a 44 px en inicio, menús, pedido, desglose, comparador y Share (los que marcó mi guion miden 96×44 y 271×44 y están en una tabla que se desplaza de costado). |
| F-008 | BAJA | Cotas «L» y «Body» cortadas en la cámara Rear unit (celular) | ARREGLADO | Ninguna cota cortada con las cámaras Rear unit, Overview, Side y Top en los 8 tamaños. |
| F-009 | BAJA | Menús Cameras y More quedaban abiertos al salir con Tab | ARREGLADO | Cameras, More y «···» se cierran al salir con Tab; Escape cierra y devuelve el foco. |
| F-010 | BAJA | Texto «Suspension is not available… and was removed» | ARREGLADO | Ahora: «Hydraulic suspension is not available for the ATLANT TZP-22. Switched to the standard suspension of this model.» |
| F-011 | BAJA | El pedido aceptaba emails mal formados | ARREGLADO | Los 15 emails mal formados probados se rechazan (incluye `a@b..com`, `a@b.com.`, `.a@b.com`, `a@-b.com`, `a@b_c.com`); los válidos pasan. |
| F-012 | BAJA (criterio) | Tras el envío los campos seguían visibles y editables | ARREGLADO | La confirmación reemplaza al formulario: referencia, número de configuración, «What happens next», Copy reference, Download PDF y Close. |
| F-013 | BAJA (criterio) | Mismo mensaje para cualquier error; «Sending…» sin límite | ARREGLADO | Mensajes distintos para sin conexión, 429, 500/503, 400 con campo, 400 sin detalle y sin respuesta (corta a los ~20 s). Los datos se conservan y el reintento funciona. |
| F-014 | BAJA | 200 con `ok:false` se mostraba como éxito | ARREGLADO | Se muestra como error del servidor; también 201 sin `id` y 200 que no es JSON. |
| F-015 | BAJA | Con el almacenamiento bloqueado o lleno decía «Saved as Configuration A.» | ARREGLADO | En 4 variantes (getter que lanza, métodos que lanzan, cuota llena, sin `localStorage`): «Configuration A is kept only until you close this tab: this browser is blocking storage for the site, or it is full.» |
| F-016 | BAJA | Decía «copied» aunque no se pudiera copiar | ARREGLADO | Con el portapapeles negado: «Your browser did not allow copying. The link is selected: press Ctrl+C (⌘C on Mac).», con el link seleccionado y el foco en el campo. |
| F-017 | BAJA | Save image sin confirmación y con franja semitransparente | ARREGLADO | Baja `kobzarenko-tzp-TZP-46.png` (946×739), lo confirma con un aviso y el PNG es totalmente opaco (alfa mínimo 255 en todos los píxeles). 2 pasadas. |
| F-018 | BAJA | El cartel decía «Opening the tailgate» con equipos que reemplazan el portón | ARREGLADO (criterio) | En los 6 equipos el cartel dice «Opening the rear gate · 40 m³», después «Stage 1: front wall and floor push the load», «Stage 2: front wall pushes to the rear» y «Front wall and floor return», siempre con «Illustrative sequence». |
| F-019 | BAJA | Las flechas no giraban la vista | ARREGLADO | Con el foco en el 3D, ← → ↑ ↓ giran y + / − acercan y alejan; el paso no cambia. |
| F-020 | BAJA (criterio) | Se podía alejar hasta 110 m | ARREGLADO | El tope hacia afuera quedó en 39,9 m (la vista de partida está a 22,2 m); con el zoom al máximo el conjunto sigue ocupando 456–565 px de los 946 del visor (3 mediciones). Hacia adentro frena a 3,5 m sin atravesar piezas. `capturas/r2/r1-F020-zoom-fuera.png` |
| F-021 | BAJA (criterio) | La fila Suspension desaparecía y Steering axle quedaba deshabilitada | ARREGLADO | En TZP-22 se ven las dos filas con su explicación: suspensión de serie marcada, hidráulica «Not available for this model»; eje direccional deshabilitado con la misma leyenda. |
| F-022 | BAJA (criterio) | Un link con opciones inválidas se corregía sin avisar | ARREGLADO | Aviso y anuncio: «This link included options that are not valid for the ATLANT TZP-22. They were set back to the standard ones.» |
| F-023 | BAJA (criterio) | «Remove» borraba sin confirmar ni deshacer | ARREGLADO | Aviso «Configuration B removed from Compare.» con botón Undo (2 pasadas). |
| F-024 | BAJA | «Loading 3D view…» seguía expuesto con el 3D cargado | ARREGLADO | El marcador queda oculto (`visibility:hidden`) y no figura en el árbol de accesibilidad. |
| F-025 | BAJA | «Skip to summary» llevaba a un destino invisible | ARREGLADO | Lleva al paso 5 y pone el foco en el título del resumen; el Tab siguiente cae en Download PDF. |
| F-026 | BAJA | Nombres accesibles sin el texto visible | ARREGLADO | El botón de precio de la barra móvil incluye el precio; «Current» incluye lo visible (8 tamaños). |
| F-027 | BAJA (criterio) | El texto no crecía con la letra base del navegador | ARREGLADO | Con letra base al 200 % los tamaños se duplican (21→42, 14→28, 30→60 px). |
| F-028 | BAJA | Sin CSP ni protección contra marcos | ARREGLADO | `content-security-policy` con `default-src 'self'` y `frame-ancestors 'none'`, `x-frame-options: DENY`, `x-content-type-options`, `referrer-policy`, `permissions-policy`, `x-robots-tag: noindex, nofollow`. |
| F-029 | BAJA (criterio) | Rutas inexistentes devolvían la app con 200 | ARREGLADO | `/no-existe` y `/admin` devuelven 404 con una página propia («Page not found… Open the configurator»); `/assets/no-existe.js`, `/.env`, `/sitemap.xml` 404 de texto; `GET /api/quote` 405. |
| F-030 | BAJA (criterio) | Los cardanes marcados a mano se perdían al pasar por un equipo con toma de fuerza | ARREGLADO | Se conservan en los 7 modelos (matriz). |
| F-031 | MEDIA | «Save current as A, then load» pisaba la A guardada sin decirlo | ARREGLADO | El botón ahora se llama «Replace Configuration A with current, then load»: dice qué reemplaza. Sigue habiendo «Load without saving» y Escape cancela (2 pasadas). |
| F-032 | BAJA | Dos pestañas: la segunda pisaba la A guardada por la primera | ARREGLADO | La pestaña ya abierta se entera («Compare · 1») y guarda en B (2 pasadas, y otra vez con 8 pestañas). |
| F-033 | BAJA | El foco quedaba tapado por el pie fijo | ARREGLADO | A 1366×800, 1366×768 y 1280×720 ningún control con foco queda tapado; con Tab real la tarjeta marcada queda en y 471–576 con el pie en 731. |
| F-034 | BAJA | El panel Technical data recibía foco sin indicador | ARREGLADO | Contorno sólido de 2 px. |
| F-035 | BAJA | Con el script principal en 404 o sin JavaScript quedaba en «Loading 3D view…» | ARREGLADO | Con el script principal en 404 aparece, entre los 10 y los 25 s, «The configurator could not start. Check your connection and reload the page.» con botón Reload. Sin JavaScript: «This configurator needs JavaScript. Enable it in your browser and reload the page.» 2 pasadas cada caso. Detalle menor: el texto «Loading 3D view…» sigue visible al lado del mensaje. `capturas/r2/repro-404-script-principal.png`, `capturas/r2/repro-sin-js.png` |
| F-036 | BAJA | Zoom 400 %: encabezado, visor y barra ocupaban casi toda la ventana | ARREGLADO | A 320×256 (zoom 400 % de 1280×1024) ya no queda nada fijo: 0 de 256 px ocupados; las 7 opciones del paso 2 se traen a la vista sin quedar tapadas y no hay desplazamiento horizontal (2 pasadas). El precio pasa a estar al final de la página. `capturas/r2/zoom400-320x256-paso2.png` |
| F-037 | BAJA (criterio) | Link con equipo inexistente conservaba los cardanes | ARREGLADO | `BASE&model=TZP-22&rear_unit=manure_spreader_discs&shaft_set=1` abre con portón estándar, sin cardanes, €32,000 y el aviso de F-022. |
| F-038 | BAJA (criterio) | Sin WebGL el cartel no se anunciaba y quedaba una barra de progreso | ARREGLADO | El cartel está en una región `role=status`, no queda ninguna barra de progreso expuesta, la barra del visor se oculta, el precio es correcto y el pedido (interceptado) sale con la configuración y el total. Escritorio y celular. `capturas/r2/repro-sin-webgl-pedido.png` |
| F-039 | BAJA | Tras «Remove» el foco se perdía | ARREGLADO | El foco queda en «Save as B» (2 pasadas). |
| F-040 | BAJA | «You can add it back in this step» estando en otro paso | ARREGLADO | Ahora: «…You can add it back in the Rear unit step.» |
| F-041 | sospecha | Precio intermedio leído durante la animación | NO ERA DEFECTO | El precio animado siempre llega al valor final: en ≤ 0,56 s tras cada clic de la matriz, y en 1,2 s de mediana (máximo 2,2 s) cuando cambia la configuración entera de golpe (300 cambios al azar, ninguno quedó en un valor intermedio). `data-total` y el desglose son correctos desde el primer instante. |
| F-042 | sospecha de entorno | «Link copied» con el portapapeles bloqueado | NO VERIFICABLE | Este navegador sin pantalla no deja leer el portapapeles real. La parte comprobable es F-016, arreglada. |
| F-043 | BAJA | Con el menú Cameras abierto en celular, axe marcaba `target-size` | ARREGLADO | axe-core 4.14.1 a 390×844 con el menú Cameras abierto: sin violaciones (1 corrida). |
| F-044 | sin severidad | El servidor aceptó un pedido con el total alterado a €1 | PARCIAL (no verificable del todo) | El segundo envío real viajó con el total alterado a 1 y el número de configuración alterado a `KZ-0000000`: el servidor lo rechazó con 400 `{"error":"invalid","fields":["configNumber"]}`. El servidor ahora valida el número de configuración; desde afuera no se distingue si lo rechazó porque no coincide con la configuración o solo porque el formato no es válido (ninguno de los números que genera la app usa el 0). No pude aislar el total: alteré las dos cosas en el mismo envío y ya usé los dos envíos permitidos. Queda por confirmar del lado del servidor que el total guardado se calcula ahí y no se toma de `clientTotal`. |

**Cuenta:** 41 ARREGLADO (F-001 a F-040 salvo los que siguen, más F-043), 1 PARCIAL (F-044), 1 NO ERA DEFECTO (F-041), 1 NO VERIFICABLE (F-042), 0 SIGUE. F-002 está arreglado en lo que decía (duración y cierre); el aviso largo tiene ahora otro problema en celular, que va como F-102.

## 3. Hallazgos nuevos de la ronda 2

| Id | Severidad | Zona | Qué pasa |
|---|---|---|---|
| F-101 | MEDIA | PDF del resumen | El link impreso «Open this configuration online» sale cortado en el margen derecho (5 de 6 PDF). Tipeado desde el papel abre otra configuración, más barata. El link clicable está completo. |
| F-102 | MEDIA | Celular, aviso | El aviso largo (varias opciones perdidas al cambiar de modelo) queda cortado contra el borde del visor en 320×568, 360×740, iPhone 13 y apaisado; la última línea no se lee. |
| F-103 | BAJA | Celular, menú More | En iPhone 13 y 320×568 la opción «Credits» queda debajo de la barra del visor y el interruptor «Rotate automatically» debajo del botón Compare; en 568×320 apaisado el menú sale 28 px fuera de la pantalla por la izquierda. |
| F-104 | BAJA | Pedido, teclado | Después de un error de envío el foco queda en el cuerpo de la página, no en el formulario ni en el mensaje. |
| F-105 | BAJA | Aviso | «Shaft set removed…» sigue a la vista unos 9 s después de que el usuario volvió a marcar el juego de cardanes: el aviso contradice lo que muestra la pantalla. |
| F-106 | BAJA (criterio) | Pedido | La pantalla de confirmación no muestra el total de la configuración enviada. |
| F-107 | BAJA (criterio) | Copy summary | El texto copiado trae número, fecha, datos, opciones y totales, pero no el link de la configuración. |
| F-108 | BAJA (criterio) | Atajos | La tecla R reinicia la configuración también con el foco en una tarjeta de opción; el «Undo» dura unos 9 s y los atajos de una tecla no se pueden desactivar. |
| F-109 | BAJA (criterio) | Privacy | El pedido envía también el identificador del navegador (`userAgent`) y el idioma (`locale`); el texto de Privacy solo menciona los datos tipeados y la configuración. |
| F-110 | BAJA (visual) | Diálogo Summary | Debajo de la fila fija «Indicative total» queda una franja de 14 px por donde asoma el texto que se desplaza. |
| F-111 | BAJA (criterio) | Apaisado 568×320 | En Technical data la columna «Status» queda fuera de la pantalla; se llega arrastrando de costado, sin ninguna señal de que hay más. |
| F-112 | BAJA | Diálogo Summary, teclado | El cuerpo del diálogo se desplaza (858 px de contenido en 621) pero no tiene `tabindex` ni contenido enfocable: con el foco donde lo deja la app, AvPág y las flechas no lo mueven. axe lo marca como `scrollable-region-focusable` (serio). |

## 4. Detalle de cada hallazgo

### F-101 · MEDIA · El link impreso en el PDF sale cortado

- **Pasos:** abrir `BASE&model=TZP-35&rear_unit=manure_spreader_discs&extensions=1&cover=platform&tyres=850_40_r26_5&steering_axle=1`; botón «Summary»; «Download PDF»; abrir el PDF.
- **Viewport:** 1366×800 (el PDF es el mismo desde el paso 5 y desde la confirmación del pedido).
- **Esperado:** el link del pie abre la misma configuración que describe el documento (KZ-A8HXR72, €83,500), también si alguien lo copia del papel.
- **Obtenido:** el texto impreso termina en `…/?model=TZP-35&rear_unit=manure_spreader_discs`, cortado en el margen derecho sin puntos suspensivos ni salto de línea. Ese link abre un TZP-35 con esparcidor de discos sin suplementos, sin plataforma, con cubiertas de serie y sin eje direccional: €64,700 en lugar de €83,500. En el TZP-39 completo el link impreso termina en `&cover=plat`; al abrirlo la app descarta la cubierta y los demás extras (€78,700 en lugar de €104,600). La zona clicable del PDF sí lleva la dirección completa.
- **Repetición:** 5 de los 6 PDF generados (todos los que tienen una consulta más larga que el renglón) y otra vez desde el paso 5.
- **Evidencia:** `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r2/pdf/tzp35-discos.pdf` y `.txt`, `tzp39-completa.pdf`, `tzp22-esparcidor.pdf`, `tzp27-3-cardan-mano.pdf`, `tzp46-sinfin-supl.pdf`; captura `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/pdf-tzp35-discos-110-1.png`.

### F-102 · MEDIA · En celular el aviso largo queda cortado

- **Pasos:** con toques. Dejar armado un TZP-39 con Beet reloader, 650/55 R26.5, suspensión hidráulica y eje direccional (`BASE&rear_unit=beet_reloader&tyres=650_55_r26_5&suspension=hydraulic&steering_axle=1`); ir al paso 1; tocar «ATLANT TZP-22».
- **Viewport:** 320×568, 360×740, iPhone 13 (390×664 útiles), 568×320 y 740×360 apaisados.
- **Esperado:** el aviso con las cuatro opciones que se perdieron se lee entero (o se puede desplazar).
- **Obtenido:** el aviso mide más que el visor 3D sobre el que se dibuja y queda cortado en su borde inferior. En iPhone 13 y 360×740 se ven 3 de los 4 párrafos (no se ve «Steering axle is not available… and was removed from your configuration.»); en 320×568 se ven 2 de 4; en 568×320 apaisado, 1 de 4; en 740×360 la última línea queda debajo de la barra del visor. Al desplazar la página el aviso se corre y aparece el final, pero entonces el principio queda debajo de los botones «See it in action» y Compare; en 320×568 y 568×320 el final no se llega a leer de ninguna forma. El aviso además tapa la barra del visor mientras está.
- **Lo que sí funciona:** dura lo suficiente, tiene botón de cierre de 44 px y cada fila afectada conserva su nota. En 412×915 y 390×844 entra entero.
- **Repetición:** 2 pasadas por tamaño en `r2-28-movil-repro` y antes en `r2-22-r1-movil`.
- **Evidencia:** `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/repro-aviso-largo-iPhone13.png`, `repro-aviso-largo-320x568.png`, `repro-aviso-largo-360x740.png`, `repro-aviso-largo-apaisado-568x320.png`, `repro-aviso-largo-iPhone13-tras-arrastre.png`; datos en `resultados-r2/28-movil-repro-datos.json`.

### F-103 · BAJA · Menú More en celular: opciones tapadas

- **Pasos:** tocar «···» en la barra del visor.
- **Viewport:** iPhone 13 y 320×568 (vertical); 568×320 (apaisado).
- **Esperado:** las tres partes del menú (Rotate automatically, Graphics quality, Credits) a la vista y tocables.
- **Obtenido:** en iPhone 13 y 320×568 la fila «Credits» (y 222–266) queda debajo de la barra del visor y el interruptor de «Rotate automatically» debajo del botón flotante Compare. En 568×320 el menú empieza en x = −28: se cortan los íconos y la etiqueta «Auto». En 360×740 y 412×915 se ve completo. Credits sigue disponible en el menú «···» del encabezado.
- **Repetición:** 2 pasadas por tamaño.
- **Evidencia:** `capturas/r2/repro-menu-more-iPhone13.png`, `repro-menu-more-320x568.png`, `repro-menu-more-apaisado-568x320.png`.

### F-104 · BAJA · Tras un error de envío el foco se pierde

- **Pasos:** abrir Order, completar los campos, enviar con Enter o con clic mientras el servidor responde 500 (interceptado).
- **Viewport:** 1366×800.
- **Esperado:** el foco queda en el botón de envío o va al mensaje de error, para reintentar sin buscar.
- **Obtenido:** aparece el mensaje correcto («Our server could not save your order…») pero `document.activeElement` es el cuerpo de la página; el Tab siguiente no arranca desde el botón. Solo en el caso 400 con campo marcado el foco va al campo.
- **Repetición:** 2 pasadas con clic en todos los tipos de error (`r2-23-form`) y 2 con teclado (`r2-27-foco-atajos`; en una de ellas el foco estuvo un instante en el botón y después pasó al cuerpo).
- **Evidencia:** `capturas/r2/form-foco-tras-error.png`; `resultados-r2/27-foco-atajos-datos.json` (`focoError_p1`, `focoError_p2`).

### F-105 · BAJA · Un aviso viejo contradice el estado

- **Pasos:** en el paso 2 elegir «Reloading auger» (se agregan los cardanes), volver a «Standard tailgate» (aparece «Shaft set removed: this rear unit does not use the tractor PTO. You can add it back in the Rear unit step.») y enseguida marcar «Shaft set» a mano.
- **Viewport:** 1366×800.
- **Esperado:** el aviso «Shaft set removed…» se va cuando el usuario vuelve a agregar el juego de cardanes.
- **Obtenido:** el juego de cardanes queda marcado y el aviso de que se quitó sigue a la vista hasta cumplir sus ~9,5 s.
- **Repetición:** 2 pasadas. **Evidencia:** captura `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/aviso-viejo-contradice.png`; `resultados-r2/27-foco-atajos-datos.json` (`avisoViejo_p1`, `avisoViejo_p2`).

### F-106 · BAJA (criterio) · La confirmación del pedido no muestra el total

- **Pasos:** enviar un pedido (el real n.º 1 y los interceptados).
- **Esperado / obtenido:** la confirmación muestra referencia, número de configuración y «What happens next», pero no el precio indicativo que se envió (€79,100 en el envío real). El encabezado del formulario sí lo mostraba antes de enviar. Es de criterio: el PDF que ofrece la misma pantalla lo trae.
- **Repetición:** 2 pasadas interceptadas, 8 tamaños de celular y el envío real. **Evidencia:** `capturas/r2/envio-real-1-confirmacion.png`, `capturas/r2/form-exito.png`.

### F-107 · BAJA (criterio) · «Copy summary» no incluye el link

- **Pasos:** Summary → «Copy summary» → pegar.
- **Obtenido:** el texto trae modelo, número KZ, fecha, datos clave, opciones por grupo y totales, sin la dirección para volver a abrir la configuración (el PDF y Share sí la dan). 6 configuraciones, 1366×800. **Evidencia:** `resultados-r2/25-nuevo-datos.json` (campo `copy` de cada configuración; es texto del portapapeles, no hay captura que lo muestre) y `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/resumen-tzp39-completa.png` (el diálogo del que se copia).

### F-108 · BAJA (criterio) · Atajos de una sola tecla

- **Pasos:** con el foco en una tarjeta de modelo (por ejemplo después de elegirla con las flechas), apretar R.
- **Obtenido:** la configuración vuelve a la base («Configuration restarted: back to the base ATLANT TZP-39.»). El aviso con «Undo» dura unos 9 s. Los atajos de una tecla (R, P, D, T, E, A, F, 1–7) no se pueden desactivar ni cambiar; para quien usa dictado o teclea por error es fácil perder el armado. No actúan dentro de campos de texto ni con un diálogo abierto, y eso está bien.
- **Viewport:** 1366×800. **Repetición:** 2 pasadas. **Evidencia:** captura `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/atajo-R-reinicia.png`; `resultados-r2/27-foco-atajos-datos.json` (`rEnRadio_p1`, `rEnRadio_p2`).

### F-109 · BAJA (criterio) · Privacy no menciona todo lo que se envía

- **Obtenido:** el cuerpo del pedido lleva `config`, `configNumber`, `contact`, `clientTotal`, `locale` y `userAgent`. El texto de Privacy dice: «The details you type in the order form are sent only when you press “Send order”, together with the configuration…». No nombra el identificador del navegador ni el idioma. Tampoco menciona la copia de la app que el navegador guarda para funcionar sin conexión (no son datos personales).
- **Pasos:** menú «···» → Privacy; comparar con el cuerpo de un pedido. **Viewport:** 1366×800.
- **Evidencia:** captura `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/dialogo-Privacy.png`; `resultados-r2/75-envio-real-1.log` (cuerpo enviado) y `resultados-r2/29-textos-datos.json` (texto de Privacy), 2 lecturas.

### F-110 · BAJA (visual) · Franja bajo el total fijo del diálogo Summary

- **Pasos:** `BASE&rear_unit=beet_reloader&extensions=1&cover=platform&tyres=650_55_r26_5&suspension=hydraulic&steering_axle=1`, Summary, 1366×800.
- **Obtenido:** la fila «Indicative total» queda fija abajo (y 661–700) y el área que desplaza termina en 714: en esos 14 px se ve pasar el texto del desglose («6 × €1,300 per wheel», «Suspension: Hydraulic suspension»). **Evidencia:** `capturas/r2/resumen-tzp39-completa.png` y `capturas/r2/precios-ocultos-summary.png` (2 capturas distintas); medida en `resultados-r2/29-textos-datos.json`.

### F-111 · BAJA (criterio) · Technical data en apaisado angosto

- **Pasos:** 568×320 apaisado, solapa «Technical data».
- **Obtenido:** 17 de las 18 etiquetas de la columna «Status» (Published / Estimated) quedan fuera del borde derecho (x 507–581 en una pantalla de 568). Arrastrando de costado se llega a leerlas; no hay sombra ni indicio de que la tabla sigue. En 740×360 y en vertical entra entera.
- **Repetición:** 2 pasadas. **Evidencia:** `capturas/r2/repro-tecnicos-apaisado-568x320.png`, `repro-tecnicos-apaisado-568x320-tras-arrastre.png`.

### F-112 · BAJA · El resumen no se desplaza con teclado desde donde queda el foco

- **Pasos:** `BASE&rear_unit=beet_reloader&extensions=1&cover=platform&tyres=650_55_r26_5&suspension=hydraulic&steering_axle=1`; Tab hasta «Summary», Enter; apretar AvPág y ↓.
- **Viewport:** 1366×800 y 1280×720.
- **Esperado:** el contenido del diálogo baja y se llega a leer el final del desglose sin mouse.
- **Obtenido:** el foco queda en «Close» y el contenido no se mueve (desplazamiento 0 después de AvPág y tres ↓). El cuerpo del diálogo no tiene `tabindex`, rol ni nombre. En este Chromium un Tab más lleva el foco al cuerpo, porque el navegador hace enfocables las zonas con desplazamiento, y ahí las flechas sí funcionan; en un navegador que no lo haga (Safari) no queda forma de bajar con teclado. No pude probar Safari (ver sección 7). La fila del total queda fija y visible; lo que no se alcanza son las últimas líneas del desglose y las notas.
- **Repetición:** 4 corridas (2 tamaños × 2 pasadas) en `r2-118-resumen-teclado2` y la regla `scrollable-region-focusable` de axe-core 4.14.1.
- **Evidencia:** `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r2/118-resumen-teclado2-datos.json`, `capturas/r2/resumen-teclado2-1366x800.png`, `capturas/r2/a11y-axe-escritorio-di_logo_Summary.png`.



## 5. Lo que se probó y pasó

| Tanda (guion) | Qué cubre | Verif. | Defectos reales que salieron de ahí |
|---|---|---|---|
| `r2-00-oraculo` | Mi cálculo de precios contra los 7 `pricing.checks` del JSON | 7 | ninguno |
| `r2-10-matriz` | 7 modelos × 5 pasos × todos los controles, con clics | 40.064 | ninguno |
| `r2-11-links` | 131 links de la matriz reabiertos: misma configuración, precio y número | 657 | ninguno |
| `r2-100-aleatorio` | 300 selecciones al azar (semilla 20261222) y 63 caminatas de clics reales (32 con la semilla 20261222 y 31 con la 4242) | 16.893 | ninguno |
| `r2-21-r1-escritorio` | Hallazgos de la ronda 1 en escritorio, 2 pasadas | 402 | ninguno |
| `r2-22-r1-movil` | Celular: 5 tamaños verticales × 2 y 3 apaisados | 650 | F-102, F-111 |
| `r2-28-movil-repro` | Segunda y tercera reproducción en celular | 72 | F-102, F-103, F-111 |
| `r2-23-form` | Pedido interceptado, 2 pasadas | 208 | F-104, F-106 |
| `r2-25-nuevo` | Summary, número, fecha, vistas, PDF, Share, menú, atajos, calidad | 453 | F-101, F-107 |
| `r2-27-foco-atajos` | Foco, Tab en los 8 diálogos, flechas, avisos, F-033 | 158 | F-104, F-105, F-108 |
| `r2-29-textos` | Textos de Privacy, Credits y atajos; fila fija del total | 8 | F-109, F-110 |
| `r2-46-comparador-carga`, `r2-61-pestanas-repro` | Comparador: cargar, quitar, dos pestañas | 38 | ninguno |
| `r2-51-accion`, `r2-52-dibujo`, `r2-53-eje-direccional` | Secuencia por equipo, zoom, PNG, tractor por modelo, opciones que cambian el dibujo | 149 | ninguno |
| `r2-60a-urls` | Direcciones inválidas | 736 | ninguno |
| `r2-60b-robustez`, `r2-60c-sinwebgl-pestanas`, `r2-62-robustez-repro` | Almacenamiento, 404, sin WebGL, sin JavaScript, sin conexión, red lenta, 8 pestañas | 489 | ninguno |
| `r2-90-tech` | Technical data contra el JSON | 593 | ninguno |
| `r2-110-a11y`, `r2-117`, `r2-118` | axe-core, tabulación, contraste, zoom, teclado en Summary | 2.326 | F-112 |
| `r2-120-cabeceras` | Cabeceras, rutas, almacenamiento, recursos | 234 | ninguno |
| `r2-75-envio-real` | Los 2 envíos reales | 18 | F-106 (confirmado) |
| **Total** | | **64.155** | |

Nota sobre las caminatas al azar: la consigna pedía 100. El reloj del contenedor dejó completar 32 antes de mi tope de 40 minutos y otras 31 en una segunda corrida con otra semilla: 63 en total, todas con precio, desglose y reglas correctos. Las 300 selecciones al azar sí se completaron (261 configuraciones distintas).

**Precios, reglas y pasos (7 modelos, clics reales).** En cada modelo recorrí los cinco pasos y todos los controles. Después de cada clic: precio visible = `data-total` = suma del desglose = oráculo; disponibilidad de cada opción según el JSON, con su explicación; reglas (los equipos con toma de fuerza agregan el juego de cardanes, con aviso y anuncio en la región viva; los cardanes marcados a mano se conservan); número `KZ-…` estable para la misma configuración y distinto entre configuraciones; sin desborde, sin `undefined` / `NaN` / claves crudas; sin piezas cruzadas en el 3D; consola y red limpias. 40.064 verificaciones, 0 fallas.

**Resumen con número, fecha, tres vistas y PDF.** 6 configuraciones: el diálogo Summary abre con Enter, muestra número bien formado, fecha «23 December 2026», datos clave y desglose por grupos iguales al oráculo, y tres vistas distintas (general, lateral, trasera) con texto alternativo. El PDF (A4, 1 página, nombre `kobzarenko-atlant-<modelo>-KZ-….pdf`) trae el mismo número, fecha, modelo, equipo, cada extra con su importe, total, «Indicative price, excl. VAT», dimensiones iguales al resumen y las tres imágenes. El mismo PDF baja desde el paso 5 y desde la confirmación del pedido. Share desde Summary conserva el número y el link reproduce la configuración. Único defecto: F-101.

**Menú «···» y atajos.** Restart vuelve a la base y al paso 1, con «Undo» que restaura configuración, paso y precio; las comparaciones guardadas se conservan. Hide prices quita todo importe de pantalla principal, cinco pasos, Summary, Copy summary, PDF, Order, Compare y avisos, persiste al recargar y se revierte con P. Keyboard shortcuts lista 13 filas y todas hacen lo que dicen (1–7 cámaras incluidas Top e Inside, ← → pasos, D, T, E, A, Espacio, F, P, R, ?, Esc); no actúan con Ctrl/Alt/Meta, ni dentro de un campo de texto, ni detrás de un diálogo abierto. Credits y Privacy abren, reciben el foco y lo devuelven al cerrar. Calidad Auto / Low / Medium / High se guarda y persiste.

**«See it in action».** En los 6 equipos la secuencia pasa por apertura, etapa 1, etapa 2 y retorno, con cartel por fase, barra de progreso de 4 tramos, cortes de cámara (2 a 4 detectados), anuncio de inicio y fin en la región viva, botón que pasa a «Stop» y, al terminar, «Play again». Sin piezas cruzadas. Con el sinfín aparece el camión receptor y con los esparcidores la franja esparcida (capturas `capturas/r2/accion-*.png`). Parar a mitad, Escape, cambiar de equipo a mitad y abrir Summary en marcha no rompen nada. Con «reducir movimiento» la secuencia se saltea y lo anuncia («Animation skipped (reduced motion). The trailer is shown unloaded.»).

**Visor.** Cámaras 1 a 7 (Overview, Side, Rear, Axles, Hitch, Top, Inside) sin piezas cruzadas; Field / Studio; Dimensions con cotas iguales al resumen; tractor visible u oculto y en cuatro tamaños según la potencia del modelo (150–200, 220–250, 250–300 y 300–350 hp: alto 2,75 / 2,98 / 3,20 / 3,42 m); zoom con tope en los dos sentidos; captura PNG opaca con nombre de modelo; pantalla completa. Con clics en el TZP-39, cada opción cambia la imagen del visor (2 pasadas): los 5 equipos traseros, el juego de cardanes, los suplementos, las guías, la plataforma, las dos cubiertas disponibles, la suspensión hidráulica y el eje direccional. Observación, no defecto: el eje direccional solo agrega una pieza chica en la lanza y desde la cámara Axles la imagen queda idéntica.

**Pedido (interceptado).** Validación de obligatorios, emails, espacios, consentimiento; textos maliciosos y largos viajan como texto; doble clic + Enter produce un solo envío; cada tipo de error tiene su mensaje y conserva los datos; la confirmación reemplaza al formulario; el campo trampa está oculto; el cuerpo lleva la configuración, el número y el total del oráculo.

**Comparador.** Guardar A y B, cargar con la configuración actual sin guardar (el botón dice qué reemplaza), Remove con Undo, foco después de Remove, dos y ocho pestañas a la vez, almacenamiento bloqueado o lleno, contenido basura en `compare:v1` (11 variantes, incluido HTML en nombre y miniatura: no se ejecuta nada).

**Robustez.** 736 verificaciones sobre direcciones inválidas (modelos y opciones inexistentes, valores repetidos, mayúsculas, espacios, HTML y scripts en parámetros, parámetros enormes, combinaciones prohibidas): siempre abre una configuración válida, con precio del oráculo, sin ejecutar nada y avisando cuando corrige. `last-config` con 16 variantes de basura: abre la base o restaura lo válido con «Your last configuration was restored.». Calidad guardada inválida: usa la baja. 404 en cada archivo del 3D: cartel claro y la configuración y el pedido siguen funcionando. Pérdida de contexto WebGL: «Restoring 3D view…» y se recupera. Sin conexión: la página recarga desde la copia guardada con la misma configuración y precio; el pedido responde «There is no connection…» y conserva los datos. Red lenta (400 kbit/s, 400 ms): interfaz usable a los 3,2 s, 3D listo a los 13,4 s con barra de progreso. Sin WebGL y sin JavaScript: ver F-038 y F-035.

**Celular.** 5 tamaños verticales (320, 360, 390, 412 px e iPhone 13) × 2 pasadas y 3 apaisados: visor 3D fijo arriba al desplazar, barra de precio pegada abajo, sin desborde horizontal, objetivos de 44 px, campos de 16 px, cotas sin cortar, menús, pedido completo con toques (interceptado), resumen del paso 5 con las tres vistas, desglose, comparador, Share, Technical data y secuencia. En apaisado la disposición pasa a dos columnas (visor a la izquierda, opciones a la derecha). Defectos: F-102, F-103, F-111.

**Technical data.** 593 verificaciones contra el JSON en los 7 modelos y con opciones: cada fila con su valor y su estado (Published / Estimated), fila «as configured» según la cuenta de `SUPUESTOS.md`. 0 fallas.

**Accesibilidad.** axe-core 4.14.1 en 19 estados de escritorio y los de celular que mi guion pudo abrir: una sola regla con violación (F-112). Orden de tabulación lógico (28 paradas en el paso 1), la primera parada es «Skip to options», foco visible de 2 px en todas las paradas, nombres y roles en visor, barra, tablas y precio, grupos de opciones con nombre, zoom 150 / 200 / 400 %, letra base al 200 %. Los diálogos son nativos: al dar la vuelta con Tab el foco pasa por la interfaz del navegador y vuelve al diálogo; nunca cae en la página de atrás.

**Cabeceras y privacidad.** CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow`, `robots.txt` con `Disallow: /`; sin cookies; ningún pedido a otros dominios (25 recursos, todos del propio sitio, unos 3,1 MB); sin enlaces salientes; consola limpia salvo avisos del render por software. En el navegador quedan cuatro claves de `localStorage`, una de `sessionStorage`, una caché y un service worker (para la recarga sin conexión).

### Fallas de mis guiones que no son defectos de la demo

Las cuento aparte para que los números de los archivos se entiendan:

- `r2-21`: 14, por leer `pose()` con un formato viejo y por esperar el comportamiento anterior en F-025 y F-037. Revisadas a mano con los datos guardados.
- `r2-22`: 28. El «aviso largo» y «Technical data: sin desborde» son F-102 y F-111; el resto son controles de 44 px dentro de una tabla que se desplaza de costado, tarjetas que ya estaban debajo del visor fijo, y una medida («lugar libre debajo del visor») que no aplica en apaisado.
- `r2-23`: 4 = F-106 (2) y el paso del foco por la interfaz del navegador en un diálogo nativo (2).
- `r2-25`: 17 = F-107 (6), cortes de renglón de `pdftotext` (4), una expectativa equivocada sobre la región viva y 6 mediciones hechas después de que la app restaurara el paso guardado.
- `r2-27`: 20 = paso del foco por la interfaz del navegador (16), F-104 (1), F-105 (2) y un umbral mío demasiado exigente para un aviso de 4 palabras que dura 3,6 s.
- `r2-28`: 26, todas F-102, F-103 y F-111.
- `r2-29`: 2, por un sondeo mal planteado de la fila fija (F-110 está medido aparte).
- `r2-46`: 4, por esperar el nombre viejo del botón (F-031 está arreglado).
- `r2-51`: 5, por umbrales míos (cantidad de muestras; «alejar no más de 1,7 veces»).
- `r2-52`: 6. Para la plataforma, la suspensión hidráulica y el eje direccional la lista de piezas que expone el gancho de pruebas no cambia de nombre, pero la imagen sí cambia (comparada píxel a píxel).
- `r2-100`: 141 en la primera corrida y 95 en la segunda, de dos tipos. Mi expresión esperaba «not available» y en los pasos que no están a la vista la app usa «Only on TZP-39» y similares (la matriz ya había comprobado el texto del paso visible). Y mi modelo de la caminata todavía quitaba los cardanes marcados a mano, que ahora se conservan (F-030). Las otras 68 y 69 líneas son el corte por tiempo: al vencer el tope se cierra el navegador y las caminatas restantes anotan una excepción; no las cuento como verificaciones.
- `r2-60b` y `r2-60c`: 4. Una lectura hecha a los 3 s, antes de que apareciera el mensaje de F-035, y tres veces el mismo clic mal dirigido a la casilla de consentimiento. Repetido bien en `r2-62` (18 verificaciones, 0 fallas).
- `r2-110`: 37 menos 1 (F-112). Contraste «1:1» medido durante la animación de apertura del comparador, contraste por imagen sobre el 3D, grupos con nombre en el `radiogroup` y no en el `fieldset`, y controles que mi guion no encontró en celular.
- `r2-117`: 10. Mi guion apretó Espacio con el foco en «Close» y cerró el diálogo; repetido bien en `r2-118`.
- `r2-120`: 1, por esperar que no hubiera `sessionStorage` ni caché (ahora las hay, a propósito).

## 6. Envíos reales del formulario

Hice los dos envíos permitidos, con empresa `AUDIT TEST` y email `audit@example.com`. Todo lo demás fue interceptado (y una barrera en mi librería aborta cualquier otro POST a `/api/quote`).

| N.º | Hora (UTC) | Desde | Configuración | Total | Respuesta |
|---|---|---|---|---|---|
| 1 | 23/12/2026 11:52:59 | Escritorio 1366×800 | TZP-39 + Manure spreader + cardanes + suplementos + guías + 650/50 R22.5 | €79,100 | 201 `{"id":"b53996e1-8dfd-40be-a2d9-3f906b52a9c1","configNumber":"KZ-PV6C3GS"}`. Pantalla de confirmación con esa referencia y ese número. |
| 2 | 23/12/2026 11:56:39 | Celular 390×844 | TZP-22 + Reloading auger + cardanes + 850/40 R26.5 (€49,500), con `clientTotal` alterado a 1 y `configNumber` alterado a `KZ-0000000` en el camino, a propósito, y dicho en el mensaje del pedido | — | 400 `{"error":"invalid","fields":["configNumber"]}`. La pantalla mostró «This configuration could not be read by the server. Close this form, review the options and try again.» y conservó los datos. No quedó pedido guardado, que yo pueda ver. |

En la base debería haber un solo pedido mío de esta ronda (`b53996e1-…`), además de los dos de la ronda 1. Evidencia: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r2/envios-reales.json`, `75-envio-real-1.log`, `75-envio-real-2 tamper.log`; capturas `capturas/r2/envio-real-1-confirmacion.png` y `envio-real-2-confirmacion.png`.

## 7. Lo que no se pudo probar y por qué

- **Otros navegadores.** En el contenedor solo está Chromium; WebKit (Safari) y Firefox no están instalados y la consigna prohíbe instalarlos. Todo lo de «iPhone 13» es Chromium con el tamaño, el toque y el identificador de un iPhone, no Safari real. Queda sin ver en Safari: el teclado en pantalla sobre el formulario, la barra de direcciones que cambia el alto útil, y F-112.
- **Portapapeles real** (F-042). El navegador sin pantalla no deja leer lo que quedó copiado; comprobé el texto por interceptación y el caso de permiso negado.
- **Rendimiento y fluidez.** El render es por software, sin GPU, y el reloj del contenedor se atrasa y se detiene por tramos (hubo pausas de varios minutos y dos reinicios). No informo cuadros por segundo ni tiempos de animación como defecto; las duraciones de avisos se midieron con el reloj del navegador y pueden estar estiradas.
- **Lector de pantalla real.** Revisé roles, nombres, regiones vivas y axe; no hay lector de pantalla en este entorno.
- **Del lado del servidor.** No sé qué total guarda el servidor ni si llega algún correo (F-044). Tampoco probé el límite de pedidos (429) con envíos reales: habría que superar los 2 permitidos; el mensaje se probó interceptado.
- **Pantalla completa y descarga en un dispositivo real.** La tecla F y el botón entran y salen de pantalla completa en Chromium sin pantalla; no se puede ver el resultado en un monitor.
- **Audio.** No hay; la demo no parece usarlo.
- **37 de las 100 caminatas de clics al azar.** Se completaron 63 (ver nota de la sección 5). Las combinaciones en sí están cubiertas por la matriz y por las 300 selecciones.
- **Aislar el total en F-044.** Gasté el segundo envío real alterando dos campos a la vez; el servidor nombró solo el número de configuración.
- **Technical data, comparador y Share en los tamaños de celular con la profundidad de la ronda 1.** Los abrí y medí en los 8 tamaños (desborde, objetivos, foco), pero los guiones largos `r2-80-movil`, `r2-40-comparador`, `r2-20-modales`, `r2-30-summary-share` y `r2-50-visor`, que había adaptado de la ronda 1, no llegaron a correr: lo que cubrían quedó repartido entre `r2-22`, `r2-25`, `r2-27`, `r2-46` y `r2-51`, con menos casos por pantalla.
- **axe en los diálogos de celular** (Summary, Order, comparador con A y B): mi guion buscó los botones de escritorio y no los abrió. En celular axe pasó sobre los pasos, Technical data, menús, Share, Price details y el aviso.

## 8. Archivos

- Guiones: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/scripts/r2-*.mjs` (cola: `r2-cola.sh`).
- Resultados: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r2/` (un `.json` y un `.log` por tanda; `cola.log` con el orden y la hora).
- Capturas: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r2/`.
- PDF descargados: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r2/pdf/`.
