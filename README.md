# Configurador 3D de semirremolques

Demo comercial de un configurador 3D en tiempo real para fabricantes de semirremolques y acoplados.
El comprador arma su equipo (tolva cerealera, batea volcadora, plataforma con barandas, furgón/sider, tanque cisterna, furgón térmico, portacontenedor o equipos montados), lo ve con los colores y el logo de su flota, sabe cuánto carga legalmente y cuánto cuesta, y pide la cotización por WhatsApp o mail con un PDF profesional.

> **Todo es de demostración.** La marca por defecto es "Umbral_exp" y sus datos de contacto son de ejemplo. Precios, pesos, plazos y valores de normativa también son de ejemplo y se editan en archivos JSON. Ver [`NOTAS.md`](./NOTAS.md).

## Qué incluye

- Visor 3D fotorrealista (three.js + React Three Fiber) con modelos **100 % generados en código** a escala real: chasis, cuello de ganso, perno rey, ejes, suspensión mecánica o neumática, ruedas duales o súper single, accesorios.
- 4 tipos de semirremolque con sus animaciones ("Ver en acción"): compuertas y lona de la tolva, vuelco de la batea, barandas de la plataforma, puertas del furgón y **lateral libre del sider** (la lona se recoge hacia atrás, los parantes se desmontan o corren y el techo corredizo se pliega). El sider tiene sus propias opciones: parantes, tablillas, techo y tensado.
- **4 tipos más** con el mismo patrón (decisiones en [`DECISIONES.md`](./DECISIONES.md)):
  - **Tanque cisterna**: 20.000–45.000 L, 1 a 6 compartimentos con los litros de cada uno editables, sección elíptica o circular, acero/inoxidable/aluminio, aislación, rompeolas automáticos cada 1,5 m, bocas de carga, pasarela con baranda rebatible, escalera, válvulas, bomba y señalización de carga peligrosa. Leche y químicos fuerzan inoxidable (con aviso). La carga útil usa litros × densidad: "Con leche podés cargar hasta X litros". "Ver en acción" muestra el **corte** con compartimentos, rompeolas y producto.
  - **Furgón térmico / refrigerado**: paneles de 60 a 120 mm, temperatura objetivo con espesor mínimo (aviso si no alcanza), equipo de frío genérico con o sin motor, cortinas de PVC, piso con canaletas, rieles para carne, puertas 2 hojas o 1 + lateral. Muestra volumen útil y pallets.
  - **Portacontenedor** (esqueleto): 1 × 40', 1 × 20', 2 × 20' o extensible 20'–40', twistlocks en las esquinas ISO, contenedor de muestra del color elegido (estándar o High Cube) y carga útil con el peso del contenedor cargado.
  - **Equipos montados**: perforadora (mástil rebatible 8–20 m que se levanta sobre gatos niveladores; en la ruta no se puede levantar), hormigonera (tambor 6–12 m³ que gira, canaleta articulada) y plataforma de equipos (grupo electrógeno, oficina y tanque con medidas y posición editables).
- Opciones con reglas de compatibilidad, autoajuste con aviso y precio en vivo (USD / ARS).
- Colores RAL, logo de flota y texto integrados a la pintura de la caja.
- Ficha técnica con tara, carga útil y **validación legal** (semáforo verde / amarillo / rojo). Si una medida pasa el máximo legal se avisa en el mismo paso (el slider marca el tramo en rojo y dice el máximo), en la tarjeta de precio, en el resumen, en el PDF y en el mensaje de consulta.
- Cambiar de tipo conserva lo que se eligió y sea compatible (medidas, ejes, rodado, colores, logo); lo que no entra se ajusta, se lista en el aviso y se puede deshacer. Cada tarjeta de tipo muestra el precio que va a quedar al elegirla.
- Cada paso mueve la cámara a lo que se está editando. En celular, visor arriba, opciones abajo y una barra fija con el precio y "Siguiente".
- Tres escenas: **Estudio**, **Exterior** (predio de acopio con rejilla de descarga, silos y galpón; "Ver en acción" con carga visible) y **Ruta** (el camión circula por una ruta de campo infinita con curvas; "Ver en acción" frena en la banquina y recién detenido abre; modo **Manejar** con teclado o joystick). Cámaras predefinidas, puntos de interés, modo inactivo.
- Render de producto: materiales PBR (barniz con piel de naranja, galvanizado, aluminio anisotrópico, lona con sheen, suciedad en la parte baja), y al quedarse quieto la imagen se **refina** sola (antialiasing, sombras suaves, profundidad de campo); capturas, resumen y PDF salen refinados.
- **Video automático** de lo configurado: del modelo base a cada cosa agregada, en su lugar. Horizontal (WhatsApp) o vertical (Instagram), se descarga solo en MP4. Guion en `src/config/video.json`.
- Sin tirones: geometría en un Web Worker, shaders precompilados, escenas preparadas en segundo plano, calidad adaptativa en tres niveles según la GPU.
- Resumen, comparador A/B, link compartible, PDF de cotización, consulta por WhatsApp o mail.
- Modo vendedor (`?modo=vendedor`) y modo embebido (`/embed`).
- Español rioplatense (por defecto), inglés, portugués de Brasil y ruso, con selector en el encabezado. Sistema métrico (m · kg) o imperial (ft · lb).
- Mismo formato visual que los otros configuradores Umbral_exp (estilo ficha de producto): tarjeta de precio y datos arriba a la izquierda, barra de controles abajo (cámaras, escenario, "Ver en acción", pantalla completa), botón Comparar, pestañas Configurar / Datos técnicos y selector de idioma en el encabezado.

## Cómo correrlo

Requiere Node 20 o superior.

```bash
npm install
```

```bash
npm run dev
```

Abrí `http://localhost:5173`.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Typecheck + build estático en `dist/` |
| `npm run preview` | Sirve el build en `http://localhost:4173` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint sin warnings |
| `npm run test` | Tests unitarios (Vitest): precio, reglas, tara, validación legal, URL |
| `npm run e2e` | Pruebas de punta a punta con Playwright (ver abajo) |
| `npm run verificar` | typecheck + lint + test + build |

### Pruebas de punta a punta

Necesitan Playwright (`npm i -D playwright && npx playwright install chromium`) y el build servido:

```bash
npm run build && npm run preview
```

```bash
npm run e2e
```

Generan las capturas en `screenshots/` y los resultados en `tests/e2e/out/`. Se puede correr una sola suite: `npm run e2e flujo`, `npm run e2e ruta`, `npm run e2e capturas`, `npm run e2e espera` (imágenes de la pantalla de carga), `npm run e2e rendimiento`, `npm run e2e video` o `npm run e2e tiposNuevos` (los cuatro tipos nuevos: URLs, casos borde, ruta, celular de 390 px y fallback; deja capturas en `docs/capturas/tipos-nuevos/`).

Para comprobar que un cambio no altera los tipos originales: `CAPTURAR=<carpeta> node tests/e2e/antesdespues.cjs` antes del cambio y `REFERENCIA=<carpeta> npm run e2e antesdespues` después (compara píxel a píxel); además `tests/unit/regresion.test.ts` compara precio, ficha, validaciones y geometría de 169 configuraciones contra una referencia. Las imágenes de espera y del fallback se regeneran desde el render con `TIPOS=cisterna,termico npm run e2e espera` y `TIPOS=cisterna,termico node scripts/fallback.cjs` (sin `TIPOS`, todos).

En una máquina con GPU usá `E2E_GPU=1 npm run e2e` para que las mediciones de fps sean reales. Sin esa variable Chromium dibuja por software: sirve para verificar el flujo y las fugas de memoria, pero es lento (cada suite tarda varios minutos) y sus fps no significan nada.

### Benchmark de rendimiento

```bash
npm run bench -- --gpu --headed
```

Recorre tipos, pasos, opciones, "Ver en acción", las tres escenas y la secuencia de la Ruta, en escritorio (1920×1080) y celular (375×812, CPU 4× más lenta), y guarda `bench/results-<fecha>.json` con fps promedio, 1 % más bajo, cuadro más largo y la causa de cada cuadro de más de 50 ms. `node bench/comparar.cjs A.json B.json` compara dos corridas. `?debug=1` muestra el panel de rendimiento en la página. Los informes por fase están en `docs/informes/`.

Otros scripts: `npm run models:build` optimiza los modelos GLB de `models/src/` (ver `docs/model-spec.md`); `node scripts/fallback.cjs` regenera las imágenes que se muestran cuando no hay WebGL (`public/fallback/`) y `scripts/assets/` documenta cómo se bajaron y convirtieron a KTX2 las texturas CC0.

## Cómo editar catálogo, precios y reglas (sin tocar código)

Todo vive en `src/config/`. Después de editar, `npm run build` y volver a publicar.

| Archivo | Qué se edita |
|---|---|
| `catalog.json` | Tipos de equipo, pasos, opciones (nombre y descripción en es/pt, peso en kg, plazo extra en días, cuál es de serie), textos de los puntos de interés |
| `pricing.json` | Precio base por tipo, precio por metro de largo y de alto, diferencia de precio de cada opción, tipo de cambio ARS/USD |
| `rules.json` | Rangos de largo y alto por tipo, reglas de compatibilidad con sus mensajes |
| `legal.json` | Límites de dimensiones y pesos, tractores de referencia, densidades de carga |
| `colores.json` | Paleta RAL (código, nombre, color en pantalla) |
| `brand.json` | Marca, colores de la interfaz, contacto, pie del PDF |

### Ejemplos

**Cambiar un precio.** En `pricing.json`, `opciones` guarda la diferencia respecto de la opción de serie. Un número, o `{ "usd": 235, "por": "rueda" }` cuando el precio depende de la cantidad de ruedas o de ejes:

```json
"llantas": { "acero": 0, "aluminio": { "usd": 235, "por": "rueda" } },
"frenos": { "abs": 0, "ebs": 2150 }
```

**Actualizar el dólar.** `pricing.json` → `tipoDeCambio.arsPorUsd`.

**Cambiar un peso (tara).** En `catalog.json`, cada opción tiene `pesoKg` y opcionalmente `por` (`"eje"` o `"rueda"`). La tara es la suma de `tipos[].tara` (estructura) más los pesos de las opciones elegidas.

**Agregar una regla.** En `rules.json`:

```json
{
  "id": "single-requiere-neumatica",
  "si": { "ruedas": "single" },
  "entonces": { "suspension": "neumatica" },
  "aviso": { "es": "Cambiamos a suspensión neumática porque las súper single la requieren.", "pt": "…" },
  "motivo": { "es": "Las súper single requieren suspensión neumática.", "pt": "…" }
}
```

- `requiere`: cuando se cumple `si`, se fuerza `entonces` (un valor, o `{ "min": 9.5 }` para medidas). El `aviso` se muestra al autoajustar; el `motivo` aparece en las opciones que quedan deshabilitadas.
- `noDisponible`: la `opcion` no se puede elegir mientras se cumpla `cuando`; si estaba elegida se reemplaza por `alternativa`.
- Las condiciones aceptan un valor, una lista de valores o una comparación numérica (`{ "lt": 9.5 }`, `lte`, `gt`, `gte`). `tipo` también se puede usar como condición.

**Agregar una opción.** Las opciones que solo cambian precio, peso o texto (por ejemplo una garantía extendida o un nuevo color de lona) se agregan en `catalog.json` + `pricing.json` y aparecen solas en la interfaz, el resumen y el PDF. Una opción con geometría propia (por ejemplo un cuarto eje) necesita además código en `src/three/`.

Los tests (`npm run test`) verifican que las reglas apunten a opciones que existen y que las configuraciones por defecto sean válidas: corrélos después de editar.

## Equipos montados: cómo poner los de tu fábrica

La perforadora, la hormigonera y los módulos de la plataforma de equipos son **genéricos y sin marca**, armados en código en `src/three/bodies/equipo.ts`. Para mostrar los de una fábrica concreta hay dos caminos:

1. **Ajustar el genérico (sin modelos nuevos).** Las medidas salen de `src/core/equipo.ts` (`mastPlan`, `drumPlan`, `modulePlan`): pivote y sección del mástil, largo, diámetro e inclinación del tambor, posición de los módulos. Los pesos (kg por metro de mástil, por m³ de tambor, por metro de módulo) y los precios están en `src/config/catalog.json` (`pesoKg` de cada grupo) y `src/config/pricing.json` (`opciones` y `rangos`). Los colores salen del "color de caja" de "Tu marca".
2. **Usar el modelo 3D de la fábrica (GLB).** Exportar el equipo desde el CAD a GLB siguiendo `docs/model-spec.md` (metros, +X hacia adelante, origen en el piso de la plataforma, piezas móviles separadas: mástil, cilindros, gatos, tambor, canaleta, puertas), optimizarlo con `npm run models:build` y, en la función correspondiente de `equipo.ts` (`buildDrill`, `buildMixer` o `buildModules`), reemplazar la geometría generada por el GLB con `asm.attach(objeto, 'nodo')`. Conservando los nombres de los nodos (`mast`, `jack0`…`jack3`, `ramR`/`ramL`, `drumTilt`/`drum`, `chute`/`chute2`, `genDoor0`…, `ofiDoor`) las animaciones de "Ver en acción", el giro del tambor en la ruta y el bloqueo del mástil siguen funcionando sin tocar nada más. Si el equipo real cambia el alto o el largo, actualizar `mastPlan` / `drumPlan` para que la validación legal use las medidas nuevas.

Lo mismo vale para el equipo de frío del térmico (`src/three/bodies/termico.ts`, "Equipo de frío frontal"): es una unidad genérica para cotizar con la marca que prefiera el cliente.

## Cómo cambiar la marca

1. Editá `src/config/brand.json`: nombre, firma ("By …"), lema, colores, WhatsApp (con código de país, sin `+`), mail, dirección, pie y validez del PDF, idioma y moneda por defecto.
2. Reemplazá `public/brand/marca.svg` (isotipo del encabezado, 64 × 40), `public/brand/logo.svg` y `public/brand/logo-claro.svg` (logo completo: pantalla sin WebGL y PDF) y `public/favicon.svg`.
3. Opcional: cambiá los colores sugeridos de cada tipo en `catalog.json` → `tipos[].colores`.

No hay nombres ni logos de fabricantes reales en el repo.

## Modos y parámetros de URL

| URL | Efecto |
|---|---|
| `/?c=…` | Abre una configuración compartida (comprimida en el link) |
| `/?modo=vendedor` | Modo presentación: interfaz más grande, ocultar precios, atajos, "Reiniciar demo" |
| `/embed` | Sin encabezado, para usar en un iframe |
| `?lang=es` / `en` / `pt` / `ru` | Idioma (inglés y ruso se descargan solo si se piden) |
| `?unidades=imperial` | Arranca en pies y libras |
| `?moneda=ARS` | Moneda inicial |
| `?tipo=batea` | Tipo inicial (`tolva`, `batea`, `plataforma`, `furgon`, `cisterna`, `termico`, `portacontenedor`, `equipo`) |
| `?precios=0` | Arranca con los precios ocultos |
| `?calidad=alta` / `media` / `baja` | Fija el nivel de calidad (si no, se elige según la GPU y se ajusta solo) |
| `?debug=1` | Panel de rendimiento (fps, cuadro más largo, draw calls, triángulos, memoria) |

Atajos del modo vendedor: `1`–`7` cámaras, `A` o espacio "Ver en acción", `L` lona, `E` estudio → exterior → ruta, `T` tractor, `H` puntos de interés, `P` precios, `F` pantalla completa del visor, `←` `→` pasos, `R` reiniciar.

## Cómo embeberlo en la web del fabricante

```html
<iframe
  src="https://TU-DOMINIO/embed?lang=es"
  title="Configurador 3D de semirremolques"
  style="width:100%;height:min(88vh,860px);border:0;border-radius:12px"
  allow="fullscreen; clipboard-write"
  loading="lazy"
></iframe>
```

El configurador avisa a la página contenedora con `postMessage`:

```js
window.addEventListener('message', (e) => {
  if (e.data?.source !== 'configurador-semirremolques') return;
  if (e.data.type === 'cambio') console.log(e.data.numero, e.data.precioUsd, e.data.cargaUtilKg, e.data.url);
  if (e.data.type === 'consulta') console.log('Nueva consulta', e.data);
});
```

## Conectar las consultas a un CRM

Hoy la consulta abre WhatsApp (`wa.me`) o el programa de mail con todo precargado; no hay servidor ni claves.
El único punto a tocar para integrar un CRM o un webhook es `submitLead()` en `src/lead/submitLead.ts` (está documentado ahí).

## Deploy en Cloudflare

**Publicado en:** https://configurador-semirremolques.matiascolimodio.workers.dev (y `/embed` para iframe).

### Opción A — Workers + KV con token de API (la que está en uso)

```bash
npm run build
```

```bash
CLOUDFLARE_API_TOKEN=tu_token python3 deploy/publicar.py
```

`deploy/publicar.py` sube `dist/` a un namespace de KV (solo los archivos que cambiaron) y publica el Worker de `deploy/worker.js`, que los sirve con caché, compresión y la ruta `/embed`. No usa Wrangler. El token necesita permisos de edición sobre *Workers Scripts* y *Workers KV Storage*. Con `--limpiar` borra de KV los archivos de versiones anteriores.

### Opción B — Cloudflare Pages conectado al repo (deploy automático en cada push)

1. En el panel de Cloudflare: Workers & Pages → Create → Pages → Connect to Git, y elegí este repo.
2. Comando de build: `npm run build`. Directorio de salida: `dist`. (El repo trae `.nvmrc` con Node 22.)
3. Listo: `/embed` funciona con el mismo `index.html` (`public/_redirects`) y `public/_headers` configura la caché.

El build es 100 % estático: se puede servir desde cualquier hosting de archivos.

## Estructura

```
src/config/   catálogo, precios, reglas, normativa, colores y marca (JSON editables)
src/core/     lógica pura y testeada: reglas, precio, layout, tara, validación legal, URL
src/state/    estado (Zustand), valores derivados, arranque desde la URL
src/three/    generadores paramétricos, materiales, escenas (estudio, exterior, ruta), cámaras, capturas
  kit/        primitivas, ensamblador (fusiona piezas por material), buffers del worker y texturas procedurales
  parts/      chasis, tren rodante, ruedas, accesorios, lonas, tractor
  bodies/     tolva, batea, plataforma, furgón/sider, cisterna, térmico, portacontenedor, equipos montados
  buildWorker.ts, modelBuilder.ts   geometría en un Web Worker
  RouteController.tsx               el camión en la ruta
src/render-kit/  render reutilizable: debug, precompilación, calidad, transición, refinado, modelos
  vehicle/    ruta infinita, cinemática, máquina de estados, objetos de la ruta en la GPU
bench/        benchmark (Playwright) y comparador de resultados
docs/         especificación de modelos e informes por fase
src/ui/       paneles, pasos, barra de precio, ficha técnica, modales
src/pdf/      PDF de cotización (se descarga aparte, bajo demanda)
src/lead/     armado y envío de la consulta
deploy/       Worker y script de publicación en Cloudflare (Workers + KV)
src/i18n/     textos en español, inglés, portugués y ruso (catalogo.*.json: catálogo en inglés y ruso)
tests/        unitarios (Vitest) y de punta a punta (Playwright)
```

## Rendimiento

- Ruedas, grano y hebillas con `InstancedMesh`; el resto se fusiona en pocas mallas por material. Ruedas con nivel de detalle según la distancia.
- La geometría de un cambio de opción se genera en un **Web Worker**; el hilo principal solo arma el esqueleto (nodos y animaciones). Caché de configuraciones recientes. Los colores y las llantas cambian materiales, no geometría.
- Shaders precompilados y escenas preparadas en segundo plano; las tres escenas comparten la misma firma de luces y entorno: cambiar de escena no compila nada.
- `frameloop="demand"` en Estudio y Exterior; en la Ruta, continuo solo mientras algo se mueve.
- Calidad en tres niveles (alta / media / baja) con el nivel inicial según la GPU (detect-gpu) y ajuste automático.
- PDF, modales, panel de rendimiento, escenas exterior y ruta y controlador del camión en chunks separados.
- Al reconstruir se liberan geometrías y texturas (hay una prueba de estrés de 200 cambios).

Las mediciones y sus límites están en [`NOTAS.md`](./NOTAS.md).

## Licencias

Código del proyecto: uso del titular del repo. Assets externos (HDRI y texturas CC0, tipografías OFL, transcoder Basis): ver [`CREDITS.md`](./CREDITS.md).
