// Tipos del bloque visual_details (src/config/visual-details.json): medidas no publicadas con las que
// se dibuja el 3D. Todas llevan status "supuesto" en el JSON y están anotadas en docs/kobzarenko/SUPUESTOS.md §3.
// El tipo sale del propio JSON: una clave que falte o sobre se detecta al compilar.
import type raw from './visual-details.json';

export type VisualDetails = typeof raw;
export type CameraPreset = { az: number; el: number; az_portrait: number; el_portrait: number; fill: number };
