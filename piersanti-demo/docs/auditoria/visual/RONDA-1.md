# Auditoría visual 3D — Ronda 1

- **Qué:** configurador 3D de la plataforma draper Piersanti DF2100 acoplada a una cosechadora genérica.
- **URL auditada (caja negra):** https://piersanti-configurador.matiascolimodio.workers.dev/?v=cf3f2b4 (con `&q=high` salvo donde se indica).
- **Build:** chunk `index-pCp_t2XF.js` (anotado en cada registro de `capturas.jsonl`).
- **Fecha:** 11/12/2026. **Navegador:** Chromium headless con render por software (SwiftShader). En este entorno la calidad automática elige `low`, así que forcé `?q=high` para juzgar el aspecto de producto.
- **Referencia:** 10 renders oficiales de Piersanti (Drive). Los bajé fuera del repo por el copyright y **no se incluyen** acá: las comparaciones se describen con palabras.
- **Método:** estado y cámara por `window.__sp`; interfaz oculta con CSS; captura del lienzo `.viewer` (1320×1022 con viewport 1920×1080). Desactivé el acercamiento automático y, en mi sesión, la amortiguación y la rotación automática por inactividad (si no, la cámara se mueve entre tomas). **Cada captura tiene su posición y objetivo de cámara en `capturas.jsonl`**, para poder repetirla. Scripts: `scripts/lib.cjs`, `scripts/run.cjs` (secciones A…Y).
- **Coordenadas:** X lateral, Y arriba, Z adelante. El cabezal ocupa z ∈ [0; 2,8] y la cosechadora z < 0.

## (a) Matriz de cobertura

| # | Tema | Qué se miró | Capturas | Lámina | No cubierto / por qué |
|---|------|-------------|---------:|--------|------------------------|
| 1 | Fidelidad con los renders oficiales | DF2140 sin cosechadora: diagonal, frente y espalda en ángulos parecidos a los renders; escudos, molinete, barra, lonas, preembocador, espalda, ruedas de apoyo, patines, logo. Repetición en una página nueva (sufijo `-r2`) | 22 + 3 (X4) | L1 | Mis primeros encuadres de "diagonal/frente/espalda" quedaron cerrados; los rehíce en X4 |
| 2 | Por ancho y por opción | 6 anchos × (3/4 General, Superior, extremo); órbita de 8 ángulos × 2 alturas con la configuración por defecto + cosechadora, con todo activado y con todo desactivado (35 pies); primeros planos de molinete (3), punteras (3), sinfín, sensor de altura, mando de cuchilla y ruedas de apoyo | 18 + 48 + 28 | L2, L3, L4 | El sensor de altura y el mando Schumacher no aparecen en mis cámaras (ver V-005) |
| 3 | Acople | 6 marcas × (cámara "Detalle del acople", lateral, boca), cardán lateral y multiacople | 24 + 3 | L5 | Las cámaras manuales "acople-atras", "multiacople" y "cardán izq." quedaron **dentro** de la cosechadora (error mío de encuadre): no sirven como evidencia. La altura de la boca del embocador frente al preembocador no se pudo medir |
| 4 | Cosechadora | Con 30 y 45 pies: trasera, lateral, 3/4, ruedas contra el piso, tolva y sinfín de descarga | 10 | L6 | — |
| 5 | Interpenetraciones, z-fighting, sombras | 5 pares a 2 cm (escudo, espalda, lona, máscara, cabina); cosechadora oculta (cenital y rasante); rueda de apoyo con el cardán (3 vistas) | 10 + 7 | L7, L10 | — |
| 6 | Escenas | Campo: 6 cuadros cada 1,5 s (cámara de la escena) + 6 primeros planos en pares a 1,5 s; Ruta: 3/4, lateral, superior | 18 + 3 | L8 | La hilera de paja no se ve en mis tomas traseras. Campo tarda ~1 min por cuadro en SwiftShader |
| 7 | Encuadres | 6 cámaras × 1440×900, 1024×768 y 390×844, con la interfaz visible | 18 | L9 | — |
| 8 | Calidad | `?q=low` frente a `?q=high` con 3 cámaras iguales; materiales; contraste medido sobre el histograma | 6 | L10 | `?q=medium` no se miró |

**Total: ~227 capturas JPG (calidad 80) en `capturas/`.**

## (b) Hallazgos

No encontré ningún **BLOQUEANTE**. Todos los hallazgos se reprodujeron al menos 2 veces (en otra cámara, en otro ancho o en una página nueva). Salvo que se indique otra cosa: build `index-pCp_t2XF.js`, `?q=high`, escena Estudio, DF2140, opciones por defecto.

### Severidad MEDIA

**V-001 — La cosechadora "oculta" sigue dibujada como un fantasma translúcido.**
- **Pasos:** `toggle('showTractor')` para ocultar la cosechadora. Cámaras: Superior, `pos [0.01,22,-4] → tgt [0,0,-4]` y `pos [-12,6.5,3] → tgt [0,0.5,1.2]`.
- **Esperado:** la cosechadora no aparece, ni ella ni su sombra.
- **Obtenido:** aparece una silueta gris semitransparente (ruedas, cabina, embocador). Desde una cámara baja se ve como rectángulos oscuros que flotan sobre el piso, detrás del cabezal.
- **Reproducido** en los 6 anchos.
- **Capturas:** `X1-piso-cenital-cos-off.jpg` (comparar con `X1-piso-cenital-cos-on.jpg`), `C1-df2130-top.jpg` … `C1-df2145-top.jpg`, `A01-diagonal.jpg` / `A01-diagonal-r2.jpg`, `X4-espalda.jpg`, `A09-preembocador.jpg`.
- Si el fantasma es intencional (como referencia de posición), no se entiende como tal: parece un error de render.

**V-002 — La escena Estudio se ve lavada: tiene mucho menos contraste que un render de producto.**
- **Pasos:** tomas `A02-frente`, `A01-diagonal`, `B2-todo-on-bajo-045`.
- **Esperado:** el contraste de los renders oficiales, con negros y sombras profundas y la pintura gris medio.
- **Obtenido:**

  | | Luminancia media | Desvío estándar | Mínimo | Percentil 1 |
  |---|---:|---:|---:|---:|
  | Capturas de la app | 186–190 | 24–35 | 31–42 (sin negro) | 63–79 |
  | Renders oficiales | 231–238 | 48–57 | 0 | 38–48 |

- A la vista, la pintura queda casi blanca y el molinete se funde con el fondo gris claro (`B2-*`, `B3-*`). No parece un render de producto.

**V-003 — La puntera abridora no se parece a la real.**
- **Pasos:** `select('dividers','opener')`. Cámaras `pos [-7.5,1.3,5.5] → tgt [-6.2,0.4,2.6]` y `pos [-8.5,1,2.6] → tgt [-6.2,0.5,2.4]`.
- **Esperado (render oficial "puntera abridora"):** dos chapas anchas y planas que forman una V abierta sobre una nariz.
- **Obtenido:** una varilla inclinada con la punta amarilla, más una chapa: el ancho y la forma no coinciden.
- **Capturas:** `C2-dividers-opener-0.jpg`, `C2-dividers-opener-1.jpg`.
- En cambio, la cuchilla vertical (`C2-dividers-verticalKnife-*`) sí corresponde razonablemente al render oficial.

**V-004 — La cosechadora parece una maqueta, no una máquina real.**
- **Pasos:** órbita `B1-*`; `D3-df2130-*` y `D3-df2145-*`.
- **Esperado:** una cosechadora genérica pero creíble: chapas con pliegues, rejillas y paneles, sombras de contacto y suciedad.
- **Obtenido:** volúmenes blancos lisos con pocas líneas, la trasera es un bloque gris y la iluminación es plana (ver `B1-def40-cos-alto-135.jpg` y `D3-df2145-cos-trasera.jpg`).
- Las proporciones con 30 y 45 pies son razonables, las ruedas apoyan en el piso (`D3-*-ruedas-piso`) y no tiene marcas ni colores de marca (bien).

**V-006 — "Detalle del acople" (estudio) no muestra la boca del embocador, y la tarjeta de precio tapa la escena.**
- **Pasos:** cámara `coupling` a 1440×900 y a 1024×768 (`G-1440x900-coupling.jpg`, `G-1024x768-coupling.jpg`) y en el lienzo completo (`D1-*-detalle-acople.jpg`).
- **Obtenido:**
  - La cosechadora separada 2,6 m queda cortada en el borde derecho o inferior. De ella se ve solo un costado del embocador y su cardán amarillo con la caja negra, flotando en el aire.
  - No se ve de frente la máscara del cabezal contra la boca del embocador, así que el acople no se entiende.
  - A 1024×768 la tarjeta de precio, arriba a la izquierda, tapa ~¼ del lienzo y parte del cabezal. Pasa lo mismo con "Detalle de las lonas" (`G-1024x768-belts.jpg`).

**V-007 — Campo: no se ve cultivo cortado sobre las lonas, y hay espigas en pie dentro de la plataforma (plausible).**
- **Pasos:** `setScene('field')`. Cámara `pos [3,4,4.5] → tgt [2.2,0.4,1.2]`, dos tomas a 1,5 s (`F2-campo-lonas.jpg`, `F2-campo-lonas-b.jpg`). También `F2-campo-molinete*.jpg`.
- **Esperado:** el material cortado se ve viajar sobre las lonas hacia el centro, con la barra de corte limpia detrás.
- **Obtenido:**
  - Entre los listones del molinete aparecen espigas a la altura de las lonas, que parecen en pie dentro de la bandeja.
  - No se distingue un flujo de material hacia el centro. El molinete sí gira entre las dos tomas.
- **Veredicto: PLAUSIBLE.** Hace falta una cámara cenital en Campo para confirmarlo.

**V-008 — La espalda del cabezal está simplificada frente al render oficial.**
- **Pasos:** `X4-espalda.jpg` `pos [-10,3.4,-10.5] → tgt [0.5,0.5,1.4]`, `A10-espalda-centro.jpg`, `A11-espalda-izq-cardan.jpg`.
- **Esperado (render "espalda"):**
  - Bastidor trasero alto, con montantes y largueros.
  - Cardanes amarillos cortos e inclinados que suben hacia el mando del molinete y la caja central.
  - Ruedas de apoyo en los extremos, detrás de los escudos.
- **Obtenido:**
  - Pared trasera baja y lisa, con dos cardanes amarillos largos y horizontales a lo largo de todo el tubo.
  - Un resorte negro de dos bulbos sobre cada rueda de apoyo, que no aparece en los renders.
  - Las ruedas de apoyo quedan hacia adentro (x ≈ ±5,3 m en 40 pies), no en el extremo.

### Severidad BAJA

**V-005 — Opciones sin diferencia visible.**
- **Molinete a levas frente a orbital:** la diferencia de píxeles es del 2–4 % en las mismas cámaras (`C2-reel-orbital-0/1` frente a `C2-reel-cam-0/1`); a simple vista son iguales. "A levas con púas de acero" difiere en un 5 % (púas más claras).
- **Mando Schumacher frente a cardán y sensor de altura activado frente a desactivado:** 0,0 % de diferencia en las cámaras del extremo izquierdo y de la barra de corte (`C2-knifeDrive-*`, `C2-heightSensor-*`). Sección Y, sin cosechadora, con la opción activada y desactivada: vista frontal baja `pos [0,1.2,9] → tgt [0,0.4,1.5]`, izquierda `pos [-9.5,2.2,3.5] → tgt [-5,0.5,1.2]` y derecha `pos [9.5,2.2,3.5] → tgt [5,0.5,1.2]`. **Schumacher: 0,0 % en las tres vistas.** Sensor de altura: 0,0 / 0,1 / 0,09 % (unos pocos píxeles lejanos). Capturas `Y-*.jpg`, lámina `L4b-sensor-schumacher.jpg`.
- Para un configurador, una opción que se cobra y no se ve es un problema de producto.

**V-009 — Las máscaras de las 6 marcas casi no se distinguen.**
- En las tres cámaras de acople, la de **New Holland es idéntica píxel a píxel a la de Case IH** (0 píxeles distintos).
- Deere, Claas y MF difieren menos del 1 % del cuadro. Vassalli se distingue algo más (5–7 % en la vista lateral).
- **Capturas:** `D1-*-detalle-acople.jpg`, `D1-*-acople-lat.jpg`, `D1-*-boca-alt.jpg`.
- CNH puede compartir la interfaz, pero a la vista el usuario no ve que cambie nada al elegir la marca.

**V-010 — En Campo, los árboles del fondo son siluetas planas grises.**
- Se nota en `F1-campo-ground-t*.jpg`, `F2-campo-general.jpg` y `F2-campo-cos-lado.jpg`: le quita realismo al plano general.

**V-011 — El preembocador y el sinfín transversal se ven translúcidos.**
- **Pasos:** cámara cenital `pos [0,3.4,2.2] → tgt [0,0.4,0.5]` (`X3-preembocador-cenital.jpg`) y `crossAuger: on` con `pos [-2.8,2.6,2.2] → tgt [-1,0.9,0.5]` (`C2-crossAuger-on-1.jpg`).
- **Obtenido:** el tambor y las espiras dejan ver las lonas a través. Eso no corresponde a chapa galvanizada o pintada.

**V-012 — Rótulo "DF21xx" grande en el brazo del molinete.**
- Aparece en todos los anchos (`C1-*-extremo.jpg`, `A04-escudo-ext.jpg`) y no está en ninguno de los renders oficiales. Es menor, pero suma diferencia con la máquina real.

### No confirmados (descartados por ahora)
- **Cardán lateral atravesando la rueda de apoyo:** desde atrás el cardán queda detrás de la cubierta y no se ve intersección (`X2-rueda-*.jpg`). No es concluyente; queda para la ronda 2 con una cámara cenital más baja.
- **Cajas dentro de la bbox de Ruta con y ≈ −0,40 m:** la medí sobre la escena completa (incluye el terreno), así que no es evidencia.

## (c) Verificado sin defectos

- **Ancho:** los 6 anchos cambian el largo del cabezal y el molinete en 2 tramos, con escudos y punteras en los extremos (`C1-*`).
- **Escudos laterales:** panel azul y logo PIERSANTI legibles, sin espejar, en los dos lados (`A04`, `A14`, `A16`, `E-escudo-*`). Ubicación del isotipo y del texto como en el render oficial.
- **Barra de corte y patines:** cuchillas, puntones y patines naranjas bajo la barra, como en el render de patines (`A07`, `A13`).
- **Opciones visibles:**
  - Sinfín transversal: aparece con la opción activada (salvo V-011).
  - Cuchilla vertical: correcta.
  - Ruedas de apoyo: desaparecen en 35 pies al desactivarlas (`C2-gaugeWheels35-*`) y son de serie desde 40 pies.
- **z-fighting:** ninguno en los 5 pares a 2 cm (`E-*`).
- **Apoyo en el piso:** ruedas de la cosechadora y ruedas de apoyo apoyadas en el piso; sombras coherentes en `q=high` (`D3-*-ruedas-piso`, `A11`).
- **Ruta:** cabezal a lo largo sobre su carro, carro y tractor con las ruedas en la calzada y cotas visibles (largo 15,18 m, alto 2,19 m, ancho 3,15 m) (`F3-*`).
- **Campo:**
  - El molinete gira (los listones cambian entre las tomas a 1,5 s).
  - Rastrojo detrás de la máquina y cultivo en pie fuera del ancho de corte.
  - El cultivo no atraviesa la cosechadora en las tomas laterales.
- **Encuadres:** General, De frente, Lateral y Superior muestran lo que dicen en los 3 tamaños (`G-*`). En 390×844 la máquina entra entera.
- **Calidad:** `q=low` quita sombras pero mantiene la geometría y los materiales; ninguna superficie queda en blanco ni en negro absoluto (`H-*`).

## (d) Láminas de contacto (`laminas/`)

| Lámina | Tema |
|--------|------|
| `L1-fidelidad.jpg` | Fidelidad: encuadres tipo render y primeros planos |
| `L2-orbita-cosechadora.jpg`, `L2-orbita-todo-on.jpg`, `L2-orbita-todo-off-35.jpg` | Órbitas de 8 ángulos × 2 alturas |
| `L3-anchos.jpg` | Los 6 anchos |
| `L4-opciones.jpg` | Opciones con geometría |
| `L4b-sensor-schumacher.jpg` | Sensor de altura y Schumacher, activados y desactivados |
| `L5-acople-marcas.jpg` | Acople con las 6 marcas |
| `L6-cosechadora.jpg` | Cosechadora con 30 y 45 pies |
| `L7-zfighting.jpg` | Pares a 2 cm |
| `L8-escenas.jpg` | Campo y Ruta |
| `L9-encuadres.jpg` | 6 cámaras × 3 tamaños, con la interfaz |
| `L10-calidad-e-investigaciones.jpg` | low/high, fantasma, rueda y cardán, preembocador |

## Cómo repetir

```bash
cd piersanti-demo/docs/auditoria/visual/scripts
node run.cjs A        # o B, B2, B3, C, D, E, F, G, H, X, Y — una sección por vez, un solo navegador
```

Cada línea de `capturas.jsonl` tiene: archivo, build, viewport, `pos`, `tgt`, fov, modelo, opciones, escena y calidad.
