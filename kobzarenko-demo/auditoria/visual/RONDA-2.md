# Auditoría visual 3D — Ronda 2

> **Estado: EN CURSO.** Este archivo se va completando por tandas. Lo que todavía no figura acá no está mirado.

Configurador Kobzarenko ATLANT TZP (7 modelos). Caja negra sobre el sitio publicado: solo mirar y reportar.

- **Sitio auditado:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=7963232be7`
- **Vara de calidad:** `https://piersanti-configurador.matiascolimodio.workers.dev` (solo se miró; no se envió ni se guardó nada).
- **Carpeta:** `/home/user/tragro/kobzarenko-demo/auditoria/visual/` — capturas de esta ronda en `capturas/r2/`, scripts en `scripts/r2/`.
- **Entorno:** Chromium sin interfaz, render por software (SwiftShader, sin GPU), una sola instancia por vez. Viewport 1440×900 salvo indicación; el lienzo 3D mide 1020×839 px en ese tamaño. Calidad `high` salvo indicación.
- **Formulario de pedido:** no se envió.

## Bitácora de avance

- [x] Sondeo del sitio y del gancho de pruebas (`scripts/r2/00-probe.mjs`, `00b-probe.mjs`).
- [x] Piersanti mirado (escenas Campo, Estudio, Ruta, secuencia y primeros planos): `capturas/r2/01-piersanti/`.
- [ ] 7 modelos × equipos traseros (`02-rear`).
- [ ] Secuencia "See it in action" (`03-action`).
- [ ] Órbitas y primeros planos de los 7 modelos (`04-orbit`).
- [ ] Opciones con geometría propia (`05-options`).
- [ ] Encuadre en 3 tamaños (`06-framing`).
- [ ] Calidades, Studio, cotas, PNG, celular (`07-modes`).
- [ ] Comprobación de V-001 a V-018.

## Notas de avance (borrador; se ordena al final)

### Piersanti (vara) — mirado
- Hojas: `capturas/r2/01-piersanti/_sheet-campo.jpg`, `_sheet-varios.jpg` y sueltas `p-00-inicio.jpg`, `p-escena-Ruta.jpg`.
- La máquina llena el visor (en la vista inicial ocupa ~70 % del ancho del lienzo), con densidad mecánica alta (dientes del molinete, taco de las cubiertas modelado, escaleras, mangueras, cabina con interior), Estudio blanco con sombra suave, Campo con cultivo en pie y franja cosechada, tres escenas (Estudio / Campo / Ruta) y tablero en vivo durante "Ver cosechando" (velocidad, ha/h, t/h).

### Equipos traseros — mirados TZP-22, 27, 27-3, 35, 35-3 (hojas `capturas/r2/02-rear/_sheet-<modelo>-*.jpg` y detalle `_det-TZP-27-*.jpg`)
- `collisions()` vacío en las 21 combinaciones registradas hasta acá (`02-rear/log.jsonl`).
- Cintas (clamp y reloader): ahora con celosía inferior, dos cilindros y tensores a los postes de la tolva → V-002 arreglado.
- Discos: las luces pasaron a la tapa trasera de la capota; discos con cubo y paletas sobre brazos → V-004 (luces) arreglado; accionamiento a revisar de cerca.
- Sinfín: tolva trasera, tubo, tensor y soporte → V-012 mejorado.
- A revisar de cerca: cajas de transmisión del esparcidor a la altura del paragolpes (tapan la barra roja y quedan como lo más saliente y bajo de la cola); cara inferior de las cintas totalmente negra vista de atrás.
- TZP-39 y TZP-46 también mirados (`_sheet-TZP-39-*.jpg`, `_sheet-TZP-46-*.jpg`): los 35 pares modelo × equipo vistos de costado, de atrás y en dos tres cuartos. Sin piezas flotando ni cruces a la vista.

### Secuencia "See it in action" — TZP-39 con los 6 equipos (hojas `capturas/r2/03-action/_sheet-39-*.jpg`)
- Cuatro tomas del sitio: vista general → cola de cerca (apertura) → cenital (pared y piso empujando) → descarga → vuelta a la general. Cartel: "Opening the rear gate" / "Stage 1: front wall and floor push the load" / "Stage 2: front wall pushes to the rear" / "Front wall and floor return" / "Unloading complete". `collisions()` = 0 en todos los cuadros.
- Portón: la pila nace donde cae el chorro (t=3) y queda al final → V-006 arreglado.
- Esparcidor y discos: queda una mancha esparcida en el piso hasta el final (`_sheet-39-spreader-fan.jpg`, t=21,3) → V-001 arreglado. La compuerta guillotina sube y baja → V-005 arreglado ("rear gate").
- Terrones: siguen siendo poliedros facetados, algunos de ~0,4–0,6 m de cerca y unos pocos por delante de la capota, al costado de la caja (`_sheet-39-spreader-close.jpg`, t=3 a 4,5) → V-007 sigue.
- Sinfín y cargador de remolacha: aparece un camión volcador que recibe la carga; la caja del camión se va llenando.
- HALLAZGO (encuadre de la secuencia): en la toma de descarga de los esparcidores el remolque queda chico y medio tapado por la tarjeta de precio; en la toma final con cinta la pila queda cortada contra el borde derecho y bajo el botón Compare; con el cargador el camión queda cortado a la derecha; con esparcidor la franja esparcida no entra en la toma final.

### Avance: secuencia arrancada desde las cámaras propias del sitio (03b)
- Hojas: `capturas/r2/03b-action-clean/_sheet-overview-39.jpg`, `_sheet-overview-otros.jpg`, `_sheet-step1.jpg`, `_sheet-real-39-spreader.jpg`.
- Toma final (vuelve a la vista de partida): desde Overview y desde la cámara del paso 1 el encuadre es correcto con portón y cintas (pila entera a la vista). Los recortes que había visto en 03 eran artefacto de mi lote: NO son hallazgo.
- Queda firme: (a) toma 3 con esparcidores: remolque chico arriba a la izquierda, medio tapado por la tarjeta de precio (39, 22; rodillos y discos); (b) con sinfín, el camión se para del lado de la cámara y en la toma final tapa medio remolque (TZP-39, TZP-46) o casi todo (TZP-22); (c) con esparcidor, en la vista final Overview no se ve la franja esparcida (queda detrás del remolque / fuera de cuadro).
- Corrida con clic real en `#action-btn` (39 esparcidor): arranca, cambia a Stop, HUD por etapas, termina en "Unloading complete" y el botón pasa a "Play again".
