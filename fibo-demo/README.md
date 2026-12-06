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

`wrangler.jsonc` trae la binding `send_email` y las variables `QUOTE_EMAIL_TO` / `QUOTE_EMAIL_FROM` vacías. Para recibir los pedidos por email, verificar el destino en Email Routing y completar las variables. Sin destinatario el pedido se guarda igual y se responde 201.

## Estructura

- `src/config/`: copia del JSON (fuente única de verdad), tipos y validación (el build falla si el JSON no es válido).
- `src/core/`: reglas de opciones, `computePrice` y resumen; compartidos por cliente y Worker.
- `src/ui/`: panel, precio, resumen y diálogo de cotización (DOM nativo).
- `src/three/`: escena procedural (chunk diferido).
- `src/worker/`: Worker (`/api/quote` y archivos embebidos).
- `migrations/`: SQL de D1.
- `NOTAS.md`: supuestos y decisiones.
