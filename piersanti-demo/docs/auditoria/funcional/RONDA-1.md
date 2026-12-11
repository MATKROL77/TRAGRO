# Auditoría funcional · Ronda 1 · Configurador Piersanti DF2100

- **URL auditada:** https://piersanti-configurador.matiascolimodio.workers.dev/?v=f9b50f9
- **Build:** `assets/index-D_X1jAOw.js` (chunks `three-1a7WECvn.js`, `r3f-BBSYtWzt.js`)
- **Fecha:** 11-dic-2026 · caja negra sobre la URL pública · Chromium headless (Playwright) con render por **software (SwiftShader, sin GPU)**
- **Oráculo:** precio y reglas calculados por los scripts desde `docs/piersanti/datos-df2100.json` (no usa código de la app): precio = `widths[].priceUsd` + Σ opciones (`priceByModel[ancho]` si existe, si no `priceUsd`); reglas = clase ≥ 5, clase ≥ `minClassByWidth[ft]`, ruedas de apoyo en 40/42/45 pies, toda selección ∈ catálogo.
- **Scripts:** `scripts/` (CommonJS, `node scripts/<x>.cjs`) · **Resultados crudos:** `out/` · **Capturas:** `capturas/`
- **Envíos reales:** 2 de 2 usados, ambos "AUDIT TEST" / `audit@example.com`: `PS-261211-1W1W` (API directa, config incompatible) y `PS-261211-5F5E` (UI, clics reales). El resto, interceptado con `page.route`.

**Resumen:** lo más importante para el cliente (**no poder armar algo que la fábrica no fabrica**) se cumple: en 306 chequeos con clics, 300 cambios al azar, 20 recorridos aleatorios con clics, 33 URLs manipuladas y el endpoint directo, **ninguna combinación prohibida llegó a quedar armada**. Sin BLOQUEANTES. El defecto más serio (ALTA) es de **precio**: un link manipulado suma recargos de la plantilla genérica (pintura/texto) que no existen en el DF2100, muestra claves sin traducir y **el pedido llega a la fábrica con un total que no coincide con la suma de sus líneas**.

| Severidad | Cantidad |
|---|---|
| BLOQUEANTE | 0 |
| ALTA | 1 |
| MEDIA | 2 |
| BAJA | 6 |

---

## (a) Matriz de cobertura

| # | Área | Casos | Resultado | Script / salida |
|---|---|---|---|---|
| 1 | **Matriz con clics reales**: 6 anchos × 6 marcas × 28 modelos (habilitados y bloqueados) × 13 opciones de pasos 3 y 4 + "todo caro" y "todo estándar" por ancho | **306 chequeos** (cada uno: precio visible = `data-total` = oráculo, reglas, sin desborde, sin `undefined/NaN/groups./options./perf.k.`, consola limpia, sin HTTP ≥ 400) + 18 desgloses "Detalle del precio" (suma de líneas = total = oráculo) | **0 fallas**. Habilitado/bloqueado de cada modelo coincide con la regla de clase en los 6 anchos (0 discrepancias); clic forzado en tarjeta bloqueada nunca cambia la selección; toda tarjeta bloqueada explica el motivo | `matriz.cjs` → `out/matriz.json`, `out/matriz-progreso.log` |
| 2 | **Avisos** al cambiar de ancho con cosechadora incompatible; ruedas de apoyo | 8 transiciones de ancho (4 marcas) + ida y vuelta 30→40→30 ×3 | Ajusta y avisa ("Ajustamos tu configuración … Modelo Case IH: Axial-Flow 4150 → Axial-Flow 7150"). Ver F-002 y F-005 | `storage.cjs`, `f-varios.cjs` |
| 3 | **Link compartible** | Compartir → portapapeles → abrir en contexto nuevo → misma selección y total (137.980) ; recarga conserva | OK | `urls.cjs` → `out/urls.json` |
| 3 | **URLs inválidas** | **33**: `cfg` vacío/basura/base64 basura/binario/array, `v=2`, sin `v`, ancho/marca/modelo inexistentes, familia ajena, clase 4 (S440, RV 125 M), clase 5 en 45, clase 6 en 40, clase 7 en 42, sin ruedas en 40/45, opción inexistente, abridora+cuchilla vertical (clave duplicada), `__proto__`, selecciones no-string, `o=null`, `m` numérico, `<script>`/`onerror` en `m`, en `t`, en colores, en la query, en el hash, `lang/u/maquina` raros, 5.000 caracteres basura y 5.000 válidos | **30/33 OK** (siempre estado válido, reglas cumplidas, sin errores, sin diálogos, sin inyección). Las 3 que fallan son F-001 (precio ≠ oráculo cuando el link trae colores o texto) | `urls.cjs` |
| 4 | **Última configuración** | recuperar + aviso + "Empezar de nuevo" (×2), link manda sobre lo guardado, `localStorage` con JSON válido incompatible, con basura, **bloqueado** (getter que lanza) | OK: recupera y avisa; "Empezar de nuevo" vuelve a DF2140/Case IH 7150 y persiste tras recargar; el link manda; con almacenamiento bloqueado o con basura la app funciona y respeta reglas. Ver F-004 | `storage.cjs`, `f-recupera.cjs`, `f-resumen-empezar.cjs` |
| 5 | **Modales** (teclado) | Resumen, Enviar pedido, Comparar: Enter abre, foco adentro, 25 Tab + 3 Shift+Tab sin salir, Escape cierra, foco vuelve al botón (×2 Resumen); Detalle del precio; Comparador A/B (guardar A, cambiar a 45 pies + Lexion 8700 + molinete a levas, guardar B, ver ambos precios, "Usar esta" carga A con precio = oráculo) | OK salvo F-006 (Detalle del precio no cierra con Escape) | `modales.cjs`, `f-resumen-empezar.cjs` |
| 6 | **Pedido (UI)** | vacío; 8 combinaciones email/teléfono inválidos; sin consentimiento; textos largos y maliciosos (`<img onerror>`, `<script>`, 5.000 caracteres); doble clic + clic extra; red caída; 429; 500; 201 sin `ref`; 200 HTML; Enter envía; éxito interceptado; **éxito real** | OK: ningún POST con datos inválidos; doble clic = **1 POST**; recortes a 120/160/2000 caracteres; sin inyección; mensajes claros para red/429/500 y el botón queda habilitado; el éxito muestra ancho, marca, modelo, acople, opciones con precio, total, contacto y referencia | `pedido.cjs`, `real-ui.cjs`, `f-form.cjs` |
| 6 | **Endpoint directo** | GET (405), OPTIONS (405), origen ajeno (403), `origin: null` (403), sin content-type (415), JSON roto (400), array (400), > 16 KB con y sin `content-length` (413), sin nombre/contacto/consentimiento, `consent:"true"`, email y teléfono inválidos, familia ajena, sin config (400), honeypot (201 sin guardar), **config incompatible real** (45 pies + Axial-Flow 4150 + sin ruedas + punteras inexistentes + `clientTotal:1`) | Todo como se espera. La config incompatible se aceptó con `total: 153880` = oráculo de la config corregida (ruedas puestas, punteras de serie). No puedo ver en caja negra si la cosechadora quedó corregida en D1 (el precio no depende de la cosechadora) | `api.sh` → `out/api.txt`; `api-real.sh` → `out/api-real.txt` |
| 7 | **Barra del visor** | 6 cámaras (General, De frente, Detalle del acople, Detalle de las lonas, Lateral, Superior), Estudio/Campo/Ruta, Ver cosechando/Detener, Cargar en el carro/Bajar del carro, menú ··· (Cosechadora, Puntos técnicos, Cotas, Acercar al cambiar opciones: cada uno ida y vuelta ×2), Captura PNG (descarga `PS-26-0G3A6V7.png`, 618 KB), Pantalla completa | OK, sin errores de consola; el precio no cambia | `barra.cjs`, `menu-mas.cjs` |
| 8 | **Celular** | iPhone 13, 320, 360, 390, 412 (táctil) + zoom 150 % (911×512): barra inferior fija, "Siguiente" ×4 → "Enviar pedido", fila de pasos, elegir cosechadora tocando, hoja inferior del desglose, modal de pedido con botón alcanzable | OK: sin desborde, barra `position: fixed` al pie, nada tapa el botón principal, precio = oráculo. Ver F-008 | `movil.cjs` → `out/movil.json` |
| 9 | **Robustez** | chunk JS 404 (×3), texturas/GLB 404, sin WebGL (`--disable-webgl`) y `getContext` que devuelve `null`, `prefers-reduced-motion`, red lenta (400 ms / 200 KB/s), offline en 2ª visita, `WEBGL_lose_context` (perder y restaurar) | Sin WebGL: mensaje claro y se puede configurar y pedir; reduced-motion: precio sin animación; red lenta: carga en ~13 s; texturas 404: sigue funcionando; pérdida de contexto: el panel sigue funcionando y se restaura. Ver F-003 (chunk 404). Offline: no hay service worker (no aplica) | `robustez.cjs`, `f-chunk404.cjs` |
| 10 | **Accesibilidad** | axe-core 4.10.2 (cdnjs) en los 5 pasos y en los 3 modales; 70 Tab desde el inicio; objetivos < 44 px | Sin violaciones críticas. Ver F-007, F-008 | `a11y.cjs` → `out/a11y.json` |
| 11 | **Aleatorio** | 300 cambios al azar por el store (semilla 20261211, incluye intentos prohibidos: clase 4, clase insuficiente, quitar ruedas en 40+) + **20 de 60** recorridos con clics reales (97 clics; se cortó por tiempo: ~40 s por recorrido con render por software) | **0 fallas**: tras cada cambio/clic, reglas cumplidas y `data-total` = oráculo; al final de cada recorrido, texto visible = oráculo y sin claves sin traducir | `azar.cjs` → `out/azar-stdout.txt`, `out/azar.json`, `out/azar-clics-progreso.log` |

### Qué NO pude probar (y por qué)
- **Que el servidor corrija la *cosechadora* incompatible**: la respuesta del endpoint solo trae `ref` y `total`; el precio no depende de la cosechadora y no tengo acceso a D1 (regla: no tocar Cloudflare). Verificado solo lo observable (ruedas y punteras corregidas vía el total).
- **Contenido de D1** de los dos pedidos reales: idem.
- **Salir de pantalla completa con Escape**: en Chromium headless el Escape de Playwright no sale del fullscreen real; no lo cuento como defecto.
- **Rendimiento visual / fluidez del 3D**: render por software; los tiempos (~1–10 s por cambio con cosechadora) son del entorno.
- **Safari/iOS real y Firefox**: solo Chromium (con emulación de iPhone 13).
- **PDF del Resumen** ("Descargar PDF"): no abierto/validado en esta ronda.
- **40 de los 60 recorridos aleatorios con clics**: cortados por tiempo (ver fila 11).
- **Contraste**: solo lo que reporta axe (sin violaciones de `color-contrast`); sin revisión manual de estados hover/focus.

---

## (b) Hallazgos (por severidad)

Todos con build `index-D_X1jAOw.js`, Chromium headless, URL base `https://piersanti-configurador.matiascolimodio.workers.dev/`.

### F-001 · ALTA · Un link con colores o texto suma recargos que no existen en el DF2100, muestra claves sin traducir y el pedido llega con un total que no cuadra
- **Viewport:** 1440×900 (también se ve en celular: es el mismo cálculo).
- **Pasos:**
  1. Abrir `/?cfg=` con `{"v":1,"f":"draper","m":"df2140","r":1,"s":0,"o":{"combineBrand":"caseih","combine_caseih":"af7150","gaugeWheels":"on"},"c":["#FF0000","#00FF00","RAL3020","RAL6018"],"t":"AUDIT"}` en base64url (la URL exacta está en `out/F-recargo-link.json`).
  2. Mirar el precio y abrir "Detalle del precio".
  3. Enviar pedido.
- **Esperado:** USD 129.580 (oráculo: el DF2100 no tiene opción de pintura ni de texto); colores ignorados; desglose con nombres en castellano.
- **Obtenido:** USD **130.710**. El desglose agrega dos líneas: `groups.customPaint.name: options.customPaint.undefined.name — USD 950` y `groups.customText.name: options.customText.undefined.name — USD 180`. La máquina se dibuja roja y verde. En el modal de pedido las líneas suman 129.580 pero el **Total dice 130.710**.
- **Confirmado en el servidor** (envío real `PS-261211-5F5E`, DF2137 + MF 9895 + Schumacher + sensor + ruedas, con el mismo `c`/`t`): respuesta `{"ok":true,"ref":"PS-261211-5F5E","total":135610}`; el oráculo da **134.480**; la pantalla "Así le llega a la fábrica" lista líneas que suman 134.480 y Total 135.610.
- **Origen probable:** recargos genéricos de la plantilla (`customPaint` 950 / `customText` 180 en `src/config/pricing.json`) que se aplican a cualquier familia; el link acepta colores y texto aunque el DF2100 no los ofrece.
- **Reproducido:** 2/2 (interceptado) + 1 real + 3 casos de `urls.cjs` (`t` con `<script>`, colores con inyección, `t` de 3.700 caracteres). Un link generado por la app (colores de marca, sin texto) **no** lo dispara.
- **Capturas:** `capturas/F-recargo-link-detalle-1.png`, `F-recargo-link-detalle-2.png`, `F-recargo-link-pedido-1.png`, `05-pedido-real-exito.png`.

### F-002 · MEDIA · Las ruedas de apoyo quedan puestas (+USD 4.800) al volver de 40/42/45 pies a un ancho menor, sin aviso
- **Viewport:** 1440×900.
- **Pasos:** paso 1 → DF2130 · 30 pies; paso 4 → "Sin ruedas de apoyo" (total 100.580); paso 1 → DF2140 · 40 pies (aviso "Ajustamos tu configuración… Ruedas de apoyo: Sin ruedas de apoyo → Ruedas de apoyo", correcto); paso 1 → DF2130 · 30 pies.
- **Esperado:** volver a lo que el cliente eligió para 30 pies (sin ruedas, 100.580), o al menos avisar que quedaron agregadas con costo.
- **Obtenido:** quedan "Ruedas de apoyo" a **USD 4.800** y el total pasa a **105.380** sin ningún aviso. El precio coincide con el oráculo para la config resultante (no es un error de cálculo, es un opcional pago que el cliente no eligió).
- **Reproducido:** 3/3 (`storage.cjs` ×1, `f-varios.cjs` ×2).
- **Capturas:** `capturas/F-ruedas-40-1.png`, `F-ruedas-vuelta30-1.png`, `F-ruedas-vuelta30-2.png`.

### F-003 · MEDIA · Si falla un chunk JS (p. ej. caché con un index viejo tras un deploy) queda solo el logo, sin mensaje ni reintento
- **Viewport:** 1280×800.
- **Pasos:** interceptar `assets/three-*.js` (o cualquier chunk distinto de `index-*.js`) con 404 y abrir la URL; esperar 20 s.
- **Esperado:** mensaje "No se pudo cargar, recargá" con botón, o recarga automática.
- **Obtenido:** pantalla con "PIERSANTI" y nada más; 0 botones; solo errores 404 en consola.
- **Reproducido:** 3/3 (`robustez.cjs` ×1, `f-chunk404.cjs` ×2 + variante solo `three-*.js`).
- **Capturas:** `capturas/10-chunk_404.png`, `F-chunk404-1.png`, `F-chunk404-2.png`, `F-chunk404-3.png`.
- **Nota:** simulado; ocurre en la vida real cuando un navegador tiene el HTML viejo en caché y los chunks con hash viejo ya no están.

### F-004 · BAJA · El aviso "Recuperamos tu última configuración" se vence a los 12 s contados desde el arranque, no desde que se ve
- **Viewport:** 1440×900.
- **Pasos:** configurar (35 pies, John Deere S5 500, molinete a levas), cerrar la pestaña, volver a abrir la URL con algún parámetro (`?v=f9b50f9`, `?utm_source=whatsapp`).
- **Esperado:** el aviso con "Empezar de nuevo" visible un tiempo razonable *después* de que la página terminó de cargar.
- **Obtenido:** la configuración se recupera (`restored` en el estado) pero el aviso ya no está cuando la página termina de cargar: el temporizador de 12 s arranca al iniciar la app, antes de que se vea el visor. En este entorno (carga lenta por render por software) pasó en 4 de 5 aperturas; con carga rápida el aviso sí se ve (y "Empezar de nuevo" funciona: 2/2). En un celular con red lenta el cliente vería su configuración vieja sin saber por qué ni cómo empezar de cero.
- **Reproducido:** `storage.cjs` (3/3 sin aviso), `f-varios.cjs` (1/2 sin aviso). Intermitente por naturaleza (depende del tiempo de carga).
- **Capturas:** `capturas/F-restaura-silencioso-utm.png`, `F-restaura-silencioso-utm-1.png`.

### F-005 · BAJA · Al ajustar la cosechadora por el ancho, salta al modelo "por defecto" de la marca y no al más chico que alcanza
- **Viewport:** 1440×900.
- **Pasos:** 30 pies → Vassalli / Don Roque → Vassalli DR550 Ax Mix (clase 5) → paso 1 → DF2135 · 35 pies.
- **Esperado:** el modelo compatible más cercano (Vassalli 1550 EHD, clase 6, alcanza para 35 pies).
- **Obtenido:** "Vassalli DR550 Ax Mix → Vassalli V760 2WD" (clase 8). Las otras marcas probadas caen en el más cercano porque coincide con su modelo por defecto. No afecta el precio; sí el pedido (la fábrica recibiría otra cosechadora).
- **Reproducido:** 3/3 (`out/storage-avisos.json` ×1, `out/f-repro-final.json` ×2).
- **Captura:** `capturas/06-aviso-vassalli.png`, `F-vassalli-1.png`, `F-vassalli-2.png`.

### F-006 · BAJA · "Detalle del precio" (escritorio) no se cierra con Escape
- **Viewport:** 1440×900.
- **Pasos:** foco en "Detalle del precio", Enter (se abre, `aria-expanded="true"`), Escape.
- **Esperado:** se cierra y el foco queda en el botón.
- **Obtenido:** sigue abierto y `aria-expanded="true"`. (En celular es una hoja inferior con ✕; no evaluado con Escape.)
- **Reproducido:** 2/2 (`det.cjs`, `modales.cjs`).
- **Captura:** `capturas/07-detalle-tras-escape.png`.

### F-007 · BAJA · axe-core: región con scroll no enfocable en el Resumen y contenido fuera de landmarks
- **Viewport:** 1440×900. axe-core 4.10.2.
- **Obtenido:** `scrollable-region-focusable` (serious, 1 nodo) en el modal Resumen; `region` (moderate, 1 nodo) en todas las pantallas; `empty-table-header` (minor) en Comparar. Sin violaciones de contraste ni de nombres accesibles.
- **Reproducido:** el análisis es determinista; corrido en 8 pantallas.
- **Detalle:** `out/a11y.json`.

### F-008 · BAJA · Botones de la barra del visor por debajo de 44 px en celular
- **Viewport:** iPhone 13, 320, 360, 390, 412 (táctil).
- **Obtenido:** Cámaras 33×38, Ver cosechando 32×38, Cargar en el carro 33×38, Estudio/Campo/Ruta 46–63×38 (alto 38 < 44). En escritorio, ··· / PNG / pantalla completa 41×40.
- **Reproducido:** 5/5 viewports (`out/movil.json`).
- **Captura:** `capturas/09-320-paso2.png`.

### F-009 · BAJA · Textos contradictorios o vacíos
- **"Sin ruedas de apoyo"** aparece con la etiqueta **"Estándar"** en 40/42/45 pies, donde está bloqueada porque las ruedas son de serie (en la misma tarjeta dice "De serie en 40, 42 y 45 pies"). Reproducido en los 3 anchos × 2 corridas (`dom.cjs`, `matriz.cjs`).
- **Resumen:** "Entrega estimada: **0 días**." (texto heredado de la plantilla; no hay plazo cargado para el DF2100). Reproducido 3/3 (`det.cjs` ×1, `out/f-repro-final.json` ×2).
- **Captura:** `capturas/01-paso4.png`, `capturas/02-modal-Resumen.png`.

---

## (c) Verificado OK

- **Reglas de fábrica (lo más importante):** ninguna combinación prohibida alcanzable por clics (306 chequeos), por cambio de ancho después de elegir cosechadora (8 transiciones, siempre ajusta y avisa qué cambió), por link (33 URLs, incluidas clase 4, clase insuficiente por ancho, sin ruedas en 40/45, abridora + cuchilla vertical, opciones inexistentes), por almacenamiento manipulado ni por el endpoint (el servidor rearma ruedas y punteras). Clase 4 (S440, Don Roque RV 125 M) nunca elegible en ningún ancho. Abridora y cuchilla vertical son excluyentes (mismo grupo).
- **Bloqueos explicados:** cada tarjeta de cosechadora bloqueada dice el motivo ("Para este ancho hace falta una cosechadora de más potencia…" o la de clase 5/DF1000); "Sin ruedas de apoyo" dice "De serie en 40, 42 y 45 pies".
- **Precio:** en los 306 chequeos y en los 18 desgloses: texto visible = `data-total` = suma del "Detalle del precio" = oráculo (salvo F-001, que solo ocurre con links manipulados). "Recomendada" de cada ancho coherente con ruedas de apoyo incluidas.
- **Link compartible:** copia al portapapeles, abre igual en otro contexto, recarga igual.
- **Pedido:** validaciones del cliente idénticas a las del servidor; doble clic = 1 POST; `clientTotal` = oráculo; textos maliciosos no se ejecutan; recortes de longitud; errores de red/429/500 con mensaje claro y datos conservados mientras el modal sigue abierto; éxito real con referencia `PS-AAMMDD-XXXX` y el pedido completo (ancho, cosechadora con cv y clase, acople con máscara de la marca, opciones con precio, total, contacto).
- **Endpoint:** 403/405/413/415/400/201-honeypot exactamente como corresponde.
- **Celular:** 5 tamaños + zoom 150 %: sin desborde horizontal, barra fija con precio y Siguiente/Enviar pedido, hoja inferior del desglose, modal de pedido usable.
- **Visor:** cámaras, escenas, cosechando/detener, carro, cotas, puntos técnicos, ocultar cosechadora, PNG y pantalla completa sin errores.
- **Sin WebGL:** mensaje claro y el configurador y el pedido siguen funcionando.
- **Consola:** limpia en todos los recorridos normales (solo avisos de rendimiento de SwiftShader).

### Observaciones (no confirmadas, no numeradas)
- `pageerror: Cannot read properties of undefined (reading 'isReady')` apareció 2 veces en situaciones no estándar (cambio de calidad por el store al cargar; tras `WEBGL_lose_context`). No se reprodujo con clics reales (0/3 en `f-isready.cjs`).
- Con basura en `localStorage['piersanti:last']` se vieron una vez 2 `pageerror: Failed to construct 'URL'`; no se repitió (0/2). La app siguió funcionando.
- El primer clic automatizado en "···" tras la carga a veces no abre el menú (limitación conocida del entorno).
- El sitio no envía `Content-Security-Policy` ni `X-Frame-Options` (fuera del alcance funcional; lo anoto para la auditoría de seguridad).
- La referencia del Resumen (`PS-26-0G3A6V7`, "Configuración n.º") y la del pedido (`PS-261211-5F5E`) tienen formatos distintos; puede confundir al hablar con la fábrica.
