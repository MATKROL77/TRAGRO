// Página de desarrollo del 3D (dev-scene.html): monta solo la escena a pantalla completa.
// Selección y vista por query: ?model=TZP-46&rear_unit=reloading_auger&extensions=1&cover=tarp&tyres=710_50_r26_5
//   &suspension=hydraulic&steering_axle=1&shaft_set=1&cam=rear&env=studio&q=high&tractor=0&dims=1&t=8.5
//   &look=x,y,z,tx,ty,tz (cámara en una posición exacta) &hot=1 (puntos de interés: window.__kzHot)
// `t` (segundos) lleva "See it in action" a ese instante. Expone window.__kzScene.
import raw from '../config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../config/types';
import { mountScene, type KzScene, type ViewState } from './scene-entry';

const cfg = raw as unknown as KzConfig;
const q = new URLSearchParams(location.search);
const sel: Selection = { ...cfg.defaults };
for (const key of Object.keys(sel)) {
  const v = q.get(key);
  if (v === null) continue;
  sel[key] = typeof sel[key] === 'boolean' ? v === '1' || v === 'true' : v;
}
// misma regla que la interfaz: sinfín y esparcidores llevan el juego de cardanes
if (['reloading_auger', 'manure_spreader', 'manure_spreader_discs'].includes(String(sel.rear_unit))) sel.shaft_set = true;

const view: ViewState = {
  show_vehicle: q.get('tractor') !== '0',
  show_dimensions: q.get('dims') === '1',
  auto_rotate: false,
  quality: (q.get('q') as ViewState['quality']) ?? 'high',
  camera: q.get('cam') ?? 'overview',
  environment: q.get('env') === 'studio' ? 'studio' : 'site',
};

const w = window as unknown as { __kzScene?: KzScene; __kzReady?: boolean; __kzSel?: Selection; __kzView?: ViewState };
w.__kzSel = sel;
w.__kzView = view;
void mountScene(document.getElementById('stage') as HTMLElement, cfg, sel, view, {
  onFirstFrame() {
    const t = q.get('t');
    if (t !== null) w.__kzScene?.action.seek(Number(t));
    const look = q.get('look')?.split(',').map(Number);
    if (look?.length === 6) setTimeout(() => w.__kzScene?.lookAt(look.slice(0, 3), look.slice(3)), 1200);
    if (q.get('hot') === '1') w.__kzScene?.setHotspots(true);
    w.__kzReady = true;
  },
  onHotspots(list) { (w as { __kzHot?: unknown }).__kzHot = list; },
}).then((scene) => { if (!scene) document.body.textContent = 'WebGL unavailable'; });
