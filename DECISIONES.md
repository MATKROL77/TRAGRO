# Decisiones: cuatro tipos nuevos

Ampliación del configurador con **tanque cisterna**, **furgón térmico / refrigerado**, **portacontenedor**
y **equipos montados** (perforadora, hormigonera y plataforma de equipos). Se tomaron sin consultar,
siguiendo el patrón de los cuatro tipos que ya existían. Todo lo numérico (precios, pesos, densidades,
rangos) es **de demo** y vive en `src/config/*.json` para que el fabricante lo reemplace sin tocar código.

## Regla de oro: los tipos originales no cambian

- `tests/unit/regresion.test.ts` compara precio, líneas de la cotización, ficha técnica, validaciones
  legales y un hash de la geometría de **169 configuraciones** de tolva, batea, plataforma y furgón
  (cada opción de cada grupo) contra `tests/unit/fixtures/tipos-originales.json`, tomada **antes** de
  empezar.
- `tests/e2e/antesdespues.cjs` captura los 4 tipos originales (estudio y exterior, 3 vistas) y los
  compara píxel a píxel contra las capturas de antes.
- Todo lo nuevo entra por ramas `tipo === …` o por datos con `tipos: [...]`; los cambios en código
  compartido (precio de rangos, peso por unidad de rangos, avisos técnicos, títulos de chequeos) no se
  activan con los grupos de los tipos originales.

## Comunes a los cuatro

- **Medidas derivadas.** En la cisterna el largo y el alto salen de la capacidad y la sección; en el
  portacontenedor el largo sale de la configuración de contenedores. Esos grupos se ocultan
  (`visibleSi`) y `src/core/derive.ts` los completa dentro de `resolve()`, así precio, tara, layout y
  validación legal siguen usando el mismo `largo` / `alto` de siempre. Al cambiar de tipo, una medida
  derivada no se "arrastra" al tipo nuevo.
- **Rangos con precio y peso.** Un grupo `rango` que no sea largo/alto cotiza con `pricing.rangos[id]`
  (`(valor − ref) × usdPorUnidad`) y pesa `pesoKg × valor` (mástil, tambor, módulos). Unidades nuevas
  para mostrar: `L`, `t`, `m³` (además de `m`).
- **Avisos técnicos** (no legales): `specs.avisos` (panel insuficiente para la temperatura, módulos
  superpuestos o fuera de la plataforma). Se muestran en el grupo que los causa, en Datos técnicos y en
  el Resumen, pero no cambian el semáforo legal.
- **Ruta y validación legal**: sin cambios de lógica; las medidas totales de cada tipo nuevo incluyen lo
  que sobresale (mástil plegado hacia adelante, equipo de frío, contenedor High Cube, baranda plegada).
- **URL**: `?tipo=cisterna|termico|portacontenedor|equipo` (además de los cuatro de antes).
- **Imágenes de espera y fallback**: se generan desde el render con los mismos scripts
  (`tests/e2e/espera.cjs`, `scripts/fallback.cjs`), que ahora aceptan `TIPOS=` para regenerar solo los
  nuevos y no tocar las imágenes existentes.

## 1. Tanque cisterna

- **Capacidad 20.000–45.000 L** (paso 500). El tanque usa la sección elegida (elíptica 2,45 × 1,85 m o
  circular Ø 2,2 m, exteriores); el largo del tanque es capacidad ÷ área interior (descontando los
  cabezales bombeados). Si el tanque quedaría más corto que 7,6 m, se achica la sección (capacidades
  chicas en un semi de largo normal). El largo del semi = tanque + cabezales + 0,95 m (frente y cola).
- **Aislación** = camisa de poliuretano de 80 mm + forro: el exterior no crece, se pierde sección interior
  (el tanque se alarga). Con leche y 45.000 L el equipo queda largo: lo avisa la validación de largo.
- **Producto y densidades** (`legal.json`): combustible 0,84, agua 1,00, leche 1,03, aceite vegetal
  0,92, químico genérico 1,20 kg/l.
- **Reglas**: leche → inoxidable + aislación (forzado con aviso, opciones bloqueadas con motivo);
  químico → inoxidable (forzado con aviso). Es la misma maquinaria `requiere` de las reglas existentes.
- **Carga peligrosa**: químico **y combustible** llevan rombos y paneles naranja (el combustible es clase
  3 por norma; se señaliza aunque el pedido solo lo marcaba en químico). Los paneles muestran 33/1203
  (combustible) y 80/1760 (químico genérico, corrosivo n.e.p.).
- **Compartimentos 1–6**; los litros de cada uno se editan en "Litros por compartimento": al mover uno,
  los demás se reacomodan en proporción para que siempre sumen la capacidad (mínimo 1.000 L por
  compartimento). Se guarda como milésimos (`reparto`) para que al cambiar la capacidad se conserven
  las proporciones.
- **Rompeolas automáticos**: uno cada 1,5 m dentro de cada compartimento (tabiques perforados); su peso
  (45 kg c/u) suma a la tara. **Bocas de carga**: una por compartimento. **Válvulas inferiores**: una
  por compartimento con colector.
- **Carga útil**: litros × densidad contra la carga útil legal de siempre; si no entra:
  "Con leche podés cargar hasta X litros".
- **Ver en acción = Ver por dentro**: sube la baranda rebatible y se retira la mitad del tanque más
  cercana (vista de corte con compartimentos, rompeolas y producto). En la ruta el corte también se
  puede ver detenido (no cambia medidas).

## 2. Furgón térmico / refrigerado

- Parte del furgón: misma caja, puertas, fallebas y bisagras, con paneles sándwich lisos (PRFV).
- **Paneles 60/80/100/120 mm**. Temperatura objetivo: congelado −20 °C (mínimo 100 mm), refrigerado
  0–4 °C (mínimo 80 mm), fresco 8–12 °C (mínimo 60 mm). Un panel más fino que el mínimo **no se
  bloquea**: se avisa (aviso técnico en rojo en el grupo y en Datos técnicos), como pidió el caso borde
  "congelado con 60 mm (aviso)".
- **Volumen útil** y **pallets** se calculan con las medidas interiores (largo − 2 espesores − 0,1 m de
  equipo; ancho 2,60 − 2 espesores − 0,04 m de pieles; alto interior elegido). Pallets 1,0 × 1,2 m: el
  mejor de los dos acomodos simples (atravesados o a lo largo). Paneles gruesos pueden bajar la cantidad
  de pallets: es real.
- **Equipo de frío genérico, sin marca**, con o sin motor propio (el de motor lleva tanque de gasoil).
- Cortinas de PVC, piso antideslizante con canaletas o liso sanitario, rieles para carne (opcionales),
  puertas 2 hojas o 1 trasera + 1 lateral.
- El chasis del térmico es más bajo (piso a 1,24 m) para que con 2,4 m interiores el total entre en 4,10 m.

## 3. Portacontenedor (esqueleto)

- 1 × 40' (12,5 m), 1 × 20' (9,0 m), 2 × 20' (12,5 m) o extensible 20'–40' (10,2 m cerrado / 13,0 m
  extendido, según el contenedor que lleva).
- **Twistlocks en las posiciones reales** de las esquinas ISO: 40' a 12,192 m, 20' a 6,058 m, entre
  centros de esquineros 2,259 m de ancho; en 2 × 20' hay dos twistlocks centrales con 76 mm entre
  contenedores.
- 20' corto: va con ejes agrupados o dos ejes (los ejes separados no entran con el tractor);
  extensible: ejes agrupados (el tren va en la parte deslizante).
- **Contenedor de muestra** con color propio (8 colores típicos, sin costo); el logo de "Tu marca" se
  aplica sobre el contenedor. Alto estándar 8'6" o High Cube 9'6" (con HC el conjunto supera 4,10 m: lo
  avisa la validación de alto, como en la realidad).
- **Carga útil**: peso bruto del contenedor (× 2 en 2 × 20') contra la carga útil legal.
- Ver en acción: los twistlocks giran a "abierto" y el contenedor se levanta (como con un reach stacker).

## 4. Equipos montados

- Subtipo en el primer grupo de Medidas: **perforadora**, **hormigonera** o **plataforma de equipos**.
  El equipo montado suma a la tara (es parte del vehículo); el hormigón (2.400 kg/m³) y el gasoil del
  tanque modular (0,84 kg/l) cuentan como carga.
- **Perforadora**: mástil 8–20 m que viaja plegado hacia adelante sobre un apoyo; si sobresale del frente
  del tractor suma al largo del conjunto (la validación de largo lo marca). Compresor, cabina de mando
  y porta barras opcionales; 4 gatos niveladores. Ver en acción: bajan los gatos hasta apoyar en el piso
  y después sube el mástil. **En la ruta no se puede levantar el mástil**: el botón queda deshabilitado
  con el motivo, y si se entra a la ruta con el mástil arriba se baja antes de arrancar (con aviso).
- **Hormigonera**: tambor 6–12 m³ (cambia diámetro y largo), canaleta articulada, tanque de agua
  opcional. El tambor gira en "Ver en acción" (descarga, con la canaleta desplegada) y en la ruta gira
  mientras el camión avanza (como en la realidad, para no fraguar).
- **Plataforma de equipos**: grupo electrógeno, contenedor de oficina y tanque, cada uno con
  largo/alto (o diámetro) y posición editables; si se superponen o salen de la plataforma hay aviso.
- Cómo reemplazar estos equipos genéricos por los de cada fábrica: ver `README.md` →
  "Equipos montados: cómo poner los de tu fábrica".

## Precios orientativos (USD, editables en `pricing.json`)

| Tipo | Base | Variables principales |
|---|---|---|
| Cisterna | 76.500 (30.000 L, acero) | ±1,25 USD/l; inoxidable +26.500; aluminio +17.800; aislación +9.400; compartimentos +2.600 c/u extra |
| Térmico | 94.800 (14,5 m, 80 mm) | panel 60 −3.100 / 100 +3.800 / 120 +7.600; congelado +4.600; sin motor −7.200; rieles +5.400 |
| Portacontenedor | 41.500 (1 × 40') | 2 × 20' +1.900; extensible +9.800; 1 × 20' −6.500 |
| Equipos | 52.000 (plataforma) | perforadora +96.000 (+4.200/m de mástil); hormigonera +38.500 (+5.200/m³); módulos por metro |

## Auditoría de diciembre (ver `docs/informes/auditoria-2026-12.md`)

- **Tu marca en la Ruta**: la cámara va del lado del sol (encuadre espejado) en vez de agregar una luz de relleno.
- **Manejar** se apaga al salir de la Ruta, al entrar a Tu marca, al abrir Resumen o Cotización y con "Ver en acción"
  (que pasa al piloto automático: frena → abre).
- **Path tracing solo con `KHR_parallel_shader_compile`**; sin la extensión, opción B. La escena y la BVH se arman en
  un worker; la preparación empieza después de la primera interacción.
- **Cartel de carga** con etapas reales; se funde al segundo cuadro con el semi completo.
- **Medición sin GPU**: el benchmark agrega CPU por cuadro y tarea de JavaScript más larga (perfil de V8, sin contar
  llamadas WebGL); los fps y el cuadro máximo con SwiftShader se informan tal cual, sin darlos por buenos.
- **Precios de las tarjetas de tipo**: se calculan en el acto (probé diferirlos y mostraban un instante el anterior).

## Video automático (ver `NOTAS.md`, sección 8)

- **Se graba el mismo visor, cuadro por cuadro** (WebCodecs H.264 + `mp4-muxer`), no la pantalla en vivo: en un equipo
  lento tarda más pero no pierde cuadros. Sin WebCodecs se usa `MediaRecorder` en tiempo real.
- **Las piezas agregadas salen de comparar los dos modelos** (antes y después), no de una lista a mano por opción.
- **Los guardabarros son un nodo aparte** para poder sacarlos al mostrar la suspensión: 3 mallas más por modelo. La
  geometría es idéntica vértice por vértice; se regeneraron solo las claves `geo.*` de la referencia.
- **Al terminar o cancelar todo vuelve a como estaba**: configuración, cámara, escena y luces.
