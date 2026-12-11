# Brief v2 del demo fibo Collect: realismo y UX/UI

Pedido del usuario después de probar la demo: **funciona, pero tiene que verse muchísimo más realista** (vehículo, planta y entorno) **y la interfaz tiene que ser de alta calidad**, tomando como referencia el configurador de semirremolques de este mismo repo. Este brief reemplaza los límites del brief anterior solo donde lo dice de forma explícita; todo lo demás sigue vigente (JSON como fuente única, textos en inglés desde el JSON, aviso "Indicative price, subject to confirmation by fibo" siempre visible junto al total, noindex, solo el Worker `fibo-collect-demo`, código solo en `fibo-demo/`).

## Referencia obligatoria

- Público: https://configurador-semirremolques.matiascolimodio.workers.dev (miralo en desktop 1440×900 y en celular con Playwright antes de empezar).
- Código (solo lectura; portá las ideas a TS sin React):
  - UI: `src/ui/ViewerToolbar.tsx`, `PriceHead.tsx`, `OptionGroup.tsx`, `primitives.tsx`, `StepsPanel.tsx`, `MobileBar.tsx`, `TypeIcon.tsx`, `modals/CompareModal.tsx`, `modals/SummaryModal.tsx`, `modals/ShareModal.tsx`, `styles.css`.
  - 3D: `src/three/Exterior.tsx`, `outdoor.ts`, `parts/wheels.ts`, `parts/tractor.ts`, `kit/vertexAO.ts`, `ktx.ts`, `hdrWorker.ts`, `buildWorker.ts`, `src/render-kit/materials/patch.ts` (suciedad y desgaste de cantos), `src/render-kit/refine/accumulator.ts`, `src/render-kit/README.md`.
  - Assets CC0 ya convertidos: `public/assets/hdri/` (cielo `sky_1k.hdr`, `sky_4k.jpg`, `sky_info.json` con la dirección del sol), `public/assets/tex/*.ktx2` (asfalto, grava, galvanizado, pasto…), transcoder en `public/basis/`. Origen y licencias en `CREDITS.md` y `scripts/assets/`. Copialos a `fibo-demo/public/assets/` y sumá sus créditos.

## Lo que marcó el usuario (cada punto tiene que quedar resuelto)

1. El desplegable de "Inliner configuration" es un `<select>` nativo: feo. Nada de selects nativos.
2. Los tildes de las opciones (checkbox) son pobres.
3. El precio no va abajo del panel: va como en el configurador de semis (tarjeta flotante sobre el visor), con el detalle a pedido.
4. Las vistas de cámara y los toggles (cotas, vehículo, rotación, calidad) van en una barra flotante sobre el visor, como en semis. No en una fila debajo del canvas.
5. La escalera de la plataforma del mezclador (FP) "no lleva a ningún lado".
6. La camioneta no es realista.
7. No hay comparación entre modelos.
8. La calle y el entorno son "muy geométricos": un rectángulo de asfalto flotando. Tiene que parecer un predio real.
9. En general, planta, vehículo y entorno tienen que verse mucho más reales.

## A. UX/UI (copiar la estructura del configurador de semis, con la marca fibo)

1. **Tarjeta de precio flotante**, arriba a la izquierda del visor (como `PriceHead`):
   - rótulo "Indicative price" + monto con número animado + flecha para plegar;
   - debajo del monto, siempre visible (también plegada): "Indicative price, subject to confirmation by fibo";
   - 3 datos clave del modelo: mixer (L), output (m³/h), aggregate storage (m³);
   - botones "Summary" y "Request a quote";
   - "Price details" abre el desglose (popover en desktop, hoja inferior en celular): líneas con costo, "Included: …", términos.
   - Se elimina la caja de precio del pie del panel.
   - Celular: barra inferior fija con precio, aviso y botón principal (Next / Request a quote); tocar el precio abre el desglose.
2. **Barra flotante del visor**, abajo al centro (como `ViewerToolbar`): Cameras (popover con los presets), escena (Site / Studio), cotas, vehículo, menú "···" (rotación automática, calidad gráfica), captura PNG y pantalla completa del visor. Entra siempre en una fila y se compacta por escalones. En celular flota sobre el canvas. Pastilla de ayuda "Drag to rotate · Scroll or pinch to zoom" hasta la primera interacción.
3. **Botón flotante "Compare"** (abajo a la derecha del visor, como en semis) y **modal de comparación**: los 8 modelos en columnas (en celular, scroll horizontal con la primera columna fija). Filas: tolvas o cajas, almacenamiento de áridos, mezclador, producción, W × H × L, peso, potencia, superficie mínima, precio base "from". Resalta el modelo actual y las diferencias; cada columna tiene "Select this model". Todo sale del JSON, con el estado (publicado / estimado) donde corresponda.
4. **Panel por pasos** (como `StepsPanel`): pestañas "Configure" / "Technical data"; pasos numerados 1 Model · 2 Aggregates · 3 Mixing & water · 4 Cement & conveyor · 5 Payment & power · 6 Finish; título y bajada por paso; pie con "Previous" / "Next" (en el último, "Request a quote"). Al cambiar de paso, la cámara va al preset que corresponde.
5. **Controles propios** (accesibles: roles, teclado, foco visible, ≥ 44 px):
   - select → tarjetas de opción (radio) con título, detalle y chip de precio ("+€9,000", "Included", "−€11,000"). El Inliner: grilla de tarjetas con cajas × volumen, capacidad total y precio;
   - boolean → fila-tarjeta completa clickeable con tilde propio animado (SVG, relleno verde fibo, trazo que se dibuja), descripción y chip de precio a la derecha; estado elegido con borde y fondo suave;
   - quantity → pastilla con − / + grandes, valor y precio unitario;
   - range → pista propia con relleno, marcas y valor en burbuja;
   - color → muestras grandes con anillo de selección y nombre;
   - deshabilitado → se explica en la misma tarjeta, sin badges sueltos.
   - Tarjetas de modelo con ícono lineal por familia (como `TypeIcon`) y "from €…".
6. **Technical data**: tabla de la configuración actual (medidas, pesos, potencia, superficie mínima, capacidades) con el estado de cada dato.
7. **Summary** en modal (desglose, Copy, Request a quote) y **Share**: la configuración viaja en la URL y se puede copiar el link.
8. **Terminación**: tokens de diseño, espaciado de 8 px, radios 12–14 en tarjetas, sombras suaves, transiciones de 150–200 ms, pantalla de carga con marca y progreso, íconos SVG propios de trazo fino. Colores y tipografía de fibo como hasta ahora.

## B. Realismo 3D

Se levanta la regla "sin imágenes raster / todo procedural con CanvasTexture": ahora se usan HDRI y texturas PBR CC0 en KTX2, por niveles.

1. **Luz y cielo.** Escena por defecto "Site": cielo real (HDRI) como fondo y como entorno, sol direccional alineado con el del HDRI (`sky_info.json`), sombras suaves, AgX. Escena "Studio" como alternativa neutra (la actual, mejorada).
2. **Predio.** Nada de losa rectangular flotando:
   - piso continuo hasta el horizonte con bruma;
   - playón de hormigón bajo la planta con juntas, manchas de agua y huellas;
   - carril drive-thru como calle real: entra y sale del predio (no termina en un rectángulo), cordones, banquina de pasto, demarcación gastada, flechas y "fibo Collect" pintado en el asfalto, zona de detención bajo la salida, rejilla de desagüe;
   - cerco perimetral de paneles de malla con postes y portón; muro de bloques de hormigón encastrables detrás de la planta;
   - 2 mástiles con banderas fibo, poste con reflector, bolardos que protegen el kiosco y la pata de la cinta, cartel de altura máxima y cartel de advertencia, IBC con jaula;
   - fondo lejano simple (naves industriales y línea de árboles) para cortar el horizonte.
3. **Planta** (así se ve en las fotos oficiales; modelar estos detalles):
   - tolvas de chapa plegada con pestaña superior, nervios verticales, compuertas dosificadoras, placa con número (1–4) y placa negra con el globo fibo, vibradores, rejilla superior;
   - bastidor de tubo cuadrado con placas base y anclajes, riostras, guardas de malla con marco;
   - mezclador de plato con tapa por sectores, tapa de inspección con manija, motor y reductor, compuerta de descarga, canaleta hacia la cinta, cañerías de agua, mangueras de aditivos, bandejas de cables;
   - gabinete de control gris claro con puerta, pantalla, botones y parada de emergencia;
   - **plataforma de servicio**: piso de chapa antideslizante, baranda con pasamanos, travesaño intermedio y zócalo, cerrada salvo en la boca de la escalera; escalera con zancas y peldaños que llega al piso sobre placas base; la plataforma tiene que dar acceso a la tapa del mezclador y al gabinete. Revisar las 3 familias;
   - cinta: bastidor con guardas laterales galvanizadas, rodillos, tambor motriz con motor, capota negra de descarga con manga, rascador, pata en A galvanizada con placa base, cilindro hidráulico;
   - silo: virolas con costuras, logo fibo grande, baranda superior, filtro, válvula de alivio, caño de carga hasta el piso con acople, escalera con jaula y descansos, patas con riostras y placas, cono, válvula mariposa, tornillo con motor y bridas;
   - kiosco como el real: capota grande de chapa plegada que cubre el panel por arriba y por los lados, panel con pantalla vertical de 21" mostrando una interfaz (textura propia), lector de tarjeta, parada de emergencia, sobre poste galvanizado;
   - tanque de reciclaje: 3 cámaras con agua creíble, bomba, cañerías;
   - áridos en las tolvas con relieve.
4. **Materiales.** Pintura semibrillante (barniz en el nivel alto), galvanizado, goma, hormigón, asfalto y grava con texturas PBR; suciedad por altura y desgaste de cantos (portar `patch.ts`); oclusión por vértice precalculada en worker para niveles bajos (portar `vertexAO.ts`) y oclusión en pantalla en el nivel alto.
5. **Vehículo.** Reemplazar la pickup por lo que muestra fibo en su foto principal: **camión liviano de 3,5 t con caja volcadora de barandas de aluminio**, cabina blanca. Antes, buscar un modelo CC0 utilizable (API de Poly Haven: `https://api.polyhaven.com/assets?t=models`; solo CC0, nada con licencia dudosa). Si no hay, hacerlo por código con este nivel:
   - cabina con superficies curvas por secciones (no un perfil extruido), juntas de puertas, parabrisas y ventanillas de vidrio con reflejo, interior oscuro con asientos y volante, faros y luces traseras con lente, parrilla, paragolpes, espejos, limpiaparabrisas, manijas;
   - ruedas reales (portar la idea de `parts/wheels.ts`): cubierta con dibujo y flanco, llanta de acero con agujeros, maza, guardabarros;
   - chasis con largueros, caja con tablas de perfil de aluminio, bisagras y cabecera;
   - la salida de la cinta cae centrada sobre la caja, con despeje real.
6. **"See it in action"** (como "Ver en acción" en semis): botón en la barra que corre un ciclo corto: áridos a la cinta pesadora, mezclador girando, cinta en marcha y hormigón cayendo en la caja del camión hasta formar un montón. Se corta con movimiento reducido.
7. **Cámara.** Entrada corta al cargar (salvo movimiento reducido), preset a la altura del conductor desde el carril, y límites para no meterse bajo el piso ni adentro de las piezas.

## C. Rendimiento (sigue siendo requisito duro)

- El shell sigue siendo instantáneo y el 3D se carga aparte.
- Carga progresiva: primero geometría con materiales lisos (escena visible en < 3,5 s en un celular medio) y después HDRI y texturas con fundido, sin tirones (subidas en momentos ociosos).
- Presupuestos nuevos (gzip o tamaño de transferencia):
  - JS inicial ≤ 60 KB; código 3D total ≤ 280 KB;
  - assets: nivel bajo (celular) ≤ 2,5 MB; nivel alto (PC) ≤ 8 MB;
  - texturas por nivel: 512 px (low), 1024 (medium), 2048 (high);
  - triángulos: ≤ 150 mil (low), ≤ 600 mil (high); draw calls ≤ 150.
- El service worker precachea después del primer render, sin bloquear, y solo las variantes del nivel activo.
- Sigue valiendo: render a demanda (0 frames en reposo), cola de render ≤ 1 s, cambios de opción sin tareas de JS > 50 ms (armar geometría en worker si hace falta), niveles automáticos con histéresis, selector manual, recuperación de contexto.

## D. Forma de trabajo

Fases, cada una con commit, push, deploy e informe corto con capturas de desktop y celular:

1. UX/UI completa (A).
2. Luz, cielo, predio y materiales (B1, B2, B4).
3. Detalle de planta y plataformas (B3).
4. Vehículo (B5).
5. "See it in action", cámara, rendimiento y pulido (B6, B7, C).

En cada fase:

- `npm run verificar` en verde, con el e2e actualizado a la interfaz nueva.
- Autocrítica con capturas: poné tu captura al lado de la del configurador de semis y preguntate si parece del mismo nivel. Si no, seguí antes de informar.
- Nada puede atravesar otra pieza ni quedar flotando; escaleras y barandas llevan a algún lugar.
- Lo que no esté en el JSON ni en la investigación se agrega a `demo-additions.json` como supuesto visual y se anota en `NOTAS.md`.
