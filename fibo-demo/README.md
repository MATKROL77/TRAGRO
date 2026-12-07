# fibo Collect Configurator (demo)

Configurador 3D de la estación drive-thru **fibo Collect** de fibo intercon A/S. Three.js + TypeScript + Vite, servido por un Worker de Cloudflare que también expone `POST /api/quote`.

URL: https://fibo-collect-demo.matiascolimodio.workers.dev

## Comandos

```bash
npm install
npm run dev          # Vite en local (sin Worker)
npm run verificar    # typecheck + tests + build con presupuestos + e2e con Playwright contra wrangler dev
npm run deploy       # build + migraciones D1 remotas + wrangler deploy + verificación de la URL
npm run sync-config  # regenera src/config/fibo-collect-config.json desde docs/fibo + demo-additions.json
```

## Base de datos D1

```bash
npx wrangler d1 create fibo-collect-demo-quotes                         # una sola vez (copiar el id a wrangler.jsonc)
npx wrangler d1 migrations apply fibo-collect-demo-quotes --local       # local
npx wrangler d1 migrations apply fibo-collect-demo-quotes --remote      # producción
```

## Email

`wrangler.jsonc` trae la binding `send_email`. Para recibir los pedidos por email, verificar el destino en Email Routing y definir `QUOTE_EMAIL_TO` y `QUOTE_EMAIL_FROM` como secretos del Worker (`wrangler secret put`; no van en `vars`). Sin destinatario, o si el envío falla, el pedido se guarda igual en D1 y se responde 201.

El email (`src/worker/email.ts`) es `multipart/alternative` (texto + HTML de 600 px con tablas y estilos en línea), con `Reply-To` del cliente y asunto `Quote request · modelo · total · empresa (país)`. Bloques: de un vistazo (con el enlace "Open this configuration"), contacto, datos de la planta, opciones agrupadas por paso del configurador (solo las elegidas, subtotal por grupo, incluidos en una línea) y precio. Vista previa: `node scripts/email-preview.mjs` → `docs/capturas/email-quote-{min,max}.{png,txt}`.

## Estructura

- `src/config/`: copia del JSON (fuente única de verdad), tipos y validación (el build falla si el JSON no es válido).
- `src/core/`: reglas de opciones, `computePrice` y resumen; compartidos por cliente y Worker.
- `src/ui/`: panel, precio, resumen y diálogo de cotización (DOM nativo).
- `src/three/`: escena procedural (chunk diferido).
- `src/worker/`: Worker (`/api/quote` y archivos embebidos).
- `migrations/`: SQL de D1.
- `NOTAS.md`: supuestos y decisiones.
