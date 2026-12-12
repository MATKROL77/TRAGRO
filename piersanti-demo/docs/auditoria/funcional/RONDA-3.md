# Auditoría funcional · Ronda 3 · Configurador Piersanti DF2100

- **URL auditada:** https://piersanti-configurador.matiascolimodio.workers.dev/?v=c7b2a75
- **Build:** `assets/index-BSoDsecu.js`
- **Fecha:** 12-dic-2026 · caja negra sobre la URL pública · Chromium headless (Playwright) · render por **software (SwiftShader)**
- **Oráculo:** el de las rondas anteriores (precio y reglas desde `docs/piersanti/datos-df2100.json`).
- **Scripts:** `scripts/` (los mismos de las rondas 1 y 2, apuntados a la versión nueva con `AUD_V=c7b2a75 RONDA=r3`; nuevos: `stress-r3.cjs`, `hud-r3.cjs`). **Salidas:** `out/r3/` · **Capturas:** `capturas/r3/`
- **Envíos reales:** **0** (todo interceptado; las pruebas del endpoint directo son de validación o honeypot y no guardan).

## Resumen

**0 hallazgos abiertos.** Los 3 puntos de esta ronda están resueltos y verificados ≥ 2 veces:
- **F-010:** la basura en `piersanti:last` se descarta sin error.
- **Error «isReady»:** no aparece ni con ráfagas de clics y cambios de calidad.
- **Objetivos de 44 px:** Comparar, Configurar y Rendimiento ya los cumplen.

El CSP `frame-ancestors` está presente y bloquea el embebido desde un origen ajeno. Repetí la re-auditoría completa sin fallas ni regresiones:
- matriz: 306 chequeos;
- URLs manipuladas: 33/33;
- recorridos al azar con clics: 100 (los 60 de la ronda más los 40 pendientes de la ronda 1).

Los arreglos de las rondas 1 y 2 se mantienen. Los cambios visuales no rompen nada funcional (cosechadora, paja en Campo, suciedad).

| Severidad | Ronda 1 | Ronda 2 | Ronda 3 (abiertos) |
|---|---|---|---|
| BLOQUEANTE | 0 | 0 | 0 |
| ALTA | 1 | 0 | 0 |
| MEDIA | 2 | 0 | 0 |
| BAJA | 6 | 1 | **0** |

---

## (a) Cambios de esta ronda

| Punto | Cómo lo verifiqué | Resultado |
|---|---|---|
| **F-010** · basura en `piersanti:last` | Basura en cada clave por separado (`piersanti:family`, `piersanti:last`, `piersanti:cfg:draper`, `umbral:gpu`) y recarga, ×2 (`diag-r2.cjs`). Además, todas las claves con basura (`storage.cjs`) | **0 errores** en las 8 cargas y en la de todas juntas. Carga la configuración de fábrica (DF2140), reglas OK. En la ronda 2: 2/2 con error ✅ |
| **Observación «isReady»** (compileAsync) | `stress-r3.cjs`: 6 corridas (3 con `prefers-reduced-motion`, 3 sin), **246 clics reales** sin esperar entre ellos: 12 anchos seguidos, 15 opciones de molinete/corte, las 6 marcas, y 8 cambios de calidad high/low/medium (preparados por el store) intercalados con cambios de ancho. Más 6 cargas aisladas (`diag-r2.cjs`), en las que la calidad baja sola de medium a low a los ~4,5 s, y los 300 cambios y 100 recorridos al azar | **0 `pageerror`** y consola limpia; al final de cada ráfaga, reglas OK y precio = oráculo (163.180). En la ronda 2 había salido 1 vez y en la ronda 1, 2 veces ✅ |
| **44 px** en Comparar y en las pestañas Configurar/Rendimiento | Medición de objetivos táctiles en iPhone 13, 320, 360, 390, 412 y 911×512 (`movil.cjs`) y en 1440×900 (`a11y.cjs`) | Ya no aparecen en la lista de objetivos < 44 px. La barra del visor sigue en 40×44 (36×44 a 320 px), como en la ronda 2 ✅ |
| **CSP** `frame-ancestors 'self' https://piersanti.com.ar https://*.piersanti.com.ar` | `curl -I` a `/`, `/?v=c7b2a75`, al JS y al endpoint. Además, un iframe desde una página `about:blank` | El HTML lo envía y el JS/API no lo necesitan. Chromium bloquea el iframe: «Framing … violates the following Content Security Policy directive: frame-ancestors…» ✅ |
| **Cambios visuales** (cosechadora, paja picada en Campo, suciedad) | Matriz completa, barra del visor (7 cámaras, Estudio/Campo/Ruta, cosechando, carro, menú ···), pérdida de contexto WebGL, captura PNG y capturas `capturas/r3/08-*` | Sin errores de consola, el precio no cambia y la captura PNG baja bien (1,08 MB) ✅ |

## (b) Regresión de los arreglos anteriores (×2 cada uno, `fixes.cjs`)

| Id | Resultado ronda 3 |
|---|---|
| F-001 · link con `c`/`t` | Colores y texto de fábrica; precio = `data-total` = 134.480 = oráculo; sin claves sin traducir; POST con colores de marca; en la pantalla de éxito, la suma de las líneas da igual al total; sin inyección ✅ |
| F-002 · ruedas al volver a un ancho menor | 30 sin ruedas → 40 → 30: sin ruedas y USD 100.580, con el aviso «Con este ancho volvemos a lo que habías elegido». Cuando el cliente eligió algo a propósito, manda su elección ✅ |
| F-003 · chunk 404 | Persistente: 1 recarga, después «No se pudo cargar el configurador» con «Reintentar», y Reintentar carga. Transitorio: recarga y carga. Una segunda visita dentro del minuto no recarga en bucle ✅ |
| F-004 · aviso de configuración recuperada | Registro del store: 2.276 → 17.278 ms y 3.604 → 18.606 ms. Son **15,0 s** desde que la máquina está lista, ×2. Sin 3D: 45 s, ×2. Con parámetros en la URL (`?v`, `?utm`): el aviso se ve 3/3 ✅ |
| F-005 · cosechadora más chica que alcanza | DR550 → 1550 EHD en 35 pies, V760 en 45 pies, DR550 al volver a 30. Barrido de 16 combinaciones: 16/16 ✅ |
| F-006 · Escape cierra el detalle | Se cierra con `aria-expanded="false"` y el foco queda en el botón ✅ |
| F-007 · axe | **0 violaciones** en 5 pasos y 3 modales ✅ |
| F-008 · barra del visor | 40×44 y 36×44 a 320 px ✅ |
| F-009 · textos | Ninguna tarjeta bloqueada dice «Estándar»; no aparece «Entrega estimada» ni en el Resumen ni en el PDF ✅ |

## (c) Re-auditoría completa: cobertura

| # | Área | Casos | Resultado | Salida |
|---|---|---|---|---|
| 1 | **Matriz con clics reales**: 6 anchos × 6 marcas × 28 modelos × 13 opciones, más «todo caro» y «todo estándar» | **306 chequeos** y 18 desgloses | **0 fallas**: 0 discrepancias entre habilitado y bloqueado, 0 cambios al hacer clic en tarjetas bloqueadas, desglose = total = oráculo, consola limpia | `matriz.json`, `matriz-progreso.log` |
| 2 | **Avisos por cambio de ancho** | 8 transiciones con 4 marcas, ruedas y F-002/F-005 | Ajusta, avisa y recupera al volver | `storage-avisos.json`, `fixes.json` |
| 3 | **Link compartible** y **33 URLs manipuladas** | 33, más la ida y vuelta | **33/33 OK**. Ida y vuelta con la misma selección y 137.980 = oráculo; la recarga la conserva | `urls.json` |
| 4 | **Última configuración** | Recuperar, «Empezar de nuevo» (×3), el link manda sobre lo guardado, JSON incompatible guardado, basura, almacenamiento bloqueado | OK, sin errores (F-010 resuelto) | `storage-avisos.json`, `f-resumen-empezar.json`, `diag-r2.json` |
| 5 | **Modales con teclado** y comparador A/B | Resumen, Enviar pedido, Comparar, Detalle del precio; guardar A y B, «Usar esta» | OK en los 3 modales: foco adentro, Tab no sale, Escape cierra y el foco vuelve. Comparador OK, cargar A da precio = oráculo | `modales.json` |
| 6 | **Pedido** (interceptado) | Vacío, 8 datos inválidos, sin consentimiento, textos maliciosos y largos, doble clic, red caída, 429, 500, 201 sin referencia, 200 con HTML, Enter, éxito | OK: 0 POST con datos inválidos; doble clic = 1 POST; `clientTotal` = oráculo; sin inyección; mensajes de error claros con el botón habilitado; el éxito muestra el pedido completo | `pedido.json`, `form-stdout.txt` |
| 6 | **Endpoint directo** | Los 22 casos de las rondas anteriores | Igual que antes (403/405/413/415/400/honeypot 201) | `api.txt` |
| 7 | **Barra del visor** | Cámaras, escenas, cosechando/detener, carro, menú ··· (4 casillas ida y vuelta, ×2), PNG, pantalla completa | OK, sin errores; precio = oráculo | `barra.json`, `menu-mas.json` |
| 7b | **Panel «cosechando»** | Valores del panel cada 2 s durante 40 s, en 40 y 30 pies, ×2 | El panel arranca en ~1,5 km/h y **acelera hasta 7,0 km/h en ~26 s**. Ahí coincide exacto con la tarjeta: 5,9 ha/h y 20,6 t/h en 40 pies; 4,4 ha/h en 30 pies. No es un defecto: durante la aceleración los números son menores que los de la tarjeta | `hud-r3.json`, `capturas/r3/HUD-*.png` |
| 8 | **Celular** | iPhone 13, 320, 360, 390 y 412 (táctil), y zoom 150 % (911×512) | OK: sin desborde, barra fija, «Siguiente» ×4 → «Enviar pedido», hoja inferior del desglose, modal usable, nada tapa el botón principal | `movil.json` |
| 9 | **Robustez** | chunk 404, texturas 404, sin WebGL, `getContext` nulo, reduced-motion, red lenta, offline en la segunda visita, pérdida de contexto WebGL | OK y **sin errores de JS en ninguna variante** (en la ronda 2, reduced-motion había dado 1 «isReady») | `robustez.json`, `chunk-r2.json` |
| 10 | **Accesibilidad** | axe-core 4.10.2 en 8 pantallas, 70 Tab, objetivos < 44 px | **0 violaciones** | `a11y.json` |
| 11 | **Aleatorio** | 300 cambios por el store (semilla 20261211) y **100 recorridos con clics reales**: 50 con la semilla 777 y 50 con la semilla 20261211 | **0 fallas** (detalle en la fila siguiente) | `azar-parte1.json`, `azar-parte2.json` |
| — | **PDF del Resumen** | «Descargar PDF» ×2 y `pdftotext` | 2 páginas; ancho, cosechadora y total = oráculo; sin `undefined` ni claves sin traducir; sin «Entrega estimada» | `fixes.json`, `resumen-*.pdf/txt` |

**Aleatorio (fila 11):** 300 cambios por el store, con 0 fallas. 100 recorridos con **480 clics reales** (242 + 238), con 0 fallas: tras cada clic se cumplen las reglas y `data-total` = oráculo; al final de cada recorrido, el texto visible = oráculo, sin claves sin traducir y sin errores de JS.

### Qué NO pude probar (y por qué)
- **Que el servidor corrija la cosechadora incompatible en D1:** esta ronda no tenía envíos reales y no se tocan recursos de Cloudflare.
- **Embebido desde `piersanti.com.ar`** (el origen permitido por el CSP): no tengo ese origen. Solo verifiqué que bloquea un origen ajeno.
- **Safari/iOS real y Firefox:** solo probé Chromium (con emulación de iPhone 13).
- **Evaluación estética** de los cambios visuales: solo revisé que no rompan lo funcional.

## (d) Hallazgos abiertos

Ninguno.

### Observaciones (no son defectos)
- Los botones de la tarjeta de precio en escritorio siguen por debajo de 44 px: «Resumen» y «Enviar pedido» miden 34 de alto y «Detalle del precio», 36. En escritorio se usan con mouse; en celular se usa la barra inferior, que sí cumple.
- La cámara «Detalle del acople» sigue encuadrando con la tarjeta de precio tapando parte del cuadro (es estético, igual que en las rondas anteriores).
- Siguen sin `X-Frame-Options`; no hace falta porque el CSP `frame-ancestors` lo reemplaza en los navegadores actuales.
