// Ruedas: cubierta con el dibujo en relieve (tacos de geometría, nítidos en primer plano), flancos con la medida
// moldeada, llanta de disco con bulones, tapa de maza, válvula y campana de freno. La geometría se guarda en caché
// por medida: cambiar otra opción no la vuelve a generar.
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, type InstancedMesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat4 } from './kit';

const cache = new Map<string, BufferGeometry>();
function cached(key: string, make: () => BufferGeometry): BufferGeometry {
  let g = cache.get(key);
  if (!g) { g = make(); cache.set(key, g); if (cache.size > 40) cache.delete(cache.keys().next().value as string); }
  return g;
}

type RGB = [number, number, number];
type Prof = [number, number][];

/**
 * Cuerpo de revolución alrededor del eje Z: perfil [radio, posición axial]. Sin `flip` la cara de afuera queda a la
 * izquierda del recorrido (un perfil que va del flanco +Z a la banda y al flanco −Z mira hacia afuera).
 */
function revolve(prof: Prof, segs: number, o: { flip?: boolean; color?: RGB; uv?: (t: number, phi: number) => [number, number]; axial?: (j: number, i: number) => number } = {}): BufferGeometry {
  const n = prof.length, pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const sg = o.flip ? -1 : 1, c = o.color ?? [1, 1, 1];
  for (let i = 0; i <= segs; i++) {
    const phi = (i / segs) * Math.PI * 2, cs = Math.cos(phi), sn = Math.sin(phi);
    for (let j = 0; j < n; j++) {
      const a = prof[Math.max(0, j - 1)], b = prof[Math.min(n - 1, j + 1)];
      const dr = b[0] - a[0], da = b[1] - a[1], L = Math.hypot(dr, da) || 1;
      const nr = (-da / L) * sg, na = (dr / L) * sg;
      pos.push(prof[j][0] * cs, prof[j][0] * sn, prof[j][1] + (o.axial ? o.axial(j, i) : 0));
      nor.push(nr * cs, nr * sn, na);
      const q = o.uv ? o.uv(j / (n - 1), phi) : [i / segs, j / (n - 1)];
      uv.push(q[0], q[1]);
      col.push(c[0], c[1], c[2]);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j + 1 < n; j++) {
    const A = i * n + j, B = A + n, C = A + 1, D = B + 1;
    if (o.flip) idx.push(A, B, C, B, D, C); else idx.push(A, C, B, B, C, D);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

function tint<T extends BufferGeometry>(g: T, c: RGB): T {
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(c, i * 3);
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

function join(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat, false)!;
  for (const g of parts) g.dispose();
  for (const g of flat) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** Taco: tronco de pirámide (base más ancha que la cara de apoyo), sin fondo. X a lo largo, Y radial, Z axial. */
function lug(len: number, wid: number, h: number, draft: number): BufferGeometry {
  const bx = len / 2, bz = wid / 2, tx = bx - h * draft, tz = bz - h * draft;
  const P = [[-bx, 0, -bz], [bx, 0, -bz], [bx, 0, bz], [-bx, 0, bz], [-tx, h, -tz], [tx, h, -tz], [tx, h, tz], [-tx, h, tz]];
  const faces = [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (const f of faces) {
    const [a, b, c2, d] = f.map((k) => P[k]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1;
    nx /= L; ny /= L; nz /= L;
    for (const q of [a, b, c2, a, c2, d]) { pos.push(q[0], q[1], q[2]); nor.push(nx, ny, nz); uv.push(0.5, 0.1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

const _m = new Matrix4(), _t = new Matrix4();
/** Apoya un taco sobre la carcasa: ángulo `phi` alrededor del eje, radio de la base, posición axial y esviaje. */
function placeLug(g: BufferGeometry, phi: number, rho: number, a: number, skew: number): BufferGeometry {
  _m.makeRotationZ(phi - Math.PI / 2).multiply(_t.makeTranslation(0, rho, a)).multiply(_t.makeRotationY(skew));
  return g.applyMatrix4(_m);
}

/** Carcasa: flanco +Z, banda y flanco −Z, con UV de flanco (medida moldeada legible desde cada lado) y banda lisa. */
function carcass(r0: number, w: number, rim: number, segs: number, crown: number, rings: number): BufferGeometry[] {
  const h = r0 - rim, hw = w / 2;
  const base: Prof = [[rim + 0.004, hw * 0.74], [rim + h * 0.1, hw * 0.9], [rim + h * 0.3, hw * 0.99], [rim + h * 0.52, hw], [rim + h * 0.74, hw * 0.985], [r0 - crown - h * 0.1, hw * 0.95], [r0 - crown - h * 0.02, hw * 0.885]];
  const sideA = rings >= 7 ? base : [base[0], base[1], base[3], base[5], base[6]];
  const tread: Prof = [1, 0.6, 0.2, -0.2, -0.6, -1].map((k) => [r0 - crown * k * k, k * hw * 0.885] as [number, number]);
  const sideB: Prof = sideA.map(([rr, a]) => [rr, -a] as [number, number]).reverse();
  const rep = 2;
  return [
    revolve(sideA, segs, { uv: (t, phi) => [(-phi / (Math.PI * 2)) * rep, 0.27 + t * 0.72] }),
    revolve(tread, segs, { uv: (_t2, phi) => [(phi / (Math.PI * 2)) * rep, 0.1] }),
    revolve(sideB, segs, { uv: (t, phi) => [(phi / (Math.PI * 2)) * rep, 0.99 - t * 0.72] }),
  ];
}

/**
 * Cubierta de flotación del remolque: carcasa y tacos en cuatro hileras (dos de hombro y dos centrales, en V).
 * `r` es el radio exterior publicado (los tacos llegan hasta ahí).
 */
export function tyreGeometry(r: number, w: number, rim: number, segs: number): BufferGeometry {
  return cached(`fl|${r.toFixed(3)}|${w.toFixed(3)}|${rim.toFixed(3)}|${segs}`, () => {
    const td = 0.02, r0 = r - td, crown = 0.016, hw = w / 2;
    const parts = carcass(r0, w, rim, segs, crown, segs >= 24 ? 7 : 5).map((g) => { g.deleteAttribute('color'); return g; });
    const n = Math.max(18, Math.round((2 * Math.PI * r) / 0.15)), pitch = (2 * Math.PI) / n;
    const rho = (a: number) => r0 - crown * (a / (hw * 0.885)) ** 2 - 0.004;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const phi = (i + (s > 0 ? 0.5 : 0)) * pitch;
      // hombro: taco ancho y esviado; centro: taco más corto, desfasado medio paso
      const a1 = s * hw * 0.62, a2 = s * hw * 0.2;
      parts.push(placeLug(lug(pitch * r * 0.66, hw * 0.44, td + 0.004, 0.25), phi, rho(a1), a1, s * 0.42));
      parts.push(placeLug(lug(pitch * r * 0.6, hw * 0.34, td + 0.004, 0.25), phi + pitch * 0.5, rho(a2), a2, s * 0.5));
    }
    return join(parts);
  });
}

/**
 * Cubierta de ruta (camión): banda con cuatro surcos longitudinales en zigzag y cortes en los hombros, sin tacos.
 * `r` es el radio exterior.
 */
export function roadTyreGeometry(r: number, w: number, rim: number, segs: number): BufferGeometry {
  return cached(`rd|${r.toFixed(3)}|${w.toFixed(3)}|${rim.toFixed(3)}|${segs}`, () => {
    const crown = 0.01, hw = w / 2, te = hw * 0.885, gd = 0.014, gw = 0.055;
    const [sideA, flat, sideB] = carcass(r, w, rim, segs, crown, segs >= 24 ? 7 : 5);
    flat.dispose();
    const R = (k: number) => r - crown * k * k;
    // perfil de hombro a hombro; los cantos van duplicados para que el surco quede de arista viva
    const prof: Prof = [[R(1), te]], inner: boolean[] = [false];
    for (const kg of [0.62, 0.21, -0.21, -0.62]) {
      const a = kg + gw, b = kg - gw;
      for (const [rr, k] of [[R(a), a], [R(a), a], [R(a) - gd, a - gw * 0.35], [R(a) - gd, a - gw * 0.35], [R(b) - gd, b + gw * 0.35], [R(b) - gd, b + gw * 0.35], [R(b), b], [R(b), b]] as [number, number][]) { prof.push([rr, k * te]); inner.push(true); }
    }
    prof.push([R(1), -te]); inner.push(false);
    // zigzag: los surcos se corren a un lado y al otro cada paso
    const n = segs, zig = Math.min(0.012, w * 0.03);
    const tread = revolve(prof, n, { uv: (_t, phi) => [(phi / (Math.PI * 2)) * 2, 0.1], axial: (j, i) => (inner[j] ? (i % 2 ? zig : -zig) : 0) });
    const parts = [sideA, tread, sideB].map((g) => { g.deleteAttribute('color'); return g; });
    // cortes de hombro: tacos bajos y anchos a cada lado, alternados (en el nivel bajo no se dibujan)
    const m = segs >= 24 ? Math.round(n * 1.5) : 0, pitch = (2 * Math.PI) / Math.max(1, m);
    for (let i = 0; i < m; i++) for (const s of [-1, 1]) {
      parts.push(placeLug(lug(pitch * r * 0.62, hw * 0.12, 0.012, 0.3), (i + (s > 0 ? 0.5 : 0)) * pitch, r - crown - 0.02, s * hw * 0.89, 0));
    }
    return join(parts);
  });
}

/**
 * Cubierta de tractor: tacos largos en espiga (V), `lugs` por lado. El vértice de la V apunta hacia adelante arriba
 * de la rueda (el centro del taco entra primero en el piso).
 */
/** Tira de caras entre dos hileras de puntos (sombreado liso a lo largo, canto vivo contra las tiras vecinas). */
function strip(a: number[][], b: number[][]): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < a.length; i++) { pos.push(...a[i], ...b[i]); uv.push(0.5, 0.1, 0.5, 0.1); }
  for (let i = 0; i + 1 < a.length; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Cubierta agrícola: tacos en V, curvos y continuos (barridos sobre una curva), con flancos inclinados, cara de
 * apoyo que sigue la corona y la punta que dobla sobre el hombro. El vértice de la V mira hacia adelante arriba.
 */
export function agTyreGeometry(r: number, w: number, rim: number, segs: number, lugs: number): BufferGeometry {
  return cached(`ag|${r.toFixed(3)}|${w.toFixed(3)}|${rim.toFixed(3)}|${segs}|${lugs}`, () => {
    const lh = Math.min(0.058, r * 0.056), r0 = r - lh, crown = 0.03, hw = w / 2;
    const parts = carcass(r0, w, rim, segs, crown, segs >= 38 ? 7 : 5).map((g) => { g.deleteAttribute('color'); return g; });
    const pitch = (2 * Math.PI) / lugs, arc = pitch * r;
    const base = (a: number) => r0 - crown * Math.min(1, (a / (hw * 0.885)) ** 2) - 0.01;
    const top = (a: number) => r - 0.02 * (a / hw) ** 2;
    const n = segs >= 38 ? 7 : 5, wt = Math.min(0.062, arc * 0.2), draft = 0.42;
    const rs = r0 - crown - (r0 - rim) * 0.1, clampA = (x: number) => Math.max(-hw * 0.99, Math.min(hw * 0.99, x));
    for (let i = 0; i < lugs; i++) for (const s of [-1, 1]) {
      const phi0 = (i + (s > 0 ? 0.5 : 0)) * pitch;
      // eje del taco en (arco, axial): del hombro (casi axial) al centro (a unos 45°), curva de Bézier
      const pt = (t: number): [number, number] => {
        const k = 1 - t;
        return [2 * k * t * arc * 0.2 + t * t * arc * 1.05, s * (k * k * hw * 0.97 + 2 * k * t * hw * 0.52 - t * t * hw * 0.04)];
      };
      const at = (c: number, a: number, rho: number): number[] => { const phi = phi0 - c / r; return [rho * Math.cos(phi), rho * Math.sin(phi), a]; };
      const tl: number[][] = [], tr: number[][] = [], bl: number[][] = [], br: number[][] = [];
      // arranque: el taco nace en el flanco, por debajo del hombro, y sube a la banda
      const w0 = wt * 0.62;
      tl.push(at(-w0, s * hw * 0.975, rs)); tr.push(at(w0, s * hw * 0.975, rs));
      bl.push(at(-w0 - 0.012, s * hw * 0.95, rs - 0.012)); br.push(at(w0 + 0.012, s * hw * 0.95, rs - 0.012));
      for (let q = 0; q <= n; q++) {
        const t = q / n, [c, a] = pt(t), [c1, a1] = pt(Math.min(1, t + 0.02)), [c0, a0] = pt(Math.max(0, t - 0.02));
        const dc = c1 - c0, da = a1 - a0, L = Math.hypot(dc, da) || 1, nc = -da / L, na = dc / L;
        // la cara de apoyo es más ancha en el hombro y se afina hacia la punta del centro
        const wq = wt * (1.2 - 0.45 * t) / 2, wb = wq + lh * draft, sh = q === 0 ? 0.016 : 0;
        tl.push(at(c + nc * wq, clampA(a + na * wq), top(a) - sh)); tr.push(at(c - nc * wq, clampA(a - na * wq), top(a) - sh));
        bl.push(at(c + nc * wb, clampA(a + na * wb), base(a + na * wb))); br.push(at(c - nc * wb, clampA(a - na * wb), base(a - na * wb)));
      }
      // el orden de las hileras da la cara hacia afuera según el lado
      const out = (a: number[][], b: number[][]) => strip(s > 0 ? a : b, s > 0 ? b : a);
      parts.push(out(tr, tl), out(tl, bl), out(br, tr));
      const e = n + 1;
      parts.push(out([tr[e], tl[e]], [br[e], bl[e]]));
    }
    return join(parts);
  });
}

/**
 * Llanta de disco: aro con pestañas, disco embutido con la cara de bulones, tapa de maza, válvula y campana de
 * freno por detrás. La cara de afuera mira a +Z. Colores de vértice: 1 = color de la llanta.
 */
export function rimGeometry(rim: number, w: number, segs: number, bolts = 10, o: { hub?: number; ring?: number; dark?: RGB } = {}): BufferGeometry {
  return cached(`rim|${rim.toFixed(3)}|${w.toFixed(3)}|${segs}|${bolts}|${o.hub ?? 0}|${o.ring ?? 0}`, () => {
    const W = w, hub = o.hub ?? Math.min(0.105, rim * 0.36), face = Math.min(rim * 0.8, hub * 2.05), dark: RGB = o.dark ?? [0.09, 0.09, 0.1];
    const z0 = W * 0.03;
    const disc: Prof = [[rim * 1.05, W * 0.415], [rim * 1.035, W * 0.44], [rim * 0.985, W * 0.435], [rim * 0.955, W * 0.39], [rim * 0.93, W * 0.3], [Math.max(face + 0.01, rim * 0.86), W * 0.15], [face, z0], [hub * 1.12, z0]];
    const cap: Prof = [[hub * 1.12, z0], [hub, z0 + 0.012], [hub * 0.97, z0 + W * 0.13], [hub * 0.78, z0 + W * 0.17], [hub * 0.4, z0 + W * 0.185], [0.001, z0 + W * 0.185]];
    const barrel: Prof = [[rim * 0.93, W * 0.3], [rim * 0.93, -W * 0.3], [rim * 0.955, -W * 0.39], [rim * 0.985, -W * 0.435], [rim * 1.035, -W * 0.44], [rim * 1.05, -W * 0.415]];
    const drum: Prof = [[0.05, -W * 0.02], [rim * 0.74, -W * 0.02], [rim * 0.74, -W * 0.4], [0.05, -W * 0.4]];
    const parts: BufferGeometry[] = [
      revolve(disc, segs, { flip: true }), revolve(cap, Math.max(10, segs >> 1), { flip: true, color: dark }),
      revolve(barrel, segs, { flip: true }), revolve(drum, Math.max(10, segs >> 1), { color: [0.2, 0.2, 0.21] }),
    ];
    const br = (hub * 1.12 + face) / 2 + 0.004;
    for (let i = 0; i < bolts; i++) {
      const a = (i / bolts) * Math.PI * 2;
      parts.push(tint(new CylinderGeometry(0.017, 0.017, 0.03, 6).applyMatrix4(mat4(Math.cos(a) * br, Math.sin(a) * br, z0 + 0.014, Math.PI / 2, 0, 0)), [0.62, 0.62, 0.6]));
      parts.push(tint(new CylinderGeometry(0.008, 0.008, 0.05, 5).applyMatrix4(mat4(Math.cos(a) * br, Math.sin(a) * br, z0 + 0.024, Math.PI / 2, 0, 0)), [0.45, 0.45, 0.44]));
    }
    // aro de fijación del disco al aro (ruedas de tractor): bulones cerca del borde
    if (o.ring) for (let i = 0; i < o.ring; i++) {
      const a = ((i + 0.5) / o.ring) * Math.PI * 2, rr = rim * 0.86;
      parts.push(tint(new CylinderGeometry(0.02, 0.02, 0.035, 6).applyMatrix4(mat4(Math.cos(a) * rr, Math.sin(a) * rr, W * 0.17, Math.PI / 2, 0, 0)), [0.5, 0.5, 0.5]));
    }
    // válvula
    parts.push(tint(new CylinderGeometry(0.007, 0.009, 0.07, 6).applyMatrix4(mat4(0, rim * 0.9, W * 0.27, 1.05, 0, 0)), [0.12, 0.12, 0.12]));
    return join(parts);
  });
}

/** Matrices de un par de llantas (izquierda y derecha, la cara de afuera hacia afuera) con su giro de dirección. */
export function wheelPair(x: number, r: number, z: number, steer = 0): Matrix4[] {
  return [mat4(x, r, z, 0, steer, 0), mat4(x, r, -z, 0, Math.PI + steer, 0)];
}

/** Matrices de un par de cubiertas: sin espejar, para que el dibujo en V apunte igual de los dos lados. */
export function tyrePair(x: number, r: number, z: number, steer = 0): Matrix4[] {
  return [mat4(x, r, z, 0, steer, 0), mat4(x, r, -z, 0, steer, 0)];
}

interface WheelData { r: number; base: Matrix4[]; angle: number }
const _spin = new Matrix4(), _pose = new Matrix4();
/**
 * Gira todas las ruedas que cuelgan de `root` lo que corresponde a avanzar `meters` hacia su +X local (negativo:
 * marcha atrás), según el radio de rodadura de cada una. Sin costo cuando `meters` es 0.
 */
export function spinWheels(root: Object3D, meters: number): void {
  if (!meters) return;
  root.traverse((o) => {
    const w = o.userData.wheel as WheelData | undefined;
    if (!w) return;
    w.angle = (w.angle - meters / w.r) % (Math.PI * 2);
    const im = o as InstancedMesh;
    for (let i = 0; i < w.base.length; i++) {
      // las ruedas espejadas (eje Z local invertido) giran al revés en su propio eje
      _spin.makeRotationZ(w.base[i].elements[10] < 0 ? -w.angle : w.angle);
      im.setMatrixAt(i, _pose.multiplyMatrices(w.base[i], _spin));
    }
    im.instanceMatrix.needsUpdate = true;
  });
}
