// Cinta de descarga, según las fotos oficiales de fibo Collect: bastidor de perfil galvanizado delgado, banda negra
// en artesa sobre ternas de rodillos, tolva de recepción con faldones bajo la compuerta del mezclador, cabezal
// compacto con tambor motriz y capota negra, manga vertical de descarga y caballetes en "A".
// La cinta gira alrededor del inicio; apoyos y manga se recalculan sin asignaciones en cada frame del tween.
import { BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Quaternion, RingGeometry, Vector3, type Material, type Matrix4, type Object3D } from 'three';
import type { FiboConfig } from '../config/types';
import { LANE_TOP } from './build-yard';
import { Kit, mat4, metricBoxUV } from './kit';
import type { MaterialLib } from './materials';
import type { ConveyorPlan } from './plan';
import type { TierSettings } from './quality';

const UP = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _q = new Quaternion();

/** Lleva una barra unitaria (eje Y, alto 1) de a hasta b. */
function seg(mesh: Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  _a.set(ax, ay, az);
  _b.set(bx, by, bz);
  _d.subVectors(_b, _a);
  const len = _d.length();
  mesh.position.addVectors(_a, _b).multiplyScalar(0.5);
  _q.setFromUnitVectors(UP, _d.divideScalar(len || 1));
  mesh.quaternion.copy(_q);
  mesh.scale.set(1, len, 1);
}

export interface ConveyorRig {
  root: Group;
  setAngle(angle: number): void;
  /** Ángulo actual (para el tween). */
  angle: number;
  beltLength: number;
  /**
   * Puntos de anclaje en coordenadas de la escena para el ángulo actual (también en `root.userData.anchors`):
   * `tail` cola de la banda (bajo la compuerta del mezclador), `head` fin de la banda sobre el tambor motriz,
   * `sockTop` eje de la manga en su boca superior, `sockBottom` boca inferior de la manga.
   */
  anchors(): ConveyorAnchors;
  /**
   * Cinta pivotante: gira la cinta real (con caballetes, cabezal y manga) alrededor de su cola, de la posición 1
   * (t = 0) a la 2 (t = 1). Sin la opción no hace nada. Por defecto queda en 0.
   */
  setPivot(t: number): void;
  /** Valor actual de setPivot (0–1). */
  pivot: number;
}

export interface ConveyorAnchors { tail: [number, number, number]; head: [number, number, number]; sockTop: [number, number, number]; sockBottom: [number, number, number]; sockRadius: number; beltMaterial: Material }

/** Medidas de la cinta que no publica fibo (supuestos visuales tomados de las fotos, ver NOTAS.md). */
const D = {
  frameDepth: 0.24, // alto del larguero
  troughDeg: 25,
  idlerR: 0.045,
  hoodR: 0.31,
  sockR: 0.25, // manga de descarga: Ø 0,5 m
  sockMax: 1.0, // largo máximo de la manga
  sockClear: 1.5, // la boca de la manga no baja de esta altura (pasa el vehículo con la caja)
  hopperTop: 0.26, // boca de la tolva de recepción sobre la línea de la banda
};

/** Banda en artesa: plana sobre los tambores y acanalada entre ternas. Cara superior e inferior. */
function beltGeometry(L: number, bw: number, th: number, rep: number): BufferGeometry {
  const t = (D.troughDeg * Math.PI) / 180;
  const c = bw * 0.22, w = bw * 0.28;
  const trough: [number, number][] = [[-c - w * Math.cos(t), w * Math.sin(t)], [-c, 0], [c, 0], [c + w * Math.cos(t), w * Math.sin(t)]];
  const flat: [number, number][] = [[-bw / 2, 0], [-c, 0], [c, 0], [bw / 2, 0]];
  const vs = [0, 0.22, 0.78, 1];
  const tr = Math.min(0.7, L * 0.12);
  const stations: [number, [number, number][]][] = [[0, flat], [tr, trough], [L - tr, trough], [L, flat]];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const side of [0, 1]) {
    const base = pos.length / 3;
    for (const [x, cs] of stations) cs.forEach(([z, y], k) => { pos.push(x, y - side * th, z); uv.push((x / L) * rep, vs[k]); });
    for (let i = 0; i < stations.length - 1; i++) for (let k = 0; k < 3; k++) {
      const a = base + i * 4 + k, b = a + 1, c2 = a + 4, d = c2 + 1;
      if (side === 0) idx.push(a, b, c2, b, d, c2); else idx.push(a, c2, b, b, c2, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildConveyor(cfg: FiboConfig, plan: ConveyorPlan, lib: MaterialLib, tier: TierSettings): ConveyorRig {
  const V = cfg.visual_details.conveyor;
  const L = plan.length;
  const fw = plan.frameWidth, bw = plan.beltWidth;
  const FD = D.frameDepth;
  const rd = V.drum_d / 2;
  const kit = new Kit(lib, tier);
  const segs = Math.max(8, Math.round(kit.segs / 2));
  const zs = fw / 2 - 0.02; // eje de los largueros

  // Largueros: perfil C galvanizado (alma + alas hacia afuera), de la cola al cabezal
  const x0 = -rd - 0.16, x1 = L + 0.06, fl = x1 - x0, fx = (x0 + x1) / 2;
  for (const s of [-1, 1]) {
    kit.boxM('galvP', fl, FD + 0.1, 0.012, fx, -FD / 2 + 0.04, s * zs);
    kit.boxM('galvP', fl, 0.012, 0.05, fx, 0.09, s * (zs + 0.025), [0, 0, 0], { cast: false });
    kit.boxM('galvP', fl, 0.012, 0.05, fx, -FD - 0.004, s * (zs + 0.025), [0, 0, 0], { cast: false });
  }
  // rótulo tipográfico en el larguero (en la foto principal va el de fibo intercon; el oficial no está autorizado)
  for (const s of [-1, 1]) {
    const pg = new PlaneGeometry(0.39, 0.3);
    if (s < 0) pg.rotateY(Math.PI);
    kit.add(pg, 'siloLabel', mat4(L * 0.72, -FD / 2 + 0.04, s * (zs + 0.008)), { cast: false });
  }
  // empalmes abulonados de los tramos (cada ~2 m) y travesaños
  const splices: Matrix4[] = [], cross: Matrix4[] = [];
  const nSplice = Math.max(1, Math.round(L / 2));
  for (let i = 1; i < nSplice; i++) for (const s of [-1, 1]) splices.push(mat4((L * i) / nSplice, -FD / 2 - 0.01, s * (zs + 0.008)));
  kit.inst(metricBoxUV(new BoxGeometry(0.18, FD - 0.05, 0.008), 0.18, FD - 0.05, 0.008), 'galvP', splices, { cast: false });

  // Banda en artesa, vueltas sobre los tambores y ramal de retorno
  const rep = L / V.pattern_period / 4;
  kit.add(beltGeometry(L, bw, V.belt_thickness, rep), 'belt', undefined, { cast: true });
  const wrap = (x: number, start: number) => {
    const g = new CylinderGeometry(rd + 0.012, rd + 0.012, bw, segs, 1, true, start, Math.PI).rotateX(Math.PI / 2);
    kit.add(g, 'rubber', mat4(x, -rd - 0.012, 0), { cast: false });
  };
  wrap(L, 0);
  wrap(0, Math.PI);
  kit.box('rubber', L, 0.012, bw * 0.97, L / 2, -2 * rd - 0.018, 0, 0, [0, 0, 0], { cast: false });

  // Ternas de rodillos portantes (más juntas bajo la carga) con su travesaño y soportes de los laterales
  const t = (D.troughDeg * Math.PI) / 180;
  const c = bw * 0.22, w = bw * 0.28, ir = D.idlerR;
  const idlers: Matrix4[] = [], posts: Matrix4[] = [];
  const xsIdler: number[] = [];
  for (let x = 0.32; x < Math.min(1.5, L * 0.2); x += 0.3) xsIdler.push(x);
  const n = Math.max(2, Math.round((L - 2.2) / V.roller_spacing));
  for (let i = 0; i <= n; i++) xsIdler.push(1.7 + ((L - 2.3) * i) / n);
  const wy = (w / 2) * Math.sin(t) - ir * Math.cos(t) - V.belt_thickness;
  const wz = c + (w / 2) * Math.cos(t) + ir * Math.sin(t) * 0.5;
  for (const x of xsIdler) {
    idlers.push(mat4(x, -ir - V.belt_thickness, 0, Math.PI / 2, 0, 0, 1, c * 2 - 0.02, 1));
    idlers.push(mat4(x, wy, wz, Math.PI / 2 - t, 0, 0, 1, w - 0.02, 1));
    idlers.push(mat4(x, wy, -wz, -(Math.PI / 2 - t), 0, 0, 1, w - 0.02, 1));
    cross.push(mat4(x, -0.13, 0));
    for (const s of [-1, 1]) posts.push(mat4(x, -0.04, s * (zs - 0.03)));
  }
  kit.inst(new CylinderGeometry(ir, ir, 1, Math.max(8, Math.round(kit.segs / 3))), 'steel', idlers, { cast: false });
  kit.inst(new BoxGeometry(0.04, 0.04, fw - 0.05), 'galvP', cross, { cast: false });
  kit.inst(new BoxGeometry(0.09, 0.2, 0.05), 'galvP', posts, { cast: false });
  // rodillos de retorno colgados de los largueros
  const ret: Matrix4[] = [], hangers: Matrix4[] = [];
  const nr = Math.max(2, Math.round(L / 2.4));
  for (let i = 1; i < nr; i++) {
    const x = (L * i) / nr;
    ret.push(mat4(x, -2 * rd - 0.024 - 0.04, 0, Math.PI / 2, 0, 0));
    for (const s of [-1, 1]) hangers.push(mat4(x, -FD - 0.07, s * (zs - 0.01)));
  }
  kit.inst(new CylinderGeometry(0.04, 0.04, bw + 0.02, 8), 'steel', ret, { cast: false });
  kit.inst(new BoxGeometry(0.04, 0.16, 0.008), 'galvP', hangers, { cast: false });

  // Cola: tambor, soportes de rodamiento sobre guías tensoras con tornillo y tapa de protección
  kit.cyl('steel', rd, rd, bw + 0.03, 0, -rd - 0.012, 0, 'z', segs);
  for (const s of [-1, 1]) {
    kit.box('steel', 0.14, 0.12, 0.05, 0, -rd - 0.012, s * (zs + 0.035), 0.012);
    kit.cyl('galvP', 0.011, 0.011, 0.34, -0.2, -rd - 0.012, s * (zs + 0.035), 'x', 6);
    kit.boxM('galvP', 0.03, 0.09, 0.07, -0.37, -rd - 0.012, s * (zs + 0.035));
  }
  kit.boxM('galvP', 0.012, FD, fw - 0.03, x0 + 0.006, -FD / 2 - 0.01, 0);
  kit.boxM('galvP', rd + 0.1, 0.012, fw - 0.03, x0 + (rd + 0.1) / 2, 0.02, 0, [0, 0, 0], { cast: false });

  // Tolva de recepción bajo la compuerta del mezclador (chapas inclinadas) y faldones con labio de goma
  {
    const fi = V.funnel_inlet;
    const lxH = Math.min(fi.l, 0.82); // corta: su extremo alto no llega al fondo del tambor con la cinta empinada
    const hx = 0.1 + lxH / 2, top = D.hopperTop, bot = 0.07;
    const zt = Math.min(fi.w, fw - 0.1) / 2, zb = c + 0.03;
    const lx = lxH, sl = Math.hypot(zt - zb, top - bot), sa = Math.atan2(zt - zb, top - bot);
    for (const s of [-1, 1]) kit.boxM('galvP', lx, sl, 0.012, hx, (top + bot) / 2, s * (zt + zb) / 2, [s * sa, 0, 0]);
    // chapa trasera inclinada y refuerzo de boca
    const bl = Math.hypot(0.16, top - bot);
    kit.boxM('galvP', 0.012, bl, zt * 2, hx - lx / 2 + 0.08, (top + bot) / 2, 0, [0, 0, Math.atan2(0.16, top - bot)]);
    for (const s of [-1, 1]) kit.box('galvP', lx + 0.04, 0.04, 0.03, hx, top, s * zt, 0.006);
    kit.box('galvP', 0.03, 0.04, zt * 2 + 0.03, hx - lx / 2, top, 0, 0.006);
    kit.box('galvP', 0.03, 0.04, zt * 2 + 0.03, hx + lx / 2, top, 0, 0.006);
    // patas de la tolva al bastidor
    for (const s of [-1, 1]) for (const dx of [-lx / 2 + 0.06, lx / 2 - 0.06]) kit.boxM('galvP', 0.04, top + 0.02, 0.012, hx + dx, top / 2 - 0.01, s * (zs - 0.008), [0, 0, 0], { cast: false });
    // cortina de goma a la salida de la tolva
    kit.box('rubberDS', 0.008, top - 0.14, zb * 2 + 0.1, hx + lx / 2, (top + 0.14) / 2, 0, 0, [0, 0, 0], { cast: false });
    // faldones: chapa guía + labio de goma hasta que la carga se asienta
    const skL = Math.min(1.6, L * 0.22), skx = hx + lx / 2 + skL / 2;
    for (const s of [-1, 1]) {
      kit.boxM('galvP', skL, 0.12, 0.01, skx, 0.135, s * (zb + 0.04), [s * 0.18, 0, 0]);
      kit.box('rubberDS', skL, 0.09, 0.012, skx, 0.06, s * (zb + 0.025), 0, [s * 0.18, 0, 0], { cast: false });
    }
    const clamps: Matrix4[] = [];
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) clamps.push(mat4(skx - skL / 2 + 0.2 + (i * (skL - 0.4)) / 2, 0.11, s * (zs - 0.03), s * 0.55, 0, 0));
    kit.inst(new BoxGeometry(0.03, 0.28, 0.012), 'galvP', clamps, { cast: false });
  }

  // Cabezal: tambor motriz (motor dentro del tambor: "drum motor" publicado) con tapas, caja de bornes,
  // rascador y capota negra compacta que guía la mezcla hacia la manga
  {
    const cy = -rd - 0.012;
    kit.cyl('steel', rd, rd, bw + 0.03, L, cy, 0, 'z', segs);
    for (const s of [-1, 1]) {
      kit.cyl('capYellow', rd * 0.72, rd * 0.72, 0.05, L, cy, s * (zs + 0.035), 'z', segs);
      kit.box('steel', 0.2, 0.2, 0.02, L, cy, s * (zs + 0.012), 0.02);
    }
    kit.box('steel', 0.14, 0.1, 0.07, L - 0.24, cy - 0.02, zs + 0.05, 0.012);
    // cable del tambor motriz por el larguero hasta la cola
    kit.tube('rubber', [L - 0.3, -FD + 0.03, zs + 0.012], [0.3, -FD + 0.03, zs + 0.012], 0.011, 5, { cast: false });
    // rascador bajo el tambor
    kit.box('steel', 0.04, 0.04, bw + 0.06, L - 0.02, cy - rd - 0.05, 0, 0);
    kit.box('rubber', 0.012, 0.07, bw - 0.04, L + 0.01, cy - rd - 0.015, 0, 0, [0, 0, 0.35], { cast: false });
    // capota
    const R = D.hoodR, hw = fw / 2 + 0.012;
    const a0 = -Math.PI / 3, a1 = Math.PI / 2; // de abajo-adelante hasta arriba
    const shell = new CylinderGeometry(R, R, hw * 2, segs, 1, true, a0 + Math.PI / 2, a1 - a0).rotateX(Math.PI / 2);
    kit.add(shell, 'rubberDS', mat4(L, cy, 0));
    const back = 0.34;
    kit.box('rubberDS', back, 0.01, hw * 2, L - back / 2, cy + R - 0.005, 0, 0);
    for (const s of [-1, 1]) {
      kit.add(new CircleGeometry(R, segs, a0, a1 - a0), 'rubberDS', mat4(L, cy, s * hw), { cast: false });
      kit.box('rubberDS', back, R - 0.02, 0.01, L - back / 2, cy + R / 2 + 0.01, s * hw, 0, [0, 0, 0], { cast: false });
    }
    // fleje de la capota
    kit.boxM('galvP', back + 0.02, 0.03, hw * 2 + 0.02, L - back / 2, cy + R + 0.004, 0, [0, 0, 0], { cast: false });
  }

  const tilt = kit.build('conveyor');
  tilt.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  tilt.matrixAutoUpdate = true;

  const root = new Group();
  root.name = 'conveyor';
  root.position.set(plan.inlet.x, plan.inlet.y, plan.inlet.z);
  // todo lo que gira con la cinta pivotante cuelga de `swing` (eje vertical por la cola de la cinta)
  const swing = new Group();
  swing.name = 'conveyor:swing';
  root.add(swing);
  swing.add(tilt);

  // Piezas que no giran con la cinta: manga de descarga (siempre vertical) y apoyos
  const dyn = new Group();
  dyn.name = 'conveyor:dyn';
  swing.add(dyn);
  const inletY = plan.inlet.y;
  const gy = -inletY; // piso en coordenadas de la cinta
  const mk = (geom: BufferGeometry, mat: Material, cast = true) => {
    const m = new Mesh(geom, mat);
    m.castShadow = cast && tier.shadows;
    m.receiveShadow = tier.shadows;
    dyn.add(m);
    return m;
  };
  // geometrías unitarias compartidas por los apoyos
  const tubeG = metricBoxUV(new BoxGeometry(0.08, 1, 0.08), 0.08, 1.5, 0.08);
  const slimG = metricBoxUV(new BoxGeometry(0.055, 1, 0.055), 0.055, 1.5, 0.055);
  const plateG = new BoxGeometry(0.22, 0.016, 0.22);
  const shared = (m: Mesh) => m;

  // manga: collar troncocónico + tubo de goma (el largo se ajusta a la altura de salida)
  const sock = new Group();
  dyn.add(sock);
  const collarH = 0.26;
  const collar = new Mesh(new CylinderGeometry(D.sockR + 0.11, D.sockR, collarH, segs * 2, 1, true), lib.m.rubberDS);
  collar.position.y = -collarH / 2;
  const tube = new Mesh(new CylinderGeometry(D.sockR, D.sockR, 1, segs * 2, 1, true).translate(0, -0.5, 0), lib.m.rubberDS);
  tube.position.y = -collarH;
  const band = new Mesh(new CylinderGeometry(D.sockR + 0.012, D.sockR + 0.012, 0.05, segs * 2, 1, true), lib.m.galvP);
  band.position.y = -collarH - 0.03;
  for (const m of [collar, tube, band]) { m.castShadow = tier.shadows; m.receiveShadow = false; sock.add(m); }

  interface Trestle { footR?: number; ratio: number; hydraulic: boolean; legs: Mesh[]; rakers: Mesh[]; braces: Mesh[]; tie: Mesh; head: Mesh; plates: Mesh[]; barrel?: Mesh; rod?: Mesh; skid?: Group }
  const sp = cfg.parts.conveyor.support_position_ratio.value;
  const ratios = L >= 10 ? [sp, sp * 0.45] : [sp];
  const trestles: Trestle[] = ratios.map((ratio, i) => {
    const hydraulic = plan.hydraulic && i === 0;
    const tr: Trestle = {
      ratio, hydraulic,
      legs: [shared(mk(tubeG, lib.m.galvP)), shared(mk(tubeG, lib.m.galvP))],
      rakers: hydraulic ? [] : [shared(mk(slimG, lib.m.galvP)), shared(mk(slimG, lib.m.galvP))],
      braces: [shared(mk(slimG, lib.m.galvP, false)), shared(mk(slimG, lib.m.galvP, false))],
      tie: shared(mk(slimG, lib.m.galvP, false)),
      head: shared(mk(tubeG, lib.m.galvP, false)),
      plates: hydraulic ? [] : [shared(mk(plateG, lib.m.steel, false)), shared(mk(plateG, lib.m.steel, false))],
    };
    if (hydraulic) {
      // cilindro hidráulico (camisa oscura + vástago cromado) sobre un patín de perfiles apoyado en la losa
      tr.barrel = mk(new CylinderGeometry(V.cylinder_d / 2, V.cylinder_d / 2, 1, segs), lib.m.steel);
      tr.rod = mk(new CylinderGeometry(V.rod_d / 2, V.rod_d / 2, 1, segs), lib.m.galvP);
      const skid = new Group();
      const zf = fw / 2 + 0.22;
      const rail = metricBoxUV(new BoxGeometry(2.3, 0.1, 0.1), 2.3, 0.1, 0.1);
      for (const s of [-1, 1]) { const m = new Mesh(rail, lib.m.galvP); m.position.set(-0.75, 0.05, s * zf); skid.add(m); }
      const xg = metricBoxUV(new BoxGeometry(0.1, 0.1, zf * 2), 0.1, 0.1, zf * 2);
      for (const dx of [-1.8, -0.75, 0.3]) { const m = new Mesh(xg, lib.m.galvP); m.position.set(dx, 0.05, 0); skid.add(m); }
      const lug = new Mesh(new BoxGeometry(0.16, 0.14, 0.2), lib.m.steel);
      lug.position.set(-1.8, 0.16, 0);
      skid.add(lug);
      skid.traverse((o) => { (o as Mesh).castShadow = tier.shadows; (o as Mesh).receiveShadow = tier.shadows; });
      dyn.add(skid);
      tr.skid = skid;
    }
    return tr;
  });

  // Cinta pivotante (publicado: "robotic pivoting conveyor", dos puntos de descarga). Lo que no gira: mesa de giro
  // en la cola, rieles curvos donde ruedan los caballetes, arco pintado del recorrido del cabezal, segundo punto
  // de carga cebrado y postes con los números 1 y 2. El giro es plan.pivotAngle (ver pivotSwing en plan.ts).
  const swingAngle = plan.pivot ? plan.pivotAngle : 0;
  const rails: { mesh: Mesh; tr: Trestle }[] = [];
  if (plan.pivot && Math.abs(swingAngle) > 0.02) {
    const pk = new Kit(lib, tier);
    const sg = Math.sign(swingAngle), th = Math.abs(swingAngle);
    // mesa de giro con corona y motorreductor
    pk.cyl('steel', 0.62, 0.62, 0.03, 0, gy + 0.015, 0, 'y', segs * 2);
    pk.cyl('galvP', 0.5, 0.5, 0.09, 0, gy + 0.075, 0, 'y', segs * 2);
    pk.cyl('steel', 0.4, 0.4, 0.05, 0, gy + 0.145, 0, 'y', segs * 2);
    pk.cyl('gearBlue', 0.07, 0.07, 0.22, -0.4, gy + 0.2, sg * 0.5, 'x', 10);
    pk.box('gearBlue', 0.14, 0.16, 0.14, -0.2, gy + 0.13, sg * 0.5, 0.012);
    const bolts: Matrix4[] = [];
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; bolts.push(mat4(Math.cos(a) * 0.56, gy + 0.036, Math.sin(a) * 0.56)); }
    pk.inst(new CylinderGeometry(0.016, 0.016, 0.02, 6), 'galvP', bolts, { cast: false });
    // en el piso, sobre el carril: arco punteado del cabezal y segundo punto de carga
    const laneX = plan.laneEdgeX - plan.inlet.x;
    const yAt = (lx: number) => gy + (lx > laneX ? LANE_TOP + 0.006 : 0.006);
    const hr0 = plan.planLength + 0.2;
    const dashes: Matrix4[] = [];
    const nd = Math.max(4, Math.round((hr0 * th) / 0.7));
    // V-004: un solo cebrado, el de la zona de detención pintada en el carril (z ±1,4 alrededor del punto 1, ver
    // build-yard.ts). El punto 2 se marca solo con el arco y dos líneas transversales, nunca encima de esa zona.
    const inStop = (lz: number, pad: number) => Math.abs(lz) < 1.4 + pad;
    for (let i = 0; i <= nd; i++) {
      const a = (th * i) / nd, dz = -sg * hr0 * Math.sin(a);
      if (!inStop(dz, 0.2)) dashes.push(mat4(hr0 * Math.cos(a), yAt(hr0 * Math.cos(a)), dz, 0, sg * a + Math.PI / 2, 0));
    }
    if (dashes.length) pk.inst(new BoxGeometry(0.34, 0.004, 0.1), 'marking', dashes, { cast: false, receive: false });
    const p2x = hr0 * Math.cos(th), p2z = -sg * hr0 * Math.sin(th);
    for (const sz of [-1, 1]) if (!inStop(p2z + sz * 1.4, 0.15)) pk.box('marking', 2.2, 0.004, 0.12, p2x, yAt(p2x) + 0.001, p2z + sz * 1.4, 0, [0, 0, 0], { cast: false, receive: false });
    // postes con el número de cada punto de descarga, del lado de la planta y fuera de la zona barrida
    const postX = laneX - 0.45;
    const post = (n: number, pz: number) => {
      pk.boxOn('galvP', 0.06, 2.3, 0.06, postX, gy, pz, 0);
      pk.boxOn('steel', 0.22, 0.014, 0.22, postX, gy, pz, 0, { cast: false });
      for (const face of [0, Math.PI, Math.PI / 2]) {
        const dg = new PlaneGeometry(0.46, 0.46);
        const duv = dg.attributes.uv;
        for (let i = 0; i < duv.count; i++) duv.setX(i, (n - 1 + duv.getX(i)) / 8);
        pk.add(dg, 'digits', mat4(postX + (face === Math.PI / 2 ? 0.035 : 0), gy + 2.05, pz + (face === 0 ? 0.035 : face === Math.PI ? -0.035 : 0), 0, face, 0), { cast: false });
      }
      pk.box('steel', 0.05, 0.5, 0.05, postX, gy + 2.05, pz, 0, [0, 0, 0], { cast: false });
    };
    post(1, sg * 2.0);
    post(2, p2z - sg * 2.6);
    const pg = pk.build('conveyor:pivot');
    root.add(pg);
    // rieles curvos (uno por caballete): arco de radio unitario que se escala al radio real del pie
    for (const tr of trestles) {
      const d = 0.16;
      const g = new RingGeometry(0.975, 1.025, Math.max(12, Math.round(th * 40)), 1, sg > 0 ? -d : -th - d, th + 2 * d).rotateX(-Math.PI / 2);
      const m = new Mesh(g, lib.m.steel);
      m.position.y = gy + 0.01;
      m.receiveShadow = tier.shadows;
      root.add(m);
      rails.push({ mesh: m, tr });
    }
  }

  const zt = fw / 2 - 0.035;
  const rig: ConveyorRig = {
    root,
    angle: plan.angle,
    beltLength: L,
    pivot: 0,
    setPivot(t: number) {
      rig.pivot = Math.min(1, Math.max(0, t));
      swing.rotation.y = swingAngle * rig.pivot;
    },
    anchors() {
      const co = Math.cos(rig.angle), si = Math.sin(rig.angle);
      const o = root.position;
      // giro de la cinta pivotante: un punto a distancia d del eje queda en (d·cos ψ, −d·sin ψ)
      const ps = swingAngle * rig.pivot, pc = Math.cos(ps), pn = -Math.sin(ps);
      return {
        tail: [o.x + 0.6 * co * pc, o.y + 0.6 * si, o.z + 0.6 * co * pn],
        head: [o.x + L * co * pc, o.y + L * si, o.z + L * co * pn],
        sockTop: [o.x + sock.position.x * pc, o.y + sock.position.y, o.z + sock.position.x * pn],
        sockBottom: [o.x + sock.position.x * pc, o.y + sock.position.y - collarH - tube.scale.y, o.z + sock.position.x * pn],
        sockRadius: D.sockR,
        beltMaterial: lib.m.belt,
      };
    },
    setAngle(angle: number) {
      rig.angle = angle;
      tilt.rotation.z = angle;
      const co = Math.cos(angle), si = Math.sin(angle);
      // manga: cuelga bajo la capota, delante del tambor
      const hx = L * co + (rd + 0.012) * si, hy = L * si - (rd + 0.012) * co;
      const topY = hy - 0.02;
      const len = Math.max(0.3, Math.min(D.sockMax, topY - collarH - (gy + D.sockClear)));
      sock.position.set(hx + 0.2, topY, 0);
      tube.scale.y = len;
      for (const tr of trestles) {
        const rl = tr.ratio * L;
        const ax = rl * co + (FD + 0.05) * si, ay = rl * si - (FD + 0.05) * co;
        const H = Math.max(0.2, ay - gy);
        const zf = tr.hydraulic ? fw / 2 + 0.22 : zt + 0.08 + 0.1 * H; // patas abiertas en "A"
        const lean = tr.hydraulic ? 0.3 : 0; // pie corrido hacia la cola (pata basculante)
        const zAt = (f: number) => zf + (zt - zf) * f;
        for (let k = 0; k < 2; k++) {
          const s = k ? 1 : -1;
          seg(tr.legs[k], ax - lean, gy + (tr.hydraulic ? 0.1 : 0.016), s * zf, ax, ay, s * zt);
          if (tr.plates[k]) tr.plates[k].position.set(ax, gy + 0.008, s * zf);
          if (tr.rakers[k]) {
            const rk = Math.min(1.5, Math.max(0.45, H * 0.6));
            const bx = (rl - rk) * co + (FD + 0.03) * si, by = (rl - rk) * si - (FD + 0.03) * co;
            seg(tr.rakers[k], ax, gy + 0.03, s * zf, bx, by, s * zt);
          }
          // cruz de San Andrés entre las patas (solo si el caballete es alto)
          const br = tr.braces[k];
          br.visible = H > 1.3;
          if (br.visible) seg(br, ax - lean * 0.85, gy + H * 0.15, -s * zAt(0.15), ax - lean * 0.12, gy + H * 0.88, s * zAt(0.88));
        }
        const tf = H > 1.3 ? 0.08 : 0.4;
        seg(tr.tie, ax - lean * (1 - tf), gy + H * tf, -zAt(tf), ax - lean * (1 - tf), gy + H * tf, zAt(tf));
        seg(tr.head, ax, ay, -zt - 0.05, ax, ay, zt + 0.05);
        tr.footR = ax - lean;
        if (tr.hydraulic && tr.barrel && tr.rod && tr.skid) {
          tr.skid.position.set(ax, gy, 0);
          const cx0 = ax - 1.8, cy0 = gy + 0.2;
          const tx = (rl - 0.45) * co + (FD + 0.03) * si, ty = (rl - 0.45) * si - (FD + 0.03) * co;
          const split = 0.6;
          const mx = cx0 + (tx - cx0) * split, my = cy0 + (ty - cy0) * split;
          seg(tr.barrel, cx0, cy0, 0, mx, my, 0);
          seg(tr.rod, mx, my, 0, tx, ty, 0);
        }
      }
      // los rieles curvos siguen el radio del pie de cada caballete
      for (const rl of rails) { const r = Math.max(0.5, rl.tr.footR ?? 1); rl.mesh.scale.set(r, 1, r); }
    },
  };
  rig.setAngle(plan.angle);
  // por defecto en la posición 1; `__fiboPivotPreview` (0–1) solo sirve para capturas de revisión
  rig.setPivot(Number((globalThis as { __fiboPivotPreview?: number }).__fiboPivotPreview ?? 0) || 0);
  root.userData.anchors = () => rig.anchors();
  return rig;
}
