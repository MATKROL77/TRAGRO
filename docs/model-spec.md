# Especificación de modelos 3D: el contrato entre los GLB y el configurador

Los modelos de la máquina salen de dos lugares, y los dos producen exactamente los mismos archivos:

- **Generador paramétrico** (`tools/generator`, Blender sin interfaz). Arma la máquina a partir de un spec
  (`specs/<cliente>.json`).
- **Importador CAD** (`tools/cad-import`). Convierte el STEP o IGES del cliente; ver `docs/cad-import.md`.

Toda la geometría es propia: no se usan modelos 3D externos, ni públicos ni pagos. Las texturas son procedurales,
horneadas por los scripts, o las que ya tenía el proyecto. No hay marcas registradas reales en modelos, texturas ni
calcos.

```bash
npm run models:build -- --spec specs/umbral-ux.json
```

El comando valida el spec, genera el atlas de calcos, corre Blender, comprime y escribe
`public/models/<marca>/` con su `manifest.json`. Es determinista: usa la semilla fija del spec.

| Opción | Qué hace |
|---|---|
| `--only row_unit,tanks,frame,tractor` | Regenera sólo esos grupos |
| `--lods 0,1,2` | Niveles de detalle a generar |
| `--fast` | Horneado rápido, para iterar |

Blender se busca en este orden:

1. la variable `BLENDER` (ruta al ejecutable `blender`);
2. un Python 3.11 con el módulo `bpy` 5.x en `tools/.venv311`;
3. la variable `BPY_PYTHON`.

Para instalarlo: `python3.11 -m venv tools/.venv311 && tools/.venv311/bin/pip install bpy==5.0.1`.
En una PC normal tarda unos 6 minutos; en la nube sin GPU, ~6 min con el horneado completo.

## 1. Spec del cliente (`specs/<cliente>.json`, esquema `specs/schema.json`)

| Bloque | Contenido |
|---|---|
| `brand` | Identificador (carpeta y `?brand=`), nombre, logo (SVG/PNG), colores RAL/hex, textos de calcos (advertencias, prefijo de serie) |
| `models[]` | Por modelo: surcos mín/máx/def., espaciados, ancho máx., bastidor (centro, voladizo), enganche (lanza de trabajo/transporte, altura), eje de transporte |
| `frame` | Tubo (7" = 0,18 m, espesor, altura, chanfle), plegado (tipo, elevación de la bisagra, ángulo), cilindros (camisa, vástago), levante |
| `rowUnit` | Paralelogramo, cuchilla (Ø y tipos), discos, ruedas limitadoras, tapadoras (Ø, tipos, ángulo en V), apretador, dosificación, presión, abresurco de fertilizante, tolva individual (litros → medidas) |
| `tanks` | Capacidades de semilla y fertilizante (litros → medidas), profundidad, tolva inferior, radio de esquinas, escalera, pasarela, visor |
| `wheels` | Transporte y carro: radio, ancho y medida del flanco (p. ej. "400/60-15.5") |
| `tractor` | Potencia (180–250 HP), color neutro, distancia entre ejes, cubiertas, duales, posición del enganche |
| `lod` | Presupuestos de triángulos (ver §5) |
| `bake` | Resolución y muestras del horneado de AO |
| `cad` | Sólo para el importador: unidades, ejes y archivo de mapeo |

`specs/umbral-ux.json` reproduce la UX 10C/16M/24G/36XG actual con las medidas del código.

## 2. Ejes y unidades

- **Formato:** GLB (glTF 2.0 binario), meshopt (`EXT_meshopt_compression`, geometría cuantizada).
- **Unidades y ejes:** metros, Y hacia arriba, la máquina mira a **+Z**, X lateral. Son las coordenadas de three.js:
  el GLB no necesita transformaciones.
- **Piezas que giran:** son un *empty* (el pivote, con `extras.spin` = radio de rodadura) con la malla como hija.
  Giran sobre su **X local**.
- **Mallas de cada grupo:** van en las coordenadas en que el configurador las monta. Por ejemplo, el cuerpo de
  siembra va en coordenadas del surco: x = 0 en el surco, y desde el suelo, z = 0 en el tubo.

## 3. Archivos por marca (`public/models/<marca>/`)

| Archivo | Contenido |
|---|---|
| `row_unit.lod{0,1,2}.glb` | Cuerpo de siembra modular (una raíz por módulo y variante) |
| `tanks.lod{0,2}.glb` | `hopper_central`, `fert_tank` (deformables) |
| `frame.lod{0,2}.glb` | Tubo, tapas, lanza, cilindros, plegado, brazos, extremos, escalera, chapa, ruedas |
| `tractor.lod{0,1,2}.glb` | Tractor propio y sus 6 ruedas |
| `*.mask.ktx2` / `*.mask.webp` | Máscara horneada por grupo y LOD (ver §6) |
| `decals.ktx2` / `decals.webp` | Atlas de calcos generado desde el spec |
| `manifest.json` | Lo que sigue en §4 |

Carga en el configurador:
1. Primero los `lod2` (livianos, ~0,7 MB): reemplazan la geometría procedural con un fundido de 300 ms.
2. Después `lod0` y `lod1`, con otro fundido.
3. El tractor, en tiempo ocioso.

Si un archivo falla, queda la geometría procedural.

## 4. `manifest.json`

```jsonc
{
  "version": 1,
  "brand": { "id": "umbral", "name": "Umbral_exp", "colors": { … } },
  "materials": ["paint_main", "paint_accent", …],
  "textures": { "masks": "R = AO · G = desgaste · B = tierra · A = polvo (UV1)", "decals": { "file": "decals", "cells": { "warn_0": [u0, v0, u1, v1], … } } },
  "groups": {
    "row_unit": { "lods": [{ "lod": 0, "file": "row_unit.lod0.glb", "mask": "row_unit.lod0.mask", "bytes": …, "triangles": … }, …],
                  "modules": [{ "name": "coulter_turbo", "group": "coulter", "options": { "coulter": "turbo" } }, …],
                  "tris": { "LOD0": { "worstCase": 7980, "byModule": { … } } }, "budget": [8000, 3000, 800] },
    "tanks":    { "lods": […], "deform": { "refWidthM": 1.6, "refHeightM": 0.9, "marginXM": 0.18, "bandYM": [0.14, 0.74] } },
    "frame":    { "lods": […], "nodes": ["frame_tube", "drawbar", "cyl_fold_barrel", "wheel_transport_flotation_R", …] },
    "tractor":  { "lods": […], "budget": [80000, 25000, 8000] }
  },
  "models": { "sp24g": { "name": "UX 24G", "anchors": { "bar_mounts": [[x, y, z], …], "hinge_axes": […], "wheel_axes": […],
              "cylinder_axes": […], "hitch_point": [0, 0.56, 3.05], "transport_axle": { … } } } },
  "load": { "first": ["row_unit.lod2.glb", …], "full": [ … ] }
}
```

Los `anchors` corresponden a la configuración por defecto de cada modelo. El configurador recalcula las posiciones
de los cuerpos, las bisagras y los cilindros para cada combinación de surcos y espaciado, con la misma fórmula de
`src/machines/seeder/layout.ts`.

## 5. Nombres de nodo (sufijo `__LOD<k>`; three.js quita `[]./:`, por eso se usa `__`)

### Cuerpo de siembra (`row_unit`)

- **Raíz de cada módulo:** `<módulo>__LOD<k>`, con `extras.group` (grupo del despiece) y `extras.options` (opciones
  que lo activan).
- **Hijos:**
  - `__static`, `__staticL` y `__staticR`: piezas fijas (con `extras.explode`);
  - `__spin`, `__spinL` y `__spinR`: pivote que gira, con la malla `…__mesh` como hija;
  - `__lid`: tapa de la tolva individual.

| Módulo | Opciones | Contenido |
|---|---|---|
| `linkage` | siempre | Placa de montaje con 2 bulones en U, orejas, paralelogramo de 4 barras con bujes y pernos, chavetas |
| `body` | siempre | Cuerpo con nervaduras de fundición, regulación de profundidad (manija en T y peine), raspador |
| `coulter_turbo`, `coulter_wavy` | `coulter` | Cuchilla con espesor y filo, ondas turbo (20) u onduladas (10); maza con tapa de rodamiento y bulones (gira) |
| `coulter_spring` | siempre | Resorte helicoidal real con espiras de asiento y vástago |
| `discs` | siempre | Doble disco cóncavo con filo, maza y tapa (giran, desencontrados y abiertos en V) |
| `gauge` | siempre | Ruedas limitadoras: cubierta con ranuras, llanta calada de 5 ventanas, maza (giran); brazos de fundición |
| `meter_chain`, `meter_shaft`, `meter_pneumatic`, `meter_electric` | `metering` | Carcasa con nervios, anillo y bulones; cadena real con eslabones y 2 piñones, eje hexagonal con caja, manguera de vacío o motor con aletas, conector y cable |
| `hopper_ind_60`, `hopper_ind_80` | `hopper`, `hopperL` | Tolva rotomoldeada (`plastic_hopper`) con embudo, tapa, bisagras, traba y visor de nivel |
| `hopper_mini` | `hopper: central` | Mini-tolva con entrada de manguera |
| `seed_tube` | siempre | Tubo de bajada con radio de curvatura real y sensor de semillas |
| `firmer` | `firmer` | Apretador |
| `closing_rubber`, `closing_castiron`, `closing_spiked` | `closing` | Ruedas tapadoras en V (giran) + brazos, resorte y regulación |
| `downforce_spring`, `downforce_air` | `downforce` | 2 resortes helicoidales con vástagos y soportes, o fuelle neumático con platos y manguera |
| `fert_inline`, `fert_side` | `fert` | Abresurco de fertilizante en línea o de disco al costado (gira) |

### Bastidor y piezas fijas (`frame`, coordenadas del chasis)

| Nodo | Notas |
|---|---|
| `frame_tube` | Tramo de 1 m en X, perfil 7" con chanfle redondeado de 8 mm y cordón de soldadura. El configurador lo escala en X: el perfil no se deforma |
| `frame_tube_end` | Tapa soldada (extremos y uniones entre secciones) |
| `drawbar` | Lanza con placas, cartelas y bulones, travesaño, ojo de enganche, cadena de seguridad y pata de apoyo con manivela |
| `cyl_fold_barrel`, `cyl_carriage_barrel` | Camisa pintada con tapas, lumbreras y mangueras. Origen en el ojo, eje +Y |
| `cyl_fold_rod`, `cyl_carriage_rod` | Vástago cromado de largo 1 (se escala en Y) |
| `fold_tower_L/R`, `fold_lug_L/R`, `fold_knuckle_L/R` | Torre, poste del ala y charnela de la bisagra elevada |
| `wheel_arm_L/R`, `wheel_bracket_L/R` | Brazo de la rueda de apoyo (origen en el pivote) y soporte |
| `end_kit_L/R` | Faros, franja reflectiva (calco) y luces |
| `ladder` | Escalera con peldaños antideslizantes y pasamanos |
| `serial_plate` | Chapa de identificación (calco) |
| `wheel_transport[_flotation]_L/R`, `wheel_carriage[_flotation]_L/R` | Ver abajo |

Las ruedas tienen:
- tacos en V modelados;
- llanta con agujeros y bulones;
- la medida en relieve en el flanco ("400/60-15.5"), legible en las dos versiones (L y R).

### Tolvas (`tanks`)

- **Nodos:** `hopper_central` (tapa con bisagras) y `fert_tank` (dos bocas a rosca).
- **Origen:** base de la parte prismática; la tolva inferior baja hasta `-hopperH`.
- **Hijos:** `…__body` (`extras.deform: "full"`), `…__ribs` (`"y"`) y `…__hardware<k>` (`"none"`, una pieza por
  nodo con el origen en su centro).
- **Deformación por zonas:** el configurador lleva el tanque de la medida de referencia al ancho y alto de cada
  configuración:
  - X: los primeros y últimos `marginXM` no se estiran;
  - Y: sólo se estira la franja `bandYM`;
  - las piezas rígidas sólo se reubican;
  - la boca de descarga conserva su medida.

### Tractor (`tractor`)

- **`tractor__LOD<k>`:** raíz; origen en el centro del eje trasero, en el suelo; mira a +Z.
- **`tractor_body`:** capó, cabina con parantes, vidrios con espesor (`glass`), luces, escape, contrapesos,
  guardabarros, enganche de tres puntos, toma de fuerza y barra de tiro.
- **Ruedas:** `tractor_wheel_RL`, `RR`, `RL2`, `RR2` (duales), `FL` y `FR`. Cada una es un empty en el eje
  (`extras.spin` = radio) con la malla hija.
- **`tractor_hitch`:** empty del enganche, a 1,08 m detrás del eje.

## 6. Materiales (nombres fijos) y máscaras

Cada material del GLB se reemplaza por el del configurador con el mismo nombre:

| Material | Uso |
|---|---|
| `paint_main` | Color principal (sigue al RAL elegido) |
| `paint_accent` | Color de detalles (sigue al RAL elegido) |
| `paint_dark` | Gris grafito |
| `tractor_body` | Pintura neutra del tractor |
| `paint_rim` | Llantas chicas |
| `plastic_hopper` | Polietileno de las tolvas; sigue al color principal |
| `metal_bare`, `metal_disc`, `metal_plate`, `cast_iron`, `galvanized`, `chrome` | Metales |
| `rubber`, `hose`, `cable`, `plastic` | Gomas y plásticos |
| `glass` | Transmisión física en calidad alta |
| `decal` | Atlas de calcos |
| `light_amber`, `light_red`, `light_lens` | Luces |

Las pinturas se exportan con la base de color del spec; el configurador aplica el tinte RAL en el shader.

**Máscara RGBA por grupo y LOD**, horneada en el UV1 (`TEXCOORD_1`) a 1024 / 512 / 256 px:

| Canal | Qué contiene | Cómo se hornea |
|---|---|---|
| R | Oclusión ambiental | Cycles, por variante: las variantes que ocupan el mismo lugar no se ocluyen entre sí |
| G | Desgaste de bordes | Curvatura (*pointiness*) × ruido |
| B | Tierra | Altura sobre el suelo × ruido. Las piezas que giran no la llevan, porque giraría con ellas |
| A | Polvo en superficies horizontales | — |

El shader del configurador lee G, B y A para pintar los bordes gastados, la tierra y el polvo. La rugosidad y los
rayones finos siguen siendo las texturas que ya tenía el proyecto, en el UV0 (proyección cúbica en metros).

## 7. Presupuestos (verificados por el generador; el peor caso de combinación de opciones)

| Qué | LOD0 | LOD1 | LOD2 |
|---|---:|---:|---:|
| Cuerpo de siembra | ≤ 8 000 (7 980) | ≤ 3 000 (2 888) | ≤ 800 (757) |
| Tractor | ≤ 80 000 (50 464) | ≤ 25 000 (24 246) | ≤ 8 000 (5 396) |
| Bastidor y piezas fijas en escena | ≤ 60 000 | | |
| Cada tolva | ≤ 10 000 (~2 000) | | |

Las cuatro ruedas de una rueda en escena suman unos 9 000 triángulos.

## 8. Calidad de modelado

- **Chanfles:** 2 segmentos en piezas de 15 cm o más, 1 segmento entre 1,5 y 15 cm, ninguno en las más chicas;
  3–8 mm. Además, normales ponderadas por área en todo.
- **Lo que no hay:** aristas vivas, caras ocultas (los tubos sin tapas internas) ni vértices sueltos.
- **Repeticiones:** las piezas repetidas (surcos) son una sola geometría que el configurador instancia (InstancedMesh por variante y LOD).
