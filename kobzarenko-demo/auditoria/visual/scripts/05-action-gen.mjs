// Genera las especificaciones de la secuencia "See it in action" cuadro a cuadro.
import fs from 'node:fs';
const wide = { tailgate: 'actWide', reloading_auger: 'actAuger', manure_spreader: 'actFan', manure_spreader_discs: 'actFan', beet_clamp: 'actWide', beet_reloader: 'actWide' };
const T15 = Array.from({ length: 15 }, (_, i) => i * 1.5);
const T8 = [0, 1.5, 4.5, 7.5, 10.5, 13.5, 16.5, 20.5];
const mk = (dir, list, tile, tw, th) => {
  const items = [];
  for (const [tag, cfg, times, look] of list) for (const t of times) items.push({ name: `${tag}-t${String(t).padStart(4, '0')}`, sheet: tag, cfg, action: t, looks: [look] });
  fs.writeFileSync(`specs/05-${dir}.json`, JSON.stringify({ dir: `05-action/${dir}`, sheetTile: tile, tileW: tw, tileH: th, items }, null, 1));
};
const U = Object.keys(wide);
mk('39-wide', U.map((u) => [u, { model: 'TZP-39', rear_unit: u }, T15, wide[u]]), '5x3', 390, 321);
mk('39-inside', U.map((u) => [u + '-in', { model: 'TZP-39', rear_unit: u }, [1.5, 4.5, 9, 13.5, 16.5, 19.5], u === 'tailgate' ? 'actInsideFront' : 'actInside']).concat(U.map((u) => [u + '-close', { model: 'TZP-39', rear_unit: u }, [0, 1.5, 3, 9, 15, 20.5], 'actRearClose'])), '6x2', 340, 280);
mk('39-covers', [
  ['tailgate-ext-guides', { model: 'TZP-39', extensions: true, cover: 'guides' }, T8, 'actWide'],
  ['auger-ext-platform', { model: 'TZP-39', rear_unit: 'reloading_auger', extensions: true, cover: 'platform' }, T8, 'actAuger'],
  ['spreader-guides', { model: 'TZP-39', rear_unit: 'manure_spreader', cover: 'guides' }, T8, 'actFan'],
  ['clamp-ext', { model: 'TZP-39', rear_unit: 'beet_clamp', extensions: true }, T8, 'actWide'],
  ['tailgate-ext-guides-in', { model: 'TZP-39', extensions: true, cover: 'guides' }, T8, 'actInsideFront'],
], '4x2', 510, 420);
mk('22', [
  ['tailgate', { model: 'TZP-22' }, T8, 'actWide'],
  ['auger', { model: 'TZP-22', rear_unit: 'reloading_auger' }, T8, 'actAuger'],
  ['spreader', { model: 'TZP-22', rear_unit: 'manure_spreader' }, T8, 'actFan'],
  ['tailgate-ext-platform', { model: 'TZP-22', extensions: true, cover: 'platform' }, T8, 'actWide'],
], '4x2', 510, 420);
mk('46', [
  ['tailgate', { model: 'TZP-46' }, T8, 'actWide'],
  ['auger', { model: 'TZP-46', rear_unit: 'reloading_auger' }, T8, 'actAuger'],
  ['spreader', { model: 'TZP-46', rear_unit: 'manure_spreader' }, T8, 'actFan'],
  ['clamp', { model: 'TZP-46', rear_unit: 'beet_clamp' }, T8, 'actWide'],
  ['tailgate-ext-guides', { model: 'TZP-46', extensions: true, cover: 'guides' }, T8, 'actWide'],
], '4x2', 510, 420);
