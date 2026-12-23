# Auditoría visual 3D — Ronda 2

- **Sitio auditado:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=7963232be7` (caja negra, solo la URL pública).
- **Referencia de calidad:** `https://piersanti-configurador.matiascolimodio.workers.dev` (solo se miró; no se envió ni guardó nada).
- **Fecha:** 23-12-2026. **Navegador:** Chromium headless con render por software (SwiftShader), una sola instancia a la vez, cerrada al terminar.
- **Carpetas:** capturas en `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/r2/`, guiones en `/home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r2/`, registros en `/home/user/tragro/kobzarenko-demo/auditoria/visual/notas/r2/`.
- **Formulario de pedido:** no se envió ninguna vez.

En las rutas de captura de este informe, `r2/…` abrevia `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/r2/…`.

---

## 1. Verificación de los hallazgos de la ronda 1

Resultado: **15 arreglados, 1 sigue, 2 parciales.**

| Id | Sev. R1 | Hallazgo de la ronda 1 | Estado | Evidencia en la versión nueva |
|---|---|---|---|---|
| V-001 | ALTA | Los esparcidores no dejan nada en el piso | **ARREGLADO** | Con rodillos y con discos queda una mancha de material detrás del acoplado, crece durante la secuencia y sigue al terminar. Visto en TZP-22, 35, 39 y 46. `r2/09-followups/_sheet-B-franja.jpg`, `r2/03-action/_sheet-39-spreader-fan.jpg`, `r2/03-action/_sheet-35-discs-fan.jpg`. Queda una observación menor sobre el ancho (V-023). |
| V-002 | ALTA | Cintas de remolacha en voladizo, sin apoyos | **ARREGLADO** | Las dos cintas tienen viga reticulada, bastidor que sale del chasis, dos cilindros de levante y tensores desde lo alto de la caja. Visto en los 7 modelos. `r2/02-rear/_sheet-TZP-*-*.jpg`, `r2/09-followups/_sheet-D-pila.jpg`. |
| V-003 | MEDIA | La escalera atraviesa la rejilla de la plataforma | **ARREGLADO** | La escalera va por el costado y termina al nivel de la plataforma; baranda, zócalo y cadena en el acceso. `r2/05-options/_sheet-TZP-22-body.jpg`, `r2/05-options/_sheet-TZP-35-body.jpg`. |
| V-004 | MEDIA | Discos Grazioli tapan la barra de luces y no tienen mando | **ARREGLADO** | Con discos las luces, la patente y el disco «40» pasan al panel trasero de la capota; debajo se ve la caja de mando y el cardán amarillo. `r2/09-followups/_sheet-A-esparcidor-mandos.jpg` (fila 3), `r2/02-rear/_sheet-TZP-27-2.jpg`. |
| V-005 | MEDIA | Cartel «Opening the tailgate» en equipos sin portón | **ARREGLADO** | El cartel ahora dice «Opening the rear gate · N m³» en los seis equipos (texto leído del DOM en las 20 combinaciones de `r2/03-action/log.jsonl`); vale tanto para portón como para guillotina. |
| V-006 | MEDIA | El material cae en un lugar y la pila aparece en otro | **ARREGLADO** | La pila nace donde cae el chorro y queda ahí (portón y cinta clamp, TZP-22, 27 y 46). `r2/09-followups/_sheet-D-pila.jpg`, `r2/03-action/_sheet-39-clamp-side.jpg`. |
| V-007 | MEDIA | Terrones del esparcidor facetados, de hasta 0,5 m | **SIGUE** | Siguen siendo poliedros de caras planas; los más grandes superan el alto de la barra de luces. Con discos salen a la altura de la capota, por delante del panel de luces. `r2/09-followups/_sheet-C-terrones.jpg`. Ver detalle más abajo. |
| V-008 | MEDIA | «Steering axle» en TZP-39 (+6.500 €) no cambia ningún píxel | **PARCIAL** | Ahora dibuja una bocha y una barra de mando en la lanza (comparación de píxeles: 13.111 px distintos en la vista de la lanza). En la zona de los ejes no cambia nada: 0 px distintos desde el costado, desde abajo y desde arriba; las ruedas no giran. `r2/09-followups/_sheet-F-eje-direccional-39.jpg`. Ver detalle. |
| V-009 | MEDIA | Las cotas L/H muestran solo el acoplado aunque haya equipo trasero | **ARREGLADO** | Aparece un segundo juego de cotas «(est.)»: TZP-27 + sinfín «L 9.58 m (est.)» y «H 5.08 m (est.)»; TZP-39 + clamp «L 16.27 m (est.)»; TZP-27 + cargador «L 14.94 m (est.)» y «H 4.86 m (est.)»; TZP-22 con 850/40 «W 2.99 m (est.)» y «H 3.6 m (est.)». `r2/09-followups/_sheet-J-cotas.jpg`, `r2/07-modes/_sheet-dims-1.jpg`. Queda un caso suelto (V-024). |
| V-010 | MEDIA | Calidad baja sin sombras y con ruedas poligonales | **ARREGLADO** | En «low» hay sombra de contacto suave bajo la máquina y las ruedas son redondas; «medium» y «high» tienen sombra proyectada. `r2/07-modes/_sheet-quality-27.jpg`, `r2/07-modes/_sheet-quality-39.jpg`. |
| V-011 | MEDIA | Teléfono apaisado 844×390: el visor es una franja | **ARREGLADO** | Diseño partido: visor de unos 490×340 a la izquierda y panel a la derecha. `r2/07-modes/_sheet-landscape.jpg`. |
| V-012 | BAJA | Sinfín en voladizo, sin brazo ni cilindro | **ARREGLADO** | Tiene pórtico con cuna bajo el caño, cilindro y tensor. `r2/02-rear/_sheet-TZP-39-1.jpg`, `r2/02-rear/_sheet-TZP-22-1.jpg`. |
| V-013 | BAJA | En cámara trasera la etiqueta «Body» queda tapada; líneas de cota gruesas | **ARREGLADO** | Líneas finas, etiquetas en pastillas blancas, «Body» visible en la cámara trasera. `r2/07-modes/_sheet-dims-2.jpg`. |
| V-014 | BAJA | La suspensión hidráulica solo se ve desde abajo | **ARREGLADO** | Con «hydraulic» aparecen los acumuladores detrás del último eje, visibles desde la cámara «Axles» y desde el costado (3.942 px distintos en la vista lateral de ejes, 744 px en la vista general). `r2/05-options/_sheet-TZP-39-susp.jpg`. |
| V-015 | BAJA | A 1024×768 la máquina ocupa 15–23 % del visor y el tractor queda tras la tarjeta | **ARREGLADO** | La tarjeta de precio se pliega; la máquina ocupa 85–89 % del ancho libre y el tractor se ve entero en la cámara lateral. `r2/06-framing/_sheet-1024x768-39-def.jpg`. |
| V-016 | BAJA | El mismo tractor para todos los modelos | **ARREGLADO** | Cuatro tamaños según el modelo (largo × alto leídos del sitio): TZP-22 4,00 × 2,75 m; TZP-27/27-3/35/35-3 4,32 × 2,98 m; TZP-39 4,65 × 3,20 m; TZP-46 4,98 × 3,42 m. `r2/04-orbit/_sheet-TZP-22-3-tractor-camaras.jpg`, `r2/04-orbit/_sheet-TZP-39-3-tractor-camaras.jpg`. |
| V-017 | BAJA | Paquete de terminación (portón negro liso, lado en sombra casi negro, barro, tinte naranja, color de lona, muaré de rejilla) | **PARCIAL** | Arreglado: portón con nervaduras y logos, el lado en sombra ya no es negro, lona gris con arcos. Queda: la rejilla de la plataforma se ve semitransparente, como vidrio con rayas blancas; las cubiertas siguen con polvo marrón también en «Studio»; el reverso de la banda de las cintas se ve negro pleno desde atrás. `r2/05-options/_sheet-TZP-22-body.jpg`, `r2/07-modes/_sheet-studio-1.jpg`, `r2/02-rear/_sheet-TZP-46-2.jpg`. Es criterio. |
| V-018 | BAJA | La imagen exportada es el lienzo pelado, sin marca ni modelo | **ARREGLADO** | Dos exportaciones con clic real en «Save image»: PNG de 1020×839 con franja inferior, logo Kobzarenko y «ATLANT TZP-27 · Concept demo». `r2/07-modes/png/export-1-kobzarenko-tzp-TZP-27.png`, `r2/07-modes/png/export-2-kobzarenko-tzp-TZP-27.png`. |

---

## 2. Resumen

- **Capturas generadas:** 2.597 (más 154 hojas de contacto). **Miradas con la herramienta de imágenes:** unas 92 lecturas (hojas de contacto y capturas sueltas), que cubren alrededor de 1.750 capturas. Lo que no se llegó a mirar está en la sección 7.
- **Verificaciones hechas:** 18 hallazgos de la ronda 1 + 7 modelos × todos sus equipos traseros (35 combinaciones, cuatro vistas cada una) + secuencia en 20 combinaciones (más 10 corridas limpias desde las cámaras del sitio, 2 corridas completas con clic real y una en «Studio») + órbita y primeros planos de los 7 modelos + opciones (suplementos, lona, plataforma, cubiertas, cardán, eje direccional, suspensión) + encuadre en 1440×900, 1024×768 y 390×844 con 5 configuraciones + calidades baja/media/alta/auto + «Studio» + cotas + exportación PNG + teléfono vertical y apaisado + comparación de píxeles (eje direccional, suspensión, parpadeo).
- **Comprobaciones del propio sitio:** `__kz.collisions()` devolvió vacío en las 35 combinaciones modelo × equipo; sin errores de consola en la carga.
- **Hallazgos abiertos en esta ronda:** 0 bloqueantes, 0 altos, **3 medios** (V-007 que sigue, V-019, V-020) y **10 bajos** (V-008 y V-017 parciales, V-021 a V-028). Seis de los bajos son de criterio (V-017, V-022, V-023, V-025, V-027, V-028).

La versión nueva mejoró mucho respecto de la ronda 1: los equipos traseros ya tienen estructura creíble, la secuencia deja pila o mancha donde corresponde, las cotas contemplan el equipo y los encuadres fijos están bien en los tres tamaños. Lo que queda está casi todo en la secuencia «See it in action»: tomas que tapan el producto y material con aspecto de piedra.

---

## 3. Tabla de hallazgos abiertos

| Id | Sev. | Zona | Hallazgo | Reproducido en |
|---|---|---|---|---|
| V-007 | MEDIA | Secuencia | Los terrones del esparcidor siguen siendo poliedros facetados, algunos de 0,4–0,5 m (sigue de la ronda 1) | TZP-39 rodillos, TZP-27 rodillos, TZP-39 discos |
| V-019 | MEDIA | Secuencia | Con sinfín, el camión estaciona del lado de la cámara y en la toma final tapa el acoplado | TZP-22, TZP-39, TZP-46, desde dos cámaras de partida |
| V-020 | MEDIA | Secuencia | En la tercera toma (vista alta desde atrás) el acoplado queda chico arriba a la izquierda, en parte detrás de la tarjeta de precio | TZP-39 rodillos, TZP-39 discos, TZP-22 rodillos, TZP-39 sinfín, TZP-39 cargador, y en «Studio» |
| V-008 | BAJA | Opciones | «Steering axle» en TZP-39: solo se ve en la lanza; en los ejes no cambia nada y las ruedas no giran (parcial de la ronda 1) | TZP-39 con y sin tractor |
| V-017 | BAJA | Terminación | Rejilla de plataforma con aspecto de vidrio, cubiertas con polvo en «Studio», reverso de banda negro pleno (parcial de la ronda 1, criterio) | TZP-22, TZP-35, TZP-39, TZP-46 |
| V-021 | BAJA | Secuencia | En la segunda toma (vista desde arriba) el tractor queda cortado abajo, bajo la barra de herramientas | TZP-39 esparcidor, TZP-27 cargador, «Studio», teléfono apaisado |
| V-022 | BAJA | Secuencia | Al terminar de esparcir, la vista final no muestra la franja esparcida (criterio) | TZP-39 rodillos, TZP-39 discos, TZP-22 |
| V-023 | BAJA | Secuencia | La mancha esparcida mide unos 10–12 m de ancho, igual con rodillos que con discos; lo publicado es 18 y 24 m (criterio, medición aproximada) | TZP-39 rodillos, TZP-39 discos, TZP-22, TZP-35 discos |
| V-024 | BAJA | Cotas | Con cinta clamp la cota de alto sigue en 3,57 m aunque la punta de la cinta llega a 3,71 m | TZP-35, TZP-39 |
| V-025 | BAJA | Opciones | El juego de cardanes solo se ve con el tractor a la vista; con el tractor oculto no aparece nada (criterio) | TZP-22, TZP-39 |
| V-026 | BAJA | Encuadre móvil | En teléfono vertical la punta del sinfín queda debajo de la pastilla «Compare» | TZP-39 sinfín, TZP-27 sinfín, 390×844 |
| V-027 | BAJA | Secuencia | Camión de juguete, pila de remolacha con aspecto de ripio y carga que sale como bloque rígido (criterio) | TZP-22, 27, 39, 46 |
| V-028 | BAJA | Cámaras | Cámara «Inside» en penumbra con la lona cerrada (criterio) | TZP-39 (lona y plataforma), TZP-46, TZP-22 |

---

## 4. Detalle de cada hallazgo

En todos los casos la URL es `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=7963232be7` y el viewport 1440×900 salvo que se indique otro. Los estados se pueden preparar con el gancho `__kz` (solo para preparar y leer); los hallazgos de secuencia también se vieron con clic real en «See it in action».

### V-007 — Los terrones del esparcidor siguen pareciendo piedras (MEDIA, sigue de la ronda 1)

- **Pasos:** paso 2 → «Manure spreader» (o «Manure spreader with discs») → «See it in action» → mirar de cerca la parte trasera entre los segundos 4 y 9.
- **Preparación equivalente:** `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'}); __kz.action.seek(4.5)`.
- **Para repetir la vista:** `__kz.look([-10.2,2.4,-5],[-6.8,1.2,0])` (cerca) y `__kz.look([-6.8,12.6,-6.1],[-6.8,0,0])` (desde arriba). Con discos: `__kz.look([-10.8,2.4,-5],[-7.3,1.2,0])`.
- **Esperado:** material suelto, fino y fibroso, que sale del órgano de trabajo (rodillos o discos).
- **Obtenido:** poliedros marrones de caras planas. Los más grandes, apoyados en el piso junto al paragolpes, son más altos que la barra de luces (del orden de 0,4–0,5 m). Con discos los terrones salen a la altura de la capota cerrada, por delante del panel donde ahora están las luces, y no desde los discos que están abajo. Desde lejos y desde arriba el efecto general es aceptable; de cerca se nota.
- **Segunda y tercera reproducción:** TZP-27 rodillos y TZP-39 discos, mismos tiempos.
- **Captura:** `r2/09-followups/_sheet-C-terrones.jpg`.

### V-019 — Con sinfín, el camión tapa el acoplado en la toma final (MEDIA)

- **Pasos:** paso 2 → «Reloading auger» → cámara «Overview» → «See it in action» → esperar hasta «Unloading complete».
- **Preparación equivalente:** `__kz.set({model:'TZP-22', rear_unit:'reloading_auger'}); __kz.step(0); __kz.camera('overview'); __kz.action.seek(21.3)`. No hace falta `look`: es la cámara del sitio (pose leída en TZP-22: `[14.4,6.2,-20.9]` mirando a `[2,1.6,-1.1]`; en TZP-39: `[18.3,7.1,-25.6]` → `[2.6,1.3,-0.5]`).
- **Esperado:** que al terminar se vea el acoplado, que es lo que se vende, con el camión como acompañante.
- **Obtenido:** el camión estaciona del lado de la cámara. En TZP-22 tapa casi todo el acoplado (solo asoman el frente y el sinfín); en TZP-39 y TZP-46 tapa la mitad trasera. Arrancando desde la cámara del paso 2 pasa lo mismo: en TZP-22 el camión llena el cuadro y del acoplado solo se ve el caño. El camión queda ahí después de terminar, hasta que se vuelve a reproducir o se cambia algo.
- **Reproducciones:** TZP-22, TZP-39 y TZP-46, cada uno desde «Overview» y desde la cámara del paso 2 (6 corridas).
- **Captura:** `r2/03b-action-clean/_sheet-hallazgos-secuencia.jpg` (fila 1), `r2/03b-action-clean/22-auger__overview-t213.jpg`, `r2/03b-action-clean/22-auger__step1-t213.jpg`.

### V-020 — En la tercera toma el acoplado queda chico y en parte detrás de la tarjeta de precio (MEDIA)

- **Pasos:** paso 2 → «Manure spreader» → «See it in action» → mirar entre los segundos 11 y 15 (cartel «Stage 2: front wall pushes to the rear»).
- **Preparación equivalente:** `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'}); __kz.step(0); __kz.camera('overview'); __kz.action.seek(13.5)`. La cámara la pone la secuencia (pose leída: `[-41.8,14.4,-13.4]` mirando a `[-13.7,0.2,1.5]`).
- **Esperado:** que el momento principal de la descarga muestre la máquina entera y bien de tamaño.
- **Obtenido:** la toma encuadra la mancha en el piso; el acoplado queda chico en la esquina superior izquierda, con el frente y el tractor tapados por la tarjeta de precio. Con sinfín y con cargador de remolacha la misma toma la llena el camión y el acoplado queda detrás de la tarjeta.
- **Reproducciones:** TZP-39 rodillos, TZP-39 discos, TZP-22 rodillos, TZP-39 sinfín, TZP-39 cargador; también en «Studio» (TZP-39 rodillos, segundo 12).
- **Captura:** `r2/03b-action-clean/_sheet-hallazgos-secuencia.jpg` (fila 2 y última de la fila 3), `r2/07-modes/_sheet-studio-3.jpg`.

### V-008 — «Steering axle» en TZP-39 casi no se ve (BAJA, parcial de la ronda 1)

- **Pasos:** TZP-39 → paso 4 → activar «Steering axle» (+6.500 €) → mirar los ejes y la lanza.
- **Preparación equivalente:** `__kz.set({model:'TZP-39', steering_axle:true})` contra `steering_axle:false`, tractor oculto.
- **Para repetir la vista:** lanza de costado `__kz.look([hx-0.5,1.6,-4.5],[hx-1.5,0.9,0])` con `hx = __kz.plan().eye[0]`; ejes de costado `__kz.look([am,1.0,-6],[am,0.8,0])` con `am` = centro de `__kz.plan().axles`.
- **Esperado:** que una opción de 6.500 € se note donde uno la busca (en los ejes) o que la cámara del paso lleve a donde está el cambio.
- **Obtenido:** aparece una bocha de enganche y una barra de mando en la lanza (13.111 px distintos de costado, 6.954 px desde arriba). En los ejes no cambia nada: 0 px distintos de costado, desde abajo y desde arriba, 43 px desde atrás; la vista general cambia en 915 px sobre 855.780. Las ruedas no se dibujan giradas en ningún modelo. Como control, en TZP-35 la misma opción sí cambia la zona de ejes (14.988 px de costado).
- **Reproducciones:** TZP-39 sin tractor (8 vistas) y con tractor (4 vistas).
- **Captura:** `r2/09-followups/_sheet-F-eje-direccional-39.jpg`; números en `/home/user/tragro/kobzarenko-demo/auditoria/visual/notas/r2/09.log`.

### V-017 — Restos del paquete de terminación (BAJA, parcial de la ronda 1, criterio)

- **Rejilla de la plataforma:** se ve semitransparente, como vidrio con rayas blancas, en vez de metal desplegado. `__kz.set({model:'TZP-22', cover:'platform'})`, vista frontal alta. `r2/05-options/_sheet-TZP-22-body.jpg`, `r2/05-options/_sheet-TZP-35-body.jpg`.
- **Cubiertas en «Studio»:** conservan el polvo marrón del campo sobre el fondo gris limpio. `r2/07-modes/_sheet-studio-1.jpg`, `r2/07-modes/_sheet-studio-2.jpg`.
- **Reverso de la banda de las cintas:** negro pleno, sin detalle, visto desde atrás. `r2/02-rear/_sheet-TZP-46-2.jpg`, `r2/02-rear/_sheet-TZP-39-2.jpg`.
- **Esperado:** materiales que se lean como lo que son también de cerca.

### V-021 — En la segunda toma el tractor queda cortado abajo (BAJA)

- **Pasos:** cualquier equipo → «See it in action» → mirar entre los segundos 4 y 8 (vista desde arriba).
- **Preparación equivalente:** `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'}); __kz.action.seek(6)`.
- **Esperado:** conjunto entero dentro del cuadro libre.
- **Obtenido:** el tractor queda cortado por el borde inferior, debajo de la barra de herramientas.
- **Reproducciones:** corridas con clic real en TZP-39 esparcidor y TZP-27 cargador; TZP-39 en «Studio»; teléfono apaisado.
- **Captura:** `r2/03b-action-clean/_sheet-real-39-spreader.jpg`, `r2/03b-action-clean/_sheet-real-27-reloader.jpg`, `r2/07-modes/_sheet-studio-3.jpg` (segundo 6).

### V-022 — Al terminar de esparcir no se ve lo esparcido (BAJA, criterio)

- **Pasos:** «Manure spreader» → «Overview» → «See it in action» → esperar al final.
- **Preparación equivalente:** `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'}); __kz.step(0); __kz.camera('overview'); __kz.action.seek(21.3)`.
- **Esperado:** que la última imagen muestre el resultado del trabajo.
- **Obtenido:** la secuencia vuelve a la vista de partida, donde la franja queda detrás del acoplado y fuera de cuadro; parece que no hubiera pasado nada. Con portón o cinta clamp esto no ocurre: la pila se ve.
- **Reproducciones:** TZP-39 rodillos, TZP-39 discos, TZP-22 rodillos.
- **Captura:** `r2/03b-action-clean/_sheet-hallazgos-secuencia.jpg` (fila 3, primera), `r2/03b-action-clean/_sheet-overview-39.jpg`.

### V-023 — La mancha esparcida es angosta e igual para rodillos y discos (BAJA, criterio)

- **Preparación:** `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'}); __kz.action.seek(21.3)`; vista alta `__kz.look([rx-12,44,0.1],[rx-12,0,0])` con `rx = __kz.plan().rear[0]` (el sitio la corrige a una vista oblicua).
- **Esperado:** una franja que acompañe lo publicado (18 m y 24 m de ancho de esparcido) y que se distinga entre rodillos y discos.
- **Obtenido:** mancha en abanico de unos 10 m de ancho con rodillos y unos 12 m con discos, medida sobre captura oblicua tomando el ancho del acoplado como escala (medición aproximada, bordes difusos). El acoplado no avanza mientras esparce, así que queda un abanico y no una franja. La secuencia se presenta como ilustrativa; lo anoto como criterio.
- **Reproducciones:** TZP-39 rodillos, TZP-39 discos, TZP-22 rodillos, TZP-35 discos.
- **Captura:** `r2/09-followups/_sheet-B-franja.jpg`.

### V-024 — Con cinta clamp no se actualiza la cota de alto (BAJA)

- **Pasos:** TZP-39 → «Beet conveyor (clamp builder)» → «Dimensions» → cámara lateral.
- **Preparación equivalente:** `__kz.set({model:'TZP-39', rear_unit:'beet_clamp'}); __kz.view({show_dimensions:true}); __kz.camera('side')`.
- **Esperado:** «H … (est.)» cuando el equipo supera el alto del acoplado, como ya pasa con el sinfín (5,08 m) y el cargador (4,86 m).
- **Obtenido:** etiquetas «L 11.6 m | W 2.7 m | H 3.57 m | Body 9.6 m | L 16.27 m (est.)». El punto más alto del equipo según el propio sitio (`__kz.plan().rear[1]`) es 3,71 m, 14 cm por encima de la cota mostrada. Nota aparte: el ancho se muestra «2.7 m» (el dato es 2,695) mientras largo y alto llevan dos decimales.
- **Reproducciones:** TZP-39 y TZP-35 («H 3.57 m», punta a 3,71 m en ambos).
- **Captura:** `r2/09-followups/_sheet-J-cotas.jpg` (primeras dos).

### V-025 — El juego de cardanes desaparece al ocultar el tractor (BAJA, criterio)

- **Pasos:** TZP-39 → activar «Shaft set» → apagar «Tractor».
- **Preparación equivalente:** `__kz.set({model:'TZP-39', shaft_set:true}); __kz.view({show_vehicle:false})`; vista `__kz.look([hx-0.5,1.6,-4.5],[hx-1.5,0.9,0])`.
- **Esperado:** ver el cardán apoyado en su soporte sobre la lanza, ya que es un ítem que se cobra.
- **Obtenido:** con tractor se ve el cardán amarillo entre tractor y lanza; con el tractor oculto no hay nada que indique que el juego está incluido.
- **Reproducciones:** TZP-22 y TZP-39.
- **Captura:** `r2/05-options/_sheet-TZP-39-shaft.jpg` (fila 3), `r2/05-options/_sheet-TZP-22-shaft.jpg`.

### V-026 — En teléfono vertical la punta del sinfín queda bajo «Compare» (BAJA)

- **Viewport:** 390×844. **Pasos:** paso 2 → «Reloading auger» → «Overview».
- **Preparación equivalente:** `__kz.set({model:'TZP-39', rear_unit:'reloading_auger'}); __kz.step(0); __kz.camera('overview')`.
- **Esperado:** máquina completa dentro de la zona libre del visor.
- **Obtenido:** el extremo del caño del sinfín queda debajo de la pastilla flotante «Compare». El propio sitio informa que el sujeto está dentro del rectángulo libre (`__kz.frame()`), de modo que esa pastilla no está descontada.
- **Reproducciones:** TZP-39 sinfín y TZP-27 sinfín.
- **Captura:** `r2/06-framing/_sheet-390x844-39-auger.jpg`, `r2/07-modes/_sheet-portrait.jpg`.

### V-027 — Elementos de acompañamiento de la secuencia por debajo del nivel del acoplado (BAJA, criterio)

- **Camión:** cabina blanca de caja lisa y caja gris sin detalle; en la toma final ocupa tanto cuadro como el acoplado y baja el nivel del conjunto. `r2/03b-action-clean/_sheet-hallazgos-secuencia.jpg`.
- **Pila de remolacha:** textura fina gris-beige, parecida a ripio, mientras lo que cae de la cinta son bultos marrones grandes; no parecen el mismo material. `r2/09-followups/_sheet-D-pila.jpg` (filas 1 y 2).
- **Carga con portón:** sale por atrás como un bloque de paredes verticales que conserva la forma de la caja, con bolitas que se desprenden. `r2/09-followups/_sheet-D-pila.jpg` (filas 3 y 4, cuarta columna).
- **Preparación:** `__kz.set({model:'TZP-46', rear_unit:'beet_clamp'}); __kz.action.seek(13.5); __kz.look([-8.4,1.7,-9.0],[-8.4,1.2,0])`.

### V-028 — Cámara «Inside» en penumbra con la lona cerrada (BAJA, criterio)

- **Pasos:** paso 3 → lona con arcos (o lona con plataforma) → «Cameras» → «Inside» (clic real).
- **Preparación equivalente:** `__kz.set({model:'TZP-39', cover:'guides'}); __kz.camera('inside')`.
- **Esperado:** un interior que invite a mirar: piso, pared frontal y arcos con algo de luz.
- **Obtenido:** sin lona la vista es luminosa (cielo abierto). Con la lona cerrada todo queda en penumbra pareja, verde oscuro y azul apagado; las formas se leen pero la vista se ve apagada y la tarjeta de precio tapa buena parte de la pared izquierda, que es lo que más cuadro ocupa. No es un error: es una vista poco lucida.
- **Reproducciones:** TZP-39 con lona, TZP-39 con plataforma, TZP-46 con lona, TZP-22 con lona y suplementos.
- **Captura:** `r2/10-inside/_sheet-inside.jpg`.

---

## 5. Lo que se revisó y está bien

- **Siete modelos:** proporciones coherentes entre sí, cantidad de ejes correcta, rótulo del modelo en el costado, cinta reflectiva, luces, caja de herramientas, escalera, pie de apoyo (en el piso sin tractor, levantado con tractor), mangueras entre tractor y acoplado.
- **Seis equipos traseros en todos los modelos que los admiten** (35 combinaciones), vistos de costado, de atrás y en dos tres cuartos: sin piezas flotando ni cruzadas a simple vista y sin colisiones según el sitio.
- **Opciones:** suplementos (laterales y portón más altos), lona gris con arcos, plataforma con baranda, cubiertas (cambian el ancho, el texto del flanco y los guardabarros), suspensión hidráulica, cardán con tractor.
- **Secuencia:** cartel por etapas, pila y mancha persistentes, camión que llega y se llena con sinfín y cargador, botón que pasa a «Stop» y luego a «Play again», «Stop» a mitad de camino devuelve todo al estado inicial, cambio de equipo después de la secuencia sin restos en escena. Funciona también en «Studio».
- **Encuadre de las cámaras fijas:** en 1440×900, 1024×768 y 390×844 el sujeto queda siempre dentro del rectángulo libre; ocupa 89–91 % del ancho en «Overview» y «Side», 50–83 % en «Rear», 58–76 % en «Axles».
- **Calidades:** baja con sombra de contacto, media y alta con sombra proyectada; «auto» eligió baja en este contenedor.
- **«Studio»:** fondo gris claro limpio con sombras.
- **Resumen:** las tres miniaturas (general, lateral, trasera) corresponden a la configuración elegida. `r2/09-followups/_sheet-E-resumen.jpg`.
- **Parpadeo de superficies:** en las 4 parejas con más diferencia de píxeles no se ve ningún patrón de parpadeo; las diferencias son paralaje del piso. `r2/08-zfight/_sheet-peores.jpg`.

---

## 6. Qué baja más la calidad percibida frente a Piersanti

Ordenado por impacto.

1. **La secuencia esconde el producto en sus momentos clave.** La tercera toma lo deja chico y detrás de la tarjeta; con sinfín, el final lo tapa el camión (V-019, V-020). En Piersanti la máquina ocupa cerca del 70 % del ancho del visor todo el tiempo.
2. **Material de descarga con aspecto de piedra.** Terrones facetados, pila de remolacha como ripio, carga que sale en bloque (V-007, V-027). En Piersanti el cultivo y la franja cosechada se leen como lo que son.
3. **Menor densidad de detalle mecánico.** Superficies grandes y lisas, pocos elementos chicos (bulones, mangueras, soportes, calcos). Piersanti tiene mucho más detalle por metro de máquina.
4. **Camión de acompañamiento de juguete** al lado de un acoplado bastante más trabajado; cuando ocupa medio cuadro se nota (V-027).
5. **El trabajo es estático y sin datos en vivo.** El acoplado esparce parado y deja un abanico; no hay indicadores que cambien durante la secuencia. Piersanti muestra km/h, ha/h y t/h mientras la máquina avanza.
6. **Opciones que se pagan y casi no se ven:** eje direccional de TZP-39 y cardán sin tractor (V-008, V-025).
7. **Dos escenas (campo y estudio) contra tres** (estudio, campo y ruta); y en «Studio» las cubiertas siguen embarradas (V-017).
8. **Materiales chatos de cerca:** rejilla de plataforma como vidrio, reverso de banda negro pleno, interior apagado con lona (V-017, V-028).

A favor de esta demo: el campo (fardos, silos, galpón, árboles) está al nivel del de Piersanti o mejor, y el tractor tiene interior de cabina y dibujo en las cubiertas.

---

## 7. Lo que no se pudo probar o no se llegó a mirar

**No se pudo probar por el entorno (render por software, sin GPU):**

- Fluidez de la secuencia en tiempo real: en este contenedor una corrida con clic real rinde unos 4 cuadros útiles; no puedo opinar sobre saltos ni tirones.
- Qué calidad elige «auto» en un equipo con GPU real (acá eligió baja).
- Tiempo de aparición de las miniaturas del resumen: en 2 de 3 aperturas seguían en blanco 6 segundos después del clic, sin indicador de carga; aparecieron después. Puede ser solo lentitud del contenedor. No lo cuento como hallazgo.
- Estado del botón al terminar una corrida larga con clic real: en una corrida quedó en «Play again» y en otra lo leí en «See it in action» tras una espera larga; no concluyente.
- Pantalla completa y gestos táctiles de órbita y zoom: no probados.

**Hecho a medias:**

- En el recorrido de encuadre, 20 de 137 acciones de cambio de paso cayeron al gancho `__kz.step()` porque el clic real sobre el paso no respondió a tiempo (sobre todo pasos 1 a 3 en escritorio). Las cámaras sí se cambiaron con clic real.
- En la prueba de la cámara «Inside», 1 de 5 cambios de cámara cayó al gancho `__kz.camera()` (el caso sin lona); los cuatro con lona fueron con clic real.
- La mayoría de las capturas de secuencia se tomaron con `__kz.action.seek()`. Con clic real hubo 3 corridas (TZP-39 esparcidor, TZP-27 cargador, TZP-39 sinfín) más una prueba de «Stop».

**Generado pero no mirado (queda en disco):**

- Órbita y primeros planos (`r2/04-orbit/`): las cuatro hojas de TZP-35; hojas 1 a 3 de TZP-35-3; hojas 1 y 4 de TZP-39; hojas 1 a 3 de TZP-46; hojas 2 y 3 de TZP-27; hojas 2 a 4 de TZP-27-3. De TZP-35 solo vi los equipos traseros, la plataforma y la secuencia con discos.
- Opciones (`r2/05-options/`): cubiertas de TZP-27, 27-3, 35, 35-3, 39 y 46; eje direccional de TZP-35 y 35-3 (solo el número de la comparación en TZP-35); cardán de TZP-46; suplementos y lona de TZP-27, 27-3, 35-3 y 46.
- Encuadre (`r2/06-framing/`): 9 de 15 hojas (TZP-22 en los tres tamaños, TZP-27 cargador en los tres, 1024×768 con sinfín y con clamp, 390×844 con clamp). De esas tengo solo los números del sitio, que dan bien.
- Secuencia (`r2/03-action/`): miré la mayoría de las 46 hojas pero no llevé registro exacto; no puedo asegurar que todas.
- Cotas: `r2/07-modes/_sheet-dims-3.jpg`.
- Parpadeo: 38 de las 42 parejas; las imágenes de la comparación de suspensión (solo los números).

**No hecho:**

- Envío del formulario de pedido (indicado en el encargo).
- Comparación lado a lado con las fotos del fabricante: no están en el repositorio y no se consultaron sitios externos fuera de Piersanti.

---

## 8. Guiones

En `/home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r2/`:

| Guion | Qué hace |
|---|---|
| `lib.mjs`, `common.mjs`, `views.mjs` | Utilidades, lista de modelos, equipos y cubiertas, vistas |
| `00-probe.mjs`, `00b-probe.mjs` | Sondeo inicial del sitio y del gancho |
| `01-piersanti.mjs`, `01b-piersanti.mjs` | Capturas de la referencia (solo mirar) |
| `02-rear.mjs` | 7 modelos × equipos traseros, cuatro vistas |
| `03-action.mjs`, `03b-action-clean.mjs` | Secuencia en 20 combinaciones; corridas limpias desde cámaras del sitio y con clic real |
| `04-orbit.mjs` | Órbita, primeros planos, tractor y cámaras por modelo |
| `05-options.mjs` | Opciones de caja, cubiertas, eje direccional, suspensión, cardán |
| `06-framing.mjs` | Encuadre por paso y por cámara en tres tamaños |
| `07-modes.mjs` | Calidades, «Studio», cotas, exportación, teléfono |
| `08-zfight.mjs` | Parejas de capturas para buscar parpadeo |
| `09-followups.mjs` | Seguimientos: mandos del esparcidor, franja, terrones, pila, comparación de píxeles, cotas, resumen, corrida con clic real |
| `10-inside.mjs` | Cámara «Inside» con y sin lona, elegida con clic real |

Los registros de cada corrida están en `/home/user/tragro/kobzarenko-demo/auditoria/visual/notas/r2/`.
