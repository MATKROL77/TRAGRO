// Genera las especificaciones de capturas de los equipos traseros por modelo.
import fs from 'node:fs';
const units = { 'TZP-22': ['reloading_auger','manure_spreader'], 'TZP-27': ['reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp','beet_reloader'], 'TZP-27-3': ['reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp','beet_reloader'], 'TZP-35': ['reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp'], 'TZP-35-3': ['reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp'], 'TZP-39': ['reloading_auger','manure_spreader','manure_spreader_discs','beet_clamp','beet_reloader'], 'TZP-46': ['reloading_auger','manure_spreader','beet_clamp'] };
const full = ['rearL','rearR','rearBack','rearSideL','rearTop','rearClose','rearCloseR','rearLow'];
const brief = ['rearL','rearR','rearSideL','rearWideL'];
for (const [m, us] of Object.entries(units)) {
  const big = ['TZP-39','TZP-22','TZP-46'].includes(m);
  const items = us.map((u) => ({ name: u, sheet: big ? u : 'units', cfg: { model: m, rear_unit: u }, looks: big ? full : brief }));
  fs.writeFileSync(`specs/02-rear-${m}.json`, JSON.stringify({ dir: `02-rear/${m}`, items }, null, 1));
}
