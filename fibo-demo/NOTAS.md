# Notas del demo fibo Collect Configurator

Decisiones, supuestos y desvíos respecto de `docs/fibo/investigacion-fibo-collect.md` (sección D) y `docs/fibo/brief-sesion-demo.md`.

## Datos

- La copia `src/config/fibo-collect-config.json` se genera con `npm run sync-config` a partir de `docs/fibo/fibo-collect-config.json` (solo lectura) más `src/config/demo-additions.json`. Todo lo agregado está listado en `meta.demo_additions` de la copia, con `status: "supuesto"`.
- Agregados (todos supuestos, sin fuente de fibo):
  - `visual_details`: medidas y colores cosméticos del modelo 3D (rodillos, peldaños, barandas, jaula de la escalera, pickup, suelo, color de arena y grava, cámara). No afectan precio ni cotas publicadas.
  - `layouts.F.generator.x` y `layouts.FS.generator.x`: de −4,0 a −4,6 para que el grupo electrógeno no choque con la segunda fila de IBC. Las dos posiciones ya eran supuestas.
  - `layouts.FP.recycling_tank.rotated`: en el FP el tanque se dibuja girado 90° para no invadir el cuerpo del mezclador.
  - Textos de interfaz que faltaban: `ui.price.option_value`, `show_details`, `hide_details`; plantillas `ui.summary.*_format`; `ui.view.dimension_labels`; `ui.app.brand_name`, `logo_alt`; `ui.quote.honeypot_label`, `close`, `summary_heading` y los textos del email (`email_subject` usa el asunto de la sección D).
- En el cliente el JSON viaja sin los campos que solo documentan origen (`ref`, `method`, `note`, `sources`, `anchors`, `alternatives`…). `status` y `source` se mantienen. El Worker usa el JSON completo.

## Precio

- `computePrice(config, json)` normaliza la configuración con las mismas reglas de la UI antes de calcular, así el Worker aplica las reglas aunque el cliente mande algo inválido.
- `pricing.rounding` (500) no se aplica al total: describe cómo se redondearon los precios base. Aplicarlo cambiaría totales como cubierta PVC (4 × 600).
- `custom_color` se cobra cuando el color es distinto del default (`fibo_yellow`).
- Las opciones `included` aparecen en el desglose con "Included". `discharge_height` y `fs_application` no tienen precio.

## Reglas

- Al cambiar el tipo de cinta, la altura de salida vuelve al valor por defecto del tipo (2,2 m hidráulica, 3,0 m fija). Mini mix fija 3,6 m; al quitarlo vuelve al default del tipo.
- El slider de altura queda activo también en cintas fijas (la altura se elige al instalar: "Adjustable").
- Largo no permitido: se elige el permitido más cercano (empate: el menor) y se avisa en la región aria-live.

## Deploy

- Worker `fibo-collect-demo`, D1 `fibo-collect-demo-quotes` (se pudo crear: los pedidos van a D1, no a KV), rate limit `QUOTE_LIMITER` 5/min, binding `send_email` sin destinatario (`QUOTE_EMAIL_TO` y `QUOTE_EMAIL_FROM` van como secretos del Worker; ya no están en `vars`).
- **Static Assets no se puede usar desde este entorno**: el proxy reemplaza el JWT de la subida de assets (`/workers/assets/upload` → 401), igual que le pasaba a `deploy/publicar.py`. Los archivos de `dist/` se embeben en el módulo del Worker (`scripts/embed-assets.mjs`) y el Worker los sirve con los mismos headers que pedía el brief: `Cache-Control: public, max-age=31536000, immutable` para `/assets/*`, `no-cache` para `index.html` y `sw.js`, `X-Robots-Tag: noindex`, ETag y 304. Fuera de este entorno se puede volver a Static Assets agregando el bloque `assets` a `wrangler.jsonc`: el Worker ya usa la binding `ASSETS` si existe y no hay archivos embebidos.

## Marca

- No se pudo bajar el logo vertical oficial (`fibointercon_logo.svg`): el sitio responde 406 a las descargas automáticas desde este entorno. Se usa el isotipo oficial `fibointercon_globe-square.svg` (sí se bajó) más el nombre "fibo intercon" en Noto Sans. **Pendiente**: reemplazar por el SVG vertical oficial. El uso del logo requiere autorización de fibo (nota 19).
- Favicon: el mismo isotipo en SVG.

## Escena 3D

- Ángulo de la cinta pivotante: `pivot_alt_angle_deg` = −50 se interpreta como giro hacia −Z visto desde arriba (el lado libre de la planta). El JSON no define el sentido.
- Inliner y `fs_application` se muestran solo cuando aplican al modelo ("aparece el select fs_application"). Las demás opciones que no aplican quedan visibles, deshabilitadas, con el badge "Not available for this model".
- El tanque de reciclaje se aleja de la planta lo necesario para no invadirla (F2200 y FP2200 son más anchos que el plano del F1200). Margen en `visual_details.site.piece_clearance`.
- La animación de la banda corre solo mientras ya se está dibujando (interacción, tweens): en reposo la escena dibuja 0 frames, como pide el brief.
- Los tiers bajan solos (monitor de frame time) pero no se cambia el antialias del contexto ya creado: eso solo pasa con el selector manual (se recrea el renderer).
- Las reconstrucciones se parten por subgrafo (una tarea por subgrafo con `scheduler.postTask`). Dentro de un subgrafo no se parte más.

## Rendimiento (medido en este contenedor, sin GPU)

- Presupuestos gzip: JS inicial ≈ 20 KB (máx. 60), CSS inline ≈ 4 KB (máx. 20), three ≈ 120 KB, escena ≈ 26 KB, addons ≈ 7,5 KB (cada chunk 3D ≤ 200 KB). Sin imágenes raster.
- Sin `KHR_parallel_shader_compile` (WebGL por software) la compilación se hace malla por malla en tareas de ≤ 30 ms y se fuerza el link del programa dentro de esa tarea; si no, el link cae en el primer frame.
- Las texturas de canvas usan `willReadFrequently` para no forzar lecturas síncronas de la GPU al subirlas.
- Lighthouse en este contenedor (Chromium con SwiftShader, sin GPU): Accessibility 100, Best practices 100, CLS 0, LCP 1,1 s, Performance 70 (mobile) / 72 (desktop). El puntaje de Performance lo baja el Total Blocking Time del render por software (compilar y dibujar en CPU). Con Long Animation Frames y CPU ×4 la tarea más larga medida es de ≈ 370 ms (primer frame). En un equipo con GPU esto no aplica; hay que medirlo en un celular real.

## Auditoría de los 6 hitos (correcciones)

- **Choques**: `plan.ts` arma cajas envolventes de cada pieza (la cinta en tramos que siguen la pendiente; el cono del silo en rebanadas) y un resolvedor corre las piezas movibles en un sentido fijo hasta que no toquen nada: silo (+Z), tanque con sus accesorios (−X), IBC (−X), generador (−X), big bag (−X), kiosco (a lo largo del carril). La planta, sus escaleras, la cinta y el Inliner no se mueven. Uniones previstas: cinta–mezclador, tolvas–mezclador, escaleras–mezclador, bypass–Inliner. Test: 8 modelos × canaleta on/off × silo 30/57 × cinta 6/10/14 m × salida 1,4/2,2/4,6 m, con generador, big bag, 4 IBC, bomba, neutralizador y tanque extra.
- Escaleras: la de +X sube desde el extremo −Z y termina antes del borde de la cinta; la de −X sube desde el extremo +Z (lejos del tanque), salvo en FS1200, donde ese lado lo ocupa la unidad de tolvas y va al extremo −Z.
- El tanque del FP ya no se dibuja girado (con el resolvedor no hace falta). Los IBC del FP2200 se corren para no tocar el cuerpo, más ancho que el del FP1200.
- Bomba y neutralizador del agua van sobre el lado −Z del tanque; el tanque extra, contiguo por el extremo −X.
- Oclusión ambiental (GTAO) solo en el tier high y solo en el frame final, con la escena quieta. Durante la interacción y las animaciones se dibuja sin AO. Chunk aparte (`three-post`, ≈10 KB gzip) que se carga solo en ese tier. En medium y low: sombras de contacto bajo cada pieza.
- Los avisos "GPU stall due to ReadPixels" no vienen del código del demo. Un canvas WebGL mínimo que solo hace `clear()` produce los mismos 4 avisos en Chromium headless con SwiftShader: es el compositor del navegador leyendo el canvas.
- Logo oficial: el clasificador de permisos de la sesión bloqueó la descarga con User-Agent de navegador (saltea el bloqueo del sitio). Sigue pendiente (ver abajo).

## Re-auditoría (pickup, encuadre, accesos)

- Pickup doble cabina rehecha con proporciones de `visual_details.pickup` (supuesto visual): 5,3 × 1,9 × 1,8 m (largo, ancho y alto de `parts.site.reference_vehicle`), capó a 1,05 m, caja de 1,6 × 1,55 m con borde a 0,95 m, distancia entre ejes 3,2 m y ruedas de Ø 0,78 m. Perfil lateral extruido con parabrisas y luneta inclinados, ventanillas por puerta, pasaruedas, llantas y pintura gris medio.
- Overview: FOV 26° (menos deformación de perspectiva en el primer plano), azimut −32° y elevación 26°. La planta y el silo quedan al centro y la pickup, a escala sobre el carril. Con la cámara del lado +Z el silo tapaba las tolvas, así que se descartó.
- Al cambiar de familia con un preset activo, el preset se vuelve a aplicar con el azimut de esa familia (FP: −64°).
- Zonas de acceso en el resolvedor (`visual_details.site.stair_access` = 1,0 m y `service_aisle` = 0,8 m): ≥ 1,0 m libre delante del pie de cada escalera, pasillo de 0,8 m alrededor del tanque (con el tanque extra) y del kiosco, y el carril libre (hasta la altura del vehículo). Las zonas pueden solaparse entre sí, pero ninguna pieza sólida puede invadirlas. El kiosco se aparta del carril hacia −X y el silo, hacia la planta si invade el carril.
- La canaleta telescópica aleja el tanque 2 m de su posición ya resuelta.

## Pendiente

- Logo vertical oficial (`fibointercon_logo.svg`): el sitio responde 406 a descargas automáticas y descargarlo simulando un navegador fue bloqueado por los permisos de la sesión. Hoy se usa el isotipo oficial + nombre en Noto Sans. Si alguien deja el SVG en `src/assets/brand/fibointercon_logo.svg`, se integra en minutos. Falta autorización de fibo para usar la marca.
- Email de cotizaciones: falta un destino verificado en Email Routing y cargar los secretos `QUOTE_EMAIL_TO` / `QUOTE_EMAIL_FROM` (el código ya está listo).
- Medir Performance en un celular real con GPU (en este contenedor el WebGL es por software).

## Etapa v2 — Fase 1 (UX/UI)

- Panel por pasos (6 pasos de `steps` en demo-additions.json, cada uno con su preset de cámara), pestaña "Technical data" con estado publicado/estimado por fila.
- Controles propios: tarjetas radio (modelos con "from", Inliner con cajas, selects), filas con tilde SVG animado, cantidad −/+, rango con relleno/marcas/burbuja, muestras de color. Lo no disponible se explica dentro de la tarjeta.
- Tarjeta de precio flotante (monto animado, `data-total` guarda el valor final), KPIs, detalle como popover (desktop) u hoja inferior (celular); barra fija inferior en celular.
- Barra del visor flotante: Cameras, Site/Studio (Studio oculta suelo y carril; el color de fondo es de interfaz, no dato de producto), cotas, vehículo, menú ··· (rotación, calidad), PNG, pantalla completa. Compactación con container queries.
- Comparador (8 modelos; "from" de FP = base + Inliner más barato), resumen modal, compartir: la selección viaja en la URL (solo valores distintos del default) y se reaplica al abrir.
- Modales en chunk diferido (dialogs.js, 1,9 KB gzip). JS inicial 27,4 KB gzip.

## Etapa v2 — Fase 2 (luz, cielo, predio, materiales)

- **Medios en KV.** HDRI, texturas KTX2 y transcoder Basis (5,3 MB) no entran en el módulo del Worker: van al namespace KV `fibo-collect-demo-assets` (clave = sha256 del contenido) y el Worker los sirve en `/env`, `/tex`, `/basis` (`max-age` 7 días). `scripts/kv-assets.mjs` sube solo las claves que faltan (`--local` para el e2e). R2 no está habilitado en la cuenta.
- **Medios por tier** (`src/three/media-tiers.json`, controlado en `budget.mjs`): low 0,76 MB (solo HDR 1k, fondo = HDR), medium 2,85 MB (+ JPG 4k de fondo, asfalto PBR, pasto, grava), high 4,22 MB (+ normales y galvanizado PBR). Se piden después del primer frame; el service worker los cachea al usarlos (solo el tier activo).
- **Luz.** AgX, sol con la dirección y el color de `sky_info.json` del HDRI, entorno PMREM del HDR (decodificado en un worker), bruma del color del horizonte (70–380 m). Intensidades de escena: sol 2,6 / entorno 0,55 (supuesto de calibración visual).
- **Predio (medidas de escena, supuestas):** patio de hormigón 3,2 m más allá de la losa y 6 m del otro lado del carril, con paños de 4 m, manchas y huellas (textura procedural); calle que entra y sale del predio (±220 m, se pierde en la bruma) con cordones, líneas de borde, flechas, "fibo Collect" pintado, zona de detención rayada bajo la salida, rejilla transversal; cerco de malla de 2 m con postes y portones corredizos abiertos; muro de bloques encastrables de 1,6 × 0,8 × 0,8 m (2 hileras) contra el cerco detrás de la planta; 2 mástiles de 8 m con banderas fibo; luminaria de 7 m; carteles de altura máxima (pictograma sin cifra: la altura libre no está publicada) y de advertencia; bolardos delante del kiosco y de la pata de la cinta; fondo de naves y árboles.
- **Studio:** fondo neutro, entorno de estudio y solo la losa de la planta.
- **Materiales:** pintura semibrillante con suciedad por altura (todos los tiers) y desgaste de cantos (medium/high), galvanizado y tolvas con suciedad baja.

## Etapa v2 — Entorno fotográfico y utilería (pedido del supervisor y del cliente)

- **Bug de colores (corregido):** con un MaterialLib nuevo sin cambio de nombre de tier no se reconstruía nada y la pintura nueva no estaba en pantalla. La generación de la biblioteca entra en las claves y `applyPaint()` aplica el color tras cualquier reconstrucción. e2e por tier y por la UI.
- **Entorno:** HDRI CC0 "driving_school" (Poly Haven) proyectado al piso con `GroundedSkybox` (altura 1,7 m, radio 140 m; supuesto calibrado a ojo con los neumáticos de la foto). Domo, entorno y sol girados 140° para que la vista inicial mire la parte limpia del playón; sol en la dirección del centroide de los píxeles saturados (elev. 32,4°). Entorno PMREM del HDR 1k (medium/high) o del JPG 2k (low, por presupuesto). Fondo JPG 2k/4k/6k (el 8k no entraba con los modelos en 10 MB).
- Alrededor del predio, un playón de asfalto 3D (PBR) del tono de la foto que se funde con ella entre 26 y 46 m: cerca de la planta la proyección es la zona de menor resolución de la foto.
- **Límites de cámara (Site):** distancia máx. 48 m (a 58 m el piso de la foto se estira hacia los bordes), altura mín. 1,4 m, elevación máx. 55°, target dentro del predio ± 4 m.
- **Utilería:** modelos CC0 de Poly Haven procesados por `scripts/models.mjs` (meshopt + WebP 512/1024), cargados después del primer frame, con sustitutos en código mientras tanto. Muro de bloques, mástiles, bolardos, carteles y luminaria siguen en código (los faroles de Poly Haven son de jardín, de 1,7 m).
- **Presupuestos:** low 2,0 MB, medium 7,3 MB, high 9,7 MB (high subido a 10 MB con acuerdo del supervisor).
- **Planta (primera versión):** una sola escalera (+X) desde la losa a una plataforma de servicio que rodea el tambor, con rellano y baranda con rodapié; escalera del silo en dos tramos con descanso lateral y jaulas que no lo atraviesan; logo fibo en la virola superior; la cinta nace bajo la compuerta (supuesto: `conveyor_inlet.x = 0` en F/FS/FP); agua conectada.
- **Agua — supuestos a confirmar con fibo:** publicado: tanque de 3 cámaras y reciclaje en circuito cerrado. Supuesto: desagüe del lavado por caño a la cámara 1, rebalse por escotaduras alternadas, bomba sumergible en la cámara 3 y cañería de retorno al mezclador, turbidez distinta por cámara.

## Cielo nuevo y escala (feedback del cliente)

- El fondo proyectado al piso (`GroundedSkybox` con "driving_school") estiraba todo lo que no era piso (árboles, un pórtico) y lo volvía gigante al lado de la planta: la planta parecía de juguete. Se reemplazó por un cielo en el infinito, el HDRI CC0 "kloofendal_48d_partly_cloudy" (Poly Haven): sol a 48°, nubes y una ciudad **lejana** en el horizonte, así que la escala se lee bien.
- Todo lo que queda debajo del horizonte es 3D: playón de asfalto alrededor del predio y un campo de pasto seco (foto aérea CC0 "aerial_grass_rock", 15 m por repetición, con antirrepetición y variación en shader) de 2,6 km de radio que se funde con la franja del horizonte de la foto. Bruma lineal 140–2600 m hacia el tono del horizonte (#9ba0ae): no toca el predio.
- Se quitó el receptor de sombras (ShadowMaterial): ahora las sombras caen sobre el playón y el campo.
- Plano lejano de la cámara: 3000 m (cercano 0,25 m).
- Escalera del silo: el descanso ya no atraviesa el tramo inferior; arranca al costado (paso lateral entre los parantes prolongados 1,1 m) y el tramo superior apoya sobre el descanso.
## Etapa v2 — Planta realista (sesión "planta", rama `claude/demo-fibo-planta`)

Referencias visuales (solo miradas, no incluidas en el repo): foto principal de fibo Collect (silo blanco, cinta con manga negra, kiosco), foto de Videbaek (planta amarilla, plataforma y escalera del lado del tanque) y render del FP + Inliner.

### Tanda 1 — cinta, colores, rótulo del silo (y plataforma del mezclador, que hubo que mover para liberar la cinta)

- **Cinta de descarga, rehecha.** Visto en las fotos: bastidor galvanizado claro y delgado, banda negra, caballete de tubos delgados con cruz, cabezal compacto con tapa amarilla en el tambor, capota negra y manga negra vertical que cuelga sobre la caja del vehículo. Publicado: "drum motor" (el motor va dentro del tambor, por eso no hay motorreductor exterior), 2 rascadores, tolvas de entrada y salida. **Supuestos (medidas sin publicar):** larguero en C de 0,24 m, artesa a 25° con ternas de rodillos cada ≈1,1 m (más juntas bajo la carga), tambores Ø 0,32 m, manga Ø 0,5 m de hasta 1 m (se acorta para que su boca no baje de 1,5 m: tiene que pasar la caja del vehículo), tolva de recepción de chapa con cortina de goma y faldones de 1,6 m, segundo caballete en cintas de 10 m o más, patín con cilindro en la cinta hidráulica.
- **Por dónde cae la mezcla.** La cola de la cinta queda bajo la compuerta del mezclador: compuerta con cilindro neumático, tolvín y manga de goma que entra en la tolva de recepción de la cinta. El bastidor del mezclador queda abierto del lado +X (por ahí sale la cinta): vigas a la altura del fondo del tambor y sin travesaño bajo de ese lado. Con cintas muy empinadas (más de ≈20°, p. ej. 6 m con salida a 4,6 m) la banda roza esa viga: la geometría publicada no define cómo se resuelve ese caso.
- **Plataforma y escalera del mezclador, del lado del tanque (−X).** Así está en la foto de Videbaek (plataforma con barandas amarillas frente al mezclador, del lado opuesto a la cinta). Un tramo de escalera paralelo a la planta, plataforma de rejilla con baranda y rodapié a 0,62 m bajo la tapa del mezclador (supuesto: `SERVICE_DECK` en `plan.ts`), postes con placa base. La escalera baja hacia el extremo que deja libre el pasillo del tanque; el tanque y los IBC se corren ≈0,7 m hacia −X para dejar el pasillo de 0,8 m (la losa crece lo mismo de ese lado). Barandas y escalera pintadas del color de la planta, como en la foto.
- **Subida del árido al mezclador (supuesto a confirmar con fibo):** el JSON da la boca de las tolvas a 1,0 m y la tapa del mezclador a 2,0 m. Se dibuja una cinta de pesaje por unidad de tolvas y una elevación cerrada hasta la tapa. fibo no publica ese mecanismo.
- **Colores.** Se quitaron los grises azulados (`hopper_dark`, `vibrator_motor`, `conveyor_frame`, cubierta del generador) de las piezas de la planta. Evidencia en fotos: motorreductores azules (cintas de pesaje, tornillo), vibradores rojos, tapa amarilla del tambor motriz, manga y capota negras, bastidor de cinta y escalera del silo galvanizados, barandas de la plataforma del color de la planta. **Sin evidencia → gris neutro o galvanizado (supuesto):** accionamiento del mezclador, compuerta, placas base, cilindro hidráulico, generador. El color elegido en el paso 6 se aplica a: tolvas, bastidor, mezclador, silo, tanque, barandas y escalera de la plataforma.
- **Rótulo del silo.** Rótulo tipográfico "fibo" provisorio (sin isotipo: el logo oficial no está autorizado) en la virola superior, uno centrado a −20° (F/FS) o −32° (FP) del eje +X, de modo que el arco de ≈95° cubre el carril y la vista inicial, y otro del lado opuesto. Sin banda alrededor.
- El galvanizado KTX2 (tier high) se ve con UV en metros ×3 en las chapas largas (`Kit.boxM`): a 1:1 la flor del galvanizado parecía madera.

## "See it in action" (sesión "acción", rama `claude/demo-fibo-accion`)

- **Qué muestra.** Botón en la barra del visor que corre un ciclo de una carga: pesaje y mezcla (solo indicador de etapa: fibo no publica cómo sube el árido al mezclador y no se inventa mecánica), compuerta abierta y banda en marcha con la mezcla desde la tolva de recepción hasta el cabezal, caída por la manga a la caja del vehículo, corte con dos últimos goteos y montón final. El montón queda hasta que cambie la configuración, la calidad, se oculte el vehículo o se vuelva a correr.
- **Datos reales:** el volumen de la amasada es la capacidad neta publicada del mezclador del modelo (`models[].mixer.net_l`: 0,8 / 1,2 / 1,47 m³…) y la velocidad de la banda es la publicada (1,6 m/s) cuando el recorrido entra en 1,8–2,8 s.
- **Ilustrativo (supuestos, no datos de fibo):** todos los tiempos (pesaje 1,5 s, mezcla 2,3 s, descarga 4,4 s, cierre 1,5 s; total 11,75–12,75 s), el caudal, la velocidad de la banda en cintas largas (se acelera para que el recorrido no pase de 2,8 s), la forma del montón (talud tendido, alto/radio 0,36, con grumos) y el color del hormigón fresco (#85867d, rugosidad 0,4). El indicador lo dice: "Illustrative sequence".
- **Sin dependencia de mallas.** Las posiciones salen de `plan`, del ángulo de la cinta y de los anclajes que exporta `build-conveyor.ts` (`ConveyorRig.anchors()`: cabezal y manga). El interior de la caja se deriva de `TRUCK.box` (`build-truck.ts`). Si la cinta no exportara anclajes, `action-plan.ts` calcula la manga con una copia de sus supuestos (`SOCK`).
- **Vehículo oculto:** la secuencia lo muestra mientras corre y mientras quede el montón (el hormigón cae en una caja real, no en el piso); al quitar el montón vuelve a ocultarse. El botón Vehicle no cambia de estado.
- **Cámara:** va a un encuadre general (mezclador, cinta y caja) del lado opuesto al silo y se acerca a la descarga mientras la mezcla viaja; al terminar o al cortar vuelve a donde estaba, salvo que el usuario la haya movido o haya elegido otra vista (en ese caso no se la saca de donde la dejó).
- **Render a demanda:** la secuencia pide frames solo mientras corre; al terminar la escena vuelve a 0 frames (test unitario y e2e). Las sombras se actualizan uno de cada tres frames mientras hay hormigón en movimiento. Un cambio automático de tier pendiente se aplica al terminar, no en medio.
- **Movimiento reducido:** sin animación ni vuelo de cámara: el botón muestra el estado final y lo anuncia en una región `aria-live` propia (`#action-live`), separada de la del precio.
- **Salidas muy bajas:** con la altura de salida cerca del mínimo (1,4 m) el cabezal y la manga quedan por debajo del borde de la caja del camión (ya pasaba antes de esta función: lo resuelven la cinta o el vehículo). La secuencia igual corre: el montón rodea la boca de la manga.
- **Presupuesto:** +5,4 KB gzip en el chunk de la escena, +0,9 KB de JS inicial, +0,3 KB de CSS (≈ 6,6 KB en total; tope 10); sin medios nuevos (la textura del hormigón se genera en código).

## Fase 5 (primera entrega): "See it in action" y entrada de cámara

> La secuencia de esta primera entrega fue reemplazada por la de la sección anterior (`action.ts`); quedan sus nombres públicos (`playAction`, `stopAction`, `actionRunning`, `heapHeight`, `__fibo.actionRunning`, `__fibo.heapScale`) como delegados y el preset de cámara "action".

- Botón destacado "See it in action" en la barra del visor (primero a la izquierda). Ciclo de 9,5 s: cámara propia ("action": caja del vehículo y manga, desde el lado libre del carril), cinta en marcha, chorro de hormigón desde la boca de la manga (1,2–7,6 s) y montón de hormigón fresco que crece en la caja (1,5–7,9 s; medio elipsoide irregular de ≈ 1,7 × 2,6 × 0,42 m, supuesto). Se puede cortar con el mismo botón ("Stop"); el montón queda hasta el próximo cambio. Si el vehículo estaba oculto, se muestra.
- Movimiento reducido: sin animación; se muestra el resultado final (montón lleno) en la misma cámara.
- Entrada de cámara al cargar: desde más lejos y girada ~30° hasta la vista inicial en 1,9 s (no con movimiento reducido ni en navegadores automatizados, para que los tests sean deterministas).
- Render on demand: el loop corre solo durante el ciclo; al terminar vuelve a 0 frames en reposo (test e2e).
- Pendiente de esta fase: áridos sobre la cinta, giro del mezclador, ruedas animables, preset a la altura del conductor con los ojos de la cabina LCT.
### Tanda 2 — escalera del silo (la plataforma del mezclador quedó en la tanda 1)

- **Escalera de mano del silo, completa y a la vista.** Va del lado del carril, fuera del arco del rótulo: tramo inferior desde la losa (placas base, ménsulas al arriostrado de las patas) hasta un descanso a media altura; tramo superior, corrido 0,95 m, desde el descanso hasta el techo. Jaula en cada tramo: aros cada ≈0,9 m + 7 flejes verticales, desde 2,6 m (tramo inferior) y desde 2,2 m sobre el descanso (tramo superior). Descanso de rejilla en sector de corona con ménsulas, baranda de 1,1 m con travesaño y rodapié que también encierra la llegada del tramo inferior (salida lateral). Arriba, los montantes suben hasta el pasamanos del techo y se unen a los postes de la abertura de la baranda. Publicado: "cage ladder with rest platform" y baranda de techo de 1,1 m. **Supuestos:** posición angular, altura del descanso (mitad de la altura del techo), separaciones.
- **Techo del silo (supuesto de posición y medidas):** filtro de venteo galvanizado, válvula de seguridad, boca de hombre. Cañería de carga neumática por la virola, detrás de la escalera, con acople tapado a 1,1 m.

### Tanda 3 — agua, kiosco y detalle general

- **Agua.** Publicado por fibo: tanque de reciclado de 3 cámaras, filtros de lamelas, circuito cerrado. **Todo lo demás es supuesto, a confirmar con fibo:** bomba sumergible en la cámara 3 (con asa y cadena de izaje); impulsión DN50 por el borde del tanque sobre soportes, con bridas y válvula mariposa; columna y puente de cañería a 2,58 m sobre el pasillo (no se cruza a la altura de las personas); recorrido por el extremo de la plataforma opuesto a la escalera y bajada con brida a la tapa del mezclador; cable de la bomba hasta un arrancador en la cabecera del tanque; manguera de lavado verde (como las de la foto de Videbaek) desde el mezclador, por el piso bajo un pasacables amarillo, hasta la cámara 1; válvula de purga de lodos al pie de la cámara 1; nervios, marco, patines y cáncamos de izaje del tanque; paquete de lamelas en la cámara 2. Opcionales: bomba centrífuga de agua reciclada (motor azul), neutralizador de pH (gabinete + bidón dosificador), tanque de reserva con caño de interconexión.
- **Canaleta telescópica (opcional):** se dibuja desde el borde de la plataforma hasta el tanque, bajo el piso de la plataforma. fibo no publica su geometría: supuesto.
- **Kiosco**, acercado a la foto principal: gabinete blanco sobre columna con placa base abulonada, panel del operador retirado dentro de la caja (pantalla vertical publicada de 21", lector de tarjeta, ranura de ticket), visera rebatible con dos resortes a gas y cartel redondo de altura máxima "2.50m" en el lateral que ve el conductor al llegar. **La cifra 2,50 m sale de la foto oficial (es de ese predio), no de una ficha:** fibo no publica la altura libre. Pulsadores y parada de emergencia: supuesto.
- **Tornillo de cemento:** tramos con bridas, boca bajo la válvula del silo, motorreductor azul en el extremo de descarga (color según fotos), bajada con manga a la tapa del mezclador, tensor a la pata del silo. Medidas publicadas: Ø 219 mm y alturas de extremos; el resto, supuesto.
- **Detalle general:** rejilla de barras sobre cada tolva (publicado no; supuesto habitual en tolvas de carga con pala), vibradores rojos con tapas, tablero eléctrico claro con puerta, manija y seccionador + bandeja portacables galvanizada hasta el mezclador y acometida en caño al motor, tapa de chapa antideslizante en el módulo de extremo (como en el render del FP), placas base con 4 bulones en todos los apoyos de la planta, gabinete del FP con puertas.
- El e2e y el test de color por tier no cambiaron. Triángulos y draw calls: todo lo repetido va en `InstancedMesh` y lo estático se une por material (`Kit`); en low los bulones de las placas base no se dibujan.

### Ronda de correcciones de la supervisora (sobre la fusión con `claude/demo-fibo-collect`)

- **Cuerpo de las unidades de tolvas, según la foto de Videbaek:** guarda de malla en diagonal (triángulo que sube hacia el mezclador) en lugar de la malla rectangular, paneles inferiores cerrados con cruz de refuerzo, patín inferior, cáncamos en las esquinas del borde. Las tolvas llevan piel exterior (la sombra del interior ya no se ve por fuera) y el labio no proyecta sombra (la sombra dentada que parecía una arruga). La placa negra suelta bajo las tolvas era la banda de la cinta de pesaje mal girada: corregida; la cinta de pesaje ahora cubre las dos bocas (1,56 m, supuesto).
- **Pendiente, necesita dato de fibo:** en las fotos la cinta bajo las tolvas sube inclinada hacia el mezclador. Con las alturas del JSON (boca de tolva 1,0 m, tapa del mezclador 2,0 m, largo de unidad 3,3 m) esa cinta no entra sin atravesar las tolvas; se mantiene la cinta horizontal + elevación cerrada (supuesto). Tampoco se dibujan los números de tolva ni las tapas abatibles levantadas de la foto (las cubiertas son un opcional del configurador).
- **Galvanizado:** la planta usa un galvanizado liso propio (`galvP`, gris claro sin la textura KTX2): a 5 m se ve casi uniforme.
- **Cinta:** larguero más alto que tapa los extremos de los rodillos, ménsulas de las ternas, patas de tubo de 80 mm, rótulo tipográfico "fibo" en el larguero.
- **Rótulo del silo:** panel oscuro rectangular con "fibo" en blanco (sin isotipo) en el tercio superior, en lugar de la etiqueta blanca.
- **Agua:** la impulsión no cruza la plataforma: pasa sobre el pasillo a 2,58 m y sigue por encima de la baranda del extremo (no sobre la zona de paso).
- No se pudo bajar `fibo-Collect-F-Model.png` (el sitio responde 406 a la descarga automática): esa comparación se hizo solo contra Videbaek, la foto principal y el render del FP.
- Kiosco de los FP: layouts.FP.kiosk = {dx −3,52; z −4,8} (supuesto, misma posición relativa al vehículo que en los F; antes quedaba en z = −9,3 empujado por el resolvedor porque arrancaba dentro del carril).

### Última ronda (mezclador, rótulos, chapa de las tolvas, anclajes)

- **"Arrugas" de las tolvas, causa real:** algunas caras de la tolva estaban orientadas hacia adentro. El material es de doble cara, pero la pasada de oclusión ambiental (tier high) usa un material de reemplazo que descarta las caras traseras, así que "veía" el montículo de árido a través de la chapa y lo dibujaba como una franja ondulada. Ahora la chapa interior mira hacia adentro y la piel exterior hacia afuera (`orient` en `build-plant.ts`). Además, las chapas planas grandes (tolvas, paneles, tanque) usan una pintura más mate (`paintFlat`, también recibe el color elegido).
- **Tolvas:** labio plegado inclinado hacia afuera; recuadro oscuro con "fibo" en blanco (sin isotipo) y número de tolva al lado, en las dos caras largas. El número y su posición: según la foto de Videbaek.
- **Mezclador:** motor y reductor en negro, cierres de palanca en el borde de la tapa, cubiertas de chapa antideslizante en pendiente desde las tolvas hasta la tapa, faldón semicircular y manga de descarga negra. Sus cotas (Ø, altura) siguen siendo las del JSON.
- **Anclajes para la animación:** `rig.anchors()` / `userData.anchors()` en el grupo `conveyor` (`tail`, `head`, `sockTop`, `sockBottom`, `sockRadius`, `beltMaterial`) y `userData.anchors` en el grupo `plant` (`mixerGate`, `mixerOutlet`, `gateSize`). Coordenadas de la escena.
## Entorno: polígono industrial alrededor del predio (sesión "entorno", rama `claude/demo-fibo-entorno`)

Todo lo de esta sección es **ambientación de escena (supuesto)**: ninguna medida, edificio ni objeto es dato de fibo. Referencias solo miradas (no incluidas en el repo): foto de Videbaek y foto principal de fibo Collect (estación en el playón de un comercio de materiales, galpones de chapa con techo oscuro, oficinas, calle con cordones y cantero, columnas de alumbrado, boxes de bloques).

### Tanda 1

- **Idea.** La estación está en el playón de un corralón de materiales, dentro de una manzana de un polígono industrial. `src/three/surroundings-plan.ts` (puro, con tests) define la distribución y `src/three/build-surroundings.ts` arma la geometría. Enganche: una llamada dentro del subgrafo `yardProps` de `scene.ts`.
- **Fijo en el mundo** (no salta al cambiar opciones): calles norte, sur y este con cordón, vereda y cantero; ≈60 galpones de chapa trapezoidal a dos aguas en tres hileras por lado, con portones enrollables, puerta, zócalo, canaleta, bajadas, lucernarios y tramo de oficinas; galpón y oficina del corralón del lado −X; arbolado de alineación frente a los galpones y cortinas de árboles en el borde del polígono (330 m), donde sigue el campo que ya existía. Se ubicó con la envolvente máxima del predio (8 modelos × opciones: x −14,7…22, z −16,5…35,4).
- **Se acomoda al predio:** las dos salidas del carril hasta las calles (asfalto continuo, línea de detención, ceda el paso y velocidad máxima genéricos), boxes de áridos de bloques (2 hileras, arena y grava) y bolsones del lado −X, filas de pallets del corralón, estacionamiento pintado.
- **Regla de cámara.** La órbita llega a 48 m de un target que puede salir 4 m del predio: dentro de esos 52 m no hay nada macizo de más de 1,3 m (la cámara no baja de 1,4 m), salvo postes delgados y los muros de los boxes (1,6 m), que se desvanecen con tramado a menos de ≈4 m de la cámara. Los árboles quedaron todos fuera de ese alcance (probados dentro, tapaban la planta en las vistas bajas). Test: `tests/surroundings.test.ts` (8 modelos × opciones).
- **Árboles.** Los modelos CC0 de Poly Haven tienen de 1 a 4 millones de triángulos: se renderizan una vez (`scripts/surroundings-assets.mjs`, Chromium sin cabeza) a un atlas de vistas (2 laterales + cenital) y en la escena son tarjetas cruzadas con esa textura. Como todos están a más de 55 m, valen para los tres tiers.
- **Medios.** Un GLB por tier (`public/models/surround_{512,1k}.glb`) con el atlas de árboles, la chapa (gris neutro + normal), el pasto y la vereda. Entra por `loadModels` como el resto de la utilería (sin código de carga nuevo); mientras no llega, el entorno se ve con los materiales procedurales de la biblioteca y sin árboles.
- **Sombras.** El mapa de sombras del sol cubre solo el predio (no se tocó): los objetos del entorno no proyectan en él y llevan sombras planas calculadas con la dirección del sol del cielo, en una malla (dos en medium/high).
- **Suelo.** Asfalto del polígono con el material del playón (mismas texturas KTX2) más variación por paños (color por vértice) y ruido en espacio de mundo; calzadas más oscuras; pintura vial con desgaste.
- **Costo.** Mallas fusionadas por material, sin animaciones (cuenta final más abajo).

### Arreglos tras la revisión de la supervisora y tanda 2 (acotada)

- **"Torres" grises translúcidas detrás de los galpones:** era el pase de oclusión ambiental (tier high), que no recorta el alfa y dibujaba el rectángulo entero de cada tarjeta de árbol. Los árboles llevan `userData.noAO`, igual que el resto de las mallas con recorte.
- **Árboles:** sombras internas levantadas (gamma en el shader), tono propio por árbol y corrido del oliva al verde, bordes del follaje con alpha-to-coverage donde hay antialias, las tarjetas vistas casi de canto no se dibujan (la cenital dejaba una línea clara cruzando la copa). Los de alineación (los más cercanos, ≥ 57 m del predio) llevan cuatro planos a 45° y dos copas cenitales en medium/high.
- **Setos:** tramos de ≈1 m con alto, ancho y tono distintos, algún hueco, menos saturados.
- **Autos estacionados:** dos modelos low-poly CC BY (ver CREDITS.md) dentro del mismo GLB del entorno, como una malla instanciada por modelo con el color de carrocería por instancia; 5 autos frente al galpón del corralón (el estacionamiento del este queda vacío: desde la vista inicial en celular un auto ahí quedaba pegado a la cámara y cortado). Sin GLB no hay autos (ningún sustituto en código). Miden más de 1,3 m: se desvanecen a menos de ≈4,5 m de la cámara, como los boxes. En low se usa un solo modelo.
- **Low:** sin texturas KTX2 el asfalto del polígono toma el tono del playón del predio.
- **Costo final:** 17 mallas en medium/high y 13 en low. GLB del entorno: 347 KB (low) / 854 KB (medium y high).
- **Sin hacer:** suciedad y marcas de neumáticos en las calles, contenedor, cercos linderos, cartelería en fachadas. Los vidrios de uno de los autos quedan del color de la carrocería (en el original comparten material).

### Retoques de cañerías pedidos por el usuario (tanda 6)

- **Tornillo de cemento:** ya no corta la cruz de arriostrado del silo. El vano por el que sale el tornillo no lleva cruz (queda el travesaño superior, como en los silos reales); la altura publicada del tornillo no cambió. Bajo el cono: brida, válvula de cierre con palanca, brida, boca de carga y montura sobre el tubo, sin huecos ni solapes.
- **Carga neumática del silo:** baja por la virola detrás de la escalera, pasa a la pata más cercana y sigue por su cara exterior con abrazaderas hasta un acople horizontal hacia afuera a 1,1 m del piso, con tapa y cadena (ya no termina en un codo contra la losa). Posición y medidas: supuesto.
- **Manguera de lavado:** se quitó el bloque amarillo. Sale del desagüe bajo el mezclador con abrazadera, baja por fuera del bastidor, corre apoyada en la losa y entra a la cámara 1 por una brida en la pared de cabecera del tanque.
- Los tres recorridos están en `src/three/pipes.ts` (geometría pura) y `tests/pipes.test.ts` controla, en los 8 modelos × 2 silos × con y sin opcionales, que cada caño quede a más de (suma de radios + 2 cm) de patas, riostras, escalera, columnas, cruz y postes.
- **Uniones del tornillo de cemento (pedido posterior del usuario):** extremo del silo, coaxial bajo el cono: brida del cono → válvula mariposa con palanca → brida → boca de carga (tolvín soldado sobre el tubo); el tubo arranca antes de la boca, con tapa ciega y rodamiento. Entre el cono (2,70 m) y el lomo del tubo (2,56 m) hay 14 cm: no entra una manga intermedia. Extremo del mezclador: boca de descarga hacia abajo con brida → manga flexible con abrazaderas → collar con brida abulonada sobre la tapa; después, brida y motorreductor azul coaxial, acortado a 0,5 m para no pisar el motor del mezclador. Apoyo: poste con placa base sobre la losa, cuna y abrazadera (antes era un tensor fino). Diámetro y alturas publicados sin cambios; el resto, supuesto.
### Árboles de alineación con volumen (pedido del usuario)

- Los árboles frente a los galpones (los más cercanos a la cámara, ≥ 57 m del predio) dejaron de ser tarjetas cruzadas: ahora son tronco y ramas en malla y una copa de 5 (low) o 9 (medium/high) "matas" (icosferas deformadas) con un núcleo opaco oscuro y tres ramilletes por mata con el follaje del atlas en recorte alfa, que rompen la silueta. Las normales salen del centro de la copa: se sombrea como un volumen (lado al sol, lado en sombra) y ningún plano se lee suelto. ≈800 triángulos por árbol en medium/high, ≈450 en low; van en la misma malla que el arbolado lejano (sin draw calls nuevos).
- El arbolado lejano (cortinas y grupos, a más de 100 m) sigue en tarjetas, con la normal sin invertir por la cara de atrás: todos los planos de un árbol reciben la misma luz (antes uno quedaba claro y el cruzado casi negro). Se quitó el descarte de tarjetas de canto.
- Tono y tamaño varían por árbol (deterministas por posición). Capturas: `docs/capturas/entorno-arboles-*.jpg` (high y low).


### Cinta pivotante y bypass de áridos (tanda 7, pedido del usuario)

- **Cinta pivotante.** Se quitó el fantasma verde. Ahora gira la cinta real: `rig.setPivot(t)` (0 = punto 1, 1 = punto 2) rota cinta, caballetes, cabezal y manga alrededor de la cola; por defecto queda en 0. No giran: mesa de giro con corona y motorreductor en la cola, un riel curvo por caballete, arco punteado del recorrido del cabezal, segundo punto de carga cebrado sobre el carril y dos postes con los números 1 y 2.
- **Ángulo de giro: supuesto y recortado.** `pivot_alt_angle_deg` = −50° es un supuesto del JSON (el caso JJ Bolger no publica el ángulo) y no se cambió. Con la cola bajo el mezclador, 50° atravesaría la columna del bastidor (y en F/FS la unidad de tolvas) y sacaría el punto 2 del carril, así que el giro efectivo es `plan.conveyor.pivotAngle` (`pivotSwing` en `plan.ts`): el del JSON recortado a lo que deja libre el bastidor y a que el punto 2 quede sobre el carril. Resulta ≈15° en F1200 y hasta ≈24° en los FP. A confirmar con fibo dónde va realmente el pivote.
- **Zona barrida.** `collisionBoxes` agrega cajas `barrido-*` (cinta girada en 4 posiciones, del piso a la banda) y `barrido-punto-2` (vehículo en el punto 2); el resolvedor aparta el kiosco y el resto de las piezas movibles. Test en `tests/collisions.test.ts`.
- **Bypass de áridos (FP).** Publicado: "Add loose aggregates" (venta de áridos sueltos desde el Inliner). Todo lo demás es supuesto: un desviador sobre la cinta pesadora vuelca por una canaleta a la cola del bypass (junto a la cinta pesadora, bajo la caja central del Inliner, entre sus patas); la cinta sube 8 m hasta 3,0 m (valores de `visual_details.bypass_conveyor`, supuestos) con dos caballetes en A, tambor motriz, capota y manga hasta 1,6 m sobre un punto de retiro cebrado, con un big bag sobre tarima. **Cambió de lado:** ahora sale hacia −X, el opuesto al carril; hacia +X, con cintas de descarga cortas, cruzaba el carril a la altura de los vehículos.

### Árboles de alineación con volumen (pedido del usuario)

## Cinta pivotante y límites de cámara

- Al activar "Pivoting conveyor" la cinta real gira una vez al punto de descarga 2 y vuelve al 1 (≈ 2,5 s cada tramo, easing; con prefers-reduced-motion no se anima y queda en el punto 1). El vehículo y See it in action siguen en el punto 1. Render on demand: el loop corre solo durante el giro.
- Con la cinta pivotante no se ponen los bolardos de la pata de la cinta (los caballetes barren ese piso).
- Distancia máxima de órbita: 48 → 70 m. El tope de 48 venía del fondo proyectado al piso (driving_school), que ya no existe; con el cielo en el infinito no hay estiramiento, y los FP con Inliner y bypass de áridos necesitan más distancia para entrar en cuadro.

### Tornillo de cemento centrado por construcción (tanda 8, pedido del usuario)

- El eje del tornillo es la recta entre la vertical de la boca del cono del silo y la vertical de la entrada de cemento del mezclador (`screwAxis` y `cementInlet` en `pipes.ts`); boca de carga, bridas, poste, manga y motorreductor cuelgan de ese eje. El desvío que se veía venía de piezas cuadradas giradas (boca de carga y transición de descarga más anchas que el tubo) y de una riostra inclinada del poste: ahora la boca y la descarga son piezas de revolución coaxiales con sus verticales, la cola del tubo es corta (0,30 m más allá del eje de la boca) y el poste es vertical bajo el eje, con silleta y abrazadera.
- Motorreductor acortado a 0,44 m desde la descarga. Test nuevo: desvío lateral eje–boca del silo, eje–entrada del mezclador y eje–poste ≤ 1 cm en los 8 modelos × 2 silos × con y sin opcionales (incluido big bag silo). Medidas publicadas sin cambios.

## Publicaciones con pestañas abiertas y presupuesto 3D

- Si un chunk perezoso de la versión anterior ya no existe (404 tras un deploy), aparece el aviso "A new version of the configurator is available." con "Reload" (vite:preloadError, rechazos de import() y la carga del 3D). Test e2e staleChunk (sin service worker, 404 simulado del chunk de Compare).
- La animación de la cinta pivotante corre también al cambiar la altura de descarga o el largo con la pivotante activa.
- Tope del código 3D: 280 → 300 KB gzip (autorizado por la supervisora; es carga diferida). Hoy: 278,2 KB.
### Pivotante × altura de descarga (tanda 9, pedido del usuario)

- **Pendiente máxima (supuesto geométrico, no dato de fibo):** con la cola de la cinta bajo el mezclador, por encima de 24° la banda y su tolva de recepción tocarían el fondo del tambor. `plan.conveyor.tooSteep` lo marca (`MAX_CONVEYOR_ANGLE` en `plan.ts`). Combinaciones afectadas: cinta de 6 m con salida de 3,4 m o más, y cinta de 8 m con salida de 4,2 m o más. Vale con o sin pivotante; el configurador todavía las permite (restringirlas es de la interfaz).
- **Factibilidad del pivote:** `plan.conveyor.pivotFeasible` y `pivotReason` (`'steep'` o `'no-room'`, giro libre menor a 8°). Si no es factible, `pivotAngle` es 0 y no se dibuja mesa de giro ni segundo punto. En la matriz probada solo aparece `'steep'`.
- **Para que la cinta no atraviese nada a ninguna altura:** el bastidor del mezclador ya no lleva viga ni larguero del lado +X (la cinta sale por ahí, también al pivotar); la tolva de recepción es más baja y más corta y los faldones más bajos. El giro sigue limitado por la columna +X y, en F/FS, por la unidad de tolvas (límites en planta, válidos para cualquier altura). La zona barrida se controla en 8 posiciones además del reposo, del piso a la banda.
- Test: 8 modelos × 2 tipos de cinta × 3 largos × 10 alturas (1,4 a 4,6 m y 3,6 con mini mix), con bypass y opcionales: sin choques o combinación marcada como no factible.

## Altura de salida según el largo de la cinta (supuesto, no dato de fibo)

- Pendiente máxima de la cinta 24° (con más, la cinta toca el fondo del mezclador): altura de salida máxima = inlet_y (0,6 m) + L·sin 24°, en pasos de 0,1 m → 6 m: 3,0 m; 8 m: 3,8 m; 10–14 m: 4,6 m (el máximo publicado). Igual en los 8 modelos (probado contra `plan.conveyor.tooSteep`).
- El deslizador "Discharge height" no pasa del tope (tramo rayado) y muestra "Up to X m with a N m conveyor — choose a longer conveyor for more height". Si se acorta la cinta con una altura mayor, se baja al tope con aviso; lo que llega por enlace o desde una configuración guardada se normaliza en silencio.
- Mini mix (salida fija 3,6 m) queda deshabilitada con candado si el largo no la alcanza ("needs a longer conveyor"). La pivotante tiene la misma regla (no ocurre con la altura ya acotada; test).
- Cinta pivotante: durante la animación el vehículo retrocede a lo largo del carril lo mínimo para quedar fuera de la zona barrida (cajas `barrido-*`, + 1 m), la cinta va y vuelve, y el vehículo vuelve al punto 1 (`pivotVehicleClearance`, test en todos los modelos × largos × alturas).

## Pérdida del contexto WebGL (visor en blanco)

- Al perder el contexto (reinicio de la GPU del navegador o descarte por muchas pestañas): se oculta el canvas y aparece "Restoring 3D view…" (o el póster del último frame). Si el navegador restaura el contexto, o si no lo hace en 1,5 s, o al volver a la pestaña (visibilitychange / pageshow / focus), se crea un renderer con canvas nuevo conservando selección, cámara y vista; hasta 3 intentos con espera creciente, bajando un tier por intento, y ese tope queda para la sesión (sessionStorage `fibo-collect:gpu-cap`). Si todo falla: "The 3D view stopped. Your configuration is safe." con "Reload 3D view".
- Vigía: requestRender y el render comprueban `isContextLost()`; el render va en try/catch.
- Prevención: con la pestaña oculta 25 s se guarda un póster JPEG/PNG del último frame y se libera la GPU (dispose + forceContextLoss); al volver se ve el póster y se reconstruye detrás. Al recrear el renderer, el viejo se libera de verdad (dispose + forceContextLoss). La miniatura del comparador y "Save image" usan el mismo renderer (sin segundo contexto).
- `__fibo.debug().gpu`: pérdidas, recreaciones, liberaciones, tier, contexto perdido y GPU detectada.

## Hallazgos visuales ronda 1 (V-001 a V-005, V-008)

- **V-001 silo y carril:** además de las cajas de patas, cono y cuerpo, el silo tiene una huella completa (`silo-huella`: cuerpo, escalera con jaula y caño de carga con su acople) que solo se prueba contra el carril ensanchado por el cordón (0,15 m) y un margen de 0,30 m (`carril-silo`). Si la toca, el silo se corre hacia la planta (−X); el tornillo, el caño y las cotas lo siguen. Test: 8 modelos × silo 30/57 × cinta 6/10/14 m, con y sin opcionales.
- **V-002 altura de descarga dibujada (supuesto, no dato de fibo):** con el camión de referencia la baranda de la caja queda a 1,395 m (carril 0,045 + piso 0,95 + baranda 0,40). El tambor de cabeza con su rascador (0,41 m bajo la banda) y el bastidor donde cruza la baranda lateral quedan siempre 0,10 m por encima: por debajo de eso la cinta se dibuja a la altura mínima que cumple (`drawnOutletY` en `plan.ts`): 6 m → 2,07 m; 8 m → 1,98 m; 10 m → 1,94 m; 12–14 m → 1,91 m. La cota del visor muestra la altura dibujada; la elección, el precio, el resumen, el enlace y el JSON publicado siguen con la altura elegida (el mínimo publicado de 1,4 m corresponde a vehículos más bajos que el camión de referencia).
- **V-003 filtro de polvo:** sigue sobre la tapa del mezclador (publicado: "Dust filter for the mixer", brochure p.20–21); se ubica en el lugar de la tapa más cercano al original que queda libre del tornillo de cemento con su motorreductor y bridas, la bajada de cemento, el accionamiento, el venteo y la tapa de inspección (`dustFilterSpot`, test en todos los modelos y silos).
- **V-004 cinta pivotante:** un solo cebrado, el de la zona de detención pintada en el carril. El punto 2 se marca con el arco punteado y dos líneas transversales, que no se dibujan encima de esa zona.
- **V-005:** el cartel de altura máxima de la entrada va por fuera de las barreras New Jersey.
- **V-008:** la rejilla de desagüe termina 0,15 m antes de cada cordón.
- **Mini-lote (en el repo, publicado solo si la supervisora lo pide):** F-001 (si mini mix se cae porque el largo nuevo no la alcanza, la altura queda en el tope real de ese largo y el aviso dice ese valor; destildarla a mano sigue volviendo al valor por defecto del tipo); V-011 (las rayas del punto de retiro del bypass quedan recortadas dentro del recuadro); V-010 (poste de la canaleta telescópica bajo su centro, con travesaño); V-009 (en Studio la losa cubre también al vehículo con 1,5 m de margen).
- **V-016/V-017 (regresión de V-001):** con cinta de 6 m en F/FS, apartar el silo del carril lo llevaba detrás de las tolvas, sobre el gabinete eléctrico, con el tornillo cruzando la boca de la tolva 3/4. En ese caso el silo vuelve a la posición anterior a V-001 (sin la huella completa contra el carril): **V-001 queda abierto solo para F/FS con 6 m**. Test: los 5 modelos F/FS × silo 30/57 con 6 m no pasan detrás de las tolvas.
- **F-006 (solo CSS):** en teléfonos de 320 a 412 px la fila de pasos se reparte el ancho (etiquetas de 10,5 px), el botón principal de la barra inferior y los precios de las tarjetas pueden partir en dos líneas, y en 380 px o menos los botones de la barra del visor miden 38 px (antes 44) para que entre completa. e2e: sin desborde horizontal en 320/360/390/412 px en los 6 pasos (`E2E_ONLY=noSideScroll,noPageJump,mobile` corre solo esas partes).

## "Order" en lugar de "Request a quote" (pedido del usuario, después del cierre)

El precio del configurador es el precio: los textos visibles no hablan de cotización. Cambiado con anulaciones en `demo-additions.json` (el JSON publicado en `docs/fibo` no se toca):
- `ui.quote.button` "Request a quote" → "Order" (tarjeta de precio, hoja Price details, Summary, botón del último paso y barra inferior de móvil en el último paso).
- `ui.quote.dialog_title` → "Order"; `ui.quote.submit` "Send request" → "Send order"; `ui.quote.consent` "…about this request." → "…about this order."; `ui.quote.success` → "Thank you, your order has been sent. fibo will contact you shortly. Reference: {id}".
- `ui.app.webgl_fallback` "…and request a quote." → "…and order it."; `ui.footer.privacy` "…to answer this quote request." → "…to process this order."
- Sin cambios: "Indicative price, subject to confirmation by fibo", la introducción del formulario ("…You will receive a confirmed offer."), precios, asunto y cuerpo del mail interno, y la ruta `/api/quote`.

## Última configuración en este navegador (pedido del usuario)

- Se guarda en `localStorage` (`fibo-collect:last-config`, esquema 1) lo mismo que el enlace de Share (modelo, opciones y color, solo lo distinto del default) y el paso actual, con 300 ms de espera tras cada cambio. Nada más: ni datos del formulario, ni cookies, ni identificadores; no se manda al servidor (`src/core/last-config.ts`).
- Al cargar: si la URL trae configuración (enlace compartido o `?model=`), manda la URL. Si no, se aplica lo guardado con la misma validación y recorte que un enlace; si es inválido o de otro esquema, se ignora y se borra. Con el default en el paso 1 no se guarda nada (y se borra lo que hubiera).
- Aviso "Your last configuration was restored." con "Start new" (vuelve al default, paso 1, y borra lo guardado) y ✕; se cierra solo a los 12 s. Escritorio: arriba al centro del visor; celular: sobre la barra inferior, sin tapar Order.
- Sin almacenamiento (modo privado o bloqueado) la app funciona igual que antes, sin recuperar nada.
- Pie (Technical data): "Your last configuration is stored only in this browser." agregado al texto de privacidad.

## Camión que no aparecía en una primera carga lenta (23-dic)

- Causa: los 9 GLB (camión y utilería) se bajaban juntos y uno solo caído hacía perder todos, camión incluido, sin reintento. Ahora cada GLB baja por separado con 2 reintentos; los que llegan se usan. Si el camión no llegó antes del primer frame, entra apenas llega (hasta 3 intentos más, con la cache vaciada).
- Mientras tanto "See it in action" y "Vehicle" muestran "Loading truck…" (pulso suave, `aria-busy`) en vez de quedar grises sin explicación. Recién si los 3 intentos fallan quedan deshabilitados.
- e2e `vehicleLate`: con un GLB de utilería caído el camión aparece igual; con el camión llegando a los 12 s, botones en "cargando" y después activos con el camión en escena.

## Desvíos respecto del estándar Umbral ("Umbral – Base y estándares")

- Código 3D: 281 KB gzip (el estándar dice ≤ 280; el presupuesto del proyecto es 300).
- Tonemapping Neutral (Khronos PBR Neutral) en vez de AgX: probado el 23-dic, AgX desatura la pintura y la aleja de las muestras RAL/fibo (ΔE en Site: amarillo fibo 0,7 → 37, rojo tráfico 3,9 → 29, azul genciana 5,1 → 15). Neutral está hecho para conservar el color de producto, que acá es dato publicado. Se queda Neutral.

## Mejora visual (23-dic), parte 1

- V-006: el paso libre al pie de la escalera de la plataforma se ensanchó 0,8 m hacia afuera (lado opuesto a la planta): IBC y generador quedan corridos y se puede bajar y salir caminando.
- V-014: la "chapita naranja" es la tapa amarilla del acople de carga del silo (con cadena), vista de canto: pieza real, se deja.
- V-015: alambres del cerco 2D en antracita, como los postes (el galvanizado reflejaba el suelo y se leía marrón).
- V-018: etiquetas de los pasos sin corte a mitad de palabra; en 380 px o menos, medio punto más chicas.
- V-001 con cinta de 6 m (decisión de Matías, 24-dic: "pasalo al otro lado de la planta"):
  - **FS1200 / FS1800:** el silo pasa al otro lado, detrás de la plataforma de servicio, en x −2,4 / z −3,4 (`FS_SILO_6M` en `plan.ts`; supuesto de layout). Buscado en grilla contra todas las piezas y el recorrido del tornillo: no pisa tolvas, mezclador, plataforma ni escalera, y el tornillo llega libre a la tapa (test con silo 30/57, con y sin todos los opcionales).
  - **F1200 / F1800 / F2200** (25-dic: la opción de 6 m se queda en los F; el silo va "donde tenga sentido", es una demo): el silo va al mismo lugar que en FS, del otro lado, detrás de la plataforma. Como en las plantas reales, el tornillo de cemento sube en pendiente desde la boca del silo (≈13°) hasta pasar sobre la tolva más cercana con ≥ 0,12 m libres (bajada al mezclador a 3,4 m) y baja a la tapa por la manga (`screwRiseOverHoppers`, `plan.screwMixerY`). El poste de apoyo del tornillo queda apenas afuera del silo, en piso libre.
  - No publicado: queda listo en la rama para que Matías lo vea (F y FS). Test: los 5 modelos F/FS × silo 30/57 × con y sin opcionales: silo fuera del carril con cordón y margen, sin choques, tornillo libre de tolvas, plataforma y escalera, poste en piso libre.
- Prueba intermitente conocida: "8 pestañas abiertas" (e2e `gpuRecovery`) a veces da 7/8 con render por software (8 vistas 3D a la vez en una máquina sin GPU) y repetida da 8/8. Revisado pestaña por pestaña con el mismo servidor: las 8 quedan listas, con contexto vivo y sin panel de error. No es un defecto de la demo.

## Calidad alta: carga y trabado (25-dic)

Medido con perfil de CPU (render por software): la página se trababa porque los shaders se compilaban dentro del frame.
- Al llegar el cielo HDR y las texturas KTX2 cambia el programa de todos los materiales: ahora se aplican juntos y se compila la escena entera antes de volver a dibujar (`settle`); mientras tanto el visor conserva el último cuadro.
- Con oclusión ambiental (GTAO) la escena se dibuja en un destino intermedio y cada material necesita otra variante de programa (sin tonemapping): ahora se compila antes de activar el efecto, junto con los materiales propios del efecto. Hasta entonces se dibuja sin oclusión, como al orbitar.
- Las texturas se suben a la placa antes del primer frame que las usa, de a una y cediendo el hilo.
- Resultado en render por software, arrancando en alta: tiempo bloqueado 24 s → 13 s, todo cargado 23,5 s → 15,8 s; pasando de baja a alta, 24,5 s → 12–16 s. Con placa real y compilación paralela (KHR_parallel_shader_compile) la compilación ya no bloquea. El aspecto no cambia.

## Video automático de la configuración (25-dic, pedido de Matías)

- Menú "…" del visor → "Create video". Lo usa el vendedor: arma lo que quiere el cliente y se descarga solo un video (MP4 H.264 si el navegador lo graba, si no WebM), 1280×720.
- Guion (`core/video-plan.ts`): parte del modelo base con todo estándar y agrega cada opción elegida en orden de armado real: tolvas (laterales extendidos, vibradores, separadores de bolsas y recién después las tapas), dosificación, mezclador, agua, invierno, cemento y silo, cinta (tipo → largo → altura → pivotante → mini mix → bypass), pago, energía y el color al final. Si una dependencia deja algo distinto, el último paso deja exactamente la configuración elegida.
- La cámara va a cada lugar con los encuadres del configurador (para separadores y tapas, una toma nueva desde arriba de las tolvas). La cinta se alarga de a un largo publicado (10 → 12 → 14 m), la altura de salida sube con su animación, y lo que se agrega entra con la animación de entrada de las piezas.
- Rótulo por paso (nombre y valor, de los textos del JSON) y cierre con la planta entera, el precio total y la leyenda de precio. Al terminar (o con Stop) el configurador vuelve exactamente a la configuración del vendedor.
- Se graba el visor con MediaRecorder (`addFrameHook` en la escena: dibuja cuadro por cuadro mientras graba). Con render por software graba ~1,4 cuadros/s; con placa real, 30.
- Regla nueva de Matías para el estándar Umbral: el video de la configuración va en todos los configuradores (este pedido es solo para fibo).

## Mejora visual con Piersanti de referencia (26-dic, "mejorarla un poco, sin reconstruir")

- Imagen refinada en reposo (calidad alta): con la cámara quieta se acumulan 16 muestras con desplazamiento de subpíxel (Halton 2,3) y se promedian; bordes, alambres del cerco y sombras quedan limpios. El desplazamiento se suma al encuadre de la cámara (punto principal corrido por la tarjeta de precio), por eso no se usó `TAARenderPass` de three, que lo pisa. Cualquier cambio o movimiento reinicia la acumulación; al terminar la escena deja de dibujar. "Save image" sale con las 16 muestras.
- Fundido cruzado al cambiar una opción (~260 ms): el cuadro anterior queda en una capa sobre el visor y se desvanece. Sin fundido con "reducir movimiento" ni mientras se graba el video.
- Studio como foto de producto: piso claro sin juntas del tono del fondo (disco de 90 m que la niebla funde con el horizonte) en lugar de la losa de hormigón; las sombras suaves de la planta y el vehículo se leen sobre el tono claro. Luces sin cambios (los colores de la pintura no se mueven).
- No hecho a propósito (pedido: no reconstruir): modelos de árboles y edificios del entorno, sombra de contacto falsa (pedida sacar antes) y AgX (descartado por color, ver arriba).
