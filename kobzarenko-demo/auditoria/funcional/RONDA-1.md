# Auditoría funcional — Ronda 1 (EN CURSO, volcado parcial)

Sitio: https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=2f749dfeef
Método: caja negra con Playwright + Chromium headless (SwiftShader, sin GPU). Oráculo de precios y disponibilidad construido solo desde `docs/kobzarenko/kobzarenko-tzp-config.json`.

> Este archivo se reescribe completo al terminar la ronda. Lo de abajo es lo ya corrido.

## Tandas corridas hasta ahora

| Tanda | Script | Verificaciones | Fallas | Estado |
|---|---|---:|---:|---|
| Oráculo vs `pricing.checks` | 00-oraculo | 7 | 0 | cerrada |
| Matriz modelo × paso × control (clics reales) | 10-matriz | 37.395 | 0 | cerrada |
| Links compartidos (131 URLs en contexto limpio) | 11-links | 526 | 0 | cerrada |
| Modales y menús con teclado (4 tamaños de ventana) | 20-modales | 548 | 24 | cerrada |
| Summary / Copy / Share (21 configuraciones) | 30-summary-share | 1.047 | 30 | cerrada |
| Comparador | 40-comparador | 285 | 2 | en revisión (2 fallas a reproducir) |
| Barra del visor y «See it in action» | 50-visor | 240 | 8 | se repite con ajustes |
| URLs inválidas (46 casos + rutas raras) | 60a-urls | 736 | 2 | cerrada |
| Formulario (todo interceptado) | 70-form | 108 | 6 | se repite (3 fallas eran del script) |
| Celular (iPhone 13, 320/360/390/412) | 80-movil | 7.887 | 253 | se repite (parte eran del script) |
| Datos técnicos vs JSON | 90-tech | 574 | 33 | cerrada |

Pendiente de correr: robustez B/C, envíos reales (máx. 2), pruebas al azar, accesibilidad, cabeceras y privacidad.

## Hallazgos ya confirmados (2 reproducciones), severidad provisional

- **Dimensiones que no coinciden entre sí** (MEDIA): con cubiertas no estándar o con las extensiones de 380 mm, la cota del 3D, el Summary/Copy/comparador y la fila de Technical data muestran tres altos distintos para la misma configuración (ej. TZP-27 + 710/50 R26.5 + extensiones: 4,01 m (est.) / 3,87 m (est.) / 3.490 mm «Published»).
- **Price details con los botones del pie cortados** (MEDIA) en ventanas bajas (1024×600 y 1366×768 con zoom 150 %) cuando la configuración tiene muchos renglones.
- **En celular el aviso (toast) tapa las tarjetas de opción** (MEDIA): caja angosta de ~180 px sobre las opciones durante ~3,3 s, no se cierra al tocarla y se come los toques.
- Varias de severidad BAJA (redacción de avisos, objetivos táctiles de 38–40 px, letra de 15 px en el formulario en celular, validación de email laxa, etc.). Detalle en la versión final.
