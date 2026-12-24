# Auditoría visual 3D — Ronda 4 (confirmación corta)

- **URL auditada:** https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=a9d46d984e
- **Método:** caja negra sobre la URL pública, Chromium con render por software (SwiftShader), una instancia a la vez. Clics, toques y teclas reales para lo que se prueba; `__kz` solo para preparar estado (modelo, opciones, tiempo de la secuencia con `seek`) y leer. Sin envíos del pedido. 0 errores de consola en los 10 lotes.
- **Viewports:** 1440×900 (visor 1020×839) y 390×844 táctil.
- **Material:** 452 capturas y 20 hojas de contacto en `capturas/r4/`; guiones en `scripts/r4/`; registros en `notas/r4/`. Miré las 20 hojas y 7 recortes a tamaño completo.
- La máquina estuvo compartida con otras dos auditoras durante toda la ronda: los tiempos medidos están inflados por eso.

## 1. Estado de cada punto

| Punto | Estado | Evidencia |
|---|---|---|
| **V-029** manchas negras en el techo de lona (cámara Inside) | **CONFIRMADO** | 30 capturas con clic real en Cameras → Inside: TZP-22, 35, 39 y 46 con `guides` y `platform`, más suplementos (22-guides, 39-guides, 46-platform), cada una en Field y Studio; calidad alta (22) y baja (8). Techo limpio en las 30: solo se ven los arcos. `capturas/r4/01-lona/_sheet-inside.jpg` |
| V-029, lona desde afuera | **CONFIRMADO** | 20 capturas (4 configuraciones × arriba, lado cerca, rasante, esquina, borde a 2,6 m). Las cinchas siguen la curva de la tela de punta a punta; no se ven flotando. De muy cerca se les nota el espesor (unos cm) y el remate en bloque, sin luz por debajo. `01-lona/_sheet-afuera.jpg` |
| V-029, lona en la secuencia | **CONFIRMADO** | 39-guides con portón y 35-platform con esparcidor: la lona se recoge hacia adelante al empezar, queda plegada contra el frente y vuelve a cubrir al final (t 20,3 a medio cerrar, 21,3 cerrada). `01-lona/_sheet-secuencia.jpg` |
| **V-019** toma de llegada con sinfín | **CONFIRMADO** | 7 modelos en escritorio y 7 en 390×844: remolque entero adelante, camión detrás, tractor y sinfín a la vista. `02-auger/_sheet-escritorio.jpg`, `_sheet-celular.jpg` |
| V-019, recorrido de la cámara | **CONFIRMADO** | La cámara llega a la toma en t≈18,0 y queda quieta hasta 21,3 (7/7). El cruce al otro costado (t 16,3–18,0) pasa por encima del equipo a 20–22 m de altura; altura mínima de todo el tramo 6,2–6,5 m; nunca atraviesa nada ni baja del suelo. Barrido cada 0,1 s en TZP-22, 39 y 46. `10-auger-cruce/_sheet-auger-cruce.jpg` |
| V-019, vuelta a la vista de partida al cortar | **CONFIRMADO** | 18 cortes: 7 con Stop/Escape estando en la toma de llegada o en el cruce (t 17,5 / 19,5 / 20,5), 2 en tiempo real con Escape (t 17,9 y 18,1), 2 en tiempo real antes de la llegada y 7 en celular. En todos la cámara termina exactamente en la vista de partida (0,00 m de diferencia en posición y en punto de mira), en 0,9–2,5 s. La vuelta va a 6 m de altura y unos 6 m por delante del frente del tractor. `09-auger-corte/_sheet-auger-corte.jpg` |
| V-019, cargador de remolacha sin cambios | **CONFIRMADO** | TZP-27, 27-3 y 39: las posiciones de cámara en t=13 y t=21,3 coinciden con las de la ronda 3 al centímetro (27-3: `[17.5, 7.7, -28.9]`; 39: `[19.8, 8.2, -31.7]`). `02-auger/_sheet-cargador.jpg` |
| **V-030** 5 puntos a la vista desde el arranque | **CONFIRMADO** | Los 7 modelos más 6 configuraciones con otras unidades, escritorio y celular (23 casos): 5 de 5 visibles en la vista inicial. Separación mínima entre puntos: 93–147 px en escritorio, 49–56 px en celular (punto táctil de 44 px): ninguno encimado. Visto de adelante, el de la unidad trasera cae sobre el canto trasero superior del lateral. `03-hotspots/_sheet-escritorio.jpg`, `_sheet-celular.jpg` |
| V-030, punto de la unidad trasera visto de atrás | **PARCIAL** | Cae sobre la unidad con portón (22, 39, 46), sinfín, discos y rodillos. Con el apilador y el cargador de remolacha queda en el aire, al costado de la cinta (5 de 5). Detalle abajo. `07-hs-rear/_sheet-hs-rear.jpg` |
| **V-031** franja de los dos esparcidores | **CONFIRMADO** | Rodillos y discos en TZP-39, 22 y 35: borde ondulado y difuso (pasa de suelo a franja en unos 3–4 m), sin lados rectos. Centro algo más cargado: luminancia 103–105 en el eje contra 115–120 a los lados y 185–190 en el suelo limpio. `04-franja/_sheet-franja.jpg` |
| V-031, destapado durante la secuencia | **CONFIRMADO** | 16 cuadros desde arriba (t 3 a 18, uno por segundo) por cada esparcidor: la franja nace angosta y crece de forma continua, con frente irregular; sin cortes rectos ni saltos. `04-franja/_sheet-destapado.jpg` |
| Secuencia con cotas prendidas | **CONFIRMADO**, con un hallazgo nuevo | El clic real en Dimensions no corta la secuencia (4 de 4, sigue en `playing`). Las cotas acompañan al equipo en todas las etapas con portón, rodillos, discos y apilador. Con camión (sinfín y cargador) las cotas traseras quedan sobre el camión: V-032. `05-extras/_sheet-cotas-secuencia.jpg` |
| Ficha de un punto en celular | **CONFIRMADO** | Las 5 fichas abren con toque real al pie del visor (borde inferior en y=353, visor de 57 a 361), con su texto y la línea «Fitted now» o equivalente. `03-hotspots/_sheet-celular-ficha.jpg` |
| Leyenda en celular con su línea de cifras | **CONFIRMADO** | 20 capturas (5 unidades × 4 momentos): ocupa 60–73 px de alto, el 20–24 % del visor, arriba a la derecha y translúcida. El equipo queda a la vista; en el primer plano de la etapa 1 tapa una franja del borde superior de la carga. `05-extras/_sheet-celular-leyenda.jpg` |
| Primer clic en Studio | **Medido: no es un defecto de la demo** | Ver sección 3. |

## 2. Hallazgos

### V-030 (resto) — BAJA — El punto de la unidad trasera queda en el aire con las dos cintas de remolacha, visto de atrás

- **Pasos:** elegir TZP-39 (también TZP-27 y TZP-46) con `Beet conveyor (clamp builder)` o con el cargador de remolacha; prender Key features; Cameras → Rear.
- **Viewport:** 1440×900. **Reproducido:** 5 de 5 (apilador en 27, 39 y 46; cargador en 27 y 39).
- **Esperado:** el punto sobre la unidad, como pasa con portón, sinfín, discos y rodillos.
- **Obtenido:** el punto aparece sobre el suelo, a la derecha de la punta de la cinta, sin tocar la pieza. La ficha que abre es la correcta.
- **Captura:** `capturas/r4/07-hs-rear/39-clamp__rear.jpg`, `27-reloader__rear.jpg`.
- **Para repetir:** `__kz.set({model:'TZP-39', rear_unit:'beet_clamp'})`, clic en Key features, clic en Cameras → Rear (sin `look`).

### V-032 — BAJA — Con cotas prendidas, las cotas traseras quedan sobre el camión durante la secuencia

- **Pasos:** prender Dimensions; elegir sinfín o cargador de remolacha; See it in action.
- **Viewport:** 1440×900. **Reproducido:** 5 de 5 (sinfín en TZP-22, 39 y 46; cargador en TZP-27 y 39), en dos lotes distintos.
- **Esperado:** las cotas legibles y fuera del camión, o que no estorben mientras el camión está en escena.
- **Obtenido:** con sinfín, en la etapa 2 las verticales de `W 2.70 m`, `H 3.57 m` y `H 5.08 m (est.)` quedan clavadas dentro de la caja del camión y la línea de `L … (est.)` atraviesa la cabina. En la toma de llegada, vista desde el otro costado, las etiquetas caen encima del lateral y las ruedas del remolque, con sus líneas tapadas por el equipo. Con cargador, las cotas traseras quedan delante de la caja del camión. Las cifras son correctas.
- **Alcance:** hace falta tener las cotas prendidas y una unidad con camión. Con portón, rodillos, discos y apilador no pasa.
- **Captura:** `capturas/r4/08-latencia-cotas/D-22-auger__t13.jpg`, `D-46-auger__t21_3.jpg`, `D-27-reloader__t13.jpg`; `capturas/r4/05-extras/cotas-39-auger__t13.jpg`.
- **Para repetir:** clic en Dimensions, `__kz.set({model:'TZP-22', rear_unit:'reloading_auger'})`, clic en See it in action, `__kz.action.seek(13)` y `seek(21.3)`.

## 3. Primer clic en Studio apenas la escena está lista

Dos lotes, 9 clics reales en cargas nuevas. El segundo lote midió con escuchas dentro de la página cuándo llega el clic y cuándo cambia el botón.

| Clic | Espera previa tras `ready` | Desde el clic hasta que responde |
|---|---|---|
| Studio (3 veces, lote 1) | 0 s | 8,6 s · 9,2 s · 9,8 s |
| Studio (2 veces, lote 2) | 0 s | 9,1 s · 10,8 s |
| Cameras (control) | 0 s | 8,9 s |
| Studio | 6 s | 3,3–4,2 s |
| Studio | 8 s | 1,0 s |
| Cameras (control) | 8 s | 1,3 s |

- El clic no se pierde: los 9 tomaron efecto al primer intento.
- La demora es anterior a la demo: el clic tarda 9–11 s en llegar a la página; desde que llega hasta que el botón queda marcado pasa 1 ms o menos.
- No es propio de Studio: el botón Cameras tarda lo mismo.
- Causa: los primeros 12–13 cuadros después de `ready` tardan entre 0,5 y 1,4 s cada uno (uno llegó a 5,2 s) con el render por software; después cada cuadro tarda 17 ms.
- Esto explica mi duda de la ronda 3: yo cortaba la espera a los 6 s. No pude medirlo con GPU real.

## 4. Notas (no son hallazgos)

- Cuando la secuencia con sinfín termina sola, la cámara queda en la toma de llegada con el botón «Play again»; Escape ahí no hace nada. Elegir cualquier cámara la devuelve.
- En el cruce hacia la toma de llegada, entre t≈17,0 y 17,4, el equipo queda parcialmente fuera de cuadro durante unos 0,4 s (la cámara pasa en picado por encima). Criterio.
- Desde muy arriba se nota que los grumos de la franja se repiten en filas y columnas regulares. Criterio.
- En celular, la ficha más larga («Two-part moving floor», 147 px) tapa la mitad inferior del visor, incluido el punto elegido. Es consecuencia de la ubicación ya decidida.
- Con la cámara Overview del sitio, al terminar, la franja de TZP-39 queda casi toda detrás del equipo; se ve bien en la toma final propia de la secuencia (TZP-22 y 35).

## 5. No probado o con límites

- El recorrido de la cámara en tiempo real no se pudo muestrear fino: cada lectura o captura tarda 1–4 s con la secuencia corriendo. El cruce se midió fijando el tiempo con `seek` cada 0,1 s; los cortes sí se hicieron también en tiempo real (2 con Escape).
- V-029: cada configuración se abrió una vez por escena; la repetición es entre Field y Studio y entre los cuatro modelos.
- La cámara Rear para la franja y el punto donde empieza no se revisaron: son decisión tomada.
- No hice envíos del pedido.

## 6. Cierre

**2 pendientes, los dos BAJA:** V-030 (resto: punto de la unidad trasera con apilador y cargador, visto de atrás) y V-032 (cotas sobre el camión durante la secuencia). V-029, V-019 y V-031 quedan cerrados.

## 7. Guiones y registros

| Lote | Guion | Registro |
|---|---|---|
| Lona (V-029) | `scripts/r4/r4-vis-01-lona.mjs` | `notas/r4/01-lona.log` |
| Sinfín: llegada, celular, cargador (V-019) | `r4-vis-02-auger.mjs` | `02-auger.log` |
| Puntos de interés (V-030) | `r4-vis-03-hotspots.mjs`, `r4-vis-07-hs-rear.mjs` | `03-hotspots.log`, `07-hs-rear.log` |
| Franja (V-031) | `r4-vis-04-franja.mjs` | `04-franja.log` |
| Cotas, leyenda en celular, clic en Studio | `r4-vis-05-extras.mjs`, `r4-vis-08-latencia-cotas.mjs` | `05-extras.log`, `08-latencia-cotas.log` |
| Sinfín: tiempo real, cortes, cruce | `r4-vis-06-auger-live.mjs`, `r4-vis-09-auger-corte.mjs`, `r4-vis-10-auger-cruce.mjs` | `06-auger-live.log`, `09-auger-corte.log`, `10-auger-cruce.log` |
