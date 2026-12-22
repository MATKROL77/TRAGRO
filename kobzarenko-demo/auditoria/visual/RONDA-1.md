# Auditoría visual 3D — Ronda 1

Configurador Kobzarenko ATLANT TZP (7 modelos). Auditoría de caja negra sobre el sitio publicado: solo mirar y reportar.

- **Sitio auditado:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=2f749dfeef`
- **Referencias de calidad (no auditadas):** `https://configurador-semirremolques.matiascolimodio.workers.dev` y `https://fibo-collect-demo.matiascolimodio.workers.dev`
- **Carpeta de trabajo:** `/home/user/tragro/kobzarenko-demo/auditoria/visual/` (capturas en `capturas/`, scripts en `scripts/`, notas en `notas/`)
- **Entorno:** Chromium sin interfaz con render por software (SwiftShader, sin GPU), una sola instancia de navegador por vez. Viewport 1440×900 salvo que se indique otro. En ese tamaño el lienzo 3D mide 1020×839 px.
- **Alcance de cierre:** la ronda se cerró por pedido de la coordinación con lo ya visto, más una única tanda corta de segunda reproducción (`scripts/11-confirm.mjs`). No se hicieron barridos nuevos. El detalle de remolque, tractor y campo se está rehaciendo, así que el informe prioriza choques entre piezas, piezas flotando, proporción y mecánica por modelo y por equipo trasero, cámara y secuencia.
- **Formulario de pedido:** no se envió ninguna vez.

## 1. Resumen

| Dato | Valor |
|---|---|
| Capturas generadas | 1.026 capturas individuales + 132 hojas de contacto (1.158 archivos) |
| Imágenes abiertas y miradas | 97 (unas 75 hojas de contacto y 22 capturas sueltas), que cubren unas 650 capturas individuales |
| Verificaciones | 38: 20 que dieron bien (sección 4) y 18 con hallazgo. Incluyen 3 barridos numéricos: 346 combinaciones, 48 encuadres y 7 fichas de medidas |
| Hallazgos | 18 |
| BLOQUEANTE | 0 |
| ALTA | 2 |
| MEDIA | 9 |
| BAJA | 7 |

Lectura corta: no encontré nada que rompa la demo. No hay choques reportados por el propio sitio en 346 combinaciones, las ruedas tocan el piso, las medidas dibujadas coinciden con la ficha y el encuadre nunca deja la máquina fuera del área libre. Lo que más pesa es de mecánica y de secuencia: las cintas remolacheras cuelgan 5 m sin ningún apoyo, los esparcidores no dejan nada en el piso, la escalera atraviesa la plataforma, los discos tapan las luces y el cartel de la secuencia dice "tailgate" con equipos que no tienen portón.

### Cómo repetir cualquier captura

Abrir la URL, esperar `document.documentElement.dataset.scene === 'ready'` y en la consola:

```js
__kz.set({ ...opciones indicadas en el hallazgo... });
__kz.view({ show_vehicle: false });        // solo si el hallazgo dice "sin tractor"
__kz.action.seek(t);                        // solo si el hallazgo indica un tiempo de secuencia
__kz.look([x,y,z],[x,y,z]);                 // cámara indicada en el hallazgo
```

Ejes: x hacia adelante (tractor en +x), y hacia arriba, z lateral (−z es el lado izquierdo). Metros. El sitio no me dio una URL con parámetros por configuración que haya verificado, así que cada hallazgo indica la URL base más el `__kz.set({...})` equivalente; los pasos con clics reales están descritos al lado.

## 2. Tabla de hallazgos

| Id | Severidad | Tema | Hallazgo | Reproducciones |
|---|---|---|---|---|
| V-001 | ALTA | Secuencia | Los dos esparcidores no dejan nada en el piso: la carga (30–46 m³) desaparece y al final el campo queda limpio | 4 (TZP-39, TZP-39 con guías, TZP-22, TZP-27) |
| V-002 | ALTA | Mecánica / pieza flotando | Cintas remolacheras (clamp y reloader) en voladizo de 4,7–5,7 m sin tirantes, cilindros ni patas | 4 modelos (39, 27, 35, 46) |
| V-003 | MEDIA | Choque entre piezas | La escalera atraviesa la rejilla de la plataforma de observación y termina a media baranda | 3 (TZP-39 con y sin suplementos, TZP-22) |
| V-004 | MEDIA | Mecánica | Discos Grazioli: tapan la barra de luces vistos de atrás y no tienen accionamiento visible | 3 modelos (39, 27, 35) |
| V-005 | MEDIA | Secuencia | Cartel "Opening the tailgate" en equipos que no tienen portón | 4 (sinfín 39, cinta 27, esparcidor 46, discos 35) |
| V-006 | MEDIA | Secuencia | Al empezar la descarga el material cae pegado al remolque y la pila aparece separada, unos 2,5–3 m más atrás | 2 modelos (39, 27) + sinfín 39 |
| V-007 | MEDIA | Proporción | Terrones del esparcidor: poliedros facetados de hasta medio metro, algunos al costado de la caja | 2 modelos (39, 27) |
| V-008 | MEDIA | Opción sin efecto | "Steering axle" en TZP-39 (+6.500 €) no cambia un solo píxel del dibujo | 2 corridas, 8 vistas |
| V-009 | MEDIA | Cotas | Con equipo trasero las cotas L y H siguen mostrando la medida del remolque solo, sin aclaración | 3 (39 sinfín, 27 sinfín, 35 cinta) |
| V-010 | MEDIA | Calidad baja | En calidad "low" no hay ninguna sombra (la máquina parece flotar) y las ruedas se ven poligonales | 2 modelos (39, 27) |
| V-011 | MEDIA | Cámara / encuadre | Celular horizontal (844×390): franja útil de 710×140 px, la barra tapa el tercio inferior y el cartel de ayuda pisa la máquina | 2 cargas |
| V-012 | BAJA | Mecánica | Sinfín: tubo de 4,5 m en voladizo con un soporte chico, sin brazo ni cilindro; cruza el borde de la tolva | 3 modelos (39, 22, 46) |
| V-013 | BAJA | Cotas / cámara | En la cámara trasera la etiqueta "Body" queda bajo el encabezado o la tarjeta de precio; líneas de cota muy gruesas cerca de la cámara | 3 (39, 39 completo, 35 cinta) |
| V-014 | BAJA | Opción poco visible | Suspensión hidráulica (+7.500 €): solo se nota mirando desde abajo del chasis | 2 corridas |
| V-015 | BAJA | Cámara / encuadre | A 1024×768 la máquina ocupa 15–23 % del lienzo; en la cámara lateral el tractor queda detrás de la tarjeta de precio | 1 barrido por tamaño (criterio) |
| V-016 | BAJA | Proporción | Mismo tractor (porte 250–300 hp) para todos los modelos; queda grande al lado de la TZP-22 | Criterio; el tractor se está rehaciendo |
| V-017 | BAJA | Terminación | Paquete de detalle: portón negro sin relieve, lado en sombra casi negro, textura de barro manchada, tinte naranja, lona casi del color de la caja, rejilla con muaré | Varias vistas; en rehacer |
| V-018 | BAJA | Guardar imagen | La imagen exportada es el lienzo pelado (1020×839), sin marca, modelo ni medidas | Visto una vez (un solo clic real) |

## 3. Detalle de cada hallazgo

### V-001 — Los esparcidores no dejan nada en el piso (ALTA)

- **Dónde:** equipos "Manure spreading unit" y "Manure spreading unit with Grazioli discs". Visto en TZP-39, TZP-39 con lona con guías, TZP-22 y TZP-27. La variante con discos la vi en una sola hoja (TZP-39).
- **Pasos:** paso 2 "Rear unit" → elegir "Manure spreading unit" → botón "See it in action" → mirar de lejos hasta el final. Equivalente: `__kz.set({model:'TZP-39', rear_unit:'manure_spreader'}); __kz.action.seek(10.5)` y después `seek(21)`.
- **URL:** base (`…/?v=2f749dfeef`). **Viewport:** 1440×900.
- **Esperado:** según `SUPUESTOS.md` (sección 3) se dibuja un abanico de 15 m de largo por el ancho de trabajo publicado (18 o 24 m), y por coherencia con los otros equipos el material descargado debería quedar a la vista al terminar.
- **Obtenido:** durante la descarga solo se ven terrones sueltos volando, sin alfombra ni abanico en el piso. Al terminar (t = 21 s) el campo queda exactamente igual que al empezar: la carga entera desapareció. En portón, sinfín y cintas la pila sí queda.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/39-wide/manure_spreader-t10.5__actFan.jpg` — `look([-31.75,17,-21],[-12.75,0.5,0])`, t = 10,5
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/39-wide/_sheet-manure_spreader.jpg` (toda la secuencia; último cuadro t = 21 con la misma cámara)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/39-covers/_sheet-spreader-guides.jpg` (TZP-39 + `cover:'guides'`)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/22/_mix.jpg` (TZP-22)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/spreader-27-t21__actFan.jpg` — TZP-27, `look([-30.5,17,-21],[-11.5,0.5,0])`, t = 21 (hoja `11-confirm/_sheet-spreader27.jpg`)

### V-002 — Cintas remolacheras en voladizo, sin ningún apoyo (ALTA)

- **Dónde:** "Beet conveyor (clamp builder)" y "Beet reloader". Visto en TZP-39, TZP-27, TZP-35 y TZP-46.
- **Pasos:** paso 2 → "Beet conveyor (clamp builder)" → cámara lateral o trasera. Equivalente: `__kz.set({model:'TZP-39', rear_unit:'beet_clamp'})`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** una cinta de ese largo necesita algo que la sostenga y la levante: tirantes, cilindros hidráulicos, bastidor o pata. Es además la pieza protagonista del equipo.
- **Obtenido:** la cinta sale inclinada desde la base de la tolva trasera y queda colgando. En TZP-39 sobresale unos 4,7 m (clamp) y 5,7 m (reloader) detrás del remolque; en TZP-35 el gancho de prueba da la punta en x = −9,07 m y a 3,71 m de alto. No hay tirantes, cilindros ni patas; el reloader solo tiene un tirante fino cerca del pico. Desde cualquier ángulo se lee como pieza flotando.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-39/_sheet-beet_clamp.jpg`; suelta `beet_clamp__rearSideL.jpg` — `look([-10.62,2.2,-8.5],[-10.62,2.4,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-39/_sheet-beet_reloader.jpg`; suelta `beet_reloader__rearSideL.jpg` — `look([-11.69,2.2,-8.5],[-11.69,2.4,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-27/_sheet-units.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-46/_sheet-beet_clamp.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/dims-TZP-35-beet_clamp-overview.jpg` (TZP-35, cámara "overview" del sitio)

### V-003 — La escalera atraviesa la plataforma de observación (MEDIA)

- **Dónde:** cubierta "Awning system with observation deck". Visto en TZP-39 con suplementos, TZP-39 sin suplementos y TZP-22.
- **Pasos:** paso 3 "Body" → "Awning system with observation deck" → acercarse al frente izquierdo. Equivalente: `__kz.set({model:'TZP-39', cover:'platform', extensions:true}); __kz.view({show_vehicle:false})`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** la escalera termina a la altura del piso de la plataforma, con un vano o acceso en la baranda.
- **Obtenido:** los dos largueros de la escalera pasan por el medio de la rejilla del piso y siguen hacia arriba hasta media baranda, del lado de adentro. No hay vano de acceso. La rejilla además hace muaré.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/03-options/body/ext-platform__frontTopClose.jpg` — `look([8.2,4.07,-2.4],[4.5,2.97,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/03-options/body/_sheet-body-platform.jpg` (TZP-39 sin suplementos, misma cámara)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/ladder-22-platform__frontFace.jpg` — TZP-22, `look([9.32,2.6,-0.02],[2.83,2.5,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/ladder-22-platform__frontTopCloseR.jpg` — `look([6.03,4.59,2.6],[2.53,2.89,0])` (hoja `11-confirm/_sheet-mix.jpg`)

### V-004 — Discos Grazioli: tapan las luces y no tienen accionamiento (MEDIA)

- **Dónde:** "Manure spreading unit with Grazioli discs". Visto en TZP-39, TZP-27 y TZP-35.
- **Pasos:** paso 2 → "Manure spreading unit with Grazioli discs" → cámara trasera. Equivalente: `__kz.set({model:'TZP-39', rear_unit:'manure_spreader_discs'})`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** los discos se ven accionados desde la máquina (caja, cardán o motores) y la barra de luces y el paragolpes quedan a la vista desde atrás.
- **Obtenido:** los dos discos van sobre una viga baja, delante de la barra de luces: mirando de atrás las luces quedan casi tapadas. La capota del equipo está cerrada y no hay ningún elemento que una los discos con ella.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-39/manure_spreader_discs__rearCloseR.jpg` — `look([-9.48,1.4,2.8],[-6.48,1.6,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-39/manure_spreader_discs__rearSideL.jpg` — `look([-7.08,2.2,-8.5],[-7.08,2.4,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-27/_sheet-units.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/discs-35__rearBack.jpg` — TZP-35, `look([-15.03,2.4,0.02],[-5.53,2.4,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/discs-35__rearCloseR.jpg` — `look([-8.73,1.4,2.8],[-5.73,1.6,0])`

### V-005 — El cartel de la secuencia dice "tailgate" con equipos sin portón (MEDIA)

- **Dónde:** cartel superior de "See it in action" durante la apertura (t ≈ 0–2,4 s). Leído del DOM en cuatro combinaciones: sinfín en TZP-39, cinta clamp en TZP-27, esparcidor en TZP-46 y discos en TZP-35.
- **Pasos:** paso 2 → elegir cualquier equipo que no sea "Standard tailgate" → "See it in action" → leer el cartel del primer tramo. Equivalente: `__kz.set({model:'TZP-27', rear_unit:'beet_clamp'}); __kz.action.seek(1.5)`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** texto acorde al equipo; según `SUPUESTOS.md` todos los equipos que no son portón llevan compuerta guillotina.
- **Obtenido:** siempre "Opening the tailgate · 30 m³ load" (cambia solo el volumen), mientras en el dibujo lo que sube es la guillotina.
- **Capturas:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/hud-auger-1.5s.jpg` (TZP-39, sinfín)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/hud-TZP-27-beet_clamp-1.5s.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/hud-TZP-46-manure_spreader-1.5s.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/hud-TZP-35-manure_spreader_discs-1.5s.jpg` (cámara "rear" del sitio; textos en `11-confirm/log.jsonl`)

### V-006 — Al empezar la descarga, el material cae en un lugar y la pila aparece en otro (MEDIA)

- **Dónde:** portón estándar en TZP-39 y TZP-27; mismo efecto al arrancar el cordón del sinfín en TZP-39.
- **Pasos:** configuración por defecto → "See it in action" → mirar de costado entre los 3 y los 5 segundos. Equivalente: `__kz.set({model:'TZP-27', rear_unit:'tailgate'}); __kz.action.seek(3)`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** la pila nace donde cae el chorro.
- **Obtenido:** el chorro cae vertical, pegado a la cola (a la altura del paragolpes y las luces), y la pila aparece centrada unos 2,5–3 m más atrás, sin contacto con el chorro. Recién hacia t = 5 s el borde de la pila alcanza el punto de caída. Más adelante en la secuencia el chorro sí cae sobre la cresta.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/39-wide/_sheet-tailgate.jpg`; suelta `tailgate-t0003__actWide.jpg` — `look([-18.15,7,-15],[-8.15,1.5,0])`, t = 3
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/07-followups/tailgate-t3.5-side__v0.jpg` — `look([-8.15,2.2,-13],[-8.15,1.6,0])`, t = 3,5
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/tailgate-27-t3__actSide.jpg` — TZP-27, `look([-5.9,2.4,-15],[-5.9,2.4,0])`, t = 3 (también `t3.5` y `t5`, hoja `11-confirm/_sheet-mix.jpg`)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/39-wide/_sheet-reloading_auger.jpg`; suelta `reloading_auger-t0003__actAuger.jpg` — `look([-16.63,9,-17],[-5.63,1.5,-2])`, t = 3

### V-007 — Terrones del esparcidor fuera de escala (MEDIA)

- **Dónde:** "Manure spreading unit" en TZP-39 y TZP-27, vista cercana durante la descarga.
- **Pasos:** paso 2 → "Manure spreading unit" → "See it in action" → acercarse por atrás a la izquierda. Equivalente: `__kz.set({model:'TZP-27', rear_unit:'manure_spreader'}); __kz.action.seek(6)`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** material fino o terrones chicos saliendo hacia atrás desde los batidores.
- **Obtenido:** poliedros facetados marrones, los más cercanos de casi medio metro, que se leen como piedras. Algunos aparecen al costado de la caja, por delante de la capota del equipo. De lejos se ven como puntos y no molestan; de cerca rompen la escala. Por criterio, lo mismo vale en menor medida para el silo (bolas verdes) y la remolacha (rocas facetadas) del chorro.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/05-action/39-inside/_sheet-manure_spreader-close.jpg`; suelta `manure_spreader-close-t0009__actRearClose.jpg` — `look([-11.25,3.2,-4.5],[-6.25,2.2,0])`, t = 9
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/spreader-27-t6__actRearClose.jpg` — TZP-27, `look([-10,3.2,-4.5],[-5,2.2,0])`, t = 6 (también `t9`, hoja `11-confirm/_sheet-spreader27.jpg`)

### V-008 — "Steering axle" en TZP-39 no cambia nada en el dibujo (MEDIA)

- **Dónde:** TZP-39, paso 4 "Running gear", opción "Steering axle" (+6.500 €).
- **Pasos:** elegir TZP-39 → paso 4 → activar "Steering axle" → mirar los ejes. Equivalente: `__kz.set({model:'TZP-39', steering_axle:true})` contra `steering_axle:false`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** algún cambio visible que justifique la opción (en TZP-27 la misma opción sí gira el último eje y agrega barra y cilindro).
- **Obtenido:** 0 píxeles de diferencia entre activada y desactivada en 8 vistas, en dos corridas separadas (comparación con ImageMagick, tolerancia 6 %). La selección quedó confirmada (`steering_axle:true`, total 62.000 €). La TZP-39 ya trae de serie el primer y el tercer eje direccionales, dibujados girados; la opción paga no agrega nada. `SUPUESTOS.md` ya marca esta opción como dudosa (punto 2.2), así que puede ser una decisión pendiente más que un error de dibujo.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/04-details/steer-39-on__v0.jpg` contra `steer-39-std__v0.jpg` — `look([-10.06,0.55,0],[-0.01,0.6,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/04-details/steer-39-on__v1.jpg` contra `steer-39-std__v1.jpg` — `look([-1.54,14,-3.5],[-1.54,0,-1.2])` (hoja `04-details/_sheet-steer-x.jpg`)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/03-options/gear/_sheet-steer-a.jpg` (primera corrida; por ejemplo `axlesTop` — `look([-1.54,9.5,-0.6],[-1.54,0,0])`)

### V-009 — Con equipo trasero las cotas siguen mostrando la medida del remolque solo (MEDIA)

- **Dónde:** botón "Dimensions" con sinfín o cinta. Visto en TZP-39 con todo activado y sinfín, TZP-27 con sinfín y TZP-35 con cinta clamp.
- **Pasos:** paso 2 → "Reloading auger" (o una cinta) → botón "Dimensions". Equivalente: `__kz.set({model:'TZP-27', rear_unit:'reloading_auger'}); __kz.view({show_dimensions:true}); __kz.camera('overview')`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** que las cotas acompañen lo dibujado, o que aclaren que son del remolque sin equipo.
- **Obtenido:** TZP-27 con sinfín: "L 9.1 m" y "H 3.49 m", con el tubo del sinfín muy por encima de la línea de altura (el gancho de prueba da el equipo hasta unos 5,08 m de alto y 0,48 m más atrás). TZP-35 con cinta: "L 10.08 m" con la cinta sobresaliendo cerca de 4,7 m detrás de la línea de largo (estimado: punta en x = −9,07 m). TZP-39 completo con sinfín: "L 11.6 m" y "H 4.09 m (est.)". Las medidas coinciden con la ficha del remolque, pero al lado del dibujo confunden. Las alturas y largos con equipo salen de `__kz.plan().rear`; la lectura de esos campos es interpretación mía.
- **Capturas:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/dims-allon-overview.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/dims-TZP-27-reloading_auger-overview.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/dims-TZP-35-beet_clamp-overview.jpg` (hoja `11-confirm/_sheet-ui.jpg`; cámara "overview" del sitio)

### V-010 — Calidad baja: sin ninguna sombra y ruedas poligonales (MEDIA)

- **Dónde:** nivel de calidad "low" (`localStorage['kobzarenko-tzp-quality'] = 'low'`), el que le tocaría a un equipo flojo. Visto en TZP-39 y TZP-27.
- **Pasos:** fijar la calidad en "low", recargar y mirar la máquina sin tractor.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** aunque no haya sombras proyectadas, una sombra de contacto simple bajo la máquina y ruedas que se vean redondas.
- **Obtenido:** el sitio informa `shadows:false, sunCast:false`: no hay ninguna sombra, ni de contacto, y la máquina y el tractor parecen apoyados sobre una foto. El contorno de las cubiertas se ve facetado y las nervaduras de la caja pierden relieve. No depende del render por software del contenedor: lo decide el nivel de calidad.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/_sheet-quality.jpg` (TZP-39, low contra high; `look([10.6,3.2,-12],[0.65,1.7,0])`, `look([-1.1,1.0,-5.6],[-1.5,0.8,0])`, `look([-11.6,2.6,-6.5],[-5.7,2.2,-0.6])`)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/quality-low-27__q3frontL.jpg` — TZP-27, `look([10.33,3.2,-9.68],[0.65,1.7,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/quality-low-27__axlesL.jpg` — `look([-0.74,1,-5.6],[-1.14,0.8,0])` (hoja `11-confirm/_sheet-low-landscape.jpg`)

### V-011 — Celular horizontal: el visor queda en una franja (MEDIA)

- **Dónde:** viewport 844×390 con pantalla táctil. Dos cargas distintas.
- **Pasos:** abrir el sitio en un celular en horizontal (o emular 844×390 táctil).
- **URL:** base. **Viewport:** 844×390.
- **Esperado:** un visor que permita ver la máquina entera sin que la interfaz la pise.
- **Obtenido:** el sitio informa un área libre de 710×140 px. La barra de herramientas cubre el tercio inferior del visor, el cartel "Drag to rotate · Scroll or pinch to zoom" cae sobre las ruedas y, en la cámara de ejes con sinfín, el tractor queda cortado a la izquierda y el tubo del sinfín contra el encabezado.
- **Capturas:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/_sheet-landscape.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/landscape-b-step0.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/landscape-b-27-auger-step3.jpg`

### V-012 — Sinfín en voladizo, sin brazo ni cilindro (BAJA)

- **Dónde:** "Reloading auger" en TZP-39, TZP-22 y TZP-46.
- **Pasos:** paso 2 → "Reloading auger" → mirar de atrás a la izquierda y desde arriba. Equivalente: `__kz.set({model:'TZP-39', rear_unit:'reloading_auger'})`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** algún apoyo o cilindro que sostenga y pliegue un tubo de 4,5 m.
- **Obtenido:** el tubo sale de adentro de la tolva trasera, inclinado hacia la izquierda, sostenido solo por un soporte chico; cruza por encima del borde de la pared izquierda de la tolva sin escotadura visible. No pude confirmar si hay intersección real o solo apoyo. Lo dejo como BAJA porque puede ser una simplificación aceptada del esquema.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-39/reloading_auger__rearL.jpg` — `look([-12.13,2.6,-6.5],[-6.23,2.2,-0.6])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-39/reloading_auger__rearTop.jpg` — `look([-8.13,9.5,-2.5],[-5.93,1.5,0])`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-22/_sheet-reloading_auger.jpg` (por ejemplo `rearL` — `look([-10.15,2.6,-6.5],[-4.25,2.2,-0.6])`)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/02-rear/TZP-46/_sheet-reloading_auger.jpg`

### V-013 — Cámara trasera con cotas: etiqueta tapada y líneas muy gruesas (BAJA)

- **Dónde:** "Dimensions" + cámara "Rear". Visto en TZP-39 por defecto, TZP-39 completo y TZP-35 con cinta.
- **Pasos:** botón "Dimensions" → "Cameras" → "Rear". Equivalente: `__kz.view({show_dimensions:true}); __kz.camera('rear')`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** las cuatro etiquetas legibles dentro del área libre.
- **Obtenido:** en TZP-39 la etiqueta "Body" cae en y = 35 px, dentro del encabezado de 61 px. En TZP-35 con cinta queda cortada ("dy 8.1 m") detrás de la tarjeta de precio. Las líneas de cota del piso se ven muy gruesas cuando pasan cerca de la cámara.
- **Capturas:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/dims-rear.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/dims-allon-rear.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/11-confirm/dims-TZP-35-beet_clamp-rear.jpg`

### V-014 — Suspensión hidráulica casi invisible (BAJA)

- **Dónde:** TZP-39, paso 4, "Hydraulic suspension" (+7.500 €).
- **Pasos:** TZP-39 → paso 4 → "Hydraulic suspension" → mirar el tren rodante. Equivalente: `__kz.set({model:'TZP-39', suspension:'hydraulic'})` contra `'leaf'`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** que el cambio se note desde la cámara de ejes del propio sitio.
- **Obtenido:** la diferencia existe (esferas y cilindros en lugar de elásticos) pero solo se ve desde abajo del chasis: entre 5.000 y 17.000 píxeles de diferencia en vistas bajas y 0 píxeles desde arriba. Desde el costado a altura normal las ruedas la tapan. Es criterio: el dibujo es correcto, el problema es que el usuario no ve lo que paga.
- **Capturas y cámaras:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/03-options/gear/_sheet-susp-hyd.jpg` contra `_sheet-susp-leaf.jpg` (por ejemplo `axlesL` — `look([-1.14,1,-5.6],[-1.54,0.8,0])`, sin diferencia apreciable; `underL` — `look([-0.54,0.28,-2.4],[-2.14,0.85,0.4])`, se ve)
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/04-details/_sheet-susp-in.jpg` (`look([-0.64,0.5,0.15],[-1.54,0.75,-1.1])`)

### V-015 — A 1024×768 la máquina queda chica; en cámara lateral el tractor queda detrás de la tarjeta (BAJA)

- **Dónde:** viewport 1024×768 (lienzo de 604 px de ancho) y, para la tarjeta, todos los tamaños de escritorio.
- **Pasos:** abrir a 1024×768 y recorrer los pasos 1 a 5 y las cinco cámaras.
- **URL:** base. **Viewport:** 1024×768.
- **Esperado:** aprovechar mejor el visor.
- **Obtenido:** la máquina siempre queda dentro del área libre (correcto), pero ocupa entre 15 % y 23 % del lienzo; en el paso 2 (cámara trasera) el equipo mide 248 px de ancho. En la cámara lateral la tarjeta de precio tapa parte del tractor. Como comparación, a 1440×900 la vista general ocupa 32 % del lienzo y en 390×844 un 22 %. Es criterio de encuadre, no un corte.
- **Capturas:**
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/08-framing/_sheet-1024x768.jpg`
  - `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/08-framing/_sheet-1440x900.jpg` (valores en `08-framing/log.jsonl`)

### V-016 — El mismo tractor para todos los modelos (BAJA, criterio)

- **Dónde:** TZP-22 con tractor (la ficha pide 150–200 hp).
- **Pasos:** elegir TZP-22 con "Tractor" activado. Equivalente: `__kz.set({model:'TZP-22'})`.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** un tractor acorde al porte del modelo, o al menos no más grande que el remolque.
- **Obtenido:** el tractor es el mismo de 250–300 hp en los siete modelos (`SUPUESTOS.md` lo declara). Al lado de la TZP-22 se ve desproporcionado. El tractor se está rehaciendo.
- **Captura:** `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/01-orbit/TZP-22/_sheet-tractor.jpg`

### V-017 — Paquete de terminación del remolque y del campo (BAJA, en rehacer)

Lo anoto junto y con prioridad baja porque esa parte se está rehaciendo. Todo en TZP-39 por defecto, 1440×900, URL base.

- Mitad inferior del portón negra y sin relieve: `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/01-orbit/TZP-39/cu-rear.jpg` — `look([-10.65,2.4,-2.2],[-5.15,2,0])`. También en TZP-22.
- Lado derecho (en sombra) casi negro, sin lectura de piezas: `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/01-orbit/TZP-39/orb-lo-270.jpg` — `look([0.65,1.9,17.08],[0.65,1.7,0])`.
- Textura de barro manchada y de baja resolución en cubiertas y lanza: `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/01-orbit/TZP-39/cu-axles-L.jpg` — `look([-0.94,1,-5],[-1.54,0.75,0])`; `cu-hitch-L.jpg` — `look([5.95,1.9,-4.2],[5.25,0.8,0])`.
- Tinte naranja en caras que miran hacia abajo y en el interior de las llantas: `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/04-details/_sheet-susp-in.jpg`.
- Lona casi del mismo color que la caja y bloques grises en las esquinas de los suplementos: `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/03-options/body/_sheet-body-ext.jpg`.
- Rejilla de la plataforma con muaré: `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/03-options/body/_sheet-body-platform.jpg`.
- Árboles del horizonte como siluetas de baja resolución y pasto borroso cerca de la cámara: cualquier hoja de `01-orbit`.

### V-018 — La imagen guardada sale sin marca ni datos (BAJA, criterio, visto una vez)

- **Dónde:** botón de guardar imagen de la barra del visor. Un solo clic real.
- **Pasos:** configuración por defecto → clic en el botón de imagen.
- **URL:** base. **Viewport:** 1440×900.
- **Esperado:** una imagen presentable para mandar: mayor resolución, o con marca, modelo y precio.
- **Obtenido:** la descarga funciona (`kobzarenko-tzp-TZP-39.png`, 1,6 MB) pero es el lienzo tal cual, 1020×839 px, sin marca ni leyenda.
- **Captura:** `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/09-modes/save-image-kobzarenko-tzp-TZP-39.png`

## 4. Verificaciones que dieron bien

| Verificación | Resultado |
|---|---|
| Medidas dibujadas contra la ficha (largo, ancho, alto, largo de caja), 7 modelos | Coinciden en los 7 |
| Choques informados por `__kz.collisions()`, 346 combinaciones (cada modelo × cada equipo permitido × todo apagado / todo activado × con y sin tractor) | 0 choques |
| Selección aplicada contra selección pedida en esas 346 combinaciones | Sin diferencias |
| Encuadre: máquina dentro del área libre, 48 casos (3 tamaños × pasos 1–5 × 5 cámaras × TZP-22 y TZP-46 completos) | Dentro en los 48 |
| Ruedas apoyadas en el piso | Bien |
| Pie de apoyo: abajo sin tractor, levantado con tractor | Bien |
| Cardán: solo visible con tractor (como declara `SUPUESTOS.md`) | Bien |
| Suplementos de 380 mm con portón: sin hueco arriba del portón | Bien |
| Pila del portón contra el remolque | No se tocan (separación mínima 0,97 m) |
| Cordón del sinfín contra la máquina | Borde interior a 2,65 m o más del eje |
| La compuerta o el portón abren antes de que salga la carga | Bien |
| Pared delantera y piso se mueven en dos etapas | Bien |
| La lona se retira durante la secuencia y vuelve al final | Bien |
| Todo vuelve a su lugar al terminar; la pila queda (portón, sinfín, cintas) | Bien |
| Pila de remolacha bajo la punta de la cinta | Bien |
| Celular vertical (390×844): cinta remolachera sin cortes | Bien |
| Escena "Studio" | Bien |
| "Steering axle" en TZP-27 | Sí cambia el dibujo |
| Guardar imagen (clic real) | Descarga correcta |
| Errores de consola o de página | Ninguno (solo avisos de lectura de píxeles del render por software) |

Sospechas descartadas: una línea diagonal fina "flotando" bajo el chasis de la TZP-27 resultó ser el refuerzo de la lanza visto con la cámara metida en esa zona; no es defecto.

## 5. Lo que más baja la calidad percibida frente a las dos referencias

Comparado con `/home/user/tragro/kobzarenko-demo/auditoria/visual/capturas/10-referencias/_sheet-desktop.jpg`, en orden de impacto:

1. **La máquina se ve chica.** En la vista general a 1440×900 ocupa 32 % del lienzo, con una tarjeta de precio de 360×268 px encima. En el configurador de semirremolques el equipo llena casi todo el visor.
2. **Materiales planos y oscuros.** El lado en sombra y el portón quedan casi negros; la referencia de semirremolques tiene pintura nítida y brillante con cinta reflectiva, luces y detalles legibles (V-017, en rehacer).
3. **Equipos traseros esquemáticos.** Cajas lisas sin accionamientos, cilindros ni soportes: cintas colgando, sinfín en voladizo, discos sin transmisión (V-002, V-004, V-012).
4. **La secuencia no termina de convencer.** Esparcidores sin rastro en el piso, terrones como piedras, pila que nace separada del chorro y cartel con texto equivocado (V-001, V-005, V-006, V-007).
5. **Tren rodante y enganche con poco detalle.** Cubiertas con textura manchada y, en calidad baja, ruedas poligonales y sin sombra; la referencia muestra ejes, campanas y llantas bien resueltos (V-010, V-017).
6. **Entorno pobre.** Campo plano con árboles de baja resolución en el horizonte; la demo de fibo tiene un predio con edificios, calles, cercos y vehículos que dan escala.
7. **Opciones pagas que no se ven.** Eje direccional en TZP-39, suspensión hidráulica y juego de cardanes sin tractor no dan ninguna respuesta visual al elegirlas (V-008, V-014).
8. **Tamaños chicos de pantalla.** A 1024×768 y en celular horizontal el visor queda reducido a una franja (V-011, V-015).

## 6. Lo que no se pudo probar o quedó sin revisar

**Capturas generadas que no llegué a mirar** (quedan en disco para la próxima ronda):

- `capturas/01-orbit`: hojas de órbita alta, segunda hoja de primeros planos y hoja con tractor de TZP-27, TZP-27-3, TZP-35, TZP-35-3 y TZP-46; `_sheet-mix` de TZP-27 y TZP-35-3.
- `capturas/02-rear`: `_sheet-units` de TZP-27-3, TZP-35 y TZP-35-3.
- `capturas/03-options`: lona con guías y suplementos; hojas de cubiertas que no sean TZP-27 850/40 y TZP-39 650/55; hojas `steer-b`, `steer-c`, `shaft-b`, `shaft-c`.
- `capturas/05-action/39-inside`: hojas `*-in` (vista interior) y primeros planos de discos y reloader; hojas completas de secuencia de TZP-22 y TZP-46.
- `capturas/10-referencias/_sheet-mobile.jpg`.

**No capturado:** cubierta 650/55 en TZP-27-3 (la corrida se cortó por tiempo con la máquina cargada).

**No hecho:**

- Parpadeo entre caras coplanares (z-fighting) moviendo la cámara 2 cm: no se llegó.
- Nivel de calidad "auto" y rendimiento o aspecto con GPU real: el contenedor solo tiene render por software, así que no puedo opinar de fluidez, suavizado real ni tiempos de carga.
- Pantalla completa.
- Órbita completa con todo activado mirada modelo por modelo: solo barrido numérico y miniaturas de encuadre.
- Todas las cubiertas en todos los modelos permitidos.
- "See it in action" en TZP-27-3, TZP-35-3 y con detalle en TZP-35 y TZP-46 (solo cuadros sueltos).
- Variante con discos de V-001: vista en una sola hoja.
- Gestos táctiles reales (arrastrar, pellizcar): solo emulación de tamaño.
- Formulario de pedido: no se envió, por indicación.
- V-018 (guardar imagen): un solo clic real.

## 7. Scripts

Todos en `/home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/`: `lib.mjs` (utilidades), `views.mjs` (cámaras con nombre calculadas desde `__kz.plan()`), `run-spec.mjs` (corredor genérico con especificaciones en `specs/`), y las tandas `00-probe` a `11-confirm`. Las cámaras exactas de cada captura están en el `log.jsonl` de cada carpeta de `capturas/`.
