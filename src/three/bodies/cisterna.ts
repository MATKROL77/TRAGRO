/**
 * Tanque cisterna: virola elíptica o circular con cabezales bombeados, cunas sobre el chasis,
 * compartimentos con tabiques, rompeolas perforados, bocas de carga (una por compartimento),
 * válvulas de fondo con colector, pasarela con baranda rebatible, escalera, bomba con cajón
 * portamangueras y señalización de carga peligrosa cuando corresponde.
 *
 * "Ver en acción" = vista de corte: sube la baranda y se retira la mitad del tanque más cercana
 * (lado +Z), dejando ver compartimentos, rompeolas y el producto.
 */
import * as THREE from 'three';
import { compartments, HAZARD } from '@/core/tank';
import type { BuildCtx } from '../build';
import { stage } from '../build';
import { bar, box, boxUV, cyl, flipWinding, geoMode, pipe, rbox, stubGeometry } from '../kit/geo';
import type { MatKey } from '../materials';

// Plegada, la baranda se acuesta hacia el centro del tanque y apoya por encima de las bocas de carga
// (el pasamanos queda ~23 cm sobre el tope del tanque, sobre las tapas y el venteo).
const RAIL_FOLD = Math.acos(0.23);

/**
 * Superficie del tanque (o de un tabique) por revolución, escalada a la sección elíptica.
 * `profile` = [radio relativo 0..1, posición en X]. `half`: 'near' (+Z), 'far' (−Z) o 'all'.
 */
function shell(profile: [number, number][], ry: number, rz: number, yc: number, half: 'near' | 'far' | 'all', seg = 72): THREE.BufferGeometry {
  if (geoMode.stub) return stubGeometry();
  const pts = profile.map(([r, x]) => new THREE.Vector2(Math.max(0, r), x));
  // Lathe: x = r·sen φ, z = r·cos φ, y = t. Después: t → X, −r·sen φ → Y, r·cos φ → Z.
  const phiStart = half === 'near' ? -Math.PI / 2 : half === 'far' ? Math.PI / 2 : 0;
  const phiLen = half === 'all' ? Math.PI * 2 : Math.PI;
  const g = new THREE.LatheGeometry(pts, half === 'all' ? seg : seg / 2, phiStart, phiLen);
  g.rotateZ(-Math.PI / 2);
  g.scale(1, ry, rz);
  g.translate(0, yc, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * Disco elíptico plano (tabique o rompeolas) en el plano YZ, en x. Con `hole`, corona con una
 * ventana central de ese radio (paso de hombre del rompeolas). Devuelve las dos caras.
 */
function ellipseDisc(x: number, ry: number, rz: number, yc: number, half: 'near' | 'far', hole = 0): THREE.BufferGeometry[] {
  if (geoMode.stub) return [stubGeometry()];
  const n = 28;
  const a0 = half === 'near' ? -Math.PI / 2 : Math.PI / 2;
  const pts: [number, number][] = [];
  // Coordenadas del dibujo: u = Z, v = Y.
  for (let i = 0; i <= n; i++) {
    const a = a0 + (Math.PI * i) / n;
    pts.push([Math.cos(a) * rz, Math.sin(a) * ry]);
  }
  if (hole > 0) for (let i = n; i >= 0; i--) {
    const a = a0 + (Math.PI * i) / n;
    pts.push([Math.cos(a) * hole, Math.sin(a) * hole]);
  }
  const shape = new THREE.Shape();
  pts.forEach(([u, v], i) => (i === 0 ? shape.moveTo(u, v) : shape.lineTo(u, v)));
  shape.closePath();
  const g = new THREE.ShapeGeometry(shape, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    pos.setXYZ(i, x, yc + v, u);
  }
  g.computeVertexNormals();
  return twoSided(g);
}

/** La misma superficie con las dos caras (piezas finas que se ven de los dos lados en el corte). */
function twoSided(g: THREE.BufferGeometry): THREE.BufferGeometry[] {
  if (g.userData.stub) return [g];
  const b = g.clone();
  flipWinding(b);
  b.computeVertexNormals();
  return [g, b];
}

/** Da vuelta las caras (el forro interior se mira desde adentro). */
function inward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.userData.stub) return g;
  flipWinding(g);
  g.computeVertexNormals();
  return g;
}

export function buildCisterna(ctx: BuildCtx): void {
  const { asm, L, sel } = ctx;
  const tk = L.tank;
  if (!tk) return;
  asm.into('sprung');
  const ry = tk.h / 2;
  const rz = tk.w / 2;
  const yc = tk.y0 + ry;
  const x1 = L.frontX - 0.35; // frente del tanque
  const x0 = x1 - tk.length; // cola del tanque
  const hd = tk.head;
  const mat: MatKey = sel.materialTanque === 'inox' ? 'stainless' : sel.materialTanque === 'aluminio' ? 'aluBrushed' : 'bodyPaint';
  // Con aislación, la camisa exterior es siempre de inoxidable pulido.
  const outer: MatKey = tk.insulated ? 'stainless' : mat;
  const inner: MatKey = tk.insulated ? 'stainless' : mat;

  // Perfil: cabezal trasero (x0) → virola → cabezal delantero (x1).
  const prof: [number, number][] = [];
  // Cabezales: más puntos cerca del borde (donde la curva es más cerrada) para que el reflejo no se facete.
  const steps = 16;
  const tOf = (i: number) => 1 - (1 - i / steps) ** 2;
  for (let i = 0; i <= steps; i++) {
    const t = tOf(i);
    prof.push([Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))), x0 + hd * t]);
  }
  for (let i = 0; i <= steps; i++) {
    const t = 1 - tOf(steps - i);
    prof.push([Math.sqrt(Math.max(0, 1 - t * t)), x1 - hd + hd * t]);
  }
  // Lathe exige radios en orden de t: el perfil ya va de x0 a x1.
  asm.node('tankNear', 'sprung', [0, yc, rz]);
  asm.into('tankNear');
  asm.add(outer, shell(prof, ry, rz, yc, 'near'));
  asm.into('sprung');
  asm.add(outer, shell(prof, ry, rz, yc, 'far'));
  // Lo de adentro (forro, tabiques, rompeolas, producto) solo se dibuja en el corte.
  asm.node('inside', 'sprung', [0, 0, 0]);
  asm.into('inside');
  const ri = 1 - tk.wall / Math.min(ry, rz);
  asm.add(inner, inward(shell(prof.map(([r, x]) => [r * ri, x]), ry, rz, yc, 'far')));
  asm.into('sprung');

  // Aros de refuerzo exteriores y cinta de unión de los cabezales.
  const rings = Math.max(2, Math.round(tk.shell / 1.6));
  for (let i = 0; i <= rings; i++) {
    const x = x0 + hd + (tk.shell * i) / rings;
    const ringProf: [number, number][] = [
      [1.0, x - 0.04],
      [1.012, x - 0.03],
      [1.012, x + 0.03],
      [1.0, x + 0.04],
    ];
    asm.into('tankNear');
    asm.add(outer, shell(ringProf, ry, rz, yc, 'near', 32));
    asm.into('sprung');
    asm.add(outer, shell(ringProf, ry, rz, yc, 'far', 32));
  }

  // --- Cunas y apoyos sobre el chasis -------------------------------------------------------
  const cradleX = [x0 + hd + 0.4, x0 + hd + tk.shell * 0.5, x1 - hd - 0.4];
  for (const x of cradleX) {
    for (const s of [1, -1]) asm.add('chassisPaint', bar({ x, y: L.deckY, z: s * 0.5 }, { x, y: tk.y0 + ry * 0.35, z: s * rz * 0.93 }, 0.18, 0.012));
    asm.add('chassisPaint', rbox(0.2, 0.08, L.W * 0.4, x, L.deckY + 0.04, 0, 0.01));
  }
  // Faldón lateral bajo el tanque (protege las válvulas y cañerías).
  for (const s of [1, -1]) asm.add('chassisPaint', rbox(tk.shell * 0.7, 0.05, 0.05, (x0 + x1) / 2, L.deckY + 0.02, s * 1.05, 0.01));

  // --- Compartimentos: tabiques, rompeolas y producto -----------------------------------------
  const comps = compartments({ ...tk }, sel);
  const xOf = (t: number) => x1 - t; // distancia desde el frente del tanque → X
  const rInner = (x: number) => {
    // Radio relativo en esa X (en los cabezales es menor).
    if (x < x0 + hd) {
      const t = (x - x0) / hd;
      return Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
    }
    if (x > x1 - hd) {
      const t = (x - (x1 - hd)) / hd;
      return Math.sqrt(Math.max(0, 1 - t * t));
    }
    return 1;
  };
  comps.forEach((c, i) => {
    // Tabique entre compartimentos (doble pared con cámara: se ve el espesor en el corte).
    if (i > 0) {
      const x = xOf(c.x0);
      const k = rInner(x) * ri;
      for (const dx of [-0.012, 0.012]) {
        asm.into('tankNear');
        asm.add(inner, ellipseDisc(x + dx, ry * k, rz * k, yc, 'near'));
        asm.into('inside');
        asm.add(inner, ellipseDisc(x + dx, ry * k, rz * k, yc, 'far'));
      }
    }
    // Rompeolas perforados (corona con paso de hombre).
    for (const t of c.baffles) {
      const x = xOf(t);
      const k = rInner(x) * ri * 0.985;
      const hole = Math.min(ry, rz) * k * 0.34;
      asm.into('inside');
      asm.add('galvanized', ellipseDisc(x, ry * k, rz * k, yc, 'far', hole));
    }
    // Producto en cada compartimento, con superficie libre y cara de corte.
    const xa = xOf(c.x1) + 0.03;
    const xb = xOf(c.x0) - 0.03;
    // Nivel bajo para que en el corte se vean tabiques y rompeolas por encima del producto.
    const level = yc - ry * ri + 2 * ry * ri * 0.6;
    const pr: [number, number][] = [];
    const n = 10;
    for (let k = 0; k <= n; k++) {
      const x = xa + ((xb - xa) * k) / n;
      pr.push([rInner(x) * ri * 0.99, x]);
    }
    const liquid = shell(pr, ry, rz, yc, 'far', 32);
    clipBelow(liquid, level);
    asm.add('liquid', liquid, cutFace(pr, ry, yc, level));
  });
  asm.into('sprung');

  // --- Bocas de carga, pasarela y baranda -----------------------------------------------------
  const topY = yc + ry;
  comps.forEach((c, i) => {
    const x = xOf((c.x0 + c.x1) / 2);
    asm.add('aluBrushed', cyl(0.27, 0.12, 'y', x, topY + 0.02, 0, 28), cyl(0.29, 0.03, 'y', x, topY + 0.09, 0, 28));
    asm.add('galvanized', cyl(0.24, 0.05, 'y', x, topY + 0.12, 0, 28));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      asm.add('blackSteel', rbox(0.05, 0.05, 0.03, x + Math.cos(a) * 0.27, topY + 0.13, Math.sin(a) * 0.27, 0.005));
    }
    // Venteo.
    asm.add('aluBrushed', cyl(0.035, 0.12, 'y', x + 0.2, topY + 0.18, 0.12, 12));
    if (i === 0) ctx.anchors.bocasCarga = [x, topY + 0.15, 0.3];
  });
  // Contención de derrames alrededor de las bocas.
  const sx0 = xOf(comps[comps.length - 1].x1) + 0.25;
  const sx1 = xOf(comps[0].x0) - 0.25;
  for (const s of [1, -1]) asm.add('aluBrushed', rbox(sx1 - sx0, 0.12, 0.02, (sx0 + sx1) / 2, topY + 0.02, s * 0.5, 0.005));

  if (sel.pasarelaTanque === true) {
    // Pasarela de chapa antideslizante a un costado de las bocas.
    const z = -0.62;
    asm.add('diamond', boxUV(box(sx1 - sx0, 0.025, 0.34, (sx0 + sx1) / 2, topY + 0.05, z), 0.32));
    for (let x = sx0 + 0.3; x < sx1; x += 1.4) asm.add('galvanized', box(0.04, 0.1, 0.4, x, topY, z));
    // Baranda rebatible: un nodo que gira sobre el borde exterior de la pasarela.
    asm.node('railing', 'sprung', [0, topY + 0.07, z - 0.18]);
    asm.into('railing');
    const posts: number[] = [];
    for (let x = sx0 + 0.1; x <= sx1 - 0.05; x += 1.2) posts.push(x);
    if (posts[posts.length - 1] < sx1 - 0.2) posts.push(sx1 - 0.1);
    // Plegada viaja acostada hacia adentro (sobre la pasarela); levantada queda vertical.
    const yb = topY + 0.07;
    const zr = z - 0.18;
    for (const x of posts) asm.add('yellowPaint', cyl(0.018, 1.0, 'y', x, yb + 0.5, zr, 10));
    asm.add('yellowPaint', pipe([[posts[0], yb + 1.0, zr], [posts[posts.length - 1], yb + 1.0, zr]], 0.02, 8), pipe([[posts[0], yb + 0.55, zr], [posts[posts.length - 1], yb + 0.55, zr]], 0.016, 8));
    asm.into('sprung');
    ctx.updaters.push((a, nodes) => {
      const up = stage(a.accion, 0, 0.3);
      // Plegada: ≈77° hacia el centro (giro +x: el pasamanos va hacia +z). Levantada: 0.
      if (nodes.railing) nodes.railing.rotation.x = (1 - up) * RAIL_FOLD;
    });
  }

  if (sel.escalera === true) {
    // Escalera vertical en la cola, del paragolpes a la pasarela.
    const x = x0 - 0.08;
    const zs = -0.62;
    const yb = L.deckY - 0.1;
    for (const dz of [-0.2, 0.2]) asm.add('galvanized', pipe([[x - 0.05, yb, zs + dz], [x - 0.05, topY - 0.1, zs + dz], [x + 0.15, topY + 0.95, zs + dz]], 0.02, 8, true));
    for (let y = yb + 0.3; y < topY - 0.1; y += 0.3) asm.add('galvanized', cyl(0.014, 0.4, 'z', x - 0.05, y, zs, 8));
  }

  // --- Válvulas de fondo y colector -------------------------------------------------------------
  const botY = yc - ry;
  comps.forEach((c, i) => {
    const x = xOf((c.x0 + c.x1) / 2);
    asm.add('aluBrushed', cyl(0.07, 0.16, 'y', x, botY - 0.06, 0, 16), cyl(0.09, 0.03, 'y', x, botY - 0.01, 0, 16));
    asm.add('redPaint', rbox(0.06, 0.04, 0.16, x, botY - 0.12, 0.12, 0.006));
    asm.add('aluBrushed', pipe([[x, botY - 0.14, 0], [x, botY - 0.24, 0], [x - 0.2, botY - 0.28, 0.6], [x - 0.2, botY - 0.28, 1.0]], 0.045, 10, true));
    asm.add('redPaint', cyl(0.06, 0.06, 'z', x - 0.2, botY - 0.28, 1.03, 16));
    if (i === 0) ctx.anchors.valvulas = [x - 0.2, botY - 0.28, 1.05];
  });

  // --- Bomba con mangueras y cajón portamangueras --------------------------------------------------
  if (sel.bomba === true) {
    const x = L.landingX - 0.9;
    const z = -(L.W / 2 - 0.3);
    const y = L.deckY - 0.45;
    asm.add('blackSteel', rbox(0.6, 0.4, 0.45, x, y, z, 0.03));
    asm.add('redPaint', cyl(0.16, 0.3, 'x', x - 0.1, y, z, 20), cyl(0.09, 0.2, 'z', x + 0.15, y, z, 16));
    // Cajón portamangueras: tubo cuadrado a lo largo del chasis.
    const hx0 = L.rearX + 0.5;
    const hx1 = x - 0.5;
    if (hx1 - hx0 > 1.5) {
      for (const s of [1, -1]) {
        asm.add('aluBrushed', rbox(hx1 - hx0, 0.24, 0.24, (hx0 + hx1) / 2, L.deckY - 0.3, s * (L.W / 2 - 0.15), 0.02));
        asm.add('blackSteel', rbox(0.02, 0.2, 0.2, hx0 - 0.005, L.deckY - 0.3, s * (L.W / 2 - 0.15), 0.01));
      }
    }
    ctx.slots.push({ side: -1, x0: x - 0.4, x1: x + 0.4 });
  }

  // --- Señalización de carga peligrosa ------------------------------------------------------------
  const hz = HAZARD[String(sel.producto)];
  if (hz) {
    const u0 = hz.kemler === '33' ? 0 : 0.5;
    const panel = (x: number, y: number, z: number, rotY: number) => {
      if (geoMode.stub) return stubGeometry();
      const g = new THREE.PlaneGeometry(0.4, 0.3);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * 0.5);
      g.rotateY(rotY);
      g.translate(x, y, z);
      return g;
    };
    const diamond = (x: number, y: number, z: number, rotY: number) => {
      if (geoMode.stub) return stubGeometry();
      const g = new THREE.PlaneGeometry(0.3, 0.3);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setX(i, (hz.clase === '3' ? 0 : 0.5) + uv.getX(i) * 0.5);
      g.rotateZ(Math.PI / 4);
      g.rotateY(rotY);
      g.translate(x, y, z);
      return g;
    };
    // Paneles naranja en el frente y en la cola; rombos a los costados y atrás.
    asm.add('hazardPanel', panel(L.rearX - 0.01, L.deckY - 0.1, -0.3, -Math.PI / 2), panel(x1 + 0.0, yc - ry * 0.3, 0, Math.PI / 2));
    const xm = (x0 + x1) / 2;
    for (const s of [1, -1]) {
      const zf = s * (rz * Math.sqrt(1 - 0.0) + 0.012);
      asm.into(s > 0 ? 'tankNear' : 'sprung');
      asm.add('hazardDiamond', diamond(xm + 1.5, yc, zf, s > 0 ? 0 : Math.PI));
      asm.add('hazardPanel', panel(xm - 1.5, yc, zf, s > 0 ? 0 : Math.PI));
    }
    asm.into('sprung');
    asm.add('hazardDiamond', diamond(L.rearX - 0.012, L.deckY - 0.1, 0.35, -Math.PI / 2));
  }

  // Corte: la mitad cercana se levanta y sale de cuadro; al final se oculta.
  ctx.updaters.push((a, nodes) => {
    const k = stage(a.accion, 0.25, 1);
    const n = nodes.tankNear;
    if (!n) return;
    const rest = n.userData.rest as { x: number; y: number; z: number };
    n.position.set(rest.x, rest.y + k * 3.2, rest.z + k * 1.4);
    n.rotation.x = k * 0.5;
    n.visible = k < 0.98;
    if (nodes.inside) nodes.inside.visible = a.accion > 0.2;
  });

  ctx.anchors.rompeolas = [xOf(comps[0].baffles[0] ?? (comps[0].x0 + comps[0].x1) / 2), yc, rz];
  ctx.anchors.caja = [xOf(tk.length / 2), yc, rz];
  ctx.anchors.interior = [xOf(tk.length / 2), yc, 0];
  ctx.livery = { side: [(x0 + x1) / 2, yc + 0.05, Math.min(tk.shell - 1.2, 8.5), Math.min(1.1, tk.h * 0.55)], front: null };
  ctx.marking = { y: L.deckY - 0.08, z: L.W / 2 - 0.02, x0: L.rearX + 0.1, x1: L.frontX - 0.1 };
}

/** Recorta (aplasta) los vértices por encima de `level`: el producto queda con superficie libre. */
function clipBelow(g: THREE.BufferGeometry, level: number): void {
  if (g.userData.stub) return;
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > level) pos.setY(i, level);
  g.computeVertexNormals();
}

/** Cara del producto en el plano del corte (z = 0): banda bajo el nivel, a lo largo del compartimento. */
function cutFace(pr: [number, number][], ry: number, yc: number, level: number): THREE.BufferGeometry {
  if (geoMode.stub) return stubGeometry();
  const verts: number[] = [];
  for (let i = 0; i < pr.length - 1; i++) {
    const [ra, xa] = pr[i];
    const [rb, xb] = pr[i + 1];
    const ya = yc - ry * ra;
    const yb = yc - ry * rb;
    const ta = Math.min(level, yc + ry * ra);
    const tb = Math.min(level, yc + ry * rb);
    verts.push(xa, ya, 0.002, xb, yb, 0.002, xb, tb, 0.002, xa, ya, 0.002, xb, tb, 0.002, xa, ta, 0.002);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((verts.length / 3) * 2).fill(0), 2));
  g.computeVertexNormals();
  return g;
}
