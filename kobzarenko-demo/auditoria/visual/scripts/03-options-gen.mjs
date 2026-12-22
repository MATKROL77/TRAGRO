// Genera especificaciones de capturas de opciones con geometría propia.
import fs from 'node:fs';
const A = [];
const m39 = { model: 'TZP-39' };
// carrocería
A.push({ name: 'ext', sheet: 'body-ext', cfg: { ...m39, extensions: true }, looks: ['q3frontL','topEdgeL','topEdgeRearL','frontTopClose','rearL','insideFromRear','q3rearR','roofSide'] });
A.push({ name: 'guides', sheet: 'body-guides', cfg: { ...m39, cover: 'guides' }, looks: ['q3frontL','highL','roofSide','frontTopClose','topEdgeRearL','rearL','front','back'] });
A.push({ name: 'platform', sheet: 'body-platform', cfg: { ...m39, cover: 'platform' }, looks: ['q3frontL','highL','frontTopClose','frontTopCloseR','frontFace','topEdgeL','topEdgeRearL','q3frontR'] });
A.push({ name: 'ext-platform', sheet: 'body-ext-platform', cfg: { ...m39, extensions: true, cover: 'platform' }, looks: ['q3frontL','highL','frontTopClose','frontTopCloseR','frontFace','topEdgeL','topEdgeRearL','rearL'] });
A.push({ name: 'ext-guides', sheet: 'body-ext-guides', cfg: { ...m39, extensions: true, cover: 'guides' }, looks: ['q3frontL','frontTopClose','topEdgeRearL','rearL'] });
fs.writeFileSync('specs/03a-body.json', JSON.stringify({ dir: '03-options/body', items: A }, null, 1));
// tren rodante
const B = [];
const tv = ['axlesL','wheel1','axlesFront','fenderToolbox','axlesBack','q3rearL','underL','axlesTop'];
for (const [m, t] of [['TZP-39','560_60_r22_5'],['TZP-39','650_50_r22_5'],['TZP-39','650_55_r26_5'],['TZP-27','710_50_r26_5'],['TZP-27','850_40_r26_5'],['TZP-22','850_40_r26_5'],['TZP-46','650_50_r22_5'],['TZP-35-3','850_40_r26_5'],['TZP-27-3','650_55_r26_5']])
  B.push({ name: `tyre-${m}-${t}`, sheet: `tyre-${m}-${t}`, cfg: { model: m, tyres: t }, looks: tv });
fs.writeFileSync('specs/03b-tyres.json', JSON.stringify({ dir: '03-options/tyres', items: B }, null, 1));
const C = [];
const sv = ['axlesL','axlesLow','axlesLowRear','underL','underFromFront','axlesTop','axlesBack','axlesR'];
C.push({ name: 'susp-leaf', sheet: 'susp-leaf', cfg: { ...m39 }, looks: sv });
C.push({ name: 'susp-hyd', sheet: 'susp-hyd', cfg: { ...m39, suspension: 'hydraulic' }, looks: sv });
const st = ['axlesTop','axlesL','axlesLowRear','axlesBack'];
C.push({ name: 'steer-39-on', sheet: 'steer-a', cfg: { ...m39, steering_axle: true }, looks: st });
C.push({ name: 'steer-27-on', sheet: 'steer-a', cfg: { model: 'TZP-27', steering_axle: true }, looks: st });
C.push({ name: 'steer-27-3-on', sheet: 'steer-b', cfg: { model: 'TZP-27-3', steering_axle: true }, looks: st });
C.push({ name: 'steer-35-3-on', sheet: 'steer-b', cfg: { model: 'TZP-35-3', steering_axle: true }, looks: st });
C.push({ name: 'steer-35-on', sheet: 'steer-c', cfg: { model: 'TZP-35', steering_axle: true }, looks: st });
C.push({ name: 'steer-27-off', sheet: 'steer-c', cfg: { model: 'TZP-27' }, looks: st });
fs.writeFileSync('specs/03c-susp-steer.json', JSON.stringify({ dir: '03-options/gear', items: C }, null, 1));
// cardanes y enganche
const D = [];
const hv = ['couplingL','couplingR','couplingTop','hitchLow'];
D.push({ name: 'shaft-39-tractor', sheet: 'shaft-a', cfg: { ...m39, shaft_set: true }, view: { show_vehicle: true }, looks: hv });
D.push({ name: 'noshaft-39-tractor', sheet: 'shaft-a', cfg: { ...m39 }, view: { show_vehicle: true }, looks: hv });
D.push({ name: 'shaft-39-notractor', sheet: 'shaft-b', cfg: { ...m39, shaft_set: true }, looks: ['hitchL','hitchR','hitchTop','hitchLow'] });
D.push({ name: 'shaft-22-tractor', sheet: 'shaft-b', cfg: { model: 'TZP-22', shaft_set: true }, view: { show_vehicle: true }, looks: hv });
D.push({ name: 'shaft-46-auger-tractor', sheet: 'shaft-c', cfg: { model: 'TZP-46', rear_unit: 'reloading_auger', shaft_set: true }, view: { show_vehicle: true }, looks: hv });
D.push({ name: 'shaft-39-tractor-wide', sheet: 'shaft-c', cfg: { ...m39, shaft_set: true }, view: { show_vehicle: true }, looks: ['tSideL','tQ3frontL','tractorRearR','tTop'] });
fs.writeFileSync('specs/03d-shaft.json', JSON.stringify({ dir: '03-options/shaft', items: D }, null, 1));
