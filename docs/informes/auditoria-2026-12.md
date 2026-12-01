# Informe · auditoría de diciembre (8 fallas)

Publicado en https://configurador-semirremolques.matiascolimodio.workers.dev · rama `claude/festive-pasteur-15csg6`.

## Lo que no pude hacer, dicho primero

**En esta sesión no hubo GPU.** El contenedor dibuja por software (SwiftShader) y la PC con Windows que figura en
Remote Control no ofrece sus carpetas a sesiones en la nube (lo volví a consultar hoy: "not_available"). Tampoco
hay Blender. Con dibujo por software un cuadro del Estudio tarda 0,3–1 s y uno de la Ruta en escritorio hasta 2 s
**solo por rasterizar en la CPU**, así que:

- **No puedo certificar** "60 fps escritorio", "≥ 30 fps celular", "ningún cuadro > 50 ms" ni "cambio de escena
  ≤ 600 ms en escritorio" con la medición pedida (GPU real, pestaña visible). Esas cifras, medidas acá, salen
  dominadas por el rasterizador y figuran tal cual en las tablas.
- Lo que **no depende de la placa** sí está medido y corregido hasta cumplir: el trabajo del hilo principal por
  cuadro y por acción. Agregué al benchmark dos medidas nuevas, independientes de la GPU (ver punto 8):
  **CPU por cuadro** (todos los `useFrame` + todas las pasadas de `renderer.render`) y **la tarea de JavaScript más
  larga** de cada acción (perfil de CPU de V8; el trabajo nativo —llamadas GL, compositor, espera del
  rasterizador— no cuenta). Con CPU real y CPU 4× (celular) ya no queda ninguna acción por encima de 50 ms.
- Para cerrar la certificación con GPU hay un solo comando (al final). No lo doy por cumplido sin esa corrida.

<!--PUNTOS-->
