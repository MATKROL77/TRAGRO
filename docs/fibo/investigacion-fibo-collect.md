# fibo Collect: investigación para el configurador 3D

Fecha de relevamiento: 6 de diciembre de 2026. Archivo de datos asociado (B): [`fibo-collect-config.json`](./fibo-collect-config.json).

**Aclaración de producto.** fibo Collect no es una "mobile batching plant". Es una estación drive-thru de autoservicio para retirar hormigón, mortero y carpeta (screed). Se monta sobre las plantas dosificadoras compactas de fibo intercon A/S (modelos FS, F y FP + Inliner) y suma silo de cemento, cinta de descarga, kiosco de pago, lavado automático del mezclador y reciclaje del agua de lavado.

**Estados usados en todo el documento**
- **publicado**: lo publica fibo (web, brochure, ficha técnica o caso de cliente).
- **estimado**: derivado de material oficial (escala de planos o fotos, o cálculo). Se indica cómo se derivó.
- **supuesto**: elección razonable sin fuente.
- **no publicado**: fibo no publica el dato.

**Abreviaturas de fuentes** (las URL completas están en la sección C y en `sources` del JSON)

| Abreviatura | Documento |
|---|---|
| brochure 2026 | [fibo Collect brochure ENG digital, feb. 2026](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) |
| brochure 2024 | [brochure print, sept. 2024](https://fibointercon.com/wp-content/uploads/2025/05/fiboCollect_brochure_print.pdf) |
| ficha F | [F 1200/1800/2200, oct. 2026](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf) |
| ficha FS | [FS 500/1200/1800, oct. 2026](https://fibointercon.com/wp-content/uploads/2026/10/FS-500-1200-1800_online.pdf) |
| ficha FP | [FP 1200/1800/2200, oct. 2026](https://fibointercon.com/wp-content/uploads/2026/10/FP-1200-1800-2200_online.pdf) |
| onepager | [fibo Collect vs fibo SMART, one-pager](https://7385045.fs1.hubspotusercontent-na1.net/hubfs/7385045/fibo%20Collect/Brochures/ENG/fibo%20Collect%20vs%20fibo%20SMART%20%E2%80%94%20One-Pager.pdf) |
| comparativa | [web: fibo Collect vs fibo Smart](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) |
| self-service | [web: self-service concrete](https://fibointercon.com/self-service-concrete/) |
| drive-thru | [web: drive-through concrete](https://fibointercon.com/drive-through-concrete/) |
| batching | [web: concrete batching plant](https://fibointercon.com/concrete-plant-solutions/concrete-batching-plant/) |
| web F | [web: F model](https://fibointercon.com/mobile-concrete-batching-plant-f-model/) |
| web Collect | [web: fibo Collect](https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/) |

Las páginas del brochure 2026 son las impresas en el documento. El PDF digital agrupa dos páginas impresas por hoja; por ejemplo, los planos de p.8–9 están en la hoja 5 del PDF.

---

## A. Tabla de datos

### A.1 Modelos y variantes

| Dato | Valor | Fuente (URL) | Estado |
|---|---|---|---|
| Gamas de fibo Collect | FS range, F range, FP Inliner Standard, FP Inliner Extended | [brochure 2026, p.8–9](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Componentes de la estación | 1 tolvas de áridos, 2 mezclador planetario, 3 cinta de descarga, 4 silo de cemento, 5 pago, 6 reciclaje del agua de lavado | [brochure 2026, p.8–9](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Modelos FS | FS1200 y FS1800. 2 tolvas (1 de arena, 1 de grava), para patios chicos y pocas mezclas | [brochure 2026, p.14](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Modelos F | F1200 y F1800. 4 tolvas, mayor variedad de hormigones y morteros. F2200 figura en la ficha F | [brochure 2026, p.15](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf) | publicado |
| Modelos FP | FP1200 y FP1800: planta independiente sin tolvas propias, combinable con un Inliner. FP2200 figura en la ficha FP | [brochure 2026, p.16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [ficha FP](https://fibointercon.com/wp-content/uploads/2026/10/FP-1200-1800-2200_online.pdf) | publicado |
| Mezcladores para Collect | 1.200 / 1.800 / 2.200 L | [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) | publicado |
| Mezclador 1200 | 1.200 / 800 L (bruto/neto), 10–16 m³/h, motor 18,5 kW | [brochure 2026, p.14–16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Mezclador 1800 | 1.800 / 1.100 L, 20–30 m³/h, 30 kW | [brochure 2026, p.14–16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Mezclador 2200 | 2.200 / 1.400 L, 25–45 m³/h, 55 kW | [ficha FS](https://fibointercon.com/wp-content/uploads/2026/10/FS-500-1200-1800_online.pdf) (columna "F2200") | publicado |
| Tolvas por modelo | FS: 2 × 2,4 m³; F: 4 × 2,4 m³; extendidas: 3,9 m³ c/u | [brochure 2026, p.14–15, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf) | publicado |
| Capacidad máxima de tolvas | 15,6 m³ (= 4 × 3,9). Con FP Inliner, hasta 10 tolvas | [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) | publicado |
| Aplicaciones FS1200 | Mortero + carpeta, **o** hormigón + carpeta (dos de tres) | [drive-thru](https://fibointercon.com/drive-through-concrete/) | publicado |
| Aplicaciones F1200 | Hormigón, mortero y carpeta | [drive-thru](https://fibointercon.com/drive-through-concrete/) | publicado |
| Aplicaciones FS1800 / F1800 / F2200 | Se asumen iguales a FS1200 / F1200 | — | supuesto |
| Inliner: rango | 3–8 cajas de 10–25 m³ (40–150 m³) sobre cinta de pesaje | [self-service](https://fibointercon.com/self-service-concrete/); [web Inliner](https://fibointercon.com/concrete-plant-solutions/equipment/inliner/) | publicado |
| Inliner: configuraciones | 10 m³ × 4/6/8; 15 m³ × 3/6; 25 m³ × 3/6 | [brochure 2026, p.17](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| FP Inliner Extended | Agrega venta de áridos sueltos ("one-stop shop") | [brochure 2026, p.8–9](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Tamaño de tanda | 0,25–1,4 m³ (comparativa, onepager); "desde 0,15 m³" (batching, drive-thru) | [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/); [batching](https://fibointercon.com/concrete-plant-solutions/concrete-batching-plant/) | publicado (en conflicto) |
| Producción de la estación | 5–40 m³/h | [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/); [onepager](https://7385045.fs1.hubspotusercontent-na1.net/hubfs/7385045/fibo%20Collect/Brochures/ENG/fibo%20Collect%20vs%20fibo%20SMART%20%E2%80%94%20One-Pager.pdf) | publicado |
| Precisión de dosificación | ±3 % (±5 % bajo 1 m³ según self-service; ±6 % según onepager) | [self-service](https://fibointercon.com/self-service-concrete/); onepager | publicado (en conflicto) |
| Recetas | 60 en el kiosco (brochure); hasta 100 (comparativa, drive-thru) | [brochure 2026, p.11](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) | publicado (en conflicto) |
| Celdas de carga del mezclador / tanque de agua | 3 × 5.000 kg / 500 L | [brochure 2026, p.14–16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Silo de cemento estándar | 30 m³ | [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Normas | Certificable EN 206 / BS1008 | [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) | publicado |
| Superficie mínima | Smart 12×8 m; FS1200 12×8,5 m (102 m²); F1200 12×12 m (144 m²); Inliner 24×15 m (360 m²). La misma página dice "desde 42 m²" | [self-service](https://fibointercon.com/self-service-concrete/) | publicado (inconsistente) |
| Superficie mínima (otra fuente) | FS 8×12 m; F 11×12 m; FP Inliner 12×24 m | [batching](https://fibointercon.com/concrete-plant-solutions/concrete-batching-plant/); [drive-thru](https://fibointercon.com/drive-through-concrete/) | publicado |
| Peso por familia (web) | FS 4.000–6.500 kg; F 6.500–9.500 kg; FP 3.000–4.500 kg | [batching](https://fibointercon.com/concrete-plant-solutions/concrete-batching-plant/) | publicado |
| FS500 | Mezclador 500/300 L, 3–5 m³/h. Se excluye del demo: no figura como fibo Collect | [ficha FS](https://fibointercon.com/wp-content/uploads/2026/10/FS-500-1200-1800_online.pdf) | publicado |

### A.2 Dimensiones (m)

**Planta completa (W × H × L)**

| Modelo | Trabajo | Con laterales extendidos | Transporte | Brochure Collect 2026 | Peso (kg) | A / kVA | Grupo electrógeno (kVA) | Estado |
|---|---|---|---|---|---|---|---|---|
| FS1200 | 2,5 × 2,6 × 5,9 | 2,5 × 3,1 × 6,0 | 2,3 × 2,6 × 5,6 | 2,3 × 2,5 × 5,3 | 5.500 (brochure: 4.000) | 63/45 (brochure: 50/35) | 65 | publicado ([ficha FS](https://fibointercon.com/wp-content/uploads/2026/10/FS-500-1200-1800_online.pdf), [brochure 2026 p.14](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf)) |
| FS1800 | 3,0 × 2,6 × 6,4 ¹ | 2,7 × 3,1 × 6,5 | 2,3 × 2,6 × 6,1 | 2,3 × 2,5 × 5,9 | 7.500 ¹ (brochure: 6.500) | 80/55 | 100 | publicado ([ficha FS](https://fibointercon.com/wp-content/uploads/2026/10/FS-500-1200-1800_online.pdf), [brochure 2026](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf)) |
| F1200 | 3,0 × 2,6 × 8,5 | 3,0 × 3,1 × 8,9 | 2,3 × 2,6 × 8,5 | 2,3 × 2,61 × 8,7 | 7.500 (brochure: 6.500) | 63/45 (brochure: 50/35) | 65 | publicado ([ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf), [brochure 2026 p.15](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf)) |
| F1800 | 3,4 × 2,6 × 8,8 | 3,4 × 3,1 × 9,3 | 2,3 × 2,6 × 8,8 | 2,4 × 2,61 × 8,9 | 9.500 | 80/55 | 100 | publicado (idem) |
| F2200 | 2,5 × 2,6 × 9,1 ² | 3,7 × 3,1 × 9,6 | 2,5 × 2,6 × 9,1 | — | 10.500 | 125/86 | 150 (supuesto) | publicado ([ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf)); kVA supuesto |
| FP1200 | 2,3 × 2,6 × 2,8 | — | 2,3 × 2,6 × 2,2 | 2,1 × 2,3 × 3,7 | 3.500 (brochure: 3.000) | 63/45 (brochure: 50/35) | 65 | publicado ([ficha FP](https://fibointercon.com/wp-content/uploads/2026/10/FP-1200-1800-2200_online.pdf), [brochure 2026 p.16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf)) |
| FP1800 | 2,5 × 2,6 × 3,4 | — | — | 2,3 × 2,5 × 4,2 | 5.000 (brochure: 4.500) | 80/55 | 100 | publicado (idem) |
| FP2200 | 3,7 × 2,6 × 2,9 | — | — | — | 6.500 | 125/86 | 150 (supuesto) | publicado ([ficha FP](https://fibointercon.com/wp-content/uploads/2026/10/FP-1200-1800-2200_online.pdf)); kVA supuesto |

¹ En la ficha FS la columna está rotulada "F1800". Probablemente es una errata por FS1800.
² W = 2,5 parece repetir el ancho de transporte. Para la sección del mezclador en 3D se usa 3,7 m.

Criterio: se usan como valor principal las fichas de octubre de 2026 (las más recientes). Las cifras del brochure Collect quedan como alternativas en el JSON.

**Inliner** (todo de [brochure 2026, p.17](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); publicado)

| Configuración | Ancho caja | Altura transporte | Cinta de pesaje | Celdas |
|---|---|---|---|---|
| 4 × 10 m³ | 2,44 | 2,95 | 11,5 | 4 × 2000 |
| 6 × 10 m³ | 2,44 | 2,95 | 22,5 | 8 × 2000 |
| 8 × 10 m³ | 2,44 | 2,95 | 23,5 | 8 × 2000 |
| 3 × 15 m³ | 2,32 | 2,95 | 11,5 | 4 × 2000 |
| 6 × 15 m³ | 2,32 | 2,95 | 22,5 | 8 × 2000 |
| 3 × 25 m³ | 2,32 | 2,95 | 11,5 | 4 × 2000 |
| 6 × 25 m³ | 2,32 | 2,95 | 22,5 | 8 × 2000 |

**Piezas y disposición** (origen = centro del mezclador en el suelo; +X = hacia el carril siguiendo la cinta; +Z = lado del silo y del kiosco)

| Dato | Valor | Fuente (URL) | Estado |
|---|---|---|---|
| Ancho de la unidad de tolvas | 2,277 (print 2024: 2,225) | [ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf), cota 2277 mm | publicado |
| Extensión del plano F completo | 15,66 × 10,28 | [ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf), cotas 15661 y 10278 mm | publicado |
| Extensión del plano FS completo | ≈ 15,77 × 7,71 (print 2024: 14,66 × 8,35) | [brochure 2026, p.8–9](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) a escala; [brochure 2024](https://fibointercon.com/wp-content/uploads/2025/05/fiboCollect_brochure_print.pdf) acotado | estimado / publicado |
| Unidad de tolvas: tolvas | 2 por unidad, lado a lado en X | [brochure 2026, p.8–9](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf), plano F | estimado |
| Unidad de tolvas: largo | F 3,3; FS 3,6 | Foto lateral de la [ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf) escalada a L 8,5 / H 2,6; plano FS | estimado |
| Sección mezclador: largo | L − 2×3,3 (F: 1,9 / 2,2 / 2,5) y L − 3,6 (FS: 2,3 / 2,8) | regla derivada del L publicado | estimado |
| Altura del borde de las tolvas | 2,6 (extendidas 3,1) | [ficha F](https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf) | publicado |
| Bastidor: bajo / alto, fondo de embudo | 0,75 / 0,9; 1,0 | foto lateral de la ficha F escalada | estimado |
| Tambor del mezclador: Ø | 1,75 (1200); 2,0 (1800); 2,15 (2200) | 1200: foto escalada. 1800/2200: 1,75 × (V/1200)^(1/3) | estimado |
| Tambor: tope / alto; motor | 2,0 / 0,8; motor-reductor hasta 2,7 | foto lateral de la ficha F escalada | estimado |
| Módulo de extremo +Z (sin rótulo) | F 1,92 × 1,22; FS 1,93 × 1,32; alto 2,0 | [brochure 2026, p.8–9](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) a escala; alto supuesto | estimado / supuesto |
| Cinta: inicio | F/FS X 1,0, Z 0,18; FP X 0,3 | plano p.8–9 a escala | estimado |
| Cinta: fin con 10 m y salida a 2,2 | X ≈ 10,9 (plano: 10,93) | √(L² − Δh²) + inicio | estimado |
| Cinta: alto de entrada / salida por defecto | 0,6 / 2,2 (hidráulica), 3,0 (fija) | foto ficha F; defaults sin fuente | estimado / supuesto |
| Cinta hidráulica: salida | 1,4–4,6; baja a 30–40 cm de la caja de carga | [brochure 2026, p.19](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Cinta: ancho de banda / bastidor | 0,8 o 1,0 / banda + 0,15 | [self-service](https://fibointercon.com/self-service-concrete/); plano (bastidor 0,94–1,05) | publicado / estimado |
| Cinta: apoyo (cilindro o pata) | al 60 % del largo | plano F (X 7,08 sobre 1,0→10,93) | estimado |
| Cinta: velocidad, rascadores, bocas | 1,6 m/s; 2 rascadores; 1 boca de entrada y 1 de salida | [brochure 2026, p.18–19](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Silo: posición | F/FS (4,16; 2,1); FP (3,10; 1,52) | plano p.8–9 a escala | estimado |
| Silo 30 m³: volumen | 30 | [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Silo 30 m³: Ø | 2,2 (plano print 2024: 2,43) | plano p.8–9 a escala | estimado |
| Silo 30 m³: alturas | punta del cono 2,7; cono 1,25; cilindro 7,4; techo 11,35; baranda 1,1 → 12,45 | punta: proporción en [foto Videbæk](https://fibointercon.com/wp-content/uploads/2025/05/Videbaek_1.jpg); cilindro: por volumen; baranda sin fuente | estimado / supuesto |
| Silo 57 m³ | Ø 2,75; cono 1,6; cilindro 9,0; techo 13,3 | volumen de [web silos](https://fibointercon.com/concrete-plant-solutions/equipment/silos/); Ø sin fuente | publicado / supuesto |
| Silo: patas, escalera | 4 patas; escalera con jaula y descanso | plano p.8–9; foto Videbæk | estimado |
| Tornillo de cemento | Ø 0,219; ≈ 3,9 en planta | [web silos](https://fibointercon.com/concrete-plant-solutions/equipment/silos/); plano F | publicado / estimado |
| Kiosco: posición | F/FS: 3,52 antes del fin de la cinta, Z 5,0; FP: 1,6 antes, Z −1,4 | plano p.8–9 a escala | estimado |
| Kiosco: pantalla | táctil de 21", vertical (0,262 × 0,465) | [caso Thorncliffe](https://fibointercon.com/case-story/thorncliffe-building-supply-expand-fibo-collect-across-north-wales/) | publicado |
| Kiosco: cuerpo / techito / huella | 0,60 × 0,65 × 0,30 / 1,0 × 0,9 (tope 2,3) / 0,9 × 0,9 | fotos de [web Collect](https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/) a escala de la pantalla; plano p.8–9 | estimado |
| Kiosco: centro de pantalla | 1,45 | — | supuesto |
| Tanque de reciclaje: posición / huella | F/FS (−3,23; −0,4), 3,05 × 1,17; FP (−2,34; 0,27) | plano p.8–9 (print 2024: 1,62 × 1,86, otra disposición) | estimado |
| Tanque de reciclaje: cámaras / alto | 3 cámaras / 1,3 | [drive-thru](https://fibointercon.com/drive-through-concrete/); alto sin fuente | publicado / supuesto |
| Inliner: inicio / largo de caja | Z 5,2 / largo de cinta ÷ cajas (una fila) | plano FP p.8–9 a escala; regla propia | estimado |
| Silo big bag | 3 m³; huella 1,1 × 1,1 en (2,3; 2,75); alto 4,0 | [web silos](https://fibointercon.com/concrete-plant-solutions/equipment/silos/); unidad sin rótulo del plano F; alto sin fuente | publicado / estimado / supuesto |
| Carril drive-thru | eje Z centrado en el fin de la cinta, 4,0 de ancho | eje según plano; ancho sin fuente | estimado / supuesto |
| Losa | envolvente de todas las piezas + 1,5 | — | supuesto |

### A.3 Opciones y equipamiento

| Dato | Valor | Fuente (URL) | Estado |
|---|---|---|---|
| De serie | Lavado automático del mezclador y reciclaje en circuito cerrado | [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) | publicado |
| Monitoreo remoto fibo Link | Incluido (onepager). La web del modelo F lo da como licencia opcional | [onepager](https://7385045.fs1.hubspotusercontent-na1.net/hubfs/7385045/fibo%20Collect/Brochures/ENG/fibo%20Collect%20vs%20fibo%20SMART%20%E2%80%94%20One-Pager.pdf); [web F](https://fibointercon.com/mobile-concrete-batching-plant-f-model/) | publicado (en conflicto) |
| Medios de pago | Tarjeta, tokens RFID, código de barras emitido por el POS de la tienda | [brochure 2026, p.11](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [web Collect](https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/) | publicado |
| Tarjeta incluida de serie | Sí (el flujo de uso publicado termina en "pay by card") | [caso recycled sand](https://fibointercon.com/case-story/recycled-sand-aggregates-company-invest-into-fibo/) | supuesto |
| Payment Manager | Add-on de software para fibo Collect | [web software](https://fibointercon.com/concrete-plant-solutions/equipment/software/) | publicado |
| API / integración con terceros | Opcional | [onepager](https://7385045.fs1.hubspotusercontent-na1.net/hubfs/7385045/fibo%20Collect/Brochures/ENG/fibo%20Collect%20vs%20fibo%20SMART%20%E2%80%94%20One-Pager.pdf) | publicado |
| Cubiertas automáticas de tolvas | "Fully Automated Hopper Covers". También para cajas del Inliner | [brochure 2026, p.10](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [self-service](https://fibointercon.com/self-service-concrete/) | publicado (opción o serie: no publicado) |
| Cinta hidráulica autoajustable | Rascador invertido, vuelve sola al punto máximo, override manual | [brochure 2026, p.10](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [comparativa](https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/) | publicado |
| Tipos de cinta | Hidráulica 1,0 m: 6/8/10/12/14 m, 4 kW. Fija 1,0 m: 6–14 m, 7,5 kW. Fija 0,8 m: 6–12 m, 4 kW | [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Tipos de cinta (brochure) | Hidráulica 10/12/14 m; fija 1,0 m 8–14 m; fija 0,8 m 8–12 m | [brochure 2026, p.18–19](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado (más restrictivo) |
| Laterales extendidos | +1,5 m³ por tolva (3,9 m³, +60 %) | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Bomba de aditivo + caudalímetro | Hasta 4 bombas | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Cubierta de protección de PVC | Lona de PVC reforzada con malacate manual | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Filtro de polvo del mezclador | Sí | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Vibrador | MVE 100/3, a la izquierda o a la derecha de la tolva | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Color personalizado | Sí ("customize the color") | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [web Collect](https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/) | publicado |
| Rompe-bolsas (bulk bag splitters) | Sí | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Canaleta telescópica para el tanque de reciclaje | Permite alejar el tanque de la máquina | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Sondas de humedad | Hasta 5 | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Paquete invierno | Cinta calefactora y aislación en líneas de líquidos, calefactor radiante en el gabinete de bombas. Hasta −5 °C de noche y −10 °C por períodos cortos | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf); [web invierno](https://fibointercon.com/concrete-plant-solutions/equipment/winter-package/); [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Wattímetro, dosificador de fibra, calentador de agua, neutralizador de pH, aislación acústica, bomba de agua reciclada a limpieza, sensor de temperatura del agua, variador de frecuencia | Sí | [brochure 2026, p.20–21](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| fibo Loop (2026) | El agua reciclada también alimenta la limpieza | [drive-thru](https://fibointercon.com/drive-through-concrete/) | publicado |
| Almacenamiento extra de agua | Posible | [web reciclaje](https://fibointercon.com/concrete-plant-solutions/equipment/recycling-water/) | publicado |
| Prepesaje de cemento | Opcional (±1 %) | [web F](https://fibointercon.com/mobile-concrete-batching-plant-f-model/) | publicado |
| Celdas de pesaje en el silo | Opcionales | [web silos](https://fibointercon.com/concrete-plant-solutions/equipment/silos/) | publicado |
| Silos | Big bag 3 m³; verticales 30–100 t / 15–57 m³; horizontales 16–66 m³ | [web silos](https://fibointercon.com/concrete-plant-solutions/equipment/silos/) | publicado |
| Grupo electrógeno diésel | Opcional, 30–200 kVA (65 kVA para 1200, 100 kVA para 1800) | [web F](https://fibointercon.com/mobile-concrete-batching-plant-f-model/); [brochure 2026, p.14–16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Cinta pivotante robotizada | Dos puntos de descarga | [caso JJ Bolger](https://fibointercon.com/case-story/jj-bolger-irelands-newest-fibo-collect-serves-two-sides-of-the-business/) | publicado |
| Carga de camión mini mix | Bypass que eleva la cinta a 3,6 m, segunda salida de agua, caudalímetros extra | [caso Dutton](https://fibointercon.com/case-story/concrete-batching-plant-for-mini-mix-and-collection/) | publicado |
| Áridos sueltos con bypass | fibo Collect + Aggregates | [caso TPLG](https://fibointercon.com/case-story/a-groundbreaking-innovation-in-poilly-lez-gien-france/) | publicado |
| Opciones de cajas del Inliner | Vibrador, arriostramiento desmontable, rompe-bolsas, cubiertas automáticas | [self-service](https://fibointercon.com/self-service-concrete/) | publicado |
| Dependencia: mini mix requiere cinta hidráulica | La cinta tiene que subir a 3,6 m | — | supuesto |
| Dependencia: laterales extendidos y cubierta PVC solo FS/F | El FP no tiene tolvas propias | [brochure 2026, p.16](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | estimado |
| Exclusión: cubierta PVC y automática a la vez | Son alternativas | — | supuesto |
| Largo de cinta según tipo | Fija 0,8 m sin 14 m | [self-service](https://fibointercon.com/self-service-concrete/) | publicado |

La tolva buffer es exclusiva de fibo SCT y no aplica.

### A.4 Marca

| Dato | Valor | Fuente (URL) | Estado |
|---|---|---|---|
| Logo principal | SVG vertical (viewBox 215 × 284,83), relleno #008E5A sobre blanco, texto convertido a trazos | [fibointercon_logo.svg](https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_logo.svg) | publicado |
| Isotipo (globo) | SVG 512 × 512 y versión cuadrada 215 × 215 | [globe](https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_globe.svg); [globe-square](https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_globe-square.svg) | publicado |
| Favicon | WebP 192 × 192 | [favicon](https://fibointercon.com/wp-content/uploads/2025/04/cropped-2gbtnbbz2iw4sr8b_250_250-192x192.webp) | publicado |
| Color primario | #003D33 (`--e-global-color-primary`) | CSS global de Elementor en [web Collect](https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/) | publicado |
| Secundario | #074553 | idem | publicado |
| Texto | #121212 | idem | publicado |
| Acento (verde del logo) | #008E5A | idem | publicado |
| Paleta adicional | #00B874, #00594B, #10697D, #6E6E6E, #E6E6E6, #FFFFFF, #23232325 | idem | publicado |
| UK Design System (PDF) | El PDF da 404; solo hay una foto PNG sin tokens de color | [PNG](https://fibointercon.com/wp-content/uploads/2026/09/fibo-Collect-UK-Design-System.pdf.png) | no publicado |
| Tipografía web | Noto Sans (toda la tipografía global de Elementor) | CSS de [web Collect](https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/) | publicado |
| Tipografía impresa | Myriad Pro (Black/Bold/Semibold/Regular), embebida en brochure y fichas | [brochure 2026](https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf) | publicado |
| Pintura real de la planta | #E9A11F (aprox. zona RAL 1028; RAL no publicado) | muestreo en [foto F](https://fibointercon.com/wp-content/uploads/2025/05/fibo-Collect-F-Model.png) (mediana #D38E21), [FP-Inliner_gul](https://fibointercon.com/wp-content/uploads/2025/06/FP-Inliner_gul.png) (#D79201 / #F7B224) y [Videbæk](https://fibointercon.com/wp-content/uploads/2025/05/Videbaek_1.jpg) (#FBAC15) | supuesto |
| Descripción del color en avisos | "yellow" (Machineseeker), "Golden" (Machineryline) | [Machineseeker](https://www.machineseeker.com/fibo+intercon-b+1200/i-22100018); [Machineryline](https://machineryline.my/-/sale/mobile-concrete-plants/Fibo-Intercon/F2200--24031423524454181300) | publicado (por terceros) |
| Otros colores de piezas | Cinta gris oscuro (#3C3F46); tolva antracita (#3F4B55, foto UK); galvanizado (#A7ABAF); kiosco gris claro (#D9DCDF) | planos y fotos oficiales | estimado / supuesto |
| Colores de clientes | Hay silos blancos, azules y verdes en fotos de casos | casos en fibointercon.com | estimado |

### A.5 Precios (EUR)

| Dato | Valor | Fuente (URL) | Estado |
|---|---|---|---|
| Precios de lista de fibo | fibo no publica precios. No aparecen en web, brochures ni fichas; la calculadora de ROI es un formulario de contacto | [web ROI](https://fibointercon.com/concrete-plant-solutions/concrete-batching-plant/calculate-roi/) | no publicado |

**Avisos de venta encontrados**

| Equipo | Año | Estado | Precio | Moneda | País | Enlace | Verificación |
|---|---|---|---|---|---|---|---|
| fibo intercon FP1200 | 2026 | nuevo (concesionario) | 117.651 (también USD 125.887 / GBP 97.773) | EUR | Lituania (Kaunas) | [Plant & Equipment](https://www.plantandequipment.com/equipment-items/2026-fibo-intercon-fp1200) | precio leído del JSON-LD de la página |
| fibo intercon B 1200 | 2010 | usado, reacondicionado | 69.000 EXW + IVA; precio nuevo declarado CHF 230.000 | EUR | Suiza (Buchs) | [Machineseeker](https://www.machineseeker.com/fibo+intercon-b+1200/i-22100018) | verificado (actualizado 10.06.2026) |
| fibo intercon F2200 | — | nuevo | a consultar (9 × 2,58 × 2,65 m; 10.500 kg) | — | Lituania (Kaunas) | [Machineryline](https://machineryline.my/-/sale/mobile-concrete-plants/Fibo-Intercon/F2200--24031423524454181300) | verificado, sin precio |
| FIBO FS1800-805-024 | 2024 | usado | oculto / a consultar | — | Estonia (Lääne-Harju) | [TruckScout24](https://www.truckscout24.de/tsp/ts-227-61-852) | verificado, sin precio |
| fibo B1800-862 | 2022 | subasta | terminó sin ofertas; no alcanzó la reserva | — | Dinamarca | [Fymas Auctions](https://fymasauctions.dk/en/Listing/Details/23230724) | verificado, sin precio |
| fibo B1800 | 2022 | usado | 740.000 | DKK | Dinamarca | dba.dk (la página da 404) | no verificable; solo fragmento de buscador |
| Beton2Go MA15-2 | 2017 | usado | 60.000 | EUR | — | aviso eliminado (404) | no verificable; no es fibo Collect |
| Mascus (F2200, B1200, B1800) | — | — | "a consultar" según fragmentos | — | — | avisos eliminados (404) | no verificable |
| Alibaba | — | — | sin avisos de fibo | — | — | — | — |
| fibo Collect completo (estación) | — | — | ningún aviso | — | — | — | no publicado |

**Método de estimación del precio base**

1. **Ancla.** El FP1200 nuevo cuesta €117.651 (Plant & Equipment, 2026). Supuesto: es el módulo mezclador solo, sin silo, cinta, kiosco ni tanque.
2. **Acero adicional.** La diferencia de peso de ficha frente al FP1200 (3.500 kg) se valora a 13 €/kg (supuesto: costo marginal de estructura soldada, tolvas y cintas de pesaje).
3. **Paquete Collect: €105.000** (supuesto, orden de magnitud por componente; sin referencia de mercado):

   | Componente | Precio |
   |---|---|
   | Silo de 30 m³ con tornillo | 30.000 |
   | Cinta hidráulica de 1,0 m × 10 m | 25.000 |
   | Kiosco con terminal de tarjeta y software | 20.000 |
   | Sistema de lavado automático | 12.000 |
   | Tanque de reciclaje | 18.000 |

4. **Fórmula.** Base = redondeo a €5.000 de [117.651 + (peso de ficha − 3.500) × 13 + 105.000].
5. **Control cruzado.** El B1200 declaraba un precio nuevo de CHF 230.000:
   - al tipo medio de 2010 (≈ 1,38 CHF/EUR, supuesto) son ≈ €167.000;
   - a un tipo actual aproximado (≈ 0,94 CHF/EUR, supuesto) son ≈ €245.000.

   El F1200 sin paquete Collect da €169.651 con este método. Coincide con el valor de 2010 sin ajustar por inflación, así que el precio real probablemente está en la mitad alta del rango.
6. **Incertidumbre:** ±20 % (supuesto).
7. **Base de precio:** ex works, sin IVA, transporte, obra civil ni montaje.

| Modelo | Peso usado (kg) | Cálculo | Precio base estimado | Estado |
|---|---|---|---|---|
| FS1200 | 5.500 | 248.651 | **250.000** | estimado (precio de fibo: no publicado) |
| FS1800 | 7.500 | 274.651 | **275.000** | estimado |
| F1200 | 7.500 | 274.651 | **275.000** | estimado |
| F1800 | 9.500 | 300.651 | **300.000** | estimado |
| F2200 | 10.500 | 313.651 | **315.000** | estimado |
| FP1200 (sin Inliner) | 3.500 | 222.651 | **225.000** | estimado |
| FP1800 (sin Inliner) | 5.000 | 242.151 | **240.000** | estimado |
| FP2200 (sin Inliner) | 6.500 | 261.651 | **260.000** | estimado |

El precio base incluye:
- planta y control;
- mezclador autolimpiante;
- silo de 30 m³ con tornillo;
- cinta hidráulica de 1,0 m × 10 m;
- kiosco con pago con tarjeta;
- tanque de reciclaje;
- fibo Link.

**Inliner** (no publicado; estimado). Se calcula como precio por caja × cantidad + cinta de pesaje, todo supuesto:
- caja de 10 m³: €8.500; de 15 m³: €10.500; de 25 m³: €14.000;
- cinta de 11,5 m: €22.000; de 22,5 o 23,5 m: €38.000.

| Configuración | Precio estimado |
|---|---|
| 4 × 10 m³ | 56.000 |
| 6 × 10 m³ | 89.000 |
| 8 × 10 m³ | 106.000 |
| 3 × 15 m³ | 53.500 |
| 6 × 15 m³ | 101.000 |
| 3 × 25 m³ | 64.000 |
| 6 × 25 m³ | 122.000 |

**Opciones.** fibo no publica precios de ninguna opción. Todos son estimados por costo de componente más integración (supuesto); el razonamiento de cada uno está en `pricing.options[*].method` del JSON.

| Opción | Precio estimado (EUR) | Unidad |
|---|---|---|
| Laterales extendidos | 1.800 | por tolva |
| Cubierta PVC / automática | 600 / 3.500 | por tolva o caja |
| Vibrador | 1.200 | c/u |
| Rompe-bolsas | 2.500 | c/u |
| Sonda de humedad (máx. 5) | 3.500 | c/u |
| Bomba de aditivo (máx. 4) | 4.500 | c/u |
| Dosificador de fibra | 9.000 | fijo |
| Prepesaje de cemento | 8.000 | fijo |
| Celdas de pesaje del silo | 5.500 | fijo |
| Filtro de polvo | 6.000 | fijo |
| Wattímetro | 2.000 | fijo |
| Variador de frecuencia | 5.500 | fijo |
| Aislación acústica | 7.000 | fijo |
| Bomba de agua reciclada a limpieza (fibo Loop) | 4.500 | fijo |
| Canaleta telescópica | 2.000 | fijo |
| Neutralizador de pH | 6.500 | fijo |
| Almacenamiento extra de agua | 5.000 | fijo |
| Paquete invierno | 8.500 | fijo |
| Calentador de agua | 2.500 | fijo |
| Sensor de temperatura del agua | 600 | fijo |
| Silo de 57 m³ en lugar de 30 m³ | +12.000 | fijo |
| Silo big bag de 3 m³ | 12.000 | fijo |
| Color personalizado | 3.500 | fijo |
| Cinta fija 1,0 m / fija 0,8 m (en lugar de la hidráulica) | −9.000 / −11.000 | fijo |
| Largo de cinta 6 / 8 / 10 / 12 / 14 m | −4.000 / −2.000 / 0 / +2.500 / +5.000 | fijo |
| Cinta pivotante (segundo punto de descarga) | 22.000 | fijo |
| Kit de carga de mini mix | 9.500 | fijo |
| Cinta bypass de áridos sueltos (solo FP) | 18.000 | fijo |
| RFID / código de barras POS | 3.500 / 4.500 | fijo |
| Payment Manager / integración API | 2.500 / 5.000 | fijo |
| Grupo electrógeno de 65 / 100 / 150 kVA | 18.000 / 24.000 / 32.000 | según mezclador |
| Pago con tarjeta, fibo Link, autolimpieza, reciclaje | 0 | incluido |

Ejemplos de control para tests:
- F1200 por defecto: €275.000.
- FP1200 + Inliner 3 × 15: €278.500.
- F1200 + laterales extendidos: €282.200.

### A.6 Modelos 3D

| Dato | Valor | Fuente (URL) | Estado |
|---|---|---|---|
| Modelo 3D oficial de fibo Collect | No existe descarga. fibo ofrece "customised 3D drawings" solo a pedido | [brochure 2024](https://fibointercon.com/wp-content/uploads/2025/05/fiboCollect_brochure_print.pdf) (business support) | no publicado |
| Sketchfab | Sin resultados (fibo intercon, fibo collect, batching plant fibo, fibo) | [sketchfab.com](https://sketchfab.com/search?q=fibo+intercon) | no publicado |
| 3D Warehouse | Ningún modelo de fibo intercon. Solo plantas dosificadoras genéricas de otras marcas | [3D Warehouse](https://3dwarehouse.sketchup.com/search/?q=fibo%20intercon) | no publicado |
| BIMobject | No se pudo consultar (bloqueo Cloudflare 403) | — | no verificable |
| Conclusión | El demo debe ser 100 % procedural, a partir de las dimensiones de B | — | — |

---

## B. Archivo de configuración

[`fibo-collect-config.json`](./fibo-collect-config.json), validado con `python3 -m json.tool`. Bloques:

- `meta`: leyenda de estados y sistema de coordenadas.
- `sources`: todas las URL.
- `brand` y `colors`: logo, fuentes, tokens hex y colores de materiales.
- `models`: 8 modelos con dimensiones de trabajo, extendidas, transporte y alternativas. Cada uno trae `geometry_3d` ya calculada.
- `inliner`: configuraciones y reglas de caja.
- `parts`: medidas de piezas, cada una con `source` y `status`.
- `layouts`: posiciones en planta por familia.
- `options`: id, grupo, tipo, `applies_to`, `requires`, `allowed_by`, máximos, fuente y estado.
- `defaults`.
- `pricing`: bloque único con anclas, método, precios base, Inliner y opciones.
- `ui`: todos los textos en inglés.

---

## C. Recursos

| Nombre | Enlace | Formato | Licencia |
|---|---|---|---|
| fibo Collect brochure ENG digital (feb. 2026) | https://fibointercon.com/wp-content/uploads/2026/11/fibo-Collect-brochure_ENG-digital.pdf | PDF | sin licencia declarada — usar solo como referencia |
| fibo Collect brochure print (sept. 2024) | https://fibointercon.com/wp-content/uploads/2025/05/fiboCollect_brochure_print.pdf | PDF | sin licencia declarada — usar solo como referencia |
| Ficha F 1200/1800/2200 (oct. 2026) | https://fibointercon.com/wp-content/uploads/2026/10/F-1200-1800-2200_online.pdf | PDF | sin licencia declarada — usar solo como referencia |
| Ficha FS 500/1200/1800 (oct. 2026) | https://fibointercon.com/wp-content/uploads/2026/10/FS-500-1200-1800_online.pdf | PDF | sin licencia declarada — usar solo como referencia |
| Ficha FP 1200/1800/2200 (oct. 2026) | https://fibointercon.com/wp-content/uploads/2026/10/FP-1200-1800-2200_online.pdf | PDF | sin licencia declarada — usar solo como referencia |
| One-pager fibo Collect vs fibo SMART | https://7385045.fs1.hubspotusercontent-na1.net/hubfs/7385045/fibo%20Collect/Brochures/ENG/fibo%20Collect%20vs%20fibo%20SMART%20%E2%80%94%20One-Pager.pdf | PDF | sin licencia declarada — usar solo como referencia |
| Web fibo Collect | https://fibointercon.com/fibo-collect-drive-thru-concrete-mortar-screed/ | HTML | sin licencia declarada — usar solo como referencia |
| Web self-service concrete | https://fibointercon.com/self-service-concrete/ | HTML | sin licencia declarada — usar solo como referencia |
| Web drive-through concrete | https://fibointercon.com/drive-through-concrete/ | HTML | sin licencia declarada — usar solo como referencia |
| Web comparativa Collect vs Smart | https://fibointercon.com/fibo-collect-vs-fibo-smart-comparison/ | HTML | sin licencia declarada — usar solo como referencia |
| Web concrete batching plant | https://fibointercon.com/concrete-plant-solutions/concrete-batching-plant/ | HTML | sin licencia declarada — usar solo como referencia |
| Web F model | https://fibointercon.com/mobile-concrete-batching-plant-f-model/ | HTML | sin licencia declarada — usar solo como referencia |
| Web equipos: silos, cintas, tolvas, Inliner, reciclaje, software, invierno | https://fibointercon.com/concrete-plant-solutions/equipment/ | HTML | sin licencia declarada — usar solo como referencia |
| Logo fibo intercon | https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_logo.svg | SVG | sin licencia declarada — usar solo como referencia (marca registrada; requiere autorización de fibo) |
| Isotipo globo | https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_globe.svg | SVG | sin licencia declarada — usar solo como referencia |
| Isotipo globo cuadrado | https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_globe-square.svg | SVG | sin licencia declarada — usar solo como referencia |
| Favicon | https://fibointercon.com/wp-content/uploads/2025/04/cropped-2gbtnbbz2iw4sr8b_250_250-192x192.webp | WebP | sin licencia declarada — usar solo como referencia |
| Foto de estudio modelo F | https://fibointercon.com/wp-content/uploads/2025/05/fibo-Collect-F-Model.png | PNG | sin licencia declarada — usar solo como referencia |
| Foto Videbæk | https://fibointercon.com/wp-content/uploads/2025/05/Videbaek_1.jpg | JPG | sin licencia declarada — usar solo como referencia |
| Foto FP + Inliner | https://fibointercon.com/wp-content/uploads/2025/06/FP-Inliner_gul.png | PNG | sin licencia declarada — usar solo como referencia |
| Render isométrico F1200 | https://fibointercon.com/wp-content/uploads/2026/06/F1200.png | PNG | sin licencia declarada — usar solo como referencia |
| Imagen "UK Design System" (el PDF da 404) | https://fibointercon.com/wp-content/uploads/2026/09/fibo-Collect-UK-Design-System.pdf.png | PNG | sin licencia declarada — usar solo como referencia |
| Caso Thorncliffe (pantalla de 21") | https://fibointercon.com/case-story/thorncliffe-building-supply-expand-fibo-collect-across-north-wales/ | HTML | sin licencia declarada — usar solo como referencia |
| Caso JJ Bolger (cinta pivotante) | https://fibointercon.com/case-story/jj-bolger-irelands-newest-fibo-collect-serves-two-sides-of-the-business/ | HTML | sin licencia declarada — usar solo como referencia |
| Caso Dutton (mini mix, 3,6 m) | https://fibointercon.com/case-story/concrete-batching-plant-for-mini-mix-and-collection/ | HTML | sin licencia declarada — usar solo como referencia |
| Caso Fielden (FS1200 + big bag) | https://fibointercon.com/case-story/fielden-factors-embrace-innovation-with-fibo-collect-technology/ | HTML | sin licencia declarada — usar solo como referencia |
| Caso TPLG (Collect + Aggregates) | https://fibointercon.com/case-story/a-groundbreaking-innovation-in-poilly-lez-gien-france/ | HTML | sin licencia declarada — usar solo como referencia |
| Aviso FP1200 nuevo (Plant & Equipment) | https://www.plantandequipment.com/equipment-items/2026-fibo-intercon-fp1200 | HTML | sin licencia declarada — usar solo como referencia |
| Aviso B 1200 usado (Machineseeker) | https://www.machineseeker.com/fibo+intercon-b+1200/i-22100018 | HTML | sin licencia declarada — usar solo como referencia |
| Aviso F2200 nuevo (Machineryline) | https://machineryline.my/-/sale/mobile-concrete-plants/Fibo-Intercon/F2200--24031423524454181300 | HTML | sin licencia declarada — usar solo como referencia |
| Aviso FS1800 usado (TruckScout24) | https://www.truckscout24.de/tsp/ts-227-61-852 | HTML | sin licencia declarada — usar solo como referencia |
| Subasta B1800 (Fymas) | https://fymasauctions.dk/en/Listing/Details/23230724 | HTML | sin licencia declarada — usar solo como referencia |
| 3D genérico "concrete batching plant" (no es fibo) | https://3dwarehouse.sketchup.com/model/7f62286c-6513-47b5-8c55-84d260b1ea0e | SKP | Licencia general de 3D Warehouse (Trimble). Solo referencia visual; no representa fibo Collect |
| 3D genérico "Concrete batching plant BM60" (no es fibo) | https://3dwarehouse.sketchup.com/model/55b0fbc7-f79e-4cc2-b1af-fe5a7acff3a8 | SKP | Licencia general de 3D Warehouse (Trimble). Solo referencia visual; no representa fibo Collect |
| Noto Sans | https://fonts.google.com/noto/specimen/Noto+Sans | WOFF2 | SIL Open Font License 1.1 |

---

## D. Prompt para construir el demo

> Copiá todo el bloque siguiente como instrucción para el agente o desarrollador que construya el demo.

```text
OBJETIVO
Construí un demo web de una sola página, en inglés, que sea un configurador 3D de "fibo Collect" de fibo intercon A/S. fibo Collect es una estación drive-thru de autoservicio para retirar hormigón, mortero y carpeta (screed), montada sobre las plantas dosificadoras compactas de fibo (FS, F y FP + Inliner). No la describas como "mobile batching plant".

Stack obligatorio:
- Three.js (versión estable fijada exacta en package.json), TypeScript, Vite.
- Deploy en Cloudflare Workers con Static Assets. El mismo Worker sirve la página y expone POST /api/quote.
- Sin frameworks de UI pesados (no React). DOM nativo + módulos TS.
- Ningún modelo 3D externo: toda la geometría se genera por código (procedural) con primitivas de Three.js (BoxGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry, TubeGeometry) e InstancedMesh.

FUENTE ÚNICA DE VERDAD
El archivo docs/fibo/fibo-collect-config.json (copialo a src/config/fibo-collect-config.json) es la única fuente de:
- precios;
- dimensiones y posiciones;
- colores;
- reglas de opciones;
- valores por defecto;
- todos los textos de la interfaz.

Reglas:
- Prohibido hardcodear números de negocio o textos de UI en el código. Si falta un dato, agregalo al JSON con "source" y "status"; no lo inventes en el código. Si no tenés el archivo, pedilo antes de empezar.
- Generá tipos TypeScript a partir del JSON y validalo al arrancar (en build y en runtime en el Worker). Si la validación falla, el build falla.
- El Worker importa el mismo JSON para recalcular el precio en el servidor.

Bloques del JSON y para qué se usan:
- meta.coordinate_system: origen en el centro del mezclador a nivel del suelo; +X a lo largo de la cinta hacia el carril drive-thru; +Y arriba; +Z hacia silo y kiosco; metros.
- models[]: FS1200, FS1800, F1200, F1800, F2200, FP1200, FP1800, FP2200. Cada uno trae dimensions (working / extended_sides / transport) y geometry_3d con valores ya calculados: hopper_units, hopper_unit_length, mixer_section_length, mixer_section_width, plant_frame_width, hopper_unit_z_centers, end_module_z_center, mixer_drum_diameter (FP: body_w_x, body_l_z).
- inliner: configuraciones FP (cajas, ancho, alto 2,95, largo de cinta de pesaje), box_length_rule = largo de cinta ÷ cajas en una fila, start_z, feed_conveyor.
- parts: alturas y medidas de bastidor, tolvas, mezclador, módulo de extremo, cinta, silo (variantes 30 y 57 m³), tornillo, kiosco, tanque de reciclaje, big bag, generador, equipos chicos y sitio.
- layouts.F / FS / FP: posiciones en planta del inicio de la cinta, silo, kiosco (relativo al fin de la cinta), tanque, big bag, generador e IBC.
- options[]: tipos select / boolean / quantity / range / color / included, con applies_to, value_applies_to, requires, allowed_by, max, max_rule.
- defaults: configuración inicial (F1200, cinta hidráulica de 10 m, salida a 2,2 m, silo de 30 m³, color fibo_yellow).
- pricing: bloque único con base por modelo, Inliner y opciones.
- colors y brand: tokens de marca, materiales, logo y fuentes.
- ui: todos los textos visibles en inglés.

Datos clave, solo para orientarte (el JSON manda):

| Modelo | W × H × L (m) | Tolvas | Mezclador | Base (EUR, estimado) |
|---|---|---|---|---|
| FS1200 | 2,5 × 2,6 × 5,9 | 2 × 2,4 m³ | 1.200 L | 250.000 |
| FS1800 | 3,0 × 2,6 × 6,4 | 2 × 2,4 m³ | 1.800 L | 275.000 |
| F1200 | 3,0 × 2,6 × 8,5 | 4 × 2,4 m³ | 1.200 L | 275.000 |
| F1800 | 3,4 × 2,6 × 8,8 | 4 × 2,4 m³ | 1.800 L | 300.000 |
| F2200 | 2,5 (3,7) × 2,6 × 9,1 | 4 × 2,4 m³ | 2.200 L | 315.000 |
| FP1200 | 2,3 × 2,6 × 2,8 | Inliner obligatorio | 1.200 L | 225.000 + Inliner |
| FP1800 | 2,5 × 2,6 × 3,4 | Inliner obligatorio | 1.800 L | 240.000 + Inliner |
| FP2200 | 3,7 × 2,6 × 2,9 | Inliner obligatorio | 2.200 L | 260.000 + Inliner |

Otros datos clave:
- Borde de tolvas a 2,6 m (3,1 con laterales extendidos).
- Cinta: salida hidráulica 1,4–4,6 m; mini mix a 3,6 m.
- Silo de 30 m³: Ø 2,2 m, techo a 11,35 m.
- Kiosco con pantalla vertical de 21".

GEOMETRÍA PROCEDURAL (todo en metros, leído del JSON)

1. Planta F/FS
   - Bastidor sobre patas (underside 0,75, top 0,9) con riostras diagonales. Usar InstancedMesh para patas y riostras.
   - Mallas laterales bajo las tolvas: plano con alphaMap procedural de rejilla.
   - Unidades de tolvas (1 en FS, 2 en F) centradas en hopper_unit_z_centers, ancho plant_frame_width en X. Cada unidad tiene 2 tolvas lado a lado en X: tronco de pirámide invertido desde el borde a 2,6 m hasta la boca a 1,0 m.
   - Logo fibo (CanvasTexture generada desde el SVG local) en la cara frontal de cada unidad.
   - Laterales extendidos: el borde sube a rim_top_y_extended (3,1).
   - Sección del mezclador: largo mixer_section_length, ancho mixer_section_width, centrada en Z = 0.
     - Tambor cilíndrico de Ø mixer_drum_diameter, tope a 2,0 m, alto 0,8.
     - Motor-reductor hasta 2,7 m.
     - Dos escaleras cortas con barandas galvanizadas.
   - Módulo de extremo (gabinete técnico) en end_module_z_center.
   - Caja eléctrica en el extremo −Z.
2. Planta FP
   - Cuerpo body_w_x × body_l_z centrado en el origen, mismo mezclador.
   - Inliner en una fila a lo largo de +Z desde inliner.start_z: cajas de ancho y alto publicados y largo = cinta ÷ cajas; usar InstancedMesh.
   - Cinta de pesaje debajo de las cajas, a 0,6 m.
   - Tramo inclinado (feed_conveyor) hasta la boca del mezclador.
3. Cinta de descarga
   - Arranca en layouts[familia].conveyor_inlet a inlet_y = 0,6.
   - Su largo es conveyor_length y la salida va a discharge_height. Largo en planta = √(L² − Δh²).
   - Bastidor de ancho = belt_width + 0,15; banda oscura con textura animada a 1,6 m/s (solo si el usuario no pidió movimiento reducido); rodillos con InstancedMesh.
   - Embudo de entrada y de salida.
   - Cilindro hidráulico (solo tipo hidráulico) o pata fija al 60 % del largo.
   - Al mover el slider de altura, la cinta rota alrededor del inicio con una interpolación suave.
   - Mini mix fija la salida en 3,6 m.
   - Cinta pivotante: muestra una segunda posición fantasma (semitransparente) rotada pivot_alt_angle_deg alrededor del inicio.
4. Silo de cemento en layouts.silo
   - Variante 30 o 57 según silo_size: cono desde cone_tip_y, cilindro, techo.
   - Baranda de 1,1 m, escalera con jaula y descanso, 4 patas con riostras.
   - Tornillo Ø 0,219 desde la salida del cono (y 2,45) hasta la boca del mezclador (y 2,6).
5. Kiosco
   - Posición: x = fin de la cinta + dx_from_conveyor_end; z según el layout.
   - Poste, cuerpo gris claro 0,60 × 0,65 × 0,30, pantalla vertical de 21" (0,262 × 0,465) emisiva tenue con centro a 1,45 m, techito de 1,0 × 0,9 a 2,3 m.
   - Lector de tarjeta siempre. Lector RFID y escáner de código de barras según opción.
6. Tanque de reciclaje en layouts.recycling_tank
   - Huella 3,05 × 1,17, alto 1,3, con 3 cámaras visibles desde arriba.
   - Con la canaleta telescópica, el tanque se corre 2 m en −X y se agrega una canaleta.
7. Opcionales visibles (medidas en parts.small_equipment)
   - Cubiertas PVC o automáticas.
   - Vibradores en el lateral de la tolva.
   - Filtro de polvo sobre el mezclador.
   - Dosificador de fibra.
   - Un IBC por bomba de aditivo.
   - Neutralizador de pH, tanque extra y bomba de agua reciclada.
   - Silo big bag.
   - Grupo electrógeno con medidas según kVA.
   - Cinta bypass de áridos (FP).
8. Sitio
   - Losa de hormigón = envolvente de todas las piezas + 1,5 m.
   - Carril de asfalto de 4 m sobre el eje Z, centrado en X = fin de la cinta, con demarcación.
   - Pickup de referencia low-poly con la caja de carga bajo la salida. Se puede ocultar.
9. Cotas
   - Toggle "Show dimensions": líneas y etiquetas (CSS2DRenderer o sprites) de largo, ancho y alto de planta, alto del silo, largo de cinta y altura de salida.
   - Si el status del dato no es "publicado", agregar el sufijo ui.view.dimension_estimated_suffix.
10. Materiales
   - MeshStandardMaterial con colores de colors.materials. El color de planta cambia con custom_color (tolvas, bastidor, silo, tanque).
   - Materiales compartidos, sin texturas descargadas: todo procedural con CanvasTexture chica.
   - Iluminación: HemisphereLight + DirectionalLight.
   - Entorno con RoomEnvironment + PMREMGenerator, generado en el cliente sin HDR externo.

CÓMO SE ARMA LA ESCENA
- Al cambiar una opción, reconstruí solo el subgrafo afectado (planta, cinta, silo, kiosco, sitio).
- Liberá geometrías viejas con dispose() y reutilizá materiales.
- Reencuadrá la cámara con una animación corta solo si cambia la caja envolvente de forma significativa.
- Cámara: OrbitControls con damping y límites (no bajar del suelo; zoom entre 6 y 80 m).
- Presets de cámara: overview, plant, conveyor, kiosk, silo. Usar los textos de ui.view.

UI (inglés, textos de ui)
- Layout:
  - Header con el logo SVG local, ui.app.title y ui.app.subtitle.
  - Desktop: canvas 3D a la izquierda y panel de opciones a la derecha (380 px, con scroll).
  - Mobile: canvas arriba (55 vh) y panel abajo con secciones colapsables.
- Panel: secciones según ui.groups, en este orden: model, hoppers, dosing, mixer, water, winter, cement, conveyor, payment, power, appearance.
- Controles nativos:
  - select o radio para select;
  - checkbox para boolean;
  - stepper (− / +) para quantity;
  - input range con salida visible para range;
  - swatches con nombre para color.
- Las opciones con type "included" se muestran marcadas y deshabilitadas, con la etiqueta ui.badges.included.
- Lógica de opciones (todo leído del JSON):
  - applies_to y value_applies_to: si no aplica al modelo, se deshabilita, se muestra ui.badges.not_available y su valor vuelve al default.
  - requires: si falta el requisito, el control queda deshabilitado con ui.messages.minimix_requires_hydraulic (o el mensaje que corresponda).
  - allowed_by: si el largo no es válido para el tipo de cinta, se ajusta al permitido más cercano y se anuncia ui.messages.conveyor_length_adjusted en una región aria-live.
  - max_rule: el máximo de vibradores y rompe-bolsas es la cantidad de tolvas (FS 2, F 4) o de cajas del Inliner. Las sondas de humedad son min(5, tolvas o cajas).
  - FP: el select inliner_config es obligatorio.
  - FS: aparece el select fs_application, sin efecto en el precio.
- Precio en vivo, en una caja fija debajo del panel en desktop y en una barra inferior en mobile:
  - Línea base: ui.price.base con el modelo.
  - Línea Inliner, si es FP.
  - Una línea por opción con costo distinto de 0, mostrando cantidad × unitario cuando corresponde.
  - Opciones incluidas con ui.price.included.
  - Total en negrita.
  - Debajo, siempre visible, el texto exacto "Indicative price, subject to confirmation by fibo" (ui.price.disclaimer) y ui.price.terms.
  - Formato con Intl.NumberFormat(pricing.locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).
- Cálculo de precio: función pura computePrice(config, json) → { lines[], total }, compartida por cliente y Worker.
  - Base: pricing.models[model].base.
  - FP: + pricing.inliner_configs[cfg].price.
  - Unidad "per_hopper": × cantidad de tolvas o cajas.
  - Unidad "each": × cantidad.
  - "values": se toma el valor del mapa según lo elegido.
  - Generador: values_by_kva[size_by_mixer[mixer_size]].
  - custom_color: se cobra solo si el preset no es fibo_yellow.
  - Tests mínimos:
    - default (F1200) = 275.000;
    - FP1200 + 15x3 = 278.500;
    - F1200 + laterales extendidos = 282.200;
    - fixed_800 con largo 14 se ajusta a 12 y suma −11.000 + 2.500.
- Resumen de configuración (ui.summary):
  - Lista de definiciones con modelo, mezclador (L y m³/h), almacenamiento de áridos, cinta (tipo, largo, altura), silo, medios de pago, opciones elegidas, dimensiones W × H × L publicadas, potencia, superficie mínima publicada y total indicativo.
  - Botón "Copy summary".
- Botón principal "Request a quote" (ui.quote.button), en color primario #003D33 con texto blanco. Abre un <dialog> modal con:
  - campos de ui.quote.fields: nombre, empresa, email y país obligatorios; teléfono y mensaje opcionales;
  - checkbox de consentimiento obligatorio;
  - campo honeypot oculto;
  - validación en cliente con los mensajes de ui.quote.validation.
- Al enviar: POST /api/quote con { config, contact, clientTotal, locale, userAgent recortado }. Muestra ui.quote.sending, después ui.quote.success con el id, o ui.quote.error.
- Footer: ui.app.demo_note, ui.footer.sources y ui.footer.privacy.

ENDPOINT /api/quote (en el mismo Worker)
- Solo POST, mismo origen (verificar el header Origin), Content-Type application/json, cuerpo de 32 KB como máximo.
- Validar el esquema en el servidor. Si el honeypot tiene contenido, devolver 200 sin guardar nada.
- Rate limit por IP con la binding de Rate Limiting de Workers: 5 por minuto.
- Recalcular el precio con computePrice y el mismo JSON. Guardar ambos totales (cliente y servidor) y marcar si difieren.
- Guardar el pedido en D1, tabla quotes:
  - id: crypto.randomUUID();
  - created_at;
  - config_json;
  - price_json (líneas + total del servidor);
  - client_total;
  - name, company, email, phone, country, message;
  - consent;
  - status ('new').
  Incluir la migración SQL.
- Enviar un email al destinatario configurable con la binding send_email de Cloudflare Email:
  - variables QUOTE_EMAIL_TO y QUOTE_EMAIL_FROM en wrangler.jsonc;
  - el destino tiene que estar verificado en Email Routing;
  - asunto "fibo Collect quote request – {model} – {id}";
  - cuerpo en texto plano con el resumen, las líneas de precio y los datos de contacto.
  Si la binding no está configurada, guardar igual y loguear una advertencia sin datos personales.
- Responder { id } con status 201. Nunca devolver datos de otros pedidos.
- No loguear datos personales ni el cuerpo completo del pedido.
- Las rutas que no sean /api/* se sirven como assets.
- wrangler.jsonc con: assets (directorio dist, not_found_handling "single-page-application"), d1_databases, send_email, ratelimits y vars. README con los comandos para crear la D1, aplicar migraciones y hacer deploy.

MARCA
- Logo: copia local de https://fibointercon.com/wp-content/uploads/2025/05/fibointercon_logo.svg (verde #008E5A). Favicon generado del isotipo globo local.
- Colores (CSS custom properties desde colors.brand):
  - primario #003D33;
  - secundario #074553;
  - texto #121212;
  - acento #008E5A;
  - verde claro #00B874;
  - grises #6E6E6E y #E6E6E6;
  - fondo #FFFFFF.
- Planta en 3D: colors.materials.plant_paint (#E9A11F, supuesto).
- Tipografía: Noto Sans autoalojada (subset latin, woff2, 400/600/700, font-display: swap). Sin Myriad Pro.
- Estilo sobrio, industrial y nórdico: mucho blanco, bordes de 1 px #E6E6E6, radios de 6 px, acento verde para foco y selección.

RENDIMIENTO (requisitos obligatorios)
1. Primera carga rápida
   - El shell (HTML + CSS crítico inline + panel + precio + resumen) es interactivo antes de que cargue Three.js. El 3D se importa con import() dinámico en un chunk aparte. Mientras tanto se muestra un placeholder liviano (SVG del perfil de la planta) con ui.app.loading.
   - Preload de la fuente woff2 y del logo; modulepreload del chunk 3D en cuanto el shell está listo.
   - Code splitting: three core, controles y addons, escena fibo, y UI del formulario de cotización (este último se carga al abrir el diálogo).
   - Presupuestos (gzip): JS inicial ≤ 60 KB sin Three; chunk 3D ≤ 200 KB; CSS ≤ 20 KB. Sin imágenes raster salvo el favicon.
   - Assets con hash y Cache-Control: public, max-age=31536000, immutable. index.html con no-cache. Brotli/gzip los da Cloudflare.
   - Service worker propio:
     - precache del shell, los chunks, la fuente, el logo y el JSON (con versión de build);
     - stale-while-revalidate para el JSON;
     - network-only para /api/*;
     - limpiar caches viejas al activar.
   - Objetivo en un móvil medio con 4G: LCP < 2,0 s, INP < 200 ms, CLS < 0,05. Escena 3D visible en < 3,5 s.
2. Calidad adaptativa por hardware y GPU
   - Al iniciar se detecta un tier (low / medium / high) con:
     - navigator.hardwareConcurrency;
     - navigator.deviceMemory;
     - matchMedia('(pointer: coarse)');
     - tamaño de pantalla;
     - si está disponible, el renderer de WEBGL_debug_renderer_info (con una lista corta de GPUs integradas o móviles débiles).
   - low (mobile):
     - pixelRatio ≤ 1,25;
     - antialias false;
     - sin sombras dinámicas: una sombra de contacto falsa bajo cada pieza (plano con gradiente radial);
     - CanvasTextures de 256 px;
     - segmentos de cilindro 12–16;
     - sin animación de la banda.
   - medium:
     - pixelRatio ≤ 1,5;
     - una DirectionalLight con shadow map de 1024 y shadowMap.autoUpdate = false (se actualiza solo cuando cambia la configuración);
     - texturas de 512 px.
   - high (desktop):
     - pixelRatio ≤ 2;
     - antialias MSAA;
     - shadow map de 2048 PCFSoft (también con autoUpdate false);
     - texturas de 1024 px;
     - segmentos 32–48.
   - Selector manual "Graphics quality" (Auto / Low / High) con los textos de ui.view. La elección se guarda en localStorage.
   - Monitor de frame time en runtime:
     - si el promedio supera 22 ms durante 2 s, se baja un tier;
     - si queda por debajo de 12 ms durante 6 s y el tier fue reducido automáticamente, se sube uno (con histéresis);
     - nunca se cambia durante una interacción activa.
3. Sin tirones
   - Render on demand: solo se renderiza si se mueve la cámara, corre una animación o cambia la configuración. En reposo, 0 frames.
   - renderer.compileAsync(scene, camera) antes de mostrar el canvas, y de nuevo al construir variantes nuevas, antes de hacerlas visibles.
   - Precompilar los materiales de todos los opcionales al inicio con un objeto invisible por material. Reutilizar materiales.
   - InstancedMesh para patas, riostras, rodillos, peldaños de escaleras, barrotes de barandas y cajas del Inliner.
   - mergeGeometries para las piezas estáticas de un mismo material.
   - Nada de asignaciones (new Vector3, arrays) dentro del loop. Si alguna reconstrucción pesa más de 4 ms, partirla con requestIdleCallback o scheduler.postTask.
   - La UI no espera al 3D: el cálculo de precio y el resumen se actualizan en el mismo frame del input.
   - Pausar el render cuando la pestaña está oculta (visibilitychange).
   - Manejar webglcontextlost / restored.
   - Si no hay WebGL, mostrar ui.app.webgl_fallback y dejar el configurador funcional sin 3D.

ACCESIBILIDAD (básica, obligatoria)
- html lang="en", HTML semántico (header, main, aside, footer), skip links (ui.app.skip_to_options y skip_to_summary).
- Todos los controles con <label> asociado; grupos con fieldset/legend; descripciones con aria-describedby.
- Navegación completa por teclado. Foco visible de 2 px #008E5A con offset. Orden de tabulación lógico.
- El diálogo usa <dialog> nativo: foco atrapado, Esc cierra y el foco vuelve al botón.
- Contraste AA en todo el texto (texto #121212 sobre blanco; botón primario blanco sobre #003D33).
- El total se anuncia con aria-live="polite" con debounce de 500 ms (ui.price.live_region_update).
- El canvas tiene role="img" y aria-label = ui.view.canvas_label. El resumen textual es la alternativa al 3D.
- Los presets de cámara son botones accesibles.
- prefers-reduced-motion: sin auto-rotación, sin tweens de cámara, sin animación de la banda.
- Objetivos táctiles ≥ 44 × 44 px. Funciona con zoom al 200 % sin scroll horizontal.
- El estado nunca se comunica solo con color: los badges llevan texto.
- Los errores del formulario se anuncian y se asocian a cada campo.

CRITERIOS DE ACEPTACIÓN
- Cambiar modelo, cinta, silo, opciones y color actualiza el 3D, el precio, el desglose y el resumen sin recargar.
- Ningún precio, medida ni texto de UI está fuera del JSON (verificable buscando números o strings sueltos en src/).
- Tests unitarios (Vitest) para computePrice, reglas de opciones y validación del JSON.
- Test de integración del endpoint con Miniflare/wrangler: guarda en D1 e intenta el envío del email.
- Lighthouse en mobile: Performance ≥ 90, Accessibility ≥ 95.
- El texto "Indicative price, subject to confirmation by fibo" está siempre visible junto al total.
- "Request a quote" envía configuración + precio, guarda el pedido y manda el email al destinatario configurado.
```

---

## Notas y supuestos

1. **Fuentes en conflicto.** Se priorizaron las fichas de octubre de 2026 sobre el brochure Collect de febrero de 2026 para dimensiones, pesos y potencias. Las cifras del brochure quedan como `alternatives` en el JSON.
2. **FS1800.** En la ficha FS la columna dice "F1800" y la de 2200 dice "F2200". Se interpretó como FS1800 / FS2200 (probable errata). FS2200 y FS500 no se incluyen en el demo.
3. **F2200 y FP2200.** No están en las tablas del brochure Collect. Se incluyen porque la comparativa web lista mezclador de 2.200 L para fibo Collect. El ancho de trabajo de 2,5 m del F2200 parece repetir el de transporte; para la sección del mezclador se usa 3,7 m (con laterales extendidos).
4. **Geometría de piezas.** Salvo lo marcado como publicado, las medidas de piezas salen de escalar planos y fotos oficiales:
   - plano F: 17,44 mm/px;
   - plano FS: 16,95 / 17,6 mm/px;
   - plano FP Standard: 14,78 mm/px, escalado desde el ancho de caja de 2,32 m;
   - plano FP Extended: 22,6 mm/px, escalado desde 2,44 m;
   - foto lateral de la ficha F, escalada a L 8,5 / H 2,6.

   El plano F mide 3,55 m por unidad de tolvas, frente a los 3,3 m que se deducen del largo publicado (el borde superior sobresale). Se usó 3,3 m para que la planta respete el L publicado.
5. **Planos por fecha.** Los planos del brochure 2026 son la referencia de disposición. El brochure 2024 muestra otra disposición: tanque opuesto a la cinta y Ø de silo 2,43 m.
6. **Superficie mínima.** Las cifras publicadas (por ejemplo, F1200 12 × 12 m) son menores que la extensión del plano con cinta de 10 m (15,66 × 10,28). Probablemente suponen una cinta más corta. El demo muestra la superficie mínima publicada como dato y dibuja la losa según la geometría real.
7. **Silo.** El volumen de 30 m³ está publicado. Ø, cono y alturas son estimados o supuestos. El silo de 57 m³ (máximo vertical de la web de silos) usa un Ø supuesto de 2,75 m. Su aplicabilidad a fibo Collect es un supuesto. El render isométrico F1200 muestra un silo más bajo, así que hay variantes.
8. **Kiosco.** El tamaño de pantalla (21") está publicado. Cuerpo, techito y alturas son estimados o supuestos. El color gris claro sale de fotos de casos; en el render es amarillo.
9. **Unidades sin rótulo en los planos.** El módulo de extremo +Z se interpreta como gabinete técnico, y la unidad octogonal junto al silo como silo big bag. Ambas funciones son supuestas.
10. **Pintura.** El RAL no está publicado. #E9A11F es un promedio de muestras de fotos oficiales (estudio, exterior, FP-Inliner "gul"). Las equivalencias RAL → hex de los presets de color son aproximadas.
11. **Design system.** El PDF "fibo Collect UK Design System" devuelve 404. Los colores de marca salen del CSS global de Elementor de la web.
12. **Opciones: de serie o adicionales.** De serie según fibo: lavado automático, reciclaje y monitoreo remoto (fibo Link; la web del modelo F lo da como licencia opcional). Que el pago con tarjeta venga de serie y que las cubiertas automáticas sean opcionales son supuestos.
13. **Dependencias sin fuente** (supuestos):
    - mini mix requiere cinta hidráulica;
    - PVC y cubierta automática son excluyentes;
    - máximos por cantidad de tolvas para vibradores, rompe-bolsas y sondas;
    - la cinta pivotante no requiere tipo hidráulico.
14. **Largos de cinta.** Se usan los rangos de la web self-service (6–14 m). El brochure es más restrictivo: hidráulica 10/12/14 m y fijas desde 8 m.
15. **Precios.** Todo precio del demo es estimado, porque fibo no publica precios:
    - ancla única verificada: FP1200 nuevo a €117.651;
    - costo marginal de 13 €/kg (supuesto);
    - paquete Collect de €105.000 (supuesto);
    - precios de opciones e Inliner por componente (supuesto);
    - tipos de cambio CHF/EUR aproximados (supuestos);
    - incertidumbre ±20 %.

    Los avisos de dba.dk, Mascus y Beton2Go no pudieron verificarse.
16. **Generador de 2200.** 150 kVA es un supuesto por proporción con 65 kVA (1200) y 100 kVA (1800).
17. **Inliner en el demo.** Se dibuja en una sola fila, con largo de caja = cinta ÷ cajas. Los dibujos oficiales muestran 2 filas × 3 (Standard) y 1 fila × 8 (Extended). El volumen de cada caja no se fuerza geométricamente.
18. **Sitio.** Carril de 4 m, losa con margen de 1,5 m, pickup de referencia y alturas por defecto de la cinta (2,2 m hidráulica, 3,0 m fija) son supuestos visuales.
19. **Marca.** El logo, las fotos y los documentos no tienen licencia declarada. Usar el logo en el demo requiere autorización de fibo.
