/**
 * Puntos técnicos de cada máquina: id (clave i18n hotspots.<id>), ancla del modelo (`hs-<id>`) y paso del
 * configurador al que lleva "Configurar".
 */
export const FAMILY_HOTSPOTS: Record<string, { id: string; step: string }[]> = {
  draper: [
    { id: 'reel', step: 'cutStep' },
    { id: 'belts', step: 'feedStep' },
    { id: 'cutter', step: 'cutStep' },
    { id: 'coupling', step: 'combine' },
    { id: 'wheels', step: 'feedStep' },
  ],
  seeder: [
    { id: 'rowUnit', step: 'rowUnit' },
    { id: 'hoppers', step: 'hoppers' },
    { id: 'transport', step: 'transport' },
    { id: 'monitor', step: 'tech' },
  ],
  header: [
    { id: 'hdSnouts', step: 'headerCropStep' },
    { id: 'hdChopper', step: 'headerCropStep' },
    { id: 'hdFold', step: 'transport' },
  ],
  sprayer: [
    { id: 'spTank', step: 'sprayTankStep' },
    { id: 'spBoom', step: 'sprayNozzleStep' },
    { id: 'spCab', step: 'sprayEquipStep' },
  ],
  cart: [
    { id: 'ctAuger', step: 'cartAugerStep' },
    { id: 'ctScale', step: 'cartEquipStep' },
    { id: 'ctAxle', step: 'cartCapStep' },
  ],
  mixer: [
    { id: 'mxAugers', step: 'mixVolStep' },
    { id: 'mxDischarge', step: 'mixEquipStep' },
    { id: 'mxScale', step: 'mixEquipStep' },
  ],
};

export function hotspotStep(id: string): string {
  for (const list of Object.values(FAMILY_HOTSPOTS)) {
    const h = list.find((x) => x.id === id);
    if (h) return h.step;
  }
  return { coulter: 'rowUnit', discs: 'rowUnit', gauge: 'rowUnit', closing: 'rowUnit', meter: 'tech' }[id] ?? 'model';
}
