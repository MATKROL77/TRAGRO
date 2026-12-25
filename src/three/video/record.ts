/**
 * Director del video automático de la configuración.
 *
 * Usa el mismo visor 3D (materiales, luces, posprocesado), pero con modelos propios: la configuración
 * del usuario no se toca. Cada cuadro se dibuja a pedido con un reloj simulado, así el video sale fluido
 * aunque el equipo sea lento. Al terminar (o cancelar) el visor queda como estaba.
 *
 * El guion sale de core/videoPlan.ts. Para cada paso la cámara viaja a la pieza y el cambio se ve de una
 * de estas formas: crecer (medidas), armar (la pieza llega a su lugar), barrido (antes | después) o marca
 * (sin cambio visible: se muestra dónde va).
 */
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { formatNumber, translate } from '@/i18n';
import type { Config, Lang, Units } from '@/core/types';
import { unitFormatters } from '@/core/units';
import { between, planVideo, videoFile, type OrderEntry, type StepMode, type VideoAnim, type VideoStep } from '@/core/videoPlan';
import { captionFor, finalCard, introCaption, type Caption } from '@/core/videoTexts';
import { refineControl, refineState } from '@/render-kit/refine/ProgressiveRefine';
import { useStore, type UiState } from '@/state/store';
import type { AnimState } from '../build';
import { fitDistance, keepOutBox, poseFor, type Pose } from '../camera';
import { rigLock } from '../CameraRig';
import { composerRef } from '../composerRef';
import { contactShadow } from '../ContactShadow';
import { colorTargets, composeLook, setLook, type Look } from '../look';
import { materialLibrary } from '../materialsLib';
import { buildTrailer, geometryKey, type TrailerModel } from '../model';
import { requestBuffers } from '../modelBuilder';
import { currentModel } from '../TrailerObject';
import { vehicleClock } from '../vehicleBus';
import { whenViewerReady } from '../viewerApi';
import { diffModels } from './diff';
import { createSink, nextTask } from './encode';
import { LAYOUT, loadTheme, Overlay, type Rect, type VideoFormat } from './overlay';
import { assemble, outward } from './parts';

export type { VideoFormat } from './overlay';

export interface VideoOptions {
  format: VideoFormat;
  lang: Lang;
  units: Units;
  /** Canvas donde se arma cada cuadro (sirve de vista previa). */
  canvas: HTMLCanvasElement;
  signal: AbortSignal;
  onProgress: (p: number) => void;
}

export interface VideoResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
  seconds: number;
}

/** Ajustes para pruebas automáticas (render por software): escala, cuadros por segundo y grabación en tiempo real. */
interface TestOptions {
  escala?: number;
  fps?: number;
  tiempoReal?: boolean;
}

const testOptions = (): TestOptions => (window as unknown as { __videoPrueba?: TestOptions }).__videoPrueba ?? {};

const REST: AnimState = { accion: 0, lona: 0, susp: 0, elevado: 0, patas: 0, time: 0, dt: 0 };
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;

/** Un modelo con su configuración, su rotulado y lo que hay que esconder. */
interface Take {
  model: TrailerModel;
  cfg: Config;
  look: Look;
}

const isInterior = (toma: string | undefined, m: TrailerModel) => toma === 'interior' && (m.layout.tipo === 'furgon' || m.layout.tipo === 'termico');

export async function recordVideo(config: Config, o: VideoOptions): Promise<VideoResult> {
  const api = await whenViewerReady();
  const three = api.three();
  const { gl } = three;
  const cam = three.camera as THREE.PerspectiveCamera;
  const controls = three.controls as unknown as OrbitImpl | null;
  const host = currentModel.value?.root.parent;
  if (!host) throw new Error('visor sin modelo');
  const lib = materialLibrary();
  const test = testOptions();
  const mobile = window.matchMedia?.('(max-width: 900px), (pointer: coarse)').matches ?? false;
  const st0 = useStore.getState();
  const T = videoFile.tiempos;

  // --- Formato ------------------------------------------------------------------------------------
  const vertical = o.format === 'vertical';
  const base = test.escala ? 1080 * test.escala : mobile ? 720 : 1080;
  const even = (v: number) => Math.round(v / 2) * 2;
  const W = even(vertical ? base : (base * 16) / 9);
  const H = even(vertical ? (base * 16) / 9 : base);
  const fps = test.fps ?? 30;
  const ratio = !mobile && !test.escala && st0.ui.calidad === 'alta' ? 1.5 : 1;
  const zone = LAYOUT[o.format];
  const fov = vertical ? 42 : 30;
  o.canvas.width = W;
  o.canvas.height = H;
  const ctx = o.canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const overlay = new Overlay(ctx, W, H, o.format, await loadTheme());
  const u = unitFormatters((v, d = 0) => formatNumber(o.lang, v, d), o.units);
  const tr = (k: string, p?: Record<string, string | number>) => translate(o.lang, k, p);

  // --- Guion y ritmo ------------------------------------------------------------------------------
  const plan = planVideo(config);
  const n = plan.steps.length;
  const guess = plan.steps.reduce((s, x) => s + T.viaje + (x.grows ? T.crecer : T.barrido) + T.pausa + (x.entry.mover?.seg ?? 0), T.inicio + T.final);
  // Con muchas opciones el video se apura un poco para no hacerse largo.
  const pace = THREE.MathUtils.clamp(80 / guess, 0.72, 1);
  const seconds = guess * pace;
  const F = videoFile.archivo;
  const bitrate = Math.round(1e6 * THREE.MathUtils.clamp((F.topeMB * 8) / seconds, F.mbpsMin, mobile ? Math.min(6, F.mbpsMax) : F.mbpsMax) * (test.escala ? Math.max(0.15, test.escala ** 2) : 1));

  // --- Lo que hay que dejar como estaba -------------------------------------------------------------
  const savedUi: Partial<UiState> = { env: st0.ui.env, tractor: st0.ui.tractor, luces: st0.ui.luces, calidadFija: st0.ui.calidadFija };
  const saved = {
    pos: cam.position.clone(),
    quat: cam.quaternion.clone(),
    target: controls?.target.clone(),
    enabled: controls?.enabled ?? true,
    fov: cam.fov,
    aspect: cam.aspect,
    zoom: cam.zoom,
    view: cam.view?.enabled ? { ...cam.view } : null,
    ratio: gl.getPixelRatio(),
    size: gl.getSize(new THREE.Vector2()),
    loop: three.frameloop,
  };
  const liv = lib.livery;
  const savedLook = { map: liv.uLivMap.value, on: liv.uLivOn.value, rect: liv.uLivRect.value.clone(), fmap: liv.uLivFrontMap.value, fon: liv.uLivFrontOn.value, frect: liv.uLivFrontRect.value.clone() };
  api.renderNow();
  const freeze = freezeViewer(gl.domElement);
  const own = new Set<TrailerModel>();
  const looks = new Set<Look>();
  let hiddenRoot: THREE.Object3D | null = null;
  let sink: Awaited<ReturnType<typeof createSink>> = null;
  let wake: { release: () => Promise<void> } | null = null;

  const check = () => {
    if (o.signal.aborted) throw new DOMException('cancelado', 'AbortError');
    if (gl.getContext().isContextLost()) throw new Error('se perdió el contexto WebGL');
  };

  // --- Estado de la toma ----------------------------------------------------------------------------
  let time = 0;
  let frames = 0;
  const pose: Pose = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  let rect: Rect = zone.shot;
  let drift = 0;
  let inside = false;
  let cur: Take;
  let other: Take | null = null;
  /** 0..1: cuánto avanzó el barrido hacia `other`. */
  let wipe = 0;
  const anim: AnimState = { ...REST };
  let hide: string[] = [];
  let demos: Record<string, boolean> = {};
  let caption: { c: Caption; born: number; index: string } | null = null;
  let oldCaption: { c: Caption; died: number; index: string } | null = null;
  let cota: { kind: 'largo' | 'alto'; alpha: number } | null = null;
  let ping: { at: THREE.Vector3; r: number; k: number } | null = null;
  let stepNo = 0;
  let finalK = -1;
  const lens = document.createElement('canvas');
  let dissolve = 0;
  /** Cuadros que dura el fundido en curso (se apaga solo). */
  let dissolveStep = 0;

  const resize = () => {
    gl.setPixelRatio(ratio);
    composerRef.current?.setSize(W, H, false);
    gl.setSize(W, H, false);
  };

  const applyCamera = () => {
    cam.fov = fov;
    cam.aspect = W / H;
    cam.zoom = 1;
    const off = pose.position.clone().sub(pose.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, drift);
    cam.position.copy(pose.target).add(off);
    cam.lookAt(pose.target);
    // El equipo va centrado en la zona libre del cuadro, no en el medio.
    cam.setViewOffset(W, H, (0.5 - (rect.x0 + rect.x1) / 2) * W, (0.5 - (rect.y0 + rect.y1) / 2) * H, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    controls?.target.copy(pose.target);
  };

  /** Encuadre dentro de la zona libre. */
  const framing = (r: Rect) => {
    const h = r.y1 - r.y0;
    return { aspect: ((r.x1 - r.x0) * W) / (h * H), fov: THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * h)), margin: 0.96 };
  };

  const project = (v: THREE.Vector3): [number, number] => {
    const p = v.clone().project(cam);
    return [((p.x + 1) / 2) * W, ((1 - p.y) / 2) * H];
  };

  const show = (t: Take, dt: number) => {
    for (const m of own) m.root.visible = m === t.model;
    lib.setColorTargets(colorTargets(t.cfg));
    lib.tick(10);
    setLook(liv, t.look);
    t.model.setAluminium(t.cfg.sel.llantas === 'aluminio');
    t.model.setDemos(demos);
    t.model.update({ ...anim, dt });
    for (const name of ['cortinaSider', 'guardabarros', 'rampMachine', 'liftCargo']) {
      const node = t.model.root.getObjectByName(name);
      if (!node) continue;
      if (hide.includes(name)) node.visible = false;
      else if (name === 'cortinaSider' || name === 'guardabarros') node.visible = true;
    }
    const wheels = !hide.includes('ruedas');
    for (const c of t.model.root.children) if ((c as THREE.InstancedMesh).isInstancedMesh) c.visible = wheels;
    three.advance(three.clock.elapsedTime + dt);
  };

  const drawOverlay = () => {
    if (cota && cota.alpha > 0) {
      const L = cur.model.layout;
      const z = Math.sign(cam.position.z || 1) * (L.W / 2 + 0.05);
      const largo = cota.kind === 'largo';
      const a = largo ? new THREE.Vector3(L.rearX, 0.02, z * 1.25) : new THREE.Vector3(L.rearX - 0.45, L.floorY, z);
      const b = largo ? new THREE.Vector3(L.frontX, 0.02, z * 1.25) : new THREE.Vector3(L.rearX - 0.45, L.floorY + L.H, z);
      const label = largo ? u.len(Number(cur.cfg.sel.largo ?? L.L), 2) : u.len(Number(cur.cfg.sel.alto ?? L.H), 2);
      overlay.dimension(project(a), project(b), label, cota.alpha);
    }
    if (ping) {
      const p = project(ping.at);
      const q = project(ping.at.clone().add(new THREE.Vector3(0, ping.r, 0)));
      overlay.pulse(p, ping.k, Math.max(H * 0.05, Math.min(H * 0.22, Math.hypot(q[0] - p[0], q[1] - p[1]))));
    }
    overlay.brand(tr('video.leyenda'));
    overlay.steps(stepNo, n);
    if (oldCaption) overlay.caption(oldCaption.c, 1 - (time - oldCaption.died) / 0.2, oldCaption.index);
    if (caption) overlay.caption(caption.c, (time - caption.born) / 0.35, caption.index);
    if (finalK >= 0) overlay.final(finalCard(config, plan.steps, o.lang, o.units), { head: tr('video.agregados'), none: tr('video.sinCambios'), more: (x) => tr('video.mas', { n: x }) }, finalK);
  };

  const shoot = async () => {
    check();
    const t = frames / fps;
    frames++;
    // Grabación en tiempo real en un equipo lento: se saltean cuadros para no atrasar el video.
    if (sink!.realtime && sink!.lag(t) > 2 / fps && frames % 8) {
      time = frames / fps;
      return;
    }
    const s = gl.getSize(new THREE.Vector2());
    if (s.x !== W || s.y !== H || gl.getPixelRatio() !== ratio) resize();
    applyCamera();
    show(cur, 1 / fps);
    ctx.globalAlpha = 1;
    ctx.drawImage(gl.domElement, 0, 0, W, H);
    if (other && wipe > 0) {
      show(other, 0);
      const x = wipe * W * 1.02;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, x, H);
      ctx.clip();
      ctx.drawImage(gl.domElement, 0, 0, W, H);
      ctx.restore();
      if (wipe < 1) overlay.wipeLine(x);
    }
    if (dissolve > 0) {
      ctx.globalAlpha = dissolve;
      ctx.drawImage(lens, 0, 0);
      ctx.globalAlpha = 1;
      dissolve = Math.max(0, dissolve - dissolveStep);
    }
    drawOverlay();
    await sink!.write(t);
    time = frames / fps;
    // Con la pestaña a la vista, un respiro cada tanto para que se vea el avance y responda "Cancelar".
    await nextTask();
  };

  const span = async (sec: number, fn: (k: number) => void | Promise<void>) => {
    const count = Math.max(1, Math.round(sec * fps));
    for (let i = 1; i <= count; i++) {
      await fn(i / count);
      await shoot();
    }
  };

  // --- Modelos --------------------------------------------------------------------------------------
  let chain: Promise<unknown> = Promise.resolve();
  /** Geometría del worker, de a un pedido por vez (si llegan juntos, el worker descarta los viejos). */
  const buffers = (cfg: Config) => {
    const p = chain.then(() => requestBuffers('trailer', cfg, geometryKey(cfg)));
    chain = p.catch(() => null);
    return p;
  };
  const build = async (cfg: Config, ready?: ReturnType<typeof buffers>): Promise<TrailerModel> => {
    const b = await (ready ?? buffers(cfg));
    check();
    const m = buildTrailer(cfg, lib.mats, b ?? undefined);
    m.root.visible = false;
    own.add(m);
    host.add(m.root);
    m.setWheelDetail('high');
    return m;
  };
  const drop = (m: TrailerModel) => {
    if (!own.delete(m)) return;
    host.remove(m.root);
    m.dispose();
  };
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const lookOf = async (cfg: Config, m: TrailerModel): Promise<Look> => {
    if (!cfg.logo.data && !cfg.texto.valor.trim()) return { side: null, front: null, rect: m.livery.side, frontRect: m.livery.front ?? null };
    const l = await composeLook(cfg, m.livery, aniso);
    looks.add(l);
    return l;
  };
  const shadow = (t: Take) => {
    for (const m of own) m.root.visible = m === t.model;
    contactShadow.bake?.();
  };

  // --- Cámara ---------------------------------------------------------------------------------------
  const sA = new THREE.Spherical();
  const sB = new THREE.Spherical();
  const off = new THREE.Vector3();
  const fly = (from: Pose, to: Pose, k: number, box: THREE.Box3) => {
    pose.target.lerpVectors(from.target, to.target, k);
    sA.setFromVector3(off.copy(from.position).sub(from.target));
    sB.setFromVector3(off.copy(to.position).sub(to.target));
    let dt = sB.theta - sA.theta;
    if (dt > Math.PI) dt -= Math.PI * 2;
    if (dt < -Math.PI) dt += Math.PI * 2;
    sA.set(mixN(sA.radius, sB.radius, k), mixN(sA.phi, sB.phi, k), sA.theta + dt * k);
    // De un lado al otro del equipo la cámara se abre: rodea, no lo cruza.
    sA.radius *= 1 + Math.sin(Math.PI * k) * Math.min(1, Math.abs(dt) / 2) * 0.35;
    pose.position.copy(pose.target).add(off.setFromSpherical(sA));
    if (k < 1 && box.containsPoint(pose.position)) pose.position.z = Math.sign(pose.position.z || to.position.z || 1) * box.max.z;
    pose.position.y = Math.max(0.28, pose.position.y);
  };

  /**
   * Encuadre ajustado: la caja, vista desde `dir`, queda centrada en la zona libre y la llena.
   * Se corrige sobre la proyección real (la perspectiva descentra las cajas largas).
   */
  const probe = new THREE.PerspectiveCamera();
  const snug = (box: THREE.Box3, dir: THREE.Vector3, r: Rect, min = 2.4, fill = 0.98): Pose => {
    const f = framing(r);
    const target = box.getCenter(new THREE.Vector3());
    const d0 = dir.clone().normalize();
    const tan = Math.tan(THREE.MathUtils.degToRad(f.fov / 2));
    let d = Math.max(min, fitDistance(d0, target, box.min, box.max, tan * f.aspect, tan));
    probe.fov = f.fov;
    probe.aspect = f.aspect;
    probe.near = 0.05;
    probe.updateProjectionMatrix();
    const v = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    for (let i = 0; i < 7; i++) {
      probe.position.copy(target).addScaledVector(d0, d);
      probe.lookAt(target);
      probe.updateMatrixWorld();
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (let c = 0; c < 8; c++) {
        v.set(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).project(probe);
        x0 = Math.min(x0, v.x);
        x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y);
        y1 = Math.max(y1, v.y);
      }
      right.setFromMatrixColumn(probe.matrixWorld, 0);
      up.setFromMatrixColumn(probe.matrixWorld, 1);
      target.addScaledVector(right, ((x0 + x1) / 2) * d * tan * f.aspect).addScaledVector(up, ((y0 + y1) / 2) * d * tan);
      d = Math.max(min, d * THREE.MathUtils.clamp(Math.max(x1 - x0, y1 - y0) / 2 / fill, 0.6, 1.6));
    }
    const p = target.clone().addScaledVector(d0, d);
    p.y = Math.max(0.3, p.y);
    return { position: p, target };
  };

  /** Una pieza con algo de aire alrededor, para que se entienda en qué parte del equipo está. */
  const boxPose = (box: THREE.Box3, dir: THREE.Vector3, r: Rect, pad = 0.28, least = 0.42): Pose => {
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5).addScalar(pad).max(new THREE.Vector3(least * 1.2, least, least));
    const c = box.getCenter(new THREE.Vector3());
    return snug(new THREE.Box3(c.clone().sub(half), c.clone().add(half)), dir, r, least * 4);
  };

  /** Encuadre de una toma con nombre. Con dos modelos se usa el más grande, para que entren los dos. */
  const shotPose = (toma: string, models: TrailerModel[], r: Rect): Pose => {
    const f = { ...framing(r), ajustar: (box: THREE.Box3, dir: THREE.Vector3) => snug(box, dir, r) };
    const poses = models.map((m): Pose => {
      const L = m.layout;
      const whole = new THREE.Box3(new THREE.Vector3(L.rearX - 0.1, 0, -L.W / 2), new THREE.Vector3(L.frontX + L.frontExtra, L.totalHeight, L.W / 2));
      switch (toma) {
        case 'medidas':
          return snug(whole, vertical ? new THREE.Vector3(0.75, 0.3, 0.85) : new THREE.Vector3(0.36, 0.17, 1), r, 2.4, 0.94);
        case 'tresCuartos':
          return snug(whole, vertical ? new THREE.Vector3(0.95, 0.27, 0.62) : new THREE.Vector3(0.68, 0.23, 0.7), r);
        case 'trasera':
          return snug(whole, new THREE.Vector3(-0.82, 0.2, 0.54), r);
        case 'lateral':
          return snug(whole, vertical ? new THREE.Vector3(0.6, 0.2, 1) : new THREE.Vector3(0.12, 0.09, 1), r);
        case 'superior':
          return snug(whole, vertical ? new THREE.Vector3(0.9, 1, 0.5) : new THREE.Vector3(0.1, 1, 0.55), r);
        case 'paso-accesorios':
          return snug(whole, vertical ? new THREE.Vector3(0.7, 0.08, 0.9) : new THREE.Vector3(0.42, 0.05, 1), r);
        case 'paso-personalizacion':
          return snug(whole, vertical ? new THREE.Vector3(0.55, 0.12, 1) : new THREE.Vector3(0.16, 0.06, 1), r);
        case 'patas':
          return boxPose(new THREE.Box3(new THREE.Vector3(L.landingX - 0.5, 0, 0), new THREE.Vector3(L.landingX + 0.5, L.deckY, L.W / 2)), new THREE.Vector3(0.45, 0.06, 1), r);
        case 'suspension': {
          const x = L.axles[Math.min(1, L.axles.length - 1)].x;
          return boxPose(new THREE.Box3(new THREE.Vector3(x - 0.75, L.wheelR - 0.2, L.railZ - 0.2), new THREE.Vector3(x + 0.6, L.deckY - 0.15, L.railZ + 0.3)), new THREE.Vector3(-0.55, 0.02, 1), r, 0.06);
        }
        case 'ejeElevable': {
          // El eje que se levanta, bajo y de costado: se tiene que ver el aire debajo de la rueda.
          const x = Math.max(...L.axles.map((q) => q.x));
          return boxPose(new THREE.Box3(new THREE.Vector3(x - 1.5, 0, L.W / 2 - 0.5), new THREE.Vector3(x + 0.8, L.deckY, L.W / 2)), new THREE.Vector3(0.22, 0.03, 1), r, 0.05);
        }
        case 'faldones':
          return boxPose(new THREE.Box3(new THREE.Vector3(L.rearX - 0.2, 0, -L.W / 2), new THREE.Vector3(L.rearX + 1.2, L.deckY, L.W / 2)), new THREE.Vector3(-1, 0.14, 0.4), r);
        case 'colorLona':
          return L.tipo === 'furgon' ? snug(whole, new THREE.Vector3(vertical ? -0.7 : -0.22, 0.14, 1), r) : snug(whole, new THREE.Vector3(0.5, 0.75, 0.75), r);
        case 'lona':
          return snug(whole, new THREE.Vector3(0.5, 0.75, 0.75), r);
        case 'accion-sinfin':
          return snug(new THREE.Box3(new THREE.Vector3(L.frontX - 4.4, 0, -L.W / 2), new THREE.Vector3(L.frontX + 0.6, L.totalHeight + 0.6, L.W / 2 + 4)), new THREE.Vector3(1, 0.34, 0.7), r);
        default:
          return poseFor(toma, m, f);
      }
    });
    return poses.reduce((a, b) => (b.position.distanceTo(b.target) > a.position.distanceTo(a.target) ? b : a));
  };

  const setCaption = (c: Caption | null, index = '') => {
    if (caption) oldCaption = { c: caption.c, index: caption.index, died: time };
    caption = c && { c, index, born: time + 0.12 };
  };

  /** Fundido desde lo que se ve ahora hacia lo que venga. */
  const fade = (sec: number) => {
    lens.width = W;
    lens.height = H;
    applyCamera();
    show(cur, 0);
    lens.getContext('2d')!.drawImage(gl.domElement, 0, 0, W, H);
    dissolve = 1;
    dissolveStep = 1 / (sec * fps);
  };

  /** Viaje de cámara; las animaciones que quedaron abiertas se acomodan en el camino. */
  const travel = async (to: Pose, r: Rect, target: AnimState, toInside: boolean) => {
    // La deriva queda absorbida en la pose actual.
    pose.position.sub(pose.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, drift).add(pose.target);
    drift = 0;
    const from: Pose = { position: pose.position.clone(), target: pose.target.clone() };
    const fromRect = rect;
    const a0 = { ...anim };
    const moves = (Object.keys(REST) as (keyof AnimState)[]).some((k) => Math.abs(a0[k] - target[k]) > 0.01 && k !== 'time' && k !== 'dt');
    const setAnim = (k: number) => {
      for (const x of ['accion', 'lona', 'susp', 'elevado'] as const) anim[x] = mixN(a0[x], target[x], ease(k));
    };
    if (inside !== toInside || (inside && toInside)) {
      if (inside && toInside && from.target.distanceTo(to.target) < 0.5) return;
      // Entrar o salir de la caja: fundido.
      fade(0.5);
      inside = toInside;
      pose.position.copy(to.position);
      pose.target.copy(to.target);
      rect = r;
      setAnim(1);
      await span(0.5, () => undefined);
      return;
    }
    const dist = from.position.distanceTo(to.position) + from.target.distanceTo(to.target);
    const sec = Math.max(moves ? 0.8 : 0.3, T.viaje * pace * clamp01(0.3 + dist / 9));
    const box = keepOutBox(cur.model, false);
    await span(sec, (k) => {
      const e = ease(k);
      fly(from, to, e, box);
      rect = { x0: mixN(fromRect.x0, r.x0, e), y0: mixN(fromRect.y0, r.y0, e), x1: mixN(fromRect.x1, r.x1, e), y1: mixN(fromRect.y1, r.y1, e) };
      setAnim(k);
    });
  };

  /** Movimiento lento de cámara mientras se mira: nunca queda una foto fija. */
  const creep = () => {
    if (!inside) drift += (0.045 / fps) * (vertical ? 0.8 : 1);
  };
  const hold = (sec: number) =>
    span(sec * pace, () => {
      creep();
      if (ping) ping.k += 1 / (fps * 0.9);
      if (cota) cota.alpha = Math.min(1, cota.alpha + 4 / fps);
    });

  const sameLook = (a: Take, b: Take) => a.cfg.logo.data === b.cfg.logo.data && a.cfg.texto.valor === b.cfg.texto.valor && JSON.stringify(colorTargets(a.cfg)) === JSON.stringify(colorTargets(b.cfg)) && a.cfg.sel.llantas === b.cfg.sel.llantas;

  const pick = (s: VideoStep, a: Take, b: Take): StepMode => {
    const sameGeo = a.model.key === b.model.key;
    if (s.grows && !sameGeo) return 'crecer';
    if (sameGeo && sameLook(a, b)) return 'marca';
    if (sameGeo) return 'barrido';
    return s.entry.modo ?? 'armar';
  };

  const runStep = async (s: VideoStep, i: number, ready: ReturnType<typeof buffers>) => {
    const e: OrderEntry = s.entry;
    const a = cur;
    const sameGeo = geometryKey(s.from) === geometryKey(s.to);
    const model = sameGeo ? a.model : await build(s.to, ready);
    const b: Take = { model, cfg: s.to, look: await lookOf(s.to, model) };
    const index = `${i + 1}/${n}`;
    const nextHide = e.ocultar ?? [];
    if (nextHide.join() !== hide.join()) {
      if (frames) fade(0.4);
      hide = nextHide;
    }
    demos = { twistlocks: false, kitAmarre: false, ...Object.fromEntries((e.demos ?? []).map((k) => [k, true])) };
    const target: AnimState = { ...REST, elevado: s.from.sel.ejeElevable === true ? 1 : 0, ...e.abrir };
    const mode = pick(s, a, b);
    const into = isInterior(e.toma, model);
    setCaption(captionFor(s, mode === 'crecer' ? s.from : s.to, o.lang, o.units), index);
    ping = null;
    stepNo = i + 1;
    const done = () => {
      cur = b;
      other = null;
      wipe = 0;
      if (!sameGeo) drop(a.model);
      shadow(cur);
    };

    if (mode === 'crecer') {
      if (e.cota) cota = { kind: e.cota, alpha: 0 };
      await travel(shotPose(e.toma ?? 'medidas', [a.model, model], zone.shot), zone.shot, target, into);
      const count = Math.max(2, Math.round(T.crecer * pace * fps));
      const every = mobile ? 2 : 1;
      const ask = (f: number) => {
        const cfg = between(s, ease(f / count));
        return { cfg, b: buffers(cfg) };
      };
      let next = ask(every);
      for (let f = 1; f <= count; f++) {
        if (f % every === 0 && f < count) {
          const now = next;
          if (f + every < count) next = ask(f + every);
          sink!.pause();
          const m = await build(now.cfg, now.b);
          sink!.resume();
          const prev = cur.model;
          cur = { model: m, cfg: now.cfg, look: a.look };
          if (prev !== b.model) drop(prev);
          shadow(cur);
          caption!.c = captionFor(s, now.cfg, o.lang, o.units);
        }
        creep();
        if (cota) cota.alpha = Math.min(1, cota.alpha + 4 / fps);
        await shoot();
      }
      const last = cur.model;
      cur = b;
      if (last !== b.model) drop(last);
      shadow(cur);
      caption!.c = captionFor(s, s.to, o.lang, o.units);
    } else if (mode === 'armar') {
      // Los dos modelos en reposo y con lo mismo escondido: la diferencia es la pieza.
      for (const t of [a, b]) {
        t.model.setDemos(demos);
        t.model.update(target);
        for (const name of hide) {
          const node = t.model.root.getObjectByName(name);
          if (node) node.visible = false;
        }
      }
      const d = diffModels(a.model, b.model);
      const spares = s.key === 'portaauxilio' && Number(s.to.sel.portaauxilio) > 0;
      if (!d.added.length && !d.removed.length) {
        // Cambió algo que no se puede separar en piezas (o casi todo): antes | después.
        await travel(shotPose(e.toma ?? 'medidas', [a.model, model], zone.shot), zone.shot, target, into);
        await reveal(b);
        done();
      } else {
        const asm = assemble(a.model, b.model, d);
        try {
          const list = asm.added.length ? asm.added : asm.removed;
          const spots = (e.puntos?.map((p) => p.en) ?? [s.key]).map((k) => model.anchors[k]).filter(Boolean).map((p) => new THREE.Vector3(...p));
          const groups = e.puntos && spots.length > 1 ? spots.map((_, q) => list.flatMap((p, j) => (spots.every((o2, r) => r === q || p.box.distanceToPoint(spots[q]) <= p.box.distanceToPoint(o2)) ? [j] : []))) : focusGroups(s.key, model, list.map((p) => p.box));
          const spare = (k: number) => {
            if (spares) model.setSpares(clamp01(k), 0, -0.5 * (1 - clamp01(k)), 0);
          };
          const started = list.map(() => 0);
          asm.setRemoved(0);
          spare(0);
          let first = true;
          for (const g of groups) {
            const at = e.puntos ? spots[groups.indexOf(g)] : g === groups[0] ? spots[0] : undefined;
            const box = g.reduce((x, j) => x.union(list[j].box), new THREE.Box3());
            if (spares) box.expandByScalar(0.35);
            // Pieza larga (un cable, una pared): se encuadra lo importante, alrededor de su punto conocido.
            if (at) {
              const near = box.clone().intersect(new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(1, 1, 1).multiplyScalar(e.puntos ? 0.8 : 3)));
              if (!near.isEmpty()) box.copy(near);
              else if (e.puntos) box.setFromCenterAndSize(at, new THREE.Vector3(0.4, 0.4, 0.4));
            }
            const to = e.toma ? shotPose(e.toma, [model], zone.shot) : e.puntos ? boxPose(box, new THREE.Vector3(...e.puntos[groups.indexOf(g)].desde), zone.shot, 0.12, 0.3) : boxPose(box, e.desde && g === groups[0] ? new THREE.Vector3(...e.desde) : outward(box, model), zone.shot);
            // Mientras la cámara viaja se ve el equipo como estaba.
            await travel(to, zone.shot, target, into);
            if (first) {
              cur = b;
              if (asm.removed.length && asm.added.length) asm.setRemoved(1);
            }
            const lag = Math.min(0.5, g.length * 0.08);
            const sec = T.armar * pace;
            const last = g === groups[groups.length - 1];
            await span(sec, (k) => {
              creep();
              g.forEach((j, q) => {
                started[j] = clamp01((k * (1 + lag) - (q / Math.max(1, g.length)) * lag) / 1);
                if (asm.added.length) asm.setAdded(j, started[j]);
              });
              if (!asm.added.length) asm.setRemoved(ease(k));
              if (first) spare(k);
              if (last) list.forEach((_, j) => asm.added.length && !groups.some((x) => x.includes(j)) && asm.setAdded(j, k));
            });
            first = false;
            // El anillo marca piezas chicas; en las grandes sobra.
            const size = box.getSize(new THREE.Vector3()).length();
            ping = size < 2.6 && !spares && !e.toma ? { at: box.getCenter(new THREE.Vector3()), r: size * 0.5, k: 0.01 } : null;
            if (!last) await hold(0.7);
          }
        } finally {
          asm.dispose();
          if (spares) model.setSpares(1, 0, 0, 0);
        }
        done();
      }
    } else if (mode === 'barrido') {
      await travel(shotPose(e.toma ?? 'medidas', [a.model, model], zone.shot), zone.shot, target, into);
      await reveal(b);
      done();
    } else {
      // Sin cambio visible: se muestra dónde va.
      const at = model.anchors[s.key];
      const box = at ? new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...at), new THREE.Vector3(0.5, 0.5, 0.5)) : null;
      await travel(e.toma ? shotPose(e.toma, [model], zone.shot) : box ? boxPose(box, outward(box, model), zone.shot, 0.7) : shotPose('medidas', [model], zone.shot), zone.shot, target, into);
      if (box) ping = { at: box.getCenter(new THREE.Vector3()), r: 0.5, k: 0.01 };
      await hold(T.marca);
      done();
    }

    if (e.luces && !s.removes) useStore.getState().setUi({ luces: true });
    if (e.mover && !s.removes && moves(e.mover.anim, s)) {
      const { anim: name, valores, seg } = e.mover;
      const v0 = anim[name];
      const vs = [v0, ...valores.slice(Math.abs(v0 - valores[0]) < 0.01 ? 1 : 0)];
      await span(seg * pace, (k) => {
        creep();
        const x = k * (vs.length - 1);
        const q = Math.min(vs.length - 2, Math.floor(x));
        anim[name] = mixN(vs[q], vs[q + 1], ease(x - q));
      });
    }
    await hold(T.pausa);
    if (e.luego && !s.removes) {
      ping = null;
      await travel(shotPose(e.luego, [cur.model], zone.shot), zone.shot, { ...anim }, false);
      await hold(T.pausa);
    }
    if (e.luces) useStore.getState().setUi({ luces: false });
    cota = null;
    ping = null;
  };

  const reveal = async (b: Take) => {
    other = b;
    await span(T.barrido * pace, (k) => {
      creep();
      wipe = ease(k);
    });
  };

  try {
    // --- Preparación --------------------------------------------------------------------------------
    rigLock.locked = true;
    vehicleClock.paused = true;
    vehicleClock.manualFrames = true;
    refineState.suspended = true;
    if (controls) controls.enabled = false;
    const envChange = st0.ui.env !== 'estudio';
    useStore.getState().setUi({ env: 'estudio', tractor: false, luces: false, calidadFija: true });
    if (envChange || st0.ui.tractor) {
      // El cambio de escena y el tractor se van con su propio fundido.
      for (let i = 0; i < 24; i++) {
        three.invalidate();
        await new Promise((r) => setTimeout(r, 50));
      }
    }
    check();
    try {
      wake = (await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen')) ?? null;
    } catch {
      // sin permiso para mantener la pantalla prendida: se sigue igual
    }
    three.setFrameloop('never');
    sink = await createSink(o.canvas, fps, bitrate, test.tiempoReal);
    if (!sink) throw new Error('sin-codec');
    const model = await build(plan.base);
    hiddenRoot = currentModel.value?.root ?? null;
    if (hiddenRoot) hiddenRoot.visible = false;
    cur = { model, cfg: plan.base, look: await lookOf(plan.base, model) };
    demos = { twistlocks: false, kitAmarre: false };
    anim.elevado = plan.base.sel.ejeElevable === true ? 1 : 0;
    shadow(cur);
    resize();

    // --- Modelo base ----------------------------------------------------------------------------------
    const home = shotPose('tresCuartos', [model], zone.shot);
    pose.position.copy(home.position);
    pose.target.copy(home.target);
    const start = home.position.clone().sub(home.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -0.5).multiplyScalar(1.12).add(home.target);
    setCaption(introCaption(plan.base, o.lang, o.units));
    let ahead = n ? buffers(plan.steps[0].to) : null;
    const total = n + 2;
    await span(T.inicio * pace, (k) => {
      fly({ position: start, target: home.target }, home, 1 - Math.pow(1 - k, 2.2), new THREE.Box3());
      o.onProgress(k / total);
    });

    // --- Cada cosa agregada ---------------------------------------------------------------------------
    for (let i = 0; i < n; i++) {
      const s = plan.steps[i];
      sink.pause();
      const ready = ahead!;
      ahead = i + 1 < n && !plan.steps[i + 1].grows && !s.grows ? buffers(plan.steps[i + 1].to) : null;
      sink.resume();
      await runStep(s, i, ready);
      if (!ahead && i + 1 < n) ahead = buffers(plan.steps[i + 1].to);
      o.onProgress((i + 2) / total);
    }

    // --- Equipo terminado -----------------------------------------------------------------------------
    if (hide.length) fade(0.4);
    hide = [];
    setCaption(null);
    const endAnim: AnimState = { ...REST, elevado: config.sel.ejeElevable === true ? 1 : 0 };
    const end = shotPose('tresCuartos', [cur.model], zone.final);
    end.position.sub(end.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -0.16).add(end.target);
    if (st0.ui.luces) useStore.getState().setUi({ luces: true });
    demos = { ...(st0.ui.demos ?? {}) };
    await travel(end, zone.final, endAnim, false);
    finalK = 0;
    const sec = (T.final + Math.min(4, Math.max(0, n - 6) * 0.35)) * Math.max(0.85, pace);
    await span(sec, (k) => {
      drift = 0.42 * (1 - Math.pow(1 - k, 1.6));
      finalK = k * (sec / 4);
      o.onProgress((n + 1 + k) / total);
    });
    const blob = await sink.finish();
    return { blob, ext: sink.ext, seconds: frames / fps };
  } catch (e) {
    sink?.abort();
    throw e;
  } finally {
    // --- Todo como estaba ---------------------------------------------------------------------------
    await chain;
    [...own].forEach(drop);
    looks.forEach((l) => {
      l.side?.dispose();
      l.front?.dispose();
    });
    if (hiddenRoot) hiddenRoot.visible = true;
    if (currentModel.value) currentModel.value.root.visible = true;
    liv.uLivMap.value = savedLook.map;
    liv.uLivOn.value = savedLook.on;
    liv.uLivRect.value.copy(savedLook.rect);
    liv.uLivFrontMap.value = savedLook.fmap;
    liv.uLivFrontOn.value = savedLook.fon;
    liv.uLivFrontRect.value.copy(savedLook.frect);
    lib.setColorTargets(colorTargets(useStore.getState().config));
    lib.tick(10);
    const live = api.three();
    cam.clearViewOffset();
    if (saved.view) cam.setViewOffset(saved.view.fullWidth, saved.view.fullHeight, saved.view.offsetX, saved.view.offsetY, saved.view.width, saved.view.height);
    cam.fov = saved.fov;
    cam.zoom = saved.zoom;
    cam.aspect = live.size.width / Math.max(1, live.size.height);
    cam.position.copy(saved.pos);
    cam.quaternion.copy(saved.quat);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    gl.setPixelRatio(saved.ratio);
    composerRef.current?.setSize(live.size.width, live.size.height);
    gl.setSize(live.size.width, live.size.height);
    if (controls) {
      if (saved.target) controls.target.copy(saved.target);
      controls.enabled = saved.enabled;
    }
    live.setFrameloop(saved.loop === 'never' ? 'demand' : saved.loop);
    useStore.getState().setUi(savedUi);
    contactShadow.bake?.();
    vehicleClock.manualFrames = false;
    vehicleClock.paused = false;
    refineState.suspended = false;
    rigLock.locked = false;
    refineControl.poke();
    three.invalidate();
    void wake?.release().catch(() => undefined);
    requestAnimationFrame(() => requestAnimationFrame(freeze));
  }
}

/** ¿Tiene sentido mover esa animación en este paso? (suspensión: solo la neumática). */
function moves(a: VideoAnim, s: VideoStep): boolean {
  if (a === 'susp') return s.to.sel.suspension === 'neumatica';
  return true;
}

/**
 * Grupos de piezas a mostrar por separado. Si lo mismo se agregó en los dos costados se visitan los dos;
 * si la opción tiene un punto conocido en el modelo, se empieza por ahí.
 */
function focusGroups(key: string, model: TrailerModel, boxes: THREE.Box3[]): number[][] {
  const vol = (b: THREE.Box3) => b.getSize(new THREE.Vector3()).length();
  const anchor = model.anchors[key];
  const at = anchor ? new THREE.Vector3(...anchor) : null;
  let main = at ? boxes.findIndex((b) => b.clone().expandByScalar(0.35).containsPoint(at)) : -1;
  if (main < 0) main = boxes.reduce((best, b, i) => (vol(b) > vol(boxes[best]) ? i : best), 0);
  const c = (b: THREE.Box3) => b.getCenter(new THREE.Vector3());
  const m = boxes[main];
  const near: number[] = [];
  const twin: number[] = [];
  boxes.forEach((b, i) => {
    if (i === main || c(b).distanceTo(c(m)) < Math.max(0.9, vol(m) * 0.75)) near.push(i);
    else if (vol(b) > vol(m) * 0.6 && vol(b) < vol(m) * 1.6) twin.push(i);
  });
  // Gemela del otro lado (segundo cajón, segundo auxilio): se muestra después. Si está del mismo lado, entra en la misma toma.
  const same = twin.filter((i) => Math.sign(c(boxes[i]).z) === Math.sign(c(m).z) || Math.abs(c(m).z) < 0.2);
  const opp = twin.filter((i) => !same.includes(i));
  return opp.length ? [[...near, ...same], opp] : [[...near, ...same]];
}

/** Copia del último cuadro sobre el visor mientras el lienzo trabaja en el video. */
function freezeViewer(src: HTMLCanvasElement): () => void {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.setAttribute('aria-hidden', 'true');
  Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  c.getContext('2d')?.drawImage(src, 0, 0);
  src.parentElement?.appendChild(c);
  return () => c.remove();
}
