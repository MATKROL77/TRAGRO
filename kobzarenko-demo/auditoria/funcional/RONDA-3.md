# Auditoría funcional · Ronda 3 · Configurador ATLANT TZP (Kobzarenko)

- Versión auditada: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327`
- Fecha: 24 de diciembre de 2026 (UTC)
- Método: caja negra sobre la URL pública, con clics, teclado y toques reales (Playwright 1.63, Chromium sin interfaz, render por software). `window.__kz` se usó solo para preparar estado y leer. Una sola instancia de navegador a la vez; no quedó ninguna abierta.
- Oráculo propio de precios y reglas, construido desde `/home/user/tragro/docs/kobzarenko/kobzarenko-tzp-config.json` y `SUPUESTOS.md`.

## 1. Resumen

**La versión cierra todo lo que quedó abierto de mi ronda 2.** Los 12 hallazgos F-101 a F-112 están arreglados y F-044 queda resuelto en lo que se puede ver desde afuera. Los ocho hallazgos de paridad de comportamiento que me tocaban (P-027, P-030, P-031, P-033, P-034, P-035, P-038, P-039) también están arreglados.

- **8.853 verificaciones automáticas** en 16 corridas (unas 8.455 válidas tras descartar la primera pasada de pasos y resumen, que repetí limpia), más las comprobaciones de cabeceras con `curl`.
- **Hallazgos nuevos: 4, todos de severidad BAJA.** Ninguno bloqueante, alto ni medio.
- **Precios y reglas:** 300 combinaciones al azar repartidas en los 7 modelos, 0 diferencias contra el oráculo.
- **Pedidos reales enviados: 2** (el máximo permitido), ambos con empresa `AUDIT TEST` y `audit@example.com`. El resto, interceptado.
- No se pudo probar: lo que el servidor guarda o reenvía por correo, la redirección de `http://` a `https://`, el rendimiento con GPU real y el audio (ver sección 7).

## 2. Tabla de estado de lo abierto en la ronda 2

### 2.1 Hallazgos funcionales (mi `RONDA-2.md`)

| Id | Tema | Estado | Evidencia |
|---|---|---|---|
| F-101 | Link impreso en el PDF cortado | **ARREGLADO** | Cuatro modelos con su link más largo (TZP-39 `KZ-TFQ2NXC` €97.500; TZP-35 `KZ-M7EBSRM` €78.700; TZP-46 `KZ-2SZ5HQS` €87.700; TZP-22 `KZ-YXXFJ8V` €53.600). El texto impreso ocupa dos renglones dentro de la hoja (x 163–554 de 595 pt), es idéntico al link de Share y a la anotación clicable; abrir el impreso y el clicable da el mismo total, número y selección. `capturas/r3/pdf-f101-TZP-39-1.png` y los otros tres; PDF en `resultados-r3/pdf/`. |
| F-102 | Aviso largo cortado en celular | **ARREGLADO** | En 320×568, 360×740, 390×844, 568×320, 640×360 y 740×360 (2 pasadas) el aviso dice «4 choices were adjusted automatically.» con «Show all» (92×44 px), entero dentro del visor. El diálogo «What changed in your configuration» lista los 4 cambios, entra en pantalla y cierra con X y con «Got it». `capturas/r3/f102-aviso-320x568.png`, `f102-show-all-568x320.png`. |
| F-103 | Menú More tapado en celular | **ARREGLADO** | Menús More y Cameras dentro del visor en los 6 tamaños; cada opción recibe el toque en su centro y mide 44 px o más. `capturas/r3/f103-menu-more-320x568.png`, `f103-menu-camaras-568x320.png`. |
| F-104 | Foco perdido tras error de envío | **ARREGLADO** | Con 500, 429, 503, corte de red y 400 el foco queda en el mensaje (`role=alert`), con textos distintos y los datos conservados; con 400 que señala un campo, el foco va al campo (2 pasadas cada uno). `capturas/r3/f104-error-500.png`. |
| F-105 | Aviso viejo que contradice el estado | **ARREGLADO** | «Shaft set removed…» desaparece en cuanto se vuelve a marcar el juego de cardanes (2 de 2). `capturas/r3/f105-tras-remarcar.png`. |
| F-106 | Confirmación sin total | **ARREGLADO** | Confirmado con envío real: «ORDER REFERENCE 4e2920a4-…», «Configuration no. KZ-PV6C3GS», «Indicative total €79,100, excl. VAT». `capturas/r3/envio-real-1-confirmacion.png`. |
| F-107 | Copy summary sin link | **ARREGLADO** | El texto copiado termina con «Configuration link: https://…» y ese link abre la misma configuración; verificado desde el diálogo Summary y desde el paso 5. |
| F-108 | Tecla R reinicia con foco en una opción | **ARREGLADO** | R no hace nada con el foco en una tarjeta de opción, botón, pestaña, paso o campo de texto. Sin foco reinicia con un aviso «Undo» que dura unos 13 s y restaura todo. La lista de atajos lo aclara. `capturas/r3/f108-tras-R.png`. |
| F-109 | Privacy no nombra todo lo que viaja | **ARREGLADO** | El POST real lleva solo `config`, `configNumber`, `contact` (`name, company, email, phone, country, message, consent, website`) y `clientTotal`. No viajan `userAgent` ni `locale`. El texto de Privacy nombra cada dato y dice que no se envía identificador de navegador ni idioma. |
| F-110 | Franja bajo el total fijo del Summary | **ARREGLADO** | En 1024×600, 1024×768, 1280×720, 1366×620 y 1366×800 la fila del total queda pegada al borde inferior del área que se desplaza, sin texto asomando. `capturas/r3/f110-1024x600-arriba.png`. |
| F-111 | Columna Status fuera de pantalla en apaisado | **ARREGLADO** | 0 de 18 celdas cortadas en 568×320, 640×360 y 740×360. `capturas/r3/f111-tecnicos-568x320.png`. |
| F-112 | Summary no se desplaza con teclado | **ARREGLADO** | Un Tab desde Close llega al cuerpo del diálogo (anillo de foco visible); AvPág, flechas y Fin lo desplazan. axe: 0 infracciones. `capturas/r3/f112-summary-teclado-1024x600.png`. |
| F-044 | El servidor aceptó un total alterado | **ARREGLADO en lo observable** | Segundo envío real con `clientTotal` cambiado a 1 en el camino (lo único alterado): el servidor responde 201 con su propio total (`"total":49500`) y la pantalla confirma «Indicative total €49,500». El valor del navegador no se usa. Lo que queda guardado o lo que llega por correo no se ve desde afuera. `capturas/r3/envio-real-2-confirmacion.png`. |

### 2.2 Hallazgos de paridad que son de comportamiento (`auditoria/paridad/RONDA-2.md`)

| Id | Tema | Estado | Evidencia |
|---|---|---|---|
| P-027 | La secuencia se cortaba o saltaba al mover la vista | **ARREGLADO** | Arrastre con mouse (3 veces), rueda, flechas, Cameras → Inside, tecla 3, Cameras → Top y tecla H: la secuencia sigue (4,1 s → 9,8 s en 13,7 s de reloj, sin volver a 0 ni saltar). Girando sin parar llega a `done` pasando por las 5 fases. Stop, Escape, Studio, cambio de paso y cambio de opción la cortan, como está anunciado. `capturas/r3/p027-arrastre-en-marcha.png`, `p027-inside-en-marcha.png`. Ver F-201 para lo que la corta sin estar anunciado. |
| P-030 | Los esparcidores no avanzaban | **ARREGLADO** | Con ambos esparcidores el conjunto avanza de 0 a 18,00 m con las ruedas girando, queda al final y deja la franja; vuelve al cortar. Con compuerta, sinfín y cinta el avance es 0. `capturas/r3/p030-manure_spreader-t10.png`, `p030-manure_spreader-fin.png`. |
| P-031 | Puntos de interés (Key features) | **ARREGLADO** | Cinco puntos con nombre accesible; ficha dentro del visor; Escape cierra la ficha; Enter la abre y el foco vuelve; H alterna y no actúa al escribir en un campo; los puntos no tapan la barra en ninguna de las 7 cámaras. La ficha de la unidad trasera nombra la unidad puesta (las 6, 2 pasadas). `capturas/r3/hotspots-encendidos.png`, `hotspot-rear-TZP-39-beet_reloader.png`. Ver F-202 y F-204. |
| P-033 | Leyenda igual para todas las unidades | **ARREGLADO** | Leyenda propia por unidad con cifras publicadas (sinfín «Ø 500 mm auger · 4.5 m unloading height · 6 t/min»; esparcidor «Spreading width up to 18 m · Tractor PTO 540 rpm»; cinta «900 mm conveyor · Clamps up to 3 m high»; recargador «Conveyor with a 1.5 m nose · Loads trucks up to 4.5 m high»). Las 6 llegan a `done`. `capturas/r3/sec-manure_spreader-1.png`. |
| P-034 | Pedido: lista completa y campos obligatorios | **ARREGLADO** | La lista muestra base, cada extra con su importe y el total (en celular, detrás de «Show everything in this order»: 3 tamaños, 2 pasadas, todos los importes). El envío vacío marca solo nombre, email y consentimiento. `capturas/r3/p034-vacio.png`, `pedido-movil-lista-390x844.png`. |
| P-035 | Lista de cámaras en celular | **ARREGLADO** | 7 cámaras en tres columnas; cada toque cambia la cámara. `capturas/r3/f103-menu-camaras-390x844.png`. |
| P-038 | Pestaña Productivity | **ARREGLADO** | En los 7 modelos los resultados coinciden con la fórmula declarada (ciclo = carga + 2 × distancia ÷ velocidad + descarga; viajes por hora; toneladas por viaje con tope en la carga útil; jornada en viajes completos), con valores iniciales, cambios por teclado, extremos, atajo de densidad y Reset. Sigue al modelo y no toca el link. `capturas/r3/productivity-TZP-39.png`. |
| P-039 | Opciones bloqueadas sin motivo | **ARREGLADO** | Cada opción bloqueada dice dónde existe («Only on TZP-27, TZP-27-3 and TZP-39», «Only on TZP-39»). Lo confirmó además la pasada al azar en las 300 combinaciones. `capturas/r3/p039-bloqueadas-TZP-22.png`. |
| P-028, P-029, P-032, P-036, P-037 | Aspecto | No evaluados | Son visuales; corresponden a la auditoría de paridad. |

## 3. Lo nuevo de mi área

| Punto pedido | Resultado |
|---|---|
| PDF con el link completo | **Bien.** 4 modelos (ver F-101). Texto impreso = link; el link del PDF abre la misma configuración. |
| Aviso largo en celular con «Show all» | **Bien.** 6 tamaños, 2 pasadas (ver F-102). |
| Menús de la barra en 320×568, 390×844, 568×320, 640×360 | **Bien.** Todo tocable y dentro del visor; además 360×740 y 740×360. |
| Foco tras error de envío | **Bien** (ver F-104). |
| Confirmación con referencia, número y total | **Bien**, con envío real (ver F-106). |
| Copy summary con link | **Bien** (ver F-107). |
| Tecla R | **Bien** (ver F-108). |
| Privacy contra lo que viaja en el POST | **Bien.** No van `userAgent` ni `locale` (ver F-109). |
| Barra del visor en 1280×800, 1366×768, 1024×768 | **Bien.** Sin botones encimados ni fuera del visor, todos clicables, menús dentro del visor; en reposo, con cotas y puntos, en marcha, con «Play again» y con la tarjeta de precio plegada. En 1024×768 «See it in action» y «Cameras» quedan solo con ícono, por diseño. También bien en 1440×900, 1920×1080 y 1100×700. `capturas/r3/barra-1280x800-reposo.png`, `barra-1366x768-marcha.png`, `barra-1024x768-cotas-puntos.png`. |
| Carga con fallas simuladas | **Bien, nunca hay carga infinita** (2 pasadas por caso). Módulo 3D o motor con 404: tras 3–4 reintentos aparece «The 3D view could not be loaded. Check your connection and try again. Your configuration is kept.» con Retry a los ~4,9 s; precio, pasos y Order siguen usables; Retry con la falla puesta vuelve a pedir y vuelve a avisar; con la red sana carga el 3D sin recargar la página y conserva la configuración. Cielo o texturas con 404: la escena queda lista a los ~4 s y aparece «Part of the scenery could not be loaded.» con Retry y Dismiss; con la red sana el aviso se va. Sin errores de JavaScript. `capturas/r3/carga-modulo3d-404-0.png`, `carga-modulo3d-tras-retry-0.png`, `carga-cielo-404-0.png`. Ver F-203 (la pista tapa el porcentaje). |
| Cotas con dos decimales y alto real con cinta | **Bien.** Dos decimales en los 7 modelos con todas las cubiertas y con extensiones; L, W y H iguales al oráculo, con «(est.)» donde corresponde. TZP-39 con `rear_unit=beet_clamp` muestra «H 3.71 m (est.)» y «L 16.27 m (est.)» (2 de 2), sin etiquetas encimadas. Las unidades que sobresalen muestran el largo y el alto del conjunto en todos los modelos que las admiten. `capturas/r3/cotas-TZP-39-beet_clamp.png`, `cotas-TZP-39-beet_clamp-side.png`. |
| Otros puntos de la lista | **Bien.** Imagen del modelo en la pantalla de carga; página 404 con marca («Page not found … Open the configurator»); `Strict-Transport-Security: max-age=31536000; includeSubDomains` en todas las respuestas; `GET /api/quote` responde 405. Consola limpia y sin pedidos a terceros. |

## 4. Hallazgos nuevos

Todos reproducidos al menos 2 veces.

### F-201 · BAJA (criterio) · La secuencia también se corta con Dimensions, Tractor, calidad y giro automático

- URL: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327&model=TZP-39` · 1440×900.
- Pasos: clic en «See it in action»; a los 3–4 s, una de estas acciones: tecla D, botón Dimensions, tecla T, botón Tractor, `···` → High, `···` → Rotate automatically.
- Esperado: la secuencia sigue; lo anunciado como corte es Stop, Escape y cambiar opción, paso o escena.
- Obtenido: la secuencia se detiene y vuelve a 0 (estado `idle`, anuncio «Sequence stopped.»), 2 de 2 en cada una de las seis acciones. No la cortan: Key features, cambiar de pestaña, Summary, Price details, Save image, Save to compare, abrir el menú `···`, plegar la tarjeta de precio ni cambiar el tamaño de la ventana.
- Es de criterio: mostrar u ocultar el tractor y cambiar la calidad rearman la escena, y puede ser deliberado. Si lo es, conviene que esté dicho.
- Capturas: `capturas/r3/sec-cortada-bot_n_Dimensions.png`, `sec-cortada-tecla_T__tractor_.png`, `sec-limpio-calidad_High_en_el_men_____.png`, `sec-limpio-Rotate_automatically.png`.

### F-202 · BAJA · En celular los puntos «floor» y «running gear» se enciman

- URL: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327` · 568×320, 320×568 y 390×844, táctil.
- Pasos: `···` → Key features; mirar los puntos en la vista inicial; tocar el centro del punto «floor».
- Esperado: cada punto se puede tocar por separado.
- Obtenido: los dos puntos se superponen 43 % en 568×320, 39 % en 320×568 y 19 % en 390×844. En 568×320 tocar el centro de «floor» abre la ficha «Running gear» (2 de 2). Girando la vista se separan.
- Capturas: `capturas/r3/puntos-celular-568x320.png`, `puntos-celular-320x568.png`, `puntos-celular-390x844.png`.

### F-203 · BAJA (visual) · Durante la carga, la pista «Drag to rotate…» tapa la barra y el porcentaje

- URL: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327` · 1366×800, 1440×900 y 390×844 (también en primera visita).
- Pasos: abrir la página con la red lenta (módulo 3D demorado 6 s con `page.route`) y mirar la pantalla de carga.
- Esperado: se leen «Loading the 3D engine…», la barra y el porcentaje; la pista de cómo girar aparece cuando ya hay algo para girar.
- Obtenido: la pastilla «Drag to rotate · Scroll or pinch to zoom» queda encima de la barra de avance y del «27%», que no se leen (8 de 8: 4 tamaños, 2 pasadas). Solo se nota con conexión lenta.
- Capturas: `capturas/r3/cargando-1366x800.png`, `cargando-390x844.png`, `cargando-1440x900.png`.

### F-204 · BAJA (criterio) · Con Key features, la vista inicial muestra 4 de los 5 puntos

- URL: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327&model=TZP-35` · 1440×900.
- Pasos: clic en «Key features» sin mover la cámara.
- Esperado: los cinco puntos a la vista, o alguna señal de que hay otro atrás.
- Obtenido: se ven pared delantera, piso, lanza y rodado; el punto de la unidad trasera está oculto con las 6 unidades y aparece desde las cámaras Rear unit y Top o al girar. Es justamente el punto que cambia con la configuración.
- Capturas: `capturas/r3/hotspots-vista-inicial-tailgate.png`, `hotspots-vista-inicial-beet_reloader.png`.

### Observaciones (no las cuento como hallazgos)

- Summary, Copy summary y PDF dan las medidas del remolque como está configurado (por ejemplo 11.60 × 2.79 × 3.71 m (est.)); el largo y el alto del conjunto con cinta o sinfín solo aparecen en las cotas del 3D.
- Con la cinta para pilas, el largo estimado del conjunto cambia con las cubiertas (TZP-39: 16.27 m con las de serie, 15.98 m con 650/55 y suspensión hidráulica). Son estimaciones medidas sobre el 3D; lo dejo anotado.
- La leyenda de los discos esparcidores no trae la cifra de 24 m que sí se ve en la franja.
- En celular apaisado la etiqueta del paso 1 queda como «M…»; la ficha de un punto tapa la barra del visor mientras está abierta.
- En 900×700 (fuera de los tamaños pedidos) el botón de pantalla completa sobresale 2 px del visor.

## 5. Regresión por muestreo

| Área | Resultado |
|---|---|
| Precios y reglas, al azar | **300 combinaciones, 0 diferencias.** Reparto: TZP-22 42, TZP-27 42, TZP-27-3 49, TZP-35 39, TZP-35-3 48, TZP-39 41, TZP-46 39. 261 configuraciones distintas alcanzadas. Selección normalizada, total, precio en pantalla, desglose y link, todos iguales al oráculo. El precio animado llega al valor final en 143 ms de mediana (máximo 529 ms). Memoria estable (45 MB tras 300 cambios). |
| Pasos | **Bien.** 14 recorridas con clics por los 5 pasos (2 por modelo): 1.096 verificaciones con el resumen, 0 fallas. `capturas/r3/reg-pasos.png`. |
| Resumen | **Bien.** 7 configuraciones al azar: total, renglones, número y medidas iguales al oráculo. |
| Comparador | **Bien.** Guardar A y B, cargar, reemplazar («Replace Configuration A with current, then load» dice qué reemplaza), «Load without saving», Escape cancela, Remove con Undo. |
| Teclado de punta a punta | **Bien.** Una recorrida completa solo con teclado desde «Skip to options» hasta la confirmación del pedido (interceptado): 60 paradas de foco, ninguna perdida. `capturas/r3/reg-teclado-confirmacion.png`. |
| Envío real | **Bien.** Ver sección 6. |

## 6. Envíos reales del pedido (2 de 2 permitidos)

| N.º | Hora (UTC) | Configuración | Respuesta | Qué comprobó |
|---|---|---|---|---|
| 1 | 05:10:34 | TZP-39, esparcidor, extensiones, guías, 650/50 · escritorio | 201 · referencia `4e2920a4-7799-4a47-9bea-3eff8b64c656` · `KZ-PV6C3GS` · total 79.100 | Lista del pedido completa, cuerpo sin `userAgent` ni `locale`, confirmación con referencia, número y total. 20 verificaciones, 0 fallas. |
| 2 | 05:10:59 | TZP-22, sinfín, 850/40 · celular 390×844 | 201 · referencia `c4d9ab99-a68c-47d6-be02-12309d5dda44` · `KZ-YTVWH4M` · total 49.500 | `clientTotal` alterado a 1 en el camino: el servidor devuelve y la pantalla muestra su propio total (F-044). |

Ambos con nombre «Audit Test», empresa `AUDIT TEST`, `audit@example.com` y un mensaje que pide ignorarlos. Registro en `resultados-r3/envios-reales.json`.

## 7. Qué no se pudo probar

- **Lo que el servidor guarda y lo que llega por correo** tras un pedido: es caja negra. De F-044 solo consta la respuesta y la pantalla.
- **Redirección de `http://` a `https://`:** a través del proxy del contenedor la prueba no es concluyente. La cabecera HSTS sí está.
- **Rendimiento y fluidez con GPU real**, y cualquier cosa de audio: el contenedor renderiza por software.
- **Dispositivos reales y otros navegadores** (Safari, Firefox): solo Chromium con emulación táctil.
- **Calidad visual** de la secuencia, del camión receptor y del primer plano del empuje (P-028, P-029, P-032, P-036, P-037): corresponde a paridad.
- **Diálogo de impresión del navegador:** el PDF se evaluó como archivo generado, no en una impresora.

## 8. Corridas y fallas de guion

Las fallas que no son hallazgos se revisaron una por una; son expectativas viejas de mis guiones o errores míos, y lo afectado se volvió a comprobar.

| Corrida | Verificaciones | Fallas | Qué son las fallas |
|---|---|---|---|
| `10-estado` | 212 | 2 | Selector de paso equivocado y una medición con desplazamiento arrastrado; rehecho en `32-repro2`. |
| `20-movil` | 548 | 24 | 12 por leer un diálogo que la app quita del DOM al cerrarlo; 12 por desbordes de 1–2 px de etiquetas, sin efecto visible. |
| `30-secuencia` | 487 | 3 | 2 reales (la tecla D corta la secuencia, F-201); 1 por leer una ficha ya oculta, rehecho en `31-repro`. |
| `31-repro` | 108 | 31 | 8 reales (F-201); 6 por un Escape que mandaba mi guion (rehecho en `34-repro3`); 6 de F-204; 6 de F-202; 4 por esperar cifras en una ficha que es genérica a propósito; 1 por pedir el recargador en el TZP-35, que no lo ofrece. |
| `32-repro2` | 58 | 0 | |
| `33-cargando` | 32 | 8 | Las 8 son F-203. |
| `34-repro3` | 44 | 10 | 4 reales (F-201); 6 por esperar cifras en una ficha que es genérica a propósito. |
| `40-barra-cotas` | 705 | 44 | 35 por etiquetas ocultas de botones con ícono; 5 en 900×700; 4 por pedir el recargador en TZP-35 y TZP-35-3, que no lo ofrecen. |
| `46-comparador-carga` | 32 | 4 | Expectativas de la versión anterior del aviso (F-031, ya cerrado en ronda 2). |
| `50-carga-run` | 122 | 0 | |
| `60-regresion` (primera) | 437 | 155 | Mi guion arrastraba la configuración guardada entre recorridas; la parte de teclado, sin fallas, vale. |
| `60-regresion-pasos,summary` | 1.096 | 0 | Repetición limpia de pasos y resumen. |
| `75-envio-real-1` | 20 | 0 | |
| `75-envio-real-2` | 13 | 4 | En celular la lista del pedido está plegada; comprobada desplegada en `76-pedido-movil`. |
| `76-pedido-movil` | 72 | 0 | |
| `100-aleatorio-a` | 4.867 | 61 | Mi guion esperaba el texto viejo «not available»; la app ahora dice «Only on …» (P-039). Ninguna es de precio o regla. |
| **Total** | **8.853** | | |

## 9. Archivos

- Informe: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/RONDA-3.md`
- Guiones: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/scripts/r3-*.mjs` y `r3-cola.sh`
- Resultados y registros: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r3/`
- Capturas (274): `/home/user/tragro/kobzarenko-demo/auditoria/funcional/capturas/r3/`
- PDF generados: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/resultados-r3/pdf/`
