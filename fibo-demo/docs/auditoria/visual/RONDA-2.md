# Auditoría visual 3D — Ronda 2 (re-verificación del lote visual)

- **Build auditado:** `?v=596c40010f` → `index-s5sz7nkl.js`, `scene-entry-BtE33cnK.js`.
- **Método y límites:** los de la ronda 1 (Playwright/Chromium, render por software). Jobs en `scripts/r2.jobs` y `scripts/r2b.jobs`.

## (a) Re-verificación

| # | Estado | Qué vi |
|---|---|---|
| V-001 | **Corregido** | Con cinta de 6 m el silo ya no toca el carril en los 8 modelos: separación silo–borde del carril 1,32–1,36 m (plan), y a ojo en F1200 y FP1200 (cenital y rasante). Con 8 m (FS1800) 1,38 m. `r2/V-001-ok-silo-fuera-del-carril.jpg`. |
| V-002 | **Corregido** | A 1,4 m pedidos la cabeza queda sobre la baranda con la manga visible, con 6 m (dibujada a 2,07 m) y 14 m (1,91 m); 10 m da 1,94 m por plan, sin mirar. `r2/V-002-ok-6m.jpg`, `r2/V-002-ok-14m.jpg`. |
| V-003 | **Corregido** | El filtro quedó al costado del tornillo en FP1200 y F2200; ya no lo atraviesa. En FP1200 queda pegado al motorreductor azul, sin cruce visible. `r2/V-003-ok-*.jpg`. Confirmado comparando la misma cámara con y sin `dust_filter` en FP1200 y con filtro en F1200 (`r2/V-003-ok-con-y-sin-filtro.jpg`): sin filtro no hay cilindro gris; con filtro el cilindro está parado sobre la tapa al lado del tubo, con luz entre ambos en la cenital `look([0.21,7.5,0.2],[0.2,3,0.2])`. La pieza chica gris con brida bajo el extremo del tubo es la boca de descarga del tornillo y está también sin filtro. FS1200 capturado, sin mirar. |
| V-004 | **Corregido** | Un solo cebrado limpio con 6, 10 y 14 m; el segundo punto queda marcado con una raya corta aparte. `r2/V-004-ok-*.jpg`. |
| V-005 | **Corregido** | El poste de la señal quedó fuera de la barrera, a su lado. `r2/V-005-ok.jpg`. |
| V-008 | **Corregido** | La rejilla termina en los cordones. `r2/V-008-ok.jpg`. |

## (b) Regresiones por el corrimiento del silo (solo con cinta de 6 m, familias F y FS)

Con 6 m el silo pasa de (x 3,06; z 2,1) a (x 1,36; z 6,6–7,4), detrás del extremo de las tolvas. Con 8, 10 y 14 m queda donde estaba.

### V-016 — ALTA — Cinta de 6 m (F/FS): el tornillo de cemento cruza a lo largo por encima de la boca de la tolva
- **Dónde:** `__fibo.set({model:'F1200', conveyor_length:6})`; por plan, igual en F1800, F2200, FS1200 y FS1800 (silo en z 6,6–7,4).
- **Qué:** el tubo va del mezclador al silo apoyado sobre el borde de la tolva 3/4 y recorre toda su abertura a la altura de la reja; se ve como un caño tirado encima de la tolva.
- **Reproducir:** `look([-6,6,3.5],[0,2.6,3.5])` y `look([-4.5,4.2,4.5],[0.7,3.2,3.4])`.
- **Capturas:** `r2/V-016-tornillo-sobre-tolva.jpg`, `r2/V-016-tornillo-sobre-tolva-b.jpg`.
- **A quién:** `plan.ts` (posición del silo con cinta corta) / `pipes.ts` (recorrido del tornillo).

### V-017 — MEDIA — Cinta de 6 m (F/FS): el silo queda montado sobre el gabinete eléctrico del extremo
- **Qué:** el cono del silo cubre el gabinete y una pata con su riostra queda a unos 10 cm del frente del gabinete (pata en z ≈ 5,82; fin de planta en z 5,72). No vi cruce de mallas, pero el gabinete queda encerrado entre las patas.
- **Reproducir:** `look([-3,2.2,8.5],[1,1.2,5.8])` y cenital `look([0.7,11,3.41],[0.7,0,3.4])`.
- **Capturas:** `r2/V-017-pata-frente-al-gabinete.jpg`, `r2/V-017-silo-sobre-gabinete-top.jpg`.
- **A quién:** `plan.ts`.

## (c) Sin regresión a la vista
- **FP con 6 m** (FP1200 de cerca, FP2200 en primeros planos): el silo corrido a (1,4; 2,2–2,5) queda entre la cinta de descarga y la cinta del Inliner; patas, escalera y caño sin cruces, kiosco y camión en su lugar. Queda justo: un caballete de la cinta del Inliner a centímetros de una pata.
- **F1200 con 6 m:** escalera, baranda superior, caño de carga, kiosco (a 2,3 m del silo) y camión bien; órbita en `r2/lamina-F1200-6m-orbita.jpg`.
- **FS1800 con 8 m:** órbita alta sin nada raro.
- **Por defecto (10 m), 8 modelos:** el plan da el silo en la misma posición que en la ronda 1 y `collisions()` vacío; a ojo miré F1200 y FS1200 (órbita), FP1800 (órbita) y F2200 (silo, tornillo, tanque, cinta): sin cambios respecto de la ronda 1. Después miré también F1800, FS1800, FP1200 y FP2200 (órbita) y FP1200 y FS1800 en primer plano (silo, tornillo, tanque, cinta): nada nuevo. Los primeros planos de F1800 y FP2200 quedaron sin mirar.
- **Predio F1200:** portones, carril, flechas y rejilla bien.

## Pendiente de versiones posteriores
V-006, V-009, V-010, V-011, V-013, V-014, V-015 (sin cambios en este build, no re-verificados).
