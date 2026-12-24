# Auditoría funcional · Ronda 7 (confirmación final)

- URL auditada: `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=dcfa34828b`
- Fecha: 24-12-2026. Caja negra, clics y toques reales; `__kz` solo para preparar y leer.
- 731 verificaciones en 3 corridas. Sin envíos reales. Cero errores de consola y de página.
- Resultado: P-040 y lo de alrededor confirmados; F-501 parcial. **Queda 1 pendiente, de severidad BAJA** (al final).

## Estado de la lista

| Punto | Estado | Evidencia |
|---|---|---|
| F-501 · Toma de llegada con Dimensions prendido durante la secuencia | **PARCIAL** | El encuadre quedó arreglado: con sinfín en TZP-39 y TZP-46, en 1440×900 y 1280×800, prendiendo con la tecla D y con el botón a los 3 s, la llegada queda con el mismo encuadre y las mismas cotas que con Dimensions prendido antes (diferencia 0 en 8 de 8). Ninguna etiqueta queda pegada al borde en 3 de las 4 combinaciones (margen de 30, 31 y 60 px). En TZP-46 a 1280×800 una etiqueta queda a 4 px del borde. Ver F-601 abajo. |
| F-501 · Inverso y sin tocar Dimensions | **CONFIRMADO** | Prendido antes y apagado con D a los 3 s (TZP-39 en 1440×900 y TZP-46 en 1280×800): no corta, la llegada usa el encuadre sin cotas (diferencia 0) y no muestra cotas. Sin tocar Dimensions, la llegada de TZP-39 en 1440×900 es la misma que en la ronda 6 (diferencia 0). |
| F-501 · Portón y cinta recargadora | **CONFIRMADO** | TZP-39, 1440×900, una pasada cada uno: prender con D a los 3 s no corta y la toma final queda igual que con Dimensions prendido antes (diferencia 0; margen 239 px con portón y 187 px con cinta). |
| P-040 · Ficha de un punto en celular | **CONFIRMADO** | 360×740, 10 configuraciones, 5 fichas, 2 pasadas (100 de 100): ninguna ficha tapa el círculo ni el área táctil de 44 px de un punto. La separación mínima es de 9 px con cinta recargadora y con sinfín, y de 17 a 20 px en las otras ocho. En 390×844 (50 de 50) la separación es de 24 a 37 px. Sin desplazamiento interno y con el texto completo en las 150. Las fichas miden 88 px las de dos renglones, 73 px la de «Interchangeable rear unit» y 66 px la de «Running gear» en todos los modelos salvo TZP-39 (88 px). `capturas/r7/p040-360x740-TZP-39-beet_reloader-floor.png`, `capturas/r7/p040-360x740-TZP-39-beet_reloader-rear_unit.png`. |
| Alrededor | **CONFIRMADO** | TZP-39 con sinfín y con cinta recargadora, 2 pasadas (36 de 36): al cortar con Escape y con Stop después de prender las cotas con D durante la secuencia, la vista vuelve con el encuadre de reposo con cotas (diferencia 0, margen 54 y 44 px). Después del corte la secuencia arranca desde el principio y termina con las 6 cotas a la vista. «Play again» arranca desde el principio del costado de partida, y cortar después devuelve exactamente la vista de partida. `capturas/r7/alrededor-reloading_auger-Escape-p1.png`. |

## Pendiente

### F-601 (resto de F-501) · En TZP-46 con sinfín a 1280×800, la toma de llegada con cotas deja una etiqueta a 4 px del borde — BAJA (visual)
- URL: `?v=dcfa34828b&model=TZP-46&rear_unit=reloading_auger`. Escritorio 1280×800.
- Pasos: prender Dimensions (antes de arrancar, o a los 3 s con D o con el botón); «See it in action»; esperar la toma de llegada.
- Esperado: ninguna etiqueta pegada al borde del visor.
- Obtenido: «H 5.08 m (est.)» queda a 4 px del borde izquierdo. Se lee entera y la línea se ve completa. Pasa igual con Dimensions prendido antes o durante, así que ya no depende de cuándo se prende: 3 de 3. En esa toma el equipo ocupa casi todo el ancho del visor.
- No pasa en TZP-46 a 1440×900 (31 px) ni en TZP-39 a 1280×800 (30 px) y 1440×900 (60 px).
- Captura: `capturas/r7/f501-TZP-46-reloading_auger-1280x800-llegada-prendido-durante-tecla.png`.

## Nota

- La toma de llegada con cotas ahora es más abierta que en la ronda 6: en TZP-39 a 1440×900 la cota más cercana al borde quedó a 60 px (antes 38 px). Sin cotas no cambió.

## Corridas y falsas alarmas

| Corrida | Verificaciones | Fallas | Qué son las fallas |
|---|---|---|---|
| `r7-10-final` p040 | 633 | 0 | |
| `r7-10-final` alrededor | 36 | 0 | |
| `r7-10-final` f501 | 62 | 6 | 3 reales (F-601). 3 falsas alarmas mías: una comparaba la llegada con cotas contra la de la ronda 6, que cambió a propósito; dos esperaban 6 cotas con portón, que en reposo también muestra 4. |

## Cierre

**Queda 1 pendiente, de severidad BAJA:**
1. F-601: en TZP-46 con sinfín a 1280×800, la toma de llegada con cotas deja «H 5.08 m (est.)» a 4 px del borde izquierdo.

Carpeta: `/home/user/tragro/kobzarenko-demo/auditoria/funcional/` — guion `scripts/r7-10-final.mjs`, resultados en `resultados-r7/`, 48 capturas en `capturas/r7/`.
