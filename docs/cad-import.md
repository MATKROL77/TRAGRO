# Importar el CAD del cliente (STEP / IGES)

El cliente manda el STEP:

```bash
npm run cad:import -- --in cliente.step --spec specs/cliente.json
```

Después se compila y se publica:

```bash
npm run build
```

```bash
python3 deploy/deploy-worker.py
```

La página se abre con `?brand=<id de la marca>`, o se compila con `VITE_BRAND=<id>` para que sea la marca por
defecto.

El importador produce los **mismos GLB, máscaras y `manifest.json`** que el generador paramétrico
(`docs/model-spec.md`), así que el configurador no distingue el origen. Lo que el CAD no trae, como el tubo o los
cilindros, queda con la geometría del generador o la procedural.

## Requisitos

Un Python 3.11 (`tools/.venv311` o la variable `BPY_PYTHON`) con:

```bash
pip install bpy==5.0.1 cadquery-ocp
```

`cadquery-ocp` es OpenCascade para Python: lee STEP e IGES con nombres, colores y ubicaciones del ensamble.
`bpy` es Blender como módulo y se usa para limpiar, generar las UV, hornear y exportar.

## El spec del cliente

Es el mismo formato que `specs/umbral-ux.json`: marca, colores, modelos y presupuestos. Además lleva un bloque
`cad`:

```json
"cad": { "units": "mm", "up": "Z", "forward": "-Y", "mapping": "specs/cliente.mapping.json" }
```

| Campo | Valores |
|---|---|
| `units` | `mm`, `cm`, `m` o `in` |
| `up` | Eje que va hacia arriba en el CAD |
| `forward` | Hacia dónde mira la máquina en el CAD (la lanza hacia el tractor) |

Los colores de la marca se usan para reconocer qué piezas son pintura principal y cuáles de acento.

## Qué hace, paso a paso

1. **Lectura:** el ensamble completo (XCAF), con el nombre, el color y la ubicación de cada pieza. Las instancias
   repetidas del CAD se expanden con su posición.
2. **Teselado por pieza:** la tolerancia depende del tamaño (deflexión lineal = 0,2 % de la diagonal de la pieza,
   entre 0,05 y 10 mm; angular 0,35 rad). Los bulones quedan livianos y los discos y las ruedas, redondos.
3. **Mapeo** (`specs/<marca>.mapping.json`):
   - **Si no existe, se sugiere y se escribe para revisarlo.**
     - Por repetición:
       - Busca la pieza que se repite 3 o más veces a lo largo del bastidor, con los centros alineados.
       - Agrupa las izquierdas y derechas en un ancla por cuerpo.
       - Calcula el espaciado. Todo lo que cae en el ancho de un surco alrededor de cada ancla es el cuerpo de
         siembra.
       - Se usa la instancia `referenceInstance`.
     - Por nombre (regex en español e inglés): tolva, fertilizante, rueda de transporte, tubo, lanza.
     - Por tamaño: una pieza larga a lo ancho es el tubo.
   - **Si existe, se usa tal cual.** El cliente o el equipo puede editar estos campos:

     | Campo | Valores |
     |---|---|
     | `target` | `row_unit`, `hopper_central`, `fert_tank`, `wheel_transport`, `frame` o `ignore` |
     | `material` | Uno de los nombres de `docs/model-spec.md` §6 |
     | `spin` | Si la pieza gira |

4. **Materiales:**
   - **Por nombre:** goma o cubierta → `rubber`; cromado o vástago → `chrome`; bulón, tuerca o arandela →
     `galvanized`; disco o cuchilla → `metal_disc`; resorte → `paint_accent`; manguera → `hose`; visor → `glass`;
     fundición → `cast_iron`.
   - **Por color:** el más cercano a los colores de la marca; si no, negro → goma, gris claro → metal, gris oscuro
     → grafito.
5. **Piezas que giran:**
   - Son las que tienen forma de disco o rueda (dos medidas iguales y la tercera chica, de 15 cm o más) y un nombre
     de rueda, disco o cuchilla.
   - Las piezas coaxiales con el mismo nombre base (llanta, maza, tapa) giran con ellas.
   - Hay un pivote por grupo, con el radio de la mayor.
6. **Limpieza en Blender:**
   - Fusiona los vértices.
   - **Quita las piezas ocultas:**
     - Tira rayos desde 96 cámaras repartidas en una esfera alrededor del cuerpo, hacia 96 puntos de cada pieza.
     - Si ninguno se ve, la pieza se descarta (bulones internos, piezas tapadas).
   - Simplifica al presupuesto del spec (8 000 / 3 000 / 800 triángulos por cuerpo).
   - Aplica normales ponderadas.
7. **UV y horneado:** UV0 cúbico en metros y UV1 en atlas, con las mismas máscaras del generador (AO, desgaste,
   tierra y polvo).
8. **Exportación y post-proceso común:**
   - `row_unit.lod{0,1,2}.glb`, `tanks`, `frame` (ruedas): meshopt + máscaras en KTX2/WebP.
   - `manifest.json`.
   - Reporte en `models/gen/<marca>/cad-report.json`: piezas leídas, ocultas quitadas y grupos.

## Prueba de punta a punta

Se puede generar un STEP de prueba con el cuerpo de siembra del propio generador: 4 cuerpos a 0,70 m sobre un tubo,
con nombres y colores de pieza como en un CAD real y dos bulones internos ocultos dentro del cuerpo de fundición.

```bash
tools/.venv311/bin/python tools/cad-import/make_test_step.py --glb models/gen/umbral/row_unit.lod1.glb --out tools/cad-import/test/sembradora-4s.step
```

```bash
npm run cad:import -- --in tools/cad-import/test/sembradora-4s.step --spec specs/cliente-demo.json
```

Se ve con `?brand=cliente-demo`. Resultado de la corrida de referencia en `reports/realism-2026-11-28/cad/`:
- 213 piezas leídas;
- 4 cuerpos detectados cada 0,70 m;
- bulones internos quitados;
- piezas que giran agrupadas;
- capturas del configurador con ese cuerpo.

## Límites conocidos

- **Tubo, lanza, plegado y cilindros del CAD:** se reconocen (`frame`), pero el configurador sigue usando las
  piezas paramétricas. El largo del tubo depende de surcos y espaciado, y un tubo de CAD tiene un largo fijo.
- **Variantes de opciones:** un CAD trae una sola combinación. Las variantes de cuchilla o de dosificador del
  configurador sólo aparecen si el cliente manda un STEP por variante. Cada uno se importa como un módulo más
  editando `options` en el meta.
- **El eje de giro de ruedas y discos se toma en X:** discos muy inclinados giran sobre X igual.
