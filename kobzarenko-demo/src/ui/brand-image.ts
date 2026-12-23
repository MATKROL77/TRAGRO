// Marca en las imágenes que se llevan: logo rasterizado desde el SVG de la cabecera (sin archivos de imagen en
// el paquete) y franja inferior discreta para "Save image". Chunk diferido: se pide al guardar la imagen o el PDF.

/** Logo SVG → PNG (data URL) con fondo transparente; null si el navegador no puede. */
export async function rasterLogo(svg: string, height = 160): Promise<{ data: string; ratio: number; canvas: HTMLCanvasElement } | null> {
  if (!svg) return null;
  try {
    const vb = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number) ?? [0, 0, 205, 39];
    const ratio = vb[2] / vb[3];
    const src = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const sized = src.replace('<svg', `<svg width="${Math.round(height * ratio)}" height="${height}"`);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.height = height; canvas.width = Math.round(height * ratio);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL('image/png'), ratio, canvas };
  } catch { return null; }
}

/**
 * Captura del visor + franja inferior con el logo y una leyenda (modelo · "Concept demo"; sin precio).
 * La imagen sigue saliendo sin la interfaz. Si algo falla devuelve la captura tal cual.
 */
export async function brandedCapture(src: string, logoSvg: string, caption: string): Promise<string> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    // Imagen totalmente opaca: el render trae algunos píxeles semitransparentes (línea de árboles); se pega sobre el fondo de la escena.
    const g = c.getContext('2d', { alpha: false })!;
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--c-scene-bg').trim() || '#ffffff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0);
    const band = Math.round(Math.max(34, Math.min(84, h * 0.066)));
    const pad = Math.round(band * 0.42);
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.fillRect(0, h - band, w, band);
    const logoH = Math.round(band * 0.46);
    const logo = await rasterLogo(logoSvg, logoH * 2);
    let left = pad;
    if (logo) {
      const lw = Math.round(logoH * logo.ratio);
      g.drawImage(logo.canvas, pad, h - band + (band - logoH) / 2, lw, logoH);
      left += lw + pad;
    }
    const css = getComputedStyle(document.documentElement);
    let size = Math.round(band * 0.3);
    const font = () => { g.font = `600 ${size}px ${css.getPropertyValue('--font') || 'sans-serif'}`; };
    font();
    // en capturas angostas la leyenda se achica hasta entrar al lado del logo
    while (size > 9 && g.measureText(caption).width > w - left - pad) { size--; font(); }
    g.fillStyle = css.getPropertyValue('--c-primary').trim() || '#26281c';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText(caption, w - pad, h - band / 2 + 1);
    return c.toDataURL('image/png');
  } catch { return src; }
}
