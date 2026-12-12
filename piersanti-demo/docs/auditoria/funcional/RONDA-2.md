# Auditoría funcional · Ronda 2 · Configurador Piersanti DF2100

- **URL auditada:** https://piersanti-configurador.matiascolimodio.workers.dev/?v=56bde5a
- **Build:** `assets/index-Tb2A6W--.js` (chunks `three-CAqilKo1.js`, `r3f-YtJngZx_.js`)
- **Fecha:** 11–12 de diciembre de 2026. Caja negra sobre la URL pública, Chromium headless (Playwright), render por **software (SwiftShader)**.
- **Oráculo:** el mismo de la ronda 1. Precio y reglas se calculan desde `docs/piersanti/datos-df2100.json`, sin usar código de la app.
- **Scripts:** `scripts/` (los de la ronda 1 apuntan a la versión nueva y se suman `fixes.cjs`, `fixes-f006.cjs`, `chunk-r2.cjs`, `diag-r2.cjs`, `f004-diag.cjs`, `f004-visual.cjs`, `run-r2.sh` y `run-r2b.sh`). **Salidas:** `out/r2/`. **Capturas:** `capturas/r2/`.
- **Envíos reales:** 1 de 1, `PS-261211-2Z27` ("AUDIT TEST" / `audit@example.com`). Sirvió para confirmar F-001 en el servidor. El resto se interceptó con `page.route`.

## Resumen

**Los 9 hallazgos de la ronda 1 están arreglados**, cada uno verificado al menos 2 veces. Rehice la auditoría entera y no encontré **ninguna regresión**, tampoco por los cambios visuales (luz, cosechadora, cámara del acople y piezas nuevas). Lo central se sigue cumpliendo: **no hay ningún camino para armar algo que la fábrica no fabrica**.

Aparece **un solo hallazgo nuevo, BAJA y anterior a esta versión**: un error de consola cuando el navegador tiene basura guardada en una clave. La app sigue funcionando.

| Severidad | Ronda 1 | Ronda 2 (abiertos) |
|---|---|---|
| BLOQUEANTE | 0 | 0 |
| ALTA | 1 | 0 |
| MEDIA | 2 | 0 |
| BAJA | 6 | 1 (F-010, nuevo) |

---

## (a) Verificación de los arreglos de la ronda 1

| Id | Qué se pidió | Cómo lo verifiqué | Resultado |
|---|---|---|---|
| **F-001** ALTA | El link ignora `c` y `t`, sin recargos ni en el cliente ni en el servidor | Link con colores rojo/verde, RAL raros y texto con `<img onerror>` (DF2137 + MF 9895 + Schumacher + sensor + ruedas), ×2: la pintura y el texto quedan los de fábrica; precio visible = `data-total` = 134.480 = oráculo; el desglose no muestra claves sin traducir; el cuerpo del POST lleva colores de marca y texto vacío; en la pantalla de éxito, la suma de las líneas da 134.480, igual que el total. Sin inyección. Además, 3 casos de `urls.cjs` (texto, colores, texto largo) dan precio = oráculo. **Envío real** con `colors` y `text` crudos en el JSON: el servidor responde `{"ok":true,"ref":"PS-261211-2Z27","total":134480}` = oráculo | ✅ arreglado |
| **F-002** MEDIA | Al volver a un ancho menor se recupera lo elegido; aviso "Con este ancho volvemos a lo que habías elegido"; si el cliente elige algo a propósito, manda su elección | 30 pies sin ruedas (100.580) → 40 pies (aviso "Ajustamos…", ruedas puestas) → 30 pies: **sin ruedas, 100.580**, con el aviso "Con este ancho volvemos a lo que habías elegido. Ruedas de apoyo: Ruedas de apoyo → Sin ruedas de apoyo" (×2, más `storage.cjs` ×1). Si en el medio se elige otra cosa (el molinete), se siguen recuperando las ruedas. 30 sin ruedas → 45 → 37 recupera "sin ruedas" y el precio coincide con el oráculo. Si el cliente elige "con ruedas" a propósito en 35 pies y después va a 42 y a 30, quedan **con ruedas**: manda su elección (×2) | ✅ arreglado |
| **F-003** MEDIA | Si falla un JS o el preload: 1 recarga (como mucho 1 por minuto) y, si vuelve a fallar, "No se pudo cargar el configurador" + "Reintentar" | `three-*.js` con 404 persistente, ×2: 1 recarga y después "No se pudo cargar el configurador. Revisá la conexión y volvé a intentar. **Reintentar**". Al sacar el 404 y tocar Reintentar, el configurador carga. Una segunda visita dentro del minuto no vuelve a recargar sola y muestra el mensaje directo. Con una falla **transitoria** (solo el primer pedido), ×2: recarga una vez y carga completo. `robustez.cjs` (todos los chunks salvo index con 404) muestra el mensaje con Reintentar | ✅ arreglado |
| **F-004** BAJA | El aviso de configuración recuperada dura 15 s desde que se ve la máquina, y 45 s sin 3D | Registro de los cambios de estado de la app (suscripción al store), ×2: `viewerReady` a los 2.866 ms y fin del aviso a los 17.868 ms; en la segunda corrida, 4.637 → 19.638 ms. Son **15,0 s exactos** en ambas. Sin WebGL, ×2: visible de 0 a 44 s y se va a los 45 s. Con una URL con parámetros (`?v=…`, `?utm_source=…`), el aviso se ve 3/3 | ✅ arreglado (ver nota) |
| **F-005** BAJA | El ajuste elige la cosechadora más chica que alcanza y, al volver, recupera la anterior | DR550 a 35 pies → **Vassalli 1550 EHD** (aviso "Vassalli DR550 Ax Mix → Vassalli 1550 EHD"); a 45 → V760 2WD (clase 8, la menor que alcanza); de vuelta a 30 → **DR550** con el aviso "Con este ancho volvemos…" (×2). Barrido de 16 combinaciones (las 6 marcas; Case IH y Vassalli × 6 anchos): siempre la de menor clase que alcanza (16/16, ×2) | ✅ arreglado |
| **F-006** BAJA | Escape cierra el detalle del precio | Foco en el botón, Enter y Escape: se cierra, `aria-expanded="false"` y el foco queda en "Detalle del precio" (`fixes.cjs` ×1, `fixes-f006.cjs` ×1 y `modales.cjs` ×1) | ✅ arreglado |
| **F-007** BAJA | h1 dentro de main, cuerpo de los modales enfocable, encabezado en la tabla de Comparar | axe-core 4.10.2 en los 5 pasos y los 3 modales: **0 violaciones** (en la ronda 1 eran `region`, `scrollable-region-focusable` y `empty-table-header`). Resumen: Tab y Shift+Tab no salen del modal, Escape cierra y el foco vuelve a "Resumen" (×2) | ✅ arreglado |
| **F-008** BAJA | Barra del visor de 44 px de alto; en 320–400 px, 36–40 px de ancho | iPhone 13, 360 y 390: Cámaras, Ver cosechando, Cargar en el carro y Más miden **40×44**. En 320: 36×44. En 412 no queda ningún botón de la barra por debajo de 44 | ✅ arreglado, como se describió |
| **F-009** BAJA | Las opciones bloqueadas sin precio no dicen "Estándar"; no aparece "Entrega estimada" sin plazo | "Sin ruedas de apoyo" en 40 pies: "El cabezal se apoya en los patines. De serie en 40, 42 y 45 pies.", sin "Estándar". Ninguna tarjeta bloqueada dice "Estándar". El Resumen y el PDF no dicen "Entrega estimada" (×2) | ✅ arreglado |

**Nota sobre F-004:** la primera medición daba unos 8 s visibles en lugar de 15, pero era un error mío. Esperaba la carga con `waitForFunction` por `requestAnimationFrame`, que con render por software se resuelve varios segundos tarde, así que el reloj arrancaba tarde. El registro por suscripción al store (`out/r2/f004-diag.json`) da 15,0 s exactos. En `f004-visual.json` el muestreo por segundo confirma que, mientras está activo, el aviso es visible, opaco y nada lo tapa.

## (b) Re-auditoría completa: cobertura

| # | Área | Casos | Resultado | Salida |
|---|---|---|---|---|
| 1 | **Matriz con clics reales**: 6 anchos × 6 marcas × 28 modelos × 13 opciones, más "todo caro" y "todo estándar" | **306 chequeos** + 18 desgloses | **0 fallas**, 0 discrepancias de habilitado/bloqueado, 0 clics en tarjetas bloqueadas que cambien algo, consola limpia | `out/r2/matriz.json`, `matriz-progreso.log` |
| 2 | **Avisos por cambio de ancho** | 8 transiciones (4 marcas) + ruedas + F-002/F-005 | Ajusta, avisa, recupera al volver; precio = oráculo | `storage-avisos.json`, `fixes.json` |
| 3 | **Link compartible** + **33 URLs manipuladas** (las mismas de la ronda 1) | 33 + ida y vuelta | **33/33 OK** (en la ronda 1 eran 30/33). Ida y vuelta: misma selección y 137.980 = oráculo; la recarga conserva | `urls.json` |
| 4 | **Última configuración** | recuperar, "Empezar de nuevo" (×3), el link manda, JSON incompatible guardado, basura, almacenamiento bloqueado | OK. "Empezar de nuevo" vuelve a DF2140/Case IH 7150 y persiste. Con basura en `piersanti:last`, ver F-010 | `storage-avisos.json`, `f-resumen-empezar.json`, `diag-r2.json` |
| 5 | **Modales con teclado** + comparador A/B | Resumen, Enviar pedido, Comparar, Detalle del precio; guardar A y B, "Usar esta" | OK: foco adentro, sin escape con Tab, Escape cierra y el foco vuelve. Comparador: muestra A (129.580) y B (45 pies), y cargar A da precio = oráculo | `modales.json`, `f-resumen-empezar.json` |
| 6 | **Pedido (UI)** interceptado | vacío, 8 inválidos, sin consentimiento, textos maliciosos y largos, doble clic, red caída, 429, 500, 201 sin ref, 200 HTML, Enter, éxito | OK. Doble clic = 1 POST; `clientTotal` = oráculo; recortes 120/2000; sin inyección; los mensajes de error dejan el botón habilitado; el éxito trae ancho, marca, modelo, acople, opciones, total, contacto y referencia | `pedido.json`, `form-stdout.txt` |
| 6 | **Endpoint directo** | los mismos 22 casos de la ronda 1 + 1 envío real | Idéntico a la ronda 1 (403/405/413/415/400/honeypot 201). Envío real: total = oráculo | `api.txt`, `api-real.txt` |
| 7 | **Barra del visor** | 6 cámaras, Estudio/Campo/Ruta, cosechando/detener, carro ida y vuelta, menú ··· (4 casillas, ida y vuelta ×2), PNG (1,1 MB), pantalla completa | OK, sin errores de consola; el precio no cambia | `barra.json`, `menu-mas.json` |
| 8 | **Celular** | iPhone 13, 320, 360, 390, 412 (táctil) + zoom 150 % (911×512) | OK: sin desborde; barra fija; Siguiente ×4 → Enviar pedido; hoja inferior del desglose; modal de pedido usable; nada tapa el botón principal | `movil.json` |
| 9 | **Robustez** | chunk 404 (persistente y transitorio), texturas 404, sin WebGL, `getContext` nulo, reduced-motion, red lenta (~13 s), offline en 2ª visita (sin service worker, no aplica), pérdida y restauración del contexto WebGL | OK (F-003 arreglado). Sin WebGL se puede configurar y pedir. Con pérdida de contexto, el panel sigue y el precio coincide con el oráculo | `robustez.json`, `chunk-r2.json` |
| 10 | **Accesibilidad** | axe-core en 8 pantallas, 70 Tab, objetivos < 44 px | **0 violaciones**; orden de tabulación lógico | `a11y.json` |
| 11 | **Aleatorio** | 300 cambios por el store (semilla 20261211) + **60 recorridos con clics reales**: 29 con la semilla 20261211 y 31 con la semilla 777, en total 291 clics | **0 fallas**: reglas siempre cumplidas y `data-total` = oráculo tras cada clic; texto visible = oráculo al final de cada recorrido | `azar-parte1.json`, `azar-parte2.json` y sus `*-progreso.log` |
| — | **PDF del Resumen** (pendiente de la ronda 1) | "Descargar PDF" ×2 y lectura con `pdftotext` | OK: `PS-26-0G3A6V7.pdf` (136 KB, 2 páginas) con ancho, cosechadora y total = oráculo; sin `undefined`, sin claves sin traducir y sin "Entrega estimada" | `out/r2/resumen-1.pdf`, `resumen-1.txt` |

### Qué NO pude probar (y por qué)
- **Los 40 recorridos al azar que quedaron pendientes de la ronda 1**: con render por software cada recorrido tarda unos 43 s. Hice los 60 de esta ronda en dos tandas (un proceso en segundo plano se cortó a las 2 h y relancé el resto con otra semilla) y no entraron los 40 extra.
- **Si el servidor corrige la cosechadora incompatible en D1**: la respuesta solo trae `ref` y `total`, y no se tocan recursos de Cloudflare.
- **Safari/iOS real y Firefox**: solo probé Chromium, con emulación de iPhone 13.
- **Calidad visual** de la luz y las piezas nuevas: revisé que no rompan nada funcional (la matriz, la barra y las capturas `capturas/r2/08-*` no tienen errores), no hice una evaluación estética.
- **Disciplina de un navegador a la vez**: durante ~1 minuto el diagnóstico visual de F-004 se superpuso con el final de los recorridos al azar. No afecta los resultados (ambos son por estado y no por tiempos), pero lo dejo registrado.

---

## (c) Hallazgos abiertos

### F-010 · BAJA · Con basura en `localStorage['piersanti:last']`, al cargar sale un error de JS `Failed to construct 'URL': Invalid URL`
- **Build / viewport:** `index-Tb2A6W--.js`, 1280×800.
- **Pasos:** abrir la URL, ejecutar `localStorage.setItem('piersanti:last','%%%basura')` y recargar.
- **Esperado:** ignorar el valor corrupto sin errores.
- **Obtenido:** `pageerror: Failed to construct 'URL': Invalid URL`. La app carga igual, con la configuración de fábrica (DF2140), las reglas se cumplen y el precio coincide con el oráculo. Las otras tres claves (`piersanti:family`, `piersanti:cfg:draper`, `umbral:gpu`) con basura no dan error.
- **Reproducido:** 2/2 aislando la clave (`out/r2/diag-r2.json`). También salió en `storage.cjs` en la ronda 1 (1/1) y en la ronda 2 (1/1). Ya existía en la versión anterior y no es una regresión.
- **Impacto:** bajo. Solo pasa si el valor guardado está corrupto (por ejemplo, editado a mano o por una extensión).

### Observaciones (no numeradas)
- `pageerror: Cannot read properties of undefined (reading 'isReady')`: salió **1 vez** en `robustez.cjs` (con `prefers-reduced-motion`, en el primer clic tras cargar). No se repitió en 6 cargas aisladas (3 con reduced-motion y 3 sin), aunque en todas la calidad baja sola de medium a low a los ~5,5 s. En la ronda 1 salió 2 veces en situaciones parecidas. Puede venir del cambio automático de calidad con poco rendimiento y ser propio de SwiftShader; conviene mirarlo con una GPU lenta real.
- La cámara "Detalle del acople" muestra la máquina desde un ángulo en el que la tarjeta de precio tapa casi la mitad del cuadro (igual que en la ronda 1). Es un tema estético, no funcional.
- Otros objetivos táctiles algo menores a 44 px fuera de la barra del visor: el botón flotante "Comparar" (121×40) y las pestañas Configurar/Rendimiento (40 de alto). No estaban en el alcance de F-008.
- Seguridad (fuera del alcance funcional): siguen sin enviarse `Content-Security-Policy` ni `X-Frame-Options`.
