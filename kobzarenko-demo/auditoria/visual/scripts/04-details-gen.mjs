// Segunda pasada de detalle con cámaras a medida (TZP-39 salvo indicación).
import fs from 'node:fs';
const I = [];
const m = { model: 'TZP-39' };
const x1 = 6.45, a = [-0.011, -1.536, -3.061];
// enganche con tractor
const hc = [ [[x1-2.4,2.6,-2.6],[x1+0.4,0.8,0]], [[x1-2.4,2.4,2.6],[x1+0.4,0.8,0]], [[x1+0.1,5.5,-0.3],[x1+0.1,0.5,0]], [[x1-2.2,0.45,-1.4],[x1+0.8,0.75,0]] ];
I.push({ name: 'hitch-tractor-shaft', sheet: 'hitch-a', cfg: { ...m, shaft_set: true }, view: { show_vehicle: true }, looks: hc });
I.push({ name: 'hitch-tractor-noshaft', sheet: 'hitch-a', cfg: { ...m }, view: { show_vehicle: true }, looks: hc });
I.push({ name: 'hitch-notractor-shaft', sheet: 'hitch-b', cfg: { ...m, shaft_set: true }, looks: hc });
I.push({ name: 'hitch-notractor-noshaft', sheet: 'hitch-b', cfg: { ...m }, looks: hc });
// suspensión vista desde abajo/adentro
const sv = [ [[a[1]+0.9,0.5,0.15],[a[1],0.75,-1.1]], [[a[0]+1.6,0.45,-0.2],[a[2],0.8,-0.9]], [[a[1],0.35,-0.05],[a[1],0.9,-1.0]], [[a[0]+2.2,0.9,-1.9],[a[1],0.8,-0.8]] ];
I.push({ name: 'susp-leaf-in', sheet: 'susp-in', cfg: { ...m }, looks: sv });
I.push({ name: 'susp-hyd-in', sheet: 'susp-in', cfg: { ...m, suspension: 'hydraulic' }, looks: sv });
// ejes direccionales: desde atrás, bajo y alineado, y cenital sin caja delante
const st = [ [[a[2]-7,0.55,0.0],[a[0],0.6,0]], [[a[1],14,-3.5],[a[1],0,-1.2]], [[a[2]-3.5,1.0,-1.5],[a[1],0.6,-1.2]], [[a[0]+5,0.8,-1.25],[a[2],0.6,-1.25]] ];
I.push({ name: 'steer-39-std', sheet: 'steer-x', cfg: { ...m }, looks: st });
I.push({ name: 'steer-39-on', sheet: 'steer-x', cfg: { ...m, steering_axle: true }, looks: st });
fs.writeFileSync('specs/04-details.json', JSON.stringify({ dir: '04-details', items: I }, null, 1));
