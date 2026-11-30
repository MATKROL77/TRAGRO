# Informe · cuatro tipos nuevos

Publicado en https://configurador-semirremolques.matiascolimodio.workers.dev · rama `claude/festive-pasteur-15csg6`.
Decisiones tomadas sin consultar: [`DECISIONES.md`](../../DECISIONES.md). Cómo reemplazar los equipos genéricos:
[`README.md`](../../README.md) → "Equipos montados: cómo poner los de tu fábrica".

| URL | Tipo |
|---|---|
| [`/?tipo=cisterna`](https://configurador-semirremolques.matiascolimodio.workers.dev/?tipo=cisterna) | Tanque cisterna |
| [`/?tipo=termico`](https://configurador-semirremolques.matiascolimodio.workers.dev/?tipo=termico) | Furgón térmico / refrigerado |
| [`/?tipo=portacontenedor`](https://configurador-semirremolques.matiascolimodio.workers.dev/?tipo=portacontenedor) | Portacontenedor (esqueleto) |
| [`/?tipo=equipo`](https://configurador-semirremolques.matiascolimodio.workers.dev/?tipo=equipo) | Equipos montados (perforadora, hormigonera, plataforma de equipos) |

## Los tipos originales no cambiaron

- **Referencia numérica** (`tests/unit/regresion.test.ts`): precio, líneas de la cotización, ficha técnica,
  validaciones legales y hash de geometría de 169 configuraciones de tolva, batea, plataforma y furgón
  (cada opción de cada grupo), tomada antes de empezar. **Iguales.**
- **Capturas antes / después** (`tests/e2e/antesdespues.cjs`): 4 tipos × estudio y exterior × 3 vistas = 24
  imágenes. **Iguales** (diferencia media 0,000 en 21, ≤ 0,014 en las 3 del furgón en estudio, el mismo ruido
  que da comparar el build anterior contra sí mismo).
- **Suites de siempre**: `flujo` y `ruta` completas, 87 comprobaciones en verde.

## Casos borde pedidos

| Caso | Resultado |
|---|---|
| Cisterna de leche, 45.000 L, 2 ejes | Se fuerza inoxidable + aislación (con aviso). Carga en rojo: "Con leche podés cargar hasta 22.500 litros: lleno te pasás 23,2 t". El largo también queda en rojo (16,3 m de semi). |
| Químico en aluminio | Se fuerza inoxidable con aviso; el aluminio queda bloqueado con el motivo. También desde un link manipulado. |
| Térmico congelado con panel de 60 mm | Aviso técnico en el grupo, en Datos técnicos, en el Resumen y en el PDF ("Con panel de 60 mm no se sostiene Congelado (−20 °C): el mínimo es 100 mm"). No bloquea la elección. |
| Perforadora con el mástil levantado en la ruta | No permitido: "Ver en acción" queda deshabilitado (atenuado, con el motivo); si se entra a la ruta con el mástil arriba, se baja antes de arrancar y se avisa. La tecla `A` tampoco lo levanta. |

## Pruebas

- Unitarias: **124** en verde (24 nuevas en `tests/unit/tiposNuevos.test.ts`; la paridad worker / esqueleto
  del modelo ahora cubre también los tipos nuevos y sus variantes animadas).
- De punta a punta, `npm run e2e tiposNuevos`: **44** en verde contra el build local — las 4 URLs `?tipo=`,
  los casos borde, el reparto de litros, la vista de corte, Resumen + PDF + Comparar + Compartir + Consulta,
  la ruta (perforadora y hormigonera), celular de 390 px sin desborde y fallback sin WebGL con las 4
  imágenes nuevas.
- URL pública: las 8 direcciones `?tipo=` abren su tipo sin errores de consola (listo en 6–8 s con dibujo por
  software) y las imágenes de espera y de fallback responden.

## Presupuesto de dibujo (dibujo por software, misma máquina; triángulos en pantalla / llamadas)

| Tipo | Estudio alta | Ruta alta | Ruta baja | Modelo (alta / baja) |
|---|---|---|---|---|
| Tolva (referencia) | 290 k / 105 | 401 k / 154 | 209 k / 104 | 75 k / 47 k |
| Furgón (referencia) | — ¹ | 404 k / 150 | 208 k / 108 | 79 k / 50 k |
| Cisterna | 255 k / 101 | 367 k / 148 | 199 k / 103 | 67 k / 49 k |
| Térmico | 302 k / 105 | 413 k / 152 | 197 k / 110 | 84 k / 44 k |
| Portacontenedor | 280 k / 97 | 391 k / 144 | 197 k / 102 | 73 k / 43 k |
| Perforadora | 312 k / 114 | 300 k / 177 | 211 k / 109 | 89 k / 51 k |
| Hormigonera | 180 k / 97 | 390 k / 146 | 209 k / 101 | 72 k / 50 k |
| Plataforma de equipos | 186 k / 102 | 396 k / 151 | 202 k / 104 | 75 k / 46 k |

Los tipos nuevos quedan en el mismo rango que los originales. La única diferencia apreciable es la
perforadora en la ruta en calidad alta (177 llamadas contra ~150): mástil, cilindros y gatos son piezas que se
mueven por separado. En calidad baja queda igual que el resto (109).

¹ La medición del furgón en estudio cayó en medio del refinado (2,2 M / 572, acumulación de muestras): es el
tipo original, no cambió (ver capturas antes / después).

**Sin GPU en esta sesión**: como en el informe anterior, los fps no se pueden certificar con dibujo por
software. Para medir con placa: `E2E_GPU=1 npm run e2e tiposNuevos` y `npm run bench`.

## Capturas

En [`docs/capturas/tipos-nuevos/`](../capturas/tipos-nuevos/): cada tipo en escritorio y en celular de 390 px,
vista de corte de la cisterna, químico forzado a inoxidable, litros por compartimento, aviso del panel del
térmico, portacontenedor 2 × 20', perforadora con el mástil arriba y en la ruta, hormigonera en la ruta,
fallback sin WebGL y el PDF de cotización del térmico.

Las imágenes de espera (`public/loading/<tipo>-d|m.jpg`) y del fallback (`public/fallback/<tipo>.jpg`) de los
tipos nuevos salen del render (`TIPOS=… npm run e2e espera`, `TIPOS=… node scripts/fallback.cjs`); las de los
tipos originales no se tocaron.
