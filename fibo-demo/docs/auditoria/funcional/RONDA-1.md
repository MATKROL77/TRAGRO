# Auditoría funcional — Ronda 1 (actualizado 09:47 UTC)

- URL: https://fibo-collect-demo.matiascolimodio.workers.dev/?v=10e723b557
- Build auditado: `index-BIRo2N_K.js` / `scene-entry-B22uJ4Oc.js` (rama `claude/demo-fibo-collect` @ 4da5db2 para el JSON del oráculo).
- Método: caja negra con Playwright + Chromium (service worker bloqueado), clics reales de mouse y teclado; `__fibo` solo para leer estado y preparar casos. Precio verificado contra un oráculo propio escrito desde el JSON (`scripts/lib.js`).
- **Límites**: solo Chromium con render por software (SwiftShader, sin GPU real); sin Safari/Firefox reales ni teléfono físico; teclado virtual no probado. La sesión se cortó dos veces (límite de uso y reinicio del contenedor), por eso la ronda está incompleta: ver "No probado todavía".

## a) Matriz de cobertura

| Área | Qué se probó | Casos | Resultado |
|---|---|---|---|
| 8 modelos × 6 pasos × cada control (`scripts/matrix.js`) | Clic real en cada radio, checkbox (clic + Espacio), contador (+ hasta el máx., clic forzado sobre el máx., doble clic −, Enter hasta 0), deslizador (End/Home/flechas/clic en extremos), colores, flechas en radiogroups, Next/Previous, clic en número de paso, Enter; filas bloqueadas (candado + motivo, clic forzado no cambia nada). Tras cada cambio: precio visible = `__fibo.total` = suma de Price details = oráculo, línea por línea; invariantes de reglas; `scrollY===0`, sin scroll de página ni desborde; sin "undefined/NaN"; `collisions()` vacío al final de cada paso y con mini mix / pivotante; enlace final recargado reproduce selección y total; consola/red limpias | 1.098 verificaciones (FS1200 132, FS1800 132, F1200 132, F1800 132, F2200 132, FP1200 146, FP1800 146, FP2200 146) | **0 fallos** |
| Reglas (`t1.js`, `t2.js`) | mini mix ↔ cinta hidráulica y largo ≥ 8 m, altura fija 3,6 m; tope de altura por largo (6 m→3,0; 8 m→3,8); bypass solo FP; PVC solo F/FS; cambio de modelo e Inliner | manual dirigido | reglas correctas; ver F-001, F-002 |
| Modales (`flows.js`, escritorio) | Price details, Summary, Quote, Share, Compare: abre con Enter, foco entra, Escape cierra, clic fuera cierra, foco vuelve al botón, entra en pantalla | 5 × 6 | OK (el "foco atrapado" marcado FAIL en el log es artefacto del script: el foco pasa por `body`, comportamiento nativo de `<dialog>`; falta re-ejecutar con el script corregido) |
| Price details / Summary / Copy summary / Share | config rica FP2200 (€509.600): suma de líneas = total = oráculo; Summary agrupado suma = total; portapapeles con el resumen; Share copia enlace y el enlace reproduce selección y total | 8 | OK |
| Compare (escritorio) | vacío, guardar A y B, contador "Compare · 2", 3er guardado abre el comparador para reemplazo explícito y cancelar no cambia, 3 columnas, totales y Δ correctos, Show differences only (37→24 filas), encabezado fijo, Copy link de A abre A, Rename con `<img onerror>`+emoji+300 caracteres no inyecta HTML, Load (pide confirmar si la actual no está guardada), persistencia tras recargar, Remove, Pre-built models (8 modelos) | 20 | OK; ver F-003, F-004 |
| Barra del visor (`misc.js visor`; FS1200, F1800, FP2200) | 6 cámaras (poses distintas), Escape/clic fuera en popovers, Site/Studio, Dimensions, Vehicle, menú … (auto-rotate gira y se detiene, Auto/Low/High, Credits con Escape y foco de vuelta), Save image (PNG 1500×1019, ~2 MB, no vacío), arrastrar, rueda (sin scroll de página), pan, Full screen entrar/salir, See it in action (arranca, fin "Loaded/Play again", cambiar paso/opción/modelo durante la secuencia), consola limpia | 3 × ~28 | OK (los FAIL "calidad" y "fin natural" del log son artefactos del script: leía `aria-pressed` donde no lo hay y usaba `action.seek`, que no es alcanzable por el usuario) |
| Robustez (`misc.js`) | 27 URLs inválidas/absurdas (modelo inexistente, Inliner 99x9, cantidades 999/−5/1e9/abc/2.7, altura 99/−1/NaN, incompatibles, claves desconocidas, 5.000 caracteres, `<script>`, duplicados): siempre estado válido y URL corregida, sin XSS ni errores; atrás del navegador; recarga a mitad de carga ×4; localStorage bloqueado/lleno/con basura; chunk 404 (aviso "A new version of the configurator is available." + fallback usable); GLB 404; sin WebGL (mensaje y configurador usable); `prefers-reduced-motion`; 8 pestañas | 40 | OK |
| Pérdida de contexto WebGL (`t4.js`) | `loseContext()` una vez: aparece "Restoring 3D view…", canvas nuevo y vuelve a `ready` solo en ~14 s (render por software); después cambiar de modelo actualiza el 3D | 2 corridas | OK. Con 4 pérdidas forzadas cada 5 s (antes de que termine de recuperar) queda en "Restoring 3D view…" durante la prueba; caso artificial, no concluyente |
| Request a quote (`flows.js`, escritorio y iPhone 13, todo interceptado) | vacío → error en cada obligatorio, `aria-invalid` y foco en el primero; 6 emails inválidos; sin consentimiento; solo espacios; textos de 6.000 caracteres/emoji/`<script>` (maxlength 200/2000/40, sin inyección); doble clic → 1 solo POST, botón deshabilitado y "Sending…"; éxito con referencia; el POST lleva `config` y `clientTotal` correctos; red caída, 429 y 500 → mensaje, formulario abierto, datos conservados, reintento posible | 2 × 22 | OK; ver F-005 |
| Envío real | 1 de 2: F1800 + 2 vibradores + silo 57 + generador (€338.400), empresa "AUDIT TEST", audit@example.com, doble clic en enviar | 1 | **201**, un solo POST, "Thank you. Your request has been sent. Reference: 72ab3097-a2a5-4108-a309-27dbe4c4431a" (`capturas/flujos-quote-real-exito.png`) |
| Móvil iPhone 13 (`flows.js mobile`, `t5.js`, toques reales) | barra inferior (precio → Price details, Next ×5 → "Request a quote" abre el formulario), Summary, Copy summary, Share, Compare (vacío, guardar A desde el modal y B desde Price details, tabla desplazable, cerrar con X), sin desborde horizontal | 36 + manual | OK |
| Technical data (`misc.js tech`) | 12 campos (mezclador bruto/neto, producción, peso, kVA, A, motor, sitio mínimo y área, tanque de agua, ancho, generador recomendado) × 8 modelos (FP con 2 Inliners) contra el JSON | 132 | OK |
| Aleatoria por `__fibo.set` (`random.js 300 0`, semilla 20261207) | 300 selecciones al azar (incluye valores fuera de rango e incompatibles): precio visible = total = suma de líneas = oráculo, invariantes, sin scroll ni texto roto; cada 10: `collisions()` y recarga del enlace en otra pestaña (30 enlaces) | 300 + 30 | **0 fallos reales**. El único FAIL del log (caso 263, precio visible €418.451 con total €355.600) era la animación del precio sin terminar por carga de la máquina: repetido aislado (`t6.js`) converge en ~1 s |
| Aleatoria con clics reales (`random.js 0 100`, semilla 777) | recorridos al azar: paso al azar + hasta 6 clics en controles habilitados, mismas verificaciones | en curso al cierre (último recorrido registrado: w76 de 100) | 0 fallos de precio/reglas/enlaces/colisiones. 41 clics no llegaron a registrarse en 4 s (casi todos en el paso 4) — ver observación O-1 |
| Tamaños (`sizes.js`) | 15 de 17 viewports recorridos (6 pasos, Technical data, modales, menús): sin desborde horizontal ni salto de página en ninguno | 15 | Sin hallazgos confirmados; la heurística de "tapado" da falsos positivos con paneles desplazables y hay que revisar capturas (pendiente) |

### No probado todavía
- Revisión visual de capturas por tamaño (solo miré iPhone 13: correcto), Pixel 7 y 667×375, axe-core y orden de tabulación completo, red lenta y offline con service worker, revisión de ortografía, gestos táctiles sobre el 3D, tipos de vehículo (no encontré selector de tipo en la barra: solo Vehicle sí/no).

## b) Hallazgos

### F-001 — BAJA — Aviso con dato incorrecto al acortar la cinta con mini mix activo
- Pasos: abrir `/?model=FS1200` (pasa en cualquier modelo) → paso 4 → tildar "Mini mix truck loading" (altura queda en 3,6 m) → elegir "Conveyor length: 6 m". Viewport 1920×1080.
- Obtenido: aviso "Mini mix truck loading needs a longer conveyor (8 m or more). Discharge height lowered to 2.2 m: a 6 m conveyor reaches up to that height." La altura vuelve a 2,2 m (valor por defecto), pero una cinta de 6 m llega hasta 3,0 m (el propio deslizador lo dice: "Up to 3.0 m with a 6 m conveyor").
- Esperado: que el texto no afirme que 6 m "llega hasta" 2,2 m (o bajar la altura a 3,0 m, que es el tope real).

### F-002 — MEDIA — Cambiar de modelo o de Inliner recorta/quita opciones sin avisar
- Pasos: abrir `/?model=F1200&vibrators=4&bulk_bag_splitters=4&moisture_probes=4&hopper_cover=pvc_manual&hopper_extended_sides=1` (€313.400) → paso 1 → clic en FS1200.
- Obtenido: vibradores, rompe-bolsas y sondas pasan de 4 a 2 sin ningún aviso (`#toast` oculto; `#live` solo dice "Total updated: €269,200"). Luego clic en FP1200: se quitan la lona PVC y los bordes extendidos, también sin aviso. Al volver a F1200 no se restauran (€289.400). Igual al cambiar Inliner 8 cajas → 3 cajas con 8 vibradores (quedan 3, sin aviso).
- Esperado (consigna: "cambiar de modelo conserva lo compatible y avisa lo que cambió"): un aviso que nombre lo que se ajustó o quitó. El JSON ya trae el texto `messages.option_unavailable_for_model` ("{option} is not available for the {model}.") y no se usa.
- Captura: `capturas/t2-cambio-modelo.png`.

### F-003 — BAJA — En Compare, las acciones de cada columna quedan fuera de la vista
- Pasos: guardar A y B → abrir Compare en 1920×1080.
- Obtenido: "Load this configuration", Rename, Remove, Copy link, "Save as A/B" están al pie de una tabla de 37 filas (y ≈ 1.442 px); no se ven sin desplazar la tabla hasta el final y nada indica que existen.
- Esperado: acciones junto al encabezado de cada columna (que ya es fijo) o un indicio visible.
- Capturas: `capturas/t2-compare-saveA.png` (vista inicial), `capturas/t3-tras-load-B.png` (pie de tabla).

### F-004 — BAJA — "Pre-built models" carga el modelo con las opciones actuales, no el precio base que muestra
- Pasos: con una configuración con extras, Compare → Pre-built models → "Select this model: F1200".
- Obtenido: la pestaña dice "Prices are indicative base prices", pero al elegir F1200 el total queda en €372.900 (base €275.000 + los extras que ya tenía la configuración actual), sin aviso.
- Esperado: o cargar el modelo "de fábrica", o aclarar que se conservan las opciones actuales.

### F-005 — BAJA — El límite de envíos (429) muestra el mismo error genérico
- Pasos: Request a quote con datos válidos y el servidor respondiendo 429 `{"error":"rate_limited"}` (interceptado; es la respuesta real del Worker al pasar 5 envíos por minuto).
- Obtenido: "Sorry, something went wrong. Please try again later." (igual que con 500 o sin red). Los datos se conservan y se puede reintentar.
- Esperado: un texto propio del límite ("Too many requests, please wait a minute"), ya que el Worker manda `Retry-After: 60`.
- Captura: `capturas/flujos-desk-quote-429.png`.

### O-1 — Observación (no concluyente, depende del entorno) — La interfaz tarda en responder mientras el 3D se reconstruye
- Con render por software, cada cambio del paso 4 (tipo/largo de cinta, pivotante, mini mix, silo) bloquea el hilo principal en tramos de 0,6–1,6 s durante varios segundos; un clic en "Mini mix truck loading" justo después de tildar "Pivoting conveyor" tardó 7,4 s en registrarse (`t7.js`). Ningún clic se pierde: todos terminan aplicándose.
- No puedo afirmar que pase con GPU real. Conviene que alguien lo pruebe en una PC de oficina sin placa dedicada: si se nota, es candidato a MEDIA.

## c) Verificado OK
Todo lo marcado OK en la matriz. En particular: precio coherente en las 1.098 verificaciones de los 8 modelos, candados con motivo en cada opción no disponible, ningún estado inválido alcanzado, enlaces compartibles reproducibles, 0 errores de consola / 404 / pageerror en matriz, visor y robustez, 0 colisiones.

Detalle crudo en `out/` (logs y JSON por suite) y capturas en `capturas/`.
