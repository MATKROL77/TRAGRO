// Controlador de la escena: renderer, cámara, render on demand, reconstrucción por subgrafos,
// compileAsync antes de mostrar, calidad adaptativa y presets de cámara.
import {
  NeutralToneMapping, BoxGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PCFShadowMap, PCFSoftShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Spherical, Vector3, WebGLRenderer, type Object3D, type Texture,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { KzConfig, Selection } from '../config/types';
import type { CameraPreset } from '../config/visual';
import { t } from '../core/text';
import { ActionSequence } from './action';
import type { ActionEvent } from './action-types';
import { Backdrop } from './backdrop';
import { buildDimensions, buildGround, buildSurroundings, GROUND_Y } from './build-field';
import { buildShaft, buildTractor } from './build-tractor';
import { buildTrailer, type TrailerRig } from './build-trailer';
import { spinWheels } from './build-wheels';
import { ContactShadow, EQUIP_LAYER, type ShadowRegion } from './contact-shadow';
import { HORIZON, loadSky, resetSky, SKY_BAND, SKY_ROT, SUN_COLOR, SUN_DIR, STUDIO_SUN_DIR, type Sky } from './env-assets';
import { EnvLib } from './env-materials';
import { cameraMaxZAt, fencePull, fieldLayout, type FieldLayout } from './field-plan';
import { hotspotAt, hotspotLayout } from './hotspots';
import { MaterialLib } from './materials';
import type { Post } from './post';
import { collisionBoxes, collisions, computePlan, type Plan } from './plan';
import { detectTier, FrameMonitor, ORDER, readHardware, TIERS, type QualityChoice, type Tier, type TierSettings } from './quality';

export interface ViewState {
  /** Mostrar el tractor. */
  show_vehicle: boolean;
  show_dimensions: boolean;
  auto_rotate: boolean;
  quality: QualityChoice;
  camera: string;
  /** 'site': campo con horizonte; 'studio': fondo neutro. */
  environment: 'site' | 'studio';
}

const COMPILE_MAX_MS = 12000, MEDIA_TRY_MS = 25000, MEDIA_RETRIES = 2;

export interface SceneEvents {
  onTierChange?(tier: Tier, choice: QualityChoice): void;
  onFirstFrame?(): void;
  /** El usuario movió la cámara a mano: ningún preset queda activo. */
  onCameraChange?(name: string | null): void;
  /** Primera interacción del usuario con la cámara (oculta la ayuda). */
  onInteract?(): void;
  /** "See it in action": cambió el estado o la etapa de la secuencia. */
  onAction?(e: ActionEvent): void;
  /** Puntos de interés prendidos: dónde cae cada uno en el visor (px CSS) y si queda tapado. */
  onHotspots?(list: { id: string; x: number; y: number; hidden: boolean }[]): void;
  /** Cielo o texturas no llegaron tras los reintentos. */
  onMediaError?(what: 'sky' | 'textures'): void;
  /** Hay tractor para mostrar (siempre: está hecho en código): el botón Tractor lo refleja. */
  onVehicleAvailable?(available: boolean): void;
  /** Terminó (o se cortó) "See it in action". */
  onActionEnd?(): void;
  /** El visor perdió el contexto WebGL (o se liberó la GPU con la pestaña oculta): mostrar el aviso/póster. */
  onGpuLost?(kind: 'lost' | 'released', poster: string | null): void;
  /** La escena volvió a dibujar después de una pérdida o liberación. */
  onGpuRestored?(): void;
  /** No se pudo recuperar el 3D tras los intentos: panel con "Reload 3D view". */
  onGpuFatal?(): void;
}

type Slot = 'ground' | 'horizon' | 'trailer' | 'tractor' | 'shaft' | 'dims';
/** Aire mínimo entre una etiqueta de cota y el borde del visor (px). */
const LABEL_EDGE = 8;
const SLOTS: Slot[] = ['ground', 'horizon', 'trailer', 'tractor', 'shaft', 'dims'];

/** Altura del punto principal dentro del rectángulo libre (0 = arriba). */
const PP_Y = 0.56;
/** Intensidades calibradas con el tone mapping neutro (escena, no producto). */
const LIGHT = {
  site: { sun: 3.6, env: 1.15, hemi: 0.3, fill: 2.2, rim: 0.35, color: '#fffaf4' },
  studio: { sun: 2.3, env: 0.58, hemi: 0.24, fill: 1.3, rim: 0.7, color: '#fffaf3' },
};
/** Lo que tarda el conjunto en volver a su lugar al cortar una secuencia con avance (ms). */
const TRAVEL_BACK_MS = 900;
/** Exposición con la cámara dentro de la caja con la lona cerrada (1 = la de siempre). */
const INSIDE_EXPOSURE = { shadows: 2.1, flat: 1.5 };
/** Relación de aspecto por debajo de la cual el visor se trata como vertical (celular). */
const PORTRAIT = 0.85;
const r2 = (n: number) => Math.round(n * 20) / 20;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const yieldTask = () => new Promise<void>((resolve) => {
  const s = (globalThis as { scheduler?: { postTask?(cb: () => void, o: { priority: string }): void } }).scheduler;
  if (s?.postTask) s.postTask(resolve, { priority: 'user-visible' });
  else setTimeout(resolve, 0);
});

/** Tope de calidad de la sesión tras una pérdida de contexto, y espera antes de liberar la GPU con la pestaña oculta. */
const GPU_CAP_KEY = 'kobzarenko-tzp:gpu-cap';
const GPU_RELEASE_MS = 25000;
interface CameraTween { from: Vector3; to: Vector3; fromT: Vector3; toT: Vector3; start: number; dur: number }

type Insets = { top: number; right: number; bottom: number; left: number };
const sameInsets = (a: Insets, b: Insets) => (['top', 'right', 'bottom', 'left'] as const).every((k) => Math.abs(a[k] - b[k]) < 2);

/** Escena prestada al video de la configuración (ver `KzScene.lend` y film.ts). */
export interface SceneLoan {
  readonly cfg: KzConfig; readonly sel: Selection; readonly view: ViewState; readonly lib: MaterialLib; readonly tier: TierSettings;
  readonly scene: Scene; readonly camera: PerspectiveCamera; readonly canvas: HTMLCanvasElement;
  lost(): boolean;
  /** Plan vigente: encuadre de la luz y región de la sombra de apoyo. */
  setPlan(p: Plan): void;
  add(g: Group): void;
  remove(g: Group): void;
  /** Cámara siempre sobre el piso y sin cruzar el alambrado. */
  guard(pos: Vector3, target: Vector3): void;
  render(moving: boolean, bake: boolean): void;
  end(): void;
}

export class KzScene {
  private renderer!: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private controls!: OrbitControls;
  private readonly labels = new CSS2DRenderer();
  private readonly sun = new DirectionalLight(0xfff4e6, 3.4);
  private readonly hemi: HemisphereLight;
  /** Relleno frío del lado contrario a la luz principal y contorno desde atrás (sin sombra): el lado en sombra no queda negro. */
  private readonly fill = new DirectionalLight('#dfe8ff', 0.5);
  private readonly rim = new DirectionalLight('#f2f6ff', 0.5);
  private lib!: MaterialLib;
  /** Materiales del entorno y del vehículo receptor (uno por nivel de calidad, como `lib`). */
  private env!: EnvLib;
  private readonly backdrop: Backdrop;
  /** Sombra de apoyo horneada (y sombra del sol proyectada cuando no hay mapas de sombra). */
  private readonly contact: ContactShadow;
  private contactDirty = true;
  private contactAt = 0;
  private readonly layout: FieldLayout;
  private envTex: Texture | null = null;
  private post: Post | null = null;
  private postLoading = false;
  private settings: TierSettings;
  private choice: QualityChoice;
  private initialTier: Tier;
  private autoReduced = false;
  private pendingTier: Tier | null = null;
  private readonly monitor = new FrameMonitor();
  private readonly slots: Record<Slot, { group: Group | null; key: string }>;
  private rig: TrailerRig | null = null;
  private plan!: Plan;
  private sel!: Selection;
  private view!: ViewState;
  private raf = 0;
  private last = 0;
  private interacting = false;
  private camTween: CameraTween | null = null;
  private busy = false;
  private queued: { sel: Selection; view: ViewState } | null = null;
  /** Extensión del sujeto de la última reconstrucción (para saber si hay que reencuadrar). */
  private lastSubject: number[] | null = null;
  /** Preset de cámara vigente (null si el usuario movió la cámara a mano). */
  private activePreset: string | null = 'overview';
  private disposed = false;
  private contextLost = false;
  private firstFrameDone = false;
  private ready = false;
  private frames = 0;
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly tmpV = new Vector3();
  private readonly lastCamPos = new Vector3();
  /** Momento en que terminó la interacción o se apagó la rotación: la cola del damping dura ≤ 1 s. */
  private releaseTime = 0;
  private readonly lastCamTarget = new Vector3();
  private readonly ro: ResizeObserver;
  /** "See it in action": secuencia de descarga (ver action.ts). */
  readonly action: ActionSequence;

  constructor(private readonly stage: HTMLElement, private readonly cfg: KzConfig, private readonly events: SceneEvents, choice: QualityChoice, probeGpu: string) {
    const vc = cfg.visual_details.camera;
    this.camera = new PerspectiveCamera(vc.fov, 1, 0.5, 3000);
    this.choice = choice;
    const hw = readHardware();
    hw.gpu = probeGpu;
    this.initialTier = detectTier(hw);
    this.settings = TIERS[choice === 'auto' ? this.initialTier : choice];
    // tope de calidad de esta sesión tras una pérdida de contexto (presión de GPU)
    try {
      const capT = sessionStorage.getItem(GPU_CAP_KEY) as Tier | null;
      if (capT && ORDER.includes(capT) && ORDER.indexOf(capT) < ORDER.indexOf(this.settings.tier)) { this.settings = TIERS[capT]; this.initialTier = capT; }
    } catch { /* sin storage */ }
    this.gpuName = probeGpu;
    this.slots = Object.fromEntries(SLOTS.map((s) => [s, { group: null, key: '' }])) as KzScene['slots'];

    const bg = new Color(HORIZON);
    this.scene.background = bg;
    this.scene.fog = new Fog(bg, 70, 160);
    const ST = cfg.visual_details.studio;
    this.backdrop = new Backdrop(cfg.visual_details.field.radius * 1.08, SKY_ROT, HORIZON, ST.top, ST.bottom, SKY_BAND);
    this.contact = new ContactShadow(cfg, GROUND_Y);
    this.layout = fieldLayout(cfg);
    this.scene.add(this.backdrop.mesh, this.contact.group);
    this.hemi = new HemisphereLight(0xffffff, new Color(cfg.visual_details.colors.ground), 0.4);
    this.scene.add(this.hemi);
    this.sun.color.set(SUN_COLOR);
    this.sun.position.copy(SUN_DIR).multiplyScalar(40);
    this.scene.add(this.sun, this.sun.target, this.fill, this.rim);

    this.createRenderer();
    this.labels.domElement.className = 'labels';
    stage.append(this.labels.domElement);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(stage);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pageshow', this.onWake);
    window.addEventListener('focus', this.onWake);
    this.reduced.addEventListener('change', this.applyMotionPrefs);
    this.action = new ActionSequence({
      cfg, scene: this.scene,
      plan: () => this.plan,
      rig: () => this.rig,
      lib: () => this.lib,
      env: () => this.env,
      tier: () => this.settings,
      reduced: () => this.reduced.matches,
      portrait: () => this.camera.aspect < PORTRAIT,
      requestRender: () => this.requestRender(),
      shadowsDirty: () => { this.renderer.shadowMap.needsUpdate = true; this.contactDirty = true; },
      extentChanged: () => { this.fitShadowCamera(); this.contactDirty = true; },
      compile: (o) => this.compile(o),
      getCamera: () => (this.camSig = this.frameSig(), { pos: this.camera.position.clone(), target: this.controls.target.clone(), preset: this.activePreset, insets: { ...this.insets }, subject: this.framePts.map((q) => q.clone()) }),
      returnView: (preset) => {
        // la vista con nombre tal como se encuadra ahora (con o sin cotas), sin tocar lo que la secuencia tiene en cuadro
        const keep = this.framePts, keepFree = this.frameFree, ins = this.insets;
        const pose = this.presetPose(preset);
        const subject = this.framePts.map((q) => q.clone()), insets = { ...this.insets };
        this.framePts = keep; this.frameFree = keepFree;
        // el rectángulo libre que eligió esa vista vale para la vuelta; la secuencia sigue con el suyo
        if (!sameInsets(insets, ins)) { this.insets = ins; this.resize(); }
        this.camSig = this.frameSig();
        return { pos: pose.pos, target: pose.target, subject, insets };
      },
      flyTo: (pos, target, preset, insets) => {
        this.applyFov(preset);
        this.activePreset = preset;
        this.events.onCameraChange?.(preset);
        // al volver de la secuencia: la pose guardada vale solo con el rectángulo libre con el que se calculó
        if (insets && !sameInsets(insets, this.insets)) {
          this.insets = this.insetOptions.find((o) => sameInsets(o, insets)) ? { ...insets } : { ...this.insetOptions[0] };
          this.resize();
          if (preset && !sameInsets(insets, this.insets)) { const pose = this.presetPose(preset); this.moveCamera(pose.pos, pose.target, false); return; }
        }
        this.seqDist = 0;
        this.updateLimits();
        // al volver a una vista con nombre: si lo que se encuadra cambió durante la secuencia (se prendieron o
        // apagaron las cotas), la pose guardada ya no sirve y se vuelve a calcular la de esa vista
        if (preset && insets && this.camSig && this.frameSig().some((v, i) => Math.abs(v - this.camSig![i]) > 0.25)) {
          const pose = this.presetPose(preset);
          this.moveCamera(pose.pos, pose.target, false);
          return;
        }
        this.allowDistance(pos, target);
        this.moveCamera(pos.clone(), target.clone(), false);
      },
      frame: (pts, az, el, fill, free, loose = false) => {
        const keep = this.framePts, keepFree = this.frameFree, cur = this.insets, c = new Vector3(), dir = this.dirFrom(az, el);
        for (const q of pts) c.addScaledVector(q, 1 / pts.length);
        // durante la secuencia la proyección (punto principal) no cambia de un plano a otro; cada plano se encuadra
        // en el rectángulo libre que deja su sujeto más grande (el pedido, si sigue entre las alternativas)
        let use = free && this.insetOptions.find((o) => sameInsets(o, free)), pose: { pos: Vector3; target: Vector3 } | null = null;
        if (!use) {
          // `loose` (primer plano): al revés, el que lo deja más chico, para que entre más de la máquina alrededor
          let bd = Infinity;
          for (const o of this.insetOptions) {
            this.insets = this.seqRect(o);
            const q = this.framed(pts, c.clone(), dir, fill, false), d = q.pos.distanceTo(q.target) * (sameInsets(o, cur) ? 0.93 : 1) * (loose ? -1 : 1);
            if (d < bd) { bd = d; use = o; pose = q; }
          }
        }
        this.insets = this.seqRect(use!);
        pose ??= this.framed(pts, c, dir, fill, false);
        this.insets = cur;
        this.framePts = keep; this.frameFree = keepFree;
        return { ...pose, free: { ...use! } };
      },
      setCamera: (pos, target) => { this.camTween = null; this.allowDistance(pos, target); this.camera.position.copy(pos); this.controls.target.copy(target); },
      subject: (pts, free) => { this.framePts = pts.map((q) => q.clone()); this.frameFree = free ? this.seqRect(free) : null; },
      interacting: () => this.interacting,
      cameraMaxZ: (y) => cameraMaxZAt(this.layout, y),
      tractor: () => !!this.slots.tractor.group?.visible,
      travel: (m, ease = false) => {
        if (!ease || this.reduced.matches) { this.travelBack = null; this.applyTravel(m); return; }
        if (this.travel !== m && !this.travelBack) { this.travelBack = { from: this.travel, to: m, start: performance.now() }; this.requestRender(); }
      },
      emit: (e) => { this.layoutDims(); this.events.onAction?.(e); if (e.state !== 'playing') { this.events.onActionEnd?.(); this.applyPendingTier(); } },
    });
  }

  get tier(): Tier { return this.settings.tier; }

  /** Zona del visor tapada por la interfaz (px CSS): el encuadre se calcula sobre el rectángulo libre. */
  private insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Puntos del sujeto del último preset (para la prueba de encuadre). */
  private framePts: Vector3[] = [];
  /** Rectángulo libre en el que la secuencia encuadró su plano actual, si no es el de la vista (para la prueba de encuadre). */
  private frameFree: Insets | null = null;

  /** Alternativas de rectángulo libre (la interfaz se puede esquivar de más de una manera): cada vista usa la que deja el sujeto más grande. */
  private insetOptions: Insets[] = [{ top: 0, right: 0, bottom: 0, left: 0 }];

  setInsets(ins: Insets | Insets[]): void {
    const list = (Array.isArray(ins) ? ins : [ins]).filter((o, n, all) => all.findIndex((q) => sameInsets(q, o)) === n);
    if (list.length === this.insetOptions.length && list.every((o, n) => sameInsets(o, this.insetOptions[n]))) return;
    this.insetOptions = list.map((o) => ({ ...o }));
    this.frameFree = null;
    if (!list.some((o) => sameInsets(o, this.insets))) this.insets = { ...list[0] };
    this.resize();
    if (this.ready && this.activePreset && !this.interacting) this.setCameraPreset(this.activePreset, true);
  }

  /**
   * Rectángulo libre para un plano de la secuencia: si llega al borde de arriba del visor, deja libre la franja
   * donde va la leyenda de la secuencia (`action.hud_reserve`, px).
   */
  private seqRect(o: Insets): Insets {
    return o.top < 8 ? { ...o, top: this.cfg.visual_details.action.hud_reserve } : o;
  }

  /** Rectángulo libre en NDC: centro y semiancho/semialto. */
  private freeNdc(): { cx: number; cy: number; hw: number; hh: number } {
    const w = this.stage.clientWidth || 1, h = this.stage.clientHeight || 1, i = this.insets;
    const x0 = i.left / w, x1 = 1 - i.right / w, y0 = i.top / h, y1 = 1 - i.bottom / h;
    return { cx: x0 + x1 - 1, cy: 1 - (y0 + y1), hw: Math.max(0.2, x1 - x0), hh: Math.max(0.2, y1 - y0) };
  }

  /** Para pruebas: rectángulo libre y caja proyectada del sujeto del preset activo, en px CSS. */
  frameCheck(): { free: number[]; subject: number[]; preset: string | null } {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    const i = this.frameFree ?? this.insets;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const v = new Vector3();
    this.camera.updateMatrixWorld();
    for (const p of this.framePts) {
      v.copy(p).project(this.camera);
      const px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    return { free: [i.left, i.top, w - i.right, h - i.bottom].map(Math.round), subject: [x0, y0, x1, y1].map(Math.round), preset: this.activePreset };
  }

  /** compileAsync cuando hay KHR_parallel_shader_compile; si no, compile() (evita el aviso en GPUs por software). */
  private async compile(obj: Object3D, target: Scene = this.scene): Promise<void> {
    if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      // con tope: si el controlador nunca avisa que terminó, se sigue y los programas se compilan al dibujar
      await Promise.race([this.renderer.compileAsync(obj, this.camera, target), new Promise<void>((r) => window.setTimeout(r, COMPILE_MAX_MS))]);
      return;
    }
    // Sin compilación paralela: malla por malla, cediendo el hilo cada ~30 ms (sin tareas largas).
    const list: Object3D[] = [];
    obj.traverseVisible((o) => { if ((o as Mesh).isMesh) list.push(o); });
    let t = performance.now();
    for (const m of list) {
      if (this.disposed || this.contextLost) return;
      this.renderer.compile(m, this.camera, target);
      // Fuerza aquí el link del programa (si no, ocurre en el primer frame y lo bloquea).
      const props = this.renderer.properties.get((m as Mesh).material as object) as { currentProgram?: { getUniforms(): unknown } };
      props.currentProgram?.getUniforms();
      if (performance.now() - t > 30) { await yieldTask(); t = performance.now(); }
    }
  }

  /** Corre en tiempo ocioso (requestIdleCallback con tope). */
  private idle(fn: () => Promise<void>): void {
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o: { timeout: number }) => number }).requestIdleCallback;
    const run = () => { void fn().catch(() => undefined); };
    if (ric) ric(run, { timeout: 2500 }); else setTimeout(run, 400);
  }

  private createRenderer(): void {
    const old = this.renderer;
    const fail = (globalThis as { __kzFailRecreate?: number }).__kzFailRecreate;
    if (old && fail && fail > 0) { (globalThis as { __kzFailRecreate?: number }).__kzFailRecreate = fail - 1; throw new Error('recreación simulada que falla (e2e)'); }
    const renderer = new WebGLRenderer({ antialias: this.settings.antialias, powerPreference: 'high-performance', alpha: false, stencil: false });
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.autoUpdate = false;
    renderer.debug.checkShaderErrors = !import.meta.env.PROD;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.settings.maxPixelRatio));
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', t(this.cfg, 'view.canvas_label'));
    canvas.tabIndex = 0;
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    if (old) {
      old.domElement.replaceWith(canvas);
      old.domElement.removeEventListener('webglcontextlost', this.onContextLost);
      old.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
      old.dispose();
      try { old.forceContextLoss(); } catch { /* ya perdido */ }
    } else {
      this.stage.prepend(canvas);
    }
    this.renderer = renderer;
    // las texturas horneadas de la sombra de apoyo eran del contexto anterior
    this.contact.reset();
    this.contactDirty = true;
    this.post?.dispose();
    this.post = null;
    this.envTex?.dispose();
    const pmrem = new PMREMGenerator(renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.38;
    if (old) {
      // El entorno PMREM del cielo pertenece al contexto anterior.
      this.sky = null;
      this.backdrop.setSky(null);
      resetSky();
      if (this.ready) this.loadMedia();
    }
    if (this.view) this.applyAtmosphere();

    const target = this.controls?.target.clone();
    this.controls?.dispose();
    const vc = this.cfg.visual_details.camera;
    const controls = new OrbitControls(this.camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.minDistance = vc.min_distance;
    controls.maxDistance = vc.max_distance;
    controls.maxPolarAngle = Math.PI / 2 - (vc.min_polar_margin_deg * Math.PI) / 180;
    // Elevación máxima: alcanza para la vista de arriba sin llegar al cenital.
    controls.minPolarAngle = ((90 - vc.max_elevation_deg) * Math.PI) / 180;
    controls.screenSpacePanning = false;
    controls.autoRotateSpeed = 0.6;
    controls.addEventListener('change', () => { this.clampCamera(); this.requestRender(); });
    controls.addEventListener('start', () => { this.action.releaseCamera(); this.events.onInteract?.(); this.interacting = true; this.camTween = null; this.activePreset = null; this.events.onCameraChange?.(null); this.requestRender(); });
    controls.addEventListener('end', () => { this.interacting = false; this.releaseTime = performance.now(); this.applyPendingTier(); });
    if (target) controls.target.copy(target);
    this.controls = controls;
    this.applyShadowSettings();
    this.resize();
  }

  private applyShadowSettings(): void {
    const s = this.settings;
    this.renderer.shadowMap.enabled = s.shadows;
    this.renderer.shadowMap.type = s.softShadows ? PCFSoftShadowMap : PCFShadowMap;
    this.sun.castShadow = s.shadows;
    if (s.shadows) {
      this.sun.shadow.mapSize.set(s.shadowMapSize, s.shadowMapSize);
      this.sun.shadow.bias = -0.0008;
      this.sun.shadow.normalBias = 0.045;
      this.sun.shadow.radius = s.softShadows ? 4 : 1;
    }
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Primer armado: construye todo, precompila y muestra. */
  async init(sel: Selection, view: ViewState): Promise<void> {
    this.lib = new MaterialLib(this.cfg, this.settings, () => this.requestRender());
    this.env = new EnvLib(this.cfg, this.settings);
    this.libGen++;
    await yieldTask();
    this.sel = sel;
    this.view = { ...view };
    this.plan = computePlan(this.cfg, sel);
    await this.rebuild(false);
    // El tractor está hecho en código: siempre hay uno para mostrar.
    this.events.onVehicleAvailable?.(true);
    this.applyView(view, true);
    this.setCameraPreset(view.camera || 'overview', true);
    this.cameraEntry();
    this.applyMotionPrefs();
    this.ready = true;
    this.syncPost();
    this.requestRender();
    // Precompila los materiales en tiempo ocioso, después del primer frame.
    this.idle(() => this.warmup());
    // Cielo HDRI y texturas del tier: se piden después del primer frame.
    this.idle(async () => this.loadMedia());
  }

  private clamping = false;
  /**
   * Límites de la cámara: siempre sobre el piso, con el target cerca de la máquina, sin cruzar el alambrado, sin
   * meterse en los rollos, en la caja ni en el tractor. Durante "See it in action" la cámara la lleva la secuencia.
   */
  private clampCamera(): void {
    if (this.clamping || !this.plan) return;
    this.clamping = true;
    const vc = this.cfg.visual_details.camera;
    const t = this.controls.target, c = this.camera.position;
    const free = !this.action.ownsCamera && !this.camTween;
    if (free) {
      const y = this.plan.fullBox, mg = vc.target_margin, a = this.action.extent();
      // la vista elegida (encuadrada dentro del rectángulo libre) nunca se corrige: el límite solo frena el paneo
      const hm = this.homeTarget ?? t;
      const x0 = Math.min(y.xMin - mg, a ? a.xMin - mg : Infinity, hm.x), x1 = Math.max(y.xMax + mg, hm.x);
      const z0 = Math.min(y.zMin - mg, a ? a.zMin - mg : Infinity, hm.z), z1 = Math.max(y.zMax + mg, a ? a.zMax + mg : -Infinity, hm.z);
      const tx = Math.min(x1, Math.max(x0, t.x)), tz = Math.min(z1, Math.max(z0, t.z));
      const ty = Math.min(Math.max(this.plan.maxHeight + 2, hm.y), Math.max(Math.min(0, hm.y), t.y));
      if (tx !== t.x || tz !== t.z || ty !== t.y) { c.x += tx - t.x; c.z += tz - t.z; c.y += ty - t.y; t.set(tx, ty, tz); }
    }
    if (this.view?.environment !== 'studio') {
      // el alambrado no queda a la vista por delante: la cámara se acerca por el mismo rayo
      const pull = fencePull(this.layout, c, t);
      if (pull < 1) c.lerpVectors(t, c, pull);
      // los rollos se rodean
      if (c.y < 2.4) for (const q of this.layout.bales) {
        const qx = q.x - this.travel, dx = c.x - qx, dz = c.z - q.z, d = Math.hypot(dx, dz);
        if (d < 2 && d > 1e-3) { c.x = qx + (dx / d) * 2; c.z = q.z + (dz / d) * 2; }
      }
    }
    if (free) this.keepOutside(c, t);
    if (c.y < vc.min_height) c.y = vc.min_height;
    this.clamping = false;
  }

  /** La cámara no entra en la caja ni en el tractor; adentro de la caja solo cuando mira algo de adentro (vista Inside). */
  private keepOutside(c: Vector3, t: Vector3): void {
    const p = this.plan, b = p.body, m = this.cfg.visual_details.camera.body_clearance, TR = this.cfg.visual_details.tractor;
    const within = (v: Vector3, q: number[]) => v.x > q[0] && v.x < q[1] && v.y > q[2] && v.y < q[3] && Math.abs(v.z) < q[4];
    const boxes: number[][] = [];
    const hz = p.dims.width / 2 + m;
    if (within(t, [b.x0, b.x1, b.floorY, b.topY + 0.3, b.halfIn])) {
      // adentro: entre las paredes (o sale por arriba)
      if (c.y < b.topY && within(c, [b.x0 - m, b.x1 + m, 0, b.topY, hz])) {
        c.x = Math.min(b.wallX - 0.45, Math.max(b.x0 + 0.25, c.x));
        c.z = Math.min(b.halfIn - 0.3, Math.max(-(b.halfIn - 0.3), c.z));
        c.y = Math.max(c.y, b.floorY + 0.35);
      }
    } else {
      boxes.push([b.x0 - m, b.x1 + m, 0, b.topY + m, hz]);
    }
    if (this.view.show_vehicle) boxes.push([p.tractor.x - (TR.rear_tyre_d / 2) * p.tractor.scale - m, p.tractor.frontX + m, 0, p.tractor.height + m, p.tractor.halfW + m]);
    for (const q of boxes) {
      if (!within(c, q)) continue;
      // sale por el rayo que viene del target, hasta la cara de la caja
      const d = this.tmpV.copy(c).sub(t);
      if (d.lengthSq() < 1e-6) d.set(0, 0, -1);
      d.normalize();
      const sx = d.x > 1e-6 ? (q[1] - c.x) / d.x : d.x < -1e-6 ? (q[0] - c.x) / d.x : Infinity;
      const sy = d.y > 1e-6 ? (q[3] - c.y) / d.y : d.y < -1e-6 ? (q[2] - c.y) / d.y : Infinity;
      const sz = d.z > 1e-6 ? (q[4] - c.z) / d.z : d.z < -1e-6 ? (-q[4] - c.z) / d.z : Infinity;
      c.addScaledVector(d, Math.min(sx, sy, sz) + 0.02);
    }
  }

  /** Tope de alejamiento según el tamaño del conjunto: un poco más que la vista general. */
  private updateLimits(): void {
    if (!this.plan || !this.view || !this.controls) return;
    const vc = this.cfg.visual_details.camera, P = vc.presets.overview, portrait = this.camera.aspect < PORTRAIT;
    const pts = this.subjectPts(this.view.show_vehicle), center = new Vector3();
    for (const q of pts) center.addScaledVector(q, 1 / pts.length);
    const fit = this.fitDistance(pts, center, this.dirFrom(portrait ? P.az_portrait : P.az, portrait ? P.el_portrait : P.el));
    // los planos de la secuencia y su vista de llegada pueden pedir más distancia (entra también lo descargado)
    this.controls.maxDistance = Math.min(vc.max_distance, Math.max(fit * vc.zoom_out_factor, this.seqDist));
  }

  /** Distancia que pide la cámara de la secuencia: el tope de alejamiento la deja pasar. */
  private seqDist = 0;
  private allowDistance(pos: Vector3, target: Vector3): void {
    const d = pos.distanceTo(target) * 1.02;
    if (d <= this.seqDist) return;
    this.seqDist = d;
    this.controls.maxDistance = Math.min(this.cfg.visual_details.camera.max_distance, Math.max(this.controls.maxDistance, d));
  }

  /** La vista Inside usa un ángulo más abierto (adentro de la caja no hay lugar para alejarse). */
  private applyFov(preset: string | null): void {
    const vc = this.cfg.visual_details.camera, fov = preset === 'inside' ? vc.inside.fov : vc.fov;
    if (this.camera.fov === fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.updateLimits();
  }

  /** Para capturas de revisión: posiciones clave del plan. */
  planInfo(): Record<string, number[]> {
    const p = this.plan, b = p.body;
    return {
      body: [b.x0, b.x1, b.floorY, b.rimY, b.topY, b.halfOut], eye: [p.drawbar.eyeX, p.drawbar.eyeY], axles: p.axles.map((a) => a.x),
      tyre: [p.tyre.r, p.tyre.w, p.wheelZ], rear: [p.rear.rearX, p.rear.topY, p.rear.outlet.x, p.rear.outlet.y],
      pile: [p.rear.pile.x, p.rear.pile.z, p.rear.pile.rx, p.rear.pile.rz, p.rear.pile.h], tractor: [p.tractor.x, p.tractor.frontX, p.tractor.height],
      dims: [p.dims.length, p.dims.width, p.dims.height, p.dims.bodyLength], volume: [p.volume],
    };
  }

  /**
   * Teclado: gira la cámara alrededor del punto de mira (grados; dAz > 0 hacia la derecha, dEl > 0 hacia arriba).
   * Vale lo mismo que arrastrar: deja de haber vista activa y se respetan los límites de cámara.
   */
  orbit(dAzDeg: number, dElDeg: number): void { this.nudge(dAzDeg, dElDeg, 1); }

  /** Teclado: acerca (f < 1) o aleja (f > 1) la cámara, dentro de los límites de zoom. */
  dolly(f: number): void { this.nudge(0, 0, f); }

  private nudge(dAzDeg: number, dElDeg: number, f: number): void {
    if (!this.controls || !(f > 0)) return;
    const c = this.controls, off = this.camera.position.clone().sub(c.target), sph = new Spherical().setFromVector3(off);
    sph.theta -= (dAzDeg * Math.PI) / 180;
    sph.phi = Math.min(c.maxPolarAngle, Math.max(c.minPolarAngle, sph.phi - (dElDeg * Math.PI) / 180));
    sph.radius = Math.min(c.maxDistance, Math.max(c.minDistance, sph.radius * f));
    sph.makeSafe();
    // igual que al arrastrar: la secuencia suelta la cámara y ya no hay vista activa
    this.action.releaseCamera();
    this.events.onInteract?.();
    this.camTween = null;
    if (this.activePreset !== null) { this.activePreset = null; this.events.onCameraChange?.(null); }
    this.camera.position.copy(c.target).add(off.setFromSpherical(sph));
    this.camera.lookAt(c.target);
    this.clampCamera();
    c.update();
    this.requestRender();
  }

  /** Para capturas de revisión: cámara en una posición exacta mirando a un punto. */
  lookAt(pos: number[], target: number[]): void {
    this.action.releaseCamera();
    this.activePreset = null;
    this.moveCamera(new Vector3(pos[0], pos[1], pos[2]), new Vector3(target[0], target[1], target[2]), true);
  }

  /** Para pruebas: choques entre piezas en la configuración actual (debe ser []). */
  collisions(): string[] { return collisions(collisionBoxes(this.cfg, this.plan, this.view.show_vehicle)); }

  /** Para pruebas: pose de la cámara. */
  cameraPose(): number[] { return [...this.camera.position.toArray(), ...this.controls.target.toArray()].map((n) => +n.toFixed(2)); }

  /** Para pruebas: resumen del grafo por subgrafo. */
  debug(): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const s of SLOTS) out[s] = this.slots[s].group?.children.map((c) => `${c.name || c.type}:${c.visible ? 'v' : 'h'}`) ?? [];
    out.contact = this.contact.info();
    out.media = [String(this.mediaReady)];
    out.state = [`busy:${this.busy}`, `queued:${!!this.queued}`, `paint:${(this.lib.m.body as MeshStandardMaterial).color.getHexString()}`, `model:${this.plan.model.id}`, `rear:${this.plan.unit}`];
    out.tier = [this.settings.tier, `shadows:${this.renderer.shadowMap.enabled}`, `sunCast:${this.sun.castShadow}`, `map:${this.sun.shadow.map ? this.sun.shadow.map.width : 'null'}`, `aa:${this.renderer.getContextAttributes()?.antialias}`, `pr:${this.renderer.getPixelRatio()}`];
    let cast = 0, recv = 0;
    this.scene.traverse((o) => { if ((o as Mesh).isMesh) { if (o.castShadow) cast++; if (o.receiveShadow) recv++; } });
    out.frames = [String(this.frames)];
    const dg = this.slots.dims.group;
    out.dimsLayout = dg ? [String(dg.scale.z), String(r2(dg.getObjectByName('dims:rear')?.position.x ?? 0)), dg.visible ? 'v' : 'h'] : [];
    out.gpu = this.gpuStats();
    out.action = [this.action.state, this.action.phase, `group:${!!this.scene.getObjectByName('action')}`, `tractor:${!!this.slots.tractor.group?.visible}`];
    // avance del conjunto (m) y giro acumulado de la primera rueda del remolque (rad)
    let turn = 0;
    this.slots.trailer.group?.traverse((o) => { const w = o.userData.wheel as { angle?: number } | undefined; if (w && !turn) turn = w.angle ?? 0; });
    out.travel = [this.travel.toFixed(2), turn.toFixed(2), `hotspots:${this.hotspotsOn}`];
    // para la prueba de encuadre: puntos del acoplado (caja y cola) y del tractor en pantalla (px del visor)
    {
      const p = this.plan, b = p.body, v = new Vector3(), w = this.stage.clientWidth, h = this.stage.clientHeight;
      const grid = (x0: number, x1: number, y0: number, y1: number, hz: number, nx: number): string[] => {
        const pts: string[] = [];
        for (let i = 0; i <= nx; i++) for (const y of [y0, (y0 + y1) / 2, y1]) for (const z of [-hz, 0, hz]) {
          v.set(x0 + (x1 - x0) * i / nx, y, z).project(this.camera);
          pts.push(`${Math.round((v.x + 1) / 2 * w)},${Math.round((1 - v.y) / 2 * h)}`);
        }
        return pts;
      };
      this.camera.updateMatrixWorld();
      out.trailerPts = grid(p.rear.rearX, b.x1, 0.3, Math.max(b.topY, p.rear.unit === 'tailgate' ? b.topY : Math.min(p.rear.topY, b.topY + 0.3)), b.halfOut, 8);
      out.tractorPts = this.slots.tractor.group?.visible ? grid(p.tractor.x - 0.9 * p.tractor.scale, p.tractor.frontX, 0.2, p.tractor.height, p.tractor.halfW, 3) : [];
    }
    out.shadowInfo = [`cast:${cast}`, `recv:${recv}`, `sun:${this.sun.position.toArray().map((n) => n.toFixed(1))}`, `cam:${this.sun.shadow.camera.left},${this.sun.shadow.camera.far}`];
    // draw calls y triángulos del pase principal (sin sombras ni oclusión), medidos con un render aparte
    if (!this.contextLost) {
      const info = this.renderer.info, auto = info.autoReset;
      info.autoReset = false;
      info.reset();
      this.renderer.render(this.scene, this.camera);
      out.render = [`calls:${info.render.calls}`, `triangles:${info.render.triangles}`];
      // frame completo: sombras + pase principal + oclusión ambiental
      info.reset();
      this.renderer.shadowMap.needsUpdate = this.settings.shadows;
      this.renderNow(true);
      out.frame = [`calls:${info.render.calls}`, `triangles:${info.render.triangles}`];
      info.autoReset = auto;
      this.requestRender();
    }
    return out;
  }

  /** Precompila un objeto invisible por material (y su variante instanciada) para que ningún opcional tironee al aparecer. */
  private async warmup(): Promise<void> {
    const g = new Group();
    const geom = new BoxGeometry(0.01, 0.01, 0.01);
    const m4 = new Matrix4();
    // el piso, los árboles y las manchas de sombra los dibuja el entorno con sus propios materiales
    const L = this.lib.m, unused = new Set([L.field, L.ground, L.tree, L.shadow]);
    for (const mat of [...this.lib.all(), ...this.env.all()]) {
      if (unused.has(mat)) continue;
      const a = new Mesh(geom, mat);
      a.castShadow = a.receiveShadow = this.settings.shadows;
      const b = new InstancedMesh(geom, mat, 1);
      b.setMatrixAt(0, m4);
      b.castShadow = b.receiveShadow = this.settings.shadows;
      g.add(a, b);
    }
    g.position.set(0, -50, 0);
    g.visible = true;
    this.scene.add(g);
    try {
      await this.compile(g);
    } finally {
      this.scene.remove(g);
      geom.dispose();
      for (const c of g.children) if ((c as InstancedMesh).isInstancedMesh) (c as InstancedMesh).dispose();
    }
  }

  update(sel: Selection, view: ViewState): void {
    if (this.disposed) return;
    // "See it in action": se corta cuando cambia lo que se está mostrando (configuración, calidad, escena o tractor);
    // prender cotas, puntos o el giro automático no la corta. La pila se quita si cambia la configuración o la calidad.
    if (this.sel) {
      const changed = JSON.stringify(sel) !== JSON.stringify(this.sel) || view.quality !== this.view.quality;
      if (changed || view.environment !== this.view.environment || view.show_vehicle !== this.view.show_vehicle) this.action.sceneChanged(changed);
    }
    if (this.busy) { this.queued = { sel, view }; return; }
    this.sel = sel;
    const prevView = this.view;
    view = { ...view };
    this.view = view;
    this.plan = computePlan(this.cfg, sel);
    // cotas prendidas o apagadas con la secuencia en curso: la vista de partida y la de llegada se vuelven a encuadrar
    if (prevView && view.show_dimensions !== prevView.show_dimensions) this.action.viewChanged();
    this.applyView(view, false);
    // si cambia la calidad, la reconstrucción (una sola) la hace el cambio de nivel, ya con la vista y la selección nuevas
    if (view.quality !== prevView.quality) this.setQuality(view.quality);
    else void this.rebuild(true);
    this.requestRender();
  }

  /** Con el camión de la secuencia en escena, las cotas se acomodan para no quedar encima (ver buildDimensions). */
  private layoutDims(fromRender = false): void {
    const g = this.slots.dims.group, lay = g?.userData.receiver as { mirror: boolean; shift: number; side: number } | undefined;
    if (!g || !lay) return;
    const on = this.action.state !== 'idle', rear = g.getObjectByName('dims:rear');
    const sz = on && lay.mirror ? -1 : 1, dx = on ? lay.shift : 0;
    // camión al costado: las cotas van del otro lado y, mirando desde el lado del camión, se verían pintadas
    // encima de él (se dibujan sobre todo): desde ahí no se muestran
    const show = this.view.show_dimensions && !(on && lay.side !== 0 && this.camera.position.z * lay.side > 1);
    if (g.scale.z === sz && (!rear || rear.position.x === dx) && g.visible === show) return;
    g.scale.z = sz;
    if (rear) rear.position.x = dx;
    g.visible = show;
    if (!fromRender) this.requestRender();
  }

  private slotKey(slot: Slot): string {
    // La generación de la biblioteca entra en la clave: con materiales nuevos se reconstruye todo.
    const p = this.plan, t = `${this.settings.tier}:${this.libGen}`, v = this.view;
    const trailer = [p.model.id, p.unit, p.ext, p.cover, p.hydraulic, p.tyre.id, p.axles.map((a) => a.steer).join('')].join();
    switch (slot) {
      case 'ground': return [t, v.environment].join();
      case 'horizon': return t;
      case 'trailer': return [t, trailer, p.forcedSteer].join();
      case 'tractor': return [t, r2(p.tractor.x), p.tractor.scale].join();
      case 'shaft': return p.shaft ? [t, r2(p.tractor.x), r2(p.body.x1), r2(p.body.floorY)].join() : 'off';
      case 'dims': return v.show_dimensions ? [t, trailer].join() : 'off';
    }
  }

  private buildSlot(slot: Slot): Group | null {
    const { cfg, plan, lib, settings } = this;
    switch (slot) {
      case 'ground': return buildGround(cfg, this.env, settings, this.view.environment === 'studio');
      case 'horizon': return buildSurroundings(cfg, this.env);
      case 'trailer': {
        const rig = buildTrailer(cfg, plan, lib, settings);
        rig.root.userData.rig = rig;
        return rig.root;
      }
      case 'tractor': return buildTractor(cfg, plan, lib, settings);
      case 'shaft': return plan.shaft ? buildShaft(cfg, plan, lib, settings) : null;
      case 'dims': return this.view.show_dimensions ? buildDimensions(cfg, plan, this.env, this.sel) : null;
    }
  }

  /** Reconstruye los subgrafos cuya clave cambió; compila antes de mostrar y cambia todo en el mismo frame. */
  private async rebuild(animate: boolean): Promise<void> {
    this.busy = true;
    try {
      const fresh: [Slot, Group | null, string][] = [];
      for (const slot of SLOTS) {
        const key = this.slotKey(slot);
        if (key === this.slots[slot].key) continue;
        const t0 = performance.now();
        fresh.push([slot, this.buildSlot(slot), key]);
        // Duración de cada reconstrucción: "kz:build:<subgrafo>".
        performance.measure(`kz:build:${slot}`, { start: t0, end: performance.now() });
        // Cada subgrafo en su propia tarea: ninguna reconstrucción bloquea más de un subgrafo.
        await yieldTask();
      }
      if (fresh.length) {
        const staging = new Group();
        for (const [, g] of fresh) if (g) staging.add(g);
        staging.updateMatrixWorld(true);
        if (!this.contextLost) await this.compile(staging, this.scene);
        if (this.disposed) return;
            for (const [slot, g, key] of fresh) {
          const old = this.slots[slot].group;
          if (old) { this.scene.remove(old); disposeGroup(old); }
          this.slots[slot] = { group: g, key };
          if (slot === 'horizon' && g) g.position.x = -this.travel;
          if (g) this.scene.add(g);
          // lo que apoya en el piso entra en la sombra de apoyo horneada
          if (g && (slot === 'trailer' || slot === 'tractor' || slot === 'shaft')) g.traverse((o) => o.layers.enable(EQUIP_LAYER));
          if (slot === 'trailer') {
            this.rig = g ? (g.userData.rig as TrailerRig) : null;
            // una secuencia terminada (pila en el piso) sigue con el remolque nuevo
            this.action.refreshTier();
          }
        }
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.fitShadowCamera();
      this.applyVisibility();
      this.updateLimits();
      this.maybeReframe(animate);
      this.requestRender();
    } finally {
      this.busy = false;
    }
    if (this.queued) {
      const q = this.queued;
      this.queued = null;
      this.update(q.sel, q.view);
    }
  }

  private applyVisibility(): void {
    const show = this.view.show_vehicle, site = this.view.environment !== 'studio';
    const set = (s: Slot, v: boolean) => { const g = this.slots[s].group; if (g) g.visible = v; };
    set('tractor', show);
    set('shaft', show);
    set('dims', this.view.show_dimensions);
    this.layoutDims();
    set('horizon', site);
    // sin tractor el remolque descansa sobre el pie de apoyo
    this.rig?.setHitched(show);
    this.applyAtmosphere();
    this.renderer.shadowMap.needsUpdate = true;
    this.contactDirty = true;
    this.labels.domElement.style.display = this.view.show_dimensions ? '' : 'none';
  }

  /** Cielo, entorno, bruma y luces según Field/Studio y lo que ya se haya descargado. */
  private sky: Sky | null = null;
  /** Se incrementa con cada MaterialLib nueva (cambio de tier, manual o automático). */
  private libGen = 0;
  private applyAtmosphere(): void {
    const site = this.view?.environment !== 'studio';
    const fog = this.scene.fog as Fog;
    const L = site ? LIGHT.site : LIGHT.studio;
    const ST = this.cfg.visual_details.studio, F = this.cfg.visual_details.field;
    // el fondo lo dibuja la cúpula (cielo fotográfico o degradé de estudio); el color de la escena queda de respaldo
    (this.scene.background as Color).set(site ? HORIZON : ST.bottom);
    this.backdrop.setStudio(!site);
    if (site) {
      this.scene.environment = this.sky ? this.sky.env : this.envTex;
      this.scene.environmentRotation.set(0, this.sky ? SKY_ROT : 0, 0);
      // bruma aérea: nada cerca de la máquina; el campo lejano toma el tono del horizonte de la foto
      fog.color.set(HORIZON);
      fog.near = F.tree_min; fog.far = F.radius;
    } else {
      this.scene.environment = this.envTex;
      this.scene.environmentRotation.set(0, 0, 0);
      fog.color.set(ST.bottom);
      fog.near = F.studio_radius * 0.6; fog.far = F.studio_radius * 1.6;
    }
    // en low el entorno sale del JPG tonemapeado (más oscuro que el HDR): se compensa
    this.scene.environmentIntensity = L.env * (site && this.sky && !this.sky.fromHdr ? 1.25 : 1);
    this.sun.intensity = L.sun;
    this.sun.color.set(L.color);
    this.hemi.intensity = L.hemi;
    // la luz principal viene del lado de atrás del equipo (la sombra cae hacia las cámaras, que miran el costado
    // izquierdo); el relleno, sin sombra, da de lleno en ese costado; contorno: desde atrás y arriba
    const key = site ? SUN_DIR : STUDIO_SUN_DIR, kh = Math.hypot(key.x, key.z) || 1;
    this.fill.position.set(-0.4 * key.x / kh, 0.42, key.z > 0 ? -0.9 : 0.9).normalize().multiplyScalar(40);
    this.fill.intensity = L.fill;
    this.rim.position.set(-key.z, 0.9, key.x).normalize().multiplyScalar(40);
    this.rim.intensity = L.rim;
    this.fitShadowCamera(); // la luz principal de Studio no es el sol del cielo
  }

  /** Después del primer frame: cielo HDRI y texturas del tier. */
  private mediaReady = false;
  private loadMedia(): void {
    const gl = this.renderer;
    this.mediaReady = false;
    // Cada recurso: tiempo máximo por intento y reintentos; si no llega, se avisa y queda retryMedia().
    const attempt = <T>(what: 'sky' | 'textures', run: () => Promise<T>, live: () => boolean): Promise<T | null> => {
      const go = (n: number): Promise<T | null> => new Promise<T>((res, rej) => {
        const timer = window.setTimeout(() => rej(new Error(`${what} timeout`)), MEDIA_TRY_MS);
        run().then((v) => { window.clearTimeout(timer); res(v); }, (e: unknown) => { window.clearTimeout(timer); rej(e); });
      }).catch((e: unknown) => {
        if (!live()) return null;
        if (n < MEDIA_RETRIES) return new Promise<T | null>((r) => window.setTimeout(() => r(live() ? go(n + 1) : null), 1200 * (n + 1)));
        console.warn(`${what} unavailable`, e);
        this.events.onMediaError?.(what);
        return null;
      });
      return go(0);
    };
    const sky = attempt('sky', () => loadSky(gl, this.settings.tier), () => !this.disposed && gl === this.renderer).then((sk) => {
      if (!sk || this.disposed || gl !== this.renderer) return;
      this.sky = sk;
      // el cielo aparece con fundido (directo con movimiento reducido)
      this.backdrop.setSky(sk.background, this.reduced.matches);
      this.applyAtmosphere();
      this.requestRender();
    });
    const env = this.env;
    const tex = attempt('textures', () => env.load(this.settings.tier).then(() => true), () => !this.disposed && env === this.env).then((ok) => {
      if (!ok || this.disposed || env !== this.env) return;
      if (this.reduced.matches) env.fadeDone();
      this.requestRender();
    });
    void Promise.all([sky, tex]).then(() => { this.mediaReady = true; });
  }

  /** Vuelve a pedir cielo y texturas (botón Retry del aviso de escenario). */
  retryMedia(): void { if (!this.disposed && this.ready) this.loadMedia(); }

  private applyView(view: ViewState, initial: boolean): void {
    const wasRotating = this.controls.autoRotate;
    this.controls.autoRotate = view.auto_rotate && !this.reduced.matches;
    if (wasRotating && !this.controls.autoRotate) this.releaseTime = performance.now();
    // el giro automático prendido durante la secuencia toma la cámara, igual que un arrastre
    if (!wasRotating && this.controls.autoRotate) this.action.releaseCamera();
    if (!initial) this.applyVisibility();
  }

  private readonly applyMotionPrefs = (): void => {
    this.controls.autoRotate = !!this.view?.auto_rotate && !this.reduced.matches;
    this.requestRender();
  };

  /** Ajusta el frustum de la sombra del sol a la máquina (y a la pila de la descarga), en espacio de luz. */
  private fitShadowCamera(): void {
    if (!this.plan) return;
    const p = this.plan, pile = p.rear.pile, show = !!this.view?.show_vehicle, hasPile = p.rear.drop === 'pile';
    let xMin = Math.min(p.rearMost, hasPile ? pile.x - pile.rx : p.rearMost) - 1, xMax = (show ? p.tractor.frontX : p.drawbar.eyeX) + 1.5;
    const hw = Math.max(p.dims.width / 2, show ? p.tractor.halfW : 0);
    // la pila y el equipo trasero pueden salirse de un costado (sinfín de recarga)
    let zMin = Math.min(-hw, hasPile ? pile.z - pile.rz : 0, p.rear.outlet.z - 0.5) - 1, zMax = Math.max(hw, hasPile ? pile.z + pile.rz : 0, p.rear.outlet.z + 0.5) + 1;
    const ext = this.action.extent();
    if (ext) { xMin = Math.min(xMin, ext.xMin - 0.5); xMax = Math.max(xMax, ext.xMax + 0.5); zMin = Math.min(zMin, ext.zMin - 0.5); zMax = Math.max(zMax, ext.zMax + 0.5); }
    const cx = (xMin + xMax) / 2, cz = (zMin + zMax) / 2;
    // el portón abierto sube por encima de la caja
    const top = Math.max(p.maxHeight, show ? p.tractor.height : 0, ext ? ext.top : 0) + 1.2;
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx, 0, cz).addScaledVector(this.view?.environment === 'studio' ? STUDIO_SUN_DIR : SUN_DIR, 80);
    this.sun.target.updateMatrixWorld();
    if (!this.settings.shadows) return;
    const view = new Matrix4().lookAt(this.sun.position, this.sun.target.position, new Vector3(0, 1, 0));
    view.setPosition(this.sun.position);
    view.invert();
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity, n = Infinity, f = -Infinity;
    const v = new Vector3();
    for (const px of [xMin, xMax]) for (const py of [0, top]) for (const pz of [zMin, zMax]) {
      v.set(px, py, pz).applyMatrix4(view);
      l = Math.min(l, v.x); r = Math.max(r, v.x); b = Math.min(b, v.y); t = Math.max(t, v.y); n = Math.min(n, -v.z); f = Math.max(f, -v.z);
    }
    const cam = this.sun.shadow.camera;
    cam.left = l - 0.5; cam.right = r + 0.5; cam.bottom = b - 0.5; cam.top = t + 0.5;
    cam.near = Math.max(0.5, n - 2); cam.far = f + 2;
    cam.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
  }

  // ---------- Cámara ----------

  /** Distancia para encuadrar una caja (esquinas proyectadas) desde una dirección dada. */
  private fitDistance(box: { min: Vector3; max: Vector3 } | Vector3[], target: Vector3, dir: Vector3): number {
    const pts = Array.isArray(box) ? box : boxPoints(box);
    const vc = this.cfg.visual_details.camera;
    const vfov = (this.camera.fov * Math.PI) / 180;
    const fr = this.freeNdc();
    const tv = Math.tan(vfov / 2) * fr.hh, th = Math.tan(vfov / 2) * this.camera.aspect * fr.hw;
    const fwd = this.tmpV.copy(dir).negate().normalize();
    const right = new Vector3().crossVectors(fwd, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(right, fwd);
    let d = 0;
    for (const pt of pts) {
      const c = pt.clone().sub(target);
      const f = c.dot(fwd);
      d = Math.max(d, -f + Math.abs(c.dot(right)) / th, -f + Math.abs(c.dot(up)) / tv);
    }
    return Math.min(vc.max_distance, Math.max(vc.min_distance, d * vc.fit_margin));
  }

  private dirFrom(azDeg: number, elDeg: number): Vector3 {
    const az = (azDeg * Math.PI) / 180, el = (elDeg * Math.PI) / 180;
    return new Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  }

  /** Esquinas de una caja apoyada en el piso, simétrica en Z. */
  private boxPts(x0: number, x1: number, y1: number, hz: number, y0 = 0): Vector3[] {
    const out: Vector3[] = [];
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [-hz, hz]) out.push(new Vector3(x, y, z));
    return out;
  }

  /** Lo que el equipo trasero sobresale de la caja hacia un costado (el caño del sinfín): entra en el encuadre. */
  private rearReach(): Vector3[] {
    const r = this.plan.rear, hw = this.plan.dims.width / 2;
    if (Math.abs(r.outlet.z) <= hw) return [];
    const z = r.outlet.z + Math.sign(r.outlet.z) * 0.4;
    return [new Vector3(r.outlet.x, r.topY, z), new Vector3(r.outlet.x, r.outlet.y - 0.3, z)];
  }

  /** Puntos del remolque (con su equipo trasero) y, si se muestra, del tractor. */
  private subjectPts(withTractor: boolean): Vector3[] {
    const p = this.plan, TR = this.cfg.visual_details.tractor;
    const pts = this.boxPts(p.rearMost, p.trailerBox.xMax, p.maxHeight, p.dims.width / 2);
    pts.push(...this.rearReach());
    if (withTractor) pts.push(...this.boxPts(p.tractor.x - (TR.rear_tyre_d / 2) * p.tractor.scale, p.tractor.frontX, p.tractor.height, p.tractor.halfW));
    if (this.view.show_dimensions) {
      // las cotas van por fuera de la máquina: entran en el encuadre
      const D = this.cfg.visual_details.dimensions, off = D.offset + D.tick;
      // con equipo trasero que sobresale hay una segunda línea de largo y de alto (aproximadas), más afuera
      const extra = p.rearMost < p.drawbar.eyeX - p.dims.length - 0.15 || p.rear.topY > p.dims.height + 0.15 ? D.second_offset : 0;
      pts.push(...this.boxPts(p.rearMost - off - extra, p.trailerBox.xMax, Math.max(p.body.topY + off, p.rear.topY + D.label_lift), p.dims.width / 2 + off + extra));
    }
    return pts;
  }

  private presetPose(name: string): { pos: Vector3; target: Vector3 } {
    const p = this.plan, b = p.body, show = this.view.show_vehicle;
    const presets = this.cfg.visual_details.camera.presets as Record<string, CameraPreset>;
    const c = presets[name] ?? presets.overview;
    const portrait = this.camera.aspect < PORTRAIT;
    let pts: Vector3[];
    switch (name) {
      case 'inside': return this.insidePose();
      case 'axles': {
        const xs = p.axles.map((a) => a.x), r = p.tyre.r;
        pts = this.boxPts(Math.min(...xs) - r - 0.5, Math.max(...xs) + r + 0.5, b.floorY + 0.55, p.dims.width / 2);
        break;
      }
      case 'hitch': {
        // lanza, pie de apoyo, frente de la caja y (si está) la trasera del tractor
        pts = this.boxPts(b.x1 - 0.9, p.drawbar.eyeX + (show ? 1.1 : 0.5), b.floorY + 1.1, 1.2);
        break;
      }
      // general, lateral, trasera y de arriba: el conjunto entero adentro del rectángulo libre (nada queda cortado detrás de la interfaz)
      default: pts = this.subjectPts(show); break;
    }
    const dir = this.dirFrom(portrait ? c.az_portrait : c.az, portrait ? c.el_portrait : c.el);
    const center = new Vector3();
    for (const q of pts) center.addScaledVector(q, 1 / pts.length);
    return this.framed(pts, center, dir, c.fill);
  }

  /** Vista desde adentro de la caja, parado cerca del fondo: la pared de empuje y el piso. Vale también con lona. */
  private insidePose(): { pos: Vector3; target: Vector3 } {
    const b = this.plan.body, I = this.cfg.visual_details.camera.inside, T = this.cfg.visual_details.trailer;
    const wall = b.wallX - T.wall_t;
    const x = Math.max(b.x0 + I.rear_inset, wall - I.max_reach);
    let pos = new Vector3(x, b.floorY + Math.min(I.eye_height, b.topY - b.floorY - 0.3), -I.side_offset);
    let target = new Vector3(x + (wall - x) * 0.8, b.floorY + I.look_height, 0);
    if (this.action.state !== 'idle') {
      // con la secuencia en marcha la caja está llena: se mira desde arriba del borde, cerca del fondo, hacia la
      // pared que viene empujando
      pos = new Vector3(b.x0 + I.action_inset, b.topY + I.action_above, -I.side_offset);
      target = new Vector3(b.x0 + (b.x1 - b.x0) * I.action_look, b.floorY + I.look_height, 0);
    }
    this.framePts = [];
    for (const y of [b.floorY + 0.1, b.rimY - 0.2]) for (const z of [-b.halfIn * 0.8, b.halfIn * 0.8]) this.framePts.push(new Vector3(wall, y, z));
    return { pos, target };
  }

  /** Elige el rectángulo libre que deja este sujeto más grande (el actual gana si la diferencia es chica, para no saltar). */
  private pickInsets(pts: Vector3[], target: Vector3, dir: Vector3): void {
    if (this.insetOptions.length < 2) return;
    const cur = this.insets;
    let best = cur, bd = this.fitDistance(pts, target, dir) * 0.93;
    for (const o of this.insetOptions) {
      if (sameInsets(o, cur)) continue;
      this.insets = o;
      const d = this.fitDistance(pts, target, dir);
      if (d < bd) { bd = d; best = o; }
    }
    this.insets = cur;
    if (best !== cur) { this.insets = { ...best }; this.resize(); }
  }

  /** Encuadra la caja: proyecta sus esquinas con el aspect real, recentra el target y ajusta la distancia. */
  private framed(bx: { min: Vector3; max: Vector3 } | Vector3[], target: Vector3, dir: Vector3, fill: number, pick = true): { pos: Vector3; target: Vector3 } {
    const corner = new Vector3();
    const pts = Array.isArray(bx) ? bx : boxPoints(bx);
    this.framePts = pts.map((p) => p.clone());
    this.frameFree = null;
    // antes de copiar la cámara: elegir el rectángulo libre cambia su proyección (punto principal)
    if (pick) this.pickInsets(pts, target, dir);
    const cam = this.camera.clone();
    const fr = this.freeNdc();
    let dist = this.fitDistance(pts, target, dir) / fill;
    for (let pass = 0; pass < 6; pass++) {
      cam.position.copy(target).addScaledVector(dir, dist);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const pt of pts) {
        corner.copy(pt).project(cam);
        x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
      }
      // corrimiento del centro proyectado, en unidades de mundo a la distancia del target
      const halfH = dist * Math.tan((cam.fov * Math.PI) / 360);
      const halfW = halfH * cam.aspect;
      const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
      const up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      target.addScaledVector(right, ((x0 + x1) / 2 - fr.cx) * halfW).addScaledVector(up, ((y0 + y1) / 2 - fr.cy) * halfH);
      const span = Math.max((x1 - x0) / 2 / fr.hw, (y1 - y0) / 2 / fr.hh);
      dist *= Math.max(0.5, Math.min(1.5, span * this.cfg.visual_details.camera.fit_margin / fill));
    }
    const vc = this.cfg.visual_details.camera;
    dist = Math.min(vc.max_distance, Math.max(vc.min_distance, dist));
    return { pos: target.clone().addScaledVector(dir, dist), target };
  }

  /** Entrada de cámara al cargar: desde más lejos y girada ~30°, hasta la vista inicial (no con movimiento reducido). */
  private cameraEntry(): void {
    if (this.reduced.matches || navigator.webdriver) return;
    const to = this.camera.position.clone(), toT = this.controls.target.clone();
    const off = to.clone().sub(toT).applyAxisAngle(new Vector3(0, 1, 0), 0.5).multiplyScalar(1.35);
    off.y = Math.max(off.y, (to.y - toT.y) * 1.6);
    this.camera.position.copy(toT).add(off);
    this.controls.update();
    this.moveCamera(to, toT, false, 1900);
  }

  // ---------- "See it in action" ----------
  // La secuencia vive en action.ts (this.action).
  async playAction(): Promise<void> {
    while (this.busy || this.queued) await new Promise((r) => setTimeout(r, 60));
    this.action.play();
  }
  /** Hay una reconstrucción en curso o en cola (cambio de modelo/opciones que todavía no llegó a la escena). */
  get rebuilding(): boolean { return this.busy || !!this.queued; }
  get actionRunning(): boolean { return this.action.playing; }


  setCameraPreset(name: string, instant = false): void {
    // elegir una vista no corta "See it in action": la secuencia sigue y la cámara queda en manos del usuario
    this.action.releaseCamera();
    // entrar o salir de la vista de adentro es un corte (no se vuela a través de las paredes)
    const cut = name === 'inside' || this.camera.fov !== this.cfg.visual_details.camera.fov;
    this.applyFov(name);
    this.activePreset = name;
    if (this.seqDist) { this.seqDist = 0; this.updateLimits(); }
    // Si hay una actualización en cola, encuadrar con la configuración más nueva.
    if (this.queued) this.plan = computePlan(this.cfg, this.queued.sel);
    const pose = this.presetPose(name);
    this.moveCamera(pose.pos, pose.target, instant || cut);
  }

  /** Punto de mira de la última vista puesta por código: siempre es válido, aunque caiga fuera de la caja de paneo. */
  private homeTarget: Vector3 | null = null;
  private moveCamera(pos: Vector3, target: Vector3, instant: boolean, dur = 750): void {
    this.homeTarget = target.clone();
    if (instant || this.reduced.matches) {
      this.camTween = null;
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.requestRender();
      return;
    }
    this.camTween = { from: this.camera.position.clone(), to: pos, fromT: this.controls.target.clone(), toT: target, start: performance.now(), dur };
    this.requestRender();
  }

  /** Reencuadra solo si el sujeto cambió de tamaño (otro modelo, otro equipo trasero, tractor sí/no). */
  /** Lo que decide el encuadre de una vista: largo, alto y si van las cotas. */
  private frameSig(): number[] {
    const p = this.plan;
    return [p.rearMost, this.view.show_vehicle ? p.tractor.frontX : p.trailerBox.xMax, p.maxHeight, this.view.show_dimensions ? 1 : 0];
  }
  private camSig: number[] | null = null;

  private maybeReframe(animate: boolean): void {
    const show = this.view.show_vehicle;
    const s = this.frameSig();
    const prev = this.lastSubject;
    this.lastSubject = s;
    if (!prev || !animate || this.interacting || this.action.playing) return;
    if (s.every((v, i) => Math.abs(v - prev[i]) < 0.25)) return;
    if (this.activePreset) { this.setCameraPreset(this.activePreset); return; }
    // cámara movida a mano: conserva la dirección y ajusta la distancia
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const pts = this.subjectPts(show), center = new Vector3();
    for (const q of pts) center.addScaledVector(q, 1 / pts.length);
    const keep = this.framePts;
    const pose = this.framed(pts, center, dir, 1);
    this.framePts = keep;
    this.moveCamera(pose.pos, pose.target, false);
  }

  // ---------- Loop ----------

  /**
   * Para pruebas: color (sRGB 0–255) de la pintura de la caja iluminada. Lee píxeles sobre el lateral que mira
   * a la cámara (solo con la pintura visible) y devuelve la mediana del 10 % más luminoso.
   */
  paintProbe(): number[] {
    const hidden: Object3D[] = [];
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.visible && !(m.material as MeshStandardMaterial).userData?.paint) { m.visible = false; hidden.push(m); }
    });
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext();
    const b = this.plan.body;
    const w = this.stage.clientWidth, h = this.stage.clientHeight, pr = this.renderer.getPixelRatio();
    const px = new Uint8Array(4), out: number[][] = [];
    const p = new Vector3(), toCam = new Vector3();
    this.camera.updateMatrixWorld();
    const side = this.camera.position.z < 0 ? -1 : 1;
    for (let i = 0; i <= 60; i++) for (const ky of [0.35, 0.5, 0.65]) {
      p.set(b.x0 + 0.3 + (i / 60) * (b.x1 - b.x0 - 0.6), b.floorY + (b.rimY - b.floorY) * ky, side * b.halfOut);
      toCam.copy(this.camera.position).sub(p).normalize();
      if (toCam.z * side < 0.35) continue;
      const q = p.clone().project(this.camera);
      if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue;
      const sx = Math.round(((q.x + 1) / 2) * w * pr), sy = Math.round(((q.y + 1) / 2) * h * pr);
      gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (px[0] + px[1] + px[2] > 0) out.push([px[0], px[1], px[2]]);
    }
    for (const o of hidden) o.visible = true;
    this.requestRender();
    if (!out.length) return [];
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    out.sort((a, b2) => lum(b2) - lum(a));
    const top = out.slice(0, Math.max(1, Math.round(out.length * 0.1)));
    return top[Math.floor(top.length / 2)];
  }

  /** Captura PNG del frame actual (render síncrono + toDataURL en la misma tarea). */
  capture(): string {
    this.renderNow(true);
    return this.renderer.domElement.toDataURL('image/png');
  }

  /**
   * Vistas fijas del armado (JPEG) para el resumen y el PDF. Cada vista se dibuja en el mismo lienzo con otro
   * tamaño y otra cámara, y todo se restaura en la misma tarea: en pantalla no se ve ningún salto.
   * Sin WebGL utilizable devuelve [] (el resumen sale sin imágenes).
   */
  async captureViews(presets: string[], width: number, height: number): Promise<string[]> {
    const out: string[] = [];
    for (const name of presets) {
      if (this.disposed || this.contextLost || !this.ready || !this.plan) return [];
      const cam = this.camera, pr = this.renderer.getPixelRatio();
      const keep = { pos: cam.position.clone(), quat: cam.quaternion.clone(), insets: this.insets, options: this.insetOptions, pts: this.framePts, fov: cam.fov };
      const dims = this.slots.dims.group, dimsOn = dims?.visible ?? false;
      try {
        this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
        this.insetOptions = [this.insets];
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(width, height, false);
        cam.aspect = width / height;
        cam.clearViewOffset();
        // la vista Inside usa un ángulo más abierto: las capturas salen siempre con el de las vistas generales
        cam.fov = this.cfg.visual_details.camera.fov;
        // las líneas de cota sin sus etiquetas (que son HTML) no dicen nada en una imagen: no salen
        if (dims) dims.visible = false;
        cam.updateProjectionMatrix();
        const pose = this.presetPose(name);
        cam.position.copy(pose.pos);
        cam.lookAt(pose.target);
        cam.updateMatrixWorld();
        this.renderer.render(this.scene, cam);
        out.push(this.renderer.domElement.toDataURL('image/jpeg', 0.86));
      } catch {
        return [];
      } finally {
        this.insets = keep.insets; this.insetOptions = keep.options; this.framePts = keep.pts;
        cam.position.copy(keep.pos); cam.quaternion.copy(keep.quat);
        cam.fov = keep.fov;
        if (dims) dims.visible = dimsOn;
        this.renderer.setPixelRatio(pr);
        this.resize();
        this.renderNow(true);
      }
      await yieldTask();
    }
    return out;
  }

  /** La escena está prestada al video de la configuración: el bucle, el tamaño y las reconstrucciones esperan. */
  private lent = false;

  /**
   * Presta la escena para dibujar cuadro a cuadro a otro tamaño (video de la configuración). Con `end` vuelve todo
   * a como estaba: tamaño, cámara, piezas y lo que se haya pedido mientras tanto. null si el 3D no está disponible.
   */
  async lend(width: number, height: number): Promise<SceneLoan | null> {
    for (let i = 0; i < 200 && this.rebuilding; i++) await new Promise((r) => setTimeout(r, 50));
    if (this.rebuilding || this.lent || !this.ready || this.contextLost || this.disposed || !this.plan) return null;
    if (this.action.state !== 'idle') this.action.stop();
    this.travelBack = null;
    this.applyTravel(0);
    if (this.camTween) { this.camera.position.copy(this.camTween.to); this.controls.target.copy(this.camTween.toT); this.controls.update(); this.camTween = null; }
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.lent = this.busy = true;
    const cam = this.camera, canvas = this.renderer.domElement, own: Slot[] = ['trailer', 'shaft', 'dims'];
    const keep = { plan: this.plan, pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov, pr: this.renderer.getPixelRatio(), auto: this.controls.autoRotate, vis: own.map((q) => this.slots[q].group?.visible ?? false) };
    this.controls.autoRotate = false;
    canvas.style.objectFit = 'cover';
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    cam.fov = this.cfg.visual_details.camera.fov;
    cam.aspect = width / height;
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    // el juego de cardanes no se apaga con `visible` (pasa al armado en reposo): se saca de la escena
    for (const q of own) { const g = this.slots[q].group; if (g) this.scene.remove(g); }
    return {
      cfg: this.cfg, sel: this.sel, view: this.view, lib: this.lib, tier: this.settings, scene: this.scene, camera: cam, canvas,
      lost: () => this.contextLost || this.disposed || this.renderer.domElement !== canvas,
      setPlan: (p) => { this.plan = p; this.fitShadowCamera(); },
      add: (g) => { g.traverse((o) => o.layers.enable(EQUIP_LAYER)); this.scene.add(g); },
      remove: (g) => { this.scene.remove(g); disposeGroup(g); },
      guard: (pos, target) => {
        if (this.view.environment !== 'studio') { const pull = fencePull(this.layout, pos, target); if (pull < 1) pos.lerpVectors(target, pos, pull); }
        pos.y = Math.max(pos.y, this.cfg.visual_details.camera.min_height);
      },
      render: (moving, bake) => {
        if (moving) this.renderer.shadowMap.needsUpdate = true;
        if (bake) this.bakeContact(performance.now());
        this.backdrop.fade(1); this.env.fade(1);
        this.renderer.render(this.scene, cam);
      },
      end: () => {
        if (!this.lent) return;
        this.lent = this.busy = false;
        if (this.disposed) return;
        canvas.style.objectFit = '';
        this.plan = keep.plan;
        own.forEach((q, i) => { const g = this.slots[q].group; if (g) { this.scene.add(g); g.visible = keep.vis[i]; } });
        cam.position.copy(keep.pos); cam.quaternion.copy(keep.quat); cam.fov = keep.fov;
        this.controls.autoRotate = keep.auto;
        // el rótulo de las cubiertas es una textura compartida: vuelve al de la configuración
        this.lib.setTyreLabel(this.cfg.shared.tyres[keep.plan.tyre.id]?.label ?? '');
        if (!this.contextLost) this.renderer.setPixelRatio(keep.pr);
        this.fitShadowCamera();
        this.applyVisibility();
        this.resize();
        const q = this.queued;
        this.queued = null;
        if (q) this.update(q.sel, q.view);
        this.requestRender();
      },
    };
  }

  requestRender = (): void => {
    if (this.lent) return;
    if (!this.contextLost && this.ready && !this.disposed && this.renderer.getContext().isContextLost()) { this.handleLoss('lost'); return; }
    if (this.raf || !this.ready || this.disposed || this.contextLost || document.hidden) return;
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Carga (una vez) o libera la oclusión ambiental según el tier. */
  private syncPost(): void {
    if (!this.settings.ambientOcclusion) {
      this.post?.dispose();
      this.post = null;
      return;
    }
    if (this.post || this.postLoading) return;
    this.postLoading = true;
    void import('./post').then(({ createPost }) => {
      this.postLoading = false;
      if (this.disposed || !this.settings.ambientOcclusion) return;
      this.post = createPost(this.renderer, this.scene, this.camera, this.stage.clientWidth, this.stage.clientHeight);
      this.requestRender();
    }).catch(() => { this.postLoading = false; });
  }

  private hotspotsOn = false;
  private hotspotsSent = '';

  /** Prende o apaga los puntos de interés: mientras están prendidos se avisa dónde cae cada uno. */
  setHotspots(on: boolean): void {
    this.hotspotsOn = on;
    this.hotspotsSent = '';
    if (on) this.emitHotspots();
  }

  /** Lleva la cámara a una vista donde ese punto se ve bien. */
  focusHotspot(id: string): void {
    if (!this.ready || !this.plan) return;
    const h = hotspotLayout(this.plan).find((q) => q.id === id);
    if (!h) return;
    if ('preset' in h.view) { this.setCameraPreset(h.view.preset); this.events.onCameraChange?.(h.view.preset); return; }
    this.action.releaseCamera();
    const [x0, x1, y0, y1, z0, z1] = h.view.box, pts: Vector3[] = [];
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) pts.push(new Vector3(x, y, z));
    const cut = this.camera.fov !== this.cfg.visual_details.camera.fov;
    this.applyFov(null);
    this.activePreset = null;
    this.events.onCameraChange?.(null);
    const pose = this.framed(pts, new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), this.dirFrom(h.view.az, h.view.el), 0.9);
    this.moveCamera(pose.pos, pose.target, cut);
  }

  /** Posición en pantalla de cada punto; solo avisa si cambió algo. */
  private emitHotspots(): void {
    if (!this.hotspotsOn || !this.events.onHotspots || !this.plan || !this.ready) return;
    const w = this.stage.clientWidth, h = this.stage.clientHeight, ins = this.insets, cam = this.camera.position;
    const busy = this.action.state === 'playing', v = new Vector3(), pad = 10;
    const tractor = !!this.slots.tractor.group?.visible;
    const list = hotspotLayout(this.plan).map((q) => {
      const r = hotspotAt(this.plan, q, cam, tractor);
      v.set(r.at.x, r.at.y, r.at.z).project(this.camera);
      const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      const out = v.z > 1 || v.z < -1 || x < ins.left + pad || x > w - ins.right - pad || y < ins.top + pad || y > h - ins.bottom - pad;
      return { id: q.id, x: Math.round(x), y: Math.round(y), hidden: busy || out || r.hidden };
    });
    // dos puntos a la vista nunca quedan encimados: se separan sobre la línea que los une hasta poder tocarlos
    const vis = list.filter((q) => !q.hidden), gap = 50;
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
      const a = vis[i], b = vis[j];
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= gap) continue;
      if (d < 0.5) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
      const k = (gap - d) / 2;
      a.x = Math.round(a.x - dx * k); a.y = Math.round(a.y - dy * k);
      b.x = Math.round(b.x + dx * k); b.y = Math.round(b.y + dy * k);
    }
    const key = JSON.stringify(list);
    if (key === this.hotspotsSent) return;
    this.hotspotsSent = key;
    this.events.onHotspots(list);
  }

  private travel = 0;
  private travelBack: { from: number; to: number; start: number } | null = null;

  /** Avance del conjunto (m): el equipo no sale del origen; el suelo y el entorno corren hacia atrás y las ruedas giran. */
  private applyTravel(m: number): void {
    const d = m - this.travel;
    if (!d) return;
    this.travel = m;
    this.env.shift.value = m;
    const around = this.slots.horizon.group;
    if (around) around.position.x = -m;
    for (const s of ['trailer', 'tractor'] as const) { const g = this.slots[s].group; if (g) spinWheels(g, d); }
  }

  private readonly labelSize = new Map<string, [number, number]>();

  /** Las etiquetas de cotas que se pisan en pantalla se separan y ninguna queda cortada ni debajo de la interfaz. */
  private spreadLabels(): void {
    const dims = this.slots.dims.group;
    if (!dims) return;
    const w = this.stage.clientWidth, h = this.stage.clientHeight, pad = 3;
    // con la secuencia en escena, la franja de su leyenda tampoco se pisa
    const ins = this.action.state === 'idle' ? this.insets : this.seqRect(this.insets);
    const v = new Vector3();
    const items: { el: HTMLElement; x: number; y: number; hw: number; hh: number }[] = [];
    dims.traverse((o) => {
      const el = (o as unknown as { element?: HTMLElement }).element;
      if (!el || !(o as { isCSS2DObject?: boolean }).isCSS2DObject || el.style.display === 'none') return;
      const text = el.textContent ?? '';
      let size = this.labelSize.get(text);
      if (!size) { size = [el.offsetWidth, el.offsetHeight]; if (size[0] > 0) this.labelSize.set(text, size); }
      v.setFromMatrixPosition(o.matrixWorld).project(this.camera);
      items.push({ el, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, hw: size[0] / 2 + pad, hh: size[1] / 2 + pad });
    });
    if (items.length < 1) return;
    // el rectángulo útil es el libre de interfaz, salvo que no alcance
    const edge = LABEL_EDGE - pad, x0 = Math.max(ins.left, edge), x1 = Math.max(x0 + 120, w - Math.max(ins.right, edge)), y0 = ins.top, y1 = Math.max(ins.top + 60, h - ins.bottom);
    const clamp = (it: (typeof items)[number]) => {
      it.x = Math.min(Math.max(it.x, x0 + it.hw), Math.max(x0 + it.hw, x1 - it.hw));
      it.y = Math.min(Math.max(it.y, y0 + it.hh), Math.max(y0 + it.hh, y1 - it.hh));
    };
    items.forEach(clamp);
    for (let pass = 0; pass < 8; pass++) {
      let moved = false;
      for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
        const A = items[a], B = items[b];
        const ox = A.hw + B.hw - Math.abs(A.x - B.x), oy = A.hh + B.hh - Math.abs(A.y - B.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // se separan por el eje que pide menos movimiento
        if (oy <= ox) { const d = oy / 2 * (A.y <= B.y ? -1 : 1); A.y += d; B.y -= d; }
        else { const d = ox / 2 * (A.x <= B.x ? -1 : 1); A.x += d; B.x -= d; }
      }
      items.forEach(clamp);
      if (!moved) break;
    }
    for (const it of items) it.el.style.transform = `translate(-50%,-50%) translate(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px)`;
  }

  /**
   * Bajo la lona cerrada la caja queda en penumbra: con la cámara adentro se abre la exposición (de a poco al
   * entrar), para que piso, pared y arcos se lean. Con sombras calculadas hace falta más que sin ellas.
   */
  private coverExposure(): number {
    const p = this.plan, b = p?.body;
    if (!b || p.cover === 'none') return 1;
    const c = this.camera.position;
    const depth = Math.min(c.x - b.x0, b.x1 - c.x, b.halfIn - Math.abs(c.z), c.y - b.floorY, b.topY + 0.4 - c.y);
    const k = Math.min(1, Math.max(0, depth / 0.4));
    return 1 + ((this.renderer.shadowMap.enabled ? INSIDE_EXPOSURE.shadows : INSIDE_EXPOSURE.flat) - 1) * k * k * (3 - 2 * k);
  }

  /** withAO: el frame final (escena quieta) lleva oclusión ambiental; durante la interacción no. */
  private renderNow(withAO = true): void {
    if (this.contextLost) return;
    try {
      this.layoutDims(true);
      this.renderer.toneMappingExposure = this.coverExposure();
      if (this.post && withAO) this.post.render();
      else this.renderer.render(this.scene, this.camera);
      this.renderer.toneMappingExposure = 1;
      if (this.view?.show_dimensions) { this.labels.render(this.scene, this.camera); this.spreadLabels(); }
    } catch (e) {
      // una excepción de GL no deja el bucle muerto: si el contexto se perdió, se recupera
      if (this.renderer.getContext().isContextLost()) this.handleLoss('lost');
      else console.error(e);
    }
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    this.last = now;
    let active = false;

    if (this.camTween) {
      const tw = this.camTween;
      const k = Math.min(1, (now - tw.start) / tw.dur);
      const e = easeInOut(k);
      this.camera.position.lerpVectors(tw.from, tw.to, e);
      this.controls.target.lerpVectors(tw.fromT, tw.toT, e);
      if (k >= 1) this.camTween = null;
      active = true;
    }
    if (this.action.tick(now)) active = true;
    // el conjunto vuelve a su lugar después de una secuencia con avance (por reloj: tarda lo mismo en un equipo lento)
    if (this.travelBack) {
      const tb = this.travelBack, k = Math.min(1, (now - tb.start) / TRAVEL_BACK_MS), e = k * k * (3 - 2 * k);
      this.applyTravel(tb.from + (tb.to - tb.from) * e);
      this.renderer.shadowMap.needsUpdate = true;
      if (k >= 1) this.travelBack = null; else active = true;
    }
    // el cielo y las texturas del campo aparecen con fundido
    if (this.backdrop.fade(dt)) active = true;
    if (this.env.fade(dt)) active = true;
    // Damping de OrbitControls (por frame): con pocos FPS la cola dura segundos. Se limita a 1 s desde que
    // se suelta la cámara o se apaga la rotación, y se corta antes si el movimiento por frame es < 1 mm.
    if (!this.interacting && !this.controls.autoRotate && this.releaseTime && now - this.releaseTime > 1000) {
      const c = this.controls as unknown as { _sphericalDelta: { set(r: number, p: number, t: number): void }; _panOffset: Vector3 };
      c._sphericalDelta.set(0, 0, 0);
      c._panOffset.set(0, 0, 0);
      this.releaseTime = 0;
    }
    if (this.controls.update(dt)) {
      const moved = this.camera.position.distanceToSquared(this.lastCamPos) > 1e-6 || this.controls.target.distanceToSquared(this.lastCamTarget) > 1e-6;
      if (moved || this.interacting || this.controls.autoRotate) active = true;
    }
    this.lastCamPos.copy(this.camera.position);
    this.lastCamTarget.copy(this.controls.target);

    const moving = active || this.interacting || this.controls.autoRotate;
    // sombra de apoyo: se rehornea si cambió el equipo (durante la secuencia, unas pocas veces por segundo)
    if (this.contactDirty && (!this.action.playing || now - this.contactAt > 220)) this.bakeContact(now);
    this.renderNow(!moving);
    this.frames++;
    if (this.hotspotsOn) this.emitHotspots();
    if (!this.firstFrameDone) { this.firstFrameDone = true; this.events.onFirstFrame?.(); }

    if (active || this.interacting) {
      const verdict = this.monitor.sample(now, this.autoReduced && ORDER.indexOf(this.settings.tier) < ORDER.indexOf(this.initialTier));
      if (verdict && this.choice === 'auto') {
        const idx = ORDER.indexOf(this.settings.tier) + (verdict === 'down' ? -1 : 1);
        if (idx >= 0 && idx < ORDER.length) { this.pendingTier = ORDER[idx]; if (!this.interacting) this.applyPendingTier(); }
        // Ya en low: último recurso, pixel ratio 1.
        else if (idx < 0 && this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this.resize(); }
      }
      this.requestRender();
    } else {
      this.monitor.reset();
    }
    // Al terminar el movimiento queda pendiente un frame final con AO.
    if (moving && this.post) this.requestRender();
  };

  private bakeContact(now: number): void {
    this.contactDirty = false;
    this.contactAt = now;
    if (this.contextLost || !this.plan || !this.view) return;
    const p = this.plan, show = this.view.show_vehicle, hw = Math.max(p.dims.width / 2, show ? p.tractor.halfW : 0);
    const r: ShadowRegion = {
      xMin: p.rearMost, xMax: show ? p.tractor.frontX : p.drawbar.eyeX + 0.2,
      zMin: Math.min(-hw, p.rear.outlet.z - 0.4), zMax: Math.max(hw, p.rear.outlet.z + 0.4), top: Math.max(p.maxHeight, show ? p.tractor.height : 0),
    };
    const a = this.action.extent();
    if (a) { r.xMin = Math.min(r.xMin, a.xMin); r.xMax = Math.max(r.xMax, a.xMax); r.zMin = Math.min(r.zMin, a.zMin); r.zMax = Math.max(r.zMax, a.zMax); r.top = Math.max(r.top, a.top); }
    // sin mapas de sombra, la sombra del sol también sale de acá
    const sun = this.settings.shadows ? null : this.view.environment === 'studio' ? STUDIO_SUN_DIR : SUN_DIR;
    try {
      this.contact.bake(this.renderer, this.scene, r, sun, this.settings.tier === 'low');
    } catch (e) {
      if (!this.renderer.getContext().isContextLost()) console.error(e);
    }
  }

  // ---------- Calidad ----------

  private applyPendingTier(): void {
    if (!this.pendingTier || this.interacting || this.busy || this.action.playing) return;
    const t = this.pendingTier;
    this.pendingTier = null;
    this.autoReduced = ORDER.indexOf(t) < ORDER.indexOf(this.initialTier);
    void this.setTier(t, false);
  }

  setQuality(choice: QualityChoice): void {
    this.choice = choice;
    this.autoReduced = false;
    this.pendingTier = null;
    const target: Tier = choice === 'auto' ? this.initialTier : choice;
    // mismo nivel (p. ej. de Auto a su equivalente): solo lo que haya cambiado
    if (target === this.settings.tier) { this.events.onTierChange?.(target, choice); void this.rebuild(true); return; }
    void this.setTier(target, true);
  }

  private async setTier(tier: Tier, manual: boolean): Promise<void> {
    if (tier === this.settings.tier && !manual) return;
    const prev = this.settings;
    this.settings = TIERS[tier];
    this.monitor.reset();
    if (manual && prev.antialias !== this.settings.antialias) this.createRenderer();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.settings.maxPixelRatio));
    this.applyShadowSettings();
    this.resize();
    if (tier !== prev.tier || manual) {
      const oldLib = this.lib, oldEnv = this.env;
      this.lib = new MaterialLib(this.cfg, this.settings, () => this.requestRender());
      this.env = new EnvLib(this.cfg, this.settings);
      this.env.shift.value = this.travel;
      this.libGen++;
      await this.rebuild(false);
      oldLib.dispose();
      oldEnv.dispose();
      this.idle(() => this.warmup());
      this.loadMedia();
    }
    this.syncPost();
    this.events.onTierChange?.(this.settings.tier, this.choice);
    this.requestRender();
  }

  // ---------- Eventos del sistema ----------

  private resize(): void {
    if (this.lent) return;
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    this.post?.setSize(w, h);
    this.camera.aspect = w / h;
    // El punto principal (target) queda en el centro del rectángulo libre, no del visor.
    const i = this.insets;
    // Punto principal un poco por debajo del centro libre: más cielo arriba (horizonte alto, como en las fotos).
    const cx = (i.left + w - i.right) / 2, cy = i.top + (h - i.bottom - i.top) * PP_Y;
    if (Math.abs(cx - w / 2) > 0.5 || Math.abs(cy - h / 2) > 0.5) this.camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.updateLimits();
    this.requestRender();
  }

  private readonly onVisibility = (): void => {
    if (this.lent) return;
    if (document.hidden) {
      cancelAnimationFrame(this.raf); this.raf = 0; this.last = 0; this.monitor.reset();
      // pestaña oculta un rato: liberar la GPU (con 6 pestañas abiertas no se retienen 6 escenas en VRAM)
      clearTimeout(this.releaseTimer);
      if (this.ready && !this.contextLost) this.releaseTimer = window.setTimeout(() => this.releaseGpu(), GPU_RELEASE_MS);
      return;
    }
    clearTimeout(this.releaseTimer);
    if (this.contextLost || this.renderer.getContext().isContextLost()) { this.contextLost = true; void this.recover(); }
    else this.requestRender();
  };
  private readonly onWake = (): void => { if (!document.hidden && (this.contextLost || this.renderer.getContext().isContextLost())) { this.contextLost = true; void this.recover(); } };

  // ---------- Pérdida del contexto WebGL y recuperación ----------
  private gpuName = '';
  private gpuLosses = 0;
  private gpuRecreations = 0;
  private gpuReleases = 0;
  private recovering = false;
  private released = false;
  private releaseTimer = 0;
  private lostTimer = 0;
  private poster: string | null = null;

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.handleLoss(this.released ? 'released' : 'lost');
  };

  private handleLoss(kind: 'lost' | 'released'): void {
    if (this.contextLost) return;
    this.contextLost = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (kind === 'lost') this.gpuLosses++;
    this.events.onGpuLost?.(kind, this.poster);
    if (kind === 'released') return; // se reconstruye al volver a la pestaña
    // si el navegador no restaura el contexto en 1,5 s (caso habitual tras un reinicio de GPU), canvas nuevo
    clearTimeout(this.lostTimer);
    this.lostTimer = window.setTimeout(() => { if (this.contextLost && !document.hidden) void this.recover(); }, 1500);
  }

  private readonly onContextRestored = (): void => {
    clearTimeout(this.lostTimer);
    if (!document.hidden) void this.recover(false);
  };

  /** Pestaña oculta > 25 s: póster del último frame y GPU liberada. */
  releaseGpu(): void {
    if (this.disposed || this.contextLost || !this.ready || this.lent) return;
    try { this.poster = this.renderer.domElement.width ? this.capture() : null; } catch { this.poster = null; }
    this.released = true;
    this.gpuReleases++;
    this.post?.dispose(); this.post = null;
    this.handleLoss('released');
    try { this.renderer.dispose(); this.renderer.forceContextLoss(); } catch { /* ya liberada */ }
  }

  /**
   * Renderer nuevo con canvas nuevo (misma ruta que el cambio de calidad), conservando selección, cámara y vista.
   * Tras una pérdida real baja un tier por intento (presión de GPU) y lo recuerda para la sesión; hasta 3 intentos.
   */
  async recover(downgrade = true): Promise<boolean> {
    if (this.recovering || this.disposed) return false;
    this.recovering = true;
    clearTimeout(this.lostTimer);
    const wasReleased = this.released;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
        try {
          this.gpuRecreations++;
          let tier = this.settings.tier;
          if (downgrade && !wasReleased) {
            tier = ORDER[Math.max(0, ORDER.indexOf(tier) - 1)];
            try { sessionStorage.setItem(GPU_CAP_KEY, tier); } catch { /* sin storage */ }
          }
          this.settings = TIERS[tier];
          this.createRenderer();
          if (this.renderer.getContext().isContextLost()) throw new Error('contexto perdido al crearlo');
          this.contextLost = false;
          this.released = false;
          await this.setTier(tier, true);
          this.applyShadowSettings();
          this.resize();
          this.renderer.shadowMap.needsUpdate = true;
          this.renderNow(false);
          if (this.contextLost || this.renderer.getContext().isContextLost()) throw new Error('perdido al dibujar');
          this.poster = null;
          this.events.onGpuRestored?.();
          this.requestRender();
          return true;
        } catch (e) {
          console.warn('3D view recovery failed', e);
          this.contextLost = true;
        }
      }
      this.events.onGpuFatal?.();
      return false;
    } finally {
      this.recovering = false;
    }
  }

  /** Botón "Reload 3D view" del panel de error. */
  retryGpu(): void { void this.recover(false); }

  /** Contadores para auditoría (__kz.debug().gpu). */
  gpuStats(): string[] {
    return [`lost:${this.gpuLosses}`, `recreated:${this.gpuRecreations}`, `released:${this.gpuReleases}`, `tier:${this.settings.tier}`, `contextLost:${this.contextLost}`, `gpu:${this.gpuName}`];
  }

  dispose(): void {
    this.disposed = true;
    this.action.dispose();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pageshow', this.onWake);
    window.removeEventListener('focus', this.onWake);
    clearTimeout(this.releaseTimer); clearTimeout(this.lostTimer);
    for (const s of SLOTS) { const g = this.slots[s].group; if (g) disposeGroup(g); }
    this.lib?.dispose();
    this.env?.dispose();
    this.backdrop.dispose();
    this.contact.dispose();
    this.post?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}

function boxPoints(b: { min: Vector3; max: Vector3 }): Vector3[] {
  const out: Vector3[] = [];
  for (let i = 0; i < 8; i++) out.push(new Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  return out;
}

function disposeGroup(g: Object3D): void {
  g.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh && !m.userData.sharedGeometry) m.geometry.dispose();
    if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose();
    if ((o as { isCSS2DObject?: boolean }).isCSS2DObject) (o as unknown as { element: HTMLElement }).element.remove();
  });
}
