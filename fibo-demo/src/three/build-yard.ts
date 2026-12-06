// Predio realista (escena "Site"): patio de hormigón, calle drive-thru que entra y sale del predio,
// cordones, pintura gastada, rejilla, cerco de malla con portones, muro de bloques, mástiles con banderas,
// luminaria, carteles, bolardos y fondo lejano (naves y árboles). Medidas de escena: supuestos (NOTAS.md).
import { BufferGeometry, ConeGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Matrix4, PlaneGeometry } from 'three';
import type { FiboConfig } from '../config/types';
import { Kit, mat4, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Box2, Plan } from './plan';
import type { TierSettings } from './quality';
import { laneDecalTexture } from './textures';

/** Medidas del predio (escena, no producto). */
export const SITE = {
  yardMargin: 3.2, // patio más allá de la losa de la planta
  yardBeyondLane: 6, // patio del otro lado del carril
  roadHalfLength: 220, // la calle se pierde en la bruma
  curbW: 0.15, curbH: 0.12,
  fenceH: 2.0, fencePanel: 2.5, fencePost: 0.06,
  gateExtra: 1.4, // apertura del portón a cada lado del carril
  block: { l: 1.6, h: 0.8, d: 0.8, rows: 2 },
  mastH: 8, flag: { w: 1.8, h: 1.2 },
  poleH: 7, armL: 2.2,
  bollard: { r: 0.08, h: 1.0 },
};

/** UV planares en metros (vista superior). */
function metersUV(g: BufferGeometry, ox = 0, oz = 0): BufferGeometry {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + ox, p.getZ(i) + oz);
  return g;
}

/** Rectángulo del patio (mundo): rodea la losa y cruza el carril. */
export function yardRect(plan: Plan): Box2 {
  const p = plan.pad, ln = plan.lane;
  return {
    xMin: p.xMin - SITE.yardMargin,
    xMax: ln.x + ln.width / 2 + SITE.yardBeyondLane,
    zMin: Math.min(p.zMin, ln.zCenter - ln.length / 2) - SITE.yardMargin - 2,
    zMax: Math.max(p.zMax, ln.zCenter + ln.length / 2) + SITE.yardMargin + 2,
  };
}

/** Piso continuo hasta el horizonte (pasto); la bruma lo funde con el cielo. */
export function buildField(cfg: FiboConfig, _plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const th = cfg.parts.site.pad_thickness.value;
  const g = new PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2);
  metersUV(g);
  kit.add(g, 'grass', mat4(0, -th, 0), { cast: false, receive: true });
  return kit.build('field');
}

/** Patio de hormigón (paños de 4 m, manchas y huellas en la textura). */
export function buildYard(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const th = cfg.parts.site.pad_thickness.value;
  const y = yardRect(plan);
  const w = y.xMax - y.xMin, d = y.zMax - y.zMin;
  const top = new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((y.xMin + y.xMax) / 2, 0, (y.zMin + y.zMax) / 2);
  metersUV(top);
  kit.add(top, 'yard', undefined, { cast: false, receive: true });
  // canto de la losa
  for (const [cx, cz, sw, sd] of [[(y.xMin + y.xMax) / 2, y.zMin, w, 0.02], [(y.xMin + y.xMax) / 2, y.zMax, w, 0.02], [y.xMin, (y.zMin + y.zMax) / 2, 0.02, d], [y.xMax, (y.zMin + y.zMax) / 2, 0.02, d]] as const) {
    kit.box('curb', sw, th, sd, cx, -th / 2, cz, 0, [0, 0, 0], { cast: false });
  }
  return kit.build('yard');
}

/**
 * Calle drive-thru en coordenadas locales del carril (x = 0 en el eje; el grupo se traslada al fin de la cinta):
 * asfalto que sale del predio por ambos lados, cordones, líneas de borde, pintura (flechas, "fibo Collect",
 * zona de detención), rejilla de desagüe, bolardos del kiosco y de la pata de la cinta, mástiles, luminaria y carteles.
 */
export function buildRoad(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const th = cfg.parts.site.pad_thickness.value;
  const ln = plan.lane, w = ln.width, dir = ln.dir;
  const y = yardRect(plan);
  const L = SITE.roadHalfLength;
  const zc = (y.zMin + y.zMax) / 2;
  // asfalto
  const road = new PlaneGeometry(w, 2 * L).rotateX(-Math.PI / 2).translate(0, 0.004, zc);
  metersUV(road, plan.lane.x);
  kit.add(road, 'asphalt', undefined, { cast: false, receive: true });
  // terraplén afuera del patio (el asfalto queda sobre el nivel del campo)
  for (const s of [-1, 1]) {
    const z0 = s < 0 ? zc - L : y.zMax, z1 = s < 0 ? y.zMin : zc + L;
    kit.box('gravel', w + 2 * SITE.curbW + 1.2, th, z1 - z0, 0, -th / 2, (z0 + z1) / 2, 0, [0, 0, 0], { cast: false });
  }
  // cordones (todo el largo) y líneas de borde continuas
  for (const sx of [-1, 1]) {
    kit.box('curb', SITE.curbW, th + SITE.curbH, 2 * L, sx * (w / 2 + SITE.curbW / 2), (SITE.curbH - th) / 2, zc, 0.02, [0, 0, 0], { cast: false });
    kit.box('marking', cfg.visual_details.site.lane_marking_width, 0.003, 2 * L, sx * (w / 2 - 0.25), 0.0065, zc, 0, [0, 0, 0], { cast: false, receive: true });
  }
  // pintura dentro del predio (textura propia con desgaste)
  const inlet = plan.conveyor.inlet;
  const veh = cfg.parts.site.reference_vehicle;
  const len = y.zMax - y.zMin;
  const zIn = dir === -1 ? y.zMax : y.zMin; // entrada al predio
  const local = (z: number) => z - y.zMin;
  const stop: [number, number] = [local(inlet.z - 1.4), local(inlet.z + 1.4)];
  const tex = laneDecalTexture(w, len, {
    stopZ: stop,
    arrows: [local(zIn - dir * 3.5), local(plan.kiosk.z - dir * 4.5), local(zIn + dir * (len - 2.5))].filter((v) => v > 1.8 && v < len - 1.8),
    text: local(zIn - dir * 7.5),
    dir,
    textLabel: 'fibo Collect',
  });
  lib.setLaneDecal(tex);
  const decal = new PlaneGeometry(w - 0.1, len).rotateX(-Math.PI / 2).translate(0, 0.008, (y.zMin + y.zMax) / 2);
  kit.add(decal, 'laneDecal', undefined, { cast: false, receive: true });
  // rejilla de desagüe transversal, pasando la zona de detención
  const drainZ = inlet.z + dir * (veh.l / 2 + 0.8);
  kit.box('grating', w, 0.01, 0.32, 0, 0.004, drainZ, 0, [0, 0, 0], { cast: false });
  kit.box('darkMetal', w, 0.004, 0.4, 0, 0.002, drainZ, 0, [0, 0, 0], { cast: false });
  // bolardos: delante del kiosco y de la pata de la cinta (lado de la planta)
  const B = SITE.bollard;
  const bx = -w / 2 - SITE.curbW - 0.38;
  const bollards: Matrix4[] = [];
  for (const dz of [-0.9, 0.9]) bollards.push(mat4(bx, B.h / 2, plan.kiosk.z + dz));
  const legX = inlet.x + (plan.conveyor.endX - inlet.x) * cfg.parts.conveyor.support_position_ratio.value - ln.x;
  if (legX > bx - 3) for (const dz of [-1, 1]) bollards.push(mat4(Math.min(bx, legX + 0.6), B.h / 2, inlet.z + dz * (plan.conveyor.frameWidth / 2 + 0.45)));
  kit.inst(new CylinderGeometry(B.r, B.r, B.h, 14), 'hazard', bollards);
  // mástiles con banderas fibo, cerca de la entrada (lado exterior del carril)
  const mx = w / 2 + SITE.curbW + 2.2;
  for (const [i, dz] of [[0, 2.2], [1, 4.4]] as const) {
    const z = zIn - dir * dz;
    kit.cyl('galv', 0.045, 0.07, SITE.mastH, mx + i * 1.3, SITE.mastH / 2, z, 'y', 12);
    kit.cyl('galv', 0.09, 0.09, 0.08, mx + i * 1.3, SITE.mastH + 0.04, z, 'y', 12);
    // bandera con ondas suaves (plano subdividido)
    const fw = SITE.flag.w, fh = SITE.flag.h;
    const g = new PlaneGeometry(fw, fh, 12, 2);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const u = (pos.getX(k) + fw / 2) / fw;
      pos.setZ(k, Math.sin(u * 5.5 + i) * 0.08 * u);
      pos.setY(k, pos.getY(k) - u * 0.12);
    }
    g.computeVertexNormals();
    kit.add(g, 'flag', mat4(mx + i * 1.3 + fw / 2 + 0.05, SITE.mastH - fh / 2 - 0.15, z, 0, dir === -1 ? 0 : Math.PI, 0), { cast: true });
  }
  // luminaria sobre la zona de carga
  const px = w / 2 + SITE.curbW + 0.9;
  // al fondo del patio (no tapa la zona de carga desde las vistas)
  const pz = (dir === -1 ? y.zMin : y.zMax) + (dir === -1 ? 3 : -3);
  kit.cyl('galv', 0.07, 0.1, SITE.poleH, px, SITE.poleH / 2, pz, 'y', 12);
  kit.tube('galv', [px, SITE.poleH - 0.2, pz], [px - SITE.armL, SITE.poleH + 0.1, pz], 0.04);
  kit.box('darkMetal', 0.7, 0.12, 0.35, px - SITE.armL - 0.15, SITE.poleH + 0.04, pz, 0.03);
  kit.box('lamp', 0.6, 0.01, 0.28, px - SITE.armL - 0.15, SITE.poleH - 0.025, pz, 0, [0, 0, 0], { cast: false });
  // carteles: altura máxima en la entrada, advertencia antes del kiosco
  const sign = (u0: number, x: number, z: number, h: number) => {
    kit.cyl('galv', 0.035, 0.035, h, x, h / 2, z, 'y', 10);
    const g = new PlaneGeometry(0.62, 0.62);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, u0 + uv.getX(k) * 0.5);
    kit.add(g, 'sign', mat4(x, h + 0.1, z - dir * 0.03, 0, dir === -1 ? 0 : Math.PI, 0));
    kit.box('darkMetal', 0.62, 0.62, 0.02, x, h + 0.1, z - dir * 0.0, 0, [0, 0, 0]);
  };
  sign(0, w / 2 + SITE.curbW + 0.5, zIn - dir * 1.2, 2.1);
  sign(0.5, w / 2 + SITE.curbW + 0.5, plan.kiosk.z - dir * 3.2, 1.8);
  return kit.build('road');
}

/** Cerco perimetral de paneles de malla con postes y portón corredizo abierto; muro de bloques detrás de la planta. */
export function buildYardProps(_cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const y = yardRect(plan);
  const ln = plan.lane;
  const H = SITE.fenceH, P = SITE.fencePanel;
  const gate0 = ln.x - ln.width / 2 - SITE.curbW - SITE.gateExtra, gate1 = ln.x + ln.width / 2 + SITE.curbW + SITE.gateExtra;
  const panels: Matrix4[] = [];
  const posts: Matrix4[] = [];
  const rails: [Vec, Vec][] = [];
  const run = (a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(len / P));
    const ry = Math.atan2(-dz, dx);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const x0 = a[0] + dx * t0, z0 = a[1] + dz * t0, x1 = a[0] + dx * t1, z1 = a[1] + dz * t1;
      panels.push(mat4((x0 + x1) / 2, H / 2 + 0.05, (z0 + z1) / 2, 0, ry, 0, len / n, 1, 1));
      posts.push(mat4(x0, H / 2 + 0.05, z0));
      rails.push([[x0, H, z0], [x1, H, z1]], [[x0, 0.1, z0], [x1, 0.1, z1]]);
    }
    posts.push(mat4(b[0], H / 2 + 0.05, b[1]));
  };
  // lados largos y cortos, con la abertura del carril en los dos extremos
  run([y.xMin, y.zMin], [y.xMin, y.zMax]);
  run([y.xMax, y.zMin], [y.xMax, y.zMax]);
  for (const z of [y.zMin, y.zMax]) { run([y.xMin, z], [gate0, z]); run([gate1, z], [y.xMax, z]); }
  kit.inst(new PlaneGeometry(1, H - 0.1), 'fenceMesh', panels, { cast: false });
  kit.inst(new CylinderGeometry(SITE.fencePost, SITE.fencePost, H + 0.1, 8), 'galv', posts);
  kit.bars('galv', rails, 0.03, true, { cast: false });
  // portones corredizos (abiertos, estacionados sobre el cerco del lado exterior del carril)
  const gw = gate1 - gate0;
  for (const z of [y.zMin, y.zMax]) {
    const off = z === y.zMin ? -0.18 : 0.18;
    const gx = gate1 + gw / 2 + 0.1;
    kit.add(new PlaneGeometry(gw, H - 0.15), 'fenceMesh', mat4(gx, H / 2 + 0.12, z + off), { cast: false });
    kit.bars('galv', [[[gx - gw / 2, 0.15, z + off], [gx + gw / 2, 0.15, z + off]], [[gx - gw / 2, H + 0.05, z + off], [gx + gw / 2, H + 0.05, z + off]], [[gx - gw / 2, 0.15, z + off], [gx - gw / 2, H + 0.05, z + off]], [[gx + gw / 2, 0.15, z + off], [gx + gw / 2, H + 0.05, z + off]]], 0.05);
    for (const wx of [gx - gw / 2 + 0.3, gx + gw / 2 - 0.3]) kit.cyl('rubber', 0.08, 0.08, 0.05, wx, 0.1, z + off, 'z', 12);
  }
  // muro de bloques encastrables detrás de la planta (lado opuesto al carril)
  const Bk = SITE.block;
  const wx = y.xMin + 0.7; // contra el cerco, detrás de la planta
  const blocks: Matrix4[] = [];
  const z0 = y.zMin + 1.5, z1 = y.zMax - 1.5;
  const n = Math.max(2, Math.floor((z1 - z0) / Bk.l));
  for (let r = 0; r < Bk.rows; r++) {
    const shift = r % 2 ? Bk.l / 2 : 0;
    for (let i = 0; i < n - (r % 2 ? 1 : 0); i++) blocks.push(mat4(wx, Bk.h * (r + 0.5), z0 + shift + Bk.l * (i + 0.5)));
  }
  kit.inst(kit.rboxGeom(Bk.d, Bk.h - 0.01, Bk.l - 0.015, 0.03), 'block', blocks);
  // tetones de encastre en la fila superior
  const knobs: Matrix4[] = [];
  for (let i = 0; i < n; i++) for (const dz of [-Bk.l / 4, Bk.l / 4]) knobs.push(mat4(wx, Bk.h * Bk.rows + 0.04, z0 + Bk.l * (i + 0.5) + dz));
  kit.inst(new CylinderGeometry(0.16, 0.18, 0.08, 14), 'block', knobs, { cast: false });
  return kit.build('yard-props');
}

/** Fondo lejano simple: naves industriales y línea de árboles (cortan el horizonte). */
export function buildFar(plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const cx = (plan.content.xMin + plan.content.xMax) / 2, cz = (plan.content.zMin + plan.content.zMax) / 2;
  const laneX = plan.lane.x;
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // naves: caja + techo a dos aguas
  const sheds: [number, number, number, number, number][] = [[-70, -40, 28, 9, 46], [-85, 35, 36, 11, 52], [75, -60, 30, 8, 40], [95, 50, 42, 12, 60], [-40, 110, 26, 8, 34]];
  for (const [sx, sz, w, h, l] of sheds) {
    const x = cx + sx, z = cz + sz;
    if (Math.abs(x - laneX) < 24) continue;
    kit.box('shed', w, h, l, x, h / 2, z, 0, [0, 0, 0], { cast: false, receive: false });
    const roof = new BufferGeometry();
    const rh = w * 0.12;
    const v = [
      -w / 2, 0, -l / 2, 0, rh, -l / 2, 0, rh, l / 2, -w / 2, 0, -l / 2, 0, rh, l / 2, -w / 2, 0, l / 2,
      w / 2, 0, -l / 2, w / 2, 0, l / 2, 0, rh, l / 2, w / 2, 0, -l / 2, 0, rh, l / 2, 0, rh, -l / 2,
      -w / 2, 0, -l / 2, w / 2, 0, -l / 2, 0, rh, -l / 2, -w / 2, 0, l / 2, 0, rh, l / 2, w / 2, 0, l / 2,
    ];
    roof.setAttribute('position', new Float32BufferAttribute(v, 3));
    roof.setAttribute('uv', new Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
    roof.computeVertexNormals();
    kit.add(roof, 'shedRoof', mat4(x, h, z), { cast: false, receive: false });
  }
  // árboles: copas facetadas + tronco, en un anillo irregular
  const crowns: Matrix4[] = [], trunks: Matrix4[] = [], pines: Matrix4[] = [];
  for (let i = 0; i < 150; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 120 + rnd() * 70;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x - laneX) < 14) continue;
    const s = 0.8 + rnd() * 0.7;
    if (rnd() < 0.3) pines.push(mat4(x, 6 * s, z, 0, rnd() * 6, 0, 3 * s, 12 * s, 3 * s));
    else {
      crowns.push(mat4(x, 7 * s, z, 0, rnd() * 6, 0, 4.2 * s, 3.8 * s, 4.2 * s));
      trunks.push(mat4(x, 2.5 * s, z, 0, 0, 0, s, 5 * s, s));
    }
  }
  kit.inst(new IcosahedronGeometry(1, 1), 'foliage', crowns, { cast: false, receive: false });
  kit.inst(new ConeGeometry(1, 1, 7), 'foliage', pines, { cast: false, receive: false });
  kit.inst(new CylinderGeometry(0.25, 0.32, 1, 6), 'bark', trunks, { cast: false, receive: false });
  return kit.build('far');
}
