# Capturas

Renders del configurador hechos con `tools/report/machine-shot.mjs` (máquinas nuevas), `tools/report/shots.mjs`
(sembradora) y `tools/report/fallback-shot.mjs` (sin WebGL). Es un entorno sin GPU (render por software): los
colores y la geometría son los reales, la fluidez no.

## La sembradora sigue idéntica

`sembradora-antes/` se capturó del sitio publicado **antes** de sumar las máquinas. `sembradora-despues/` se capturó del build nuevo, con las mismas vistas.

- **Visor 3D:** las capturas coinciden píxel a píxel, salvo Ruta, donde el pasto y las líneas se desplazan por la animación.
- **Página entera (Resumen):** cambia sólo el encabezado, que ahora tiene el selector de máquina.

| Vista | Antes | Después |
|---|---|---|
| Estudio 3/4 | ![](sembradora-antes/desktop-1-estudio-34.png) | ![](sembradora-despues/desktop-1-estudio-34.png) |
| Cuerpo de cerca | ![](sembradora-antes/desktop-2-cuerpo-de-cerca.png) | ![](sembradora-despues/desktop-2-cuerpo-de-cerca.png) |
| Campo | ![](sembradora-antes/desktop-4-campo-tractor.png) | ![](sembradora-despues/desktop-4-campo-tractor.png) |
| Ruta | ![](sembradora-antes/desktop-5-ruta-plegada.png) | ![](sembradora-despues/desktop-5-ruta-plegada.png) |
| Celular | ![](sembradora-antes/mobile-1-estudio-34.png) | ![](sembradora-despues/mobile-1-estudio-34.png) |
| Resumen | ![](sembradora-antes/desktop-6-resumen.png) | ![](sembradora-despues/desktop-6-resumen.png) |

## Máquinas nuevas

| | Estudio | Transporte / arriba | Campo | Ruta | Celular 390 px |
|---|---|---|---|---|---|
| Cabezal | ![](cabezal/estudio.png) | ![](cabezal/plegado.png) | ![](cabezal/campo.png) | ![](cabezal/ruta.png) | ![](cabezal/movil.png) |
| Pulverizadora | ![](pulverizadora/estudio.png) | ![](pulverizadora/plegado.png) | ![](pulverizadora/campo.png) | ![](pulverizadora/ruta.png) | ![](pulverizadora/movil.png) |
| Tolva | ![](tolva/estudio.png) | ![](tolva/plegado.png) | ![](tolva/campo.png) | ![](tolva/ruta.png) | ![](tolva/movil.png) |
| Mixer | ![](mixer/estudio.png) | ![](mixer/arriba.png) | ![](mixer/campo.png) | ![](mixer/ruta.png) | ![](mixer/movil.png) |

## Casos límite

- **Cabezal de 24 surcos a 70 cm, rígido:** avisa en Transporte (maquinaria especial por el largo sobre el carro) y ofrece "Cambiar a Plegable", que lo deja dentro de los límites.

  ![](casos-limite/cabezal-24s-70cm-rigido/panel.png)
- **Pulverizadora de 36 m con 5.000 L:** válida. Pliega en 5 tramos dentro de 2,59 m y avisa la potencia necesaria.

  ![](casos-limite/pulverizadora-36m-5000L/panel.png) ![](casos-limite/pulverizadora-36m-5000L/plegado.png) ![](casos-limite/pulverizadora-36m-5000L/campo.png)
- **Tolva de 36 t en 1 eje:** "Eje simple" queda bloqueado (con el motivo) y la configuración se fuerza a tándem.

  ![](casos-limite/tolva-36t-1-eje/panel.png)
- **Mixer de 30 m³ vertical de 1 sinfín:** aviso con el botón para pasar a 2 sinfines.

  ![](casos-limite/mixer-30m3-1-sinfin/panel.png)

## Sin WebGL (respaldo)

Sin 3D se puede configurar, ver el precio, calcular el rendimiento y pedir la cotización. Cada máquina muestra su imagen renderizada (`public/poster-<máquina>.jpg`).

| | Escritorio | Celular |
|---|---|---|
| Cabezal | ![](sin-webgl/cabezal-escritorio.png) | ![](sin-webgl/cabezal-movil.png) |
| Pulverizadora | ![](sin-webgl/pulverizadora-escritorio.png) | ![](sin-webgl/pulverizadora-movil.png) |
| Tolva | ![](sin-webgl/tolva-escritorio.png) | ![](sin-webgl/tolva-movil.png) |
| Mixer | ![](sin-webgl/mixer-escritorio.png) | ![](sin-webgl/mixer-movil.png) |
| Sembradora | ![](sin-webgl/sembradora-escritorio.png) | ![](sin-webgl/sembradora-movil.png) |
