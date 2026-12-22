# Notas del demo ATLANT TZP (Kobzarenko)

Decisiones y supuestos de construcción. Los supuestos de datos y las preguntas para el cliente están en `docs/kobzarenko/SUPUESTOS.md`; la investigación, en `docs/kobzarenko/investigacion-kobzarenko-tzp.md`.

## Origen

- Carpeta copiada de `fibo-demo/` (base v2 de la fábrica) y adaptada. `fibo-demo/` y la raíz no se tocaron.
- Alcance pedido por el usuario: toda la familia TZP (siete modelos). El TZP-39 fue el primero y es el modelo con el que abre la demo. Los demás productos de Kobzarenko quedan para más adelante.
- Idioma inglés, moneda EUR, precios orientativos. Botón principal "Order"; línea bajo el precio "Indicative price, excl. VAT".

## Datos

- Fuente única de verdad: `docs/kobzarenko/kobzarenko-tzp-config.json`. `npm run sync-config` lo combina con `src/config/demo-additions.json` (textos, pasos, cámaras, tema) y `src/config/visual-details.json` (medidas del 3D que no están publicadas) y genera `src/config/kobzarenko-config.json`.
- Las etiquetas de opciones, valores y modelos salen de los datos; `demo-additions.json` solo agrega descripciones y textos de interfaz.
- Cada dato lleva su estado (`publicado`, `estimado`, `supuesto`); la pestaña "Technical data" y el comparador lo muestran.
- El JSON que llega al navegador no trae notas internas, fuentes ni precios de control (`STRIP_KEYS` en `vite.config.ts`); tests y Worker usan el completo.

## Modelos y opciones

- `model` es una opción más. Cada opción puede limitarse a ciertos modelos (`applies_to`) y cada valor también (`value_applies_to`). Lo que un modelo no tiene se muestra deshabilitado con "Not available for this model".
- Al cambiar de modelo, lo que el modelo nuevo no admite vuelve al estándar y se avisa (región viva + aviso), nunca en silencio.
- Regla única: sinfín y esparcidores (toma de fuerza) agregan el juego de cardanes y lo dejan fijo, con aviso. Es un supuesto (SUPUESTOS 2.3).
- Los modelos se muestran agrupados por cantidad de ejes (2, 3, 4).

## Precio

- `computePrice` (en `src/core/price.ts`) es la única función de precio; la usan el cliente y el Worker. El Worker recalcula siempre y guarda si el total del cliente difería.
- Tipos de precio: fijo, fijo por modelo (`by_model`, `values_by_model`) y por rueda (`per_wheel`: precio × ejes × 2).
- `pricing.checks` trae siete precios de control; `tests/price.test.ts` los verifica y además compara todas las combinaciones contra un oráculo independiente.

## Marca

- Colores tomados de la hoja de estilos pública de kobzarenko.com: negro cálido `#22201e`, amarillo `#f2b800` (botón principal, con texto oscuro), verdes `#3e4430` / `#637251`. Para textos y marcas de selección se usa un verde más oscuro (`#355e2c`) por contraste.
- Tipografía: Montserrat (OFL), servida desde el propio Worker. La web usa además Otoiwo Grotesk (comercial) en títulos: no se usa.
- Logo: copia local del SVG oficial. Uso pendiente de autorización de Kobzarenko (SUPUESTOS 4.1).
- Pintura del remolque: caja RAL 6003 y chasis/portón RAL 7016 (publicado).

## Worker y Cloudflare

- Worker `kobzarenko-tzp-demo`, D1 `kobzarenko-tzp-demo-orders`, KV `kobzarenko-tzp-demo-assets`, limitador de pedidos propio (5 por minuto por IP). Todos recursos nuevos de este proyecto.
- Email de pedidos apagado: la binding `send_email` existe pero `QUOTE_EMAIL_TO` y `QUOTE_EMAIL_FROM` no están cargadas. Sin destinatario el pedido se guarda igual en D1 y se responde 201. Las direcciones reales van solo como secretos del Worker.
- La demo no se indexa: meta `noindex,nofollow`, cabecera `X-Robots-Tag: noindex` y `robots.txt` con `Disallow: /`.
- Los archivos de `dist/` van embebidos en el módulo del Worker (`scripts/embed-assets.mjs`) porque el proxy del entorno impide subir Static Assets; los medios pesados van a KV (`scripts/kv-assets.mjs`).

## Pendiente

Ver el estado de fases y auditorías al final de este archivo cuando se cierre cada una.

## Estado al cierre de la sesión (22/12/2026)

- **Publicado y verificado:** el commit `97b20cd` (versión `?v=2f749dfeef`, Worker `kobzarenko-tzp-demo`). Esa versión pasó `npm run verificar` completo (102 controles e2e). Es la que está en línea.
- **Auditoría, ronda 1** (sobre esa versión): paridad con referencias completa (`auditoria/paridad/RONDA-1.md`: 0 bloqueantes, 4 altas, 8 medias, 14 bajas); visual cerrada con alcance reducido (`auditoria/visual/RONDA-1.md`: 0 bloqueantes, 2 altas, 9 medias, 7 bajas); funcional **sin terminar** (`auditoria/funcional/RONDA-1.md` es un volcado parcial: matriz de precios 37.395 clics sin fallas, 3 hallazgos medios confirmados).
- **Arreglos en curso, sin terminar ni verificar:** el commit siguiente a este estado ("trabajo en curso") trae lo que tres agentes llevaban hecho cuando el dueño pidió cerrar: detalle del remolque, tren rodante, equipos traseros y tractor; campo, sombra de contacto, vehículo receptor y cámaras; resumen con número y PDF, menú general, avisos, pedido y celular. Compila y pasan los tests de vitest (108), pero **no** se corrió el build, ni el e2e, ni se miró en pantalla, y hay piezas a medio escribir. No está publicado. Los encargos de cada agente están resumidos en los informes de auditoría (ids P- y V-).
- **Para retomar:** partir de este commit, terminar cada frente, `npm run verificar`, publicar con `node scripts/deploy.mjs` y auditar de nuevo completo (funcional, visual y paridad) hasta 0 pendientes. Para volver al estado publicado: `97b20cd`.
- `scripts/budget.mjs`: el tope del código 3D pasó de 200 a 280 KB gzip (valor del manual de la fábrica).
