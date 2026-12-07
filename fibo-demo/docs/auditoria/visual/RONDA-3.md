# Auditoría visual 3D — Ronda 3 (mini-lote V-009, V-010, V-011)

- **Build auditado:** `?v=860dae8d2a` → `index-BKmWT7IX.js`, `scene-entry-CORBD3fd.js`. Jobs en `scripts/r3.jobs`.
- **Límites:** los de las rondas anteriores (render por software, solo Chromium).

## Re-verificación

| # | Estado | Qué vi |
|---|---|---|
| V-009 | **Corregido en lo principal** | Studio, FP1200 y F1200: el piso ahora se extiende bajo el camión, que queda apoyado dentro de la placa con margen. Sigue sin verse sombra de contacto bajo las ruedas (las ruedas tocan el piso; puede ser el render por software). `look([6.87,0.3,-1.09],[9.87,0.35,1.11])`; `r3/V-009-studio-rueda.jpg`, `r3/V-009-studio-camion-en-piso.jpg`. |
| V-010 | **Corregido** | F1800 con canaleta telescópica: los postes son grises, con cabezal en T tocando la canaleta por debajo, apoyados en la losa. `look([-6.5,0.5,-2.6],[-4,0.5,-0.4])`; `r3/V-010-ok-*.jpg`. |
| V-011 | **Corregido** | FP2200 con bypass: las rayas quedan dentro del recuadro, bajo el big bag. `look([-5,16,9.01],[-5,0,9])`; `r3/V-011-ok.jpg`. |

## Regresión rápida de V-001 a V-005 y V-008 (una toma por hallazgo, `r3/lamina-regresion.jpg`)
Todos siguen corregidos: silo fuera del carril con 6 m (F1200); cabeza sobre la baranda a 1,4 m con 6 y 14 m; filtro al costado del tornillo (FP1200); un solo cebrado con pivotante 10 m; poste fuera de la barrera; rejilla dentro de los cordones. Órbita alta de F1200 por defecto sin cambios.

## Abiertos en este build
V-016 y V-017 (cinta de 6 m en F/FS) no se re-verificaron: el arreglo viene en la versión siguiente. V-006, V-013, V-014, V-015 sin cambios.
