# Ficha de investigación · Draper Piersanti DF2100

Fuentes completas y citas textuales: [`investigacion-piersanti.md`](investigacion-piersanti.md) (máquina, marca, opciones, precios) e [`investigacion-cosechadoras.md`](investigacion-cosechadoras.md) (clases y potencias de cosechadoras). Datos que usa la demo: [`datos-df2100.json`](datos-df2100.json).

Estado: **P** = publicado por Piersanti · **T** = tercero (medio, concesionario, fabricante de cosechadoras) · **S** = supuesto de la demo, a confirmar.

Fuentes principales de Piersanti:
- **[WEB]** https://piersanti.com.ar/draper-df2100/
- **[PDF]** folleto "Nuevo Draper DF2100": https://piersanti.com.ar/wp-content/uploads/2025/06/Draper-DF2100-Digital_compressed.pdf (tabla DIMENSIONES, p. 5; accesorios, p. 6)
- **[DRIVE]** carpeta "NUEVO Draper DF2100" que mandó Adrián: 18 renders (vistas generales y detalles), sin fichas ni medidas.

## 1. Modelo

| Dato | Valor | Fuente | Estado |
|---|---|---|---|
| Modelo de la demo | Draper flexible DF2100, la línea "PREMIUM" de Piersanti | WEB, DRIVE | P |
| Nombre por ancho | DF21 + pies (DF2130 … DF2145): calco "DF2145" en una foto oficial | PDF p. 3; avisos de venta | T / inferido |
| Lanzamiento | AgroActiva 2025; renovación de la DF-2000 | Maquinac 11/06/2025; Cadena 3 | T |

## 2. Anchos (los 6 publicados)

| Pies | Largo de corte | Largo total | Peso | Estado |
|---|---|---|---|---|
| 30 | 9,07 m | 9,54 m | 3.594 kg | P (PDF p. 5) |
| 35 | 10,60 m | 11,14 m | 3.898 kg | P |
| 37 | 11,20 m | 11,74 m | 4.050 kg | P |
| 40 | 12,04 m | 12,58 m | 4.286 kg | P |
| 42 | 12,73 m | 13,28 m | 4.520 kg | P |
| 45 | 13,64 m | 14,19 m | 5.000 kg | P |

En todos: profundidad ("ancho total") 2,80 m y molinete orbital de Ø 1,08 m (P, PDF p. 5).
La web en inglés agrega 25 pies y Maquinac habla de 43 pies: se tomaron como errores (el folleto y la web en español dicen 30–45).

## 3. Acople a la cosechadora

| Dato | Valor | Fuente | Estado |
|---|---|---|---|
| Marcas | "Adaptable a todas las marcas" | WEB | P |
| Cómo | "Preembocador con máscara adaptable a diferentes modelos" | WEB, PDF | P |
| Potencia mínima | "Apto para cosechadoras Clase 5 o superiores" | WEB | P |
| Marcas listadas por un concesionario | Claas, John Deere, Case IH, New Holland, Massey Ferguson, Fendt | Mascus (concesionario de Hungría) | T |
| Foto oficial montado | Case IH Axial-Flow | fotos de WEB | P |
| Cosechadoras de la demo | 6 marcas, 28 modelos, con potencia y clase | sitios de cada fabricante, Revista Cultivar, Agrofy; clase por tabla INTA PRECOP | T |
| Clase mínima por ancho | 30 pies: clase 5 · 35–37: clase 6 · 40: clase 7 · 42–45: clase 8 | inferida (ver SUPUESTOS) | **S** |
| Forma de la máscara por marca | representación genérica (5 tipos) | — | **S** |

## 4. Opciones de la demo

| Opción | Qué es | De serie / opcional | Fuente | Precio demo |
|---|---|---|---|---|
| Molinete | Orbital a leva (de serie) · a levas (lotes caídos o acamados) · a levas con púas de acero (arroz) | P | WEB, PDF | +6.500 / +9.800 (S) |
| Mando de cuchillas | Cardánico con zafe (de serie) · Schumacher | P | WEB | +6.900 (S) |
| Punteras laterales | Plástica (de serie) · abridora regulable (arroz, trigo, cebada, avena) · cuchilla vertical 1,2 m (colza) | P | PDF p. 6 | +2.400 / +7.800 (S) |
| Sinfín transversal | Para legumbres o cultivos de alto volumen y bajo peso | P (opcional) | PDF p. 6 | +5.900 (S) |
| Copiado de terreno | Wi-Fi Box de serie · + sensor de altura con palpador | P | WEB, PDF | +1.900 (S) |
| Ruedas de apoyo | Con pulmones neumáticos; opcionales en 30/35/37, **de serie en 40/42/45** | P | PDF p. 6 | +4.800 en 30–37 (S) |
| Carro de transporte | Propio: avantrén, ruedas duales, ejes reforzados, luces reglamentarias | P (incluido) | WEB | incluido |

Otros de serie que figuran como incluidos: correa Gates Poly Chain GT Carbon, transmisión cardánica con zafe, preembocador con máscara, puntera plástica, cobertores rotomoldeados, ángulo de corte regulable desde la cabina (P).

## 5. Restricciones que aplica el configurador

| Regla | Estado |
|---|---|
| Solo los 6 anchos publicados | P |
| Ruedas de apoyo: no se pueden quitar en 40, 42 y 45 pies | P |
| Cosechadoras clase 4 (John Deere S440, Don Roque RV 125 M): no se pueden elegir; el aviso sugiere el DF1000 | P (clase 5+) |
| Ancho máximo según la clase de la cosechadora (si cambia el ancho, la cosechadora se ajusta con aviso) | **S** |
| Puntera abridora y cuchilla vertical: una u otra (van en el mismo lugar) | **S** |
| Púas de acero: solo con el molinete a levas (es una opción del mismo grupo) | P |

## 6. Precios

Piersanti no publica precios. Ancla: **DF2140 a USD 129.580 de lista** (aviso de EMT Maquinarias, Cañada de Gómez, en Agroads/Agrofy; probablemente + IVA) (T). Los demás anchos: ancla ± USD 2.900 por pie (S). Opcionales: estimados (S). Todo en USD, sin IVA, rotulado "Precio de referencia". Se cambian en `datos-df2100.json` (un solo archivo).

## 7. Marca

| Dato | Valor | Fuente |
|---|---|---|
| Colores | azul #214D80, rojo #DE0C1A, celeste #39A2DB | logo y CSS de la web (P) |
| Tipografía | Open Sans y Figtree en la web (las usa la demo, licencia OFL); Gotham en el folleto | CSS, PDF (P) |
| Logo | PNG oficial de la web (no hay SVG publicado) | WEB (P) |
| Máquina | gris claro con escudos laterales oscuros y panel azul con el logo, detalles amarillos (renders); en una foto real, gris pizarra | DRIVE, WEB |
