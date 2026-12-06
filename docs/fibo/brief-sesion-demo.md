# Brief para la sesión "Demo para fibo"

Este archivo completa la sección D de `investigacion-fibo-collect.md` con lo propio de nuestro entorno.
Si algo de acá choca con la sección D, manda este archivo.

## 1. Dónde trabajar

- Todo el código del demo va en la carpeta `fibo-demo/` del repo TRAGRO. Proyecto independiente: su propio `package.json`, `vite.config.ts`, `tsconfig.json`, `wrangler.jsonc` y tests.
- No tocar nada fuera de `fibo-demo/`. `docs/fibo/` es de solo lectura: copiar el JSON a `fibo-demo/src/config/fibo-collect-config.json` y, si hace falta corregir o agregar un dato, hacerlo en esa copia con `source` y `status`, y anotarlo en `fibo-demo/NOTAS.md`.
- Commit y push solo en la rama que te asigna la sesión. Commits chicos y frecuentes, mensajes en español. Sin pull requests.
- No correr prettier sobre archivos que ya existen en el repo.

## 2. Publicación

- Worker de Cloudflare: `fibo-collect-demo`. URL esperada: `https://fibo-collect-demo.matiascolimodio.workers.dev`.
- El proxy del entorno inyecta el token de Cloudflare en las llamadas a `api.cloudflare.com`. Usá un valor de relleno para `CLOUDFLARE_API_TOKEN` (por ejemplo `inyectado-por-proxy`). Nunca pidas ni escribas un token real.
- Podés usar wrangler (con el token de relleno) o la API directa. `deploy/publicar.py` del repo sirve de ejemplo de deploy por API sin wrangler. No lo modifiques.
- Prohibido tocar otros Workers de la cuenta: brote-*, configurador-*, dadamo-*, inelec, medida*, messa, portfolio*, randy-*, surco-*, umbral-*. Solo creás y actualizás `fibo-collect-demo` y sus recursos con el prefijo `fibo-collect-demo` (D1, KV, rate limit).
- El token ya lee D1. Si no puede crear la base, guardá los pedidos en KV (`fibo-collect-demo-quotes`) con la misma forma de datos. Anotá cuál usaste.
- Email: dejá la binding `send_email` y las variables `QUOTE_EMAIL_TO` y `QUOTE_EMAIL_FROM` vacías en `wrangler.jsonc`. No pongas ninguna dirección real en el código. Sin destinatario configurado, el pedido se guarda igual y se responde 201.
- El demo no se indexa: `<meta name="robots" content="noindex, nofollow">`, header `X-Robots-Tag: noindex` y `robots.txt` con `Disallow: /`.
- Verificá cada deploy contra la URL pública con un query anti-caché (`?v=<hash>`).

## 3. Marca

- Colores, tipografía y logo según `colors.brand` y la sección MARCA del prompt D. El demo tiene que verse como fibo: blanco, verde #003D33 / #008E5A, Noto Sans.
- Logo: copia local del SVG oficial. La demo es para presentarle a fibo; queda la nota de que su uso requiere autorización (ver nota 19 de la investigación).
- El pie siempre muestra `ui.app.demo_note`.

## 4. Calidad visual (para ganar el cliente)

Procedural no significa de juguete. Mínimo:

- Proporciones fieles a las fichas y planos (los datos están en el JSON). Mirá las fotos oficiales de fibo Collect como referencia visual. No las incrustes.
- Bordes biselados (`RoundedBoxGeometry` de los addons) en bastidores, tolvas, kiosco y gabinetes. Nada de cubos con aristas vivas.
- Materiales PBR creíbles: pintura de planta semimate, galvanizado con algo de metalness, banda de goma oscura, hormigón y asfalto con ruido procedural sutil.
- Tone mapping AgX o ACES, salida sRGB y entorno `RoomEnvironment` + PMREM.
- Tier alto: sombras suaves y una sombra de contacto bajo la planta. Tiers bajos: sombra de contacto falsa.
- Encuadre inicial lindo: vista 3/4 con la planta, la cinta descargando sobre la pickup, el kiosco y el silo. Cámara a la altura de una persona alejada, sin gran angular deformante.
- Logo fibo legible sobre las tolvas.
- Transiciones suaves al cambiar opciones: fade o escala corta de la pieza nueva, sin parpadeo ni frames vacíos.

## 5. Rendimiento y calidad adaptativa

Todo lo del punto RENDIMIENTO del prompt D es obligatorio. En particular:

- Shell instantáneo. El 3D se carga después con import dinámico; service worker con precache. La segunda visita abre sin red.
- Tiers low / medium / high por hardware. En celular: menos resolución, texturas de 256 px, menos segmentos y sin sombras reales. En una PC buena: MSAA, sombras de 2048 y texturas de 1024. Hay monitor de frame time con histéresis y selector manual.
- Render on demand: en reposo, 0 frames. `compileAsync` antes de mostrar y antes de cambiar variantes, para que no haya tirones al tocar opciones.

## 6. Pruebas en este contenedor

- Chromium y Playwright ya están instalados: `require('playwright')` funciona y `chromium.launch()` no necesita opciones. No corras `playwright install`.
- No hay GPU: el WebGL es por software (SwiftShader). Los tiempos medidos acá son peores que en un equipo real. Los números de rendimiento valen como comparación, no como valor absoluto.
- Lighthouse: si lo instalás, usá `--chrome-path=/opt/pw-browsers/chromium` (o el binario que haya en esa carpeta) con `--headless --no-sandbox`.
- Capturas en `fibo-demo/docs/capturas/` (desktop 1440×900 y celular de 390 px de ancho) de: vista inicial, FP + Inliner, FS, silo de 57 m³, cotas activadas, diálogo de cotización y precio con desglose.
- Script `npm run verificar` que corra: typecheck, tests unitarios, build con control de presupuestos (falla si se pasa) y un e2e con Playwright contra el preview local. Este último tiene que incluir cero errores de consola, cambio de cada opción, precio esperado en los casos de prueba del prompt D, envío de cotización contra el Worker local y capturas.

## 7. Informes al supervisor

En cada hito (estructura y precio, escena 3D, UI completa, Worker y cotización, rendimiento, pulido final):

1. Commit y push.
2. Deploy.
3. Al final del turno, un informe corto en español con:
   - URL publicada;
   - qué se hizo;
   - tamaños gzip de cada chunk;
   - resultado de `npm run verificar`;
   - puntajes de Lighthouse, si los corriste;
   - lo que quedó pendiente.

El supervisor audita la URL pública y te manda correcciones. Aplicalas todas, o explicá por qué alguna no se puede.

No inventes datos. Si algo no está en el JSON ni en la investigación, marcalo como supuesto en la copia del JSON y en `NOTAS.md`.
