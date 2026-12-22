// Tercera pasada: comprobaciones puntuales de sospechas.
import fs from 'node:fs';
const I = [];
const m = { model: 'TZP-39' };
const x0 = -5.15, x1 = 6.45, bx1 = 4.8, top = 3.47, a0 = -0.011;
I.push({ name: 'auger-t9-back', sheet: 'fu-a', cfg: { ...m, rear_unit: 'reloading_auger' }, action: 9, looks: [[[x0 - 15, 3.2, -3.2], [x0, 2.2, -3.0]], [[x0 - 1, 14, -9], [x0 - 1, 0, -3]]] });
I.push({ name: 'tailgate-t3.5-side', sheet: 'fu-a', cfg: { ...m }, action: 3.5, looks: [[[x0 - 3, 2.2, -13], [x0 - 3, 1.6, 0]]] });
I.push({ name: 'tailgate-t20.5-side', sheet: 'fu-a', cfg: { ...m }, action: 20.5, looks: [[[x0 - 3, 2.2, -13], [x0 - 3, 1.6, 0]]] });
I.push({ name: 'stand-notractor', sheet: 'fu-a', cfg: { ...m }, looks: [[[x1 - 0.9, 0.7, -4.2], [x1 - 0.9, 0.55, 0]]] });
I.push({ name: 'stand-tractor', sheet: 'fu-a', cfg: { ...m }, view: { show_vehicle: true }, looks: [[[x1 - 0.9, 0.7, -4.2], [x1 - 0.9, 0.55, 0]]] });
I.push({ name: 'ext-rear-gap', sheet: 'fu-a', cfg: { ...m, extensions: true }, looks: [[[x0 - 4.2, top + 1.3, -2.8], [x0 + 0.2, top + 0.1, 0]], [[x0 - 0.2, top + 0.6, -5], [x0 - 0.2, top, 0]]] });
I.push({ name: 'ladder-bottom', sheet: 'fu-b', cfg: { ...m }, looks: [[[bx1 + 2.6, 1.0, -3.6], [bx1 + 0.3, 1.0, -0.8]]] });
I.push({ name: 'wheel-contact', sheet: 'fu-b', cfg: { ...m }, looks: [[[a0, 0.22, -3.0], [a0, 0.18, -1.2]]] });
I.push({ name: 'line-27-default', sheet: 'fu-b', cfg: { model: 'TZP-27' }, looks: ['axlesFront', [[4.3, 1.0, -2.4], [1.5, 1.2, 0]], [[3.9, 0.35, 0.0], [1.0, 1.25, 0]]] });
I.push({ name: 'line-39-default', sheet: 'fu-b', cfg: { ...m }, looks: ['axlesFront'] });
I.push({ name: 'line-46-default', sheet: 'fu-b', cfg: { model: 'TZP-46' }, looks: ['axlesFront'] });
I.push({ name: 'line-22-default', sheet: 'fu-b', cfg: { model: 'TZP-22' }, looks: ['axlesFront'] });
fs.writeFileSync('specs/07-followups.json', JSON.stringify({ dir: '07-followups', items: I }, null, 1));
