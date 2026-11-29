# Benchmark: final-swiftshader → realism-swiftshader

- A: bench/results-2026-11-27-01-02-final-swiftshader.json (2026-11-27T01:02:29.157Z)
- B: bench/results-2026-11-29-01-53-realism-swiftshader.json (2026-11-29T01:53:08.930Z)

## desktop

| Métrica | Antes | Después |
|---|---:|---:|
| Primer cuadro con la máquina | 6396 ms | 5686 ms |
| Transferido hasta ver la máquina | 1.46 MB | 1.48 MB |
| Programas de shader compilados durante las acciones | 1 | 1 |
| Tiempo de compilación de shaders (total) | 8 ms | 78 ms |
| Tiempo de subida de texturas (total) | 18 ms | 18 ms |
| Draw calls (último cuadro) | 482 | 454 |
| Triángulos (último cuadro) | 1.377.542 | 815.974 |

| Acción | compile ms (A→B) | texturas ms (A→B) | programas (A→B) | tarea más larga ms (A→B) | cuadro máx ms (A→B) |
|---|---:|---:|---:|---:|---:|
| paso 1 (Modelo) | 0 → 69 | 0 → 0 | 0 → 0 | 428 → 2890 | 416.7 → 2883.2 |
| opción 1 del paso 1 | 0 → 0 | 3 → 3 | 0 → 0 | 415 → 410 | 416.6 → 416.6 |
| opción 2 del paso 1 | 0 → 0 | 2 → 3 | 0 → 0 | 518 → 441 | 533.4 → 433.4 |
| opción 3 del paso 1 | 0 → 0 | 3 → 3 | 0 → 0 | 549 → 479 | 549.9 → 483.4 |
| paso 2 (Surcos) | 0 → 0 | 0 → 0 | 0 → 0 | 545 → 368 | 550.1 → 366.5 |
| opción 1 del paso 2 | 0 → 0 | 0 → 0 | 0 → 0 | 479 → 399 | 483.2 → 399.9 |
| opción 2 del paso 2 | 0 → 0 | 0 → 0 | 0 → 0 | 552 → 421 | 566.6 → 416.6 |
| opción 3 del paso 2 | 0 → 0 | 0 → 0 | 0 → 0 | 593 → 403 | 600 → 400 |
| paso 3 (Transporte) | 0 → 0 | 0 → 0 | 0 → 0 | 558 → 421 | 550 → 416.6 |
| opción 1 del paso 3 | 0 → 0 | 0 → 0 | 0 → 0 | 611 → 379 | 616.6 → 400 |
| opción 2 del paso 3 | 0 → 0 | 0 → 0 | 0 → 0 | 512 → 385 | 516.7 → 383.4 |
| opción 3 del paso 3 | 0 → 0 | 0 → 0 | 0 → 0 | 524 → 403 | 533.3 → 416.6 |
| paso 4 (Tolvas) | 0 → 0 | 0 → 0 | 0 → 0 | 520 → 382 | 533.2 → 383.4 |
| opción 1 del paso 4 | 0 → 0 | 0 → 0 | 0 → 0 | 590 → 485 | 600 → 483.4 |
| opción 2 del paso 4 | 0 → 0 | 0 → 0 | 0 → 0 | 579 → 517 | 583.3 → 516.6 |
| opción 3 del paso 4 | 0 → 0 | 0 → 0 | 0 → 0 | 595 → 483 | 600 → 483.4 |
| paso 5 (Tren de siembra) | 0 → 0 | 0 → 0 | 0 → 0 | 532 → 537 | 533.3 → 550 |
| opción 1 del paso 5 | 0 → 0 | 0 → 0 | 0 → 0 | 548 → 480 | 600 → 516.6 |
| opción 2 del paso 5 | 0 → 0 | 0 → 0 | 0 → 0 | 606 → 497 | 583.3 → 500 |
| opción 3 del paso 5 | 0 → 0 | 0 → 0 | 0 → 0 | 609 → 575 | 600 → 566.7 |
| paso 6 (Tecnología) | 0 → 0 | 0 → 0 | 0 → 0 | 667 → 497 | 666.7 → 500.1 |
| opción 1 del paso 6 | 0 → 0 | 0 → 0 | 0 → 0 | 664 → 490 | 666.5 → 499.9 |
| opción 2 del paso 6 | 0 → 0 | 0 → 0 | 0 → 0 | 590 → 470 | 583.3 → 483.3 |
| opción 3 del paso 6 | 0 → 0 | 0 → 0 | 0 → 0 | 586 → 560 | 583.2 → 566.6 |
| paso 7 (Personalizar) | 0 → 0 | 0 → 0 | 0 → 0 | 470 → 479 | 466.6 → 483.3 |
| opción 1 del paso 7 | 0 → 0 | 3 → 3 | 0 → 0 | 450 → 366 | 450 → 366.7 |
| opción 2 del paso 7 | 0 → 0 | 3 → 3 | 0 → 0 | 541 → 443 | 533.2 → 450.1 |
| opción 3 del paso 7 | 0 → 0 | 3 → 3 | 0 → 0 | 480 → 374 | 483.3 → 366.7 |
| Estudio → Campo (siembra) | 0 → 0 | 0 → 0 | 0 → 0 | 716 → 861 | 733.4 → 866.6 |
| Campo → Ruta (plegado + andar) | 5 → 2 | 0 → 0 | 1 → 1 | 688 → 708 | 700 → 700 |
| Ruta → Estudio | 2 → 5 | 0 → 0 | 0 → 0 | 776 → 728 | 783.3 → 733.3 |
| Desplegar (posición de trabajo) | 1 → 2 | 0 → 0 | -1 → -1 | 441 → 348 | 450 → 350.1 |
| Ver sembrando | 0 → 0 | 0 → 0 | 0 → 0 | 776 → 844 | 783.3 → 850 |
| Detener | 0 → 0 | 0 → 0 | 0 → 0 | 609 → 747 | 616.7 → 749.9 |

## mobile (CPU 4x)

| Métrica | Antes | Después |
|---|---:|---:|
| Primer cuadro con la máquina | 7590 ms | 6404 ms |
| Transferido hasta ver la máquina | 1.46 MB | 1.48 MB |
| Programas de shader compilados durante las acciones | 1 | 1 |
| Tiempo de compilación de shaders (total) | 17 ms | 90 ms |
| Tiempo de subida de texturas (total) | 84 ms | 76 ms |
| Draw calls (último cuadro) | 482 | 454 |
| Triángulos (último cuadro) | 1.425.062 | 867.654 |

| Acción | compile ms (A→B) | texturas ms (A→B) | programas (A→B) | tarea más larga ms (A→B) | cuadro máx ms (A→B) |
|---|---:|---:|---:|---:|---:|
| paso 1 (Modelo) | 0 → 79 | 0 → 0 | 0 → 0 | 197 → 1907 | 200 → 1916.6 |
| opción 1 del paso 1 | 0 → 0 | 17 → 11 | 0 → 0 | 220 → 188 | 250 → 216.7 |
| opción 2 del paso 1 | 0 → 0 | 14 → 13 | 0 → 0 | 204 → 170 | 200 → 183.3 |
| opción 3 del paso 1 | 0 → 0 | 14 → 12 | 0 → 0 | 217 → 170 | 216.7 → 183.3 |
| paso 2 (Surcos) | 0 → 0 | 0 → 0 | 0 → 0 | 187 → 205 | 233.3 → 216.5 |
| opción 1 del paso 2 | 0 → 0 | 0 → 0 | 0 → 0 | 328 → 208 | 333.3 → 216.7 |
| opción 2 del paso 2 | 0 → 0 | 0 → 0 | 0 → 0 | 526 → 200 | 533.3 → 200 |
| opción 3 del paso 2 | 0 → 0 | 0 → 0 | 0 → 0 | 374 → 211 | 366.7 → 216.6 |
| paso 3 (Transporte) | 0 → 0 | 0 → 0 | 0 → 0 | 429 → 174 | 433.4 → 183.3 |
| opción 1 del paso 3 | 0 → 0 | 0 → 0 | 0 → 0 | 433 → 182 | 433.2 → 199.9 |
| opción 2 del paso 3 | 0 → 0 | 0 → 0 | 0 → 0 | 451 → 156 | 450 → 166.6 |
| opción 3 del paso 3 | 0 → 0 | 0 → 0 | 0 → 0 | 460 → 170 | 466.6 → 183.3 |
| paso 4 (Tolvas) | 0 → 0 | 0 → 0 | 0 → 0 | 373 → 220 | 366.7 → 250 |
| opción 1 del paso 4 | 0 → 0 | 0 → 0 | 0 → 0 | 499 → 248 | 500 → 250 |
| opción 2 del paso 4 | 0 → 0 | 0 → 0 | 0 → 0 | 540 → 255 | 549.9 → 266.6 |
| opción 3 del paso 4 | 0 → 0 | 0 → 0 | 0 → 0 | 606 → 208 | 600 → 200 |
| paso 5 (Tren de siembra) | 0 → 0 | 0 → 0 | 0 → 0 | 564 → 191 | 566.6 → 200 |
| opción 1 del paso 5 | 0 → 0 | 0 → 0 | 0 → 0 | 394 → 195 | 399.9 → 233.3 |
| opción 2 del paso 5 | 0 → 0 | 0 → 0 | 0 → 0 | 452 → 237 | 449.9 → 233.3 |
| opción 3 del paso 5 | 0 → 0 | 0 → 0 | 0 → 0 | 507 → 215 | 516.7 → 216.6 |
| paso 6 (Tecnología) | 0 → 0 | 0 → 0 | 0 → 0 | 408 → 205 | 533.2 → 216.6 |
| opción 1 del paso 6 | 0 → 0 | 0 → 0 | 0 → 0 | 449 → 214 | 450 → 233.3 |
| opción 2 del paso 6 | 0 → 0 | 0 → 0 | 0 → 0 | 402 → 180 | 416.7 → 183.4 |
| opción 3 del paso 6 | 0 → 0 | 0 → 0 | 0 → 0 | 423 → 217 | 433.3 → 200 |
| paso 7 (Personalizar) | 0 → 0 | 0 → 0 | 0 → 0 | 370 → 173 | 366.7 → 183.4 |
| opción 1 del paso 7 | 0 → 0 | 16 → 12 | 0 → 0 | 359 → 198 | 366.7 → 200 |
| opción 2 del paso 7 | 0 → 0 | 11 → 12 | 0 → 0 | 343 → 179 | 349.9 → 183.3 |
| opción 3 del paso 7 | 0 → 0 | 12 → 17 | 0 → 0 | 310 → 203 | 316.6 → 216.6 |
| Estudio → Campo (siembra) | 0 → 0 | 0 → 0 | 0 → 0 | 376 → 345 | 383.3 → 366.6 |
| Campo → Ruta (plegado + andar) | 5 → 4 | 0 → 0 | 1 → 1 | 340 → 349 | 350 → 366.7 |
| Ruta → Estudio | 6 → 3 | 0 → 0 | 0 → 0 | 380 → 273 | 383.3 → 283.3 |
| Desplegar (posición de trabajo) | 6 → 4 | 0 → 0 | -1 → -1 | 308 → 162 | 350.1 → 166.7 |
| Ver sembrando | 0 → 0 | 0 → 0 | 0 → 0 | 356 → 268 | 350 → 283.3 |
| Detener | 0 → 0 | 0 → 0 | 0 → 0 | 394 → 312 | 416.7 → 300.1 |

