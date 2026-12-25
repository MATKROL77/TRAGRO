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

## Ronda de arreglos tras la auditoría 1 (23/12/2026)

- **Base:** la versión `97b20cd` (`?v=2f749dfeef`) fue auditada en la ronda 1: paridad (`auditoria/paridad/RONDA-1.md`), visual (`auditoria/visual/RONDA-1.md`) y funcional (`auditoria/funcional/RONDA-1.md`). Ningún bloqueante; lo alto era el poco detalle del 3D, el campo, la sombra y el final de la secuencia.
- **Vara de calidad:** por pedido del dueño, la referencia principal pasa a ser la demo de Piersanti (la de mejor calidad), además de semirremolques y fibo. Ninguna de las tres se toca.
- **Tres frentes de arreglos**, cada uno con su agente y auditados acá:
  - *Producto 3D*: caja, chasis, lanza, tren rodante, señalización y rotulado; equipos traseros con su estructura; tractor rehecho con cuatro portes; cajas de choque para todas las piezas nuevas (`src/three/build-boxes.ts`), 0 choques en 2.520 combinaciones.
  - *Escena*: campo con rastrojo, alambrado, galpón y silos; sombra de contacto en los tres niveles; Studio; cámaras Top e Inside; límites de cámara; secuencia en cuatro planos; camión receptor para el sinfín y el cargador de remolacha; franja esparcida; cotas con la cuenta única de medidas.
  - *Interfaz*: resumen con número `KZ-…`, fecha, tres vistas y PDF; menú general y atajos; celular con el visor fijo arriba; avisos legibles; errores del pedido por tipo; cuenta única de medidas (`src/core/dimensions.ts`); CSP y 404.
- **Integración (esta sesión):** se quitó el parche de la clave de dirección forzada; en celular el cartel de la secuencia va en la fila de arriba (no tapa la máquina); al terminar la secuencia la vista de llegada se abre lo justo para que entre lo descargado (`ActionSequence.homeCam`); el e2e suma número y PDF, cámaras nuevas, fin de secuencia por tipo de descarga, menú, precios ocultos, atajos, cabeceras y 404.
- **Decisiones:** no se hacen colores de carrocería, semáforo legal, selector de idioma o moneda ni código para insertar (no hay datos publicados). Puntos de interés sobre la máquina: pendientes. En 320×568 entra una sola tarjeta de modelo (el visor no baja de 232 px).
- `scripts/budget.mjs`: el tope del código 3D pasó de 200 a 280 KB gzip por archivo (valor del manual de la fábrica).
- **Publicado (23/12/2026):** commit `7e0a6e2`, versión `?v=7963232be7`, Worker `kobzarenko-tzp-demo`. Pasó `npm run verificar` completo (133 pruebas, 101 controles e2e) y fue revisado en la URL pública en escritorio y celular (sin pedidos fallidos ni errores de consola; cabeceras noindex, CSP y 404 correctas). Sobre esta versión corre la ronda 2 de auditoría (funcional, visual y paridad, con Piersanti como referencia principal).

Publicado (23/12/2026): commit `93b7d20`, versión `?v=6e7474999d` (ronda 2 de arreglos: secuencia libre, esparcidor en marcha, camión receptor nuevo, puntos de interés, pestaña Productivity, pedido con la configuración completa). Verificado: 162 pruebas, 115 controles e2e; URL pública revisada en 1440×900 y 390×844 sin errores de consola ni respuestas fallidas. Nota: en la primera carga tras publicar, la escena no llegó a `ready` en 180 s una vez; no se repitió en tres cargas siguientes (revisar robustez de carga en la ronda 3).

Publicado (24/12/2026): commit `093caf8`, versión `?v=9ae1fd7327` (ronda 3 de arreglos: camión del sinfín sin tapar el remolque, tomas dentro del área libre, partículas del esparcidor, dirección forzada y cardán en reposo a la vista, link completo en el PDF, aviso resumido en celular, reintentos de carga con Retry, barra del visor en notebook). `npm run verificar` en verde: 180 pruebas unitarias y 155 controles de punta a punta. Revisado en la URL pública a 1440×900, 1280×800 y 390×844: lista en ~4 s, 0 errores de consola, 0 respuestas fallidas.

Publicado (24/12/2026): commit `40b4eb5`, versión `?v=a9d46d984e` (arreglos de la ronda 3 de auditoría: cinchas de la lona por encima de la tela —sin manchas desde Inside—, llegada del sinfín vista desde el costado libre, franja esparcida de bordes irregulares, los cinco puntos a la vista desde el arranque y sin encimarse, ficha al pie del visor y cifras de la leyenda en celular, cotas y giro automático sin cortar la secuencia, pista de ayuda recién con la escena lista). Verificación: 180 pruebas unitarias; corrida completa de punta a punta con 2 fallas de controles nuevos mal escritos (no de la demo), corregidos y repetida en verde la parte de escritorio (97 controles) sobre la misma compilación. Revisado en la URL pública a 1440×900 y 390×844: lista en ~4 s, 0 errores de consola, 0 respuestas fallidas.

Publicado (24/12/2026): commit `851ee2d`, versión `?v=9e01e0f3b6` (arreglos de la ronda 4 de confirmación: con sinfín la cámara arranca del costado de partida y solo la llegada pasa al costado libre; ficha de puntos más compacta en celular y dos textos más cortos; punto de la unidad trasera sobre la cinta con apilador y cargador de remolacha; durante la secuencia con camión las cotas pasan al costado libre —sinfín— o se arriman al remolque —cinta recargadora—; Escape con la secuencia terminada cierra el final; leyenda sin desborde en 568×320; ayuda de gestos arriba del equipo en celular apaisado). Verificación completa en verde: 180 pruebas unitarias y 163 controles de punta a punta; JS inicial 42,0 KB, CSS 13,9 KB, código 3D 231,8 KB, medios low 0,69 / medium 3,50 / high 3,78 MB. Revisado en la URL pública a 1440×900, 1280×800, 390×844, 360×740, 568×320 y 844×390: lista en ~4 s, 0 errores de consola, 0 respuestas fallidas, `/no-existe` 404, `X-Robots-Tag: noindex, nofollow`.

Publicado (24/12/2026): commit `47ac22c`, versión `?v=a581957561` (arreglos de la ronda 5 de cierre: con el camión del sinfín en escena las cotas no se muestran desde el costado del camión; fichas del piso y de la pared delantera con texto más corto, del alto de las demás; al cortar la secuencia, si las cotas cambiaron durante ella, la vista con nombre se recalcula). Verificación completa en verde: 180 pruebas unitarias y 165 controles de punta a punta; JS inicial 42,0 KB, CSS 13,9 KB, código 3D 231,9 KB. Revisado en la URL pública a 1440×900, 1280×800, 390×844, 360×740, 568×320 y 844×390: lista en ~4 s, 0 errores de consola, 0 respuestas fallidas.

Arreglos de la ronda 7 (24/12/2026), todos de severidad baja:
- **F-601** (cota a 4 px del borde en la llegada del TZP-46 con sinfín a 1280×800). Causa: la cámara de llegada se calculaba bien, pero quedaba detrás del alambrado (z 27,3 m; tope 24,2) y el límite la acercaba. Ahora el tope depende de la altura (`cameraMaxZAt` en `src/three/field-plan.ts`): baja no cruza el alambrado; alta puede pasarlo porque queda fuera de cuadro. Si aun así no alcanza (vista Side, visores muy bajos), la toma sube hasta 18° y después gira. Márgenes a 1280×800: TZP-46 42 px, TZP-39 61 px, TZP-46 desde Side 35 px; a 1440×900, TZP-46 59 px.
- **Leyenda final en 568×320** (nota 4 de la ronda 5 visual): usa el ancho libre al lado del botón y ya no tapa el punto de la unidad trasera. Durante la secuencia las etiquetas de cotas respetan la franja de la leyenda.
- **Etiquetas de cotas en celular**: separación mínima al borde de 8 px (antes 3 px).

Verificado en local: 181 pruebas unitarias y todas las partes de punta a punta en verde (escritorio, notebook, galería, celular y resistencia, corridas por separado). Publicado (24/12/2026): commit `b3cdb41`, versión `?v=7797c1b8ed`. Revisado en la URL pública a 1440×900, 1280×800, 390×844, 360×740, 568×320 y 844×390: 0 errores de consola, 0 respuestas fallidas; F-601 a 42 px (3 repeticiones y una secuencia natural con D a los 3 s). La verificación final de `npm run deploy` usa `fetch` de Node, que no pasa por el proxy del entorno: si falla con ENOTFOUND después de "Deployed", comprobar con curl.

Publicado (24/12/2026): commit `4fb6a97`, versión `?v=dcfa34828b` (arreglos de la ronda 6: si las cotas se prenden o apagan con la secuencia en curso, la vista de partida y la toma de llegada se vuelven a encuadrar; fichas de puntos más bajas en celular y texto de la unidad trasera más corto, sin tapar el área táctil de ningún punto a 360 px). Verificación completa en verde: 180 pruebas unitarias y 168 controles de punta a punta. Revisado en la URL pública a 1440×900, 1280×800, 390×844, 360×740, 568×320 y 844×390: lista en ~4 s, 0 errores de consola, 0 respuestas fallidas.

Ronda 6 de auditoría (sobre `?v=a581957561`): visual, 0 pendientes de su lista; funcional, confirmados F-401 y F-402. Quedaron dos detalles de severidad baja, corregidos en `?v=dcfa34828b`: F-501 / V-034 (llegada del sinfín sin lugar para las cotas si se prendían durante la secuencia) y P-040 (hasta 10 px del área táctil de dos puntos bajo la ficha a 360 px).

Ronda 5 de auditoría (sobre `?v=9e01e0f3b6`): confirmado todo lo de la ronda 4 salvo tres detalles de severidad baja, corregidos en `?v=a581957561`: V-032 resto / F-402 (cotas pintadas sobre el camión vistas desde su costado), V-033 / P-040 (dos fichas largas tapando puntos a 360 px) y F-401 (encuadre sin lugar para las cotas al cortar si se prendieron durante la secuencia). Decisión: con el camión del sinfín en escena las cotas se ven solo desde el costado libre (incluye la toma de llegada); las cámaras con nombre miran desde el costado del camión, así que ahí no se muestran hasta cortar la secuencia.

Ronda 4 de auditoría (sobre `?v=a9d46d984e`): todo lo de la ronda 3 confirmado. Nuevos, todos de severidad baja y corregidos en `?v=9e01e0f3b6`: N-1 (cruce de cámara al arrancar con sinfín), P-040 en 360 px, V-030 resto (punto en el aire con cintas), V-032 (cotas sobre el camión), F-301 (leyenda 8 px fuera en 568×320). Detectado en la revisión propia y corregido: ayuda de gestos estirada sobre el equipo en celular apaisado. Queda como límite conocido: en 320 px de ancho y en celular apaisado la ficha de un punto tapa parte del equipo mientras está abierta.

Decisiones de la ronda 3 de auditoría: la secuencia se corta con Stop, Escape y al cambiar opción, paso, escena, tractor o calidad (cambian lo que se muestra); no se corta al mover la cámara, elegir una vista, prender cotas, puntos o giro automático. La franja esparcida empieza unos metros detrás del equipo (el material sale despedido hacia atrás) y desde la cámara Rear no entra en cuadro. Con sinfín la vista de llegada pasa al costado opuesto al camión y deja de ser la vista Overview (al cortar vuelve). La leyenda de los discos no trae el ancho: los 24 m publicados son con lateral rebatible y cachaza o gallinaza, no un dato de los discos.

## Video de la configuración (25/12/2026)
- **Qué hace:** arma un MP4 con el modelo de serie y después cada opción elegida, con la cámara en el lugar de cada una, y lo descarga solo. Botones: ícono de cámara en la barra del visor (≥760 px de visor), menú "···" en pantallas chicas, último paso y modal de resumen. Vertical (celular, por defecto en táctil) u horizontal; en celular además "Share".
- **Orden de armado** (`src/core/film.ts`): suspensión → eje direccional → cubiertas → suplementos → cardanes → equipo trasero → lona. Lo que queda tapado va antes: el remolque sube en gatos una sola vez, las ruedas salen, se ve lo de abajo y vuelven.
- **Cómo se dibuja** (`src/three/film.ts`): el director pide la escena prestada (`scene.lend`), dibuja cada instante a 30 cuadros por segundo y la devuelve igual. `Kit` con `split` separa las piezas que se mueven; sin video la geometría no cambia.
- **Archivo** (`src/ui/video.ts`): WebCodecs + `mp4-muxer`, H.264 (VP9 de respaldo), 1080p (720p en calidad baja), sin audio. Todo pasa en el navegador: no se sube nada. Si el navegador no tiene WebCodecs avisa y no rompe nada.
- **Límites:** la pestaña tiene que quedar abierta mientras se arma; lo que tarda depende de la placa de video. El orden es criterio propio, no un procedimiento publicado por Kobzarenko.
- **Pruebas:** `tests/film.test.ts` y parte `video` de punta a punta (`E2E_ONLY=video`), que usa `window.__kzVideoFps = 2` para no tardar minutos sin placa.

Publicado (25/12/2026): commit `de8bc8e`, versión `?v=1a5a900af5` (video de la configuración). Verificado: 188 pruebas unitarias, todas las partes de punta a punta en verde (escritorio 102, notebook 29, galería+celular+resistencia 37, video 20) y presupuestos OK (JS inicial 42,7 KB, CSS 14,3 KB). No se probó en un celular real.
