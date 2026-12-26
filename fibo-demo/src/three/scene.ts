// Controlador de la escena: renderer, cámara, render on demand, reconstrucción por subgrafos,
// compileAsync antes de mostrar, calidad adaptativa y presets de cámara.
import {
  NeutralToneMapping, type WebGLRenderTarget, BoxGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PCFShadowMap, PCFSoftShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer, type Object3D, type Texture,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { FiboConfig, Selection } from '../config/types';
import { t } from '../core/text';
import { ActionSequence } from './action';
import type { ActionEvent } from './action-types';
import { buildConveyor, type ConveyorRig } from './build-conveyor';
import { buildExtras, buildKiosk, buildSilo, buildWater } from './build-equipment';
import { buildPlant } from './build-plant';
import { buildContactShadows, buildDimensions, buildPad } from './build-site';
import { buildRoad, buildYard, buildYardProps, LANE_TOP, yardRect } from './build-yard';
import { buildSurroundings } from './build-surroundings';
import { pivotVehicleClearance } from './scene-constants';
import { buildTruck, TRUCK } from './build-truck';
import { HORIZON, loadKtx, loadModels, loadSky, resetModels, resetSky, SKY_ROT, SUN_COLOR, SUN_DIR, STUDIO_SUN_DIR, type Models, type Sky } from './env-assets';
import { MaterialLib } from './materials';
import type { Post } from './post';
import { collisionBoxes, collisions, computePlan, type Box2, type Plan } from './plan';
import { detectTier, FrameMonitor, ORDER, readHardware, TIERS, type QualityChoice, type Tier, type TierSettings } from './quality';

export interface ViewState {
  show_vehicle: boolean;
  show_dimensions: boolean;
  auto_rotate: boolean;
  quality: QualityChoice;
  camera: string;
  /** 'site': predio con suelo y carril; 'studio': fondo neutro, solo la estación. */
  environment: 'site' | 'studio';
}

export interface SceneEvents {
  onTierChange?(tier: Tier, choice: QualityChoice): void;
  onFirstFrame?(): void;
  /** El usuario movió la cámara a mano: ningún preset queda activo. */
  onCameraChange?(name: string | null): void;
  /** Primera interacción del usuario con la cámara (oculta la ayuda). */
  onInteract?(): void;
  /** "See it in action": cambió el estado o la etapa de la secuencia. */
  onAction?(e: ActionEvent): void;
  /** Hay (o no) camión real para mostrar: el botón Vehicle lo refleja. */
  /** 'loading' mientras el camión todavía puede llegar (primera carga lenta). */
  onVehicleAvailable?(available: boolean | 'loading'): void;
  /** Terminó (o se cortó) "See it in action". */
  onActionEnd?(): void;
  /** El visor perdió el contexto WebGL (o se liberó la GPU con la pestaña oculta): mostrar el aviso/póster. */
  onGpuLost?(kind: 'lost' | 'released', poster: string | null): void;
  /** La escena volvió a dibujar después de una pérdida o liberación. */
  onGpuRestored?(): void;
  /** No se pudo recuperar el 3D tras los intentos: panel con "Reload 3D view". */
  onGpuFatal?(): void;
}

type Slot = 'yard' | 'yardProps' | 'pad' | 'road' | 'contact' | 'plant' | 'conveyor' | 'silo' | 'kiosk' | 'water' | 'extras' | 'vehicle' | 'dims';
const SLOTS: Slot[] = ['yard', 'yardProps', 'pad', 'road', 'contact', 'plant', 'conveyor', 'silo', 'kiosk', 'water', 'extras', 'vehicle', 'dims'];
/** Slots que solo existen en la escena "Site" (en "Studio" queda la losa de la planta). */
const SITE_ONLY: Slot[] = ['yard', 'yardProps', 'road'];
const INTRO: Slot[] = ['plant', 'silo', 'kiosk', 'water', 'extras', 'conveyor'];

/** Límites de cámara en Site (entorno fotográfico): distancia, altura mínima y target dentro del predio. */
const CAM_LIMITS = { maxDistance: 70, minHeight: 1.4, targetMargin: 4 };
/** Altura del punto principal dentro del rectángulo libre (0 = arriba). */
const PP_Y = 0.6;
/** Fondo del modo Studio (color de interfaz, no dato del producto). */
const STUDIO_BG = '#eceeed';
/** Intensidades calibradas con AgX (escena, no producto). */
const LIGHT = { site: { sun: 3.6, env: 1.15, hemi: 0.12, color: '#fffaf4' }, studio: { sun: 2.8, env: 0.7, hemi: 0.3, color: '#fffaf3' } };
const r2 = (n: number) => Math.round(n * 20) / 20;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const yieldTask = () => new Promise<void>((resolve) => {
  const s = (globalThis as { scheduler?: { postTask?(cb: () => void, o: { priority: string }): void } }).scheduler;
  if (s?.postTask) s.postTask(resolve, { priority: 'user-visible' });
  else setTimeout(resolve, 0);
});

/** Cinta pivotante: tiempos (s) de la animación. */
const PIVOT_DRIVE = 1.2, PIVOT_SWING = 2.5;
/** Tope de calidad de la sesión tras una pérdida de contexto, y espera antes de liberar la GPU con la pestaña oculta. */
const GPU_CAP_KEY = 'fibo-collect:gpu-cap';
const GPU_RELEASE_MS = 25000;
interface CameraTween { from: Vector3; to: Vector3; fromT: Vector3; toT: Vector3; start: number; dur: number }

export class FiboScene {
  private renderer!: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private controls!: OrbitControls;
  private readonly labels = new CSS2DRenderer();
  private readonly sun = new DirectionalLight(0xfff4e6, 3.4);
  private readonly hemi: HemisphereLight;
  private lib!: MaterialLib;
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
  private rig: ConveyorRig | null = null;
  private plan!: Plan;
  private sel!: Selection;
  private view!: ViewState;
  private raf = 0;
  private last = 0;
  private interacting = false;
  private angleTween: { from: number; to: number; start: number; dur: number } | null = null;
  private camTween: CameraTween | null = null;
  private intros: { group: Group; start: number }[] = [];
  private busy = false;
  private queued: { sel: Selection; view: ViewState } | null = null;
  private lastContent: Box2 | null = null;
  /** Preset de cámara vigente (null si el usuario movió la cámara a mano). */
  private activePreset: string | null = 'overview';
  private lastFamily: string | null = null;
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
  /** "See it in action": secuencia de carga (ver action.ts). */
  readonly action: ActionSequence;

  constructor(private readonly stage: HTMLElement, private readonly cfg: FiboConfig, private readonly events: SceneEvents, choice: QualityChoice, probeGpu: string) {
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
    this.slots = Object.fromEntries(SLOTS.map((s) => [s, { group: null, key: '' }])) as FiboScene['slots'];

    const bg = new Color(cfg.visual_details.colors.background);
    this.scene.background = bg;
    this.scene.fog = new Fog(bg, 70, 160);
    this.hemi = new HemisphereLight(0xffffff, new Color(cfg.visual_details.colors.ground), 0.4);
    this.scene.add(this.hemi);
    this.sun.color.set(SUN_COLOR);
    this.sun.position.copy(SUN_DIR).multiplyScalar(40);
    this.scene.add(this.sun, this.sun.target);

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
      rigAngle: () => this.rig?.angle ?? this.plan.conveyor.angle,
      tier: () => this.settings,
      bed: () => {
        const B = TRUCK.box, P = cfg.visual_details.pickup;
        return this.models?.truck
          ? { floorY: B.floorY + this.laneTop(), halfW: B.outerW / 2 - 0.04, halfL: B.outerL / 2 - 0.06, sideH: B.sideH }
          : { floorY: P.bed_floor_y + this.laneTop(), halfW: P.bed_inner_width / 2, halfL: P.bed_length / 2 - 0.1, sideH: P.bed_rim_y - P.bed_floor_y };
      },
      conveyor: () => this.rig?.anchors() ?? null,
      reduced: () => this.reduced.matches,
      aspect: () => this.camera.aspect,
      requestRender: () => this.requestRender(),
      shadowsDirty: () => { this.renderer.shadowMap.needsUpdate = true; },
      beltMap: () => this.lib.beltMap,
      compile: (o) => this.compile(o),
      getCamera: () => ({ pos: this.camera.position.clone(), target: this.controls.target.clone(), preset: this.activePreset }),
      setCamera: (pos, target) => {
        this.camTween = null;
        if (this.activePreset) { this.activePreset = null; this.events.onCameraChange?.(null); }
        this.camera.position.copy(pos);
        this.controls.target.copy(target);
      },
      flyTo: (pos, target, preset) => { this.activePreset = preset; this.events.onCameraChange?.(preset); this.moveCamera(pos.clone(), target.clone(), false); },
      frame: (pts, az, el, fill) => {
        const keep = this.framePts, c = new Vector3();
        for (const q of pts) c.addScaledVector(q, 1 / pts.length);
        const pose = this.framed(pts, c, this.dirFrom(az, el), fill);
        this.framePts = keep;
        return pose;
      },
      vehicleChanged: () => { if (this.ready) this.applyVisibility(); },
      emit: (e) => { this.events.onAction?.(e); if (e.state !== 'playing') { this.events.onActionEnd?.(); this.applyPendingTier(); } },
    });
  }

  get tier(): Tier { return this.settings.tier; }

  /** Zona del visor tapada por la interfaz (px CSS): el encuadre se calcula sobre el rectángulo libre. */
  private insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Puntos del sujeto del último preset (para la prueba de encuadre). */
  private framePts: Vector3[] = [];

  setInsets(ins: { top: number; right: number; bottom: number; left: number }): void {
    const same = (['top', 'right', 'bottom', 'left'] as const).every((k) => Math.abs(this.insets[k] - ins[k]) < 2);
    if (same) return;
    this.insets = { ...ins };
    this.resize();
    if (this.ready && this.activePreset && !this.interacting) this.setCameraPreset(this.activePreset, true);
  }

  /** Rectángulo libre en NDC: centro y semiancho/semialto. */
  private freeNdc(): { cx: number; cy: number; hw: number; hh: number } {
    const w = this.stage.clientWidth || 1, h = this.stage.clientHeight || 1, i = this.insets;
    const x0 = i.left / w, x1 = 1 - i.right / w, y0 = i.top / h, y1 = 1 - i.bottom / h;
    return { cx: x0 + x1 - 1, cy: 1 - (y0 + y1), hw: Math.max(0.2, x1 - x0), hh: Math.max(0.2, y1 - y0) };
  }

  /** Para pruebas: rectángulo libre y caja proyectada del sujeto del preset activo, en px CSS. */
  frameCheck(): { free: number[]; subject: number[]; preset: string | null } {
    const w = this.stage.clientWidth, h = this.stage.clientHeight, i = this.insets;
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

  private uploaded = new WeakSet<Texture>();
  /** Sube a la placa las texturas de los materiales antes del primer frame que las usa, de a una y cediendo el hilo. */
  private async uploadTextures(obj: Object3D): Promise<void> {
    const list: Texture[] = [];
    obj.traverseVisible((o) => {
      const mats = (o as Mesh).material; if (!mats) return;
      for (const m of Array.isArray(mats) ? mats : [mats]) for (const v of Object.values(m)) {
        const t = v as Texture;
        if (t && (t as { isTexture?: boolean }).isTexture && !this.uploaded.has(t) && t.image) { this.uploaded.add(t); list.push(t); }
      }
    });
    let t0 = performance.now();
    for (const t of list) {
      if (this.disposed || this.contextLost) return;
      this.renderer.initTexture(t);
      if (performance.now() - t0 > 30) { await yieldTask(); t0 = performance.now(); }
    }
  }

  /** compileAsync cuando hay KHR_parallel_shader_compile; si no, compile() (evita el aviso en GPUs por software). */
  private async compile(obj: Object3D, target: Scene = this.scene, rt: WebGLRenderTarget | null = null): Promise<void> {
    // rt: compila la variante de los materiales para dibujar en ese destino (sin tonemapping, espacio lineal), la que
    // usa la oclusión ambiental; three la decide con el destino activo al momento de compilar.
    const withRt = <T>(f: () => T): T => { if (!rt) return f(); const prev = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(rt); try { return f(); } finally { this.renderer.setRenderTarget(prev); } };
    await this.uploadTextures(obj);
    if (this.renderer.extensions.has('KHR_parallel_shader_compile')) { await withRt(() => this.renderer.compileAsync(obj, this.camera, target)); return; }
    // Sin compilación paralela: malla por malla, cediendo el hilo cada ~30 ms (sin tareas largas).
    const list: Object3D[] = [];
    obj.traverseVisible((o) => { if ((o as Mesh).isMesh) list.push(o); });
    let t = performance.now();
    for (const m of list) {
      if (this.disposed || this.contextLost) return;
      withRt(() => {
        this.renderer.compile(m, this.camera, target);
        // Fuerza aquí el link del programa (si no, ocurre en el primer frame y lo bloquea).
        const props = this.renderer.properties.get((m as Mesh).material as object) as { currentProgram?: { getUniforms(): unknown } };
        props.currentProgram?.getUniforms();
      });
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
    this.shown = false; // canvas nuevo: sin cuadro previo que conservar
    this.uploaded = new WeakSet(); // contexto nuevo: hay que volver a subir las texturas
    const old = this.renderer;
    const fail = (globalThis as { __fiboFailRecreate?: number }).__fiboFailRecreate;
    if (old && fail && fail > 0) { (globalThis as { __fiboFailRecreate?: number }).__fiboFailRecreate = fail - 1; throw new Error('recreación simulada que falla (e2e)'); }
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
    // Límites del entorno fotográfico: la proyección al piso no se deforma ni se ve el truco.
    controls.minPolarAngle = (35 * Math.PI) / 180; // elevación máxima 55°
    controls.maxDistance = Math.min(vc.max_distance, CAM_LIMITS.maxDistance);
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
    this.libGen++;
    this.lib.setPaint(String(sel.custom_color));
    await yieldTask();
    this.sel = sel;
    this.view = { ...view };
    this.plan = computePlan(this.cfg, sel);
    // Camión y utilería GLB antes del primer frame (la pantalla de carga sigue arriba): nada aparece "de golpe".
    // Si tardan más de 8 s o fallan, la escena sale sin ellos (y sin sustitutos); llegan después si cargan.
    this.models = await Promise.race([
      loadModels(this.settings.tier).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 8000)),
    ]);
    await this.rebuild(false);
    this.events.onVehicleAvailable?.(this.models?.truck ? true : 'loading');
    this.applyView(view, true);
    this.setCameraPreset(view.camera || 'overview', true);
    this.cameraEntry();
    this.applyMotionPrefs();
    this.ready = true;
    this.syncPost();
    this.requestRender();
    // Precompila los materiales de todos los opcionales en tiempo ocioso, después del primer frame.
    this.idle(() => this.warmup());
    // Cielo HDRI y texturas del tier: se piden después del primer frame.
    this.idle(async () => this.loadMedia());
  }

  /**
   * Único punto que aplica el color elegido: a la pintura de la biblioteca vigente y a cualquier material de
   * pintura que todavía use una malla de la escena (p. ej. un subgrafo armado antes de un cambio de tier).
   */
  private applyPaint(): void {
    const id = String(this.sel?.custom_color ?? this.cfg.defaults.custom_color);
    this.lib.setPaint(id);
    const hex = (this.lib.m.paint as MeshStandardMaterial).color;
    this.scene.traverse((o) => {
      const m = (o as Mesh).material as MeshStandardMaterial | undefined;
      if (m && m.userData?.paint && m !== this.lib.m.paint) m.color.copy(hex);
    });
    this.requestRender();
  }

  private clamping = false;
  /** Cámara siempre sobre 1,4 m y con el target dentro del predio (la vista alejada del truco no es alcanzable). */
  private clampCamera(): void {
    if (this.clamping || !this.plan) return;
    this.clamping = true;
    const t = this.controls.target, c = this.camera.position;
    const y = yardRect(this.plan), mg = CAM_LIMITS.targetMargin;
    const tx = Math.min(y.xMax + mg, Math.max(y.xMin - mg, t.x)), tz = Math.min(y.zMax + mg, Math.max(y.zMin - mg, t.z));
    const ty = Math.min(12, Math.max(0, t.y));
    if (tx !== t.x || tz !== t.z || ty !== t.y) { c.x += tx - t.x; c.z += tz - t.z; c.y += ty - t.y; t.set(tx, ty, tz); }
    if (c.y < CAM_LIMITS.minHeight) c.y = CAM_LIMITS.minHeight;
    this.clamping = false;
  }

  /** Para capturas de revisión: posiciones clave del plan. */
  planInfo(): Record<string, number[]> {
    const p = this.plan;
    return { silo: [p.silo.x, p.silo.z, p.silo.variant.diameter / 2, p.silo.variant.roof_y], stair: p.stairs.map((s) => [s.x, s.zTop, s.dir, s.topY]).flat(), inlet: [p.conveyor.inlet.x, p.conveyor.inlet.y, p.conveyor.inlet.z], end: [p.conveyor.endX, p.conveyor.outletY], vehicle: [p.vehicle.x, p.vehicle.z], tank: [p.tank.x, p.tank.z, p.tank.sizeX, p.tank.sizeZ], kiosk: [p.kiosk.x, p.kiosk.z], yard: Object.values(yardRect(p)) };
  }

  /** Para capturas de revisión: cámara en una posición exacta mirando a un punto. */
  lookAt(pos: number[], target: number[]): void {
    this.action.releaseCamera();
    this.activePreset = null;
    this.moveCamera(new Vector3(pos[0], pos[1], pos[2]), new Vector3(target[0], target[1], target[2]), true);
  }

  /** Para pruebas: choques entre piezas en la configuración actual (debe ser []). */
  collisions(): string[] { return collisions(collisionBoxes(this.cfg, this.sel, this.plan)); }

  /** Para pruebas: pose de la cámara. */
  cameraPose(): number[] { return [...this.camera.position.toArray(), ...this.controls.target.toArray()].map((n) => +n.toFixed(2)); }

  /** Para pruebas: resumen del grafo por subgrafo. */
  debug(): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    for (const s of SLOTS) out[s] = this.slots[s].group?.children.map((c) => `${c.name || c.type}:${c.visible ? 'v' : 'h'}`) ?? [];
    out.media = [String(this.mediaReady)];
    out.state = [`busy:${this.busy}`, `queued:${!!this.queued}`, `paint:${(this.lib.m.paint as unknown as { color: { getHexString(): string } }).color.getHexString()}`, `sel:${String(this.sel?.custom_color)}`];
    out.tier = [this.settings.tier, `shadows:${this.renderer.shadowMap.enabled}`, `sunCast:${this.sun.castShadow}`, `map:${this.sun.shadow.map ? this.sun.shadow.map.width : 'null'}`, `aa:${this.renderer.getContextAttributes()?.antialias}`, `pr:${this.renderer.getPixelRatio()}`];
    let cast = 0, recv = 0;
    this.scene.traverse((o) => { if ((o as Mesh).isMesh) { if (o.castShadow) cast++; if (o.receiveShadow) recv++; } });
    out.frames = [String(this.frames)];
    out.gpu = this.gpuStats();
    out.action = [this.action.state, this.action.phase, `group:${!!this.scene.getObjectByName('action')}`, `vehicle:${!!this.slots.vehicle.group?.visible}`];
    out.shadowInfo = [`cast:${cast}`, `recv:${recv}`, `sun:${this.sun.position.toArray().map((n) => n.toFixed(1))}`, `cam:${this.sun.shadow.camera.left},${this.sun.shadow.camera.far}`, `calls:${this.renderer.info.render.calls}`];
    return out;
  }

  /** Precompila un objeto invisible por material (y su variante instanciada) para que ningún opcional tironee al aparecer. */
  private async warmup(): Promise<void> {
    const g = new Group();
    const geom = new BoxGeometry(0.01, 0.01, 0.01);
    const m4 = new Matrix4();
    for (const mat of this.lib.all()) {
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

  /** Animación de la cinta pivotante al activarla (ida al punto 2 y vuelta, ≈ 2,5 s cada tramo). */
  private pivotAnim: { start: number } | null = null;
  /** Corrimiento del vehículo a lo largo del carril durante el giro (m). */
  private vehOffset = 0;
  /** Hacia dónde y cuánto se aparta el vehículo: lejos del punto 2 (el giro positivo va hacia −Z). */
  private vehicleClearance(): number { return this.sel ? pivotVehicleClearance(this.cfg, this.sel, this.plan) : 0; }
  private pivotPending = false;

  update(sel: Selection, view: ViewState): void {
    if (this.sel && sel.pivoting_conveyor === true && (this.sel.pivoting_conveyor !== true || sel.discharge_height !== this.sel.discharge_height || sel.conveyor_length !== this.sel.conveyor_length)) this.pivotPending = true;
    if (sel.pivoting_conveyor !== true) { this.pivotPending = false; this.pivotAnim = null; this.vehOffset = 0; }
    if (this.disposed) return;
    // "See it in action": cualquier cambio corta la secuencia; el montón se quita si cambia la configuración, la calidad o se oculta el vehículo
    if (this.sel) this.action.sceneChanged(JSON.stringify(sel) !== JSON.stringify(this.sel) || view.quality !== this.view.quality || (this.view.show_vehicle && !view.show_vehicle));
    if (this.busy) { this.queued = { sel, view }; return; }
    const prevSel = this.sel;
    this.sel = sel;
    const prevView = this.view;
    view = { ...view };
    this.view = view;
    this.applyPaint();
    this.plan = computePlan(this.cfg, sel);
    if (view.quality !== prevView.quality) this.setQuality(view.quality);
    this.applyView(view, false);
    if (prevSel && prevSel.discharge_height !== sel.discharge_height && this.rig && this.slotKey('conveyor') === this.slots.conveyor.key) {
      this.tweenAngle(this.plan.conveyor.angle);
    }
    void this.rebuild(true);
    this.requestRender();
  }

  private slotKey(slot: Slot): string {
    // La generación de la biblioteca entra en la clave: con materiales nuevos se reconstruye todo.
    const s = this.sel, p = this.plan, t = `${this.settings.tier}:${this.libGen}`;
    switch (slot) {
      case 'yard': return [t, r2(p.pad.xMin), r2(p.pad.xMax), r2(p.pad.zMin), r2(p.pad.zMax), ...Object.values(yardRect(p)).map(r2)].join();
      case 'yardProps': return [t, ...Object.values(yardRect(p)).map(r2), r2(p.pad.xMin), r2(p.pad.zMin), r2(p.pad.zMax), r2(p.lane.x), p.lane.dir, `m:${!!this.models}`].join();
      case 'pad': return [t, r2(p.pad.xMin), r2(p.pad.xMax), r2(p.pad.zMin), r2(p.pad.zMax), r2(p.vehicle.x), r2(p.vehicle.z)].join();
      case 'road': return [t, ...Object.values(yardRect(p)).map(r2), p.lane.zCenter, p.lane.width, p.lane.dir, r2(p.vehicle.z), r2(p.kiosk.z), r2(p.conveyor.inlet.z), r2(p.conveyor.endX), p.conveyor.frameWidth].join();
      case 'contact': return [t, JSON.stringify(p.plantBox), p.silo.key, p.silo.x, p.tank.x, p.tank.z, p.generator?.kva].join();
      case 'plant': return [t, s.model, s.conveyor_type, s.inliner_config, s.hopper_extended_sides, s.hopper_cover, s.vibrators, s.bulk_bag_splitters, s.dust_filter, s.fibre_dispenser, s.aggregate_bypass_conveyor].join();
      case 'conveyor': return [t, s.model, s.conveyor_type, s.conveyor_length, s.pivoting_conveyor].join();
      case 'silo': return [t, s.model, s.silo_size, s.big_bag_silo, r2(p.silo.x), r2(p.silo.z), p.bigBag ? r2(p.bigBag.x) : ''].join();
      case 'kiosk': return [t, s.payment_rfid, s.payment_pos_barcode].join();
      case 'water': return [t, s.model, s.telescopic_chute, s.recycled_water_pump, s.ph_neutraliser, s.extra_water_storage, r2(p.tank.x)].join();
      case 'extras': return [t, s.model, s.generator, s.additive_pumps, p.generator ? r2(p.generator.x) : '', p.ibcs[0] ? r2(p.ibcs[0].x) : ''].join();
      case 'vehicle': return [t, `m:${!!this.models?.truck}`, r2(p.vehicle.z)].join();
      case 'dims': return this.view.show_dimensions ? [t, JSON.stringify(s), r2(p.conveyor.endX)].join() : 'off';
    }
  }

  private async buildSlot(slot: Slot): Promise<Group | null> {
    const { cfg, sel, plan, lib, settings } = this;
    switch (slot) {
      case 'yard': return buildYard(cfg, plan, lib, settings);
      case 'yardProps': return buildYardProps(cfg, plan, lib, settings, this.models).add(buildSurroundings(cfg, plan, lib, settings, this.models));
      case 'pad': return buildPad(cfg, plan, lib, settings);
      case 'road': return buildRoad(cfg, plan, lib, settings);
      case 'contact': return buildContactShadows(plan, lib, settings);
      case 'plant': return buildPlant(cfg, sel, plan, lib, settings, yieldTask);
      case 'conveyor': {
        const rig = buildConveyor(cfg, plan.conveyor, lib, settings);
        rig.root.userData.rig = rig;
        return rig.root;
      }
      case 'silo': return buildSilo(cfg, plan, lib, settings);
      case 'kiosk': return buildKiosk(cfg, sel, plan, lib, settings);
      case 'water': return buildWater(cfg, sel, plan, lib, settings);
      case 'extras': return buildExtras(cfg, plan, lib, settings);
      case 'vehicle': {
        // Solo el camión real (GLB). Sin GLB no hay vehículo: nunca un sustituto en código.
        if (!this.models?.truck) return null;
        const ref = cfg.parts.site.reference_vehicle;
        return buildTruck(cfg, lib, settings, this.models.truck, -(ref.l / 2 - cfg.visual_details.pickup.bed_length / 2));
      }
      case 'dims': return this.view.show_dimensions ? buildDimensions(cfg, sel, plan, lib) : null;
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
        fresh.push([slot, await this.buildSlot(slot), key]);
        // Duración total de cada reconstrucción (la planta cede el hilo por dentro): "fibo:build:<subgrafo>".
        performance.measure(`fibo:build:${slot}`, { start: t0, end: performance.now() });
        // Cada subgrafo en su propia tarea: ninguna reconstrucción bloquea más de un subgrafo.
        await yieldTask();
      }
      if (fresh.length) {
        const staging = new Group();
        for (const [, g] of fresh) if (g) staging.add(g);
        staging.updateMatrixWorld(true);
        if (!this.contextLost) await this.compile(staging, this.scene);
        if (this.disposed) return;
        const now = performance.now();
        if (animate) this.freezeFrame();
        for (const [slot, g, key] of fresh) {
          const old = this.slots[slot].group;
          if (old) { this.scene.remove(old); disposeGroup(old); }
          this.slots[slot] = { group: g, key };
          if (g) {
            this.scene.add(g);
            if (animate && INTRO.includes(slot) && !this.reduced.matches) {
              g.scale.y = 0.94;
              this.intros.push({ group: g, start: now });
            }
          }
          if (slot === 'conveyor') {
            this.rig = g ? (g.userData.rig as ConveyorRig) : null;
            this.angleTween = null;
            // se acaba de activar la cinta pivotante: ida al punto 2 y vuelta al 1, una vez
            if (this.pivotPending && this.rig?.setPivot && this.plan.conveyor.pivot && !this.reduced.matches) this.pivotAnim = { start: performance.now() + 150 };
            this.pivotPending = false;
          }
        }
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.applyPaint();
      this.placeDynamic();
      this.fitShadowCamera();
      this.applyVisibility();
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

  /** Posiciones que dependen del ángulo de la cinta (kiosco, carril, vehículo). */
  private placeDynamic(): void {
    const c = this.plan.conveyor;
    const angle = this.rig?.angle ?? c.angle;
    const endX = c.inlet.x + Math.sqrt(Math.max(0, c.length ** 2 - (Math.sin(angle) * c.length) ** 2));
    // desplazamiento del kiosco respecto del fin de la cinta (layout + lo que haya corrido el resolvedor)
    const dx = this.plan.kiosk.x - c.endX;
    const kiosk = this.slots.kiosk.group, lane = this.slots.road.group, veh = this.slots.vehicle.group;
    if (kiosk) kiosk.position.set(endX + dx, 0, this.plan.kiosk.z);
    if (lane) lane.position.x = endX;
    if (veh) {
      veh.position.set(endX, this.laneTop(), this.plan.vehicle.z + this.vehOffset); // ruedas sobre la carpeta del carril (Site)
      veh.rotation.y = this.plan.vehicle.dir === 1 ? 0 : Math.PI;
    }
  }

  /** Cota del piso bajo el vehículo: la carpeta del carril en Site; el piso de Studio en 0. */
  private laneTop(): number { return this.view?.environment === 'studio' ? 0 : LANE_TOP; }

  private applyVisibility(): void {
    if (this.slots.vehicle.group) this.placeDynamic();
    const veh = this.slots.vehicle.group;
    if (veh) veh.visible = this.view.show_vehicle || this.action.needsVehicle;
    const dims = this.slots.dims.group;
    if (dims) dims.visible = this.view.show_dimensions;
    const site = this.view.environment !== 'studio';
    for (const k of SITE_ONLY) { const g = this.slots[k].group; if (g) g.visible = site; }
    const pad = this.slots.pad.group;
    if (pad) pad.visible = !site;
    this.applyAtmosphere();
    this.renderer.shadowMap.needsUpdate = true;
    this.labels.domElement.style.display = this.view.show_dimensions ? '' : 'none';
  }

  /** Cielo, entorno, bruma y luces según Site/Studio y lo que ya se haya descargado. */
  private sky: Sky | null = null;
  /** Utilería GLB cargada (null hasta después del primer frame: mientras tanto, sustitutos en código). */
  private models: Models | null = null;
  /** Se incrementa con cada MaterialLib nueva (cambio de tier, manual o automático). */
  private libGen = 0;
  private applyAtmosphere(): void {
    const site = this.view?.environment !== 'studio';
    const fog = this.scene.fog as Fog;
    const L = site ? LIGHT.site : LIGHT.studio;
    if (site) {
      // cielo en el infinito (la ciudad del horizonte queda lejos: escala real); el piso hasta el horizonte es 3D
      this.scene.background = this.sky ? this.sky.background : new Color(HORIZON);
      this.scene.backgroundRotation.set(0, this.sky ? SKY_ROT : 0, 0);
      this.scene.environment = this.sky ? this.sky.env : this.envTex;
      this.scene.environmentRotation.set(0, this.sky ? SKY_ROT : 0, 0);
      // bruma aérea: nada en el predio (≤ 60 m); el campo lejano toma el tono del horizonte de la foto
      fog.color.set(HORIZON);
      fog.near = 140; fog.far = 2600;
    } else {
      this.scene.background = new Color(STUDIO_BG);
      this.scene.backgroundRotation.set(0, 0, 0);
      this.scene.environment = this.envTex;
      this.scene.environmentRotation.set(0, 0, 0);
      fog.color.set(STUDIO_BG);
      fog.near = 70; fog.far = 160;
    }
    // en low el entorno sale del JPG tonemapeado (más oscuro que el HDR): se compensa (calibrado con la sonda)
    this.scene.environmentIntensity = L.env * (site && this.sky && !this.sky.fromHdr ? 1.25 : 1);
    this.sun.intensity = L.sun;
    this.sun.color.set(L.color);
    this.hemi.intensity = L.hemi;
    this.fitShadowCamera(); // la luz principal de Studio no es el sol del cielo
  }

  /** Después del primer frame: cielo HDRI y texturas KTX2 del tier (desde KV). */
  private mediaReady = false;
  private loadMedia(): void {
    const gl = this.renderer;
    this.mediaReady = false;
    const sky = loadSky(gl, this.settings.tier).then((sk) => {
      if (this.disposed || gl !== this.renderer) return;
      this.sky = sk;
      this.applyAtmosphere();
      return this.settle();
    }).catch((e: unknown) => console.warn('sky unavailable', e));
    const tex = this.lib.upgrade((n) => loadKtx(gl, n), this.settings.tier).then(() => { if (!this.disposed && gl === this.renderer) return this.settle(); }).catch((e: unknown) => console.warn('textures unavailable', e));
    // Modelos (camión y utilería): si no llegaron antes del primer frame, entran apenas llegan. Si falta el camión
    // se reintenta 2 veces más (cache vaciada); recién ahí los botones del vehículo quedan deshabilitados.
    const models = (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) { resetModels(); await new Promise((r) => setTimeout(r, 2500 * attempt)); }
        const m = await loadModels(this.settings.tier).catch((e: unknown) => { console.warn('models unavailable', e); return null; });
        if (this.disposed || gl !== this.renderer) return;
        if (m && m !== this.models) {
          this.models = m;
          // reconstruye el subgrafo de utilería con los modelos (espera a que termine otra reconstrucción)
          while (this.busy) await new Promise((r) => setTimeout(r, 50));
          await this.rebuild(false);
        }
        if (m?.truck) { this.events.onVehicleAvailable?.(true); return; }
      }
      this.events.onVehicleAvailable?.(false);
    })();
    void Promise.all([sky, tex, models]).then(() => { this.mediaReady = true; });
  }

  private applyView(view: ViewState, initial: boolean): void {
    const wasRotating = this.controls.autoRotate;
    this.controls.autoRotate = view.auto_rotate && !this.reduced.matches;
    if (wasRotating && !this.controls.autoRotate) this.releaseTime = performance.now();
    if (!initial) this.applyVisibility();
  }

  private readonly applyMotionPrefs = (): void => {
    this.controls.autoRotate = !!this.view?.auto_rotate && !this.reduced.matches;
    this.requestRender();
  };

  /** Ajusta el frustum de la sombra del sol a la planta + el patio, en espacio de luz (incluye lo alto: silo, mástiles). */
  private fitShadowCamera(): void {
    if (!this.plan) return;
    const c = this.plan.content, y = yardRect(this.plan);
    const xMin = Math.min(c.xMin, y.xMin), xMax = Math.max(c.xMax, y.xMax), zMin = Math.min(c.zMin, y.zMin), zMax = Math.max(c.zMax, y.zMax);
    const cx = (xMin + xMax) / 2, cz = (zMin + zMax) / 2;
    const top = Math.max(this.plan.maxHeight, 8.5) + 0.5;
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

  private presetPose(name: string): { pos: Vector3; target: Vector3 } {
    const p = this.plan;
    const vc = this.cfg.visual_details.camera;
    const b = p.content;
    const box = (xMin: number, xMax: number, yMax: number, zMin: number, zMax: number) => ({ min: new Vector3(xMin, 0, zMin), max: new Vector3(xMax, yMax, zMax) });
    let bx = box(b.xMin, b.xMax, p.maxHeight, b.zMin, b.zMax);
    let az = p.family === 'FP' ? vc.azimuth_deg_fp : vc.azimuth_deg;
    let el = vc.elevation_deg;
    let fill = 1;
    switch (name) {
      case 'plant': {
        const pb = p.plantBox;
        bx = box(pb.xMin, pb.xMax, p.rimTop, pb.zMin, pb.zMax);
        az = -150; el = 17;
        break;
      }
      case 'hoppers': {
        // desde arriba de las tolvas (video: separadores de bolsas y tapas, que solo se ven desde arriba)
        const pb = p.plantBox, g = p.ffs;
        const z0 = g ? Math.min(...g.hopper_unit_z_centers) - g.hopper_unit_length / 2 : pb.zMin;
        const z1 = g ? Math.max(...g.hopper_unit_z_centers) + g.hopper_unit_length / 2 : pb.zMax;
        bx = box(pb.xMin, pb.xMax, p.rimTop, z0, z1);
        az = -150; el = 52;
        break;
      }
      case 'action': {
        // "See it in action": caja del vehículo y manga de descarga, desde el lado libre del carril y en altura
        const v = p.vehicle, c = p.conveyor;
        const ref = this.cfg.parts.site.reference_vehicle;
        bx = box(c.endX - ref.w / 2 - 0.3, c.endX + ref.w / 2 + 0.3, c.outletY + 0.3, v.z - ref.l / 2, v.z + ref.l / 2);
        az = 25; el = 26; fill = 1.05;
        break;
      }
      case 'mixing': {
        // Paso "Mixing & water": plataforma, escalera y tanque de agua están del lado −X
        const pb = p.plantBox;
        bx = box(pb.xMin - 1.5, pb.xMax, p.rimTop, pb.zMin, pb.zMax);
        az = -168; el = 17;
        break;
      }
      case 'conveyor': {
        const c = p.conveyor;
        bx = box(c.inlet.x - 1, c.endX + 1, c.outletY + 0.6, c.inlet.z - 3, c.inlet.z + 3);
        az = -100; el = 18;
        break;
      }
      case 'cement': {
        // Paso 4: silo completo (con baranda), cinta y vehículo en la misma toma.
        const sv = p.silo, c = p.conveyor, v = p.vehicle;
        const r = sv.variant.diameter / 2 + 0.4;
        const ref = this.cfg.parts.site.reference_vehicle;
        const top = sv.variant.roof_y + this.cfg.parts.cement_silo.roof_railing_height.value;
        const pts: Vector3[] = [];
        for (const y of [0, top]) for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) pts.push(new Vector3(sv.x + dx, y, sv.z + dz));
        for (const y of [0, c.outletY + 0.6]) for (const x of [c.inlet.x, c.endX + 1]) for (const z of [c.inlet.z - 1.5, c.inlet.z + 1.5]) pts.push(new Vector3(x, y, z));
        for (const y of [0, ref.h]) for (const [dx, dz] of [[-ref.w / 2, -ref.l / 2], [ref.w / 2, -ref.l / 2], [-ref.w / 2, ref.l / 2], [ref.w / 2, ref.l / 2]]) pts.push(new Vector3(v.x + dx, y, v.z + dz));
        let mz = 0, mx = 0;
        for (const q of pts) { mx += q.x; mz += q.z; }
        const dirC = this.dirFrom(-110, this.camera.aspect < 0.85 ? 22 : 15);
        return this.framed(pts, new Vector3(mx / pts.length, top * 0.35, mz / pts.length), dirC, 1);
      }
      case 'inlet': {
        // Arranque de la cinta bajo la compuerta del mezclador: toma baja, entre las patas de la planta.
        const c = p.conveyor;
        bx = box(c.inlet.x - 1.2, c.inlet.x + 2.4, c.inlet.y + 1.4, c.inlet.z - 1.2, c.inlet.z + 1.2);
        az = -70; el = 8; fill = 0.9;
        break;
      }
      case 'kiosk': {
        const k = p.kiosk;
        const K = this.cfg.parts.kiosk;
        bx = box(k.x - K.footprint.x / 2, k.x + K.footprint.x / 2, K.hood.top_y, k.z - K.hood.w / 2, k.z + K.hood.w / 2);
        az = 8; el = 6;
        fill = vc.kiosk_fill;
        break;
      }
      case 'vehicle': {
        // solo para revisión (e2e): vista lateral de la pickup
        const v = p.vehicle;
        const ref = this.cfg.parts.site.reference_vehicle;
        bx = box(v.x - ref.w / 2, v.x + ref.w / 2, ref.h, v.z - ref.l / 2, v.z + ref.l / 2);
        az = 0; el = 4; fill = 0.8;
        break;
      }
      case 'silo': {
        const s = p.silo;
        const r = s.variant.diameter / 2 + 0.6;
        bx = box(s.x - r, s.x + r, s.variant.roof_y + 1.2, s.z - r, s.z + r);
        az = 48; el = 10;
        break;
      }
      default:
        break;
    }
    // En vertical (celular) la huella en planta limita el ancho: más elevación aprovecha el alto.
    if (this.camera.aspect < 0.85 && name !== 'kiosk' && name !== 'inlet') el += vc.portrait_extra_elevation_deg;
    const dir = this.dirFrom(az, el);
    const target = new Vector3((bx.min.x + bx.max.x) / 2, bx.max.y * 0.45, (bx.min.z + bx.max.z) / 2);
    if (name === 'overview' || !['plant', 'action', 'mixing', 'conveyor', 'inlet', 'cement', 'kiosk', 'silo', 'vehicle'].includes(name)) {
      // Conjunto planta + cinta + vehículo + kiosco (+ techo del silo); no el predio ni los equipos sueltos.
      const plantTop = Math.max(p.rimTop, this.cfg.parts.mixer.drive_top_y.value, p.inliner?.height ?? 0);
      const pts: Vector3[] = [];
      const pb = p.plantBox;
      for (const y of [0, plantTop]) for (const [x, z] of [[pb.xMin, pb.zMin], [pb.xMax, pb.zMin], [pb.xMin, pb.zMax], [pb.xMax, pb.zMax]]) pts.push(new Vector3(x, y, z));
      const ref = this.cfg.parts.site.reference_vehicle, v = p.vehicle;
      for (const y of [0, ref.h]) for (const [dx, dz] of [[-ref.w / 2, -ref.l / 2], [ref.w / 2, -ref.l / 2], [-ref.w / 2, ref.l / 2], [ref.w / 2, ref.l / 2]]) pts.push(new Vector3(v.x + dx, y, v.z + dz));
      const K = this.cfg.parts.kiosk;
      for (const y of [0, K.hood.top_y]) pts.push(new Vector3(p.kiosk.x, y, p.kiosk.z));
      pts.push(new Vector3(p.conveyor.endX, p.conveyor.outletY + 0.6, p.conveyor.inlet.z));
      const s = p.silo, r = s.variant.diameter / 2, top = s.variant.roof_y + this.cfg.parts.cement_silo.roof_railing_height.value;
      for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) pts.push(new Vector3(s.x + dx, top, s.z + dz));
      let mx = 0, mz = 0;
      for (const q of pts) { mx += q.x; mz += q.z; }
      return this.framed(pts, new Vector3(mx / pts.length, plantTop * 0.6, mz / pts.length), dir, fill * 0.94); // margen arriba: cielo sobre el silo
    }
    return this.framed(bx, target, dir, fill);
  }

  /** Encuadra la caja: proyecta sus esquinas con el aspect real, recentra el target y ajusta la distancia. */
  private framed(bx: { min: Vector3; max: Vector3 } | Vector3[], target: Vector3, dir: Vector3, fill: number): { pos: Vector3; target: Vector3 } {
    const cam = this.camera.clone();
    const corner = new Vector3();
    const pts = Array.isArray(bx) ? bx : boxPoints(bx);
    this.framePts = pts.map((p) => p.clone());
    const fr = this.freeNdc();
    let dist = this.fitDistance(pts, target, dir) / fill;
    for (let pass = 0; pass < 3; pass++) {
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
  // La secuencia vive en action.ts (this.action). Estos nombres de la primera versión siguen para main.ts y el e2e.
  async playAction(): Promise<void> {
    while (this.busy || this.queued) await new Promise((r) => setTimeout(r, 60));
    this.action.play();
  }
  /** Corta el ciclo (el montón queda si `keepHeap` y ya había terminado). */
  stopAction(keepHeap: boolean): void { if (this.action.playing || !keepHeap) this.action.stop(); }
  /** Para el e2e: la cinta pivotante se está animando. */
  get pivotAnimating(): boolean { return !!this.pivotAnim; }
  /** Hay una reconstrucción en curso o en cola (cambio de modelo/opciones que todavía no llegó a la escena). */
  get rebuilding(): boolean { return this.busy || !!this.queued; }
  /** La imagen refinada todavía junta muestras (pruebas: esperar a que la escena quede quieta). */
  get refining(): boolean { return !!this.post?.refining(); }
  get actionRunning(): boolean { return this.action.playing; }
  /** Para el e2e: mallas del grupo del vehículo (glb = cuántas vienen del GLB real). */
  vehicleMeshes(): { glb: number; names: string[] } | null {
    const g = this.slots.vehicle.group;
    if (!g) return null;
    const names: string[] = [];
    let glb = 0;
    g.traverse((o) => { if ((o as Mesh).isMesh) { names.push(o.name); if (o.userData.sharedGeometry) glb++; } });
    return { glb, names };
  }
  /** Alto del montón de hormigón (m; 0 sin montón). */
  get heapHeight(): number { return this.action.heapHeight; }

  setCameraPreset(name: string, instant = false): void {
    // elegir una vista (o cambiar de paso) corta la secuencia de "See it in action" sin devolver la cámara
    if (this.action.playing) this.action.stop('camera'); else this.action.releaseCamera();
    this.activePreset = name;
    // Si hay una actualización en cola, encuadrar con la configuración más nueva.
    if (this.queued) this.plan = computePlan(this.cfg, this.queued.sel);
    const pose = this.presetPose(name);
    this.moveCamera(pose.pos, pose.target, instant);
  }

  private moveCamera(pos: Vector3, target: Vector3, instant: boolean, dur = 750): void {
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

  /** Reencuadra (conservando la dirección) solo si la envolvente cambió de forma significativa. */
  private maybeReframe(animate: boolean): void {
    const c = this.plan.content;
    const prev = this.lastContent;
    this.lastContent = { ...c };
    const familyChanged = this.lastFamily !== null && this.lastFamily !== this.plan.family;
    this.lastFamily = this.plan.family;
    if (!prev || !animate || this.interacting) return;
    // Con un preset activo, un cambio de familia (o de envolvente) vuelve a aplicar el preset con su ángulo.
    if (this.activePreset && familyChanged) { this.setCameraPreset(this.activePreset); return; }
    const diag = (b: Box2) => Math.hypot(b.xMax - b.xMin, b.zMax - b.zMin);
    const moved = Math.hypot((c.xMin + c.xMax - prev.xMin - prev.xMax) / 2, (c.zMin + c.zMax - prev.zMin - prev.zMax) / 2);
    if (Math.abs(diag(c) - diag(prev)) / diag(prev) < 0.15 && moved < diag(prev) * 0.12) return;
    if (this.activePreset) { this.setCameraPreset(this.activePreset); return; }
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const pose = this.presetPose('overview');
    const dist = this.fitDistance({ min: new Vector3(c.xMin, 0, c.zMin), max: new Vector3(c.xMax, this.plan.maxHeight, c.zMax) }, pose.target, dir);
    this.moveCamera(pose.target.clone().addScaledVector(dir, dist), pose.target, false);
  }

  // ---------- Animación de la cinta ----------

  private tweenAngle(to: number): void {
    if (!this.rig) return;
    if (this.reduced.matches) { this.rig.setAngle(to); this.placeDynamic(); this.renderer.shadowMap.needsUpdate = true; return; }
    this.angleTween = { from: this.rig.angle, to, start: performance.now(), dur: 450 };
  }

  // ---------- Loop ----------

  /**
   * Para pruebas: color (sRGB 0–255) de la pintura del silo iluminada por el sol. Recorre el contorno del
   * cilindro a media altura, lee los píxeles de la cara visible y devuelve la mediana del 10 % más luminoso.
   */
  paintProbe(): number[] {
    // Solo la pintura: lo demás (escaleras, barandas, cerco) se oculta durante la lectura.
    // Se mide lo que está en pantalla: cualquier material de pintura (también uno viejo que haya quedado).
    const hidden: Object3D[] = [];
    this.scene.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.visible && !(m.material as MeshStandardMaterial).userData?.paint) { m.visible = false; hidden.push(m); }
    });
    this.renderer.render(this.scene, this.camera);
    const gl = this.renderer.getContext();
    const s = this.plan.silo, v = s.variant, r = v.diameter / 2 - 0.02;
    const y = v.roof_y - v.cylinder_height / 2;
    const w = this.stage.clientWidth, h = this.stage.clientHeight, pr = this.renderer.getPixelRatio();
    const px = new Uint8Array(4), out: number[][] = [];
    const p = new Vector3(), n = new Vector3(), toCam = new Vector3();
    this.camera.updateMatrixWorld();
    for (let a = 0; a < 360; a += 2) {
      const t = (a * Math.PI) / 180;
      n.set(Math.cos(t), 0, Math.sin(t));
      p.set(s.x + n.x * r, y, s.z + n.z * r);
      toCam.copy(this.camera.position).sub(p).normalize();
      if (n.dot(toCam) < 0.35) continue;
      const q = p.clone().project(this.camera);
      if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue;
      const sx = Math.round(((q.x + 1) / 2) * w * pr), sy = Math.round(((q.y + 1) / 2) * h * pr);
      gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      out.push([px[0], px[1], px[2]]);
    }
    for (const o of hidden) o.visible = true;
    this.requestRender();
    if (!out.length) return [];
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    out.sort((a, b) => lum(b) - lum(a));
    const top = out.slice(0, Math.max(1, Math.round(out.length * 0.1)));
    return top[Math.floor(top.length / 2)];
  }

  /** Captura PNG del frame actual (render síncrono + toDataURL en la misma tarea). */
  capture(): string {
    // la imagen guardada sale con todas las muestras de la imagen refinada
    if (this.post) { this.post.reset(); let n = 0; do { this.renderNow(true); } while (this.post.refining() && ++n < 64); }
    else this.renderNow(true);
    return this.renderer.domElement.toDataURL('image/png');
  }

  /** El próximo cuadro continúa la acumulación de la imagen refinada (si algo más pide dibujar, empieza de nuevo). */
  private refineNext = false;
  requestRender = (): void => {
    this.refineNext = false;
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
      const post = createPost(this.renderer, this.scene, this.camera, this.stage.clientWidth, this.stage.clientHeight);
      // Sus programas se compilan antes de activarlo (mallas comunes e instanciadas con el material de normales del
      // pase GTAO, y los materiales de pantalla completa); hasta entonces se dibuja sin oclusión, como al orbitar.
      const g = new Group(), geom = new BoxGeometry(0.01, 0.01, 0.01);
      for (const mat of post.warm) {
        g.add(new Mesh(geom, mat));
        const im = new InstancedMesh(geom, mat, 1); im.setMatrixAt(0, new Matrix4()); g.add(im);
      }
      g.position.set(0, -50, 0);
      this.scene.add(g);
      const gl = this.renderer;
      // los materiales de la escena en su variante para el destino intermedio del efecto, y los del efecto
      return this.compile(this.scene, this.scene, post.target).then(() => this.compile(g)).finally(() => {
        this.scene.remove(g);
        geom.dispose();
        for (const c of g.children) if ((c as InstancedMesh).isInstancedMesh) (c as InstancedMesh).dispose();
        if (this.disposed || !this.settings.ambientOcclusion || gl !== this.renderer) { post.dispose(); return; }
        this.post = post;
        this.requestRender();
      });
    }).catch(() => { this.postLoading = false; });
  }

  /** withAO: el frame final (escena quieta) lleva oclusión ambiental; durante la interacción no. */
  /** Mientras se compilan shaders nuevos (cielo, texturas) el visor sigue mostrando el último cuadro. */
  private hold = 0;
  private shown = false;
  /**
   * Compila la escena entera antes de volver a dibujar (cielo o texturas nuevas cambian los programas de todos los
   * materiales): sin esto la compilación pasa dentro de un frame y traba la página varios segundos en calidad alta.
   */
  private async settle(): Promise<void> {
    this.hold++;
    try {
      if (!this.contextLost) await this.compile(this.scene);
      if (!this.contextLost && this.post) await this.compile(this.scene, this.scene, this.post.target);
    } catch (e) { console.warn('compile', e); } finally { this.hold--; this.requestRender(); }
  }

  /**
   * Fundido cruzado al cambiar una opción: congela el cuadro actual en una capa sobre el visor, se cambian las piezas
   * debajo y la capa se desvanece (~260 ms), en lugar del salto de un cuadro al otro.
   */
  private fade: HTMLCanvasElement | null = null;
  private freezeFrame(): void {
    if (this.reduced.matches || this.frameHooks.length || this.hold > 0 || !this.shown || this.contextLost) return;
    const src = this.renderer.domElement;
    this.renderNow(false); // el cuadro de antes del cambio, recién dibujado (el búfer no se conserva entre tareas)
    let c = this.fade;
    if (!c) {
      c = this.fade = document.createElement('canvas');
      c.className = 'stage-fade';
      c.setAttribute('aria-hidden', 'true');
      Object.assign(c.style, { position: 'absolute', pointerEvents: 'none', opacity: '0', transition: 'opacity 260ms ease-out' });
      // fuera de #stage (ahí solo vive el canvas del 3D), encima y del mismo tamaño
      (this.stage.parentElement ?? this.stage).insertBefore(c, this.stage.nextSibling);
    }
    Object.assign(c.style, { left: `${this.stage.offsetLeft}px`, top: `${this.stage.offsetTop}px`, width: `${this.stage.clientWidth}px`, height: `${this.stage.clientHeight}px` });
    if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(src, 0, 0);
    c.style.transition = 'none';
    c.style.opacity = '1';
    // dos cuadros después (las piezas nuevas ya dibujadas), la capa se desvanece
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!c) return; c.style.transition = 'opacity 260ms ease-out'; c.style.opacity = '0'; }));
  }

  /** Ganchos de grabación (video de la configuración): reciben el canvas justo después de cada cuadro dibujado. */
  private frameHooks: ((canvas: HTMLCanvasElement) => void)[] = [];
  /** Mientras haya un gancho, la escena dibuja cuadro por cuadro (no solo cuando algo cambia). */
  addFrameHook(cb: (canvas: HTMLCanvasElement) => void): () => void {
    this.frameHooks.push(cb);
    this.requestRender();
    return () => { this.frameHooks = this.frameHooks.filter((f) => f !== cb); };
  }

  private renderNow(withAO = true): void {
    if (this.contextLost) return;
    if (this.hold > 0 && this.shown) return;
    try {
      if (this.post && withAO) this.post.render();
      else this.renderer.render(this.scene, this.camera);
      this.shown = true;
      for (const f of this.frameHooks) f(this.renderer.domElement);
      if (this.view?.show_dimensions) this.labels.render(this.scene, this.camera);
    } catch (e) {
      // una excepción de GL no deja el bucle muerto: si el contexto se perdió, se recupera
      if (this.renderer.getContext().isContextLost()) this.handleLoss('lost');
      else console.error(e);
    }
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    const refineCont = this.refineNext;
    this.refineNext = false;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    this.last = now;
    let active = false;

    if (this.pivotAnim && this.rig) {
      // el vehículo retrocede fuera del arco (1,2 s), la cinta va al punto 2 y vuelve (2,5 s + 2,5 s) y el vehículo
      // vuelve al punto 1 (1,2 s): el cabezal y la manga nunca atraviesan la cabina
      const s = Math.max(0, now - this.pivotAnim.start) / 1000;
      const D = PIVOT_DRIVE, S = PIVOT_SWING;
      const out = s < D ? easeInOut(s / D) : s < D + 2 * S ? 1 : s < 2 * D + 2 * S ? 1 - easeInOut((s - D - 2 * S) / D) : 0;
      const sw = s - D;
      const v = sw <= 0 ? 0 : sw < S ? easeInOut(sw / S) : sw < 2 * S ? 1 - easeInOut((sw - S) / S) : 0;
      this.rig.setPivot(v);
      this.vehOffset = out * this.vehicleClearance();
      this.placeDynamic();
      if (s >= 2 * D + 2 * S) { this.pivotAnim = null; this.rig.setPivot(0); this.vehOffset = 0; this.placeDynamic(); }
      this.renderer.shadowMap.needsUpdate = true;
      active = true;
    }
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
    if (this.angleTween && this.rig) {
      const tw = this.angleTween;
      const k = Math.min(1, (now - tw.start) / tw.dur);
      this.rig.setAngle(tw.from + (tw.to - tw.from) * easeInOut(k));
      this.placeDynamic();
      this.renderer.shadowMap.needsUpdate = true;
      if (k >= 1) this.angleTween = null;
      active = true;
    }
    if (this.intros.length) {
      for (let i = this.intros.length - 1; i >= 0; i--) {
        const it = this.intros[i];
        const k = Math.min(1, (now - it.start) / 220);
        it.group.scale.y = 0.94 + 0.06 * easeOut(k);
        if (k >= 1) { it.group.scale.y = 1; this.intros.splice(i, 1); this.renderer.shadowMap.needsUpdate = true; }
      }
      active = true;
    }
    if (this.settings.beltAnimation && !this.reduced.matches && (active || this.interacting) && !this.action.playing) {
      const map = this.lib.beltMap;
      if (map) map.offset.x -= (this.cfg.parts.conveyor.belt_speed_ms.value * dt) / (this.cfg.visual_details.conveyor.pattern_period * 4);
    }

    const moving = active || this.interacting || this.controls.autoRotate || this.frameHooks.length > 0;
    if (moving || !refineCont) this.post?.reset();
    this.renderNow(!moving);
    this.frames++;
    if (!this.firstFrameDone) { this.firstFrameDone = true; this.events.onFirstFrame?.(); }

    if (this.frameHooks.length) this.requestRender();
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
    // Quieta: la imagen se refina un cuadro más (hasta juntar todas las muestras).
    // (no mientras se reconstruye: le sacaría tiempo a la reconstrucción; al terminar, el cuadro final retoma)
    else if (this.post?.refining() && this.hold === 0 && !this.busy && !this.queued) { this.requestRender(); this.refineNext = true; }
  };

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
      const oldLib = this.lib;
      this.lib = new MaterialLib(this.cfg, this.settings, () => this.requestRender());
      this.libGen++;
      if ((prev.tier === 'low') !== (tier === 'low')) resetModels(); // los modelos viejos quedan hasta que lleguen los nuevos
      this.applyPaint();
      const angle = this.rig?.angle;
      await this.rebuild(false);
      if (angle !== undefined && this.rig) { this.rig.setAngle(angle); this.placeDynamic(); }
      oldLib.dispose();
      this.idle(() => this.warmup());
      this.loadMedia();
    }
    this.syncPost();
    this.action.refreshTier();
    this.events.onTierChange?.(this.settings.tier, this.choice);
    this.requestRender();
  }

  // ---------- Eventos del sistema ----------

  private resize(): void {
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
    this.requestRender();
  }

  private readonly onVisibility = (): void => {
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
    if (this.disposed || this.contextLost || !this.ready) return;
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

  /** Contadores para auditoría (__fibo.debug().gpu). */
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
