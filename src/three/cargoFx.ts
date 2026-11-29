/**
 * Carga visible en "Ver en acción", según la escena:
 *  - Estudio: grano de la tolva con montículos en el piso (como siempre).
 *  - Exterior (predio de acopio): el grano cae a la rejilla de descarga (sin montículos)
 *    y la batea descarga su material, que se desliza y forma una pila detrás.
 *  - Ruta: el equipo va vacío, no se derrama nada.
 */
export const cargoFx = { grain: true, grainPiles: true, bateaLoad: false, pileMax: 1, pileY: 0, dust: true };

export type CargoScene = 'estudio' | 'exterior' | 'ruta';

export function setCargoScene(env: CargoScene): void {
  cargoFx.grain = env !== 'ruta';
  // En el predio el grano se va por la rejilla: queda un montón chico sobre las barras.
  cargoFx.grainPiles = env !== 'ruta';
  cargoFx.pileMax = env === 'exterior' ? 0.42 : 1;
  cargoFx.pileY = env === 'exterior' ? 0.035 : 0;
  cargoFx.bateaLoad = env === 'exterior';
}

/** Polvo de la descarga: solo en calidad alta y media. */
export function setCargoDust(on: boolean): void {
  cargoFx.dust = on;
}

/** Color del producto elegido en Datos técnicos (lineal sRGB a través de THREE.Color). */
export const CARGO_COLOR: Record<string, string> = {
  soja: '#c9a55a',
  maiz: '#e2a12c',
  trigo: '#c08a45',
  girasol: '#3a3633',
  arena: '#cdb38a',
  piedra: '#8e8b86',
};
