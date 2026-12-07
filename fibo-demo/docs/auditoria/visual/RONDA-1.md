# Auditoría visual 3D — Ronda 1 (parcial)

- **Build auditado:** `?v=10e723b557` → `index-BIRo2N_K.js`, `scene-entry-B22uJ4Oc.js` (URL pública `https://fibo-collect-demo.matiascolimodio.workers.dev/?v=10e723b557`).
- **Método:** caja negra con Playwright/Chromium (`serviceWorkers: 'block'`), interfaz oculta por CSS, cámara con `__fibo.look(pos, target)`, selección con `__fibo.set({...})`. Scripts en `scripts/` (`run.cjs`, `shots.cjs`, `anim.cjs`, `batch.sh`); cada lámina lleva el `look(...)` de cada toma.
- **Límites:** render por software (sin GPU: no juzgo rendimiento, antialias ni parpadeo real en movimiento), solo Chromium. La ronda se cortó por tiempo: la matriz de abajo dice qué se miró de verdad y qué quedó solo capturado o sin hacer.
- `collisions()` devolvió `[]` en **todos** los casos, incluidos los de V-001 y V-002: no detecta esos cruces.

## (a) Matriz de cobertura

| Bloque | Estado |
|---|---|
| 8 modelos por defecto: órbita 8×2, ~65 primeros planos, 8 vistas a 1,6 m, cenital | Capturado en los 8. **Mirado con detalle:** F1200 (todo), FP1200 y FS1200 (órbita alta + parte de los primeros planos), F2200, FS1800, FP1800, FP2200 (órbita). **F1800: capturado, sin mirar.** |
| 8 modelos con todo activado | Capturado en F1200, FS1200, FP1200, F2200. Mirado: órbita de F1200/FP1200/F2200, primeros planos de F2200 (silo, mezclador, agua, big bag) y FP1200 (Inliner, tanque). FS1800/F1800/FP1800/FP2200: **pendiente**. |
| Cinta: 6 m y 14 m × 1,4 m y tope; fija 1000 8 m; fija 800 12 m (F1200) | Mirado. Mismas combinaciones en FS/FP: pendiente. |
| Cinta 6 m × 1,4 m en F1200, F2200, FP1200 (cruce silo/carril/vehículo) | Mirado. FS1200, FS1800, FP2200: capturado, sin mirar (misma geometría de plan). |
| Pivotante 10 m × 2,2 m, a mitad de giro y en posición 2 (F1200) | Mirado. Otras alturas/largos/familias: en captura, sin mirar. |
| Filtro de polvo + big bag silo, tapa del mezclador | Mirado en FP1200 y F2200; resto en captura. |
| Predio: cercos, portones, carril, horizonte, cielo (F1200) | Mirado. |
| "See it in action" (cada 1,5 s) | Mirado: F1200 por defecto, F1200 con pivotante, FP1200 con bypass, FS1800 con mini mix. |
| Mini mix (F1200), cotas (FS1200), Studio (FP1200, 5 primeros planos) | Mirado. |
| Inliner 10x8 y 25x6 (FP1800), color antracita (F1800), bypass (FP2200) | Mirado. |
| Calidades Low/High (F1200) | Mirado. |
| Otros 4 colores (F1800), otras 4 configuraciones de Inliner (FP1800) | Mirado. |
| Opciones una por una (vibradores, sondas, agua…) | No aisladas: miradas juntas en el caso todo-activado de F1200, F2200, FP1200 y FP1800. |
| Z-fighting (pares de capturas a 2 cm) | F1200: 14 pares mirados. FP1200: 4 pares mirados, 10 sin mirar. FS1200: capturado, sin mirar. |
| Encuadres por paso × 3 tamaños, móvil | iPhone 13 vertical y 1366×768: hecho por `frame()` en los 8 modelos (96 casos dentro del área libre); a ojo solo FP2200 (iPhone) y FP1200 (1366). 1920×925: `frame()` OK en los 48 casos, sin mirar a ojo. iPhone horizontal: hecho, ver V-013. |

## (b) Hallazgos

### V-001 — ALTA — Con cinta de 6 m el silo (pata, escalera con jaula y caño de carga) queda dentro del carril, pegado al camión
- **Dónde:** los 8 modelos (verificado a ojo en F1200, F2200, FP1200; el plan da lo mismo en FS1200, FS1800, FP2200). `__fibo.set({model:'F1200', conveyor_length:6, discharge_height:1.4})` (también con la altura por defecto).
- **Qué:** el plan da silo en x = 3,06, radio 1,10 → borde en 4,16; borde del carril en 3,95. La base de una pata pisa el cordón, y la escalera con su jaula y el codo del caño de carga neumática caen sobre la línea blanca del carril; el pie de la escalera queda contra la esquina trasera de la caja del camión (costado del camión en x ≈ 4,95).
- **Reproducir:** `look([3.96,11,2.11],[3.95,0,2.1])` (cenital) y `look([9.45,3.8,2.38],[2.97,1,0.18])`.
- **Capturas:** `r1/V-001-silo-escalera-en-carril-top.jpg`, `r1/V-001-escalera-silo-sobre-caja.jpg`.
- **A quién:** `plan.ts` (posición del silo según el borde del carril con cinta corta) y `scene.ts`/`collisions` (no lo detecta).

### V-002 — ALTA — A la altura mínima (1,4 m) el cabezal de la cinta queda hundido en la caja del camión y la manga desaparece
- **Dónde:** cualquier largo (visto con 6 m y 14 m, F1200, F2200, FP1200). `__fibo.set({model:'F1200', conveyor_length:14, discharge_height:1.4})`.
- **Qué:** el tambor de cabeza queda por debajo del borde de la baranda (baranda a 0,95 m sobre el carril), el bastidor de la cinta cruza la baranda lateral de la caja y no se ve manga de descarga: lo único que cuelga es una correa. Con 2,2 m o más se ve bien (manga sobre la caja).
- **Reproducir:** `look([10.95,1.7,0.48],[5.95,1.1,0.18])` (6 m, de costado), `look([5.96,6.4,0.18],[5.95,0.8,0.18])` (cenital), `look([16.58,2.4,-2.42],[13.68,1.2,0.18])` (14 m).
- **Capturas:** `r1/V-002-cabezal-hundido-en-caja.jpg`, `r1/V-002-cabezal-caja-top.jpg`, `r1/V-002-cabezal-14m-h14.jpg`.
- **A quién:** `build-conveyor.ts` (manga/cabezal) y la regla de altura mínima frente a la baranda del vehículo de referencia (`plan.ts`).

### V-003 — ALTA — El filtro de polvo está atravesado por el tornillo de cemento
- **Dónde:** `__fibo.set({model:'FP1200', dust_filter:true})`; igual en F2200 con todo activado.
- **Qué:** el cilindro gris del filtro está parado sobre la tapa del mezclador en el mismo lugar donde termina el tornillo: el tubo entra por un lado del cilindro y el motorreductor azul sale por el otro.
- **Reproducir:** `look([-0.38,4.3,-2.34],[0.2,3.1,0.2])` y `look([1,3.4,-1.4],[-1.2,2.6,1.2])`.
- **Capturas:** `r1/V-003-filtro-atravesado-por-tornillo.jpg`, `r1/V-003-filtro-tornillo-b.jpg`.
- **A quién:** `build-plant.ts` / `build-equipment.ts` (posición del filtro sobre la tapa).

### V-004 — ALTA — Pivotante: sobre el cebrado del carril aparece un segundo cebrado girado, superpuesto
- **Dónde:** `__fibo.set({model:'F1200', pivoting_conveyor:true, conveyor_length:10, discharge_height:2.2})`.
- **Qué:** en la zona de detención se ven dos tramas de rayas blancas encimadas con distinto ángulo más una cruz; parece un garabato. Es pintura fija del carril: se ve igual a mitad de giro y en posición 2, y con cinta de 6, 10 y 14 m (con 6 m es donde peor queda). Captura extra: `r1/V-004-cebrado-doble-6m.jpg`.
- **Reproducir:** `look([9.88,7.2,0.18],[9.87,0.8,0.18])`, `look([9.88,10,-0.93],[9.87,0,-0.93])`.
- **Capturas:** `r1/V-004-cebrado-doble-pivotante.jpg`, `r1/V-004-cebrado-doble-b.jpg`.
- **A quién:** `build-yard.ts` (marcas del segundo punto de descarga).

### V-005 — MEDIA — Poste de señal clavado dentro de una barrera de hormigón, junto al portón de salida
- **Dónde:** predio, cualquier modelo (visto en F1200 por defecto).
- **Reproducir:** `look([6.87,2.2,10.79],[9.87,0.8,15.79])`.
- **Captura:** `r1/V-005-poste-en-barrera.jpg`.
- **A quién:** `build-surroundings.ts` / `surroundings-plan.ts`.

### V-006 — MEDIA — Los IBC de aditivos y el generador quedan al pie de la escalera de acceso
- **Dónde:** FP1200 y F2200 con todo activado (`additive_pumps:4, generator:true`).
- **Qué:** los cuatro IBC y el generador ocupan el lugar donde desembarca la escalera de la plataforma; confirmado desde arriba en FP2200 y F1800 con todo activado: la fila de IBC arranca pegada al pie de la escalera (en FP2200 la baranda toca la jaula del último IBC) y el generador va pegado a la fila; no queda paso. Cenitales: FP2200 `look([-3.5,9,-2.99],[-3.5,0,-3])`, F1800 `look([-4,12,4.01],[-4,0,4])`; capturas `r1/V-006-ibc-escalera-top.jpg`, `r1/V-006-ibc-top-F1800.jpg`.
- **Reproducir:** `look([-5.09,2.3,-4.6],[-1.59,0.83,-2.4])`.
- **Captura:** `r1/V-006-ibc-al-pie-de-escalera.jpg`.
- **A quién:** `plan.ts` (ubicación de extras).

### V-007 — BAJA — Camión de frente: faros y paragolpes con material marrón dorado espejado
- **Reproducir:** FP1200 por defecto, `look([10.17,1.5,8.61],[9.87,1,1.11])`. **Captura:** `r1/V-007-camion-frente.jpg`. **A quién:** `build-truck.ts` (materiales del GLB). Puede ser efecto del render por software sobre el reflejo.

### V-008 — BAJA (a confirmar) — La rejilla de desagüe del carril se pasa de los cordones
- **Qué:** vista desde arriba, la franja gris azulada cruza las líneas blancas y los cordones y entra en la losa. **Reproducir:** F1200, `look([9.88,9,-5.93],[9.87,0,-5.93])`. **Captura:** `r1/V-008-rejilla.jpg`. **A quién:** `build-yard.ts`.

### V-009 — MEDIA (a confirmar) — Studio: el camión queda sin apoyo visible, en el borde del piso
- **Dónde:** `__fibo.view({environment:'studio', show_vehicle:true})` con FP1200 por defecto.
- **Qué:** las ruedas no muestran contacto ni sombra sobre el piso de Studio y el camión queda al borde de la placa, con el vacío blanco detrás; da sensación de flotar. Falta la toma rasante de perfil para medir si hay luz real bajo la rueda.
- **Reproducir:** `look([6.87,0.3,-1.09],[9.87,0.35,1.11])` y `look([13.27,0.35,2.61],[9.87,0.35,1.11])`.
- **Capturas:** `r1/V-009-studio-rueda-sin-apoyo.jpg`, `r1/V-009-studio-rueda-b.jpg`.
- **A quién:** `scene.ts` (`laneTop()` / tamaño del piso de Studio) y `build-site.ts`.

### V-010 — MEDIA — Canaleta telescópica: un poste de apoyo queda suelto, parado en la losa sin tocar la canaleta
- **Dónde:** `__fibo.set({model:'F1800', telescopic_chute:true})` (visto con todo activado).
- **Qué:** junto al tanque hay un poste marrón vertical que no llega a la canaleta ni sostiene nada; desde arriba se ve separado de ella.
- **Reproducir:** `look([-4.5,3.4,2.8],[-4,1.4,-0.4])` y `look([-4,8,-0.39],[-4,0,-0.4])`.
- **Capturas:** `r1/V-010-canaleta-poste-suelto.jpg`, `r1/V-010-canaleta-top.jpg`.
- **A quién:** `build-equipment.ts` (agua / canaleta).

### V-011 — MEDIA — Bypass de áridos: las rayas del punto de retiro se salen del recuadro pintado
- **Dónde:** `__fibo.set({model:'FP2200', aggregate_bypass_conveyor:true})`.
- **Qué:** bajo la manga del bypass hay un recuadro blanco con rayas diagonales que lo atraviesan y siguen por fuera; mismo aspecto de garabato que V-004.
- **Reproducir:** `look([-5,16,9.01],[-5,0,9])` y `look([-12,2.2,7],[-8.5,1.2,9.5])`.
- **Capturas:** `r1/V-011-bypass-cebrado.jpg`, `r1/V-011-bypass-cebrado-b.jpg`.
- **A quién:** `build-yard.ts` / `pipes.ts` (marca del punto de retiro).

### V-012 — BAJA — Color antracita (RAL 7016): la placa del logo y el número de tolva casi no se distinguen del cuerpo
- **Dónde:** `__fibo.set({model:'F1800', custom_color:'ral_7016'})`. La placa azul oscuro del logo queda sin contraste sobre la pintura oscura; se lee "fibo 4" pero la placa desaparece.
- **Reproducir:** `look([4.2,4.6,-4.02],[0,2.4,0.18])`. **Captura:** `r1/V-012-logo-sobre-antracita.jpg`. **A quién:** `materials.ts` / `textures.ts` (placa del logo según color).

### V-013 — MEDIA — iPhone 13 horizontal: el 3D queda en una franja de ~140 px y la barra de herramientas tapa su mitad inferior
- **Dónde:** 844×390, los 8 modelos, los 6 pasos. `frame()` da área libre `[0,0,714,140]`.
- **Qué:** la planta se ve muy chica en la vista general y en los pasos 2 y 3 el silo sale cortado por arriba; la barra (See it in action, Cameras, Site/Studio…) ocupa la mitad baja del visor. En FP2200 paso 2 `frame()` marca el sujeto 4 px fuera del área libre.
- **Captura:** `r1/V-013-iphone-horizontal-FP2200.jpg`. **A quién:** `styles.css` (alto del visor en apaisado) y encuadre en `scene.ts`; se solapa con la auditoría de interfaz.

### V-014 — BAJA (a confirmar) — Chapita naranja suelta junto al caño de carga del silo
- **Dónde:** FP1800 con todo activado; `look([4.94,2.8,4.5],[4.94,1.4,0])`. Se ve un rectángulo naranja chico en el aire entre el caño de carga y la jaula de la escalera; no pude identificar a qué pertenece (¿celda de pesaje, cartel?). **Captura:** `r1/V-014-chapa-naranja-suelta.jpg`. **A quién:** `build-equipment.ts`.

### V-015 — BAJA (a confirmar) — Cerco del predio: alambres marrones en diagonal sobre la malla, en la esquina del lado del estacionamiento
- **Dónde:** F1200 por defecto; `look([23.87,3,-19.1],[29.87,0,-25.1])`. Sobre la malla gris se ve un abanico de alambres marrones inclinados que no sigue la cuadrícula; parece un segundo paño girado o una textura mal mapeada en ese tramo. **Captura:** `r1/V-015-cerco-alambres-marrones.jpg`. **A quién:** `build-yard.ts` (cerco).

## (c) Verificado sin defectos a la vista
- **Quinta tanda:** los otros 4 colores en F1800 (blanco, azul, verde, rojo): mezclador, tolvas, plataforma y tanque pintados enteros, logo y número legibles (`r1/lamina-colores-F1800.jpg`). Inliner 10x4, 10x6, 15x6 y 25x3 en FP1800 con bypass: dentro de la losa, bypass entre patas (`r1/lamina-inliner-FP1800.jpg`). F1200 con todo activado, tolvas y agua (tapas automáticas, vibradores, bomba, neutralizador, tanque extra, big bag silo): cada pieza apoyada y en su lugar, a tamaño de lámina reducido. Z-fighting: los 6 pares restantes de F1200 (logos, rejilla, portón, estacionamiento, pasto) y 4 pares de FP1200 (cebrado, flecha, cordón, borde de losa) sin cambio de patrón; FS1200 capturado, sin mirar.
- **Cuarta tanda:** z-fighting en F1200 con pares a 2 cm (cebrado y flecha del carril, cordón contra losa, borde de losa, base del kiosco, pie del tanque, pie de tolva): ningún cambio de patrón entre las dos capturas (`r1/lamina-zfighting-F1200-*.jpg`); los otros 6 pares (logos, rejilla, portón, estacionamiento, pasto) están capturados y no los miré. Calidad Low contra High en F1200 (silo, mezclador, cabezal, camión): las mismas piezas en las dos; en Low solo cambian texturas y sombras. Encuadres 1920×925, 6 pasos × 8 modelos: `frame()` dentro del área libre en los 48 casos (sin mirar a ojo). FP1800 con todo activado en primer plano (mezclador, cinta, cabezal, camión): sin nada nuevo, salvo V-003 repetido y V-014.
- **Tercera tanda:** Inliner 10x8 y 25x6 en FP1800 con bypass (órbita alta): entra en la losa, bypass saliendo entre patas, nada cruzado con el cerco. Antracita en F1800: mezclador, tolvas y tanque pintados sin piezas olvidadas en amarillo.
- **Segunda tanda:** todo activado en FS1800, FP2200 (órbita alta) y F1800 (órbita baja): nada flotando ni cruzado a distancia de planta. "See it in action" con pivotante (F1200), con bypass (FP1200) y con mini mix (FS1800): material dentro de la caja, la manga no toca el camión, estado final igual al inicial (láminas `r1/lamina-*-accion-*.jpg`). Bypass FP2200: cola bajo el Inliner, caballetes apoyados, big bag bajo la manga. Tapas automáticas en F1800: rodillos en su lugar. Encuadres 1366×768, 6 pasos × 8 modelos: `frame()` dentro del área libre en los 48 casos; a ojo solo FP1200 (`r1/lamina-1366-FP1200-pasos.jpg`).
- **Agregado tras el primer envío:** F1800 por defecto (órbita alta) sin nada raro. Mini mix en F1200 (salida a 3,6 m): manga sobre la caja, caballete y cilindro bien. Cotas en FS1200: etiquetas legibles y apuntando a lo que dicen. Pivotante 14 m × tope y 6 m × 1,4 m en posición 2: camión apartado, sin cruces a la vista (salvo V-004).
- **Encuadres en iPhone 13 vertical, 6 pasos × 8 modelos:** `frame()` da el sujeto dentro del área libre en los 48 casos; confirmado a ojo solo en FP2200 (`r1/lamina-iphone-FP2200-pasos.jpg`). 1366×768 y 1920×925: en captura, sin mirar. iPhone horizontal: no hecho.
- F1200 por defecto: silo (cono, patas, riostras, escalera, techo), tornillo de punta a punta contra riostras (no las cruza), mezclador, tolvas, tanque, kiosco, vehículo apoyado en el carril, bolardos.
- Cinta hidráulica 6 m y 14 m al tope, fija 1000 de 8 m y fija 800 de 12 m en F1200: caballetes apoyados, cilindro conectado, manga sobre la caja.
- Pivotante 10 m × 2,2 m: a mitad de giro y en posición 2 el camión está apartado; caballete sin bolardos en el barrido.
- Predio F1200: cercos y portones cerrando, horizonte sin cortes en las 4 direcciones, cielo sin costuras, árboles con volumen, ningún objeto del entorno dentro de la losa o el carril.
- "See it in action" F1200 por defecto: el material cae dentro de la caja, el montón no atraviesa la caja, el estado final coincide con el inicial.
- Órbita alta por defecto de FS1200, FS1800, F2200, FP1200, FP1800, FP2200: nada flotando ni fuera de lugar a distancia de planta entera.

## Láminas de contacto
`r1/lamina-<modelo>-def.jpg` (órbita alta de cada uno de los 8 modelos) y `r1/lamina-F1200-accion.jpg`.
