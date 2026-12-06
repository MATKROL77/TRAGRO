// Predio realista (escena "Site"): patio de hormigón, calle drive-thru que entra y sale del predio,
// cordones, pintura gastada, rejilla, cerco de malla con portones, muro de bloques, mástiles con banderas,
// luminaria, carteles, bolardos y fondo lejano (naves y árboles). Medidas de escena: supuestos (NOTAS.md).
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, PlaneGeometry } from 'three';
import type { FiboConfig } from '../config/types';
import { Kit, mat4, type Vec } from './kit';
import type { MaterialLib } from './materials';
import type { Box2, Plan } from './plan';
import type { TierSettings } from './quality';
import { grimeTexture, laneDecalTexture } from './textures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
  const g = new PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2);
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
    // En low el texto se escalona a la distancia: solo flechas y zona de detención.
    textLabel: tier.tier === 'low' ? '' : 'fibo Collect',
  });
  lib.setLaneDecal(tex);
  const decal = new PlaneGeometry(w - 0.1, len).rotateX(-Math.PI / 2).translate(0, 0.008, (y.zMin + y.zMax) / 2);
  kit.add(decal, 'laneDecal', undefined, { cast: false, receive: true });
  // huellas de neumáticos y derrame bajo la descarga
  lib.setGrime(grimeTexture(w, len, local(inlet.z)));
  const grime = new PlaneGeometry(w - 0.1, len).rotateX(-Math.PI / 2).translate(0, 0.006, (y.zMin + y.zMax) / 2);
  kit.add(grime, 'grime', undefined, { cast: false, receive: true });
  // franjas de pasto seco junto a los cordones, afuera del patio
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const z0 = sz < 0 ? zc - L : y.zMax, z1 = sz < 0 ? y.zMin : zc + L;
    const strip = new PlaneGeometry(2.2, z1 - z0).rotateX(-Math.PI / 2).translate(sx * (w / 2 + SITE.curbW + 1.3), -th + 0.01, (z0 + z1) / 2);
    kit.add(strip, 'dryGrass', undefined, { cast: false, receive: true });
  }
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
  // mástiles con banderas fibo, uno a cada lado del portón de +Z (las vistas miran desde −Z: no tapan la planta)
  {
    const dirF = 1;
    for (const [i, mxx0] of [[0, gate0 - 1.1], [1, gate1 + 1.1]] as const) {
      const mxx = mxx0, z = y.zMax - 1.2;
      kit.cyl('galv', 0.045, 0.07, SITE.mastH, mxx, SITE.mastH / 2, z, 'y', 12);
      kit.cyl('galv', 0.09, 0.09, 0.08, mxx, SITE.mastH + 0.04, z, 'y', 12);
      kit.boxOn('curb', 0.5, 0.25, 0.5, mxx, 0, z, 0.02);
      const fw = SITE.flag.w, fh = SITE.flag.h;
      const g = new PlaneGeometry(fw, fh, 12, 2);
      const pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const u = (pos.getX(k) + fw / 2) / fw;
        pos.setZ(k, Math.sin(u * 5.5 + i) * 0.08 * u);
        pos.setY(k, pos.getY(k) - u * 0.12);
      }
      g.computeVertexNormals();
      // la tela flamea hacia −x (hacia la planta), de cara a las vistas
      kit.add(g, 'flag', mat4(mxx - fw / 2 - 0.05, SITE.mastH - fh / 2 - 0.15, z, 0, dirF > 0 ? Math.PI : 0, 0), { cast: true });
    }
  }
  // franja seca al pie del cerco (afuera) y matas de pasto (high)
  const th = _cfg.parts.site.pad_thickness.value;
  const fx = (y.xMin + y.xMax) / 2, fz = (y.zMin + y.zMax) / 2, W = y.xMax - y.xMin, D = y.zMax - y.zMin;
  for (const [cx, cz, len, rot] of [[y.xMin - 0.9, fz, D + 3.6, 0], [y.xMax + 0.9, fz, D + 3.6, 0], [fx, y.zMin - 0.9, W, Math.PI / 2], [fx, y.zMax - 0, W, Math.PI / 2]] as const) {
    const g = new PlaneGeometry(1.8, len).rotateX(-Math.PI / 2).rotateY(rot).translate(cx, -th + 0.012, cz + (rot && cz > fz ? 0.9 : 0));
    kit.add(g, 'dryGrass', undefined, { cast: false, receive: true });
  }
  if (tier.tier === 'high') {
    let seed = 99;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const tufts: Matrix4[] = [];
    for (let i = 0; i < 520; i++) {
      // anillo de 0 a 14 m alrededor del cerco, fuera del patio y lejos de la calle
      const side = Math.floor(rnd() * 4), d = 0.3 + rnd() ** 1.6 * 14, t = rnd();
      let x = 0, z = 0;
      if (side === 0) { x = y.xMin - d; z = y.zMin - 3 + t * (D + 6); }
      else if (side === 1) { x = y.xMax + d; z = y.zMin - 3 + t * (D + 6); }
      else if (side === 2) { z = y.zMin - d; x = y.xMin - 3 + t * (W + 6); }
      else { z = y.zMax + d; x = y.xMin - 3 + t * (W + 6); }
      if (Math.abs(x - ln.x) < ln.width / 2 + 1) continue;
      const sc = 0.22 + rnd() * 0.25;
      tufts.push(mat4(x, -th + sc * 0.5, z, 0, rnd() * Math.PI, 0, sc * 1.3, sc, sc * 1.3));
    }
    const cross = mergeGeometries([new PlaneGeometry(1, 1), new PlaneGeometry(1, 1).rotateY(Math.PI / 2)]);
    for (let k = 0; k < cross.attributes.normal.count; k++) cross.attributes.normal.setXYZ(k, 0, 1, 0);
    kit.inst(cross, 'tuft', tufts, { cast: false, receive: false });
  }
  // luminaria en la esquina trasera del patio: base de hormigón, columna y 2 proyectores LED hacia el patio
  {
    const px = y.xMin + 0.8, pz = y.zMax - 0.8;
    kit.boxOn('curb', 0.7, 0.5, 0.7, px, 0, pz, 0.03);
    kit.cyl('galv', 0.08, 0.12, SITE.poleH, px, 0.5 + SITE.poleH / 2, pz, 'y', 14);
    const hy = 0.5 + SITE.poleH;
    kit.box('galv', 0.9, 0.06, 0.08, px, hy - 0.1, pz, 0.01, [0, Math.PI / 4, 0]);
    const toCenter = Math.atan2((y.xMin + y.xMax) / 2 - px, (y.zMin + y.zMax) / 2 - pz);
    for (const off of [-0.32, 0.32]) {
      const hx = px + Math.cos(Math.PI / 4) * off, hz = pz - Math.sin(Math.PI / 4) * off;
      kit.box('darkMetal', 0.5, 0.36, 0.1, hx, hy - 0.32, hz, 0.02, [-0.5, toCenter, 0]);
      kit.box('lamp', 0.42, 0.28, 0.01, hx + Math.sin(toCenter) * 0.06, hy - 0.34, hz + Math.cos(toCenter) * 0.06, 0, [-0.5, toCenter, 0], { cast: false });
    }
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
  const props = kit.build('yard-props');
  props.traverse((o) => { if ((o as { material?: { alphaTest?: number } }).material?.alphaTest) o.userData.noAO = true; });
  return props;
}

/** Caja con UV en metros por cara (para la chapa acanalada). */
function meterBox(w: number, h: number, l: number): BufferGeometry {
  const g = new BoxGeometry(w, h, l);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i));
    uv.setXY(i, ax > 0.5 ? p.getZ(i) : az > 0.5 ? p.getX(i) : p.getX(i), ax > 0.5 || az > 0.5 ? p.getY(i) : p.getZ(i));
  }
  return g;
}

/** Árbol/arbusto de planos cruzados con una celda del atlas de follaje (normales hacia arriba: luz pareja). */
function crossTree(cell: number, w: number, h: number, vTop = 1): BufferGeometry {
  const planes = [0, Math.PI / 3, (2 * Math.PI) / 3].map((ry) => new PlaneGeometry(w, h).rotateY(ry).translate(0, h / 2, 0));
  const g = mergeGeometries(planes);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell + uv.getX(i)) / 4, uv.getY(i) * vTop);
  for (let i = 0; i < g.attributes.normal.count; i++) g.attributes.normal.setXYZ(i, 0.15, 1, 0.1);
  g.attributes.normal.needsUpdate = true;
  return g;
}

/** Fondo lejano: naves de chapa acanalada con portón y canaleta, árboles de varias especies y una línea de arbustos. */
export function buildFar(plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const cx = (plan.content.xMin + plan.content.xMax) / 2, cz = (plan.content.zMin + plan.content.zMax) / 2;
  const laneX = plan.lane.x;
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // lejos (170–230 m) para quedar bajo la línea del horizonte, no detrás de la planta en primer plano
  const sheds: [number, number, number, number, number][] = [[-190, -60, 28, 8, 44], [-170, 120, 36, 10, 52], [150, -170, 30, 8, 40], [-60, 210, 26, 7, 34], [200, 90, 34, 9, 48]];
  for (const [sx, sz, w, h, l] of sheds) {
    const x = cx + sx, z = cz + sz;
    if (Math.abs(x - laneX) < 24) continue;
    kit.add(meterBox(w, h, l), 'shed', mat4(x, h / 2, z), { cast: false, receive: false });
    const roof = new BufferGeometry();
    const rh = w * 0.1, o = 0.4;
    const v = [
      -w / 2 - o, 0, -l / 2 - o, 0, rh, -l / 2 - o, 0, rh, l / 2 + o, -w / 2 - o, 0, -l / 2 - o, 0, rh, l / 2 + o, -w / 2 - o, 0, l / 2 + o,
      w / 2 + o, 0, -l / 2 - o, w / 2 + o, 0, l / 2 + o, 0, rh, l / 2 + o, w / 2 + o, 0, -l / 2 - o, 0, rh, l / 2 + o, 0, rh, -l / 2 - o,
    ];
    roof.setAttribute('position', new Float32BufferAttribute(v, 3));
    roof.setAttribute('uv', new Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
    roof.computeVertexNormals();
    kit.add(roof, 'shedRoof', mat4(x, h, z), { cast: false, receive: false });
    // frontón (cierra el triángulo del techo)
    for (const s of [-1, 1]) {
      const gab = new BufferGeometry();
      gab.setAttribute('position', new Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, rh, 0], 3));
      gab.setAttribute('uv', new Float32BufferAttribute([0, 0, w, 0, w / 2, rh], 2));
      gab.computeVertexNormals();
      kit.add(gab, 'shed', mat4(x, h, z + s * l / 2, 0, s > 0 ? 0 : Math.PI, 0), { cast: false, receive: false });
    }
    // portón seccional y canaletas
    const face = x < cx ? 1 : -1;
    kit.box('shedRoof', 0.08, h * 0.6, Math.min(6, l * 0.2), x + face * (w / 2 + 0.03), h * 0.3, z, 0, [0, 0, 0], { cast: false, receive: false });
    for (const s of [-1, 1]) kit.tube('galv', [x + s * (w / 2 + 0.45), h - 0.05, z - l / 2], [x + s * (w / 2 + 0.45), h - 0.05, z + l / 2], 0.09, 6, { cast: false, receive: false });
  }
  // árboles: 3 especies, alturas variadas, en un anillo irregular; arbustos más cerca
  const species = [
    { geo: crossTree(0, 1, 1), m: [] as Matrix4[], w: 8, h: 11 },
    { geo: crossTree(1, 1, 1), m: [] as Matrix4[], w: 4.5, h: 15 },
    { geo: crossTree(2, 1, 1), m: [] as Matrix4[], w: 5.5, h: 12 },
  ];
  for (let i = 0; i < 170; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 110 + rnd() * 90;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x - laneX) < 12) continue;
    const sp = species[rnd() < 0.5 ? 0 : rnd() < 0.5 ? 1 : 2];
    const s = 0.7 + rnd() * 0.6;
    sp.m.push(mat4(x, 0, z, 0, rnd() * Math.PI, 0, sp.w * s, sp.h * s, sp.w * s));
  }
  const shrubs: Matrix4[] = [];
  for (let i = 0; i < 120; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 55 + rnd() * 25;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x - laneX) < 9) continue;
    const s = 0.8 + rnd() * 0.8;
    shrubs.push(mat4(x, -0.2, z, 0, rnd() * Math.PI, 0, 3.2 * s, 2.4 * s, 3.2 * s));
  }
  for (const sp of species) kit.inst(sp.geo, 'tree', sp.m, { cast: false, receive: false });
  kit.inst(crossTree(3, 1, 1, 0.5), 'tree', shrubs, { cast: false, receive: false });
  const far = kit.build('far');
  far.traverse((o) => { if ((o as { material?: { alphaTest?: number } }).material?.alphaTest) o.userData.noAO = true; });
  return far;
}
