/**
 * Texturas generadas por código para el draper: panel azul de los escudos laterales (puntos, hojas y
 * "PIERSANTI") y calco del modelo (DF21xx) del brazo del molinete. En Node (tests) no hay canvas: null.
 */
import * as THREE from 'three';

const hasDom = () => typeof document !== 'undefined' && typeof document.createElement === 'function';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (!hasDom()) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  return ctx ? [c, ctx] : null;
}

function leaves(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  // tres hojas (isotipo genérico: no es el logo oficial; la coordinadora lo reemplaza con setBrandPanel)
  const leaf = (rot: number, len: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.45, -len * 0.3, len * 0.85, -len * 0.18, len, 0);
    ctx.bezierCurveTo(len * 0.8, len * 0.22, len * 0.4, len * 0.26, 0, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -len * 0.3, 0, len * 0.3);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#b9c2c9');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  };
  leaf(-Math.PI / 2 - 0.05, s);
  leaf(-Math.PI / 2 - 0.75, s * 0.86);
  leaf(-Math.PI / 2 + 0.65, s * 0.86);
}

let panelTex: THREE.CanvasTexture | null = null;
/**
 * Panel azul con textura de puntos, hojas y PIERSANTI. Atlas 1024×1024: mitad superior = escudo izquierdo
 * (hojas atrás, a la izquierda), mitad inferior = escudo derecho (hojas atrás, a la derecha). Así el texto
 * se lee desde afuera en los dos lados y el isotipo queda siempre hacia la espalda, como en los renders.
 */
export function brandPanelTexture(): THREE.Texture | null {
  if (panelTex) return panelTex;
  const cc = canvas(1024, 1024);
  if (!cc) return null;
  const [c, ctx] = cc;
  const W = c.width;
  const H = c.height / 2;
  for (const half of [0, 1]) {
    ctx.save();
    ctx.translate(0, half * H);
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    const right = half === 1;
    // fondo: degradé de negro (lado de las hojas) a azul Piersanti
    const bg = right ? ctx.createLinearGradient(W, 0, 0, H * 0.4) : ctx.createLinearGradient(0, 0, W, H * 0.4);
    bg.addColorStop(0, '#0b0f17');
    bg.addColorStop(0.35, '#0f2a57');
    bg.addColorStop(0.8, '#1d4f9c');
    bg.addColorStop(1, '#2a64b8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // trama de puntos (semitono): más grandes hacia el lado del texto
    for (let y = 6; y < H; y += 13) {
      for (let x = (y / 13) % 2 ? 6 : 12.5; x < W; x += 13) {
        const u = right ? 1 - x / W : x / W;
        const r = 1.2 + 3.2 * Math.pow(u, 1.3) * (0.7 + 0.3 * Math.sin(y * 0.02 + x * 0.004));
        ctx.fillStyle = 'rgba(120,170,235,0.38)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    const fx = (x: number) => (right ? W - x : x);
    ctx.moveTo(fx(W * 0.62), H);
    ctx.lineTo(fx(W * 0.92), 0);
    ctx.lineTo(fx(W), 0);
    ctx.lineTo(fx(W * 0.72), H);
    ctx.fill();
    leaves(ctx, right ? W * 0.83 : W * 0.17, H * 0.72, H * 0.42);
    ctx.fillStyle = '#ffffff';
    ctx.font = `italic 800 ${Math.round(H * 0.19)}px Manrope, Inter, Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6;
    const tx = right ? W * 0.08 : W * 0.3;
    ctx.fillText('PIERSANTI', tx, H * 0.6, W * 0.62);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#6fb3ff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(tx, H * 0.76);
    ctx.lineTo(tx + W * 0.6, H * 0.7);
    ctx.stroke();
    ctx.restore();
  }
  panelTex = new THREE.CanvasTexture(c);
  panelTex.colorSpace = THREE.SRGBColorSpace;
  panelTex.anisotropy = 8;
  return panelTex;
}

const modelTex = new Map<string, THREE.CanvasTexture>();
/** Calco del modelo (p. ej. "DF2140"), letras oscuras sobre transparente (proporción 4:1). */
export function modelDecalTexture(text: string): THREE.Texture | null {
  const hit = modelTex.get(text);
  if (hit) return hit;
  const cc = canvas(512, 128);
  if (!cc) return null;
  const [c, ctx] = cc;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#1b1e22';
  ctx.font = `italic 800 ${Math.round(c.height * 0.72)}px Manrope, Inter, Arial, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, c.width / 2, c.height * 0.55, c.width * 0.94);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  modelTex.set(text, t);
  return t;
}
