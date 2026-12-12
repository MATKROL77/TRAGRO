import { useStore } from './store';
import { parseShareUrl, liveUrl, LANGS, decodeConfig, encodeConfig } from '../domain/url';
import { FAMILIES, SLUGS, createDefaultConfig } from '../domain/catalog';
import { FAMILY_KEY } from '../boot/family';
import type { Configuration } from '../domain/types';
import { loadLang } from '../i18n';
import type { Lang } from '../domain/types';
import brand from '../config/brand.json';

function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function browserLang(): Lang | null {
  const enabled = brand.languages as Lang[];
  for (const l of navigator.languages ?? [navigator.language]) {
    const low = l.toLowerCase();
    if (low.startsWith('es')) return 'es-AR';
    if (low.startsWith('pt')) return 'pt-BR';
    if (low.startsWith('ru')) return 'ru';
    if (low.startsWith('en')) return 'en';
  }
  return enabled.includes('es-AR') ? 'es-AR' : null;
}

/** Lee la URL (config compartida, idioma, unidades, modo feria/embebido) antes del primer render. */
export async function bootstrap() {
  const st = useStore.getState();
  const url = new URL(window.location.href);
  const modo = url.searchParams.get('modo') ?? url.searchParams.get('mode');
  const embed = url.pathname.replace(/\/$/, '').endsWith('/embed') || url.searchParams.has('embed');
  const feria = modo === 'feria' || modo === 'fair';
  let shared = parseShareUrl(window.location.href);
  const hasCfg = url.searchParams.has('cfg');
  const askedFamily = SLUGS[(url.searchParams.get('maquina') ?? url.searchParams.get('machine') ?? '').toLowerCase()];
  if (!feria && !embed) {
    // la configuración guardada de cada máquina (una por máquina, no una sola global)
    const saved: Record<string, Configuration> = {};
    for (const f of FAMILIES) {
      const c = readCfg(f);
      if (c) saved[f] = c;
    }
    savedConfigs = saved;
    if (!hasCfg) {
      // sin cfg: ?maquina=X carga la última de esa máquina (o la recomendada); sin nada, la última máquina usada
      const last = readLast();
      if (last && !askedFamily) shared = { ...parseShareUrl(last), ...(shared.lang ? { lang: shared.lang } : {}), ...(shared.units ? { units: shared.units } : {}) };
      else if (last) {
        const l = parseShareUrl(last);
        shared = { ...shared, lang: shared.lang ?? l.lang, units: shared.units ?? l.units };
      }
      const fam = askedFamily ?? readFamily() ?? shared.config?.family;
      if (fam && saved[fam]) shared.config = saved[fam];
      if (shared.config && encodeConfig(shared.config) !== encodeConfig(createDefaultConfig(shared.config.family))) restored = true;
    }
  }
  if (shared.config) st.loadConfig(shared.config);
  if (restored) useStore.setState({ restored: true });
  // después de cargar (loadConfig guarda la máquina anterior): las guardadas mandan
  useStore.setState((s) => ({ configsByFamily: { ...s.configsByFamily, ...savedConfigs } }));
  if (shared.units) st.setUnits(shared.units);
  st.setMode({ feria, embed });
  st.setWebgl(detectWebGL());
  const q = url.searchParams.get('q');
  if (q === 'low' || q === 'medium' || q === 'high') {
    st.setQuality(q);
    st.setQualityInfo({ auto: false });
  }
  const lang: Lang | null = shared.lang ?? null;
  // Español (Argentina) por defecto; el idioma se elige en el selector o con ?lang=
  if (lang && (LANGS as string[]).includes(lang) && lang !== 'es-AR') {
    try {
      await loadLang(lang);
      st.setLang(lang);
    } catch {
      /* se queda en es-AR */
    }
  }
  document.documentElement.lang = useStore.getState().lang;
  if (!feria) persistState();
}

let savedConfigs: Record<string, Configuration> = {};
let restored = false;

/** Empezar de nuevo: vuelve a la configuración de fábrica y borra lo guardado en este navegador. */
export function forgetSaved() {
  try {
    for (const f of FAMILIES) localStorage.removeItem(CFG_KEY(f));
    localStorage.removeItem(LAST_KEY);
  } catch {
    /* sin almacenamiento */
  }
}
const LAST_KEY = 'piersanti:last';
const CFG_KEY = (family: string) => `piersanti:cfg:${family}`;

function readCfg(family: string): Configuration | null {
  try {
    const code = localStorage.getItem(CFG_KEY(family));
    const c = code ? decodeConfig(code) : null;
    return c && c.family === family ? c : null;
  } catch {
    return null;
  }
}

function readFamily(): string | null {
  try {
    const f = localStorage.getItem(FAMILY_KEY);
    return f && (FAMILIES as string[]).includes(f) ? f : null;
  } catch {
    return null;
  }
}

function readLast(): string | null {
  try {
    const v = localStorage.getItem(LAST_KEY);
    if (!v) return null;
    new URL(v); // basura guardada (F-010): se descarta sin errores
    return v;
  } catch {
    try {
      localStorage.removeItem(LAST_KEY);
    } catch {
      /* sin almacenamiento */
    }
    return null;
  }
}

/** Mantiene la configuración en la URL (replaceState) y en localStorage mientras se configura. */
function persistState() {
  let timer = 0;
  let prev = useStore.getState();
  useStore.subscribe((s) => {
    if (s.config === prev.config && s.lang === prev.lang && s.units === prev.units) return;
    prev = s;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const href = liveUrl(window.location.href, { config: s.config, lang: s.lang, units: s.units });
      try {
        history.replaceState(history.state, '', href);
      } catch {
        /* algunos embebidos no permiten replaceState */
      }
      try {
        localStorage.setItem(LAST_KEY, href);
        localStorage.setItem(CFG_KEY(s.config.family), encodeConfig(s.config));
        localStorage.setItem(FAMILY_KEY, s.config.family);
      } catch {
        /* navegación privada */
      }
    }, 250);
  });
}
