// "Configuration video": arma en el navegador un MP4 que muestra el modelo de serie y cada agregado en su lugar, y lo
// descarga solo. Cuadro por cuadro (WebCodecs), así sale fluido aunque el equipo sea lento. Nada sale del dispositivo.
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { KzConfig, Selection } from '../config/types';
import { filmSteps, type FilmStep } from '../core/film';
import { valueLabel } from '../core/price';
import { modelOf, optionById } from '../core/rules';
import { fill, num, t } from '../core/text';
import type { Film as FilmType, FilmFrame, FilmLook } from '../three/film';
import type { KzScene } from '../three/scene';
import { rasterLogo } from './brand-image';
import { h } from './dom';
import { icon } from './icons';
import { createModal, type Modal } from './modal';

/** Cuadros por segundo (las pruebas piden menos para no tardar minutos sin placa de video). */
const FPS = (globalThis as { __kzVideoFps?: number }).__kzVideoFps ?? 30;
type Shape = 'wide' | 'tall';
export interface VideoDeps { sel(): Selection; scene(): KzScene | null; number(): string; logoSvg(): string; toast(msg: string): void }

const T = (cfg: KzConfig, k: string, v?: Record<string, string | number>) => t(cfg, `video.${k}`, v);

/** Texto de un agregado: qué es y una línea que lo explica (la misma que muestra el configurador). */
export function stepText(cfg: KzConfig, s: FilmStep): { title: string; note: string } {
  const o = optionById(cfg, s.id)!, v = s.after[s.id], m = modelOf(cfg, s.after), ui = (cfg.ui as unknown as { options: Record<string, { description?: string; value_descriptions?: Record<string, string> }> }).options[s.id];
  const label = t(cfg, `options.${s.id}.label`);
  const title = o.type === 'select' ? (s.id === 'tyres' ? `${label} ${valueLabel(cfg, o, v)}` : valueLabel(cfg, o, v)) : label;
  const note = ui?.value_descriptions?.[String(v)] ?? ui?.description ?? '';
  return { title, note: fill(note, { from: num(cfg, m.volume_m3), to: num(cfg, m.volume_ext_m3) }) };
}

// ---------- Codificación ----------

interface Codec { config: VideoEncoderConfig; mux: 'avc' | 'vp9' }
/** H.264 (lo abren WhatsApp, Instagram y cualquier teléfono); VP9 solo si el navegador no trae otra cosa. null: no puede. */
async function pickCodec(width: number, height: number): Promise<Codec | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const bitrate = width * height > 1.2e6 ? 5_000_000 : 3_000_000;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640032', 'vp09.00.40.08']) {
    const mux = codec.startsWith('avc') ? 'avc' as const : 'vp9' as const;
    const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: FPS, latencyMode: 'quality', ...(mux === 'avc' ? { avc: { format: 'avc' as const } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, mux }; } catch { /* siguiente */ }
  }
  return null;
}

/** Cede el hilo sin depender de temporizadores (con la pestaña de fondo se frenan a uno por segundo). */
const breathe = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

// ---------- Rótulos del cuadro ----------

interface Look { w: number; h: number; tall: boolean; u: number; font: string; ink: string; accent: string; logo: { canvas: HTMLCanvasElement; ratio: number } | null }
/** Márgenes: en vertical quedan libres las franjas que tapan los botones de Instagram y WhatsApp. */
const edge = (L: Look) => ({ x: 56 * L.u, top: (L.tall ? 150 : 48) * L.u, bottom: (L.tall ? 330 : 56) * L.u });

function lines(g: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (line && g.measureText(next).width > width) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = `${out[max - 1].replace(/[\s,.;]+$/, '')}…`; }
  return out;
}

interface Card { kicker: string; title: string; note: string; list?: string[]; foot?: string }
function measure(g: CanvasRenderingContext2D, L: Look, c: Card) {
  const u = L.u, width = L.tall ? L.w - 2 * edge(L).x : (c.list ? 640 : 860) * u, pad = 36 * u, inner = width - 2 * pad - 10 * u;
  g.font = `700 ${46 * u}px ${L.font}`;
  const title = lines(g, c.title, inner, 2);
  g.font = `500 ${27 * u}px ${L.font}`;
  const note = c.note ? lines(g, c.note, inner, 3) : [];
  const list = (c.list ?? []).map((q) => lines(g, q, inner - 44 * u, 2));
  const height = pad * 2 + 30 * u + title.length * 54 * u + (note.length ? 12 * u + note.length * 36 * u : 0) + (list.length ? 18 * u + list.reduce((n, q) => n + q.length * 35 * u + 11 * u, 0) : 0) + (c.foot ? 44 * u : 0);
  return { width, height, pad, title, note, list };
}

function drawCard(g: CanvasRenderingContext2D, L: Look, c: Card, k: number): void {
  if (k <= 0) return;
  const u = L.u, m = measure(g, L, c), e = edge(L), x = e.x, y = L.h - e.bottom - m.height + (1 - k) * 40 * u;
  g.save();
  g.globalAlpha = k;
  g.fillStyle = 'rgba(34, 32, 30, 0.9)';
  g.beginPath(); g.roundRect(x, y, m.width, m.height, 20 * u); g.fill();
  g.save(); g.beginPath(); g.roundRect(x, y, m.width, m.height, 20 * u); g.clip();
  g.fillStyle = L.accent; g.fillRect(x, y, 10 * u, m.height); g.restore();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const tx = x + m.pad + 10 * u;
  let ty = y + m.pad + 22 * u;
  g.fillStyle = L.accent; g.font = `700 ${24 * u}px ${L.font}`; g.fillText(c.kicker, tx, ty);
  g.fillStyle = '#fff'; g.font = `700 ${46 * u}px ${L.font}`;
  for (const q of m.title) { ty += 54 * u; g.fillText(q, tx, ty); }
  g.fillStyle = 'rgba(255, 255, 255, 0.86)'; g.font = `500 ${27 * u}px ${L.font}`;
  if (m.note.length) ty += 12 * u;
  for (const q of m.note) { ty += 36 * u; g.fillText(q, tx, ty); }
  if (m.list.length) ty += 18 * u;
  for (const q of m.list) {
    q.forEach((s, i) => {
      ty += 35 * u;
      if (!i) {
        g.strokeStyle = L.accent; g.lineWidth = 4.5 * u; g.lineCap = g.lineJoin = 'round';
        g.beginPath(); g.moveTo(tx + 2 * u, ty - 9 * u); g.lineTo(tx + 10 * u, ty - u); g.lineTo(tx + 25 * u, ty - 19 * u); g.stroke();
      }
      g.fillText(s, tx + 44 * u, ty);
    });
    ty += 11 * u;
  }
  if (c.foot) { g.fillStyle = 'rgba(255, 255, 255, 0.72)'; g.font = `500 ${22 * u}px ${L.font}`; g.fillText(c.foot, tx, ty + 44 * u); }
  g.restore();
}

function drawTop(g: CanvasRenderingContext2D, L: Look, text: string): void {
  const u = L.u, e = edge(L), hh = 64 * u;
  g.textBaseline = 'middle';
  if (L.logo) {
    const lh = 32 * u, lw = lh * L.logo.ratio;
    g.fillStyle = 'rgba(255, 255, 255, 0.92)';
    g.beginPath(); g.roundRect(e.x, e.top, lw + 44 * u, hh, 14 * u); g.fill();
    g.drawImage(L.logo.canvas, e.x + 22 * u, e.top + (hh - lh) / 2, lw, lh);
  }
  g.font = `600 ${24 * u}px ${L.font}`;
  const tw = g.measureText(text).width;
  g.fillStyle = 'rgba(255, 255, 255, 0.92)';
  g.beginPath(); g.roundRect(L.w - e.x - tw - 44 * u, e.top, tw + 44 * u, hh, 14 * u); g.fill();
  g.fillStyle = L.ink; g.textAlign = 'left';
  g.fillText(text, L.w - e.x - tw - 22 * u, e.top + hh / 2 + u);
}

/** Marca sobre la pieza que se acaba de poner. */
function drawPin(g: CanvasRenderingContext2D, L: Look, p: NonNullable<FilmFrame['pin']>, time: number): void {
  const x = p.x * L.w, y = p.y * L.h, u = L.u, w = (time * 0.9) % 1;
  if (p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98) return;
  g.save();
  g.lineWidth = 5 * u; g.strokeStyle = L.accent;
  g.globalAlpha = p.k * (1 - w);
  g.beginPath(); g.arc(x, y, (18 + 46 * w) * u, 0, 7); g.stroke();
  g.globalAlpha = p.k;
  g.fillStyle = L.accent; g.beginPath(); g.arc(x, y, 13 * u, 0, 7); g.fill();
  g.lineWidth = 4 * u; g.strokeStyle = '#fff'; g.stroke();
  g.restore();
}

const ramp = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

interface Job { cancelled: boolean }
interface Result { blob: Blob; file: string; duration: number }

/** Dibuja y codifica todo. Devuelve null si se canceló. */
async function record(cfg: KzConfig, deps: VideoDeps, shape: Shape, canvas: HTMLCanvasElement, job: Job, onProgress: (k: number) => void): Promise<Result | null> {
  const scene = deps.scene();
  if (!scene) throw new Error('no-3d');
  const small = scene.tier === 'low', long = small ? 1280 : 1920, short = small ? 720 : 1080, tall = shape === 'tall';
  const w = tall ? short : long, hh = tall ? long : short;
  const codec = await pickCodec(w, hh);
  if (!codec) throw new Error('no-codec');
  const sel = deps.sel(), model = t(cfg, `models.${String(sel.model)}.label`), css = getComputedStyle(document.documentElement);
  canvas.width = w; canvas.height = hh;
  const g = canvas.getContext('2d', { alpha: false })!;
  const font = css.getPropertyValue('--font').trim() || 'sans-serif';
  await Promise.all([500, 600, 700].map((n) => document.fonts?.load(`${n} 40px ${font}`).catch(() => undefined)));
  const L: Look = { w, h: hh, tall, u: short / 1080, font, ink: '#22201e', accent: cfg.brand.colors.accent.value, logo: await rasterLogo(deps.logoSvg(), 80) };
  // tarjetas de todo el video (las posiciones salen de su alto: la máquina se encuadra en lo que dejan libre)
  const { steps } = filmSteps(cfg, sel);
  const intro: Card = { kicker: T(cfg, 'start_kicker'), title: model, note: T(cfg, 'start_note') };
  const cards = steps.map((s, i): Card => { const q = stepText(cfg, s); return { kicker: T(cfg, 'step_kicker', { n: i + 1, total: steps.length }), title: q.title, note: q.note }; });
  const end: Card = { kicker: T(cfg, 'end_kicker'), title: model, note: steps.length ? '' : T(cfg, 'end_standard'), list: steps.length ? cards.map((c) => c.title) : undefined, foot: T(cfg, 'end_number', { number: deps.number() }) };
  const e = edge(L), top = (e.top + 84 * L.u) / hh, gap = 30 * L.u, floor = (c: Card) => (hh - e.bottom - measure(g, L, c).height - gap) / hh;
  const rect: FilmLook = {
    // la máquina va siempre por encima de la tarjeta
    step: { x0: 0.04, x1: 0.96, y0: top, y1: Math.min(...[intro, ...cards].map(floor)) },
    outro: { x0: 0.04, x1: 0.96, y0: top, y1: floor(end) },
  };
  const { Film } = await import('../three/film');
  const loan = await scene.lend(w, hh);
  if (!loan) throw new Error('no-3d');
  let film: FilmType | null = null, failed: unknown = null, encoder: VideoEncoder | null = null;
  const lock = await (navigator as Navigator & { wakeLock?: { request(k: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen').catch(() => null);
  try {
    film = new Film(loan, sel, rect);
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: codec.mux, width: w, height: hh, frameRate: FPS }, fastStart: 'in-memory' });
    encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (err) => { failed = err; } });
    encoder.configure(codec.config);
    const total = Math.round(film.duration * FPS);
    for (let i = 0; i < total; i++) {
      if (job.cancelled) return null;
      if (failed) throw failed;
      if (loan.lost()) throw new Error('gpu-lost');
      const time = i / FPS, f = film.render(time, 1 / FPS), len = f.span.end - f.span.start;
      g.globalAlpha = 1;
      g.drawImage(loan.canvas, 0, 0, w, hh);
      if (f.pin) drawPin(g, L, f.pin, time);
      drawTop(g, L, `${model} · ${t(cfg, 'app.concept')}`);
      const card = f.span.kind === 'intro' ? intro : f.span.kind === 'outro' ? end : cards[f.span.index];
      const inK = ramp((f.at - (f.span.kind === 'intro' ? 0.15 : f.span.kind === 'outro' ? 0.7 : 0.45)) / 0.4), outK = f.span.kind === 'outro' ? 1 : 1 - ramp((f.at - len + 0.3) / 0.3);
      drawCard(g, L, card, Math.min(inK, outK));
      // avance del video, abajo de todo
      g.fillStyle = 'rgba(255, 255, 255, 0.45)'; g.fillRect(0, hh - 8 * L.u, w, 8 * L.u);
      g.fillStyle = L.accent; g.fillRect(0, hh - 8 * L.u, (w * (i + 1)) / total, 8 * L.u);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(time * 1e6), duration: Math.round(1e6 / FPS) });
      encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
      frame.close();
      onProgress((i + 1) / total);
      do await breathe(); while (encoder.encodeQueueSize > 3 && !failed && !job.cancelled);
    }
    await encoder.flush();
    if (failed) throw failed;
    muxer.finalize();
    const file = `kobzarenko-${String(sel.model)}-${deps.number()}-${tall ? 'vertical' : 'horizontal'}.mp4`;
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), file, duration: film.duration };
  } finally {
    if (encoder && encoder.state !== 'closed') encoder.close();
    if (film) film.dispose(); else loan.end();
    void lock?.release().catch(() => undefined);
  }
}

// ---------- Diálogo ----------

let modal: Modal | null = null;
let job: Job | null = null;
let shown = '';
let shape: Shape | null = null;

export function openVideo(cfg: KzConfig, deps: VideoDeps, opener: HTMLElement): void {
  if (!modal) {
    modal = createModal({ id: 'video-modal', title: T(cfg, 'title'), closeLabel: T(cfg, 'close'), intro: T(cfg, 'intro'), cls: 'video-modal' });
    // cerrar corta lo que esté en marcha y libera el video ya hecho
    modal.dialog.addEventListener('close', () => { if (job) job.cancelled = true; if (shown) { URL.revokeObjectURL(shown); shown = ''; } modal!.body.replaceChildren(); });
  }
  setup(cfg, deps);
  modal.open(opener);
}

const button = (cls: string, id: string, text: string, ico?: string) => {
  const b = h('button', { type: 'button', class: `btn ${cls}`, id }) as HTMLButtonElement;
  b.innerHTML = `${ico ? icon(ico, 18) : ''}<span></span>`;
  b.lastElementChild!.textContent = text;
  return b;
};

function setup(cfg: KzConfig, deps: VideoDeps, error = ''): void {
  const { steps } = filmSteps(cfg, deps.sel()), m = modal!, model = t(cfg, `models.${String(deps.sel().model)}.label`);
  shape ??= matchMedia('(pointer: coarse)').matches ? 'tall' : 'wide';
  const pick = h('div', { class: 'video-shapes', role: 'radiogroup', 'aria-label': T(cfg, 'format') });
  for (const s of ['tall', 'wide'] as const) {
    const input = h('input', { type: 'radio', name: 'video-shape', value: s, id: `video-${s}` }) as HTMLInputElement;
    input.checked = s === shape;
    input.addEventListener('change', () => { shape = s; });
    pick.append(h('label', { class: 'video-shape', for: `video-${s}` }, input, h('span', { class: `video-ratio is-${s}`, 'aria-hidden': 'true' }),
      h('span', {}, h('b', { text: T(cfg, s) }), h('small', { text: T(cfg, `${s}_use`) }))));
  }
  const order = h('ol', { class: 'video-steps' }, h('li', { text: T(cfg, 'list_start', { model }) }), ...steps.map((s) => h('li', { text: stepText(cfg, s).title })));
  m.body.replaceChildren(
    ...(error ? [h('p', { class: 'video-error', role: 'alert', text: error })] : []),
    pick, h('h3', { class: 'sum-sub', text: T(cfg, 'order') }), order,
    ...(steps.length ? [] : [h('p', { class: 'terms', text: T(cfg, 'nothing_added') })]));
  const go = button('btn-primary', 'video-start', T(cfg, 'create'), 'film');
  go.addEventListener('click', () => void run(cfg, deps));
  m.foot.replaceChildren(go);
}

async function run(cfg: KzConfig, deps: VideoDeps): Promise<void> {
  const m = modal!, mine: Job = { cancelled: false }, kind = shape!;
  job = mine;
  const canvas = h('canvas', { class: `video-stage is-${kind}`, role: 'img', 'aria-label': T(cfg, 'preview') }) as HTMLCanvasElement;
  const bar = h('progress', { class: 'video-bar', max: '100', value: '0', 'aria-label': T(cfg, 'progress') }) as HTMLProgressElement;
  const note = h('p', { class: 'video-note', text: T(cfg, 'making') });
  const cancel = button('btn-ghost', 'video-cancel', T(cfg, 'cancel'));
  cancel.addEventListener('click', () => { mine.cancelled = true; });
  m.body.replaceChildren(canvas, bar, note);
  m.foot.replaceChildren(cancel);
  cancel.focus();
  const t0 = performance.now();
  let told = 0;
  try {
    const r = await record(cfg, deps, kind, canvas, mine, (k) => {
      bar.value = k * 100;
      const now = performance.now();
      if (now - told < 900 || now - t0 < 2500) return;
      told = now;
      const left = Math.ceil(((now - t0) / k) * (1 - k) / 1000);
      note.textContent = left >= 90 ? T(cfg, 'left_min', { n: Math.ceil(left / 60) }) : T(cfg, 'left_sec', { n: left });
    });
    if (job !== mine || !m.dialog.open) return;
    if (!r) { setup(cfg, deps); return; }
    done(cfg, deps, r, kind);
  } catch (err) {
    if (job !== mine || !m.dialog.open) return;
    const code = String((err as Error)?.message ?? err);
    if (!/^no-|gpu-lost/.test(code)) console.error(err);
    setup(cfg, deps, T(cfg, code === 'no-codec' ? 'error_browser' : code === 'no-3d' ? 'error_3d' : 'error'));
  } finally { if (job === mine) job = null; }
}

function done(cfg: KzConfig, deps: VideoDeps, r: Result, kind: Shape): void {
  const m = modal!;
  shown = URL.createObjectURL(r.blob);
  const save = () => { const a = h('a', { href: shown, download: r.file }); document.body.append(a); a.click(); a.remove(); };
  const video = h('video', { class: `video-stage is-${kind}`, src: shown, controls: true, playsinline: true, loop: true, id: 'video-result' }) as HTMLVideoElement;
  video.muted = true;
  const again = button('btn-ghost', 'video-save', T(cfg, 'save'), 'download');
  again.addEventListener('click', save);
  const other = button('btn-ghost', 'video-again', T(cfg, 'another'));
  other.addEventListener('click', () => { URL.revokeObjectURL(shown); shown = ''; setup(cfg, deps); });
  m.body.replaceChildren(video, h('p', { class: 'video-note', role: 'status', text: T(cfg, 'saved', { file: r.file, size: (r.blob.size / 1048576).toFixed(1) }) }));
  m.foot.replaceChildren(other, again);
  const file = new File([r.blob], r.file, { type: 'video/mp4' });
  if (navigator.canShare?.({ files: [file] })) {
    const share = button('btn-primary', 'video-share', T(cfg, 'share'), 'share');
    share.addEventListener('click', () => { void navigator.share({ files: [file], title: r.file }).catch(() => undefined); });
    m.foot.append(share);
  }
  save();
  void video.play().catch(() => undefined);
}
