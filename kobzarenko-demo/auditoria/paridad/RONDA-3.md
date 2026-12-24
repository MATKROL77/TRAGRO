# Auditoría de paridad con Piersanti — ronda 3 (cierre)

- **Demo auditada:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=9ae1fd7327` (configurador 3D del semirremolque Kobzarenko ATLANT TZP). En adelante **KZ**; `U` = esa URL.
- **Vara:** Piersanti (`https://piersanti-configurador.matiascolimodio.workers.dev`, cabezal draper DF2100), en adelante **pier**. Solo se miró.
- **Fecha:** 24/12/2026. **Método:** caja negra sobre los sitios publicados, Chromium con render por software (sin GPU), un solo navegador a la vez, clics y toques reales. `window.__kz` se usó solo para preparar estado y leer. No se leyó el código de ninguna app.
- **Viewports:** 1440×900 (`d`), 1280×800 (`w`), 390×844 (`m`); además 844×390 y 320×568 en KZ.
- **Evidencia:** 298 archivos nuevos en `capturas/` con prefijo `r3-` o `r3c-` (`r3-<sitio>-<d|w|m>-<momento>.jpg`; los `r3-lado-*` son las dos demos lado a lado). Guiones en `scripts/r3-*`. Las rutas son relativas a `/home/user/tragro/kobzarenko-demo/auditoria/paridad/`. Todas las capturas citadas se abrieron y se miraron.
- **Formulario:** 0 envíos reales en KZ; los 2 `POST /api/quote` de la prueba se interceptaron (uno con respuesta 500 simulada, uno con 200). En pier no salió del navegador ningún pedido que no fuera GET y no se envió su formulario. Para recorrerla se cambió de paso, de escena y de cámara, se abrió un punto técnico, el resumen y el pedido, y se bajó su PDF (se genera en el navegador): nada de eso guarda ni modifica nada en el sitio.

## 1. Veredicto

**Kobzarenko está a la altura de Piersanti, con salvedades menores.**

Un dueño que pone las dos pestañas juntas en una computadora ya no ve a Kobzarenko por debajo. En esta versión se arregló lo que la separaba: la secuencia de trabajo se puede mirar con libertad, el empuje se ve de cerca, el camión está al nivel del resto, el esparcidor avanza, hay puntos de interés, calculadora y pedido con la configuración completa. En varios ejes KZ queda arriba (flujo de pasos, avisos, pedido, 1280×800, celular, peso).

Las salvedades:

1. **Celular, dos detalles (BAJA):** la ficha de un punto de interés tapa el equipo entero (P-040) y la leyenda de la secuencia pierde la línea con las cifras publicadas (P-033, parcial).
2. **Vista inicial (BAJA, criterio):** se ven 4 de los 5 puntos de interés; el de la unidad trasera aparece recién al girar (P-041).
3. **El trabajo en Piersanti es continuo y con cifras en vivo;** en KZ es una secuencia de 21 s por unidad trasera. Es una diferencia de formato, no un defecto, y parte ya está decidida (sin escena de ruta; con portón, sinfín y cintas descarga detenido).
4. **Fluidez real sin medir:** todo se vio con render por software, donde las dos demos animan a 2–3 cuadros por segundo. La comparación de fluidez con GPU queda pendiente.

**Hallazgos abiertos: 3 — 0 BLOQUEANTE · 0 ALTA · 0 MEDIA · 3 BAJA** (uno de criterio).

## 2. Estado de los 14 abiertos de la ronda 2

**13 ARREGLADO · 1 PARCIAL (P-033) · 0 SIGUE.** Dentro de P-030 y P-036 hay partes que pasaron a decisión tomada y no se cuentan.

| Id | Sev. R2 | Qué era | Estado | Evidencia en `?v=9ae1fd7327` |
|---|---|---|---|---|
| P-027 | ALTA | La secuencia saltaba al final al arrastrar y se cortaba al elegir cámara | **ARREGLADO** | Arrastre a los 4,9 s: la secuencia sigue en stage 2 y avanza normal después (9,6 → 11,8 s en 2,1 s de reloj); segundo arrastre y rueda en la misma corrida, igual. Repetido en 2 cargas. Tecla `7` (Inside) a los 2,5 s: sigue hasta 17,6 s con la cámara interior; `6` (Top) también; lista Cameras → Inside durante stage 1, igual. Se corta con Escape, Stop, cambio de paso y de escena (los 4 probados: `idle`, tiempo 0). `capturas/r3-kz-d-16-accion-drag-a.jpg`, `capturas/r3-lado-secuencia-kz-inside.jpg`, `capturas/r3-kz-d-16-accion-top-1.jpg`. Nota: mientras dura el arrastre la secuencia corre más lento que el reloj (4,7 s de secuencia en 12,6 s); es el render por software. |
| P-028 | MEDIA | El empuje se veía desde 26 m | **ARREGLADO** | Plano a 12 m (`pose` `[10.9,12.3,-11.2]`): el semirremolque llena el cuadro, se ve la pared avanzar y el piso que queda libre. Igual con las 6 unidades. `capturas/r3-kz-d-16-accion-0.jpg`, `capturas/r3-kz-d-16-accion-1.jpg`, `capturas/r3-kz-d-16-discs-1.jpg`. El tractor queda cortado: decidido. |
| P-029 | MEDIA | Camión receptor de cajas | **ARREGLADO** | Cabina con vidrios, parrilla y faros, chasis, tanque, ruedas de ruta, caja con costillas. En la toma final ya no tapa el semirremolque. `capturas/r3-kz-d-16-auger-1.jpg`, `capturas/r3-kz-d-16-auger-3.jpg`, `capturas/r3-kz-d-16-auger-fin.jpg`, `capturas/r3-kz-d-16-beet-fin.jpg`. |
| P-030 | MEDIA | El equipo nunca se movía; sin traslado | **ARREGLADO** (esparcidores) · resto **DECIDIDO** | Con discos y con rodillos el conjunto avanza: con la cámara Top fija, el camino y el alambrado se desplazan entre cuadros, y entre dos cuadros a 0,6 s los postes del fondo cambian de lugar. Queda la franja esparcida detrás. Leyenda "Stage 1: spreading on the move". `capturas/r3-kz-d-16-discs-top-1.jpg` a `-4.jpg`, `capturas/r3-kz-d-16-rolls-side-1.jpg` y `-2.jpg`, `capturas/r3-kz-d-16-discs-fin.jpg`. El giro de las ruedas no se distingue en fotos fijas (llantas lisas). Sin escena de ruta y descarga detenida con portón, sinfín y cintas: decidido. |
| P-031 | MEDIA | Sin puntos de interés | **ARREGLADO** | "Key features" (tecla `H`): 5 puntos con ficha — Sliding front wall, Two-part moving floor, Interchangeable rear unit, Hydraulic drawbar, Running gear. Las 5 fichas se abrieron con clic real; la del tren rodante y la de la unidad trasera leen la configuración actual. `capturas/r3-kz-d-15-hotspots-on.jpg`, `capturas/r3-kz-d-15-hotspot-front_wall.jpg`, `capturas/r3-kz-w-15-hotspot-drawbar.jpg`, `capturas/r3-kz-w-15-hotspot-rear_unit.jpg`. Residuales: P-040 y P-041. |
| P-019 | BAJA | Carga sin imagen del producto | **ARREGLADO** | A los 1,5 s aparece la imagen del semirremolque con "Loading the 3D engine…" y luego "Building your ATLANT TZP-39…"; se funde con el 3D. `capturas/r3-lado-carga-kz-pier.jpg`. |
| P-032 | BAJA | Cielo con bloques | **ARREGLADO** | Nubes limpias en Low y en High. `capturas/r3-kz-recorte-cielo-low-high.jpg`. |
| P-033 | BAJA | Leyenda igual para todas las unidades y sin cifras | **PARCIAL** | Escritorio: arreglado. Cada unidad tiene su texto y su línea de datos ("Ø 500 mm auger · 4.5 m unloading height · 6 t/min", "Spreading width up to 18 m · Tractor PTO 540 rpm", "900 mm conveyor · Clamps up to 3 m high", etc.). `capturas/r3-kz-d-16-auger-3.jpg`, `capturas/r3-kz-d-16-rolls-0.jpg`. Celular: la línea de datos no se muestra. Sigue abierto como BAJA, ver sección 5. |
| P-034 | BAJA | Pedido sin la configuración completa y con muchos obligatorios | **ARREGLADO** | Lista completa con importes al lado del formulario; obligatorios solo nombre, email y aceptación (`required` leído en los 8 campos). El envío no lleva `userAgent` ni `locale`. Tras el error 500 simulado el foco va al mensaje y los datos siguen. La confirmación muestra referencia, número y total. `capturas/r3-kz-d-09-pedido.jpg`, `capturas/r3-kz-d-09e-pedido-error-500.jpg`, `capturas/r3-kz-d-09d-pedido-exito.jpg`. |
| P-035 | BAJA | Celular: "Top" e "Inside" ocultas | **ARREGLADO** | Lista en 3 columnas, las 7 a la vista, en vertical y en apaisado. `capturas/r3-kz-m-13-camaras.jpg`, `capturas/r3-kz-m-l-13-camaras.jpg`. |
| P-036 | BAJA | Cámara Inside con una caja lisa | **ARREGLADO** | Pared con ventanas de malla, juntas en el piso y, durante la secuencia, la pared que avanza y el cilindro telescópico. `capturas/r3-kz-d-13g-cam-inside.jpg`, `capturas/r3-lado-secuencia-kz-inside.jpg`. Cilindros visibles solo en parte: decidido. |
| P-037 | BAJA (criterio) | Sin sombra en la vista inicial | **ARREGLADO** | Sombra del conjunto hacia la cámara en Low (suave) y proyectada en High. `capturas/r3-kz-recorte-sombra-r2-r3.jpg`, `capturas/r3-lado-inicio-kz-high-pier-campo-estudio.jpg`. |
| P-038 | BAJA (criterio) | Sin calculadora ni configuración recomendada | **ARREGLADO** | Pestaña Productivity: 5 controles del cliente, viajes y toneladas por hora y por día, con la fórmula y el aviso de que solo volumen y carga útil son del fabricante. `capturas/r3-kz-d-12-productivity.jpg`. No hay "configuración recomendada" por modelo; queda como diferencia menor en la sección 4. |
| P-039 | BAJA (criterio) | Opción bloqueada sin explicación | **ARREGLADO** | "Only on TZP-27, TZP-27-3, TZP-35 and TZP-35-3" en cada tarjeta, más la nota "To get one, pick a model that has it in the Model step". `capturas/r3-kz-d-05-paso4.jpg`. |

## 3. Comparación pareja, eje por eje

| Eje | Cuál está mejor | Por qué |
|---|---|---|
| Primera impresión al cargar | **Parejo** | Las dos muestran una imagen del producto y el avance en el primer segundo y medio. KZ abre en el campo con tractor; pier en estudio blanco, más de catálogo. `capturas/r3-lado-carga-kz-pier.jpg`, `capturas/r3-lado-inicio-1440-kz-pier.jpg`. |
| 3D del producto | **Parejo** | El cabezal de pier tiene más pieza fina (púas, lonas, cuchilla). KZ compensa con rotulado, escalera, mangueras, neumáticos con dibujo, interior y un tractor completo. Ninguno desentona al lado del otro. |
| 3D de la escena | **KZ en variedad, pier en vida** | KZ: galpón, silos, árboles, alambrados, fardos, cielo con nubes. Pier: lote con cultivo en pie que se va cortando y bruma; su fondo es más pobre pero el cultivo "trabaja". Pier tiene además escena de ruta (decidido que KZ no). `capturas/r3-lado-inicio-kz-high-pier-campo-estudio.jpg`. |
| Secuencia de trabajo | **Pier por poco** | Pier trabaja sin parar, arranca sola al pasar a Campo y muestra cifras en vivo. KZ ofrece 6 secuencias distintas de 21 s, con camión, pila o franja, leyenda con datos publicados y la vista desde adentro; ya se puede girar y cambiar de cámara. Lo que le queda a pier es la continuidad. `capturas/r3-lado-secuencia-kz-pier.jpg`. |
| Puntos de interés | **Parejo** | 5 y 5, con ficha. La de pier trae un botón que lleva al paso donde se configura esa pieza; la de KZ lee la configuración actual. En pier los puntos se apagan a los pocos segundos; en KZ quedan mientras el botón está activo. `capturas/r3-lado-puntos-kz-pier.jpg`. |
| Flujo de pasos | **KZ** | Aviso de cada autoajuste (y resumen "5 choices were adjusted… Show all" cuando son varios), motivo en las opciones bloqueadas, atajos, deshacer al reiniciar. Pier no avisa lo que cambia sola. `capturas/r3-kz-m-07-aviso-largo.jpg`, `capturas/r3-kz-m-07b-notice-all.jpg`. |
| Resumen y PDF | **Parejo** | Resumen: el de KZ muestra todo sin desplazar; el de pier abre con una imagen grande y los datos quedan abajo. PDF: el de pier tiene 2 páginas, banda de marca, rendimiento estimado y contacto, pero el link sale encimado y cortado; el de KZ es de 1 página, sobrio, con el link completo. `capturas/r3-lado-resumen-1280-kz-pier.jpg`, `capturas/r3-lado-pdf-kz-pier.png`. |
| Pedido | **KZ** | Las dos muestran la configuración completa al lado. KZ suma errores explicados, foco en el mensaje y una confirmación con referencia, total y pasos siguientes. Pier pide un dato menos (teléfono o email). `capturas/r3-lado-pedido-1280-kz-pier.jpg`. |
| Escritorio 1280×800 | **KZ** | En pier la barra de pasos se parte en dos renglones ("5 Transporte" cae abajo) y el botón "Ver cosechando" sale cortado. KZ entra limpio. `capturas/r3-lado-inicio-1280-kz-pier.jpg`. |
| Celular 390×844 | **KZ** | KZ: visor de 304 px y dos tarjetas de opción enteras a la vista; cámaras en 3 columnas; pedido con la lista plegable. Pier: visor de 422 px y la primera opción cortada. En las dos la ficha del punto tapa parte del visor; en KZ tapa más (P-040). `capturas/r3-lado-celular-kz-pier.jpg`. |
| Tiempos de carga | **KZ** | Dos cargas en frío de cada una, misma máquina: KZ lista en 3,7 y 4,4 s, 397 KB; pier en 4,4 y 5,7 s, 3,7 y 4,1 MB. Primer contenido: 0,19–0,29 s contra 0,30–0,40 s. |
| Fluidez | **Sin veredicto** | Con render por software: KZ 3,3 cuadros/s en la secuencia (2,5 en High), pier 2,0 en Campo. No dice nada de un equipo con GPU. |

## 4. Lo que tiene una y la otra no

Sin repetir lo ya decidido (colores, semáforo, idioma y moneda, código para insertar, escena de ruta, descarga detenida).

**Piersanti tiene y Kobzarenko no (suma para un cliente):**
- Trabajo continuo con cifras en vivo (velocidad, capacidad, toneladas por hora) mientras se sigue configurando. En KZ la secuencia dura 21 s y se corta al cambiar una opción.
- En la ficha del punto de interés, un botón que lleva al paso donde se configura esa pieza.
- "Recomendada: USD …" en cada modelo, además del "desde".
- En el PDF: datos de contacto del fabricante y el rendimiento estimado.

**Kobzarenko tiene y Piersanti no:**
- Aviso de cada autoajuste, con resumen cuando son varios.
- Seis trabajos distintos según la unidad trasera, con camión receptor, pila o franja esparcida.
- Vista interior y vista desde adentro durante el empuje.
- En cada opción bloqueada, en qué modelos sí está.
- Pedido con errores distintos según la causa y confirmación con referencia y total.
- Atajos de teclado con ayuda, deshacer al reiniciar, calidad gráfica a elección, mostrar u ocultar el tractor.
- Link completo en el PDF y en "Copy summary".
- Página de privacidad que nombra lo que se envía y se guarda; 404 con marca.
- Diez veces menos peso en la primera carga.

## 5. Hallazgos abiertos

| Id | Severidad | Hallazgo |
|---|---|---|
| P-033 | BAJA | (parcial) En el celular la leyenda de la secuencia no muestra la línea con las cifras publicadas |
| P-040 | BAJA | En el celular la ficha de un punto de interés tapa el equipo entero y los demás puntos |
| P-041 | BAJA (criterio) | En la vista inicial se ven 4 de los 5 puntos; el de la unidad trasera queda oculto |

**P-033 · BAJA · En el celular la leyenda de la secuencia no muestra las cifras**
- Pasos: en 390×844, "See it in action" con cualquier unidad trasera.
- URL: `U` y `U&rear_unit=reloading_auger&shaft_set=1`. Viewport: 390×844.
- Esperado: la misma línea de datos que en escritorio ("Ø 500 mm auger · 4.5 m unloading height · 6 t/min"), o al menos la cifra principal. Pier mantiene sus cuatro cifras en el celular.
- Obtenido: solo "Stage 1: wall and floor feed the auger · 40 m³" e "Illustrative sequence".
- Capturas: `capturas/r3-kz-m-16-accion-a.jpg`, `capturas/r3-kz-m-16b-accion-a.jpg`; escritorio en `capturas/r3-kz-d-16-auger-3.jpg`.
- Repetir: leer `document.querySelector('#action-hud').innerText` durante la secuencia.
- Reproducido: 2 corridas (sinfín y portón estándar).

**P-040 · BAJA · En el celular la ficha de un punto de interés tapa el equipo entero**
- Pasos: en 390×844, `···` → Key features, tocar un punto.
- URL: `U`. Viewport: 390×844.
- Esperado: ver la ficha y la pieza que describe a la vez, como en escritorio.
- Obtenido: la ficha ocupa `[82,65]–[382,280]` de un visor que va de y = 57 a 361; el equipo está en `[22,87]–[368,203]`. Queda tapado casi entero, y los 5 puntos quedan debajo de la ficha: para abrir otro hay que cerrarla primero. En pier la ficha tapa la mitad de abajo del visor y la máquina se sigue viendo arriba.
- Capturas: `capturas/r3-kz-m-15b-hotspot-floor.jpg`, `capturas/r3-kz-m-15-hotspot-front_wall.jpg`, `capturas/r3-lado-celular-kz-pier.jpg`.
- Repetir: `__kz.hotspotsOn` activo, tocar `[data-hotspot=floor]` y comparar el rectángulo de `#hotspot-card` con `__kz.frame().subject`.
- Reproducido: 2 corridas (pared frontal y piso).

**P-041 · BAJA (criterio) · En la vista inicial se ven 4 de los 5 puntos**
- Pasos: abrir `U`, activar Key features sin girar la vista.
- URL: `U`. Viewport: 1440×900, 1280×800 y 390×844.
- Esperado: los 5 puntos a la vista desde el arranque, como en pier.
- Obtenido: "Interchangeable rear unit" tiene opacidad 0 desde la cámara general, porque la unidad trasera queda del lado de atrás; aparece al pasar a la cámara Rear o al girar. Es justo el punto que explica el diferencial comercial del producto.
- Capturas: `capturas/r3-kz-d-15-hotspots-on.jpg` (4 puntos), `capturas/r3-kz-w-15-hotspot-rear_unit.jpg` (visible desde atrás).
- Reproducido: los 3 viewports. Es criterio: ocultar un punto que no se ve es correcto; la alternativa es elegir otra cámara al activar los puntos.

**Observaciones sin número.** El PDF de KZ deja el tercio inferior de la hoja en blanco. Durante un arrastre con el mouse la secuencia corre más lento que el reloj (render por software).

## 6. Regresión corta sobre lo que ya estaba bien

Sin roturas en lo muestreado: totales (sinfín + juego de cardanes €66.200; discos €74.200; rodillos €70.700; cargador de remolacha €76.500; cinta €71.500; TZP-46 €66.000), 5 pasos, comparador con A guardada, detalle de precio, compartir, resumen con número, fecha y tres vistas, PDF de una página que coincide con lo configurado, pedido interceptado, privacidad, celular sin desborde en 390 y 320 px. Cabecera `Strict-Transport-Security` presente; ruta inexistente responde 404 con marca. 0 errores de consola en todas las corridas, salvo el 500 simulado. `capturas/r3-kz-d-10-comparar.jpg`, `capturas/r3-kz-d-02-precio-detalle.jpg`, `capturas/r3-kz-d-08-resumen.jpg`, `capturas/r3-kz-pdf-pagina-1.png`, `capturas/r3-kz-d-18-privacy.jpg`.

## 7. Qué no se pudo comparar o probar

- **Fluidez con GPU real.** Todo fue con render por software.
- **Hallazgos de las otras dos áreas** (funcional y visual): no se revisaron; esta ronda cubrió los 14 de paridad.
- **Reintentos de carga** (`#load-issue`, `#media-notice`): no se provocaron fallas de red.
- **Giro de las ruedas** de los esparcidores: el avance se confirmó por el fondo; el giro no se distingue en fotos fijas.
- **Piersanti:** esta ronda no se volvió a mirar su comparador, la escena de ruta, la carga sobre el carro ni la pestaña Rendimiento (vistas en la ronda 2). Sus puntos técnicos se apagan solos y la ficha se abrió con el teclado, no con un clic.
- **Modelos de KZ en 3D:** se miraron TZP-39 y TZP-46; los otros cinco no.
- **Errores del pedido con el Worker real:** solo respuestas simuladas, 0 envíos reales.
- **Tiempos:** otras dos auditorías usaban la máquina a la vez; las cargas medidas durante sus picos llegaron a 8 s (KZ) y 17 s (pier). Los tiempos del cuadro son de las dos cargas hechas con la máquina más libre.

## 8. Guiones usados

`scripts/r3-lib.mjs`, `scripts/r3-run.mjs`, `scripts/r3-perf.mjs` (copias de los de la ronda 2 con la URL nueva, el viewport 1280×800 y el prefijo `r3`). Recorridos: `r3-kz-a.json` (carga, puntos, Productivity, cámaras), `r3-kz-b.json` y `r3-kz-b2.json` (secuencia e interacción con tiempos de reloj), `r3-kz-c.json` y `r3-kz-c2.json` (las otras cinco unidades; avance del esparcidor), `r3-kz-d.json` (pedido, resumen, PDF, privacidad), `r3-kz-e.json` (cuadros por segundo, High, Copy summary), `r3-kz-w.json` (1280×800), `r3-kz-m.json`, `r3-kz-m2.json`, `r3-kz-m3.json` (celular), `r3-pier-a.json`, `r3-pier-w.json`, `r3-pier-m.json`, `r3-pier-e.json` (Piersanti, solo mirar).
