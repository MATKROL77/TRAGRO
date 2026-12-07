# Auditoría visual 3D — Ronda 4 (versión final)

- **Build auditado:** `?v=9c65e6d691` → `index-B0xuKzrR.js`, `scene-entry-DcfFF1WP.js`. Jobs en `scripts/r4.jobs`.
- **Límites:** render por software, solo Chromium.

## Cinta de 6 m en F y FS

| # | Estado | Qué vi |
|---|---|---|
| V-016 | **Cerrado** | El tornillo va del silo al mezclador por el costado, sin pasar sobre las tolvas. Mirado en F1200, F1800, F2200, FS1200 y FS1800. `r4/V-016-ok-F1200.jpg`, `r4/lamina-6m-*.jpg`. |
| V-017 | **Cerrado** | El gabinete eléctrico del extremo queda libre; el silo volvió al costado de la planta. Mismos cinco modelos. `r4/V-017-ok-F1200.jpg`. |
| V-001 | **Reabierto, solo en este caso** | El silo volvió a x 2,96; z 2,1 (radio 1,10 → borde en 4,06) y el borde del carril está en 3,78: **el cilindro invade 0,28 m** en los cinco modelos (antes del primer arreglo eran 0,21 m). A ojo en F1200: la base de una pata llega al cordón, y la escalera con jaula y el codo del caño de carga quedan sobre la línea blanca, con el pie de la escalera junto a la esquina trasera de la caja del camión (costado del camión en x ≈ 4,78, unos 0,7 m del cilindro). `collisions()` sigue devolviendo `[]`. `set({model:'F1200',conveyor_length:6})`; `look([3.79,11,2.11],[3.78,0,2.1])` y `look([5.38,1.3,6.6],[3.76,1,2.1])`. `r4/V-001-reabierto-6m-*.jpg`. |

FP1200 con 6 m no cambió: silo a 1,38 m del carril. F1200 con 10 m (órbita): sin cambios.

## Móvil: fila de pasos y barra del visor (F1200 y FP2200, 6 pasos)
- **iPhone 13 vertical (390×844):** fila de pasos en una línea con las 6 etiquetas enteras; barra del visor en una sola fila con "See it in action" encima; planta dentro del área libre en los 12 casos (`frame()`). `r4/lamina-iphone13-FP2200.jpg`.
- **360×640:** barra del visor bien, en una fila; planta dentro del área libre en los 12 casos.
  - **V-018 — BAJA:** la etiqueta del paso 2 se parte como "Aggregate / s" (la "s" sola en la segunda línea). `r4/lamina-360x640-F1200.jpg`. Probable: `styles.css` (ancho de la etiqueta o corte de palabra).
- No miré iPhone horizontal en este build (V-013 sigue como estaba anotado).

## Estado general al cierre
Corregidos y re-verificados: V-002, V-003, V-004, V-005, V-008, V-009 (sin sombra de contacto), V-010, V-011, V-016, V-017. V-001: corregido en FP; abierto con 6 m en F/FS. Sin cambios: V-006, V-012, V-013, V-014, V-015. Descartado: V-007.
