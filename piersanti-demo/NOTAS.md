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

## Auditoría visual ronda 1 (cómo se resolvió)
- V-001 fantasma: era la sombra de contacto vieja; ahora se recalcula al ocultar o separar la cosechadora.
- V-002 estudio lavado: mapeo de tonos neutro en Estudio (AgX sigue en Campo/Ruta) y horizonte claro.
- V-006: cámara del acople de costado dentro del hueco (cosechadora separada 2,8 m); tarjeta de precio ≥ 304 px y se pliega en las vistas de detalle por debajo de 1366 px.
- V-003, V-005, V-008, V-011, V-007: sesión del modelo (tanda 3). V-004, V-009: sesión de la cosechadora (tanda 3). V-010 y línea de corte: sesión del campo (tanda 2).
- No se cambia: V-012 (el rótulo DF21xx está en la foto real del DF2145), pulmón de las ruedas de apoyo (está en el render oficial y en el folleto), máscaras Case IH = New Holland (interfaz CNH compartida). Formas reales de cada máscara: falta dato (pedir a Adrián).
- Pruebas e2e: tiempo máximo 10 min, porque el render por software tarda ~0,5 s por cuadro con la cosechadora detallada (en una GPU real la cosechadora pesa la mitad que antes: 22 mil triángulos en calidad baja).

## Cierre de auditorías (12-dic)
- Funcional: ronda 3 con 0 hallazgos abiertos (rama claude/demo-piersanti-auditoria-funcional, RONDA-3.md).
- Visual: ronda 3 sin bloqueantes ni regresiones; único abierto V-009 (BAJA, máscaras por marca): depende de fotos/planos de Piersanti (SUPUESTOS 16c).
- Versión publicada y auditada: c7b2a75 (chunk index-BSoDsecu.js).
- Desvío conocido del manual: JS inicial por encima de 60 KB gzip (base del configurador de sembradoras, elegida por la usuaria).

## Estándar de referencia (desde 23-dic)
- Orden de prioridad: lo que pida Matías en el momento → doc "Umbral – Base y estándares" → docs/fabrica/MANUAL.md.
- Desvíos de este proyecto respecto del estándar: JS inicial por encima de 60 KB gzip (base del configurador de sembradoras); máscaras de acople por marca sin forma real (falta dato del cliente, SUPUESTOS 16c); 3 palpadores de altura por ancho (supuesto).

## Video de la configuración (25-dic, pedido de Matías)
- Botón "Video de la configuración" (barra en escritorio, menú ··· en todos los tamaños). Graba el mismo 3D en un lienzo cuadrado (1080 o 720 px) y descarga MP4 (o WebM si el navegador no graba MP4).
- Guion: portada con el ancho y la cosechadora "versión de serie" → cada opción agregada, con la cámara en su lugar, fundido al aparecer y texto (nombre, dónde va, para qué sirve) → cierre con la lista de lo agregado. Sin precio (sirve para marketing).
- Orden de armado del DF2100 (lo que queda tapado primero): ruedas de apoyo, mando de cuchillas, sensor de altura, sinfín transversal, punteras, molinete. Plan en src/machines/draper/video.ts.
- Al terminar o cancelar, la configuración, la escena y la cámara vuelven a como estaban.
