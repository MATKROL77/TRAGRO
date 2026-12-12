# Auditoría visual 3D — Ronda 3

- **URL (caja negra):** https://piersanti-configurador.matiascolimodio.workers.dev/?v=c7b2a75&q=high
- **Build:** chunk `index-BSoDsecu.js` (anotado en cada línea de `ronda3/capturas.jsonl`)
- **Fecha:** 12/12/2026
- **Entorno:** Chromium headless con render por software (SwiftShader)
- **Alcance:** re-auditoría completa con las mismas cámaras que las rondas 1 y 2. Repetí todas las secciones (A, B, B2, B3, C, D, E, F, G, H, X, Y, Z): órbitas, anchos, opciones, acople, cosechadora, z-fighting, escenas con la cenital de Campo, encuadres en 3 tamaños, calidad y contraste.
- **Volumen:** 260 capturas (`ronda3/capturas/`) y 14 láminas (`ronda3/laminas/`).
- **Para repetir:**
  ```bash
  cd scripts
  V=c7b2a75 RONDA=ronda3 node run.cjs <SECCIÓN>
  ```
- **Cambio en mis cámaras:** corregí la toma `Z1-*-hueco-mascara`, que en las rondas 1 y 2 quedaba dentro de la cosechadora. Ahora está dentro del hueco del acople: `pos [0.4,1.5,-1.7] → tgt [0,1,0.1]`. Muestra la boca trasera del cabezal con el preembocador.

## Resumen

**No hay BLOQUEANTES.** Las tres correcciones pedidas se ven en pantalla. Quedan abiertos dos puntos BAJA: uno depende del dato del cliente y el otro es una nota de producto.

| Id | Estado en la ronda 3 |
|---|---|
| V-013, suciedad en bandas | **Corregido** |
| V-004, cosechadora de maqueta | **Corregido** (baja a nota menor) |
| V-014, hilera o paja picada | **Corregido** |
| V-015, Schumacher no se ve de frente | **Aceptado** (justificación real) |
| V-009, máscaras por marca | **Abierto BAJA**: pendiente del cliente (SUPUESTOS.md 16c) |
| V-001 … V-012 de rondas anteriores | Sin regresiones |

## (a) Verificación de los cambios

### V-013 — Suciedad de la cosechadora: **corregido**

Ya no hay bandas diagonales en los paneles altos ni en el embocador. Queda un polvo suave abajo, que no se nota a distancia de órbita.

- Comparé con la ronda 2 en `B1-def40-cos-alto-180`, `B1-def40-cos-bajo-000`, `D1-*-detalle-acople`, `Z1-*-acople-arriba`, `Z2-multiacople`, `G-390x844-belts` y `Z3-campo-hilera-paja`.
- En la trasera (`Z3-campo-hilera-paja`), las vetas verticales que se veían en la ronda 2 desaparecieron.

### V-004 — Cosechadora de maqueta: **corregido, queda una nota menor**

Se ven:
- dos tonos de chapa, con zócalo y chasis grises;
- calcos amarillos sin texto;
- bocas de combustible y urea (`D3-*-ruedas-piso`);
- guardabarros delanteros;
- faros de techo y espejos con gran angular;
- extensiones de tolva.

Capturas: `B1-*`, `D3-*`, `E-cabina-*`.

Ahora se lee como una cosechadora genérica creíble. Como nota menor, sin severidad: los volúmenes grandes siguen muy limpios y lisos para una máquina "en uso".

### V-014 — Hilera o paja picada: **corregido**

Detrás de la cosechadora hay una capa de paja picada clara, esparcida en todo el ancho, y ya no hay hilera.

- Captura: `Z3-campo-hilera-paja`, `pos [4,6,-12] → tgt [0,0.3,-7]`, comparada con la misma toma de la ronda 2.
- Es coherente con una máquina con picador y esparcidor.

### V-015 — Schumacher: **aceptado**

Sin evidencia en contra en los renders oficiales. Las cifras son iguales a las de la ronda 2:

| Vista | Diferencia Schumacher vs cardán |
|---|---|
| Frente bajo | 0,0 % |
| Izquierda | 0,76 % |
| Derecha | 0,74 % |

La caja gris arriba atrás se distingue desde los costados (`Y-knifeDrive-*`).

### V-009 — Máscaras: **abierto BAJA, pendiente del cliente**

Las mismas cifras que en la ronda 2:

| Comparación con Case IH | Diferencia |
|---|---|
| New Holland | 0,00 % (interfaz CNH compartida) |
| Deere, Claas, MF | 0,4–0,9 % |
| Vassalli | 3–7 % |

Capturas: `D1-*-detalle-acople`, `D1-*-acople-lat`, `D1-*-boca-alt`, `Z1-*-hueco-lat`.

## (b) Contraste en Estudio (mismas cámaras)

| | Media | Desvío | Mín–máx | Percentil 1 |
|---|---:|---:|---|---:|
| Ronda 1 | 186–190 | 24–35 | 31–243 | 63–79 |
| Ronda 2 | 215–223 | 41–56 | 0–255 | 30–47 |
| **Ronda 3** | 215–222 | **41–56** | 0–255 | 30–47 |
| Renders oficiales | 231–238 | 48–57 | 0–255 | 38–48 |

Capturas medidas: `A02-frente`, `A01-diagonal`, `B2-todo-on-bajo-045`, `X4-frente` y `X4-diagonal`.

## (c) Control de regresiones

Comparé píxel a píxel las 112 capturas sin cosechadora contra la ronda 2: secciones A, B2, B3, C2, X2, X3, X4 e Y. La diferencia máxima es del 2,8 % (`B2-todo-on-alto-090/135`), atribuible a ruido de sombra y antialiasing; a la vista son iguales. Las únicas tomas que cambian mucho son las que incluyen la cosechadora (`E-cabina-*`, `E-mascara-*`, 14–28 %), que es lo que se modificó.

## (d) Verificado sin defectos

- **Cabezal:**
  - los 6 anchos (`C1-*`);
  - las 3 órbitas (`B1-*`, `B2-*`, `B3-*`);
  - escudos y logo;
  - puntera abridora en V;
  - cuchilla vertical;
  - palpadores del sensor de altura;
  - disco de leva;
  - sinfín;
  - ruedas de apoyo según el ancho;
  - espalda con cardanes cortos.
- **Sin fantasma:** no hay fantasma ni marcas en el piso con la cosechadora oculta (`X1-*`, `C1-*-top`).
- **Sin z-fighting:** ninguno en los 5 pares a 2 cm (`E-*`).
- **Acople:**
  - vista lateral dentro del hueco, con la boca y los rodillos del embocador;
  - máscara y preembocador desde el hueco (`Z1-*-hueco-mascara`, la nueva cámara);
  - cardán alineado (`Z2-*`).
- **Campo:**
  - el molinete gira;
  - manojos acostados que avanzan sobre las lonas entre tomas a 1,5 s (`Z3-campo-lonas-cenital-0/1`);
  - corte limpio;
  - árboles con volumen;
  - paja picada detrás de la máquina.
- **Ruta:** carro, ruedas y cotas (15,18 / 2,19 / 3,15 m) (`F3-*`).
- **Encuadres:** las 6 cámaras en 1440×900, 1024×768 y 390×844 muestran lo que dicen. La tarjeta de precio se pliega en las vistas de detalle a 1024 px (`G-*`).
- **Calidad:** `q=low` frente a `q=high` (`H-*`).

## (e) Matriz de cobertura

| # | Tema | Capturas | Lámina (`ronda3/laminas/`) | No cubierto |
|---|---|---:|---|---|
| 1 | Fidelidad | 25 | L1 | — |
| 2 | Órbitas, anchos, opciones | 48 + 18 + 28 + 12 | L2, L3, L4, L4b | — |
| 3 | Acople | 24 (D1) + 25 (Z1) + 3 (Z2) | L5, L11 | Altura de la boca frente al preembocador: solo a ojo, alineadas |
| 4 | Cosechadora | 10 + 16 de órbita | L6, L2 | — |
| 5 | Interpenetraciones / z-fighting | 10 + 7 | L7, L10 | — |
| 6 | Escenas (con la cenital de Campo) | 21 + 5 (Z3) | L8, L11 | — |
| 7 | Encuadres | 18 | L9 | — |
| 8 | Calidad y contraste | 6 + 5 medidas | L10 | `q=medium` |
