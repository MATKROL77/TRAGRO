// Íconos SVG de trazo fino (24×24, currentColor). Sin dependencias.
const P: Record<string, string> = {
  camera: '<path d="M4 8h3l1.6-2h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  chevronUp: '<path d="M6 15l6-6 6 6"/>',
  chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
  chevronRight: '<path d="M9 6l6 6-6 6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 2.5-2.5L20 18"/>',
  fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  compare: '<rect x="3.5" y="5" width="7" height="14" rx="1.5"/><rect x="13.5" y="5" width="7" height="14" rx="1.5"/>',
  ruler: '<path d="M3.5 16.5L16.5 3.5l4 4-13 13z"/><path d="M7 13l1.6 1.6M9.6 10.4l1.6 1.6M12.2 7.8l1.6 1.6M14.8 5.2l1.6 1.6"/>',
  truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
  share: '<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  tag: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7 7a1 1 0 0 1 0 1.4l-8.1 8.1a1 1 0 0 1-1.4 0l-7-7a1 1 0 0 1-.3-.7z"/><circle cx="8" cy="8" r="1.3"/>',
  tagOff: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7 7a1 1 0 0 1 0 1.4l-8.1 8.1a1 1 0 0 1-1.4 0l-7-7a1 1 0 0 1-.3-.7z"/><path d="M3 21L21 3"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 14h.01M18 14h.01M9 14h6"/>',
  shield: '<path d="M12 3l7.5 2.8v5.4c0 4.6-3 8.1-7.5 9.8-4.5-1.7-7.5-5.2-7.5-9.8V5.8z"/><path d="M9 12l2.2 2.2L15.2 10"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  film: '<rect x="3.5" y="5.5" width="12" height="13" rx="2"/><path d="M15.5 10.5l5-3v9l-5-3z"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
  undo: '<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2"/>',
  // Modelos por cantidad de ejes (silueta lineal del semirremolque)
  axles2: '<path d="M14 3.5h45v6.5H14z"/><path d="M14 10H4.5"/><path d="M4.5 10v3"/><circle cx="42" cy="12" r="2.6"/><circle cx="49" cy="12" r="2.6"/>',
  axles3: '<path d="M14 3.5h45v6.5H14z"/><path d="M14 10H4.5"/><path d="M4.5 10v3"/><circle cx="38" cy="12" r="2.6"/><circle cx="45" cy="12" r="2.6"/><circle cx="52" cy="12" r="2.6"/>',
  axles4: '<path d="M14 3.5h45v6.5H14z"/><path d="M14 10H4.5"/><path d="M4.5 10v3"/><circle cx="34" cy="12" r="2.6"/><circle cx="41" cy="12" r="2.6"/><circle cx="48" cy="12" r="2.6"/><circle cx="55" cy="12" r="2.6"/>',
  spot: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.8" fill="currentColor" stroke="none"/>',
  tractor: '<path d="M4 15V9h6l1.5-4H16v6"/><path d="M16 11h3.5a1.5 1.5 0 0 1 1.5 1.5V15"/><circle cx="8" cy="16" r="3.4"/><circle cx="18.5" cy="17.2" r="2.2"/>',
};

export function icon(name: string, size = 20, cls = ''): string {
  const fam = name.startsWith('axles');
  const vb = fam ? '0 0 64 16' : '0 0 24 24';
  const w = fam ? size * 4 : size;
  return `<svg class="ico ${cls}" width="${w}" height="${size}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="${fam ? 1.3 : 1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] ?? ''}</svg>`;
}

/** Tilde animado (el trazo se dibuja al marcar). */
export const CHECK_SVG = '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M5 10.5l3.2 3.2L15 7" /></svg>';
