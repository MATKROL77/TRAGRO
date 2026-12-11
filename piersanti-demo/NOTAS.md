# Notas de la demo Piersanti DF2100

Decisiones, supuestos y desvíos. Fuentes y datos: `docs/piersanti/` (FICHA.md, SUPUESTOS.md, investigaciones y `datos-df2100.json`).

## Base de código
- **Base: el configurador de sembradoras** (`surco-configurador`, rama `claude/focused-babbage-97zile`), por pedido explícito del usuario ("misma estructura, misma fluidez y mismo nivel de terminación"). El manual de la fábrica sugiere `fibo-demo/`; manda el pedido del usuario.
- Se dejó una sola familia (`draper`) y se quitaron del bundle las otras cinco máquinas, sus GLB y los idiomas en, pt-BR y ru. Queda el tractor genérico (GLB de la casa) para tirar del carro en la Ruta.
- **Presupuesto de JS**: con React + R3F, el JS inicial de la app es ~95 KB gzip más three/r3f (~560 KB, cacheables). El manual pide ≤ 60 KB; la base elegida por el usuario tenía su propio tope (400 KB). Se documenta el desvío; el 3D sigue cargando en un chunk aparte y el shell es usable antes.

## Datos y precios
- Fuente única: `docs/piersanti/datos-df2100.json` → `node scripts/draper-catalog.mjs` genera `src/config/families/draper.json` y los textos de `src/i18n/locales/es-AR.json` (más `docs/piersanti/textos-ui.json`).
- Precios de referencia en USD sin IVA (ver FICHA §6). Ancla: DF2140 de lista de un concesionario; el resto, estimado.
- Pesos de opcionales: no publicados → no se suman (el peso que se muestra es el publicado del ancho).

## Reglas
- Ruedas de apoyo forzadas en 40/42/45 (publicado).
- Cosechadoras clase 4: bloqueadas con candado y motivo (el DF2100 es para clase 5+, publicado).
- Ancho × clase de cosechadora: regla **supuesta** (SUPUESTOS §4). Si el usuario agranda el ancho, la cosechadora se ajusta a la primera compatible de la misma marca y se avisa; los modelos chicos quedan bloqueados con el motivo.
- Puntera abridora y cuchilla vertical van en el mismo grupo (excluyentes, supuesto).

## Interfaz
- Botón principal "Enviar pedido" (pedido del usuario). El precio se rotula "Precio de referencia" con la línea fija "Precio de referencia en USD, sin IVA.".
- Sin semáforo legal de transporte: la normativa no se verificó. El paso Transporte muestra cómo viaja (carro de serie) y las medidas del dibujo.
- Celular: barra fija abajo con precio, línea "sin IVA" y botón principal; el desglose abre como hoja inferior.
- Última configuración: se guarda en `localStorage` (`piersanti:*`), el link compartido manda, aviso "Recuperamos tu última configuración" con "Empezar de nuevo". Sin cookies ni datos del formulario.

## Pedido
- `POST /api/pedido` (Worker `piersanti-configurador`): valida origen, tipo, tamaño (16 KB), honeypot, consentimiento, nombre y teléfono o email; recalcula el precio en el servidor con el mismo código (`sanitizeConfig` + `resolve` + `computePrice`) y guarda en D1 (`piersanti-configurador-pedidos`, tabla `pedidos`). Límite: 5 por minuto por IP (429 con `Retry-After`).
- Email apagado hasta que el usuario dé un destino (irá como secreto del Worker).
- Al enviar, el modal muestra el pedido completo tal como lo recibe la fábrica, con su referencia `PS-AAMMDD-XXXX`.

## Publicación
- `npm run build && python3 deploy/deploy-worker.py`: sube `dist/` a KV (`piersanti-configurador-assets`), crea/migra D1, empaqueta el Worker con esbuild y lo publica. Solo toca recursos con prefijo `piersanti-configurador`.
- `noindex`: meta robots, header `X-Robots-Tag` en todas las respuestas y `robots.txt` con `Disallow: /`.
