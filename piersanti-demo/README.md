# Configurador 3D · Draper Piersanti DF2100 (demo)

Demo comercial: el productor o contratista arma su plataforma draper DF2100 en 3D (ancho, acople a su cosechadora y opciones), la ve cosechando y envía el pedido completo a la fábrica.

URL: https://piersanti-configurador.matiascolimodio.workers.dev

## Comandos (desde `piersanti-demo/`)

```bash
npm install
npm run dev                          # Vite en local
npx tsc --noEmit && npx vitest run   # tipos y pruebas
node scripts/draper-catalog.mjs      # regenera catálogo, reglas, precios y textos desde docs/piersanti/
npm run build && python3 deploy/deploy-worker.py   # publica en Cloudflare (KV + D1 + Worker)
```

## Dónde está cada cosa
- `docs/piersanti/`: investigación con fuentes (FICHA.md), supuestos y preguntas para Piersanti (SUPUESTOS.md), datos de la demo (`datos-df2100.json`) y textos (`textos-ui.json`).
- `src/machines/draper/`: layout paramétrico con las medidas publicadas, modelo 3D del cabezal, cosechadora y acople.
- `src/worker/`: Worker con `POST /api/pedido` (D1). `migrations/`: tabla `pedidos`.
- `NOTAS.md`: decisiones y desvíos.
