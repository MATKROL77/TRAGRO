/**
 * Montaje de piezas a la vista: separa del modelo nuevo lo que se agregó y lo lleva a su lugar.
 * También despide lo que se quitó del modelo anterior.
 */
import * as THREE from 'three';
import type { TrailerModel } from '../model';
import { subGeometry, type ModelDiff, type Part } from './diff';

/** Más piezas que esto se juntan en una sola (menos mallas sueltas). */
const MAX_PARTS = 24;

const tris = (p: Part) => p.pieces.reduce((n, x) => n + x.tris.length, 0);

function mergeParts(list: Part[]): Part {
  const by = new Map<string, number[]>();
  const box = new THREE.Box3();
  for (const p of list) {
    box.union(p.box);
    for (const x of p.pieces) {
      const arr = by.get(x.key);
      if (arr) for (const t of x.tris) arr.push(t);
      else by.set(x.key, x.tris.slice());
    }
  }
  return { box, pieces: [...by].map(([key, t]) => ({ key, tris: t })) };
}

function limit(list: Part[]): Part[] {
  if (list.length <= MAX_PARTS) return list;
  const s = [...list].sort((a, b) => tris(b) - tris(a));
  return [...s.slice(0, MAX_PARTS - 1), mergeParts(s.slice(MAX_PARTS - 1))];
}

/** Hacia dónde queda "afuera" para una pieza: de ahí viene al montarse y desde ahí se la mira. */
export function outward(box: THREE.Box3, model: TrailerModel): THREE.Vector3 {
  const L = model.layout;
  const c = box.getCenter(new THREE.Vector3());
  const side = Math.abs(c.z) < 0.2 ? 1 : Math.sign(c.z);
  if (c.x < L.rearX + 0.4) return new THREE.Vector3(-1, 0.2, 0.55 * side).normalize();
  if (c.x > L.frontX - 0.15) return new THREE.Vector3(1, 0.24, 0.7 * side).normalize();
  if (box.min.y > L.totalHeight - 0.5 || (Math.abs(c.z) < L.W / 2 - 0.35 && c.y > L.floorY + 0.2)) return new THREE.Vector3(0.35, 0.8, 0.7 * side).normalize();
  return new THREE.Vector3(0.3, 0.12, side).normalize();
}

interface Loose {
  part: Part;
  meshes: { mesh: THREE.Mesh; base: THREE.Matrix4; toParent: THREE.Matrix4 }[];
  center: THREE.Vector3;
  from: THREE.Vector3;
}

export interface Assembly3D {
  added: Part[];
  removed: Part[];
  /** Avance del montaje de la pieza agregada `i` (0 = todavía no está, 1 = en su lugar). */
  setAdded: (i: number, k: number) => void;
  /** Avance del retiro de lo que ya no va (0 = en su lugar, 1 = no está). */
  setRemoved: (k: number) => void;
  dispose: () => void;
}

const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);

export function assemble(from: TrailerModel, to: TrailerModel, d: ModelDiff): Assembly3D {
  const added = limit(d.added);
  const removed = d.removed.length ? [mergeParts(d.removed)] : [];
  const undo: (() => void)[] = [];
  const T = new THREE.Matrix4();
  const S = new THREE.Matrix4();
  const M = new THREE.Matrix4();
  const v = new THREE.Vector3();

  // Las mallas del modelo nuevo quedan sin lo agregado, que pasa a mallas sueltas.
  const cut = new Map<string, Set<number>>();
  for (const p of added)
    for (const x of p.pieces) {
      let s = cut.get(x.key);
      if (!s) cut.set(x.key, (s = new Set()));
      for (const t of x.tris) s.add(t);
    }
  const whole = new Map<string, THREE.BufferGeometry>();
  for (const [key, s] of cut) {
    const mesh = to.buckets.get(key)!;
    const g = mesh.geometry;
    whole.set(key, g);
    const rest: number[] = [];
    const n = g.getAttribute('position').count / 3;
    for (let t = 0; t < n; t++) if (!s.has(t)) rest.push(t);
    const cutG = subGeometry(g, rest);
    mesh.geometry = cutG;
    undo.push(() => {
      mesh.geometry = g;
      cutG.dispose();
    });
  }

  const loosen = (part: Part, src: TrailerModel, geo: (key: string) => THREE.BufferGeometry): Loose => {
    const inv = new THREE.Matrix4().copy(src.root.matrixWorld).invert();
    const center = part.box.getCenter(new THREE.Vector3());
    const size = part.box.getSize(new THREE.Vector3()).length();
    const out = outward(part.box, to);
    const loose: Loose = { part, meshes: [], center, from: out.multiplyScalar(THREE.MathUtils.clamp(size * 0.55, 0.3, 1.3)) };
    for (const x of part.pieces) {
      const o = src.buckets.get(x.key)!;
      const g = subGeometry(geo(x.key), x.tris);
      const mesh = new THREE.Mesh(g, o.material);
      mesh.castShadow = o.castShadow;
      mesh.receiveShadow = o.receiveShadow;
      mesh.renderOrder = o.renderOrder;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      // Cuelga del mismo nodo que la malla original: si el nodo se mueve, la pieza lo sigue.
      const parent = src === to ? o.parent! : to.root;
      parent.updateWorldMatrix(true, false);
      const toParent = new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(to.root.matrixWorld);
      loose.meshes.push({ mesh, base: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), toParent });
      parent.add(mesh);
      undo.push(() => {
        parent.remove(mesh);
        g.dispose();
      });
    }
    return loose;
  };

  const place = (l: Loose, k: number) => {
    const e = easeOut(THREE.MathUtils.clamp(k, 0, 1));
    const s = Math.max(1e-4, Math.min(1, e * 1.05));
    v.copy(l.center).addScaledVector(l.from, 1 - e);
    T.makeTranslation(v.x, v.y, v.z).multiply(S.makeScale(s, s, s)).multiply(M.makeTranslation(-l.center.x, -l.center.y, -l.center.z));
    for (const x of l.meshes) {
      x.mesh.visible = k > 0;
      x.mesh.matrix.multiplyMatrices(x.toParent, T).multiply(x.base);
      x.mesh.matrixWorldNeedsUpdate = true;
    }
  };

  const inn = added.map((p) => loosen(p, to, (key) => whole.get(key)!));
  const out = removed.map((p) => loosen(p, from, (key) => from.buckets.get(key)!.geometry));
  inn.forEach((l) => place(l, 0));
  out.forEach((l) => place(l, 1));

  return {
    added,
    removed,
    setAdded: (i, k) => place(inn[i], k),
    setRemoved: (k) => out.forEach((l) => place(l, 1 - k)),
    dispose: () => undo.reverse().forEach((f) => f()),
  };
}
