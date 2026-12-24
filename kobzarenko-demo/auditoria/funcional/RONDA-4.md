# Auditoría funcional · Ronda 4 (confirmación) · Configurador ATLANT TZP (Kobzarenko)

- Versión auditada: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a9d46d984e`
- Fecha: 24 de diciembre de 2026 (UTC)
- Método: caja negra, clics, teclado y toques reales (Playwright, Chromium sin interfaz, render por software). `window.__kz` solo para preparar estado y leer. **Sin envíos reales del pedido**: ningún POST salió. Una instancia de navegador a la vez; no quedó ninguna mía abierta.

## 1. Resultado

**Los ocho puntos de la lista quedan confirmados.** 1.803 verificaciones en 9 corridas, cada punto reproducido al menos 2 veces. Aparece un solo detalle nuevo, cosmético y de severidad BAJA (F-301).

## 2. Estado de cada punto

| Punto | Estado | Evidencia |
|---|---|---|
| F-201 · Qué corta la secuencia | **CONFIRMADO** | Tecla D, botón Dimensions y Rotate automatically ya no la cortan (2 de 2 cada uno; el tiempo sigue avanzando y llega al final). Tecla T, botón Tractor y cambio de calidad sí la cortan, con el anuncio «Sequence stopped.» (2 de 2), como está decidido. Con la secuencia en marcha las cotas (L 11.60 m, W 2.70 m, H 3.57 m, Body 9.60 m) se ven dentro del visor, sin encimarse entre sí ni con la leyenda. El giro automático toma la cámara: encendido durante la secuencia, la cámara pasa a girar sola; sigue girando al terminar y se detiene al apagar el interruptor. `capturas/r4/f201-tecla-D-en-marcha.png`, `f201-boton-Dimensions-en-marcha.png`, `giro-durante-fin-p1.png`. |
| F-202 · Puntos encimados en celular | **CONFIRMADO** | En 568×320, 320×568, 360×740 y 390×844 (2 pasadas) se ven los 5 puntos; la menor distancia entre centros es 49, 49, 50 y 54 px. Cada punto mide 44 px, recibe el toque en su centro y abre su propia ficha (20 de 20 por pasada). `capturas/r4/f202-puntos-568x320.png` y los otros tres tamaños. |
| F-203 · Pista sobre la barra de carga | **CONFIRMADO** | Con el módulo 3D demorado 6 s, en 18–20 muestras por carga la pista no apareció nunca; texto, barra y porcentaje quedan a la vista (10 cargas: 1366×800, 390×844 y 1440×900 en primera visita). Con la escena lista aparece; sin tocar nada se va sola a los ~5 s (4,8–5,1 s) y con el primer arrastre se va en 0,3 s. `capturas/r4/f203-cargando-1366x800-solo-p1.png`, `f203-pista-1366x800-solo-p1.png`, `f203-cargando-390x844-solo-p1.png`. |
| F-204 / P-041 · Cinco puntos en la vista inicial | **CONFIRMADO** | En los 7 modelos, en escritorio (1440×900) y en celular (390×844), 2 pasadas: se ven los 5 puntos dentro del visor y el de la unidad trasera queda sobre el canto trasero del lateral. Distancia mínima entre centros: 117–147 px en escritorio y 49–56 px en celular. Desde la cámara Rear unit el punto cae sobre la unidad (28 de 28). `capturas/r4/f204-vista-inicial-escritorio-TZP-22.png`, `f204-vista-inicial-celular-TZP-46.png`, `f204-desde-atras-escritorio-TZP-39.png`. |
| P-040 · Ficha de un punto en celular | **CONFIRMADO** | En los 4 tamaños y los 5 puntos (2 pasadas): la ficha queda al pie del visor (8 px sobre su borde inferior), entera dentro de la pantalla, sin desplazamiento interno, y tapa como mucho el 20 % del alto del equipo (0–1 % en casi todos los casos). Cierra con su botón. `capturas/r4/p040-ficha-320x568-floor.png`, `p040-ficha-568x320-rear_unit.png`. |
| P-033 · Línea de cifras en celular | **CONFIRMADO** | En 320×568, 360×740, 390×844 y 568×320, con compuerta, esparcidor, cinta y sinfín (2 pasadas), la leyenda muestra la línea de cifras completa, sin cortarse y sin tapar el botón Stop. En 568×320 queda un detalle cosmético: ver F-301. `capturas/r4/p033-leyenda-320x568-beet_clamp.png`, `p033-leyenda-390x844-beet_clamp.png`. |
| Sinfín · Toma de llegada y vuelta | **CONFIRMADO** | TZP-22 y TZP-46, escritorio y celular, 2 pasadas cada uno: al terminar, la cámara queda del costado opuesto al camión (el remolque adelante, el camión detrás); ninguna cámara de la lista queda marcada; «Play again» arranca desde el principio; Stop (pasada 1) y Escape (pasada 2) cortan, devuelven la cámara exactamente a la vista de partida y vuelven a marcar Overview. `capturas/r4/sinfin-TZP-22-escritorio-fin-1.png`, `sinfin-TZP-46-celular-fin-1.png`, `sinfin-TZP-22-escritorio-tras-cortar.png`. |
| Alrededor de los arreglos | **CONFIRMADO** | **Teclado:** Tab recorre los 5 puntos en orden; Enter y Espacio abren la ficha con el foco adentro; Escape la cierra, devuelve el foco al punto y deja los puntos encendidos; el foco se ve (5 puntos, 2 pasadas). **Atajo H:** prende y apaga, y el botón acompaña; al escribir en nombre, email o mensaje del pedido las teclas se escriben y no disparan atajos. **Menú `···` en celular:** en los 4 tamaños abre dentro del visor, sin desplazamiento, con las 6 opciones de 44 px tocables; los interruptores Key features y Rotate automatically prenden y apagan. **Precios:** 50 combinaciones al azar, 902 verificaciones, 0 diferencias contra el oráculo. `capturas/r4/teclado-ficha-rear_unit.png`, `menu-mas-320x568.png`. |

## 3. Hallazgo nuevo

### F-301 · BAJA (visual) · En 568×320 el texto de la leyenda se sale del recuadro por la derecha

- URL: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a9d46d984e&model=TZP-39` · 568×320 táctil (celular apaisado).
- Pasos: tocar «See it in action» y mirar la leyenda.
- Esperado: el texto y los cuatro guiones de avance quedan dentro del recuadro oscuro, con margen.
- Obtenido: el contenido mide 8 px más que el recuadro. El título llega al borde sin margen y el último guion de avance queda fuera del fondo oscuro. Todo se lee y nada sale del visor. 8 de 8 (compuerta, esparcidor, cinta y sinfín, 2 pasadas). En 320×568, 360×740 y 390×844 no pasa.
- Captura: `capturas/r4/p033-leyenda-568x320-tailgate.png`, `p033-leyenda-568x320-reloading_auger.png`.

## 4. Observaciones (no son hallazgos)

- **Escape con la secuencia ya terminada no hace nada** (8 de 8): el estado queda en «Play again» y, con sinfín, la cámara sigue del costado opuesto. Se vuelve a la vista de partida eligiendo Overview en Cameras (probado, 3 de 3) o con «Play again» y Stop. No lo cuento como defecto porque lo decidido habla de cortar una secuencia en marcha.
- **Los controles de Productivity son deslizadores**, no campos de texto: con el foco en uno, H, D, T, A y los números actúan igual que con el foco en un botón. La tecla R no reinicia (se mantiene lo de F-108).
- Si el giro automático ya estaba encendido antes de dar «See it in action», la secuencia usa sus propias tomas y el giro se reanuda al terminar.

## 5. Corridas

| Corrida | Verificaciones | Fallas | Qué son las fallas |
|---|---|---|---|
| `10-confirmacion-f201` | 45 | 2 | De tiempo: bajo render por software mi clic en el menú tardó unos 9 s y la secuencia terminó antes de la segunda medición. Repetido en `11-giro` y `12-giro-antes`. |
| `33-cargando` | 70 | 0 | |
| `10-confirmacion-puntos` | 404 | 0 | |
| `10-confirmacion-sinfin` | 80 | 4 | Escape con la secuencia terminada (observación). |
| `10-confirmacion-teclado,menu` | 93 | 1 | En la pasada 2 el Tab arrancó desde el punto «floor» y recorrió los tres que seguían; la pasada 1 recorrió los cinco. |
| `12-giro-antes` | 30 | 4 | Escape con la secuencia terminada (observación). |
| `13-fin-y-leyenda` | 111 | 43 | 8 son F-301; 3 son la observación de Escape; 32 por medir contra el botón Compare, que durante la secuencia está oculto. |
| `14-atajos-campos` | 68 | 20 | Mi guion trató los deslizadores de Productivity como campos de texto. |
| `100-aleatorio-a` | 902 | 0 | |
| **Total** | **1.803** | | |

## 6. Cierre

**0 pendientes de la lista.** Queda solo F-301 (BAJA, visual), nuevo y cosmético.

No se probó en esta ronda: envíos reales del pedido (excluidos a propósito), dispositivos reales y GPU real.

## 7. Archivos

- Informe: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/RONDA-4.md`
- Guiones: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/scripts/r4-*.mjs` y `r4-cola.sh`
- Resultados: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r4/`
- Capturas (119): `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r4/`
