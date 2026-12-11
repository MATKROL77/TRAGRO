/**
 * Fundido de pantalla para cambios de modelo (render-kit): copia el cuadro que se acaba de dibujar a un
 * <canvas> 2D superpuesto y lo desvanece en `ms`. Se llama justo después de un render (addAfterEffect), así
 * la copia es válida sin `preserveDrawingBuffer`, y no toca materiales ni compila shaders.
 */
export function snapshotFade(src: HTMLCanvasElement, ms = 300) {
  const parent = src.parentElement;
  if (!parent || !src.width || !src.height) return;
  let c = parent.querySelector('canvas[data-fade]') as HTMLCanvasElement | null;
  if (!c) {
    c = document.createElement('canvas');
    c.dataset.fade = '1';
    c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', opacity: '0' });
    parent.appendChild(c);
  }
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  try {
    ctx.drawImage(src, 0, 0);
  } catch {
    return;
  }
  const el = c;
  el.style.transition = 'none';
  el.style.opacity = '1';
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      el.style.transition = `opacity ${ms}ms ease-out`;
      el.style.opacity = '0';
    }),
  );
}
