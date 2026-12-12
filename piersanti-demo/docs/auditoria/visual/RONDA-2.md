# Auditoría visual 3D — Ronda 2

- **URL auditada (caja negra):** https://piersanti-configurador.matiascolimodio.workers.dev/?v=56bde5a&q=high
- **Build:** chunk `index-Tb2A6W--.js`. Está anotado en cada línea de `ronda2/capturas.jsonl`.
- **Fecha:** 11 y 12/12/2026. Chromium headless con SwiftShader.
- **Alcance:** re-auditoría completa. Repetí las secciones A…Y con las mismas cámaras que en la ronda 1 y agregué la sección Z:
  - cámaras de acople por fuera de la cosechadora;
  - multiacople y cardanes laterales;
  - cenitales de Campo sobre la línea de corte y las lonas;
  - vista trasera para la hilera de paja.
- **Material:** 260 capturas en `ronda2/capturas/` y 14 láminas en `ronda2/laminas/`.
- **Cómo repetir:**

  ```bash
  cd piersanti-demo/docs/auditoria/visual/scripts
  V=56bde5a RONDA=ronda2 node run.cjs <SECCIÓN>
  ```

  Secciones: A, B, B2, B3, C, D, E, F, G, H, X, Y, Z o Z3. Corré una por vez, con un solo navegador.
- **Corte por tiempo:** la tanda larga se cortó por el límite de tiempo dentro de la sección Z, después de Z1 y del multiacople. Las tomas que faltaban (cardanes laterales y Campo cenital) las repetí aparte en la sección `Z3`.
- **Mi error de encuadre:** la toma `Z1-*-hueco-mascara` (`pos [0.6,1.2,-6] → tgt [0,1,0.2]`) quedó otra vez dentro de la cosechadora separada. No la uso como evidencia. La máscara del cabezal se ve en `Z1-*-hueco-lat`.

## Resumen

No hay hallazgos **BLOQUEANTES**.

| Estado | Hallazgos |
|---|---|
| Corregidos | V-001, V-002, V-003, V-005, V-006, V-007, V-008, V-010, V-011 |
| Mejorado, abierto | V-004 |
| Abiertos por decisión o falta de dato | V-009 |
| Aceptado | V-012 |
| Nuevos | V-013 (MEDIA), V-014 (BAJA), V-015 (BAJA) |

## (a) Verificación de lo corregido

En cada caso comparé con la ronda 1 usando las mismas cámaras. Las capturas de la ronda 1 están en `capturas/` y las de la ronda 2, en `ronda2/capturas/`.

| Id | Estado | Evidencia |
|---|---|---|
| V-001 cosechadora fantasma | **Corregido** | `X1-piso-cenital-cos-off`, `X1-piso-rasante-cos-off`, `C1-*-top`, `A01-diagonal`, `A09-preembocador`: no quedan siluetas ni rectángulos en el piso. Con la cosechadora visible, la sombra sigue bien (`X1-*-cos-on`). |
| V-002 estudio lavado | **Corregido** | Ver la tabla de contraste debajo. Ahora hay negros y blancos plenos, y el molinete se recorta bien contra el fondo (`B2-*`, `B3-*`). |
| V-003 puntera abridora | **Corregido** | `C2-dividers-opener-0/1`: una chapa vertical y otra diagonal forman una V sobre la nariz, como en el render oficial. Las chapas siguen algo más angostas que en el render. |
| V-005 opciones sin diferencia visible | **Corregido** | Ver el detalle debajo de esta tabla. |
| V-006 cámara del acople y tarjeta de precio | **Corregido** | `Z1-*-hueco-lat`, `D1-*-detalle-acople`, `G-*-coupling`: vista de costado dentro del hueco; se ven la máscara del cabezal, la boca del embocador con sus rodillos y el cardán. A 1024×768 la tarjeta de precio se pliega en Acople y Lonas (`G-1024x768-coupling`, `G-1024x768-belts`). |
| V-007 Campo, lonas | **Corregido** | `Z3-campo-cenital-0/1` y `Z3-campo-lonas-cenital-0/1` (`pos [-3.5,5,2.8] → tgt [-3.5,0.2,1.2]`): manojos acostados sobre las lonas, que cambian de lugar entre las tomas a 1,5 s, y cultivo en pie solo por delante de la barra. Detalle menor: los manojos parecen haces de varillas rectas iguales. |
| V-008 espalda | **Corregido** | `A03-espalda`, `A10-espalda-centro`, `A12-rueda-apoyo`, `X4-espalda`, `X2-rueda-*`: montantes y largueros, cardanes cortos inclinados y ruedas de apoyo en los extremos, detrás de los escudos. Frente al render "espalda", el bastidor sigue algo más bajo y liviano, pero ya se lee como la máquina real. |
| V-010 árboles planos | **Corregido** | `F1-campo-ground-t*`, `F2-campo-general`: árboles con volumen. |
| V-011 piezas translúcidas | **Corregido** | `C2-crossAuger-on-1`, `X3-preembocador-cenital`: espiras y tambor opacos. |

**Contraste en Estudio (V-002), mismas cámaras:**

| | Luminancia media | Desvío estándar | Mínimo y máximo | Percentil 1 |
|---|---:|---:|---|---:|
| Ronda 1 | 186–190 | 24–35 | 31–243 | 63–79 |
| Ronda 2 | 215–223 | **41–56** | **0–255** | 30–47 |
| Renders oficiales | 231–238 | 48–57 | 0–255 | 38–48 |

Capturas medidas en la ronda 2: `A02-frente`, `A01-diagonal`, `B2-todo-on-bajo-045`, `X4-frente`, `X4-diagonal`.

**Detalle de V-005 (opciones sin diferencia visible):**
- **Sensor de altura:** aparecen los palpadores amarillos curvos bajo la barra, como en el render del sensor (`C2-heightSensor-on-0/1`, `Y-heightSensor-on-*`).
- **Molinete a levas:** tiene un disco de leva negro en el extremo (`C2-reel-cam-0`).
- **Schumacher:** se reconoce por la caja o motor gris arriba atrás, en el extremo, en lugar del cardán amarillo (`Y-knifeDrive-schumacher-izq/der`). La diferencia es chica: 0,7 % de los píxeles y solo desde los costados; desde el frente no se nota (0,0 %).

## (b) Hallazgos abiertos y nuevos

### MEDIA

**V-013 (nuevo) — La "suciedad procedural" de la cosechadora se ve como trazos diagonales marrones, no como barro.**
- **Pasos:** configuración por defecto con la cosechadora. Cámaras:
  - órbita `B1-def40-cos-alto-180` (`pos [0,8,-21.5] → tgt [0,1,-1.5]`);
  - `B1-def40-cos-bajo-000` (`pos [0,1.6,18.5] → tgt [0,1,-1.5]`).
- **Esperado:** suciedad concentrada abajo (ruedas, zócalos, embocador) y salpicada.
- **Obtenido:** bandas beige y marrones anchas, en diagonal, sobre paneles altos limpios: trasera, laterales del motor y todo el embocador. Parecen un camuflaje o una textura estirada.
- **Reproducido en:** `B1-*` (16 vistas), `D1-*-detalle-acople`, `Z1-*-acople-arriba`, `Z2-multiacople`, `G-390x844-belts`, `G-1440x900-coupling`, `F2-campo-rastrojo-atras`, `Z3-campo-hilera-paja`.
- Es lo que más le quita realismo a la cosechadora en esta versión.

**V-004 — Cosechadora (mejorada, sigue abierta).**
- Ahora tiene paneles, rejillas, pasarela, luces y trasera nueva (`D3-*`, `E-cabina-*`, `B1-*`).
- Sigue viéndose más limpia y geométrica que una máquina real. Los grandes volúmenes blancos siguen lisos, y la suciedad agregada empeora la lectura (ver V-013).
- Bajaría a BAJA una vez resuelto V-013.

### BAJA

**V-009 — Las máscaras de las marcas se distinguen muy poco.**
- **New Holland es idéntica a Case IH** (0,00 % de píxeles distintos), algo coherente con la interfaz CNH compartida.
- Deere, Claas y MF difieren de Case IH solo un 0,3–0,9 % del cuadro en las tres cámaras de acople. La ronda 1 dio cifras similares, así que el refuerzo de rebordes y ganchos casi no se nota desde esas cámaras.
- Vassalli se distingue más (3–6 %).
- **Capturas:** `D1-*-detalle-acople`, `D1-*-acople-lat`, `D1-*-boca-alt` y `Z1-*-hueco-lat`.
- Sigue abierto hasta tener el dato del cliente.

**V-014 (nuevo) — No se ve hilera de paja detrás de la cosechadora.**
- **Captura:** `Z3-campo-hilera-paja` (`pos [4,6,-12] → tgt [0,0.3,-7]`).
- Detrás de la máquina solo hay rastrojo uniforme. Si la escena representa paja picada y desparramada, es coherente. El pedido original mencionaba una "hilera de paja", así que conviene decidir cuál de las dos se quiere mostrar.
- Confirmado también en `F2-campo-rastrojo-atras`.

**V-015 (nuevo) — Schumacher solo se distingue desde los costados.**
- Desde el frente bajo (`Y-knifeDrive-*-frente-bajo`) la diferencia es 0,0 %.
- Para quien mira la cámara "De frente", elegir Schumacher no cambia nada.
- Podría mejorar con un acercamiento automático a la zona al cambiar esa opción.

### Aceptados, sin evidencia en contra

- **V-012, rótulo DF21xx en el brazo del molinete:** se acepta por la foto real del DF2145. Ninguno de los 10 renders oficiales lo muestra, pero los renders no son la máquina de serie, así que no lo cuento como evidencia en contra.
- **Pulmón de las ruedas de apoyo:** no encontré evidencia en contra en los renders. El render "diagonal" muestra la rueda en el extremo y el render "espalda" no muestra ruedas. Nota: el archivo que me llegó como "ruedas de apoyo" (id 1PGH…) muestra en realidad el mando trasero con cardanes amarillos, no ruedas.
- **Case IH = New Holland:** coherente con la interfaz CNH compartida.

## (c) Verificado sin defectos en la ronda 2

- **Anchos:** los 6 anchos se ven en las vistas 3/4, Superior y de extremo (`C1-*`); no queda el fantasma en las vistas superiores.
- **Órbitas:** las 8 posiciones × 2 alturas de las tres configuraciones (`B1-*`, `B2-*`, `B3-*`) no muestran piezas flotando ni interpenetraciones a la vista.
- **z-fighting:** ninguno en los 5 pares a 2 cm (`E-*`).
- **Encuadres** en 1440×900, 1024×768 y 390×844 (`G-*`): las 6 cámaras muestran lo que dicen sus nombres y la interfaz no tapa la máquina.
- **Ruta** (`F3-*`): carro, ruedas en la calzada y cotas (15,18 / 2,19 / 3,15 m) correctas.
- **Campo:**
  - el molinete gira;
  - corte limpio, con cultivo en pie solo por delante;
  - el cultivo no atraviesa la cosechadora en las tomas laterales (`F2-campo-cos-lado`).
- **Escudos y logo** legibles en los dos lados.
- **Calidad:** `q=low` quita las sombras y mantiene la geometría (`H-*`).
- **Acople:** el cardán y la caja de mando de la cosechadora quedan alineados con la toma del cabezal. Se ven en `Z2-multiacople` y `Z2-cardan-lateral-der/izq`, pero desde esas dos últimas cámaras la rueda delantera tapa parte de la vista.

## (d) Matriz de cobertura

| # | Tema | Capturas | Lámina (`ronda2/laminas/`) | No cubierto |
|---|---|---:|---|---|
| 1 | Fidelidad | 25 | L1 | — |
| 2 | Órbitas, anchos y opciones | 48 + 18 + 28 + 12 | L2, L3, L4, L4b | — |
| 3 | Acople | 24 (D1, 6 marcas) + 20 (Z1, 5 marcas; New Holland quedó fuera por ser igual a Case IH) + 4 | L5, L11 | `Z1-*-hueco-mascara` quedó dentro de la cosechadora (error mío). La altura de la boca del embocador frente al preembocador se juzga solo a ojo en `Z1-*-hueco-lat`: alineadas, sin medición. |
| 4 | Cosechadora | 10 + 16 de órbita | L6, L2 | — |
| 5 | Interpenetraciones y z-fighting | 10 + 7 | L7, L10 | — |
| 6 | Escenas | 21 + 7 (Z3) | L8, L11 | — |
| 7 | Encuadres | 18 | L9 | — |
| 8 | Calidad | 6 | L10 | `q=medium` |
