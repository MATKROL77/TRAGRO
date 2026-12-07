// Silo de cemento + tornillo, kiosco, tanque de reciclaje y opcionales de agua, big bag, grupo electrógeno e IBC.
import { BoxGeometry, CircleGeometry, CylinderGeometry, SphereGeometry, ExtrudeGeometry, Group, LatheGeometry, PlaneGeometry, Shape, TorusGeometry, Vector2, type Matrix4 } from 'three';
import type { FiboConfig, Selection } from '../config/types';
import { Kit, mat4, type Vec } from './kit';
import type { MaterialLib } from './materials';
import { cementInlet, fillPipe, SCREW_DRIVE_END, SCREW_TAIL, screwAxis, screwSupport, siloFrame, siloLadder, washHose } from './pipes';
import type { Plan } from './plan';
import type { TierSettings } from './quality';

export function buildSilo(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const S = cfg.parts.cement_silo;
  const VS = cfg.visual_details.silo;
  const v = plan.silo.variant;
  const { x, z } = plan.silo;
  const R = v.diameter / 2, r = v.cone_outlet_diameter / 2;
  const coneTop = v.cone_tip_y + v.cone_height;
  const cylTop = coneTop + v.cylinder_height;
  const segs = Math.max(16, tier.segments);
  // cuerpo con LatheGeometry: cono + cilindro + techo
  const pts = [
    new Vector2(r, v.cone_tip_y),
    new Vector2(R, coneTop),
    new Vector2(R, cylTop),
    new Vector2(R * 0.98, cylTop + 0.02),
    new Vector2(R * 0.5, cylTop + VS.roof_dome_height * 0.8),
    new Vector2(0.001, cylTop + VS.roof_dome_height),
  ];
  kit.add(new LatheGeometry(pts, segs), 'paint', mat4(x, 0, z));
  // anillos de refuerzo
  const rings: Matrix4[] = [];
  const ringCount = Math.max(2, Math.round(v.cylinder_height / 2.4));
  for (let i = 0; i <= ringCount; i++) rings.push(mat4(x, coneTop + (v.cylinder_height * i) / ringCount, z, Math.PI / 2, 0, 0));
  kit.inst(new TorusGeometry(R + 0.012, 0.022, 6, segs), 'paint', rings, { cast: false });
  // válvula de salida
  kit.cyl('steel', r * 1.1, r * 1.1, VS.outlet_valve_h, x, v.cone_tip_y - VS.outlet_valve_h / 2, z, 'y', 12);
  // patas con riostras (el vano por donde sale el tornillo de cemento no lleva cruz: ver pipes.ts)
  const frame = siloFrame(cfg, plan);
  const corners = frame.corners;
  const legs: [Vec, Vec][] = frame.legs.map((l) => [l.a, l.b]);
  const braces: [Vec, Vec][] = frame.braces.map((l) => [l.a, l.b]);
  kit.bars('paint', legs, VS.leg_section);
  kit.bars('paint', braces, VS.brace_section);
  kit.inst(new CylinderGeometry(VS.leg_section * 1.3, VS.leg_section * 1.3, 0.04, 8), 'steel', corners.map(([cx, cz]) => mat4(cx, 0.02, cz)), { cast: false });
  // Rótulo "fibo" (tipográfico, provisorio: el logo oficial no está autorizado) en la virola superior: uno dentro
  // del arco que mira al carril y a la vista inicial, y otro del lado opuesto. Sin banda alrededor.
  const ladder = siloLadder(cfg, plan);
  const { labelH, labelArc, facing } = ladder;
  for (const f of [facing, facing + Math.PI]) {
    // CylinderGeometry: x = r·sin(θ), z = r·cos(θ) → θ = π/2 − azimut
    const g = new CylinderGeometry(R + 0.006, R + 0.006, labelH, 24, 1, true, Math.PI / 2 - f - labelArc / 2, labelArc);
    kit.add(g, 'siloLabel', mat4(x, cylTop - labelH / 2 - 0.9, z), { cast: false });
  }

  // Escalera de mano con jaula, completa y a la vista (lado del carril, fuera del arco del rótulo): tramo inferior
  // desde la losa hasta el descanso (salida lateral), tramo superior desde el descanso hasta el techo con salida
  // entre los montantes prolongados. Jaula: aros cada ≈0,9 m + 7 flejes verticales por tramo.
  const rh = S.roof_railing_height.value;
  const lw = VS.ladder_width / 2;
  const lr = R + 0.24; // radio del plano de la escalera
  const top = cylTop + rh;
  const ry = Math.round(cylTop * 5) / 10; // descanso a media altura
  const cageR = 0.36, cageOut = 0.2, cageHalf = (125 * Math.PI) / 180;
  const a2 = ladder.a2, a1 = ladder.a1;
  const at = (a: number, rad: number, y: number): Vec => [x + Math.cos(a) * rad, y, z + Math.sin(a) * rad];
  const rungG = new CylinderGeometry(0.015, 0.015, VS.ladder_width, 6);
  const hoopG = new TorusGeometry(cageR, 0.014, 5, Math.max(12, Math.round(segs * 0.6)), cageHalf * 2);
  const rungs: Matrix4[] = [], hoops: Matrix4[] = [];
  const staves: [Vec, Vec][] = [], stand: [Vec, Vec][] = [];
  const flight = (a: number, y0: number, yRungTop: number, y1: number, cage0: number, cage1: number) => {
    const ux = Math.cos(a), uz = Math.sin(a), tx = -uz, tz = ux;
    const lx = x + ux * lr, lz = z + uz * lr;
    for (const sd of [-1, 1]) kit.bar('galvP', [lx + tx * lw * sd, y0, lz + tz * lw * sd], [lx + tx * lw * sd, y1, lz + tz * lw * sd], 0.045);
    for (let yy = y0 + 0.28; yy <= yRungTop + 0.01; yy += VS.ladder_rung_spacing) rungs.push(mat4(lx, yy, lz, 0, Math.atan2(-tz, tx), Math.PI / 2));
    // separadores a la virola (sobre el cono) cada ≈2,2 m
    for (let yy = Math.max(y0 + 0.5, coneTop + 0.25); yy < y1 - 0.2; yy += 2.2) for (const sd of [-1, 1]) stand.push([[x + ux * (R + 0.005) + tx * lw * sd, yy, z + uz * (R + 0.005) + tz * lw * sd], [lx + tx * lw * sd, yy, lz + tz * lw * sd]]);
    const cx2 = lx + ux * cageOut, cz2 = lz + uz * cageOut;
    const n = Math.max(2, Math.ceil((cage1 - cage0) / VS.cage_hoop_spacing));
    // TorusGeometry: el arco arranca en +X local y gira hacia +Y; con rx = π/2 queda en el plano XZ
    for (let i = 0; i <= n; i++) hoops.push(mat4(cx2, cage0 + ((cage1 - cage0) * i) / n, cz2, Math.PI / 2, 0, a - cageHalf));
    for (let k = 0; k < 7; k++) {
      const an = a - cageHalf * 0.96 + (k / 6) * cageHalf * 1.92;
      const px = cx2 + Math.cos(an) * cageR, pz = cz2 + Math.sin(an) * cageR;
      staves.push([[px, cage0, pz], [px, cage1, pz]]);
    }
  };
  // tramo inferior: de la losa al descanso; jaula desde cage_start_y hasta el piso del descanso
  flight(a1, 0, ry, ry + rh, VS.cage_start_y, ry - 0.02);
  // tramo superior: del descanso al techo; jaula desde 2,2 m sobre el descanso hasta el pasamanos del techo
  flight(a2, ry, cylTop, top, ry + 2.2, top);
  kit.inst(rungG, 'galvP', rungs, { cast: false });
  kit.inst(hoopG, 'galvP', hoops, { cast: false });
  kit.bars('galvP', staves, 0.03, false, { cast: false });
  kit.bars('galvP', stand, 0.035, false, { cast: false });
  // pie del tramo inferior: placas base y ménsulas al arriostrado de las patas (bajo el cono no hay virola)
  {
    const ux = Math.cos(a1), uz = Math.sin(a1), tx = -uz, tz = ux;
    for (const sd of [-1, 1]) {
      const px = x + ux * lr + tx * lw * sd, pz = z + uz * lr + tz * lw * sd;
      kit.boxOn('steel', 0.14, 0.014, 0.14, px, 0, pz, 0, { cast: false });
      for (const yy of [1.6, coneTop - 0.02]) kit.bar('galvP', [x + ux * R * 0.66 + tx * lw * sd, yy, z + uz * R * 0.66 + tz * lw * sd], [px, yy, pz], 0.035, { cast: false });
    }
    kit.bar('paint', at(a1 - 0.5, R * 0.8, 1.6), at(a1 + 0.5, R * 0.8, 1.6), 0.06);
  }
  // descanso: piso de rejilla en sector de corona, ménsulas a la virola y baranda con rodapié que también
  // encierra la llegada del tramo inferior (salida lateral hacia el piso)
  {
    const r0 = R + 0.03, r1 = R + 1.0;
    const d0 = a1 + (lw + 0.07) / lr, d1 = a2 + (lw + 0.36) / lr, s0 = a1 - (lw + 0.18) / lr;
    const shape = new Shape();
    shape.absarc(0, 0, r1, d0, d1, false);
    shape.absarc(0, 0, r0, d1, d0, true);
    shape.closePath();
    const deck = new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 10 });
    deck.rotateX(Math.PI / 2);
    const uv = deck.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.6);
    kit.add(deck, 'mesh', mat4(x, ry, z));
    for (const aa of [s0, d0 + 0.04, (d0 + d1) / 2, d1 - 0.04]) {
      kit.bar('paint', at(aa, R, ry - 0.07), at(aa, r1 - 0.02, ry - 0.07), 0.07);
      kit.bar('paint', at(aa, R, ry - 0.85), at(aa, r1 - 0.12, ry - 0.1), 0.05, { cast: false });
    }
    const nSeg = Math.max(3, Math.round(((d1 - s0) * r1) / 0.55));
    const rail: Vec[] = [at(s0, r0 + 0.03, ry)];
    for (let i = 0; i <= nSeg; i++) rail.push(at(s0 + ((d1 - 0.015 - s0) * i) / nSeg, r1 - 0.03, ry));
    rail.push(at(d1 - 0.015, r0 + 0.03, ry));
    kit.bars('galvP', rail.map((p) => [p, [p[0], p[1] + rh, p[2]]] as [Vec, Vec]), 0.038, true);
    for (let i = 0; i < rail.length - 1; i++) {
      const p0 = rail[i], p1 = rail[i + 1];
      for (const f of [rh, rh * 0.5]) kit.tube('galvP', [p0[0], ry + f, p0[2]], [p1[0], ry + f, p1[2]], 0.018);
      kit.bar('paint', [p0[0], ry - 0.05, p0[2]], [p1[0], ry - 0.05, p1[2]], 0.06, { cast: false });
      kit.boxM('galvP', Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), 0.1, 0.008, (p0[0] + p1[0]) / 2, ry + 0.05, (p0[2] + p1[2]) / 2, [0, -Math.atan2(p1[2] - p0[2], p1[0] - p0[0]), 0], { cast: false });
    }
  }
  // baranda del techo (pasamanos, travesaño y rodapié) con abertura frente a la escalera; los montantes de la
  // escalera suben hasta el pasamanos y se unen a los postes de la abertura
  const rr = R - 0.05;
  const gap = (lw + 0.1) / rr;
  const pc = Math.max(8, Math.round((Math.PI * 2 * R) / VS.railing_post_spacing));
  const posts: [Vec, Vec][] = [];
  for (let i = 0; i <= pc; i++) {
    const an = a2 + gap + (i / pc) * (Math.PI * 2 - 2 * gap);
    posts.push([at(an, rr, cylTop), at(an, rr, top)]);
  }
  kit.bars('galvP', posts, 0.04, true);
  const arc = new TorusGeometry(rr, 0.02, 6, segs, Math.PI * 2 - 2 * gap);
  for (const yy of [top, cylTop + rh * 0.5, cylTop + 0.1]) kit.add(arc.clone(), 'galvP', mat4(x, yy, z, Math.PI / 2, 0, a2 + gap), { cast: false });
  arc.dispose();
  for (const sd of [-1, 1]) {
    const e = at(a2 + sd * gap, rr, top), l = at(a2 + sd * (lw / lr), lr, top);
    kit.tube('galvP', e, l, 0.02);
    kit.tube('galvP', [e[0], cylTop + rh * 0.5, e[2]], [l[0], cylTop + rh * 0.5, l[2]], 0.018);
  }
  // Techo: filtro de venteo, válvula de seguridad, boca de hombre e indicador de nivel (posiciones: supuesto)
  {
    const fa = a2 + Math.PI, fr2 = R * 0.3;
    const [fx, , fz] = at(fa, fr2, 0);
    const fy = cylTop + VS.roof_dome_height * 0.75;
    {
      // UV en metros ×3 (como Kit.boxM): la flor del galvanizado no se estira sobre el cuerpo del filtro
      const fg = new CylinderGeometry(0.36, 0.36, 0.85, Math.max(12, Math.round(segs / 2)));
      const fuv = fg.attributes.uv;
      for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 6.8, fuv.getY(i) * 2.5);
      kit.add(fg, 'galvP', mat4(fx, fy + 0.5, fz));
    }
    kit.cyl('galvP', 0.4, 0.4, 0.05, fx, fy + 0.08, fz, 'y', Math.max(12, Math.round(segs / 2)));
    kit.cyl('galvP', 0.1, 0.39, 0.16, fx, fy + 1.0, fz, 'y', Math.max(12, Math.round(segs / 2)));
    kit.box('steel', 0.22, 0.2, 0.2, fx, fy + 0.3, fz + 0.4, 0.02);
    const [vx, , vz] = at(a2 + 2.1, R * 0.55, 0);
    kit.cyl('galvP', 0.13, 0.13, 0.22, vx, cylTop + 0.2, vz, 'y', 12);
    kit.cyl('capYellow', 0.17, 0.17, 0.05, vx, cylTop + 0.34, vz, 'y', 12);
    const [mx, , mz] = at(a2 - 0.25, R * 0.5, 0);
    kit.cyl('paint', 0.3, 0.3, 0.08, mx, cylTop + 0.16, mz, 'y', 14);
    kit.tube('galvP', [mx - 0.1, cylTop + 0.23, mz], [mx + 0.1, cylTop + 0.23, mz], 0.012, 6);
  }
  // Cañería de carga neumática (la llena el camión cisterna): entra por el techo, baja por la virola con
  // abrazaderas, pasa a la pata más cercana y termina a 1,1 m del piso en un acople horizontal hacia afuera,
  // con tapa y cadena. Recorrido en pipes.ts (testeado contra patas, riostras y escalera).
  {
    const fp = fillPipe(cfg, plan), r = fp.radius;
    for (const sg of fp.segs) kit.tube('galvP', sg.a, sg.b, r, 10);
    const elbow = new SphereGeometry(r * 1.08, 10, 8);
    kit.inst(elbow, 'galvP', fp.pts.slice(1, -1).map((p) => mat4(p[0], p[1], p[2])), { cast: false });
    // abrazaderas a la virola y a la pata
    const clamps: [Vec, Vec][] = [];
    for (let yy = coneTop + 1.2; yy < cylTop; yy += 2.4) clamps.push([at(fp.shellAngle, R, yy), at(fp.shellAngle, R + 0.13, yy)]);
    kit.bars('galvP', clamps, 0.05, false, { cast: false });
    const leg = fp.pts[fp.pts.length - 2];
    const rings: Matrix4[] = [];
    for (let yy = 1.5; yy < coneTop; yy += 0.9) rings.push(mat4(leg[0], yy, leg[2]));
    kit.inst(new CylinderGeometry(r * 1.35, r * 1.35, 0.04, 10), 'steel', rings, { cast: false });
    for (let yy = 1.5; yy < coneTop; yy += 0.9) kit.bar('steel', [leg[0], yy, leg[2]], [corners[fp.legIndex][0], yy, corners[fp.legIndex][1]], 0.03, { cast: false });
    // acople: brida, boca con levas y tapa; cadena de la tapa a la pata
    const c = fp.coupling, [ox, oz] = fp.out;
    const yaw = Math.atan2(-oz, ox);
    kit.add(new CylinderGeometry(r * 1.6, r * 1.6, 0.025, 12), 'steel', mat4(c[0] - ox * 0.12, c[1], c[2] - oz * 0.12, 0, yaw, Math.PI / 2), { cast: false });
    kit.add(new CylinderGeometry(r * 1.3, r * 1.3, 0.1, 12), 'steel', mat4(c[0] - ox * 0.04, c[1], c[2] - oz * 0.04, 0, yaw, Math.PI / 2));
    kit.add(new CylinderGeometry(r * 1.45, r * 1.45, 0.04, 12), 'capYellow', mat4(c[0] + ox * 0.03, c[1], c[2] + oz * 0.03, 0, yaw, Math.PI / 2));
    kit.tube('steel', [c[0] + ox * 0.03, c[1] + r * 1.4, c[2] + oz * 0.03], [leg[0], c[1] + 0.3, leg[2]], 0.005, 4, { cast: false });
  }
  // Tornillo de cemento (sinfín tubular, Ø y alturas publicados). Extremo del silo, coaxial bajo el cono: brida del
  // cono → válvula mariposa con palanca → brida → boca de carga (tolvín soldado sobre el tubo); el tubo arranca
  // antes de la boca, con tapa ciega y rodamiento. Extremo del mezclador: boca de descarga hacia abajo con brida →
  // manga flexible → collar abulonado sobre la tapa; después, brida y motorreductor azul coaxial. Poste de apoyo
  // con abrazadera sobre la losa. Recorrido y distancias en pipes.ts.
  {
    const SC = cfg.visual_details.screw;
    const sa = screwAxis(cfg, plan);
    const { ux, uz, reach } = sa, sr = sa.radius, pt = sa.at;
    const ts = Math.max(10, Math.round(tier.segments / 2));
    const yaw = Math.atan2(-uz, ux), pitch = Math.atan2(SC.inlet_y - SC.outlet_y, reach);
    const along = (g: CylinderGeometry, q: Vec, mat: Parameters<Kit['box']>[0], cast = true) => kit.add(g, mat, mat4(q[0], q[1], q[2], 0, yaw, Math.PI / 2 + pitch), { cast });
    const after = (m: number) => pt(1 + m / reach); // m metros después de la bajada, hacia el motor
    // tubo, de la tapa ciega a la brida del motorreductor
    kit.tube('galvP', pt(0, SCREW_TAIL), after(0.2), sr, ts);
    const fl: Matrix4[] = [];
    for (const t of [-SCREW_TAIL / reach, 0.33, 0.66, 1 + 0.2 / reach]) { const q = pt(t); fl.push(mat4(q[0], q[1], q[2], 0, yaw, Math.PI / 2 + pitch)); }
    kit.inst(new CylinderGeometry(sr * 1.45, sr * 1.45, 0.028, ts), 'galvP', fl, { cast: false });
    // tapa ciega con rodamiento en el extremo del silo
    along(new CylinderGeometry(sr * 0.45, sr * 0.45, 0.06, ts), pt(0, SCREW_TAIL + 0.04), 'steel');
    along(new CylinderGeometry(sr * 0.2, sr * 0.2, 0.04, 8), pt(0, SCREW_TAIL + 0.085), 'galvP', false);

    // extremo del silo: todo coaxial y en vertical bajo el cono, brida contra brida
    {
      const tip = v.cone_tip_y, fr2 = r * 1.5;
      kit.cyl('paint', fr2, fr2, 0.022, x, tip - 0.011, z, 'y', 16);
      kit.cyl('steel', r * 1.12, r * 1.12, 0.05, x, tip - 0.047, z, 'y', 16); // cuerpo de la válvula mariposa
      kit.cyl('galvP', fr2, fr2, 0.022, x, tip - 0.083, z, 'y', 16);
      // eje y palanca de la válvula, hacia el lado libre
      const sx = -uz, sz = ux;
      kit.tube('steel', [x, tip - 0.047, z], [x + sx * (r * 1.12 + 0.12), tip - 0.047, z + sz * (r * 1.12 + 0.12)], 0.014, 6);
      kit.tube('vibRed', [x + sx * (r * 1.12 + 0.12), tip - 0.047, z + sz * (r * 1.12 + 0.12)], [x + sx * (r * 1.12 + 0.12) + ux * 0.26, tip - 0.047, z + sz * (r * 1.12 + 0.12) + uz * 0.26], 0.012, 6);
      // boca de carga: cuello redondo soldado sobre el lomo del tubo, en la misma vertical que el cono y la
      // válvula (piezas de revolución: no pueden quedar giradas ni corridas respecto del eje del tubo)
      const top2 = tip - 0.094, bot2 = SC.outlet_y + sr * 0.2;
      kit.cyl('galvP', r, r, top2 - bot2, x, (top2 + bot2) / 2, z, 'y', 16);
    }

    // extremo del mezclador
    {
      const [cix, ciz] = cementInlet(cfg, plan);
      const drop: Vec = [cix, pt(1)[1], ciz], lidY = cfg.parts.mixer.drum_top_y.value + 0.06;
      const tubeBot = drop[1] - sr;
      // boca de descarga hacia abajo (transición soldada bajo el tubo) con brida
      kit.cyl('galvP', sr * 0.95, sr * 0.95, 0.16, drop[0], tubeBot + 0.01, drop[2], 'y', ts);
      kit.cyl('galvP', sr * 1.5, sr * 1.5, 0.022, drop[0], tubeBot - 0.08, drop[2], 'y', ts, false, { cast: false });
      // collar con brida abulonada sobre la tapa, centrado en su abertura
      kit.cyl('paint', sr * 1.2, sr * 1.2, 0.08, drop[0], lidY + 0.03, drop[2], 'y', ts);
      kit.cyl('paint', sr * 1.75, sr * 1.75, 0.02, drop[0], lidY, drop[2], 'y', ts, false, { cast: false });
      kit.cyl('galvP', sr * 1.5, sr * 1.5, 0.022, drop[0], lidY + 0.08, drop[2], 'y', ts, false, { cast: false });
      const bolts: Matrix4[] = [];
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; bolts.push(mat4(drop[0] + Math.cos(a) * sr * 1.55, lidY + 0.015, drop[2] + Math.sin(a) * sr * 1.55)); }
      kit.inst(new CylinderGeometry(0.012, 0.012, 0.02, 6), 'steel', bolts, { cast: false });
      // manga flexible entre las dos bridas, con abrazaderas
      const s0 = lidY + 0.091, s1 = tubeBot - 0.091;
      if (s1 - s0 > 0.03) {
        kit.cyl('rubber', sr * 1.05, sr * 1.05, s1 - s0, drop[0], (s0 + s1) / 2, drop[2], 'y', ts);
        for (const yy of [s0 + 0.02, s1 - 0.02]) kit.cyl('galvP', sr * 1.1, sr * 1.1, 0.016, drop[0], yy, drop[2], 'y', ts, false, { cast: false });
      }
      // motorreductor azul coaxial, abridado al extremo del tubo: reductor, motor con aletas y tapa de ventilador
      const E = SCREW_DRIVE_END;
      kit.tube('gearBlue', after(0.214), after(0.33), sr * 1.25, ts);
      kit.tube('gearBlue', after(0.33), after(E - 0.04), sr * 0.92, ts);
      kit.tube('steel', after(E - 0.04), after(E), sr * 0.98, ts);
      const fins: Matrix4[] = [];
      for (let i = 0; i < 3; i++) { const q = after(0.35 + i * 0.035); fins.push(mat4(q[0], q[1], q[2], 0, yaw, Math.PI / 2 + pitch)); }
      kit.inst(new CylinderGeometry(sr * 1.0, sr * 1.0, 0.01, ts), 'gearBlue', fins, { cast: false });
      const tb = after(0.38);
      kit.box('gearBlue', 0.09, 0.06, 0.09, tb[0], tb[1] + sr * 0.95, tb[2], 0.008, [0, yaw, 0], { cast: false });
    }

    // poste de apoyo, vertical y exactamente bajo el eje del tubo: placa base, silleta que toca el tubo y abrazadera
    {
      const sp = screwSupport(cfg, plan);
      kit.bar('galvP', sp.base, [sp.top[0], sp.top[1] - 0.02, sp.top[2]], 0.08);
      kit.boxOn('steel', 0.26, 0.014, 0.26, sp.base[0], 0, sp.base[2], 0, { cast: false });
      kit.cyl('galvP', sr * 1.15, sr * 0.6, 0.06, sp.top[0], sp.top[1] - 0.01, sp.top[2], 'y', ts);
      along(new CylinderGeometry(sr * 1.1, sr * 1.1, 0.05, ts), [sp.top[0], sp.top[1] + sr, sp.top[2]], 'steel', false);
    }
  }
  if (plan.bigBag) buildBigBag(kit, cfg, plan);
  return kit.build('silo');
}

function buildBigBag(kit: Kit, cfg: FiboConfig, plan: Plan) {
  const B = cfg.parts.big_bag_silo;
  const VB = cfg.visual_details.big_bag;
  const { x, z } = plan.bigBag!;
  const fr = B.footprint.x / 2;
  const H = B.height.value;
  const legs: [Vec, Vec][] = [];
  const rings: [Vec, Vec][] = [];
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    pts.push([x + Math.cos(a) * fr, z + Math.sin(a) * fr]);
  }
  for (const [px, pz] of pts.filter((_p, i) => i % 2 === 0)) legs.push([[px, 0, pz], [px, H, pz]]);
  for (let i = 0; i < 8; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 8];
    for (const y of [H * 0.45, H]) rings.push([[ax, y, az], [bx, y, bz]]);
  }
  kit.bars('galvP', legs, VB.frame_section);
  kit.bars('galvP', rings, VB.frame_section * 0.6);
  // bolsa y cono
  const bagTop = H * VB.bag_top_ratio;
  kit.add(new CylinderGeometry(fr * 0.86, fr * 0.8, bagTop - H * 0.45 - 0.1, 8), 'bigBag', mat4(x, (bagTop + H * 0.45 + 0.1) / 2, z, 0, Math.PI / 8, 0));
  kit.add(new CylinderGeometry(fr * 0.8, 0.12, VB.cone_height, 8), 'galvP', mat4(x, H * 0.45 - VB.cone_height / 2 + 0.05, z, 0, Math.PI / 8, 0));
  const r = cfg.parts.big_bag_silo.auger_diameter.value / 2;
  kit.tube('galvP', [x, H * 0.45 - VB.cone_height + 0.1, z], [x * 0.35, cfg.parts.mixer.drum_top_y.value + 0.15, z * 0.3], r, 10);
}

export function buildKiosk(cfg: FiboConfig, sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  // Como en la foto principal: gabinete blanco sobre columna, con el panel del operador retirado dentro de una
  // caja abierta al frente, visera rebatible sostenida por dos resortes a gas y cartel redondo de altura máxima.
  const kit = new Kit(lib, tier);
  const K = cfg.parts.kiosk;
  const VK = cfg.visual_details.kiosk;
  const ps = K.post_section.value;
  const sc = K.screen;
  const cy = K.screen_center_y.value;
  const W = K.hood.w * 0.95, H = 0.96, Dp = 0.5, th = 0.025;
  const y0 = cy - H / 2 + 0.04, y1 = y0 + H;
  const xf = Dp / 2, xb = -Dp / 2;
  // isla de hormigón, placa base abulonada y columna
  kit.boxOn('concrete', K.footprint.x + 0.3, 0.15, K.footprint.z + 0.3, 0, 0, 0, 0.04);
  kit.boxOn('steel', VK.base_size, 0.016, VK.base_size, 0, 0.15, 0, 0);
  const bolts: Matrix4[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bolts.push(mat4(sx * (VK.base_size / 2 - 0.05), 0.176, sz * (VK.base_size / 2 - 0.05)));
  kit.inst(new CylinderGeometry(0.016, 0.016, 0.022, 6), 'galvP', bolts, { cast: false });
  kit.box('kioskWhite', ps * 1.3, y0 - 0.16, ps * 1.3, 0, (y0 + 0.16) / 2, 0, 0.015);
  kit.box('kioskWhite', ps * 2.2, 0.03, ps * 2.2, 0, y0 - 0.015, 0, 0.008);
  // caja: fondo, laterales, piso y techo
  kit.box('kioskWhite', th, H, W, xb + th / 2, (y0 + y1) / 2, 0, 0.008);
  for (const sz of [-1, 1]) kit.box('kioskWhite', Dp, H, th, 0, (y0 + y1) / 2, sz * (W / 2 - th / 2), 0.008);
  kit.box('kioskWhite', Dp, th, W, 0, y0 + th / 2, 0, 0.008);
  kit.box('kioskWhite', Dp, th, W, 0, y1 - th / 2, 0, 0.008);
  // panel del operador, retirado e inclinado hacia el conductor
  const px = xb + 0.2, tilt = 0.14;
  kit.box('kiosk', 0.03, H - 0.1, W - 0.08, px, (y0 + y1) / 2, 0, 0.008, [0, 0, tilt]);
  const onPanel = (dy: number, out: number): [number, number] => [px + 0.02 + out - dy * Math.sin(tilt), (y0 + y1) / 2 + dy * Math.cos(tilt)];
  {
    const [sx2, sy2] = onPanel(cy + 0.03 - (y0 + y1) / 2, 0);
    kit.box('screenBezel', 0.014, sc.h + 0.05, sc.w + 0.05, sx2, sy2, -W * 0.14, 0.004, [0, 0, tilt]);
    kit.add(new PlaneGeometry(sc.w, sc.h), 'screen', mat4(sx2 + 0.009, sy2, -W * 0.14, 0, Math.PI / 2, 0).multiply(mat4(0, 0, 0, -tilt, 0, 0)), { cast: false });
  }
  // lector de tarjeta (siempre), ranura de ticket, pulsadores y parada de emergencia (pulsadores: supuesto)
  const cr = VK.card_reader;
  {
    const [bx2, by2] = onPanel(0.08, cr.d / 2);
    kit.box('screenBezel', cr.d, cr.h, cr.w, bx2, by2, W * 0.24, 0.01, [0, 0, tilt]);
    const [tx2, ty2] = onPanel(-0.12, 0.006);
    kit.box('screenBezel', 0.012, 0.03, 0.16, tx2, ty2, W * 0.24, 0.003, [0, 0, tilt]);
    const [ex, ey] = onPanel(-0.28, 0.02);
    kit.cyl('capYellow', 0.045, 0.045, 0.03, ex, ey, W * 0.24, 'x', 12, false, { cast: false });
    kit.cyl('vibRed', 0.03, 0.03, 0.035, ex + 0.03, ey, W * 0.24, 'x', 12, false, { cast: false });
    const [gx, gy] = onPanel(-0.28, 0.012);
    kit.cyl('hose', 0.022, 0.022, 0.02, gx, gy, W * 0.06, 'x', 10, false, { cast: false });
  }
  if (sel.payment_rfid === true) {
    const rf = VK.rfid_reader;
    const [bx2, by2] = onPanel(0.26, rf.d / 2);
    kit.box('screenBezel', rf.d, rf.h, rf.w, bx2, by2, W * 0.24, 0.01, [0, 0, tilt]);
    kit.box('marking', 0.004, rf.h * 0.5, rf.w * 0.5, bx2 + rf.d / 2 + 0.002, by2, W * 0.24, 0, [0, 0, tilt]);
  }
  if (sel.payment_pos_barcode === true) {
    const bc = VK.barcode_scanner;
    const [bx2, by2] = onPanel(-0.3, bc.d / 2);
    kit.box('steel', bc.d, bc.h, bc.w, bx2, by2, -W * 0.14, 0.012, [0, 0, tilt]);
  }
  // visera rebatible: bisagra en el canto superior del frente, levantada, con dos resortes a gas
  {
    const va = 0.3, vl = 0.62;
    const hx = xf - 0.02, hy = y1 + 0.012;
    kit.box('kioskWhite', vl, 0.022, W + 0.04, hx + (vl / 2) * Math.cos(va), hy + (vl / 2) * Math.sin(va), 0, 0.008, [0, 0, va]);
    for (const sz of [-1, 1]) {
      kit.box('kioskWhite', vl, 0.07, 0.02, hx + (vl / 2) * Math.cos(va), hy + (vl / 2) * Math.sin(va) - 0.035, sz * (W / 2 + 0.01), 0.004, [0, 0, va]);
      kit.tube('galvP', [xf - 0.12, y1 - 0.3, sz * (W / 2 - 0.045)], [hx + vl * 0.6 * Math.cos(va), hy + vl * 0.6 * Math.sin(va) - 0.03, sz * (W / 2 - 0.045)], 0.009, 6, { cast: false });
    }
    kit.cyl('steel', 0.012, 0.012, W, hx, hy, 0, 'z', 6, false, { cast: false });
  }
  // cartel redondo de altura máxima en el lateral que ve el conductor al llegar (la cifra es la de la foto oficial)
  {
    const side = -plan.vehicle.dir;
    const g = new CircleGeometry(0.16, 24);
    if (side < 0) g.rotateY(Math.PI);
    kit.add(g, 'signRound', mat4(0.02, y1 - 0.24, side * (W / 2 + 0.004)), { cast: false });
  }
  const g = kit.build('kiosk');
  g.position.set(plan.kiosk.x, 0, plan.kiosk.z);
  return g;
}

export function buildWater(cfg: FiboConfig, _sel: Selection, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  // Publicado por fibo: tanque de reciclado de 3 cámaras, filtros de lamelas y circuito cerrado. El resto
  // (bomba sumergible, recorrido de la cañería, manguera de lavado, válvulas) es supuesto: ver NOTAS.md.
  const kit = new Kit(lib, tier);
  const T = cfg.parts.recycling_tank;
  const VT = cfg.visual_details.recycling_tank;
  const { x, z, sizeX, sizeZ } = plan.tank;
  const h = T.height.value;
  const w = VT.wall;
  const alongX = sizeX >= sizeZ;
  const span = alongX ? sizeX : sizeZ, width = alongX ? sizeZ : sizeX;
  // Coordenadas locales del tanque: u a lo largo (crece hacia la planta), v a lo ancho.
  const toPlant = (alongX ? x : z) < 0 ? 1 : -1;
  const P = (u: number, y: number, vv: number): Vec => (alongX ? [x + toPlant * u, y, z + vv] : [x + vv, y, z + toPlant * u]);
  const bx = (mat: Parameters<Kit['box']>[0], lu: number, hh: number, lv: number, u: number, y: number, vv: number, r = 0, opts?: { cast?: boolean }) => {
    const p = P(u, y, vv);
    kit.box(mat, alongX ? lu : lv, hh, alongX ? lv : lu, p[0], p[1], p[2], r, [0, 0, 0], opts);
  };
  const st = plan.stairs[0];
  const e = st && st.zTop > 0 ? -1 : 1; // lado de la cañería: el extremo de la plataforma opuesto a la escalera
  const ev = alongX ? e : -e; // ese mismo lado en la coordenada v del tanque
  const hu = span / 2, hv = width / 2;
  // patines, paredes con nervios, marco superior y cáncamos de izaje
  for (const sv of [-1, 1]) bx('steel', span + 0.1, 0.05, 0.1, 0, 0.025, sv * (hv - 0.2), 0.008, { cast: false });
  const y0 = 0.05;
  bx('paintFlat', span, h - y0, w, 0, (h + y0) / 2, -hv + w / 2, 0.012);
  bx('paintFlat', span, h - y0, w, 0, (h + y0) / 2, hv - w / 2, 0.012);
  bx('paintFlat', w, h - y0, width - w * 2, -hu + w / 2, (h + y0) / 2, 0, 0.012);
  bx('paintFlat', w, h - y0, width - w * 2, hu - w / 2, (h + y0) / 2, 0, 0.012);
  bx('paint', span, 0.05, width, 0, y0 + 0.025, 0);
  const ribs: Matrix4[] = [], ribsEnd: Matrix4[] = [];
  const nRib = Math.max(3, Math.round(span / 0.6));
  for (let i = 0; i <= nRib; i++) for (const sv of [-1, 1]) { const p = P(-hu + 0.04 + ((span - 0.08) * i) / nRib, (h + y0) / 2 - 0.03, sv * (hv + 0.02)); ribs.push(mat4(p[0], p[1], p[2])); }
  for (const su of [-1, 1]) for (const vv of [-hv * 0.4, hv * 0.4]) { const p = P(su * (hu + 0.02), (h + y0) / 2 - 0.03, vv); ribsEnd.push(mat4(p[0], p[1], p[2])); }
  kit.inst(kit.rboxGeom(alongX ? 0.05 : 0.04, h - y0 - 0.1, alongX ? 0.04 : 0.05, 0.008), 'paint', ribs, { cast: false });
  kit.inst(kit.rboxGeom(alongX ? 0.04 : 0.05, h - y0 - 0.1, alongX ? 0.05 : 0.04, 0.008), 'paint', ribsEnd, { cast: false });
  const lip = 0.09;
  for (const sv of [-1, 1]) bx('paint', span + 0.06, 0.04, lip, 0, h + 0.005, sv * (hv - lip / 2 + 0.03), 0.01, { cast: false });
  for (const su of [-1, 1]) bx('paint', lip, 0.04, width + 0.06, su * (hu - lip / 2 + 0.03), h + 0.005, 0, 0.01, { cast: false });
  const eyes: Matrix4[] = [];
  for (const su of [-1, 1]) for (const sv of [-1, 1]) { const p = P(su * (hu - 0.14), h + 0.085, sv * (hv - 0.02)); eyes.push(mat4(p[0], p[1], p[2], 0, alongX ? 0 : Math.PI / 2, 0)); }
  kit.inst(new TorusGeometry(0.045, 0.014, 6, 12), 'steel', eyes, { cast: false });

  // 3 cámaras con tabiques de rebalse (escotadura alternada) y agua cada vez más limpia: la 1 (junto a la
  // planta) recibe el lavado, la 2 decanta con el paquete de lamelas, de la 3 se bombea.
  const ch = T.chambers.value;
  const cross = width - w * 2;
  const notch = 0.35;
  const wl = h - VT.water_below_top;
  const uOf = (k: number) => hu - (span * (k + 0.5)) / ch; // centro de la cámara k (0 = junto a la planta)
  for (let i = 1; i < ch; i++) {
    const u = hu - (span * i) / ch;
    const off = (i % 2 ? 1 : -1) * notch / 2;
    bx('paint', w * 0.8, h * 0.95 - y0, cross - notch, u, (h * 0.95 + y0) / 2, off, 0.01);
    bx('paint', w * 0.8, wl - 0.04 - y0, notch, u, (wl - 0.04 + y0) / 2, -Math.sign(off) * (cross - notch) / 2, 0.01);
  }
  const keys = ['waterDirty', 'waterMid', 'water'] as const;
  for (let k = 0; k < ch; k++) bx(keys[Math.min(k, 2)], span / ch - w, 0.01, cross, uOf(k), wl - k * 0.015, 0, 0, { cast: false });
  if (ch >= 3) {
    // paquete de lamelas inclinadas (publicado: "filters / lamellas") asomando en la cámara 2
    const lam: Matrix4[] = [];
    const cw = span / ch - w - 0.2;
    for (let i = 0; i < 9; i++) { const p = P(uOf(1) - cw / 2 + (cw * (i + 0.5)) / 9, wl - 0.12, 0); lam.push(mat4(p[0], p[1], p[2], alongX ? 0 : toPlant * 0.6, 0, alongX ? toPlant * -0.6 : 0)); }
    kit.inst(new BoxGeometry(alongX ? 0.006 : cross - 0.16, 0.36, alongX ? cross - 0.16 : 0.006), 'galvP', lam, { cast: false });
  }

  // Bomba sumergible en la cámara 3: cuerpo, asa y cadena de izaje; impulsión por el borde del tanque con
  // soportes, válvula mariposa y bridas; puente de cañería sobre el pasillo y bajada a la tapa del mezclador
  const pr = 0.032; // cañería DN50 (supuesto)
  const pipe = (pts: Vec[], mat: Parameters<Kit['box']>[0] = 'galvP', r = pr) => {
    for (let i = 0; i < pts.length - 1; i++) kit.tube(mat, pts[i], pts[i + 1], r, 8);
    // codos: esfera aproximada con un cilindro corto en cada quiebre
    for (let i = 1; i < pts.length - 1; i++) kit.cyl(mat, r * 1.25, r * 1.25, r * 2.6, pts[i][0], pts[i][1], pts[i][2], 'y', 8, false, { cast: false });
  };
  const flange = (p: Vec, axis: 'x' | 'y' | 'z') => kit.cyl('galvP', pr * 1.9, pr * 1.9, 0.024, p[0], p[1], p[2], axis, 10, false, { cast: false });
  const uAxis: 'x' | 'z' = alongX ? 'x' : 'z';
  {
    const u3 = uOf(ch - 1), vp = ev * (hv - 0.3);
    const pump = P(u3, wl - 0.2, vp);
    kit.cyl('steel', 0.11, 0.12, 0.4, pump[0], pump[1], pump[2], 'y', 12);
    kit.cyl('gearBlue', 0.1, 0.1, 0.1, pump[0], wl + 0.03, pump[2], 'y', 12);
    kit.add(new TorusGeometry(0.05, 0.01, 5, 10, Math.PI), 'steel', mat4(pump[0], wl + 0.08, pump[2], 0, alongX ? 0 : Math.PI / 2, 0), { cast: false });
    const hook = P(u3, h + 0.06, ev * (hv - 0.04));
    kit.tube('steel', [pump[0], wl + 0.13, pump[2]], hook, 0.006, 4, { cast: false });
    const yr = h + 0.2; // sobre el marco del tanque
    const vr = ev * (hv - 0.045);
    const r1 = P(u3 + 0.14, wl - 0.05, vp), r2 = P(u3 + 0.14, yr, vp), r3 = P(u3 + 0.14, yr, vr), r4 = P(hu - 0.1, yr, vr);
    const sv = plan.service;
    const yb = sv.deckY + cfg.visual_details.mixer.railing_height + 0.2; // por encima de la baranda
    const zEnd = e * (plan.mixerSection.l / 2 - 0.035);
    const rD = plan.model.geometry_3d.mixer_drum_diameter / 2;
    const r5 = P(hu - 0.1, yb, vr);
    const b1: Vec = [sv.xOut + 0.035, yb, zEnd], b2: Vec = [-rD * 0.62, yb, zEnd], b3: Vec = [-rD * 0.62, yb, e * rD * 0.5];
    const lid = cfg.parts.mixer.drum_top_y.value;
    const b4: Vec = [b3[0], lid + 0.07, b3[2]];
    pipe([r1, r2, r3, r4, r5, b1, b2, b3, b4]);
    kit.cyl('paint', pr * 2.2, pr * 2.2, 0.06, b4[0], lid + 0.04, b4[2], 'y', 10);
    flange([b4[0], lid + 0.09, b4[2]], 'y');
    // bridas, válvula mariposa con palanca y soportes sobre el marco
    const pv = P(hu - 0.55, yr, vr);
    flange(P(u3 + 0.5, yr, vr), uAxis);
    flange(P(hu - 0.42, yr, vr), uAxis);
    flange(P(hu - 0.68, yr, vr), uAxis);
    kit.cyl('gearBlue', pr * 1.7, pr * 1.7, 0.1, pv[0], pv[1], pv[2], uAxis, 10);
    kit.tube('steel', [pv[0], pv[1], pv[2]], [pv[0], pv[1] + 0.14, pv[2]], 0.01, 5, { cast: false });
    kit.box('vibRed', alongX ? 0.2 : 0.03, 0.02, alongX ? 0.03 : 0.2, pv[0], pv[1] + 0.15, pv[2], 0.004, [0, 0, 0], { cast: false });
    const sup: [Vec, Vec][] = [];
    const nSup = Math.max(2, Math.round((hu - 0.1 - u3) / 0.9));
    for (let i = 0; i <= nSup; i++) { const u = u3 + 0.3 + ((hu - 0.35 - u3 - 0.3) * i) / nSup; sup.push([P(u, h + 0.02, vr), P(u, yr - pr, vr)]); }
    kit.bars('galvP', sup, 0.03, false, { cast: false });
    // columna del puente en la esquina del tanque y ménsula en el poste de la plataforma
    const col = P(hu + 0.06, 0, vr);
    kit.bar('galvP', col, [col[0], yb - 0.06, col[2]], 0.06);
    kit.boxOn('steel', 0.18, 0.014, 0.18, col[0], 0, col[2], 0, { cast: false });
    kit.bar('galvP', [col[0], yb - 0.06, col[2]], [r5[0], yb - 0.06, r5[2]], 0.04, { cast: false });
    kit.bar('paint', [b1[0], sv.deckY + cfg.visual_details.mixer.railing_height, zEnd], [b1[0], yb - pr, zEnd], 0.035, { cast: false });
    kit.bar('paint', [b2[0], sv.deckY + cfg.visual_details.mixer.railing_height, zEnd], [b2[0], yb - pr, zEnd], 0.035, { cast: false });
    // cable de la bomba: sube con la impulsión, sigue por el borde y baja al arrancador en la cabecera del tanque
    const c0 = P(u3 + 0.05, wl + 0.08, vp), c1 = P(u3 + 0.05, h + 0.09, vr - ev * 0.05), c2 = P(hu - 0.02, h + 0.09, vr - ev * 0.05), c3 = P(hu + 0.035, h + 0.09, vr - ev * 0.05), c4 = P(hu + 0.035, 0.95, vr - ev * 0.2);
    pipe([[pump[0], wl + 0.08, pump[2]], c0, c1, c2, c3, c4], 'rubber', 0.011);
    const sb = P(hu + 0.08, 0.8, vr - ev * 0.2);
    kit.box('kioskWhite', alongX ? 0.12 : 0.3, 0.38, alongX ? 0.3 : 0.12, sb[0], sb[1], sb[2], 0.012);
    const kn = P(hu + 0.145, 0.86, vr - ev * 0.2);
    kit.box('capYellow', 0.05, 0.05, 0.05, kn[0], kn[1], kn[2], 0.008, [0, 0, 0], { cast: false });
    kit.cyl('vibRed', 0.016, 0.016, 0.03, kn[0] + (alongX ? toPlant * 0.03 : 0), kn[1], kn[2] + (alongX ? 0 : toPlant * 0.03), uAxis, 8, false, { cast: false });
  }
  // Manguera de lavado (verde, como las de la foto de Videbaek): sale del desagüe bajo el mezclador con abrazadera,
  // baja por fuera del bastidor, corre apoyada en la losa y entra a la cámara 1 del tanque por una brida.
  // Recorrido en pipes.ts (testeado contra columnas y postes). No va con la canaleta telescópica.
  if (!plan.tank.chute) {
    const wh = washHose(cfg, plan), hr = wh.radius;
    for (const sg of wh.segs) kit.tube('hose', sg.a, sg.b, hr, 10);
    kit.inst(new SphereGeometry(hr * 1.02, 10, 8), 'hose', wh.pts.slice(1, -1).map((p) => mat4(p[0], p[1], p[2])), { cast: false });
    // desagüe del mezclador: tubuladura con abrazadera
    const d0 = wh.pts[0];
    kit.cyl('steel', hr * 1.25, hr * 1.25, 0.1, d0[0], d0[1] + 0.03, d0[2], 'y', 10);
    kit.cyl('galvP', hr * 1.3, hr * 1.3, 0.025, d0[0], d0[1] - 0.04, d0[2], 'y', 10, false, { cast: false });
    // entrada al tanque: brida sobre la pared de cabecera y abrazadera
    const dn = wh.pts[wh.pts.length - 1], dp = wh.pts[wh.pts.length - 2];
    const ix = wh.inletAxis === 'x' ? wh.inward : 0, iz = wh.inletAxis === 'z' ? wh.inward : 0;
    kit.cyl('galvP', hr * 2, hr * 2, 0.024, dn[0] - ix * 0.035, dn[1], dn[2] - iz * 0.035, wh.inletAxis, 12, false, { cast: false });
    kit.cyl('galvP', hr * 1.3, hr * 1.3, 0.025, dp[0] + ix * 0.03, dp[1], dp[2] + iz * 0.03, wh.inletAxis, 10, false, { cast: false });
  }
  // válvula de purga de lodos al pie de la cámara 1 (lado opuesto a la cañería)
  {
    const p = P(uOf(0), 0.2, -ev * (hv + 0.09));
    kit.cyl('galvP', 0.035, 0.035, 0.18, p[0], p[1], p[2], alongX ? 'z' : 'x', 8);
    const q = P(uOf(0), 0.2, -ev * (hv + 0.2));
    kit.cyl('steel', 0.05, 0.05, 0.07, q[0], q[1], q[2], alongX ? 'z' : 'x', 8);
    kit.box('vibRed', alongX ? 0.16 : 0.025, 0.02, alongX ? 0.025 : 0.16, q[0], q[1] + 0.07, q[2], 0.004, [0, 0, 0], { cast: false });
  }
  // canaleta telescópica: desde la planta hasta el tanque
  if (plan.tank.chute) {
    const fromX = plan.service.xOut - 0.1 + 0.6, toX = x + sizeX / 2 - 0.3;
    const cy0 = 0.95, cy1 = h + 0.1;
    const len = Math.hypot(fromX - toX, cy0 - cy1);
    const ang = Math.atan2(cy0 - cy1, fromX - toX);
    const cx = (fromX + toX) / 2, cyy = (cy0 + cy1) / 2;
    const zc = z - ev * 0.2;
    kit.boxM('galvP', len, 0.03, VT.chute_width, cx, cyy, zc, [0, 0, ang]);
    for (const s of [-1, 1]) kit.boxM('galvP', len, 0.16, 0.02, cx, cyy + 0.07, zc + s * VT.chute_width / 2, [0, 0, ang]);
    // V-010: poste de apoyo bajo el centro de la canaleta, con un travesaño que la recibe
    kit.bar('galvP', [cx, 0, zc], [cx, cyy - 0.06, zc], 0.06);
    kit.box('galvP', 0.08, 0.04, VT.chute_width + 0.08, cx, cyy - 0.04, zc, 0);
  }
  // Accesorios en las posiciones del plan (sin choques, ver plan.ts)
  for (const wp of plan.waterParts) {
    if (wp.name === 'pump') {
      // bomba centrífuga de agua reciclada: base, voluta, motor azul, aspiración al tanque e impulsión con brida
      kit.boxOn('steel', wp.w, 0.05, wp.d, wp.x, 0, wp.z, 0.01);
      kit.cyl('steel', wp.h * 0.42, wp.h * 0.42, 0.14, wp.x - wp.w * 0.28, 0.05 + wp.h * 0.45, wp.z, 'x', 14);
      kit.cyl('gearBlue', wp.h * 0.3, wp.h * 0.3, wp.w * 0.5, wp.x + wp.w * 0.1, 0.05 + wp.h * 0.45, wp.z, 'x', 14);
      kit.cyl('steel', wp.h * 0.32, wp.h * 0.32, 0.05, wp.x + wp.w * 0.37, 0.05 + wp.h * 0.45, wp.z, 'x', 14);
      kit.box('steel', 0.1, 0.07, 0.1, wp.x + wp.w * 0.1, 0.05 + wp.h * 0.78, wp.z, 0.01);
      const zw = z - sizeZ / 2;
      pipe([[wp.x - wp.w * 0.28, 0.05 + wp.h * 0.45, wp.z], [wp.x - wp.w * 0.28, 0.05 + wp.h * 0.45, zw - 0.25], [wp.x - wp.w * 0.28, 0.35, zw - 0.25], [wp.x - wp.w * 0.28, 0.35, zw + 0.02]]);
      flange([wp.x - wp.w * 0.28, 0.35, zw - 0.02], 'z');
      kit.tube('galvP', [wp.x - wp.w * 0.28, 0.05 + wp.h * 0.85, wp.z], [wp.x - wp.w * 0.28, 0.05 + wp.h * 1.3, wp.z], pr, 8);
      flange([wp.x - wp.w * 0.28, 0.05 + wp.h * 1.3, wp.z], 'y');
    } else if (wp.name === 'ph') {
      // neutralizador de pH: gabinete con visor y bidón dosificador
      kit.boxOn('kioskWhite', wp.w, wp.h, wp.d * 0.55, wp.x, 0, wp.z - wp.d * 0.2, 0.03);
      kit.box('screenBezel', 0.22, 0.16, 0.01, wp.x, wp.h * 0.75, wp.z - wp.d * 0.2 - wp.d * 0.275 - 0.005);
      kit.box('steel', 0.03, 0.14, 0.02, wp.x + wp.w * 0.36, wp.h * 0.5, wp.z - wp.d * 0.2 - wp.d * 0.275 - 0.01, 0.004);
      kit.cyl('ibc', 0.14, 0.14, 0.45, wp.x, 0.225, wp.z + wp.d * 0.28, 'y', 12);
      kit.cyl('vibRed', 0.04, 0.04, 0.03, wp.x, 0.465, wp.z + wp.d * 0.28, 'y', 8, false, { cast: false });
      pipe([[wp.x, 0.4, wp.z + wp.d * 0.28], [wp.x, 0.4, z - sizeZ / 2 - 0.1], [wp.x, h + 0.1, z - sizeZ / 2 - 0.1], [wp.x, h + 0.1, z - sizeZ / 2 + 0.15]], 'hose', 0.012);
    } else {
      // tanque de reserva: cuerpo con nervios, tapa y caño de interconexión
      kit.boxOn('paint', wp.w, wp.h, wp.d, wp.x, 0, wp.z, 0.05);
      kit.box('paint', wp.w + 0.05, 0.04, wp.d + 0.05, wp.x, wp.h + 0.01, wp.z, 0.012);
      const rb: Matrix4[] = [];
      for (let i = 0; i < 3; i++) for (const sz of [-1, 1]) rb.push(mat4(wp.x - wp.w / 2 + (wp.w * (i + 0.5)) / 3, wp.h / 2, wp.z + sz * (wp.d / 2 + 0.018)));
      kit.inst(kit.rboxGeom(0.05, wp.h - 0.16, 0.036, 0.008), 'paint', rb, { cast: false });
      kit.cyl('steel', 0.2, 0.2, 0.04, wp.x, wp.h + 0.05, wp.z, 'y', 14);
      kit.tube('galvP', [wp.x + wp.w / 2 - 0.02, 0.3, wp.z], [x - sizeX / 2 + 0.02, 0.3, wp.z], pr, 8);
    }
  }
  return kit.build('water');
}

export function buildExtras(cfg: FiboConfig, plan: Plan, lib: MaterialLib, tier: TierSettings): Group {
  const kit = new Kit(lib, tier);
  const VG = cfg.visual_details.generator;
  if (plan.generator) {
    const { x, z, size } = plan.generator;
    kit.boxOn('steel', size.x + 0.1, VG.base_h, size.z + 0.1, x, 0, z, 0.02);
    kit.boxOn('grating', size.x, size.h - VG.base_h, size.z, x, VG.base_h, z, 0.06);
    // rejillas
    const vents: Matrix4[] = [];
    for (let i = 0; i < 6; i++) vents.push(mat4(x - size.x * 0.32 + i * 0.07, size.h * 0.55, z + size.z / 2 + 0.004));
    kit.inst(new PlaneGeometry(0.035, size.h * 0.45), 'steel', vents, { cast: false });
    kit.cyl('steel', 0.06, 0.06, 0.35, x + size.x * 0.35, size.h + 0.17, z, 'y', 10);
  }
  const ibc = cfg.parts.small_equipment.additive_ibc;
  const VI = cfg.visual_details.ibc;
  for (const b of plan.ibcs) {
    kit.boxOn('galvP', ibc.w, VI.pallet_h, ibc.d, b.x, 0, b.z, 0.01);
    kit.boxOn('ibc', ibc.w - 0.06, ibc.h - VI.pallet_h - 0.04, ibc.d - 0.06, b.x, VI.pallet_h, b.z, 0.08);
    const bars: [Vec, Vec][] = [];
    const hx = ibc.w / 2, hz = ibc.d / 2, y0 = VI.pallet_h, y1 = ibc.h;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bars.push([[b.x + sx * hx, y0, b.z + sz * hz], [b.x + sx * hx, y1, b.z + sz * hz]]);
    for (const y of [y0 + (y1 - y0) / 2, y1]) {
      bars.push([[b.x - hx, y, b.z - hz], [b.x + hx, y, b.z - hz]], [[b.x - hx, y, b.z + hz], [b.x + hx, y, b.z + hz]]);
      bars.push([[b.x - hx, y, b.z - hz], [b.x - hx, y, b.z + hz]], [[b.x + hx, y, b.z - hz], [b.x + hx, y, b.z + hz]]);
    }
    kit.bars('galvP', bars, VI.cage_tube * 2, true, { cast: false });
    kit.cyl('steel', 0.08, 0.08, 0.06, b.x, ibc.h + 0.01, b.z, 'y', 10);
  }
  return kit.build('extras');
}
