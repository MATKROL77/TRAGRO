# Decisiones: cuatro máquinas nuevas en el configurador

El pedido fue sin preguntas. Estas son las decisiones que tomé y por qué. Todo lo numérico vive en los catálogos JSON:
cambiar un precio, un rango o una regla no requiere tocar código.

## Arquitectura

- **Un catálogo por máquina**, con el mismo formato que la sembradora: `src/config/families/{header,sprayer,cart,mixer}.json`.
  Cada uno trae sus modelos, pasos, grupos de opciones, reglas, precios (`pricing`) y parámetros de rendimiento editables (`params`).
- **La sembradora no se tocó.** Sigue usando `src/config/catalog.json`, `rules.json` y `pricing.json`, y su código
  (modelo 3D, Campo, Ruta, panel de rendimiento, simulación) corre por el mismo camino de antes.
  Donde el código es compartido, la rama de la sembradora es la misma de antes.
- **Los identificadores son únicos entre máquinas** (modelos `ch16m`, `px36`…, grupos `headerFold`, `sprayBoom`…).
  Así las traducciones, el código de configuración y las reglas no chocan.
- **Máquinas sin surcos** (pulverizadora, tolva, mixer) guardan `rows = 1` y `spacingCm = 0`. El ancho de labor de la pulverizadora sale del botalón.
- **Geometría 100 % procedural** en three.js, como el respaldo de la sembradora. Sin modelos externos ni marcas reales.
  La cosechadora y el camión son estilizados. El tractor es el mismo de la sembradora (procedural o el GLB propio).
- **Al cambiar de máquina** se guarda la configuración de la anterior: volver la recupera tal cual.

## Selector y URL

- **Selector arriba:** en escritorio va en el encabezado. En celular y embebido es una tira debajo del encabezado.
- **`?maquina=`** acepta `sembradora`, `cabezal`, `pulverizadora`, `tolva` y `mixer` (también `?machine=`).
  Manda sobre un `cfg` de otra máquina. Los enlaces compartidos y la URL en vivo lo agregan solos (la sembradora no lo lleva, para que sus enlaces no cambien).
- **El número de configuración** mantiene el prefijo `UX` de la marca para todas las máquinas.

## Consulta (lead)

- **El lead lleva `machine`** (`sembradora` | `cabezal` | `pulverizadora` | `tolva` | `mixer`) además de las hectáreas.
- **El Worker** (`deploy/worker.js`) lo normaliza: si llega otro valor, guarda `sembradora`.
  También lo guarda en la metadata de KV, para listar por máquina sin abrir cada registro.
- **El texto de WhatsApp y el email** usan una línea de rendimiento propia de cada máquina y suman los avisos.

## Cabezal maicero / girasolero

- **Distancias:** 35, 42, 52,5 y 70 cm. Ancho = surcos × distancia.
- **Modelos por rango de surcos:**

  | Modelo | Surcos | Ancho máximo |
  |---|---|---|
  | UX CH 8 | 4–8 | 5,6 m |
  | UX CH 16 | 8–16 | 11,2 m |
  | UX CH 24 | 12–24 | 16,8 m |

  Si un ancho no entra, se recortan surcos, igual que en la sembradora.
- **Plegable desde 12 surcos** (regla `headerFoldMinRows`). Cada ala lleva un cuarto de los surcos y se pliega hacia arriba, sobre el centro: queda del ancho del centro y del doble de alto.
- **Girasol vs. maíz:**
  - girasol: puntones bajos y chatos, más bandejas largas galvanizadas, con un adicional por surco;
  - maíz: puntones largos y afinados.
- **Transporte:**
  - **con carro** (por defecto), el cabezal va a lo largo sobre un carro de 4 ruedas detrás del tractor. Ancho de ruta = el del carro (2,5 m); largo = ancho plegado + lanza;
  - **sin carro**, va montado en la cosechadora. Ancho = el del cabezal (mínimo 3,3 m por la cosechadora); el largo del tren ya incluye la cosechadora.
  - El chequeo usa la misma lógica de perfiles legales de la sembradora. Si no pasa, la tarjeta de Transporte sugiere la opción que lo resuelve (plegable o carro).
- **Cálculo:**
  - ha/h = ancho × velocidad (4–9 km/h) × eficiencia (0,7) / 10;
  - ha/día con horas editables (10 por defecto);
  - toneladas por hora y por día con un rinde editable (9 t/ha por defecto);
  - potencia de cosechadora sugerida = 150 + 20 HP por surco (a 52,5 cm), con un tope 20 % mayor.
- **Animación en Campo:**
  - la cosechadora avanza por el lote a la velocidad elegida;
  - las plantas de cada surco dentro del ancho se inclinan hacia el cabezal, se hunden y quedan como rastrojo corto;
  - de un lado queda el cultivo en pie y del otro el lote ya cosechado;
  - el picador y el sinfín giran mientras cosecha.

## Pulverizadora de arrastre

- **Modelos por capacidad:**

  | Modelo | Tanque | Botalón |
  |---|---|---|
  | UX PA 28 | 2.000–3.000 L | 18–28 m |
  | UX PA 36 | 3.000–5.000 L | 24–36 m |

- **Tramos:** 3 tramos hasta 21 m; desde 24 m se fuerzan 5 (regla `sprayFoldLong`). Con 3 tramos, un ala de más de 21 m plegada hacia adelante pasaba de 10 m de largo.
  El plegado anima: subir el botalón → puntas sobre las alas (5 tramos) → alas hacia adelante a los costados.
- **Picos** cada 35 o 52,5 cm. La cantidad se calcula sola: ⌊botalón / distancia⌋ + 1.
- **Corte:** 1, 3, 5, 7 o 9 secciones, o pico a pico. 9 secciones y pico a pico exigen la computadora con GPS (regla `sprayNozzleNeedsGps`; si se baja a la básica, vuelve a 5 secciones).
- **Equipamiento:**
  - tanque de agua limpia y lavamanos (opción conjunta);
  - marcador de espuma, que en Campo deja gotas en la punta del botalón;
  - computadora básica o con GPS. La antena y el terminal van en un mástil al frente del tanque, para que se vean también en Estudio.
- **Cálculo:**
  - ha por tanque = litros / caudal (40–150 L/ha, editable);
  - ha/h con velocidad de 12 a 25 km/h y eficiencia 0,7;
  - ha/día, cargas por día y litros por día;
  - tractor sugerido = 60 + 14 HP por m³ + 1,4 HP por metro de botalón.
- **Caso límite 36 m + 5.000 L:** es válido. Pliega en 5 tramos dentro de 2,6 m de ancho y muestra un aviso con la potencia necesaria y la recomendación de lastre.
- **Animación:**
  - un abanico translúcido y gotas (partículas livianas, 22 por pico) en cada pico, mientras avanza por un lote de soja;
  - todo se apaga en cuanto se detiene o se pliega.

## Tolva autodescargable

- **Modelos por capacidad:**

  | Modelo | Capacidad |
  |---|---|
  | UX TA 24 | 14–24 t |
  | UX TA 36 | 24–36 t |

- **Tándem desde 24 t:** regla `cartTandemFrom24`, sin reversión. Con 24 t o más, "Eje simple" queda **bloqueado** y se fuerza tándem.
  Caso límite: 36 t en 1 eje no se puede elegir. Si llega así (enlace viejo, código), se corrige a tándem con aviso.
- **Sinfines:**

  | Sinfín | Caudal | Largo | Altura de descarga |
  |---|---|---|---|
  | 14" | 4 t/min | 7,2 m | 4,1 m |
  | 16" | 5,5 t/min | 8,0 m | 4,5 m |
  | 18" | 7,5 t/min | 8,8 m | 4,9 m |

  El alcance que se muestra es el horizontal desde el costado de la tolva hasta la boca, calculado con la misma geometría que se dibuja.
- **Plegado:** el sinfín se pliega hacia atrás sobre el borde izquierdo (la tolva queda más angosta que plegándolo por delante); la lona se cierra.
- **Densidad del grano:** 0,75 t/m³ para el volumen de la tolva.
- **Cálculo de viajes por hora:** ciclo = llenado (capacidad / t/min de la cosechadora, editable) + ida y vuelta (distancia editable ÷ velocidad) + descarga (capacidad / caudal del sinfín) + 2 min de maniobra.
  De ahí salen viajes/h, t/h y t/día.
- **Ancho de ruta:** por la trocha, los neumáticos de flotación y el sinfín plegado al costado, las tolvas miden de 3,2 a 3,6 m. El chequeo las marca como maquinaria especial (amarillo), como pasa con las reales.
- **Avisos:** desde 32 t sin rodado dual, recomienda el dual.
- **Animación en Campo:**
  - el sinfín se despliega;
  - cae un chorro de grano (partículas) sobre un camión estilizado al costado;
  - la tolva se vacía y el camión se llena, a un ritmo proporcional al caudal del sinfín.

## Mixer forrajero

- **Modelos:**

  | Modelo | Volumen |
  |---|---|
  | UX MX 14 | 6–14 m³ |
  | UX MX 30 | 14–30 m³ |

  Tipos: vertical de 1, 2 o 3 sinfines, u horizontal de 4 sinfines.
- **Volumen nominal vs. tina dibujada:** el volumen de catálogo incluye el copete y los suplementos. La tina dibujada tiene el nominal / 1,6. Así un 14 m³ mide unos 2,55 m de ancho, como los reales.
- **Avisos:**
  - vertical de 1 sinfín con más de 18 m³: aviso de mezcla despareja, con botón para pasar a 2 sinfines. **Caso límite 30 m³ con 1 sinfín: aviso, no bloqueo.**
  - 2 sinfines con más de 27 m³: sugerencia de 3.
- **Cálculo:**
  - kg por carga = volumen × densidad (330 kg/m³, editable) × 0,8 de llenado útil;
  - cabezas por carga = kg por carga / ración por cabeza (28 kg, editable);
  - cargas por día para el rodeo (editable) y horas por día según el tiempo por carga.
- **Animación:**
  - los sinfines giran con la mezcla a la vista (textura de forraje que gira y respira);
  - se abre la puerta de descarga y la cinta se mueve;
  - el encuadre de Campo es desde arriba.

## Precios

- **Orientativos en USD,** editables en cada catálogo (`pricing.models` y `pricing.options`).
  - Las opciones que dependen del modelo (capacidades compartidas entre dos modelos) usan claves `grupo.opción@modelo` con `ifModel`.
  - Las que van por surco usan `perRow`.
- **Como en la sembradora,** el precio se muestra como cotizador (sin la leyenda de "orientativo" en la tarjeta), con la conversión local/exportación y el plazo de entrega de cada opción.

## Imágenes de carga y respaldo

- **`public/poster-<máquina>.jpg`** se generan del render (`node tools/report/posters.mjs`). La pantalla de carga las usa, con una silueta SVG propia de cada máquina y el texto "Preparando tu …".
- **Sin WebGL,** el aviso muestra la imagen de la máquina elegida (la sembradora mantiene su silueta).

## Lo que quedó fuera, a propósito

- **La vista de detalle (despiece)** sigue siendo sólo del cuerpo de siembra: las máquinas nuevas no tienen un "cuerpo" equivalente y el botón se oculta.
- **El mixer no se pliega** (botón oculto). La tolva usa "Plegar" para el sinfín y la lona.
- **La computadora de la pulverizadora** no se dibuja dentro de la cabina del tractor (el tractor es compartido). Se representa con el mástil y la antena sobre la máquina.
