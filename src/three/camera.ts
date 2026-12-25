/**
 * Encuadres de cámara: presets y focos calculados a partir del layout, de modo
 * que funcionen con cualquier largo, alto y relación de aspecto del visor.
 */
import * as THREE from 'three';
import type { TrailerModel } from './model';

export interface Pose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export const PRESETS = ['tresCuartos', 'lateral', 'trasero', 'superior', 'ejes', 'cuello', 'interior'] as const;
export type PresetId = (typeof PRESETS)[number];

const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Distancia mínima para que la caja entre completa mirando desde `dir`. */
export function fitDistance(dir: THREE.Vector3, target: THREE.Vector3, min: THREE.Vector3, max: THREE.Vector3, tanH: number, tanV: number): number {
  const fwd = dir.clone().normalize();
  _right.crossVectors(UP, fwd).normalize();
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  _up.crossVectors(fwd, _right).normalize();
  let dist = 0;
  const v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).sub(target);
    const x = Math.abs(v.dot(_right));
    const y = Math.abs(v.dot(_up));
    const z = v.dot(fwd);
    dist = Math.max(dist, z + x / tanH, z + y / tanV);
  }
  return dist;
}

/** Cámara de cada paso del configurador. */
export const STEP_PRESET: Record<string, string> = {
  tipo: 'tresCuartos',
  dimensiones: 'paso-dimensiones',
  rodado: 'paso-rodado',
  especificos: 'paso-especificos',
  accesorios: 'paso-accesorios',
  personalizacion: 'paso-personalizacion',
};

/** Caja que la cámara nunca atraviesa durante una transición (equipo + margen). */
export function keepOutBox(model: TrailerModel, tractor: boolean): THREE.Box3 {
  const L = model.layout;
  return new THREE.Box3(new THREE.Vector3(L.rearX - 0.35, -1, -L.W / 2 - 0.45), new THREE.Vector3(L.frontX + L.frontExtra + (tractor ? 4.9 : 0.35), L.totalHeight + 0.35, L.W / 2 + 0.45));
}

export interface Framing {
  /** Relación de aspecto del área visible (ancho / alto). */
  aspect: number;
  /** FOV vertical en grados. */
  fov: number;
  /** Margen: 1 = justo, <1 deja aire. */
  margin?: number;
  /** Con tractor enganchado el conjunto es más largo hacia adelante. */
  tractor?: boolean;
  /** Desplazamiento vertical del encuadre (fracción de media pantalla; + baja el equipo). */
  shift?: number;
  /** Fracción de la altura tapada abajo por la barra del visor: el equipo se encuadra por encima. */
  bottomInset?: number;
  /** Encuadre propio para las tomas de conjunto (video): recibe la caja y la dirección de la cámara. */
  ajustar?: (box: THREE.Box3, dir: THREE.Vector3) => Pose;
}

/**
 * Franjas del visor tapadas por la interfaz (barra de herramientas abajo, tarjeta de precio
 * arriba a la izquierda), como fracción de la altura. Sin DOM (pruebas, capturas): 0.
 */
export function viewerInsets(): { bottom: number; top: number } {
  if (typeof document === 'undefined') return { bottom: 0, top: 0 };
  const stage = document.querySelector('.stage')?.getBoundingClientRect();
  if (!stage || stage.height < 10) return { bottom: 0, top: 0 };
  const bar = document.querySelector('.stage .topbar')?.getBoundingClientRect();
  const price = document.querySelector('.stage .price-float')?.getBoundingClientRect();
  const bottom = bar && bar.height > 0 ? Math.max(0, stage.bottom - bar.top + 8) / stage.height : 0;
  // La tarjeta de precio tapa solo la izquierda: cuenta la mitad.
  const top = price && price.height > 0 && price.top < stage.top + stage.height / 2 ? (Math.max(0, price.bottom - stage.top) / stage.height) * 0.5 : 0;
  return { bottom: Math.min(0.3, bottom), top: Math.min(0.2, top) };
}

export function poseFor(id: string, model: TrailerModel, f: Framing): Pose {
  const L = model.layout;
  const margin = f.margin ?? 0.84;
  const inset = Math.max(0, f.bottomInset ?? 0);
  const tanFull = Math.tan(THREE.MathUtils.degToRad(f.fov / 2)) * margin;
  const tanH = tanFull * f.aspect;
  // La franja tapada no cuenta para encuadrar el alto.
  const tanV = tanFull * (1 - inset);
  const frontX = L.frontX + L.frontExtra + (f.tractor ? 4.6 : 0);
  const min = new THREE.Vector3(L.rearX - 0.1, 0, -L.W / 2);
  const max = new THREE.Vector3(frontX, Math.max(L.totalHeight, f.tractor ? 3.6 : 0), L.W / 2);
  const center = new THREE.Vector3((min.x + max.x) / 2, max.y * 0.46, 0);
  const fit = (dir: THREE.Vector3, target = center): Pose => {
    if (f.ajustar) return f.ajustar(new THREE.Box3(min, max), dir);
    const d = fitDistance(dir, target, min, max, tanH, tanV);
    // Centro del área visible: por encima de la barra de abajo (y algo más abajo si arriba hay interfaz).
    const lift = d * Math.tan(THREE.MathUtils.degToRad(f.fov / 2)) * ((f.shift ?? 0) - inset);
    const t = target.clone();
    t.y += lift;
    const p = target.clone().addScaledVector(dir.clone().normalize(), d);
    p.y += lift;
    return { position: p, target: t };
  };
  const anchor = (key: string, fallback: [number, number, number]) => new THREE.Vector3(...(model.anchors[key] ?? fallback));
  const close = (target: THREE.Vector3, dir: THREE.Vector3, dist: number): Pose => {
    // En pantallas angostas hay que alejarse un poco para ver lo mismo.
    const k = f.aspect < 1 ? 1 + (1 - f.aspect) * 0.9 : 1;
    const p = target.clone().addScaledVector(dir.clone().normalize(), dist * k);
    p.y = Math.max(0.28, p.y);
    return { position: p, target };
  };

  // Cámaras de "Ver en acción" en el predio: encuadran lo que se mueve (y lo que cae).
  const fitBox = (dir: THREE.Vector3, bmin: THREE.Vector3, bmax: THREE.Vector3, target: THREE.Vector3): Pose => {
    if (f.ajustar) return f.ajustar(new THREE.Box3(bmin, bmax), dir);
    const d = fitDistance(dir, target, bmin, bmax, tanH, tanV);
    const lift = d * Math.tan(THREE.MathUtils.degToRad(f.fov / 2)) * ((f.shift ?? 0) - inset);
    const t = target.clone();
    t.y += lift;
    const p = target.clone().addScaledVector(dir.clone().normalize(), d);
    p.y += lift;
    return { position: p, target: t };
  };

  switch (id) {
    case 'accion-tolva': {
      // 3/4 bajo desde el costado: bocas, compuertas con su cremallera, chorro y rejilla.
      const xs = model.grain.length ? model.grain.map((g) => g.x) : [0];
      const x0 = Math.min(...xs) - 1.6;
      const x1 = Math.max(...xs) + 1.6;
      const bmin = new THREE.Vector3(x0, 0, -L.W / 2 - 0.4);
      const bmax = new THREE.Vector3(x1, Math.min(L.totalHeight, 2.3), L.W / 2 + 0.4);
      return fitBox(new THREE.Vector3(-0.5, 0.13, 1), bmin, bmax, new THREE.Vector3((x0 + x1) / 2, 0.75, 0));
    }
    case 'accion-batea': {
      // Desde atrás y al costado, con la caja levantada y la pila que se forma detrás.
      const lift = (L.frontX - L.rearX) * Math.sin((45 * Math.PI) / 180) + L.floorY;
      const bmin = new THREE.Vector3(L.rearX - 4.2, 0, -L.W / 2 - 1.2);
      const bmax = new THREE.Vector3(L.frontX + L.frontExtra, lift, L.W / 2 + 1.2);
      return fitBox(new THREE.Vector3(-0.85, 0.32, 0.62), bmin, bmax, new THREE.Vector3((bmin.x + bmax.x) / 2 - 1.5, lift * 0.36, 0));
    }
    case 'accion-plataforma': {
      // 3/4 alto del costado: se ven las barandas volcando por módulos.
      const bmin = new THREE.Vector3(L.rearX - 0.2, 0, -L.W / 2 - 0.9);
      const bmax = new THREE.Vector3(L.frontX + L.frontExtra, L.floorY + 1.2, L.W / 2 + 0.9);
      return fitBox(new THREE.Vector3(0.3, 0.3, 1), bmin, bmax, new THREE.Vector3((bmin.x + bmax.x) / 2, L.floorY * 0.75, 0));
    }
    case 'accion-cisterna': {
      // De costado y desde arriba: el corte deja ver compartimentos, rompeolas y producto.
      const bmin = new THREE.Vector3(L.rearX - 0.2, 0.4, -L.W / 2);
      const bmax = new THREE.Vector3(L.frontX + 0.2, L.totalHeight + 0.9, L.W / 2 + 0.3);
      return fitBox(new THREE.Vector3(0.1, 0.5, 1), bmin, bmax, new THREE.Vector3((L.rearX + L.frontX) / 2, L.floorY + 1.1, 0));
    }
    case 'accion-portacontenedor': {
      // 3/4 alto: twistlocks abiertos y el contenedor levantado.
      const bmin = new THREE.Vector3(L.rearX - 0.3, 0, -L.W / 2 - 0.3);
      const bmax = new THREE.Vector3(L.frontX + 0.2, L.totalHeight + 1.8, L.W / 2 + 0.3);
      return fitBox(new THREE.Vector3(0.55, 0.32, 1), bmin, bmax, new THREE.Vector3((L.rearX + L.frontX) / 2, L.totalHeight * 0.55, 0));
    }
    case 'accion-perforadora': {
      // De costado y de lejos: entra el mástil levantado entero y los gatos en el piso.
      const m = L.equipo?.mast;
      const top = (m?.pivotY ?? 3.5) + (m?.length ?? 14) - 0.2;
      const bmin = new THREE.Vector3(L.rearX - 1.2, 0, -L.W / 2 - 0.4);
      const bmax = new THREE.Vector3(L.frontX + 0.3, top, L.W / 2 + 0.4);
      return fitBox(new THREE.Vector3(0.3, 0.12, 1), bmin, bmax, new THREE.Vector3((L.rearX + L.frontX) / 2 - 1.5, top * 0.45, 0));
    }
    case 'accion-hormigonera': {
      // Desde atrás y al costado: la canaleta desplegada y el tambor girando.
      const bmin = new THREE.Vector3(L.rearX - 3.2, 0, -L.W / 2 - 0.6);
      const bmax = new THREE.Vector3(L.rearX + 6.5, L.totalHeight, L.W / 2 + 0.6);
      return fitBox(new THREE.Vector3(-0.85, 0.32, 0.62), bmin, bmax, new THREE.Vector3(L.rearX + 1.2, L.totalHeight * 0.45, 0));
    }
    case 'accion-modular': {
      // Del lado de las puertas.
      const bmin = new THREE.Vector3(L.rearX, 0, -L.W / 2);
      const bmax = new THREE.Vector3(L.frontX, L.totalHeight, L.W / 2 + 1.4);
      return fitBox(new THREE.Vector3(0.2, 0.22, 1), bmin, bmax, new THREE.Vector3((L.rearX + L.frontX) / 2, L.totalHeight * 0.5, 0));
    }
    case 'accion-termico':
    case 'accion-furgon': {
      // Desde atrás: las puertas abren 270° hasta los laterales.
      const bmin = new THREE.Vector3(L.rearX - 1.6, 0, -L.W / 2 - 1.4);
      const bmax = new THREE.Vector3(L.rearX + 7, L.totalHeight, L.W / 2 + 1.4);
      return fitBox(new THREE.Vector3(-1, 0.2, 0.55), bmin, bmax, new THREE.Vector3(L.rearX + 1.5, L.totalHeight * 0.48, 0));
    }
    case 'accion-elevadora': {
      // 3/4 desde atrás y del lado de la botonera: la plataforma, el piso y la carga que baja.
      const reach = 3.4;
      const bmin = new THREE.Vector3(L.rearX - reach - 1.2, 0, -L.W / 2 - 0.3);
      const bmax = new THREE.Vector3(L.rearX + 2.2, L.floorY + Math.min(L.H, 2.4), L.W / 2 + 0.5);
      return fitBox(new THREE.Vector3(-0.8, 0.26, 0.62), bmin, bmax, new THREE.Vector3(L.rearX - 1.4, L.floorY * 0.62, 0));
    }
    case 'accion-rampas': {
      // 3/4 desde atrás: las rampas que bajan y la máquina que se acerca y sube.
      const bmin = new THREE.Vector3(L.rearX - 6.8, 0, -L.W / 2 - 0.4);
      const bmax = new THREE.Vector3(L.rearX + 3.2, L.floorY + 2.5, L.W / 2 + 0.4);
      return fitBox(new THREE.Vector3(-0.7, 0.3, 0.75), bmin, bmax, new THREE.Vector3(L.rearX - 1.6, L.floorY * 0.8, 0));
    }
    case 'accion-sinfin': {
      // Desde adelante y del lado derecho: el brazo que gira y el grano que cae en el carro.
      const a = anchor('sinfin', [L.frontX, 2, L.W / 2]);
      const bmin = new THREE.Vector3(a.x - 3.2, 0, -L.W / 2);
      const bmax = new THREE.Vector3(a.x + 0.4, L.totalHeight + 0.5, a.z + 5.8);
      return fitBox(new THREE.Vector3(1, 0.4, 0.55), bmin, bmax, new THREE.Vector3(a.x - 1.4, L.totalHeight * 0.45, a.z + 2.4));
    }
    case 'accion-sider': {
      // De costado, apenas desde atrás: la lona se recoge y los parantes se corren.
      const bmin = new THREE.Vector3(L.rearX - 0.2, 0, -L.W / 2);
      const bmax = new THREE.Vector3(L.frontX + L.frontExtra, L.totalHeight, L.W / 2 + 0.6);
      return fitBox(new THREE.Vector3(-0.22, 0.14, 1), bmin, bmax, new THREE.Vector3((bmin.x + bmax.x) / 2, L.totalHeight * 0.46, 0));
    }
    case 'lateral':
      return fit(new THREE.Vector3(0.0, 0.07, 1));
    case 'trasero':
    case 'trasera':
      return fit(new THREE.Vector3(-0.82, 0.2, 0.54));
    case 'superior':
      return fit(new THREE.Vector3(0.04, 1, 0.42));
    case 'ejes': {
      const span = Math.abs(L.axles[0].x - L.axles[L.axles.length - 1].x);
      return close(anchor('ejes', [0, 0.6, 1.3]).setY(0.7), new THREE.Vector3(0.28, 0.16, 1), 3.4 + span * 0.75);
    }
    case 'ruedas':
      return close(anchor('ruedas', [0, 0.52, 1.3]), new THREE.Vector3(0.45, 0.14, 1), 3.3);
    case 'suspension':
      return close(anchor('suspension', [0, 0.7, 0.8]), new THREE.Vector3(-0.55, -0.02, 1), 2.6);
    case 'cuello':
    case 'pernoRey':
      return close(anchor('pernoRey', [L.kingpinX, 1.2, 0]), new THREE.Vector3(0.38, -0.2, 1), 2.4);
    case 'chasis':
      return close(anchor('chasis', [0, 1, 0.6]), new THREE.Vector3(0.3, -0.05, 1), 3.4);
    case 'bocas':
    case 'compuertas':
      return close(anchor('compuertas', [0, 0.6, 1.2]), new THREE.Vector3(0.2, 0.05, 1), 3.6);
    case 'piston':
      return close(anchor('piston', [L.frontX, 2, 0]), new THREE.Vector3(1, 0.12, 0.75), 5.2);
    case 'porton':
    case 'puertas':
      return close(anchor(id, [L.rearX, 2, 0]), new THREE.Vector3(-1, 0.14, 0.62), 6.2);
    case 'barandas':
      return close(anchor('barandas', [0, 1.8, 1.3]), new THREE.Vector3(0.3, 0.3, 1), 6);
    case 'reflectivos':
      return close(anchor('reflectivos', [0, 1.4, 1.3]), new THREE.Vector3(-0.35, 0.08, 1), 3.2);
    case 'lona':
      return fit(new THREE.Vector3(0.5, 0.75, 0.75));
    // Cámaras por paso del configurador: cada una apunta a lo que se está editando.
    case 'paso-dimensiones':
      return fit(new THREE.Vector3(0.14, 0.12, 1));
    case 'paso-rodado':
      return poseFor('ejes', model, f);
    case 'paso-especificos':
      return fit(new THREE.Vector3(0.62, 0.62, 0.72));
    case 'paso-accesorios':
      return fit(new THREE.Vector3(0.42, 0.03, 1), new THREE.Vector3(center.x, Math.max(0.95, center.y * 0.55), 0));
    case 'paso-personalizacion': {
      const boxY = L.floorY + L.H / 2;
      return fit(new THREE.Vector3(0.1, 0.02, 1), new THREE.Vector3(center.x, boxY, 0));
    }
    // Puntos de interés de los tipos nuevos.
    case 'bocasCarga':
      return close(anchor(id, [0, 3, 0]), new THREE.Vector3(0.35, 0.8, 0.6), 4.2);
    case 'valvulas':
    case 'twistlocks':
    case 'gatos':
      return close(anchor(id, [0, 1, L.W / 2]), new THREE.Vector3(0.35, 0.18, 1), 3.2);
    case 'rompeolas':
    case 'tambor':
    case 'equipoFrio':
      return close(anchor(id, [0, 2, L.W / 2]), new THREE.Vector3(0.45, 0.2, 1), 6);
    case 'canaleta':
      return close(anchor(id, [L.rearX, 2, 0]), new THREE.Vector3(-0.9, 0.3, 0.6), 5);
    case 'mastil':
      return fit(new THREE.Vector3(0.1, 0.25, 1));
    case 'cajon':
    case 'portaauxilio':
    case 'tanqueAgua':
    case 'matafuego': {
      const a = anchor(id, [0, 1, L.W / 2]);
      return close(a, new THREE.Vector3(0.3, 0.12, Math.sign(a.z) || 1), 2.9);
    }
    case 'interior': {
      if (L.tipo === 'furgon' || L.tipo === 'termico') {
        const y = L.floorY + Math.min(1.6, L.H * 0.62);
        return { position: new THREE.Vector3(L.rearX + 0.9, y, 0.25), target: new THREE.Vector3(L.frontX - 2, y - 0.25, 0) };
      }
      return fit(new THREE.Vector3(0.06, 1, 0.34), new THREE.Vector3(0, L.floorY + 0.3, 0));
    }
    case 'tresCuartos':
    default:
      return fit(new THREE.Vector3(0.68, 0.23, 0.7));
  }
}
