/**
 * Geometrías propias del draper DF2100 (sin three.js de escena: sólo BufferGeometry).
 * Todas respetan `seg()` para que la cantidad de segmentos baje con la calidad.
 */
import * as THREE from 'three';
import { roundedBox, seg } from '../seeder/parts';

export type ZY = [number, number];

/** true con el detalle bajo (setDetail ≤ ~0,5): las piezas chicas se simplifican */
export const isLowDetail = () => seg(10, 1) < 6;

/** caja biselada; con detalle bajo, caja simple (12 triángulos) */
export function rbox(w: number, h: number, d: number, r = 0.01, segs = 1): THREE.BufferGeometry {
  return isLowDetail() ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, r, segs);
}

/** Perfil (z, y) extruido a lo largo de X, centrado en x = 0, con bisel en los bordes. */
export function prismX(profile: ZY[], width: number, bevel = 0.015, curveSeg = 2): THREE.BufferGeometry {
  const s = new THREE.Shape();
  profile.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const b = Math.min(bevel, width / 3);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(1e-3, width - 2 * b),
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: Math.max(1, Math.min(curveSeg, seg(2, 1))),
    curveSegments: seg(6, 2),
  });
  g.translate(0, 0, -(width - 2 * b) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

/** Perfil (z, y) redondeado: cada vértice se reemplaza por un arco de radio r. */
export function roundedProfile(pts: ZY[], r: number | number[], n = 5): ZY[] {
  const out: ZY[] = [];
  const N = pts.length;
  const k = Math.max(2, seg(n, 2));
  for (let i = 0; i < N; i++) {
    const p = pts[i];
    const a = pts[(i - 1 + N) % N];
    const c = pts[(i + 1) % N];
    const rr = Array.isArray(r) ? r[i] : r;
    if (!rr) {
      out.push(p);
      continue;
    }
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const dc = Math.hypot(c[0] - p[0], c[1] - p[1]);
    const t = Math.min(rr, da * 0.45, dc * 0.45);
    const p0: ZY = [p[0] + ((a[0] - p[0]) / da) * t, p[1] + ((a[1] - p[1]) / da) * t];
    const p1: ZY = [p[0] + ((c[0] - p[0]) / dc) * t, p[1] + ((c[1] - p[1]) / dc) * t];
    for (let j = 0; j <= k; j++) {
      const u = j / k;
      // Bézier cuadrática p0 → p → p1
      const z = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * p[0] + u * u * p1[0];
      const y = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * p[1] + u * u * p1[1];
      out.push([z, y]);
    }
  }
  return out;
}

/**
 * Sólido "lofteado" a lo largo de Z: secciones superelípticas (w × h centradas en (x, y)).
 * `sq` = cuadratura (2 = elipse, 6+ = casi rectángulo de esquinas redondeadas). Tapas cerradas.
 */
export function loftZ(sections: { z: number; w: number; h: number; x?: number; y?: number }[], sq = 4, radial = 16): THREE.BufferGeometry {
  const R = Math.max(6, seg(radial, 6));
  const pos: number[] = [];
  const idx: number[] = [];
  const e = 2 / sq;
  for (const s of sections) {
    for (let j = 0; j < R; j++) {
      const a = (j / R) * Math.PI * 2;
      const c = Math.cos(a);
      const si = Math.sin(a);
      const px = Math.sign(c) * Math.pow(Math.abs(c), e) * (s.w / 2);
      const py = Math.sign(si) * Math.pow(Math.abs(si), e) * (s.h / 2);
      pos.push((s.x ?? 0) + px, (s.y ?? 0) + py, s.z);
    }
  }
  const S = sections.length;
  for (let i = 0; i < S - 1; i++)
    for (let j = 0; j < R; j++) {
      const a = i * R + j;
      const b = i * R + ((j + 1) % R);
      const c = (i + 1) * R + j;
      const d = (i + 1) * R + ((j + 1) % R);
      idx.push(a, c, b, b, c, d);
    }
  // tapas
  const c0 = pos.length / 3;
  const s0 = sections[0];
  pos.push(s0.x ?? 0, s0.y ?? 0, s0.z);
  const c1 = pos.length / 3;
  const s1 = sections[S - 1];
  pos.push(s1.x ?? 0, s1.y ?? 0, s1.z);
  for (let j = 0; j < R; j++) {
    idx.push(c0, j, (j + 1) % R);
    idx.push(c1, (S - 1) * R + ((j + 1) % R), (S - 1) * R + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Aleta helicoidal de sinfín (cinta entre rIn y rOut), eje X, de x0 a x1. Dos caras opuestas sobre los
 * mismos puntos (cada una con sus normales) y un canto exterior: se ve opaca desde cualquier lado.
 */
export function flightX(x0: number, x1: number, rIn: number, rOut: number, pitch: number, hand = 1, thick = 0.008): THREE.BufferGeometry {
  const turns = Math.abs(x1 - x0) / pitch;
  const n = Math.max(12, Math.round(turns * seg(28, 10)));
  const ring = (r: number, dx: number) => {
    const out: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = hand * t * turns * Math.PI * 2;
      out.push(x0 + (x1 - x0) * t + dx, Math.cos(a) * r, Math.sin(a) * r);
    }
    return out;
  };
  const inner = ring(rIn, 0);
  const outer = ring(rOut, 0);
  const outer2 = ring(rOut, thick);
  const pos: number[] = [];
  const quad = (A: number[], B: number[], flip: boolean) => {
    for (let i = 0; i < n; i++) {
      const p = (arr: number[], k: number) => arr.slice(k * 3, k * 3 + 3);
      const a = p(A, i);
      const b = p(B, i);
      const c = p(A, i + 1);
      const d = p(B, i + 1);
      if (flip) pos.push(...a, ...c, ...b, ...c, ...d, ...b);
      else pos.push(...a, ...b, ...c, ...c, ...b, ...d);
    }
  };
  quad(inner, outer, false);
  quad(inner, outer, true);
  quad(outer, outer2, false);
  quad(outer, outer2, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Anillo plano (llanta de chapa del molinete): eje X, radio medio r, ancho radial w, espesor t. */
export function ringX(r: number, w: number, t: number, segs = 48): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(r - w / 2, -t / 2),
    new THREE.Vector2(r + w / 2, -t / 2),
    new THREE.Vector2(r + w / 2, t / 2),
    new THREE.Vector2(r - w / 2, t / 2),
    new THREE.Vector2(r - w / 2, -t / 2),
  ];
  const g = new THREE.LatheGeometry(pts, seg(segs, 16));
  g.rotateZ(Math.PI / 2);
  return g;
}

/** Tubo hueco / cilindro con tapas (eje X), con chaflán en los extremos. */
export function drumX(r: number, len: number, segs = 24, cham = 0.01): THREE.BufferGeometry {
  const c = Math.min(cham, r * 0.3, len * 0.2);
  const pts = [
    new THREE.Vector2(0, -len / 2),
    new THREE.Vector2(r - c, -len / 2),
    new THREE.Vector2(r, -len / 2 + c),
    new THREE.Vector2(r, len / 2 - c),
    new THREE.Vector2(r - c, len / 2),
    new THREE.Vector2(0, len / 2),
  ];
  const g = new THREE.LatheGeometry(pts, seg(segs, 8));
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** Púa del molinete: cuerpo cónico que cuelga hacia -Y desde el origen, con abrazadera. */
export function tineGeo(len: number, r0: number, r1: number): THREE.BufferGeometry {
  const low = isLowDetail();
  const g = new THREE.CylinderGeometry(r1, r0, len, low ? 3 : seg(6, 4), 1, low);
  g.translate(0, -len / 2 - 0.02, 0);
  // abrazadera a la barra (con detalle bajo, un prisma de 3 caras sin tapas)
  const clamp = new THREE.CylinderGeometry(0.033, 0.033, 0.04, low ? 3 : seg(8, 4), 1, low);
  clamp.rotateZ(Math.PI / 2);
  const m = mergeSimple([g, clamp]);
  return m;
}

/** Puntón (guarda) de la barra de corte: dedo forjado que se afina hacia adelante (+Z). */
export function guardGeo(): THREE.BufferGeometry {
  return loftZ(
    [
      { z: -0.07, w: 0.05, h: 0.018, y: 0.0 },
      { z: -0.02, w: 0.05, h: 0.03, y: 0.004 },
      { z: 0.03, w: 0.032, h: 0.034, y: 0.004 },
      { z: 0.075, w: 0.018, h: 0.024, y: 0.006 },
      { z: 0.1, w: 0.006, h: 0.01, y: 0.012 },
    ].filter((_, i) => !isLowDetail() || i !== 1),
    3,
    isLowDetail() ? 4 : 8,
  );
}

/** Sección de cuchilla (triángulo dentado chato), en el plano XZ con la punta hacia +Z. */
export function knifeSectionGeo(pitch: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-pitch * 0.48, 0);
  s.lineTo(pitch * 0.48, 0);
  s.lineTo(pitch * 0.12, 0.055);
  s.lineTo(-pitch * 0.12, 0.055);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false });
  g.rotateX(Math.PI / 2);
  return g;
}

/** Une geometrías (indexadas o no) homogeneizando atributos. */
export function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.getAttribute('normal')) n.computeVertexNormals();
    if (!n.getAttribute('uv')) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.getAttribute('position').count * 2), 2));
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  for (const g of list) {
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    uv.push(...(g.getAttribute('uv').array as Float32Array));
  }
  for (const g of geos) g.dispose();
  for (const g of list) g.dispose();
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return m;
}

/** Manojo de tallos cortados (3–5 tallos con espiga), apoyado acostado a lo largo de X. */
export function cropBundleGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const low = isLowDetail();
  const n = low ? 4 : 7;
  const rs = low ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const len = 0.36 + ((i * 7) % 5) * 0.025;
    const oy = ((i * 3) % 4) * 0.008;
    const oz = (i - 3) * 0.018;
    const tilt = ((i % 3) - 1) * 0.035;
    const st = new THREE.CylinderGeometry(low ? 0.008 : 0.007, low ? 0.009 : 0.008, len, rs, 1, low);
    st.rotateZ(Math.PI / 2 + tilt);
    st.translate(((i * 5) % 3) * 0.02, oy, oz);
    parts.push(st);
    // espiga dorada en la punta
    const ear = new THREE.CylinderGeometry(0.016, 0.011, 0.085, low ? 3 : 5, 1, low);
    ear.rotateZ(Math.PI / 2 + tilt);
    ear.translate(len / 2 + 0.035 + ((i * 5) % 3) * 0.02, oy + tilt * (len / 2), oz);
    parts.push(ear);
  }
  return mergeSimple(parts);
}

/** Correa dentada (lazo entre dos poleas en el plano YZ, eje X), con dientes. */
export function toothedBeltGeo(c0: ZY, r0: number, c1: ZY, r1: number, width: number, thick = 0.012): THREE.BufferGeometry {
  // tangentes externas aproximadas: muestreo del contorno de ambas poleas unido por rectas
  const pts: THREE.Vector2[] = [];
  const dz = c1[0] - c0[0];
  const dy = c1[1] - c0[1];
  const d = Math.hypot(dz, dy);
  const base = Math.atan2(dy, dz);
  const phi = Math.acos((r0 - r1) / d);
  const n = seg(24, 8);
  // arco grande alrededor de c0 (de base+phi a base+2π-phi), luego arco de c1
  for (let i = 0; i <= n; i++) {
    const a = base + phi + ((2 * Math.PI - 2 * phi) * i) / n;
    pts.push(new THREE.Vector2(c0[0] + Math.cos(a) * r0, c0[1] + Math.sin(a) * r0));
  }
  for (let i = 0; i <= n; i++) {
    const a = base - phi + (2 * phi * i) / n;
    pts.push(new THREE.Vector2(c1[0] + Math.cos(a) * r1, c1[1] + Math.sin(a) * r1));
  }
  const outer = new THREE.Shape(pts.map((p) => p.clone()));
  // contorno interior: desplazado hacia adentro
  const cx = (c0[0] + c1[0]) / 2;
  const cy = (c0[1] + c1[1]) / 2;
  const inner = new THREE.Path(
    pts
      .map((p) => {
        const v = new THREE.Vector2(p.x - cx, p.y - cy);
        const l = v.length();
        return new THREE.Vector2(cx + v.x * ((l - thick) / l), cy + v.y * ((l - thick) / l));
      })
      .reverse(),
  );
  outer.holes.push(inner);
  const g = new THREE.ExtrudeGeometry(outer, { depth: width, bevelEnabled: false, curveSegments: 2 });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}
