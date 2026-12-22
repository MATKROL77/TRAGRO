# Auditoría funcional · Ronda 1 · Configurador Kobzarenko ATLANT TZP

- **Sitio auditado:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=2f749dfeef` (en adelante `BASE`)
- **Fecha:** 22/12/2026 · **Método:** caja negra, Chromium headless con render por software (sin GPU), una sola instancia de navegador.
- **Estado:** ronda cerrada por cambio de alcance del coordinador. No se corrieron tandas nuevas después del aviso; este informe sale solo de lo ya guardado en `resultados/`.
- **Oráculo:** `docs/kobzarenko/kobzarenko-tzp-config.json` (precios, disponibilidad, reglas) y `SUPUESTOS.md`. No se leyó el código de la app.
- No se arregló ni se tocó nada fuera de `auditoria/funcional/`.

## 1. Resumen

| | |
|---|---:|
| Verificaciones ejecutadas | **57.299** |
| Verificaciones que no pasaron | **630** |
| · por defectos confirmados (2 o más reproducciones) | 232 |
| · por cosas vistas una sola vez o de criterio, «a confirmar» | 197 (180 son una sola causa: F-041) |
| · por errores de mi guion, revisados a mano (no son defectos) | 201 (164 son una cascada tras un toque perdido, ver F-003) |

**Hallazgos confirmados (2 o más reproducciones): 29** → BLOQUEANTE 0 · ALTA 0 · MEDIA 5 · BAJA 24.
**Hallazgos «a confirmar» (vistos una vez o sospechosos de ser del guion): 15** → 1 con severidad probable MEDIA, 11 BAJA, 2 que pueden ser de mi guion o del contenedor y 1 que solo se puede resolver mirando el servidor.

Lo central funciona: el precio, la disponibilidad por modelo, las reglas, el desglose y los links compartidos coincidieron con el JSON en las 37.395 verificaciones de la matriz con clics reales y en las 526 de links, sin una sola diferencia. No hubo errores de consola, pedidos fallidos ni pedidos a otros dominios en ninguna tanda. Nada de lo encontrado impide configurar ni pedir.

Los cinco hallazgos más importantes:

| Id | Severidad | En una línea |
|---|---|---|
| F-001 | MEDIA | Las dimensiones totales no coinciden entre las cotas 3D, el Summary/Copy/Compare y Technical data cuando hay otras cubiertas o suplementos. |
| F-002 | MEDIA | El aviso que lista las opciones que se perdieron al cambiar de modelo tiene 52 palabras y dura unos 3 segundos, sin forma de pausarlo ni cerrarlo. |
| F-003 | MEDIA | En celular el aviso aparece encima de las tarjetas de opciones, tapa precio y descripción y se queda con el toque. |
| F-004 | MEDIA | En pantallas bajas (1024×600, o 1366×768 con zoom 150 %) los botones del pie de «Price details» quedan cortados y no se pueden alcanzar. |
| F-005 | MEDIA | En celular el botón de compartir (solo ícono) no tiene nombre para lectores de pantalla. |

Sigue en importancia F-031 (a confirmar, MEDIA probable): en el comparador, el botón principal «Save current as A, then load» reemplaza la configuración A que el cliente ya había guardado.

## 2. Tandas

| Tanda (ítem de la matriz) | Script | Verificaciones | No pasaron | Estado |
|---|---|---:|---:|---|
| Oráculo propio vs `pricing.checks` del JSON | `00-oraculo` | 7 | 0 | completa |
| 1 · Matriz modelo × paso × control, clics reales (7 modelos) | `10-matriz` | 37.395 | 0 | completa |
| 1 · Links compartidos: 131 URLs recargadas en contexto limpio | `11-links` | 526 | 0 | completa |
| 2 · Modales y menús con teclado (4 tamaños de ventana) | `20-modales` | 548 | 24 | completa |
| 3 · Summary, Copy y Share (21 configuraciones) | `30-summary-share` | 1.047 | 30 | completa |
| 4 · Comparador | `40-comparador` | 285 | 2 | completa |
| 3/4/9 · Reproducciones: comparador, portapapeles, dimensiones | `45-repro` | 90 | 54 | completa (2 pasadas) |
| 4 · Reproducción: aviso al cargar una guardada | `46-comparador-carga` | 26 | 2 | **pasada 2 cortada** |
| 5 · Barra del visor y «See it in action» | `50-visor` | 238 | 4 | completa (corrida 2 veces) |
| 5 · Visor: tractor oculto verificado por imagen | `55-visor-extra` | 10 | 0 | completa (2 pasadas) |
| 6 · URLs inválidas (46 casos) y rutas raras | `60a-urls` | 736 | 2 | completa |
| 6 · Storage bloqueado/lleno/basura, archivos 404, contexto WebGL, offline, red lenta | `60b-robustez` | 396 | 10 | completa |
| 6 · prefers-reduced-motion | `60b-robustez motion` | 11 | 0 | completa |
| 6 · Sin WebGL y 8 pestañas | `60c-sinwebgl-pestanas` | 89 | 3 | completa |
| 7 · Formulario de pedido (todo interceptado) | `70-form` | 108 | 3 | completa (corrida 2 veces) |
| 7 · Envíos reales (2) y validación del servidor | `75-envio-real` | 40 | 0 | completa |
| 8 · Celular: iPhone 13 y 320/360/390/412 px con toques | `80-movil` | 7.887 | 201 | completa (corrida 2 veces) |
| 8 · Reproducción: toques con el aviso visible | `85-repro-movil` | 45 | 8 | completa (2 pasadas) |
| 9 · Datos técnicos vs JSON, modelo por modelo | `90-tech` | 574 | 33 | completa |
| 10 · Al azar con semilla 20261222: 300 selecciones | `100-aleatorio` (parte A) | 4.739 | 180 | completa; **parte B incompleta** |
| 11 · Accesibilidad: axe-core, contraste, foco, roles, zoom | `110-a11y` | 2.246 | 49 | completa (4 estados sin evaluar, ver §7) |
| 11 · Reproducciones de accesibilidad | `115-a11y-repro` | 44 | 22 | completa (2 pasadas) |
| 12 · Cabeceras y privacidad | `120-cabeceras` | 212 | 3 | completa |
| **Total** | | **57.299** | **630** | |

Los números salen de `resultados/<tanda>.json` con `node scripts/99-resumen.mjs` (no abre navegador). Para la tanda 10 el archivo válido es `resultados/100-aleatorio-run1.json`; `100-aleatorio.json` quedó contaminado porque corté esa corrida y no debe usarse.

### De dónde salen las 630 que no pasaron

| Tanda | No pasaron | Defecto confirmado | A confirmar | Error de mi guion |
|---|---:|---:|---:|---:|
| 20-modales | 24 | 22 (F-004: 14, F-009: 8) | 2 (el pedido no entra entero a 1024×600 y 911×512, pero se desplaza por dentro: no es defecto) | 0 |
| 30-summary-share | 30 | 28 (F-001) | 2 (portapapeles en headless, F-042) | 0 |
| 40-comparador | 2 | 0 | 0 | 2 (no contemplé el aviso «not saved») |
| 45-repro | 54 | 46 (F-001: 40, F-016: 6) | 0 | 8 (mismo aviso; «Remove» deja el casillero vacío, que es correcto) |
| 46-comparador-carga | 2 | 0 | 1 (F-031) | 1 (excepción al cortarse la corrida) |
| 50-visor | 4 | 4 (F-017: 2, F-019, F-020) | 0 | 0 |
| 60a-urls | 2 | 0 | 2 (F-037) | 0 |
| 60b-robustez | 10 | 4 (F-015) | 2 (F-035) | 4 (3: busqué el cartel en otro elemento; 1: selector nulo, repetido bien en `motion`) |
| 60c-sinwebgl-pestanas | 3 | 0 | 3 (F-032: 1, F-038: 2) | 0 |
| 70-form | 3 | 3 (F-011, F-012, F-014) | 0 | 0 |
| 80-movil | 201 | 37 (F-007: 29, F-006: 5, F-008: 3) | 0 | 164 (cascada tras un toque perdido a 360×740, ver F-003) |
| 85-repro-movil | 8 | 8 (F-003) | 0 | 0 |
| 90-tech | 33 | 33 (F-001) | 0 | 0 |
| 100-aleatorio (A) | 180 | 0 | 180 (F-041) | 0 |
| 110-a11y | 49 | 33 (F-005: 10, F-026: 12, F-024: 10, F-002: 1) | 5 (F-033: 2, F-034, F-036, F-043) | 11 (contraste por imagen 3, primera parada 1, nombre de Message 1, título 1, grupos 5) |
| 115-a11y-repro | 22 | 12 (F-025, F-002, F-024, F-027, F-026, F-006: 2 cada uno) | 0 | 10 (grupos 8: el `radiogroup` interno sí tiene nombre; «llegar al grupo de modelos» 2: la página había restaurado otro paso) |
| 120-cabeceras | 3 | 2 (F-028) | 0 | 1 (hay una clave propia en sessionStorage, sin datos personales) |
| **Total** | **630** | **232** | **197** | **201** |

## 3. Hallazgos confirmados (2 o más reproducciones)

Convención de URL: `BASE` + parámetros. Ejemplo: `BASE&model=TZP-27&tyres=710_50_r26_5&extensions=1` es
`https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=2f749dfeef&model=TZP-27&tyres=710_50_r26_5&extensions=1`.
«Configuración completa» = `BASE&model=TZP-39&rear_unit=beet_reloader&extensions=1&cover=platform&tyres=650_55_r26_5&suspension=hydraulic&steering_axle=1` (total €104.600).

| Id | Sev. | Dónde | Qué pasa |
|---|---|---|---|
| F-001 | MEDIA | Dimensiones | Tres valores distintos para la misma configuración (cotas 3D, Summary/Copy/Compare, Technical data) |
| F-002 | MEDIA | Aviso (toast) | 52 palabras en unos 3 s, sin pausa ni cierre |
| F-003 | MEDIA | Celular | El aviso tapa tarjetas de opción y se queda con el toque |
| F-004 | MEDIA | Price details | Botones del pie cortados e inalcanzables en ventanas bajas |
| F-005 | MEDIA | Celular, accesibilidad | Botón Share sin nombre accesible |
| F-006 | BAJA | Celular, pedido | Campos con letra de 15 px |
| F-007 | BAJA | Celular | Objetivos táctiles menores a 44 px |
| F-008 | BAJA | Celular, visor | Cotas «L» y «Body» cortadas en la cámara Rear unit |
| F-009 | BAJA | Visor, teclado | Los menús Cameras y More quedan abiertos al salir con Tab |
| F-010 | BAJA | Texto | «Suspension is not available… and was removed» se lee como que el remolque queda sin suspensión |
| F-011 | BAJA | Pedido | Acepta emails mal formados |
| F-012 | BAJA (criterio) | Pedido | Tras el envío exitoso los campos siguen visibles y editables |
| F-013 | BAJA (criterio) | Pedido | Mismo mensaje genérico para cualquier error; «Sending…» sin límite |
| F-014 | BAJA | Pedido | Respuesta 200 con `ok:false` se muestra como éxito con referencia vacía |
| F-015 | BAJA | Comparador | Con el almacenamiento bloqueado o lleno dice «Saved as Configuration A.» y se pierde |
| F-016 | BAJA | Copy / Share | Dice «copied» aunque el navegador no haya podido copiar |
| F-017 | BAJA | Save image | No confirma la descarga; el PNG trae una franja semitransparente |
| F-018 | BAJA | See it in action | El cartel dice «Opening the tailgate» con equipos que reemplazan el portón |
| F-019 | BAJA | Visor, teclado | Las flechas no giran la vista |
| F-020 | BAJA (criterio) | Visor | Se puede alejar hasta 110 m; el remolque queda como un punto |
| F-021 | BAJA (criterio) | Running gear | La fila Suspension desaparece en los modelos que no la admiten y Steering axle queda visible y deshabilitada |
| F-022 | BAJA (criterio) | Links | Un link con opciones no válidas se corrige sin avisar |
| F-023 | BAJA (criterio) | Comparador | «Remove» borra sin confirmar ni ofrecer deshacer |
| F-024 | BAJA | Accesibilidad | «Loading 3D view…» sigue disponible para lectores de pantalla con el 3D ya cargado |
| F-025 | BAJA | Accesibilidad | «Skip to summary» lleva a un destino invisible |
| F-026 | BAJA | Accesibilidad | Nombres accesibles que no incluyen el texto visible (precio de la barra móvil, botón «Current») |
| F-027 | BAJA (criterio) | Accesibilidad | El texto no crece si el usuario agranda la letra base del navegador |
| F-028 | BAJA | Cabeceras | Sin Content-Security-Policy y sin protección contra incrustación en marcos |
| F-029 | BAJA (criterio) | Rutas | Las rutas inexistentes devuelven la app con código 200 |

### F-001 · MEDIA · Las dimensiones totales no coinciden entre tres lugares

- **URL:** `BASE&model=TZP-27&tyres=710_50_r26_5&extensions=1` · **Viewport:** 1366×800.
- **Pasos:** 1) Abrir la URL. 2) Activar «Dimensions» en la barra del visor y leer las cotas W y H. 3) Abrir «Summary» y leer «Overall dimensions» (lo mismo sale en «Copy summary» y en el comparador). 4) Ir a la solapa «Technical data» y leer «Overall length × width × height».
- **Obtenido (2 pasadas, idéntico):**

| Configuración | Cotas 3D | Summary / Copy / Compare | Technical data |
|---|---|---|---|
| TZP-27 de serie | W 2.7 · H 3.49 | 9.1 × 2.7 × 3.49 m | 9,100 × 2,695 × 3,490 mm · Published |
| TZP-27 + 710/50 R26.5 | W 2.84 (est.) · H 3.63 (est.) | 9.1 × 2.7 × 3.49 m (sin «est.») | igual que de serie · Published |
| TZP-27 + suplementos 380 mm | W 2.7 · H 3.87 (est.) | 9.1 × 2.7 × 3.87 m (est.) | igual que de serie · Published |
| TZP-27 + 710/50 + suplementos | W 2.84 (est.) · H 4.01 (est.) | 9.1 × 2.7 × 3.87 m (est.) | igual que de serie · Published |
| TZP-22 + 850/40 R26.5 | W 2.99 (est.) · H 3.6 (est.) | 7.63 × 2.7 × 3.49 m | 7,626 × 2,695 × 3,490 mm · Published |
| TZP-39 + 650/55 R26.5 + suplementos | W 2.78 (est.) · H 4.09 (est.) | 11.6 × 2.7 × 3.95 m (est.) | 11,600 × 2,695 × 3,570 mm · Published |

- **Esperado:** un único valor de ancho y alto para la misma configuración en los tres lugares, con la misma marca de «estimado» cuando no es el dato publicado. Hoy el Summary ignora el efecto de las cubiertas y Technical data ignora cubiertas y suplementos, y lo muestra como «Published».
- **Alcance:** los 7 modelos (33 verificaciones en `90-tech`, 28 en `30-summary-share`, 40 en `45-repro`).
- **Capturas:** `capturas/repro-dims-TZP_27_710_50_R26_5_extensiones.png`, `capturas/repro-dims-TZP_27_710_50_R26_5_extensiones-tech.png`, y el resto de `capturas/repro-dims-*.png`. Datos: `resultados/45-dims.json`.

### F-002 · MEDIA · El aviso de opciones perdidas no da tiempo a leerlo

- **URL:** configuración completa · **Viewport:** 1366×800.
- **Pasos:** 1) Abrir la URL. 2) Ir al paso 1 «Model». 3) Elegir «ATLANT TZP-22».
- **Obtenido (3 mediciones: 3,14 s, 3,27 s y 3,04 s):** aparece abajo un aviso de 52 palabras: «Rear unit: Beet reloader is not available for the ATLANT TZP-22. Changed to Standard tailgate. Tyres: 650/55 R26.5 is not available for the ATLANT TZP-22. Changed to 560/60 R22.5. Suspension is not available for the ATLANT TZP-22 and was removed. Steering axle is not available for the ATLANT TZP-22 and was removed.» y desaparece a los 3 segundos. No tiene botón para cerrarlo ni para ver el detalle, y dejar el mouse encima no lo detiene (a los 6,5 s ya no estaba, 2 pasadas).
- **Esperado:** que un cliente que acaba de perder cuatro opciones pueda leer qué cambió: a 200 palabras por minuto son unos 16 segundos, o que el aviso quede hasta cerrarlo.
- **Sin verificar:** si después queda a la vista en algún lugar qué se quitó. El guion para eso (`scripts/116-a11y-repro2.mjs`) quedó escrito y sin correr. El texto sí queda en la región para lectores de pantalla.
- **Captura:** `capturas/a11y-toast-largo-escritorio.png`.

### F-003 · MEDIA · En celular el aviso tapa las tarjetas y se queda con el toque

- **URL:** `BASE` · **Viewport:** 320×568 y 360×740, táctil.
- **Pasos:** 1) Ir al paso 2 «Rear unit». 2) Tocar «Manure spreader» (sale el aviso «Shaft set added: this rear unit is driven by the tractor PTO.»). 3) Con el aviso todavía visible, tocar el centro de la tarjeta «Beet reloader».
- **Obtenido:**
  - 320×568 (2 pasadas): el toque cae sobre el aviso y la selección sigue en «Manure spreader». El aviso ocupa la caja x 80–240, y 376–481 y la tarjeta x 164–304, y 343–568: tapa 105 de 225 px de alto.
  - 360×740 (2 pasadas): el aviso (x 90–270, y 568–653) tapa 85 de los 191 px de la tarjeta, incluido el precio.
  - En las dos corridas completas de `80-movil` se perdió un toque en «Reloading auger» a 360×740 por la misma causa (de ahí la cascada de 164 verificaciones).
  - El aviso dura unos 3,3 s, no se cierra al tocarlo y no tiene botón de cierre.
- **Esperado:** que el aviso no se ponga encima de las opciones que el cliente está por tocar, o que deje pasar el toque.
- **Capturas:** `capturas/repro-movil-320568-1-2.png`, `capturas/repro-movil-360740-1-2.png`.

### F-004 · MEDIA · «Price details»: los botones del pie quedan cortados en ventanas bajas

- **URL:** configuración completa · **Viewport:** 1024×600 y 911×512 (equivale a 1366×768 con zoom del navegador al 150 %).
- **Pasos:** 1) Abrir la URL. 2) Pulsar «Price details» en la tarjeta de precio.
- **Obtenido:** el panel mide 400×568 y empieza en y=76, así que termina fuera de la ventana. Los botones «Save to compare», «Summary» y «Order» quedan en y 582–626 con 600 de alto (y 494–538 con 512): se ven cortados y no hay desplazamiento que los traiga.
- **Esperado:** que el pie del panel quede siempre a la vista y que la lista de renglones se desplace por dentro, como hace el diálogo «Order» en esos mismos tamaños.
- **Capturas:** `capturas/modal-9115121366768al150-Price_details.png`, `capturas/modal-1024600-Price_details.png`.

### F-005 · MEDIA · Celular: el botón de compartir no tiene nombre accesible

- **URL:** `BASE` · **Viewport:** 390×844 táctil.
- **Pasos:** 1) Abrir la URL. 2) Recorrer el encabezado con un lector de pantalla, o correr axe-core 4.14.1.
- **Obtenido:** el botón `#share-button` mide 44×44 y muestra solo el ícono. El texto «Share» está oculto y no hay `aria-label`. axe lo marca como `button-name` (crítico) en los 10 estados de celular evaluados; en escritorio el texto es visible y pasa.
- **Esperado:** que se anuncie como «Share».
- **Captura:** `capturas/a11y-axe-celular-paso_1_Model.png`. Detalle: `resultados/110-axe-dump.json`.

### F-006 · BAJA · Celular: los campos del pedido usan letra de 15 px

- **URL:** `BASE` · **Viewport:** iPhone 13, 320×568, 360×740, 390×844, 412×915.
- **Pasos:** 1) Ir al paso 5. 2) Pulsar «Order». 3) Medir el tamaño de letra de los campos.
- **Obtenido:** nombre, empresa, email, teléfono, país y mensaje tienen 15 px en los cinco tamaños (2 corridas de `80-movil` y 2 pasadas de `115`).
- **Esperado:** 16 px o más. Por debajo de eso Safari de iPhone acerca la página al enfocar el campo. El zoom en sí no se pudo observar acá (no hay Safari real).
- **Captura:** `capturas/movil-390844-06-pedido-errores.png`.

### F-007 · BAJA · Celular: objetivos táctiles de menos de 44 px

- **URL:** `BASE` · **Viewport:** los cinco de celular.
- **Obtenido (2 corridas):**

| Control | Medida | Dónde |
|---|---|---|
| Cameras, Dimensions, Tractor, More, Full screen (barra del visor) | 38×44 | 320 y 360 de ancho |
| Solapas del comparador «My configurations» / «Pre-built models» | 40 de alto | los cinco |
| «Show differences only» | 181×40 | los cinco |
| «Close» del diálogo Share | 32 a 39 de ancho | los cinco |
| «Close» del comparador | 38 a 42 de ancho | 320 y 360 |

- **Esperado:** 44×44 como mínimo, según el brief.
- **Capturas:** `capturas/movil-320568-11-camaras.png`, `capturas/movil-320568-09-comparador.png`. Detalle: `resultados/80-objetivos.json`.

### F-008 · BAJA · Celular: las cotas «L» y «Body» quedan cortadas en la cámara Rear unit

- **URL:** `BASE&model=TZP-27` · **Viewport:** 360×740, 390×844, 412×915.
- **Pasos:** 1) Activar «Dimensions». 2) Abrir «Cameras» y elegir «Rear unit».
- **Obtenido:** las etiquetas «L 9.1 m» y «Body» quedan parcialmente fuera del borde izquierdo del visor (2 corridas).
- **Esperado:** que las cotas activas se lean enteras o se oculten las que no entran.
- **Capturas:** `capturas/movil-360740-13-cotas.png`, `capturas/movil-390844-13-cotas.png`.

### F-009 · BAJA · Los menús Cameras y More quedan abiertos al salir con Tab

- **URL:** `BASE` · **Viewport:** 1366×800, 1366×768, 1024×600, 911×512.
- **Pasos:** 1) Con teclado, enfocar «Cameras» y pulsar Enter. 2) Pulsar Tab hasta salir del menú.
- **Obtenido:** el foco pasa al control siguiente y el menú sigue abierto sobre el visor. Lo mismo con «More» (8 verificaciones, 4 tamaños).
- **Esperado:** que el menú se cierre al perder el foco. Con Escape sí se cierra y devuelve el foco al botón.

### F-010 · BAJA · «Suspension is not available… and was removed»

- **URL y pasos:** los de F-002.
- **Obtenido (3 veces):** el aviso dice «Suspension is not available for the ATLANT TZP-22 and was removed.»
- **Esperado:** el remolque sigue teniendo suspensión (de ballestas); lo que se quitó es la suspensión hidráulica. Tal como está, se lee como que el TZP-22 queda sin suspensión.

### F-011 · BAJA · El formulario acepta emails mal formados

- **URL:** `BASE`, diálogo «Order» · **Viewport:** 1366×800. Probado con `/api/quote` interceptado.
- **Pasos:** completar todo y poner en Email cada uno de: `a@b..com`, `a@b.com.`, `.a@b.com`, `a..b@c.com`, `a@-b.com`, `a@b_c.com`. Enviar.
- **Obtenido (2 corridas):** el formulario los acepta y manda el pedido.
- **Esperado:** que marque el campo como inválido. El servidor real sí rechaza un email inválido con 400 (`fields:["email"]`), y en ese caso el cliente vería solo el mensaje genérico de F-013. Esa combinación con estas direcciones no se probó contra el servidor real.
- **Nota:** el teléfono acepta cualquier texto («abc», «1»). Es opcional; queda a criterio.

### F-012 · BAJA (criterio) · Tras el envío exitoso los campos siguen visibles y editables

- **Pasos:** enviar un pedido válido.
- **Obtenido (2 corridas interceptadas y el envío real 1):** aparece «Thank you, your order has been sent. Kobzarenko will contact you shortly. Reference: …», el botón de envío se oculta y «Cancel» pasa a «Close», pero los 7 campos quedan a la vista con los datos y se pueden editar.
- **Esperado:** que la pantalla de confirmación reemplace al formulario o lo deje de solo lectura, para que no parezca que se puede corregir y reenviar.
- **Capturas:** `capturas/form-06-exito-interceptado.png`, `capturas/envio-real-1-confirmacion.png`.

### F-013 · BAJA (criterio) · Un solo mensaje para todos los errores, y «Sending…» sin límite

- **Pasos:** enviar con la red caída, o con respuestas 429, 500, 400 de validación, 403, 503 o un 200 que no es JSON (todo interceptado).
- **Obtenido (2 corridas):** siempre «Sorry, something went wrong. Please try again later.». Los datos se conservan y se puede reintentar. Si el servidor no responde, queda en «Sending…» con el botón deshabilitado (observado 12 s, sin corte). Escape durante el envío cierra el diálogo.
- **Esperado:** distinguir al menos «sin conexión», «demasiados intentos, esperá un minuto» (el servidor real manda `retry-after: 60`) y «revisá el campo X», y cortar la espera con un mensaje.
- **Capturas:** `capturas/form-07-red-caida.png`, `capturas/form-08-429.png`, `capturas/form-09-500.png`.

### F-014 · BAJA · Una respuesta 200 con `ok:false` se muestra como éxito

- **Pasos:** interceptar `/api/quote` y responder 200 con `{"ok":false}`.
- **Obtenido (2 corridas):** «Thank you, your order has been sent. Kobzarenko will contact you shortly. Reference:» con la referencia vacía.
- **Esperado:** tratarlo como error. El servidor real hoy responde 201 con `id`, así que solo aparece si el servidor cambia.

### F-015 · BAJA · Con el almacenamiento bloqueado o lleno, «Saved as Configuration A.» y se pierde

- **URL:** `BASE` · **Viewport:** 1366×800.
- **Pasos:** 1) Abrir con el almacenamiento local inutilizable (cuatro variantes, cada una probada: lectura que lanza SecurityError, métodos que lanzan, `setItem` con QuotaExceededError, `localStorage` ausente). En un navegador real equivale a bloquear cookies y datos de sitios. 2) Pulsar «Save to compare». 3) Recargar.
- **Obtenido (4 variantes):** aviso «Saved as Configuration A.» y contador «Compare · 1»; al recargar no hay nada guardado. La app no se rompe.
- **Esperado:** avisar que en este navegador las configuraciones no se van a conservar.
- **Capturas:** `capturas/rob-storage_bloqueado-a.png`, `capturas/rob-storage_bloqueado-b.png`, `capturas/rob-storage_lleno-c.png`.

### F-016 · BAJA · Dice «copied» aunque no se haya copiado

- **URL:** `BASE&model=TZP-46&extensions=1` · **Viewport:** 1366×800.
- **Pasos:** 1) Hacer que `navigator.clipboard.writeText` rechace y que `document.execCommand('copy')` devuelva `false`. 2) «Share» → «Copy link». 3) «Summary» → «Copy summary».
- **Obtenido (2 pasadas):** «Link copied» y «Summary copied». El link no queda seleccionado ni hay indicación para copiarlo a mano.
- **Esperado:** no confirmar una copia que el navegador informó como fallida; dejar el texto seleccionado.
- **Límite:** el contenido real del portapapeles no se puede leer en este navegador sin pantalla. Lo confirmado es que el mensaje no depende del resultado.
- **Captura:** `capturas/repro-share-sin-copiado-1.png`.

### F-017 · BAJA · «Save image» no confirma y el PNG trae una franja semitransparente

- **URL:** `BASE&model=TZP-46` · **Viewport:** 1366×800.
- **Pasos:** pulsar «Save image» en la barra del visor.
- **Obtenido (2 corridas):** se descarga `kobzarenko-tzp-TZP-46.png` (946×739) sin aviso ni anuncio. El 1,3 % de los píxeles tiene transparencia parcial (alfa mínimo 221), en una franja a la altura de la línea de árboles (x 0–71 %, y 30–34 %).
- **Esperado:** una confirmación breve, y una imagen totalmente opaca (pegada sobre un fondo de otro color la franja se nota).
- **Captura:** `capturas/descarga-kobzarenko-tzp-TZP-46.png`.

### F-018 · BAJA · «See it in action» dice «Opening the tailgate» con cualquier equipo trasero

- **URL:** `BASE&model=TZP-39&rear_unit=beet_clamp` (igual con los otros cinco equipos) · **Viewport:** 1366×800.
- **Pasos:** pulsar «See it in action» y leer el cartel de la primera fase.
- **Obtenido (2 corridas, 6 equipos):** «Opening the tailgate · 40 m³ load».
- **Esperado:** nombrar el equipo montado cuando reemplaza al portón.
- **Captura:** `capturas/visor-action-beet_clamp.png`.

### F-019 · BAJA · El visor no se puede girar con el teclado

- **Pasos:** enfocar el visor con Tab y pulsar las flechas, `+` y `=`.
- **Obtenido (2 corridas):** la vista no cambia. Las cámaras predefinidas sí se alcanzan con teclado.
- **Esperado:** el visor recibe foco y su texto dice «Use the camera buttons or drag to rotate», así que el uso con teclado queda cubierto por las cámaras; girar con flechas sería lo esperable al tener foco.

### F-020 · BAJA (criterio) · Se puede alejar hasta 110 m

- **Pasos:** rueda del mouse hacia atrás hasta el tope.
- **Obtenido (2 corridas):** la cámara llega a 110 m y el remolque queda como un punto.
- **Captura:** `capturas/visor-zoom-min.png`.

### F-021 · BAJA (criterio) · Suspension se oculta y Steering axle se muestra deshabilitada

- **URL:** `BASE&model=TZP-22` · **Pasos:** ir al paso 4 «Running gear».
- **Obtenido:** la fila «Suspension» no aparece; «Steering axle» aparece deshabilitada con su explicación. Dos opciones no disponibles, dos tratamientos distintos.
- **Captura:** `capturas/explora-tzp22-running.png`.

### F-022 · BAJA (criterio) · Un link con opciones no válidas se corrige sin avisar

- **URL de ejemplo:** `BASE&model=TZP-22&steering_axle=1&suspension=hydraulic&tyres=710_50_r26_5&rear_unit=beet_clamp&extensions=1` (carga un TZP-22 con suplementos y nada más), y los 46 casos de `scripts/60a-urls.mjs`.
- **Obtenido:** la app carga la configuración válida más cercana (o la de serie) y no muestra ningún aviso. Nada se rompe ni se ejecuta (incluidos los casos con HTML, 5.000 caracteres y parámetros repetidos).
- **Esperado:** un aviso corto del tipo «este link traía opciones que este modelo no admite».

### F-023 · BAJA (criterio) · «Remove» borra sin confirmar ni deshacer

- **Pasos:** guardar A y B, abrir «Compare», pulsar «Remove» en B.
- **Obtenido (3 veces):** B desaparece al instante, sin confirmación, aviso ni «Undo».
- **Captura:** `capturas/repro-cmp-1-remove.png`.

### F-024 · BAJA · «Loading 3D view…» sigue expuesto con el 3D cargado

- **URL:** `BASE` · **Viewport:** 1366×800.
- **Pasos:** esperar a que cargue el 3D e inspeccionar `.placeholder-text`.
- **Obtenido (2 pasadas, y 10 marcas de contraste en `110`):** el texto sigue en la página con `display:block` y `visibility:visible`; solo su contenedor tiene opacidad 0. No se ve, pero un lector de pantalla lo lee.
- **Esperado:** que se oculte también para lectores de pantalla cuando el 3D está listo.

### F-025 · BAJA · «Skip to summary» lleva a un destino invisible

- **URL:** `BASE` (paso 1) · **Viewport:** 1366×800.
- **Pasos:** 1) Tab, Tab (queda en «Skip to summary»). 2) Enter.
- **Obtenido (2 pasadas):** la dirección pasa a `#summary`, pero ese elemento no es visible en el paso 1 y el foco queda en el cuerpo de la página. El Tab siguiente cae en «Next: Rear unit».
- **Esperado:** que lleve a un resumen visible (la tarjeta de precio o el paso 5). «Skip to options» sí funciona.
- **Captura:** `capturas/a11y-skip-1.png`.

### F-026 · BAJA · Nombres accesibles que no incluyen lo que se ve

- **Celular 390×844:** el botón de precio de la barra inferior muestra «Indicative price €55,500 Indicative price, excl. VAT» y su nombre accesible es solo «Price details»: quien usa lector de pantalla no escucha el precio (axe `label-content-name-mismatch` en 10 estados, y 2 pasadas de `115`).
- **Comparador, solapa «Pre-built models»:** el botón del modelo actual muestra «Current» y su nombre es «Select this model: ATLANT TZP-27» (escritorio y celular).

### F-027 · BAJA (criterio) · El texto no crece con la letra base del navegador

- **Pasos:** poner el tamaño base del documento al 200 % (simula «letra muy grande» en los ajustes del navegador).
- **Obtenido (2 pasadas):** título de paso 21 px, opción 15 px, precio 30 px y botón 14 px, sin cambios.
- **Esperado:** con zoom del navegador sí se agranda, así que no incumple por sí solo; quien usa solo el ajuste de letra no obtiene nada.

### F-028 · BAJA · Sin Content-Security-Policy ni protección contra marcos

- **Pasos:** pedir `BASE` y leer las cabeceras.
- **Obtenido (2 lecturas):** no hay `Content-Security-Policy` ni `X-Frame-Options` / `frame-ancestors`. Sí están `X-Robots-Tag: noindex, nofollow`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` y `Cache-Control: no-cache`.
- **Esperado:** para una página con formulario de datos de contacto, que otro sitio no pueda incrustarla en un marco.

### F-029 · BAJA (criterio) · Rutas inexistentes devuelven la app con 200

- **URL:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/no-existe` y `/admin`.
- **Obtenido (2 tandas):** responden 200 con la app (mantienen `noindex`). `/assets/x.js`, `/.env`, `/favicon.ico` y `/sitemap.xml` sí dan 404.

## 4. Hallazgos a confirmar (vistos una vez o sospechosos de ser del guion)

| Id | Sev. probable | Visto | Qué se vio | Cómo repetirlo en la ronda 2 |
|---|---|---|---|---|
| F-030 | BAJA (criterio) | anotado al explorar, sin segunda pasada guardada | El juego de cardanes marcado a mano con el portón estándar se quita después de pasar por un equipo con toma de fuerza y volver, con el aviso «Shaft set removed: this rear unit does not use the tractor PTO. You can add it back in this step.» | `BASE`, paso 2: marcar «Shaft set», elegir «Manure spreader», volver a «Standard tailgate». |
| F-031 | MEDIA | 1 vez (`46`, pasada 1; la 2 se cortó antes) | Con A (€55.500) y B (€55.800) guardadas y una configuración actual sin guardar (€82.000), «Load this configuration» en B abre «Your current configuration is not saved. Save it before loading Configuration B?». El botón principal «Save current as A, then load» reemplazó la A guardada por la actual, sin avisar que A estaba ocupada. | `node scripts/46-comparador-carga.mjs`. A mano: guardar TZP-39 de serie (A), guardar TZP-27 + manure spreader + suplementos (B), armar TZP-46 + beet clamp, Compare → Load en B → primer botón. Capturas `capturas/cmp-carga-aviso.png`, `capturas/cmp-carga-guardar-y-cargar.png`. |
| F-032 | BAJA | 1 vez (`60c`) | Con dos pestañas abiertas, guardar en la 1 y después en la 3 (que no se enteró: su botón seguía en «Compare» sin contador): la 3 dijo «Saved as Configuration A.» y pisó la A de la 1. | `node scripts/61-pestanas-repro.mjs` (escrito, sin correr). |
| F-033 | BAJA | 1 vez (`110`, 1366×800) | Al llegar con Tab a la tarjeta de modelo marcada (y 725–831 en una ventana de 800), quedó tapada por el pie fijo «Previous / Next». | `node scripts/116-a11y-repro2.mjs` (escrito, sin correr). Captura `capturas/a11y-foco.png`. |
| F-034 | BAJA | 1 vez (`110`) | El panel «Technical data» recibe foco con Tab y no muestra indicador de foco. | Tab en la solapa Technical data. |
| F-035 | BAJA | 1 vez por escenario (`60b`) | Si el archivo principal de la app da 404, o con JavaScript deshabilitado, la página queda en «Loading 3D view…» para siempre, sin mensaje ni `<noscript>`. Si fallan los archivos del 3D, en cambio, la app avisa bien y ofrece recargar. | `node scripts/60b-robustez.mjs`. Capturas `capturas/rob-404-main.png`, `capturas/rob-sin-js.png`. |
| F-036 | BAJA | 1 vez (`110`) | Con zoom al 400 % de 1280×1024 (320×256 útiles) el encabezado, el visor y la barra de precio fijos ocupan casi toda la ventana; dos opciones del paso 2 quedaban tapadas por las solapas. | Viewport 320×256. Captura `capturas/a11y-zoom-320x256-inicio.png`. |
| F-037 | BAJA (criterio) | 1 caso (`60a`) | `BASE&model=TZP-22&rear_unit=manure_spreader_discs&shaft_set=1`: el equipo no existe para ese modelo, vuelve a portón estándar pero conserva el juego de cardanes (€33.200). Por la interfaz, en el mismo camino, los cardanes se quitan. | Abrir esa URL. |
| F-038 | BAJA (criterio) | 2 tamaños, 1 corrida (`60c`) | Sin WebGL el cartel «Your browser cannot display the 3D view. You can still configure the trailer and order it.» es claro y todo lo demás funciona, pero no está en una región que se anuncie sola, y dentro del mismo bloque sigue habiendo un elemento con rol de barra de progreso. | `node scripts/60c-sinwebgl-pestanas.mjs`. Captura `capturas/rob-sin-webgl-escritorio.png`. |
| F-039 | BAJA | 1 vez (`46`) | Después de «Remove», el foco no quedó en ningún control del comparador. | `46-comparador-carga.mjs`, sección 6. |
| F-040 | BAJA | pasos no registrados | Aviso «You can add it back in this step» mostrado estando en el paso 1, cuando el juego de cardanes está en el paso 2. Lo anoté al explorar y no guardé la secuencia exacta. | Probar cambios de modelo en el paso 1 partiendo de un equipo con toma de fuerza que el modelo nuevo no admite. |
| F-041 | sospecha de guion o contenedor | 180 lecturas (`100`, parte A) | El precio en pantalla se anima hasta el valor nuevo. Leído unos 0,5 s después del cambio todavía mostraba un valor intermedio (por ejemplo €83.730 camino a €84.800). `__kz.total`, `data-total` y el desglose eran correctos en las 300. En `60c`, leído a 1,1 s y a 3,6 s, ya estaba bien. En la matriz (máquina menos cargada) pasó 37.395 veces. | `node scripts/100-aleatorio.mjs` ya corregido: espera a que la animación termine y anota cuánto tarda. Falta medir si alguna vez no llega. |
| F-042 | sospecha de entorno | 2 lecturas (`30`) | «Copy link» con `writeText` bloqueado dijo «Link copied» y el portapapeles leído seguía vacío. En este navegador sin pantalla la vía alternativa informa éxito y no se puede leer el portapapeles de verdad. Ver F-016 para la parte confirmada. | Probar en un navegador con pantalla. |
| F-043 | BAJA | 1 estado (`110`) | En celular, con el menú Cameras abierto, axe marca `target-size` en «See it in action»: el menú lo tapa en parte. | axe con el menú abierto a 390×844. |
| F-044 | sin severidad | 1 vez (`75`) | El servidor aceptó (201) un pedido cuyo total declarado por el navegador se había alterado a €1. La respuesta solo trae `id`. Desde afuera no se puede saber si el servidor recalcula el total con la configuración. | Revisar del lado del servidor el pedido `692af93b-92dd-40ad-8ec9-1c3ad4f6c60e`. |

Descartados por ser de mi guion (no reportar): contraste medido por imagen de «More», «Full screen» y la pastilla de ayuda (íconos finos y elemento que se desvanece); «la primera parada de Tab no es un enlace de salto» (en la reproducción limpia sí lo es, 2 pasadas); campo Message sin nombre (lo tiene); grupos de opciones sin nombre (el `radiogroup` interno lo tiene); los dos del comparador de `40`.

## 5. Lo que se verificó y pasó

- **Precio y reglas (ítems 1 y 10):** 7 modelos × todos los controles con clics reales: precio visible = `data-total` = suma del desglose = oráculo; disponibilidad según el JSON con explicación; juego de cardanes forzado con aviso y anuncio; sin desbordes; sin `undefined`, `NaN`, `null` ni claves crudas; `collisions()` vacío; consola y red limpias. 300 selecciones al azar por `__kz.set` (260 configuraciones distintas): selección, total, desglose y colisiones correctos en todas.
- **Links compartidos:** 131 URLs recargadas en contexto limpio reproducen configuración y precio.
- **Modales (ítem 2):** Summary, Price details, Order, Compare, Share y Credits abren con Enter, el foco entra, Tab no se escapa, Escape cierra y el foco vuelve, en 4 tamaños (salvo F-004 y F-009).
- **Summary, Copy, Share (ítem 3):** contenido igual a la selección en 21 configuraciones (salvo dimensiones, F-001).
- **Comparador (ítem 4):** vacío, guardar A y B, reemplazo al tercer guardado, persistencia tras recargar, renombrar con HTML (se muestra como texto), emoji y 40 caracteres como máximo, tabla de modelos y «Select this model» en los 7. Cargar una guardada: Cancel, Escape y «Load without saving» correctos en 2 pasadas.
- **Visor (ítem 5):** 5 cámaras, Field/Studio, cotas contra el JSON, Tractor (verificado por imagen, 2 pasadas), menú More y calidades, captura PNG, pantalla completa, secuencia de 21,3 s con sus fases para los 6 equipos, detener y cambiar de equipo a mitad. El estado de vista (tractor oculto, cotas, Studio) no viaja en el link ni sobrevive a recargar: es esperable.
- **Robustez (ítem 6):** 46 URLs inválidas y rutas raras; almacenamiento con basura; 404 en cada archivo del 3D (cartel claro, aviso «A new version of the configurator is available» con Reload, configurador usable); pérdida de contexto WebGL («Restoring 3D view…» y se recupera); segunda visita sin conexión (carga desde la copia local); red de 400 kbit/s (interfaz en 2,8 s, 3D en 10 s, con progreso); movimiento reducido (sin giro automático, secuencia salteada con anuncio «Animation skipped (reduced motion)»); sin WebGL en escritorio y celular (se puede configurar y pedir, precio correcto); 8 pestañas a la vez (cada una conserva modelo, precio e imagen, sin perder el contexto gráfico).
- **Formulario (ítem 7):** vacío, sin consentimiento, límites de largo (200/200/200/40/200/2000), textos con HTML y scripts (viajan como texto, nada se ejecuta), doble clic más Enter (un solo pedido), red caída, 429, 500, 400, 403, 503, respuesta que no es JSON, servidor que no responde, clic fuera (cierra y conserva datos), reabrir tras éxito (vacío). Servidor real: cuerpo vacío, JSON roto, sin consentimiento, email inválido y sin nombre devuelven 400 con la lista de campos; texto plano 415; a la novena petición seguida respondió 429 con `retry-after: 60`.
- **Celular (ítem 8):** iPhone 13 y 320/360/390/412 px con toques: barra inferior, pasos, desglose, pedido, comparador, datos técnicos, cámaras, menú, cotas, secuencia, gestos sobre el visor sin arrastrar la página, apaisado; sin desborde horizontal.
- **Datos técnicos (ítem 9):** todas las filas contra el JSON en los 7 modelos (salvo la fila de dimensiones, F-001).
- **Accesibilidad (ítem 11):** axe-core 4.14.1 en 34 estados: en escritorio una sola regla con violaciones; orden de tabulación lógico; enlaces de salto presentes; foco visible en los controles; títulos H1/H2; tabla con encabezados; con zoom al 150 % y 200 % los controles de cada paso se alcanzan.
- **Cabeceras y privacidad (ítem 12):** `noindex, nofollow` en cabecera, meta y `robots.txt`; sin cookies; ningún pedido a otros dominios en toda la sesión; fuentes propias; sin mapas de código, comentarios internos, emails ni teléfonos; `/api/quote` solo acepta POST y no abre CORS; lo tipeado en el formulario no se guarda en el navegador; sin marcas de terceros en textos ni recursos.

## 6. Envíos reales del formulario

Se hicieron los 2 permitidos, con empresa «AUDIT TEST» y email `audit@example.com`. No se hizo ninguno más. Registro en `resultados/envios-reales.json`.

| # | Hora (UTC) | Vía | Respuesta | Referencia |
|---|---|---|---|---|
| 1 | 20:59:50 | escritorio, TZP-39, €79.100 | 201 | `5eff5e73-5ac7-4296-9d86-4d1be0a4690b` |
| 2 | 21:00:13 | celular, TZP-22, €49.500; total alterado a €1 en el camino | 201 | `692af93b-92dd-40ad-8ec9-1c3ad4f6c60e` |

El segundo se mandó a propósito con el total alterado (ver F-044): conviene que quien revise los pedidos lo sepa. La pantalla de confirmación mostró la referencia en ambos. Viajan `config`, `contact`, `clientTotal`, `locale` y `userAgent`.

## 7. Lo que no se pudo probar o quedó sin correr

Las tandas de robustez, envíos reales, accesibilidad y cabeceras y privacidad **sí se corrieron** y están arriba. Lo que quedó afuera:

**Sin correr o incompleto por el corte de la ronda**
- **Pruebas al azar, parte B:** de las 100 recorridas con clics reales se completaron 7 (65 clics, 40 configuraciones); en ellas selección, total, desglose y colisiones fueron correctos. Las 93 restantes no se hicieron. La corrida corregida de `100-aleatorio.mjs` (que espera el fin de la animación del precio) no llegó a correr.
- **`46-comparador-carga.mjs`, pasada 2:** se cortó antes de repetir «Save current as A, then load» y «Remove» (F-031, F-039).
- **`61-pestanas-repro.mjs`** (dos pestañas, F-032) y **`116-a11y-repro2.mjs`** (foco tapado por el pie fijo, F-033, y qué queda a la vista después del aviso, F-002): escritos y revisados de sintaxis, nunca ejecutados.
- **axe en celular** para 4 estados (Summary, Order, Order con errores, comparador con A y B): mi guion buscaba botones del diseño de escritorio. Esos diálogos sí se evaluaron en escritorio.
- **Diálogo Summary con zoom 200 % y 400 %:** mismo motivo.

**No se puede probar en este contenedor**
- Rendimiento y fluidez reales: no hay GPU, todo es render por software. Los tiempos medidos no valen como dato y no se reporta ninguna demora como defecto.
- Navegadores y equipos reales: solo Chromium. Sin Safari de iPhone (el zoom al enfocar de F-006), Android, Firefox ni pantallas táctiles de verdad.
- Lectores de pantalla reales: los nombres y roles se leyeron del árbol de accesibilidad y con axe, no con NVDA ni VoiceOver.
- Contenido real del portapapeles (F-016, F-042) y salir de pantalla completa con Escape (la tecla no llega al navegador sin pantalla).
- Qué hace el servidor con cada pedido: si llega un correo, si recalcula el total (F-044), cuánto dura el límite de envíos.
- Audio: la demo no tiene.

## 8. Archivos

- Informe: `auditoria/funcional/RONDA-1.md`
- Scripts: `auditoria/funcional/scripts/` (`lib.mjs` y `verify.mjs` compartidos; `99-resumen.mjs` rearma la tabla de tandas)
- Resultados por tanda (`.json` y `.log`): `auditoria/funcional/resultados/`
- Capturas (311): `auditoria/funcional/capturas/`
