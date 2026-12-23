# Auditoría funcional · Ronda 2 · Configurador Kobzarenko ATLANT TZP

- **Sitio auditado:** `https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/?v=7963232be7` (en adelante `BASE`)
- **Fecha:** 23/12/2026 · **Método:** caja negra sobre la URL pública, Chromium headless con render por software (sin GPU), una sola instancia de navegador a la vez.
- **Oráculo:** `docs/kobzarenko/kobzarenko-tzp-config.json` (versión 2) y `SUPUESTOS.md`. No se leyó el código de la app, no se usó git ni se tocó nada fuera de `auditoria/funcional/`.
- **Estado del informe:** EN CURSO (se va completando por tandas; lo que figura abajo ya está corrido).

> Nota: este archivo se escribe de forma incremental. Las secciones marcadas «pendiente» todavía no se corrieron.

## Avance (bitácora; el informe final reemplaza esta sección)

| Tanda | Estado | Resultado |
|---|---|---|
| Reconocimiento de la versión nueva | hecho | carga en ~7 s, consola limpia, CSP y X-Frame-Options presentes |
| Oráculo vs `pricing.checks` (`r2-00-oraculo`) | hecho | 7/7; 3.528 combinaciones válidas, €32.000 a €105.800 |
| Matriz 7 modelos × pasos × controles con clics reales (`r2-10-matriz`) | hecho | **40.064 verificaciones, 0 fallas** (precio visible = data-total = desglose = oráculo; disponibilidad; reglas; número KZ estable por configuración y distinto entre configuraciones; sin colisiones; consola y red limpias). 131 links distintos guardados. Precio animado: llega al valor final en ≤ 0,6 s. |
| Comprobación de F-001 a F-044 | en curso | F-001 ARREGLADO (8 configuraciones: cotas 3D = Summary = diálogo = Compare = Copy; Technical data con fila «as configured · Estimated»). F-002: el aviso de 61 palabras duró 23,8 s y tiene botón de cierre. F-030: los cardanes elegidos a mano se conservan. |
| `r2-21-r1-escritorio` (2 pasadas, 402 verif.) | hecho | Pasaron F-001, F-002, F-004, F-009, F-010, F-016, F-019, F-021, F-022, F-024, F-025, F-027, F-030, F-034, F-037, F-040. Las 14 «fallas» del archivo son de mi guion (formato de `pose()`, expectativa vieja de F-025 y F-037), revisadas a mano con los datos guardados. |
| `r2-23-form` (interceptado, 2 pasadas, 208 verif.) | hecho | F-011, F-012, F-013, F-014 ARREGLADOS: emails mal formados rechazados; confirmación reemplaza al formulario; mensajes distintos para sin red / 429 / 500 / 400 con campo / 400 sin detalle / sin respuesta (corta a los 20 s); 200 con ok:false es error. Nuevos: la confirmación no muestra el total; tras un error el foco queda en el cuerpo de la página; a revisar el ciclo de Tab en el diálogo. |
| Lo nuevo (resumen, PDF, menú, atajos, celular, secuencia) | corriendo | |

Incidente del entorno: el contenedor se reinició una vez en medio de la tanda `r2-21` (se perdió la segunda pasada y hubo que relanzarla). No es un defecto de la demo.

## Estado provisorio de los hallazgos de la ronda 1 (se reemplaza por la tabla definitiva al cerrar)

- ARREGLADO (comprobado 2 veces): F-001, F-002 (escritorio), F-004, F-009, F-010, F-011, F-012, F-013, F-014, F-016, F-019, F-021, F-022, F-024, F-025, F-027, F-030, F-034, F-037, F-040. F-041 no era defecto (la animación del precio llega al valor final en menos de 0,6 s).
- En curso (celular): F-003, F-005, F-006, F-007, F-008, F-026.
- Pendientes de corrida: F-015, F-017, F-018, F-020, F-023, F-028, F-029, F-031, F-032, F-033, F-035, F-036, F-038, F-039, F-043, F-044.

## Candidatos a hallazgo nuevo (provisorio)

- PDF: el link impreso «Open this configuration online» sale cortado en el margen derecho (5 de 6 PDF); el link clicable está completo.
- Celular 320×568: el aviso largo (4 opciones perdidas) queda cortado en el borde inferior del visor; no se lee entero.
- Pedido: la pantalla de confirmación no muestra el total; tras un error el foco queda en el cuerpo del documento.
- Copy summary no incluye el link de la configuración.
