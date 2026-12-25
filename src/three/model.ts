/**
 * Ensamblado completo del semirremolque a partir de la configuración.
 * Devuelve un grafo de escena con muy pocas mallas, una función `update`
 * para las animaciones y `dispose` para liberar toda la memoria de GPU.
 */
import * as THREE from 'three';
import { computeLayout, type Layout } from '@/core/layout';
import type { Config } from '@/core/types';
import type { AnimState, BuildCtx } from './build';
import { buildTolva } from './bodies/tolva';
import { buildBatea } from './bodies/batea';
import { buildPlataforma } from './bodies/plataforma';
import { buildFurgon } from './bodies/furgon';
import { buildCisterna } from './bodies/cisterna';
import { buildTermico } from './bodies/termico';
import { buildPortacontenedor } from './bodies/portacontenedor';
import { buildEquipo } from './bodies/equipo';
import { Assembly } from './kit/asm';
import { geoMode } from './kit/geo';
import { applyBuffers, type ModelBuffers } from './kit/buffers';

export type { BucketData, ModelBuffers } from './kit/buffers';
import type { MaterialSet } from './materials';
import { buildAccessories } from './parts/accessories';
import { buildLandingGear, buildPerimeterFrame, buildRearEnd, buildSideMarking, buildTwinRailChassis } from './parts/chassis';
import { BELLOWS_HEIGHT, LIFT_HEIGHT, buildRunningGear } from './parts/running';
import { buildCommonEquipment } from './parts/equipamiento';
import { buildLiftGate, type LiftAction } from './parts/elevadora';
import { buildRamps } from './parts/rampas';
import { buildPlatformEquipment } from './parts/plataformaEquip';
import { createWheelSet, type WheelPose } from './parts/wheels';

export interface TrailerModel {
  root: THREE.Group;
  /** Clave de geometría con la que se armó. */
  key: string;
  layout: Layout;
  anchors: Record<string, [number, number, number]>;
  livery: BuildCtx['livery'];
  rearFlaps: { x: number; y: number; z: number; w: number; h: number }[];
  grain: { x: number; y: number; z: number }[];
  update: (a: AnimState) => void;
  /** true mientras haya partículas u otra animación propia en curso. */
  isBusy: () => boolean;
  setAluminium: (alu: boolean) => void;
  /** Cargas de demostración visibles por grupo (false oculta); ver ui.demos. */
  setDemos: (d: Record<string, boolean>) => void;
  /** Auxilios a medio montar (video): tamaño 0..1 y corrimiento en metros. */
  setSpares: (k: number, dx: number, dy: number, dz: number) => void;
  /** Ruta: ángulo girado por las ruedas y movimiento de la carrocería (cabeceo, rolido, subir/bajar). */
  setWheelRoll: (angle: number) => void;
  /** Detalle de las ruedas según la distancia de la cámara. */
  setWheelDetail: (d: 'high' | 'low') => void;
  setBody: (pitch: number, roll: number, heave: number) => void;
  /** Duración de "Ver en acción" (s): 3,3 s salvo equipamiento con secuencia propia (plataforma elevadora). */
  actionSeconds: number;
  /** "Ver en acción" pasa en la parte de atrás (plataforma elevadora o rampas): la Ruta la encuadra. */
  rearAction: boolean;
  /** Mallas fusionadas (para que el worker extraiga sus buffers). */
  buckets: Map<string, THREE.Mesh>;
  dispose: () => void;
  stats: { triangles: number; meshes: number };
}

/** Campos de la configuración que afectan la geometría (los colores no). */
export function geometryKey(cfg: Config): string {
  const s = cfg.sel;
  // Las llantas (acero / aluminio) solo cambian el material: no forman parte de la clave.
  const keys = ['largo', 'alto', 'ejes', 'suspension', 'ruedas', 'ejeElevable', 'bocas', 'accionamientoLona', 'porton', 'cobertor', 'piso', 'modulosBaranda', 'amarre', 'variante', 'parantes', 'tablillas', 'techo', 'tensado', 'pisoFurgon', 'puertas', 'cajon', 'portaauxilio', 'tanqueAgua', 'matafuego', 'pasarela', 'lucesLed', 'faldones'];
  // Los tipos nuevos suman sus propias claves (los originales conservan exactamente la suya).
  const extra = NEW_KEYS[cfg.tipo];
  return cfg.tipo + '|' + keys.map((k) => s[k] ?? '').join('|') + (extra ? '|' + extra.map((k) => s[k] ?? '').join('|') : '') + equipKey(cfg) + (geoMode.lowDetail ? '|b' : '|a');
}

/** Equipamiento que cambia la geometría: solo entra en la clave si no está en su valor de serie (las claves de siempre no cambian). */
const EQUIP_GEO_KEYS = ['plataformaElevadora', 'capElevadora', 'mandoElevadora', 'bascula', 'presionNeumaticos', 'patas', 'chasisGalvanizado', 'gps', 'camaraRetroceso', 'protLaterales', 'rampas', 'twistlocks', 'guinche', 'kitAmarre', 'puertaLateral', 'isotermica', 'kitAmarreSider', 'portapallets', 'sinfin', 'portonNeumatico'];
const EQUIP_DEFAULTS = new Set<unknown>([undefined, 'sin', false, 0, '1500', 'botonera', 'estandar', 'acero']);
function equipKey(cfg: Config): string {
  const parts = EQUIP_GEO_KEYS.filter((k) => !EQUIP_DEFAULTS.has(cfg.sel[k])).map((k) => `${k}=${String(cfg.sel[k])}`);
  return parts.length ? '|' + parts.join(',') : '';
}

/** Plataforma elevadora elegida (solo furgón, sider y plataforma con barandas). */
export function liftKind(cfg: Config): 'rebatible' | 'retractil' | null {
  if (cfg.tipo !== 'furgon' && cfg.tipo !== 'plataforma') return null;
  const v = cfg.sel.plataformaElevadora;
  return v === 'rebatible' || v === 'retractil' ? v : null;
}

const NEW_KEYS: Partial<Record<Config['tipo'], string[]>> = {
  cisterna: ['capacidad', 'seccion', 'producto', 'materialTanque', 'aislacion', 'compartimentos', 'reparto', 'pasarelaTanque', 'escalera', 'bomba'],
  termico: ['espesorPanel', 'equipoFrio', 'pisoTermico', 'puertasTermico', 'cortinas', 'rielesCarne'],
  portacontenedor: ['configContenedor', 'cargaExtensible', 'contenedorAltura'],
  equipo: ['equipoTipo', 'mastil', 'compresor', 'cabinaMando', 'portaBarras', 'tambor', 'tanqueAguaHormigon', 'modGenerador', 'genLargo', 'genAlto', 'genPos', 'modOficina', 'ofiLargo', 'ofiAlto', 'ofiPos', 'modTanque', 'tanLargo', 'tanDiam', 'tanPos'],
};

const SUSP_TRAVEL = 0.055;
const LEG_RETRACT = 0.3;

/**
 * Arma el modelo. Sin `buffers` genera todo en el acto (carga inicial, worker).
 * Con `buffers` (llegados del worker) corre en modo esqueleto: solo nodos, pivotes,
 * animaciones y piezas animadas en CPU; las mallas fusionadas toman la geometría
 * ya generada. Así un cambio de opción no traba el hilo principal.
 */
export function buildTrailer(cfg: Config, mats: MaterialSet, buffers?: ModelBuffers): TrailerModel {
  if (!buffers) return buildTrailerImpl(cfg, mats);
  geoMode.stub = true;
  let m: TrailerModel;
  try {
    m = buildTrailerImpl(cfg, mats);
  } finally {
    geoMode.stub = false;
  }
  try {
    m.stats.triangles = applyBuffers(m.buckets, buffers);
  } catch (e) {
    m.dispose();
    throw e;
  }
  return m;
}

function buildTrailerImpl(cfg: Config, mats: MaterialSet): TrailerModel {
  const L = computeLayout(cfg);
  const asm = new Assembly();
  // Chasis galvanizado en caliente: todo lo que iba con la pintura del chasis pasa a zinc.
  if (cfg.sel.chasisGalvanizado === true) asm.remap.chassisPaint = 'galvanized';
  asm.node('sprung', 'root', [0, 0, 0]);

  const chassis = L.tipo === 'tolva' ? buildPerimeterFrame(asm, L) : buildTwinRailChassis(asm, L, { throughBeams: L.tipo === 'plataforma' || L.tipo === 'furgon' || L.tipo === 'termico' || L.tipo === 'equipo' });

  const ctx: BuildCtx = {
    asm,
    L,
    sel: cfg.sel,
    mats,
    chassis,
    updaters: [],
    disposers: [],
    anchors: {},
    livery: { side: [0, L.deckY + 1, 4, 1], front: null },
    slots: [],
    spares: [],
    marking: { y: L.deckY - 0.1, z: L.W / 2, x0: L.rearX + 0.1, x1: L.frontX - 0.1 },
    grain: [],
    busy: [],
    rollers: [],
  };

  const gear = buildRunningGear(asm, L, chassis.frameBottomY, { flapPrint: cfg.sel.faldones === true });
  buildLandingGear(asm, L, chassis, chassis.frameBottomY, cfg.sel.patas === 'dosVelocidades');

  if (L.tipo === 'tolva') buildTolva(ctx);
  else if (L.tipo === 'batea') buildBatea(ctx);
  else if (L.tipo === 'plataforma') buildPlataforma(ctx);
  else if (L.tipo === 'cisterna') buildCisterna(ctx);
  else if (L.tipo === 'termico') buildTermico(ctx);
  else if (L.tipo === 'portacontenedor') buildPortacontenedor(ctx);
  else if (L.tipo === 'equipo') buildEquipo(ctx);
  else buildFurgon(ctx);
  // Hasta acá, lo que abre la propia caja; con plataforma elevadora eso ocupa solo el primer tramo de "Ver en acción".
  const nBody = ctx.updaters.length;
  const lift = liftKind(cfg);
  const ramps = !lift && L.tipo === 'plataforma' && cfg.sel.rampas === true;
  const action: LiftAction | null = lift ? buildLiftGate(ctx, lift) : ramps ? buildRamps(ctx) : null;
  if (L.tipo === 'plataforma') buildPlatformEquipment(ctx);

  const extraLights = cfg.sel.lucesLed === true;
  const beamH = L.tipo === 'tolva' ? 0.3 : 0.2;
  const beamY = L.deckY - beamH / 2 - (L.tipo === 'tolva' ? 0 : 0.01);
  buildRearEnd(asm, L, {
    beamY,
    beamH,
    frameBottomY: L.tipo === 'tolva' ? L.deckY - 0.3 : L.deckY - 0.24,
    // En los tipos sin caja trasera las luces de trabajo van sobre el travesaño de cola.
    workLights: extraLights ? (L.tipo === 'cisterna' || L.tipo === 'portacontenedor' || L.tipo === 'equipo' ? L.deckY + 0.1 : L.bodyTopY - 0.12) : null,
    lift: lift !== null,
  });
  if (cfg.sel.faldones === true) {
    // Impresión sobre los barreros traseros.
    asm.into('sprung');
    for (const f of gear.rearFlaps) {
      const g = new THREE.PlaneGeometry(f.w, f.h);
      g.rotateY(-Math.PI / 2);
      g.translate(f.x, f.y, f.z);
      asm.add('flapPrint', g);
    }
  }
  buildSideMarking(asm, ctx.marking.x0, ctx.marking.x1, ctx.marking.y, ctx.marking.z, { extraLights, node: ctx.marking.node });
  // Antes que los accesorios: el indicador de la báscula reserva su lugar en el lateral.
  buildCommonEquipment(ctx, { beamY, beamH, lift: lift !== null });
  buildAccessories(ctx);

  // Ruedas (instanciadas) + auxilios.
  const poses: WheelPose[] = [...gear.wheelPoses];
  for (const sp of ctx.spares) poses.push({ x: sp.x, y: sp.y, z: sp.z, side: 1, axle: -1, euler: sp.euler });
  const wheels = createWheelSet(poses, L.dual, L.aluminium, mats, { tpms: cfg.sel.presionNeumaticos === true });
  for (const o of wheels.objects) asm.attach(o, 'root');

  ctx.anchors.pernoRey = [L.kingpinX, L.kingpinY - 0.05, 0];
  ctx.anchors.patas = [L.landingX, 0.85, chassis.legZ + 0.12];
  ctx.anchors.suspension = [L.axles[Math.min(1, L.axles.length - 1)].x - 0.1, L.wheelR + 0.18, L.railZ + 0.25];
  ctx.anchors.ruedas = [L.axles[0].x, L.wheelR, L.W / 2];
  ctx.anchors.ejes = [(L.axles[0].x + L.axles[L.axles.length - 1].x) / 2, L.wheelR, L.W / 2];
  ctx.anchors.reflectivos = [L.rearX + L.L * 0.22, ctx.marking.y, ctx.marking.z + 0.01];
  ctx.anchors.chasis = [L.landingX - 0.7, chassis.frameBottomY + 0.2, L.tipo === 'tolva' ? L.W / 2 - 0.02 : L.railZ + 0.08];
  ctx.anchors.trasera = [L.rearX, L.deckY, 0];
  ctx.anchors.frente = [L.frontX, L.deckY + 0.5, 0];

  const built = asm.build(mats);
  const { nodes } = built;
  const air = L.suspension === 'neumatica';
  const liftIndex = L.axles.findIndex((a) => a.lifted);

  // Cargas de demostración (contenedor, carga con el kit de amarre): las muestra u oculta el panel.
  // Durante "Ver en acción" con secuencia propia (rampas, elevadora) se ocultan: la carga es otra.
  const demoNodes = Object.keys(nodes).filter((n) => n.startsWith('demo_'));
  const demoState: Record<string, boolean> = {};
  let acting = false;
  const applyDemos = () => {
    const containerOn = nodes.demo_twistlocks !== undefined && demoState.twistlocks !== false;
    for (const n of demoNodes) {
      const id = n.slice(5);
      let on = demoState[id] !== false && !(action && acting);
      // El contenedor ocupa el piso: la carga del kit de amarre se ve sin él.
      if (id === 'kitAmarre' && containerOn) on = false;
      nodes[n].visible = on;
    }
  };
  applyDemos();

  const body = { pitch: 0, roll: 0, heave: 0 };
  const bodyAnim: AnimState = { accion: 0, lona: 0, susp: 0, elevado: 0, patas: 0, time: 0, dt: 0 };
  let suspY = 0;
  const applyBody = () => {
    nodes.sprung.position.y = suspY + body.heave;
    nodes.sprung.rotation.set(body.roll, 0, -body.pitch);
  };
  const update = (a: AnimState) => {
    const s = air ? a.susp * SUSP_TRAVEL : 0;
    suspY = s;
    applyBody();
    if (nodes.legs) nodes.legs.position.y = a.patas * LEG_RETRACT - s;
    L.axles.forEach((_, i) => {
      const lift = i === liftIndex ? a.elevado * LIFT_HEIGHT : 0;
      const ax = nodes[`axle${i}`];
      if (ax) ax.position.y = lift;
      wheels.setAxleLift(i, lift);
      const b = nodes[`bellows${i}`];
      if (b) b.scale.y = Math.max(0.35, (BELLOWS_HEIGHT + s - lift) / BELLOWS_HEIGHT);
    });
    if (action) {
      bodyAnim.accion = action.bodyEnd > 0 ? Math.min(1, a.accion / action.bodyEnd) : 0;
      bodyAnim.lona = a.lona;
      bodyAnim.susp = a.susp;
      bodyAnim.elevado = a.elevado;
      bodyAnim.patas = a.patas;
      bodyAnim.time = a.time;
      bodyAnim.dt = a.dt;
    }
    ctx.updaters.forEach((u, i) => u(action && i < nBody ? bodyAnim : a, nodes));
    if (demoNodes.length && (a.accion > 0) !== acting) {
      acting = a.accion > 0;
      applyDemos();
    }
  };

  return {
    root: built.root,
    key: geometryKey(cfg),
    buckets: built.buckets,
    setAluminium: (alu: boolean) => wheels.setAluminium(alu),
    setDemos: (d: Record<string, boolean>) => {
      for (const k of Object.keys(demoState)) delete demoState[k];
      Object.assign(demoState, d);
      applyDemos();
    },
    setSpares: (k: number, dx: number, dy: number, dz: number) => wheels.setSpares(k, dx, dy, dz),
    setWheelRoll: (angle: number) => {
      wheels.setRoll(angle);
      // Piezas que giran con el avance (tambor de la hormigonera).
      for (const r of ctx.rollers) r(angle, built.nodes);
    },
    setWheelDetail: (d: 'high' | 'low') => wheels.setDetail(d),
    setBody: (pitch: number, roll: number, heave: number) => {
      body.pitch = pitch;
      body.roll = roll;
      body.heave = heave;
      applyBody();
    },
    actionSeconds: action ? action.seconds : (ctx.actionSeconds ?? 1 / 0.3),
    rearAction: !!action,
    layout: L,
    anchors: ctx.anchors,
    livery: ctx.livery,
    rearFlaps: gear.rearFlaps,
    grain: ctx.grain,
    update,
    isBusy: () => ctx.busy.some((b) => b()),
    stats: { triangles: Math.round(built.triangles), meshes: built.meshes },
    dispose: () => {
      built.dispose();
      wheels.dispose();
      ctx.disposers.forEach((d) => d());
    },
  };
}
