// Generadores de encuadres a partir del plan de la escena (x: hacia el carril, y: arriba, z: largo de la planta).
const r2 = (n) => Math.round(n * 100) / 100;
function center(P) { const b = P.plantBox; return [(b.xMin + P.conveyor.endX) / 2, 2.2, (b.zMin + b.zMax) / 2 + (P.silo.z - (b.zMin + b.zMax) / 2) * 0.25]; }
function radius(P) { const b = P.plantBox; return Math.max(P.conveyor.endX - b.xMin, b.zMax - b.zMin, 12) * 0.5 + 6; }
function orbit(P) {
  const c = center(P), R = radius(P), out = [];
  for (const [el, tag] of [[14, 'lo'], [42, 'hi']]) for (let i = 0; i < 8; i++) {
    const az = (i * 45) * Math.PI / 180, e = el * Math.PI / 180, d = R * 1.9;
    out.push({ n: `orb-${tag}-${i * 45}`, pos: [c[0] + d * Math.cos(e) * Math.cos(az), c[1] + d * Math.sin(e), c[2] + d * Math.cos(e) * Math.sin(az)], tgt: c });
  }
  return out;
}
function person(P) {
  const c = center(P), R = radius(P) * 0.95, out = [];
  for (let i = 0; i < 8; i++) { const az = (i * 45 + 22) * Math.PI / 180; out.push({ n: `per-${i * 45 + 22}`, pos: [c[0] + R * Math.cos(az), 1.6, c[2] + R * Math.sin(az)], tgt: [c[0], 2.4, c[2]] }); }
  return out;
}
function top(P) { const c = center(P), R = radius(P); return [{ n: 'top', pos: [c[0] + 0.01, R * 3.4, c[2] + 0.01], tgt: [c[0], 0, c[2]] }, { n: 'top-yard', pos: [c[0] + 0.01, 62, c[2] + 0.02], tgt: [c[0], 0, c[2]] }]; }
function subsystems(P) {
  const s = P.silo, sr = s.variant.diameter / 2, roof = s.variant.roof_y, tip = s.variant.cone_tip_y;
  const b = P.plantBox, cv = P.conveyor, k = P.kiosk, t = P.tank, v = P.vehicle;
  const zc = (b.zMin + b.zMax) / 2, o = [];
  const add = (n, pos, tgt) => o.push({ n, pos, tgt });
  // silo
  add('silo-cono-a', [s.x + 3.2, tip + 0.6, s.z + 3.2], [s.x, tip + 0.4, s.z]);
  add('silo-cono-b', [s.x - 3.2, tip + 0.2, s.z - 3.0], [s.x, tip + 0.5, s.z]);
  add('silo-patas', [s.x + 4.5, 1.2, s.z - 4.0], [s.x, 1.6, s.z]);
  add('silo-patas-b', [s.x - 1.5, 0.9, s.z + 5.0], [s.x, 1.8, s.z]);
  add('silo-escalera', [s.x + 5.5, roof * 0.55, s.z + 5.5], [s.x, roof * 0.55, s.z]);
  add('silo-escalera-b', [s.x - 5.5, roof * 0.5, s.z + 5.5], [s.x, roof * 0.55, s.z]);
  add('silo-techo', [s.x + 3.8, roof + 3.0, s.z + 3.8], [s.x, roof + 0.3, s.z]);
  add('silo-techo-b', [s.x - 3.8, roof + 2.2, s.z - 3.6], [s.x, roof + 0.3, s.z]);
  add('silo-entero', [s.x + 9, 4, s.z + 9], [s.x, roof * 0.5, s.z]);
  // tornillo de cemento (silo -> mezclador)
  add('tornillo-a', [s.x + 0.5, tip + 2.5, s.z + 5.5], [s.x / 2, tip + 0.6, s.z / 2 + cv.inlet.z / 2]);
  add('tornillo-b', [s.x - 4.5, tip + 3.0, s.z - 0.5], [s.x / 2, tip + 0.8, s.z / 2 + cv.inlet.z / 2]);
  add('tornillo-entrada', [2.6, 4.6, cv.inlet.z + 2.6], [0, 2.9, cv.inlet.z]);
  add('tornillo-entrada-b', [-2.6, 4.2, cv.inlet.z + 2.4], [0, 2.9, cv.inlet.z]);
  // mezclador
  add('mezclador-a', [4.2, 4.6, cv.inlet.z - 4.2], [0, 2.4, cv.inlet.z]);
  add('mezclador-b', [-5.0, 4.2, cv.inlet.z - 3.5], [0, 2.4, cv.inlet.z]);
  add('mezclador-c', [-5.0, 3.6, cv.inlet.z + 3.8], [0, 2.4, cv.inlet.z]);
  add('mezclador-arriba', [0.6, 8.5, cv.inlet.z + 0.6], [0, 2.5, cv.inlet.z]);
  add('mezclador-bajo', [3.4, 0.7, cv.inlet.z - 2.8], [0, 1.2, cv.inlet.z]);
  add('mezclador-bajo-b', [-3.6, 0.7, cv.inlet.z + 2.6], [0, 1.3, cv.inlet.z]);
  // tolvas / cuerpo: recorrido por ambos lados
  for (const [i, f] of [[0, 0.15], [1, 0.5], [2, 0.85]]) {
    const z = b.zMin + (b.zMax - b.zMin) * f;
    add(`tolvas-E${i}`, [b.xMax + 5.5, 3.2, z + 1.5], [0, 1.9, z]);
    add(`tolvas-O${i}`, [b.xMin - 5.5, 3.2, z - 1.5], [0, 1.9, z]);
    add(`tolvas-top${i}`, [1.2, P.rimTop + 5.5, z + 0.8], [0, P.rimTop - 0.5, z]);
    add(`tolvas-bajo${i}`, [b.xMax + 3.0, 0.6, z + 1.0], [0, 1.1, z]);
  }
  add('extremo-zmin', [1.5, 2.6, b.zMin - 6], [0, 2, b.zMin]);
  add('extremo-zmax', [-1.5, 2.6, b.zMax + 6], [0, 2, b.zMax]);
  for (const st of P.stairs) add(`escalera-${st.side}`, [st.x + st.side * 3.5, 2.3, st.zTop - st.dir * 3.2], [st.x, st.topY * 0.6, st.zTop - st.dir * 1.0]);
  // tanque de agua y cañerías
  add('tanque-a', [t.x - 3.5, 2.6, t.z - 3.5], [t.x, 0.8, t.z]);
  add('tanque-b', [t.x + 1.0, 3.2, t.z + 4.0], [t.x, 0.8, t.z]);
  add('tanque-c', [t.x - 1.0, 4.5, t.z + 0.3], [t.x, 0.5, t.z]);
  add('agua-canerias', [t.x + 0.5, 2.4, t.z - 4.2], [(t.x + b.xMin) / 2, 1.5, t.z]);
  for (const w of P.waterParts) add(`agua-${w.name}`, [w.x - 2.6, w.h + 1.6, w.z + 2.6], [w.x, w.h / 2, w.z]);
  if (P.bigBag) { add('bigbag-a', [P.bigBag.x + 4, 3.2, P.bigBag.z + 4], [P.bigBag.x, 2, P.bigBag.z]); add('bigbag-b', [P.bigBag.x - 4, 2.2, P.bigBag.z - 4], [P.bigBag.x, 2, P.bigBag.z]); }
  // cinta de descarga
  const iz = cv.inlet.z, mx = (cv.inlet.x + cv.endX) / 2, my = (cv.inlet.y + cv.outletY) / 2;
  add('cinta-cola', [2.8, 1.5, iz - 3.2], [0.4, cv.inlet.y + 0.2, iz]);
  add('cinta-cola-b', [2.6, 1.3, iz + 3.0], [0.4, cv.inlet.y + 0.2, iz]);
  add('cinta-media-a', [mx, my + 1.4, iz - 4.5], [mx, my, iz]);
  add('cinta-media-b', [mx, my + 1.4, iz + 4.5], [mx, my, iz]);
  add('cinta-bajo', [mx + 1.5, 0.5, iz - 3.2], [mx, my * 0.6, iz]);
  add('cinta-larga', [cv.endX + 3.5, cv.outletY + 2.4, iz + 2.2], [mx, my, iz]);
  add('cabezal-a', [cv.endX + 2.6, cv.outletY + 1.0, iz - 2.6], [cv.endX - 0.3, cv.outletY - 0.2, iz]);
  add('cabezal-b', [cv.endX - 1.0, cv.outletY + 1.6, iz + 3.0], [cv.endX - 0.2, cv.outletY - 0.3, iz]);
  add('cabezal-bajo', [cv.endX + 0.4, 0.5, iz - 2.4], [cv.endX, cv.outletY - 0.2, iz]);
  // vehículo
  add('vehiculo-lado', [v.x + 6.5, 1.5, v.z], [v.x, 1.1, v.z]);
  add('vehiculo-lado-b', [v.x - 5.0, 1.3, v.z - 0.2], [v.x, 1.0, v.z]);
  add('vehiculo-frente', [v.x + 0.3, 1.5, v.z + 7.5], [v.x, 1.0, v.z]);
  add('vehiculo-atras', [v.x - 0.3, 1.6, v.z - 7.5], [v.x, 1.2, v.z]);
  add('vehiculo-caja', [v.x + 2.2, 4.6, iz - 3.0], [v.x, 1.2, iz]);
  add('vehiculo-ruedas', [v.x + 3.4, 0.35, v.z + 1.5], [v.x, 0.35, v.z]);
  add('vehiculo-ruedas-b', [v.x - 3.0, 0.3, v.z - 2.2], [v.x, 0.35, v.z]);
  // kiosco
  add('kiosco-frente', [k.x + 2.6, 1.7, k.z + 0.2], [k.x, 1.3, k.z]);
  add('kiosco-atras', [k.x - 2.6, 1.7, k.z - 0.4], [k.x, 1.3, k.z]);
  add('kiosco-lado', [k.x + 0.3, 1.7, k.z + 2.8], [k.x, 1.3, k.z]);
  add('kiosco-lado-b', [k.x + 1.2, 2.6, k.z - 2.6], [k.x, 1.2, k.z]);
  add('kiosco-base', [k.x + 1.5, 0.4, k.z + 1.5], [k.x, 0.3, k.z]);
  return o;
}
function yard(P) {
  const [x0, x1, z0, z1] = P.info.yard, v = P.vehicle, o = [];
  const add = (n, pos, tgt) => o.push({ n, pos, tgt });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // esquinas del predio mirando hacia adentro y hacia afuera
  for (const [i, [x, z]] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].entries()) {
    add(`predio-esq${i}-in`, [x + (x < cx ? 1.5 : -1.5), 1.6, z + (z < cz ? 1.5 : -1.5)], [cx, 1.5, cz]);
    add(`predio-esq${i}-out`, [cx + (x - cx) * 0.5, 2.2, cz + (z - cz) * 0.5], [x + (x - cx) * 0.6, 1.2, z + (z - cz) * 0.6]);
    add(`cerco-esq${i}`, [x + (x < cx ? 4 : -4), 2.5, z + (z < cz ? 4 : -4)], [x, 0.8, z]);
  }
  // carril de punta a punta
  add('carril-entrada', [v.x, 1.6, z0 + 1.0], [v.x, 0.6, cz]);
  add('carril-salida', [v.x, 1.6, z1 - 1.0], [v.x, 0.6, cz]);
  add('carril-porton-a', [v.x + 3, 2.2, z0 + 5], [v.x, 0.8, z0]);
  add('carril-porton-b', [v.x - 3, 2.2, z1 - 5], [v.x, 0.8, z1]);
  add('carril-fuera-a', [v.x + 1, 1.6, z0 - 9], [v.x, 1, z0]);
  add('carril-fuera-b', [v.x - 1, 1.6, z1 + 9], [v.x, 1, z1]);
  add('carril-rasante-a', [v.x + 2.0, 0.25, v.z - 6], [v.x, 0.05, v.z + 3]);
  add('carril-rasante-b', [v.x - 1.6, 0.25, v.z + 8], [v.x, 0.05, v.z - 2]);
  add('carril-cenital-a', [v.x + 0.01, 9, v.z - 5], [v.x, 0, v.z - 5]);
  add('carril-cenital-b', [v.x + 0.01, 9, v.z + 6], [v.x, 0, v.z + 6]);
  add('losa-rasante-a', [x0 + 2, 0.3, cz - 3], [0, 0.05, cz]);
  add('losa-rasante-b', [2, 0.3, z0 + 2], [0, 0.05, cz]);
  add('losa-cenital', [0.01, 16, cz], [0, 0, cz]);
  // horizonte en las 4 direcciones desde el centro, y desde lejos
  for (const [i, [dx, dz]] of [[1, 0], [0, 1], [-1, 0], [0, -1]].entries()) add(`horizonte-${i}`, [cx - dx * 4, 3.0, cz - dz * 4], [cx + dx * 40, 3.5, cz + dz * 40]);
  for (const [i, [dx, dz]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) add(`lejos-${i}`, [cx + dx * 34, 9, cz + dz * 34], [cx, 2, cz]);
  add('cielo', [cx, 2, cz], [cx + 10, 30, cz + 6]);
  return o;
}
// Cruces entre silo, carril y vehículo; cabezal de la cinta contra la caja.
function lane(P) {
  const cv = P.conveyor, s = P.silo, v = P.vehicle, e = cv.laneEdgeX, o = [];
  const add = (n, pos, tgt) => o.push({ n, pos, tgt });
  add('silo-carril-top', [e + 0.01, 11, s.z + 0.01], [e, 0, s.z]);
  add('silo-carril-ras', [e + 0.7, 0.5, s.z - 5], [e, 0.3, s.z]);
  add('silo-carril-ras2', [e + 1.6, 1.3, s.z + 4.5], [s.x + 0.8, 1, s.z]);
  add('cabezal-caja-lado', [cv.endX - 0.5, cv.outletY + 0.4, cv.inlet.z - 4.5], [cv.endX - 0.5, cv.outletY - 0.3, cv.inlet.z]);
  add('cabezal-caja-eje', [cv.endX + 5, cv.outletY + 0.3, cv.inlet.z + 0.3], [cv.endX, cv.outletY - 0.3, cv.inlet.z]);
  add('cabezal-caja-top', [cv.endX + 0.01, cv.outletY + 5, cv.inlet.z], [cv.endX, 0.8, cv.inlet.z]);
  add('vehiculo-top', [v.x + 0.01, 10, v.z], [v.x, 0, v.z]);
  return o;
}
// Tapa del mezclador de cerca (entradas, filtro, tornillos), 6 azimuts.
function mixtop(P) {
  const z = P.conveyor.inlet.z, o = [];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; o.push({ n: `mixtop-${i * 60}`, pos: [0.2 + 2.6 * Math.cos(a), 4.3, z + 0.2 + 2.6 * Math.sin(a)], tgt: [0.2, 3.1, z + 0.2] }); }
  if (P.bigBag) { const b = P.bigBag; o.push({ n: 'bigbag-tornillo', pos: [b.x / 2 + 2.2, 3.4, (b.z + z) / 2 - 2.6], tgt: [b.x / 2, 2.6, (b.z + z) / 2] }, { n: 'bigbag-tornillo-b', pos: [b.x / 2 - 2.4, 3.8, (b.z + z) / 2 + 2.2], tgt: [b.x / 2, 2.6, (b.z + z) / 2] }, { n: 'bigbag-boca', pos: [1.9, 3.5, z - 1.2], tgt: [0.5, 2.9, z + 0.3] }); }
  return o;
}
// Tomas a medida: SHOTS='[{"n":"x","pos":[..],"tgt":[..]}]'
function custom() { return JSON.parse(process.env.SHOTS || '[]'); }
module.exports = { custom, mixtop, lane, orbit, person, top, subsystems, yard, center, radius, r2 };
