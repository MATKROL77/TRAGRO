# ATLANT TZP Configurator (demo Kobzarenko)

Configurador 3D de los semirremolques de pared corrediza **ATLANT TZP** de Kobzarenko (siete modelos: TZP-22, 27, 27-3, 35, 35-3, 39 y 46). Three.js + TypeScript + Vite, servido por un Worker de Cloudflare que también expone `POST /api/quote` (pedidos). Base copiada de `fibo-demo/`; se hizo siguiendo `docs/fabrica/MANUAL.md`.

Datos, supuestos y preguntas para el cliente: `docs/kobzarenko/` (en la raíz del repo).

URL: https://kobzarenko-tzp-demo.matiascolimodio.workers.dev

## Comandos

```bash
npm install
npm run dev          # Vite en local (sin Worker)
npm run verificar    # typecheck + tests + build con presupuestos + e2e con Playwright contra wrangler dev
npm run deploy       # build + migraciones D1 remotas + wrangler deploy + verificación de la URL
npm run sync-config  # regenera src/config/kobzarenko-config.json desde docs/kobzarenko + demo-additions.json + visual-details.json
```

## Base de datos D1

```bash
npx wrangler d1 create kobzarenko-tzp-demo-orders                       # una sola vez (ya creada; el id está en wrangler.jsonc)
npx wrangler d1 migrations apply kobzarenko-tzp-demo-orders --local     # local
npx wrangler d1 migrations apply kobzarenko-tzp-demo-orders --remote    # producción
```

## Email

`wrangler.jsonc` trae la binding `send_email`. Para recibir los pedidos por email, verificar el destino en Email Routing y definir `QUOTE_EMAIL_TO` y `QUOTE_EMAIL_FROM` como secretos del Worker (`wrangler secret put`; no van en `vars`). Sin destinatario, o si el envío falla, el pedido se guarda igual en D1 y se responde 201.

El email (`src/worker/email.ts`) es `multipart/alternative` (texto + HTML de 600 px con tablas y estilos en línea), con `Reply-To` del cliente y asunto `Order · modelo · total · empresa (país)`. Bloques: de un vistazo (con el enlace "Open this configuration"), contacto, datos de la planta, opciones agrupadas por paso del configurador (solo las elegidas, subtotal por grupo, incluidos en una línea) y precio. Vista previa: `node scripts/email-preview.mjs` → `docs/capturas/email-quote-{min,max}.{png,txt}`.

## Estructura

- `src/config/`: copia del JSON (fuente única de verdad), tipos y validación (el build falla si el JSON no es válido).
- `src/core/`: reglas de opciones, `computePrice` y resumen; compartidos por cliente y Worker.
- `src/ui/`: panel, precio, resumen, comparador y diálogo de pedido (DOM nativo).
- `src/three/`: escena procedural (chunk diferido).
- `src/worker/`: Worker (`/api/quote` y archivos embebidos).
- `migrations/`: SQL de D1.
- `NOTAS.md`: supuestos y decisiones.
