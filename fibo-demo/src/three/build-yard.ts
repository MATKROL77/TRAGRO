// Predio realista (escena "Site"): patio de hormigón, calle drive-thru que entra y sale del predio,
// cordones, pintura gastada, rejilla, cerco de malla con portones, muro de bloques, mástiles con banderas,
// luminaria, carteles, bolardos y fondo lejano (naves y árboles). Medidas de escena: supuestos (NOTAS.md).
import { BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, PlaneGeometry, Quaternion, Vector3 } from 'three';
import type { FiboConfig } from '../config/types';
import { Kit, mat4, placeModel, type Vec } from './kit';
import type { Models } from './env-assets';
import type { MaterialLib } from './materials';
import type { Box2, Plan } from './plan';
import type { TierSettings } from './quality';
import { grimeTexture, laneDecalTexture, laneSurfaceTexture } from './textures';

/** Medidas del predio (escena, no producto). */
/** Carpeta del carril: espesor real sobre la losa/lote (el camión y lo que apoya en el carril suben esto). */
export const LANE_TOP = 0.045;
const LANE_RAMP = 1.0;

/** Carril como UNA malla: tapa con rampas de 1 m en los extremos y laterales; UV 0–1 (v = 1 en zMin). */
function laneSlabGeometry(w: number, z0: number, z1: number): BufferGeometry {
  const zs = [z0 - LANE_RAMP, z0, z1, z1 + LANE_RAMP], ys = [0.002, LANE_TOP, LANE_TOP, 0.002];
  const len = z1 - z0;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const v = (z: number) => 1 - Math.min(1, Math.max(0, (z - z0) / len));
  // tapa
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    pos.push(sx * w / 2, ys[i], zs[i]);
    const slope = i === 0 ? -1 : i === 3 ? 1 : 0;
    const n = new Vector3(0, LANE_RAMP, slope * (LANE_TOP - 0.002)).normalize();
    nor.push(n.x, n.y, n.z); uv.push(sx < 0 ? 0 : 1, v(zs[i]));
  }
  for (let i = 0; i < 3; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  // laterales
  for (const sx of [-1, 1]) {
    const b = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(sx * w / 2, ys[i], zs[i], sx * w / 2, 0, zs[i]); for (let k = 0; k < 2; k++) { nor.push(sx, 0, 0); uv.push(sx < 0 ? 0 : 1, v(zs[i])); } }
    for (let i = 0; i < 3; i++) { const a = b + i * 2; if (sx > 0) idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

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

/**
 * Losa de hormigón de la planta (la losa del plan, con margen), apoyada sobre el pavimento de la foto.
 * El borde se funde con el piso (alfa en los últimos 0,6 m): sin escalón de color.
 */
export function buildYard(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings) {
  const kit = new Kit(lib, tier);
  const p = plan.pad, m = 1.2;
  const w = p.xMax - p.xMin + 2 * m, d = p.zMax - p.zMin + 2 * m;
  const top = new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((p.xMin + p.xMax) / 2, 0.004, (p.zMin + p.zMax) / 2);
  // uv2 0–1 para el alfa del borde (el material lo lee de uv con transform; ver materials.yard)
  metersUV(top);
  kit.add(top, 'yard', undefined, { cast: false, receive: true });
  lib.yardBounds.value.set(p.xMin - m, p.zMin - m, p.xMax + m, p.zMax + m);
  // playón de asfalto alrededor (se funde con el piso de la foto entre 30 y 50 m del centro del predio)
  const yr = yardRect(plan);
  const cx = (yr.xMin + yr.xMax) / 2, cz = (yr.zMin + yr.zMax) / 2;
  const lot = new PlaneGeometry(110, 110).rotateX(-Math.PI / 2).translate(cx, -0.008, cz);
  metersUV(lot);
  kit.add(lot, 'lot', undefined, { cast: false, receive: true });
  lib.lotFade.value.set(cx, cz, 26, 46);
  // campo hasta el horizonte: el cielo de fondo está en el infinito, así que todo lo que queda debajo del horizonte
  // es 3D (escala real); la bruma lo lleva al tono del horizonte y el borde se funde con la franja de la foto
  const field = new CircleGeometry(2600, 96).rotateX(-Math.PI / 2).translate(cx, -0.03, cz);
  metersUV(field);
  kit.add(field, 'field', undefined, { cast: false, receive: true });
  lib.fieldFade.value.set(cx, cz, 1300, 2550);
  // junta de dilatación oscura en el encuentro losa / asfalto
  {
    const x0 = p.xMin - m, x1 = p.xMax + m, z0 = p.zMin - m, z1 = p.zMax + m;
    const j: [number, number, number, number][] = [[(x0 + x1) / 2, z0, x1 - x0, 0.05], [(x0 + x1) / 2, z1, x1 - x0, 0.05], [x0, (z0 + z1) / 2, 0.05, z1 - z0], [x1, (z0 + z1) / 2, 0.05, z1 - z0]];
    for (const [jx, jz, jw, jd] of j) kit.add(new PlaneGeometry(jw, jd).rotateX(-Math.PI / 2).translate(jx, 0.012, jz), 'darkMetal', undefined, { cast: false, receive: true });
  }
  // manchas de áridos junto a las tolvas
  {
    // (sin zona mojada junto al tanque: se leía como sombra difusa; pedido del usuario)
    const pb = plan.plantBox;
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6;
      spots.push([pb.xMin + (pb.xMax - pb.xMin) * u, i % 2 ? pb.zMin - 0.5 : pb.zMax + 0.5, 1.2 + (i % 3) * 0.5]);
    }
    for (const [sx, sz, s] of spots) kit.add(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 'sandStain', mat4(sx, 0.018, sz, 0, sx * 1.7, 0, s * 1.6, 1, s), { cast: false, receive: true });
  }
  void cfg;
  const g = kit.build('yard');
  // orden de los transparentes: campo, playón, losa
  for (const o of g.children) {
    if (o.name === 'yard:field') { o.renderOrder = -8; o.userData.noAO = true; }
    if (o.name === 'yard:lot') o.renderOrder = -7;
  }
  return g;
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
  // Sobre el pavimento de la foto: cordones y líneas de borde solo dentro del predio (la calle es la foto).
  const len0 = y.zMax - y.zMin;
  for (const sx of [-1, 1]) {
    kit.box('curb', SITE.curbW, SITE.curbH + 0.02, len0, sx * (w / 2 + SITE.curbW / 2), SITE.curbH / 2 - 0.01, zc, 0.02, [0, 0, 0], { cast: true });
  }
  void L; void th;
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
  // UNA sola malla con espesor (carpeta de 4,5 cm + rampas): pintura, líneas, huellas y derrame horneados en su
  // textura. Nada de planos apilados a milímetros (pelea de profundidad a la distancia).
  const grimeT = grimeTexture(w, len, local(inlet.z));
  lib.setLaneSurface(laneSurfaceTexture(tex, grimeT, w, len, cfg.visual_details.site.lane_marking_width));
  tex.dispose(); grimeT.dispose();
  kit.add(laneSlabGeometry(w, y.zMin, y.zMax), 'laneSurface', undefined, { cast: false, receive: true });
  // rejilla de desagüe transversal, pasando la zona de detención; termina antes de los cordones (V-008)
  const drainZ = inlet.z + dir * (veh.l / 2 + 0.8);
  kit.box('grating', w - 0.3, 0.012, 0.32, 0, LANE_TOP + 0.002, drainZ, 0, [0, 0, 0], { cast: false });
  kit.box('darkMetal', w - 0.22, 0.012, 0.4, 0, LANE_TOP - 0.002, drainZ, 0, [0, 0, 0], { cast: false });
  // bolardos: delante del kiosco y de la pata de la cinta (lado de la planta)
  const B = SITE.bollard;
  const bx = -w / 2 - SITE.curbW - 0.38;
  const bollards: Matrix4[] = [];
  for (const dz of [-0.9, 0.9]) bollards.push(mat4(bx, B.h / 2, plan.kiosk.z + dz));
  const legX = inlet.x + (plan.conveyor.endX - inlet.x) * cfg.parts.conveyor.support_position_ratio.value - ln.x;
  // con la cinta pivotante los caballetes barren el piso: sin bolardos en su recorrido
  if (!plan.conveyor.pivot && legX > bx - 3) for (const dz of [-1, 1]) bollards.push(mat4(Math.min(bx + 0.3, legX + 0.9), B.h / 2, inlet.z + dz * (plan.conveyor.frameWidth / 2 + 0.45)));
  // cinta pivotante: ningún bolardo dentro del arco que barre la cinta (radio ≈ largo en planta, entre el punto 1 y el 2)
  const cv = plan.conveyor;
  const swept = (m: Matrix4) => {
    if (!cv.pivot || Math.abs(cv.pivotAngle) < 0.02) return false;
    const p = new Vector3().setFromMatrixPosition(m);
    const dx = p.x + ln.x - cv.inlet.x, dz = p.z - cv.inlet.z;
    const r = Math.hypot(dx, dz), a = Math.atan2(-dz, dx);
    const a0 = Math.min(0, cv.pivotAngle) - 0.2, a1 = Math.max(0, cv.pivotAngle) + 0.2;
    return r < cv.planLength + 1.6 && a > a0 && a < a1;
  };
  kit.inst(new CylinderGeometry(B.r, B.r, B.h, 14), 'hazard', bollards.filter((m) => !swept(m)));
  // carteles: altura máxima en la entrada, advertencia antes del kiosco
  const sign = (u0: number, x: number, z: number, h: number) => {
    kit.cyl('galv', 0.035, 0.035, h, x, h / 2, z, 'y', 10);
    const g = new PlaneGeometry(0.62, 0.62);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, u0 + uv.getX(k) * 0.5);
    kit.add(g, 'sign', mat4(x, h + 0.1, z - dir * 0.03, 0, dir === -1 ? 0 : Math.PI, 0));
    kit.box('darkMetal', 0.62, 0.62, 0.02, x, h + 0.1, z - dir * 0.0, 0, [0, 0, 0]);
  };
  // V-005: por fuera de las barreras New Jersey de la entrada (centradas a w/2 + cordón + 0,6, ver buildYardProps)
  sign(0, w / 2 + SITE.curbW + 1.3, zIn - dir * 1.2, 2.1);
  sign(0.5, w / 2 + SITE.curbW + 0.5, plan.kiosk.z - dir * 3.2, 1.8);
  return kit.build('road');
}

/** Cerco perimetral de paneles de malla con postes y portón corredizo abierto; muro de bloques detrás de la planta. */
export function buildYardProps(_cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings, models?: Models | null) {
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
  // Cerco de paneles rígidos electrosoldados (tipo 2D, como el de la foto hero), pintado antracita como los postes
  // (V-015: galvanizado reflejaba el suelo y se leía marrón): alambres verticales cada 0,2 m,
  // alambres horizontales dobles cada 0,2 m, postes rectangulares oscuros. Geometría instanciada (una sola
  // llamada para todos los alambres): se lee a cualquier distancia, sin texturas con alfa. Medidas: supuesto.
  void panels; void rails;
  const wires: Matrix4[] = [], dark: Matrix4[] = [];
  const unit = new Matrix4(), rot = new Matrix4(), loc = new Matrix4(), q = new Quaternion();
  const panel = (x0: number, z0: number, x1: number, z1: number, y0: number, h: number, out = 0) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    rot.makeRotationY(ry).setPosition((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const nV = Math.max(2, Math.round(len / 0.2));
    for (let k = 0; k <= nV; k++) {
      const u = -len / 2 + 0.02 + ((len - 0.04) * k) / nV;
      loc.compose(new Vector3(u, y0 + h / 2, out), q.identity(), new Vector3(0.005, h, 0.005));
      wires.push(unit.multiplyMatrices(rot, loc).clone());
    }
    for (let yy = y0 + 0.05; yy <= y0 + h - 0.02; yy += 0.2) {
      for (const dz of [-0.0045, 0.0045]) {
        loc.compose(new Vector3(0, yy, out + dz), q.identity(), new Vector3(len - 0.02, 0.006, 0.006));
        wires.push(unit.multiplyMatrices(rot, loc).clone());
      }
    }
  };
  const runP = (a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const n = Math.max(1, Math.round(Math.hypot(dx, dz) / P));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      panel(a[0] + dx * t0, a[1] + dz * t0, a[0] + dx * t1, a[1] + dz * t1, 0.06, H - 0.06);
    }
  };
  runP([y.xMin, y.zMin], [y.xMin, y.zMax]);
  runP([y.xMax, y.zMin], [y.xMax, y.zMax]);
  for (const z of [y.zMin, y.zMax]) { runP([y.xMin, z], [gate0, z]); runP([gate1, z], [y.xMax, z]); }
  for (const m of posts) {
    const pos = new Vector3().setFromMatrixPosition(m);
    dark.push(mat4(pos.x, (H + 0.1) / 2, pos.z, 0, 0, 0, 0.06, H + 0.1, 0.06));
    dark.push(mat4(pos.x, 0.04, pos.z, 0, 0, 0, 0.16, 0.08, 0.16)); // base
  }
  const box = new BoxGeometry(1, 1, 1);
  kit.inst(box, 'darkMetal', wires, { cast: tier.tier !== 'low', name: 'fence:wires' });
  kit.inst(box.clone(), 'darkMetal', dark, { name: 'fence:posts' });
  void models;
  // portones corredizos (abiertos, estacionados sobre el cerco del lado exterior del carril)
  const gw = gate1 - gate0;
  for (const z of [y.zMin, y.zMax]) {
    const off = z === y.zMin ? -0.18 : 0.18;
    const gx = gate1 + gw / 2 + 0.1;
    panel(gx - gw / 2, z + off, gx + gw / 2, z + off, 0.15, H - 0.12);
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
      // dos caras: la de atrás es la misma tela con el orden de los triángulos invertido y la u espejada,
      // así el logo se lee bien desde los dos lados
      const g2 = g.clone();
      const idx = g2.index!;
      for (let k = 0; k < idx.count; k += 3) { const t = idx.getX(k + 1); idx.setX(k + 1, idx.getX(k + 2)); idx.setX(k + 2, t); }
      const nb = g2.attributes.normal, uvb = g2.attributes.uv;
      for (let k = 0; k < nb.count; k++) { nb.setXYZ(k, -nb.getX(k), -nb.getY(k), -nb.getZ(k)); uvb.setX(k, 1 - uvb.getX(k)); }
      const fm = mat4(mxx - fw / 2 - 0.05, SITE.mastH - fh / 2 - 0.15, z, 0, dirF > 0 ? Math.PI : 0, 0);
      kit.add(g, 'flag', fm.clone(), { cast: true });
      kit.add(g2, 'flag', fm, { cast: false });
    }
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
  if (models) {
    // Utilería CC0 (Poly Haven): barreras New Jersey que encauzan la entrada, neumáticos viejos en una esquina,
    // tablero eléctrico, cámara de seguridad en la luminaria, tambores junto al muro, cajones y bolsas de cemento.
    const zIn = ln.dir === -1 ? y.zMax : y.zMin, out = ln.dir === -1 ? 1 : -1;
    const bars: Matrix4[] = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) bars.push(mat4(ln.x + sx * (ln.width / 2 + SITE.curbW + 0.6), 0, zIn + out * (1.6 + i * 1.62), 0, Math.PI / 2, 0));
    if (models.road_barrier) placeModel(kit, models.road_barrier, bars);
    if (models.tyre) {
      const t: Matrix4[] = [];
      const tx = y.xMin + 1.3, tz = y.zMin + 1.4;
      for (let k = 0; k < 4; k++) t.push(mat4(tx, 0.3 + k * 0.17, tz, Math.PI / 2, 0, k * 0.7, 1, 1, 1));
      t.push(mat4(tx + 0.75, 0.3, tz + 0.1, 0, 0.6, 0.1));
      t.push(mat4(tx + 0.2, 0.3, tz + 0.75, 0, -0.9, 0.08));
      placeModel(kit, models.tyre, t.map((m) => m.multiply(new Matrix4().makeTranslation(0, -0.3, 0))));
    }
    if (models.utility_box) placeModel(kit, models.utility_box, [mat4(y.xMin + 0.9, 0, y.zMax - 2.2, 0, Math.PI / 2, 0)]);
    if (models.security_camera) placeModel(kit, models.security_camera, [mat4(y.xMin + 0.95, 0.5 + SITE.poleH - 1.2, y.zMax - 0.95, 0, -Math.PI * 0.75, 0)]);
    if (models.barrel) placeModel(kit, models.barrel, [mat4(y.xMin + 1.7, 0, y.zMin + 3.2, 0, 0.3, 0), mat4(y.xMin + 1.75, 0, y.zMin + 3.8, 0, 1.1, 0), mat4(y.xMin + 2.25, 0, y.zMin + 3.5, 0, 2.0, 0)]);
    if (models.crate) {
      const c: Matrix4[] = [];
      for (let k = 0; k < 3; k++) c.push(mat4(y.xMin + 1.7, k * 0.25, y.zMax - 4.0, 0, 0.1 * k, 0));
      c.push(mat4(y.xMin + 2.3, 0, y.zMax - 4.1, 0, 0.4, 0));
      placeModel(kit, models.crate, c);
    }
    if (models.cement_bag) {
      const b: Matrix4[] = [];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) b.push(mat4(y.xMin + 1.6 + k * 0.48, r * 0.18, y.zMax - 5.4, 0, (r % 2) * 0.08, 0));
      placeModel(kit, models.cement_bag, b);
    }
  }
  const props = kit.build('yard-props');
  props.traverse((o) => { if ((o as { material?: { alphaTest?: number } }).material?.alphaTest) o.userData.noAO = true; });
  return props;
}

