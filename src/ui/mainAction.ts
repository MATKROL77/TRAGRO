import type { Config } from '@/core/types';
import { useStore } from '@/state/store';
import { requestVehicle } from '@/three/vehicleBus';

/**
 * "Ver en acción" / "Volver a cerrar" fuera de la ruta. En el predio (Exterior) la tolva hace la
 * descarga completa: abre las compuertas y enrolla la lona; al volver a cerrar corta el chorro,
 * cierra las compuertas y desenrolla la lona.
 */
export function toggleMainAction(): void {
  const st = useStore.getState();
  if (st.ui.env === 'ruta' && !actionAllowedInRoute(st.config)) {
    notifyMastBlocked(false);
    return;
  }
  // En la ruta la acción pasa por la máquina de estados (frenar → abrir), sin manejar.
  if (st.ui.env === 'ruta') {
    if (st.ui.manejar) st.setUi({ manejar: false });
    requestVehicle('accion');
    return;
  }
  const on = (st.anim.accion ?? 0) <= 0.5;
  st.setAnim('accion', on ? 1 : 0);
  if (st.config.tipo === 'tolva' && st.ui.env === 'exterior') st.setAnim('lona', on ? 1 : 0);
}

/** La perforadora no levanta el mástil en la ruta (no se puede circular ni detenerse así en la banquina). */
export function actionAllowedInRoute(cfg: Config): boolean {
  return !(cfg.tipo === 'equipo' && (cfg.sel.equipoTipo ?? 'perforadora') === 'perforadora');
}

const MAST_BLOCKED = {
  es: 'En la ruta no se puede levantar el mástil: probalo en el estudio o en el predio.',
  pt: 'Na estrada não é possível levantar o mastro: experimente no estúdio ou no pátio.',
  en: 'The mast cannot be raised on the road: try it in the studio or the yard.',
  ru: 'На дороге мачту поднимать нельзя: попробуйте в студии или на площадке.',
};
const MAST_LOWERED = {
  es: 'Bajamos el mástil: no se puede circular con el mástil levantado.',
  pt: 'Baixamos o mastro: não é possível circular com o mastro levantado.',
  en: 'We lowered the mast: you cannot drive with the mast raised.',
  ru: 'Мачта опущена: ездить с поднятой мачтой нельзя.',
};

/** Aviso de mástil bloqueado en la ruta (o bajado automáticamente al entrar a la ruta). */
export function notifyMastBlocked(lowered: boolean): void {
  const id = lowered ? 'mastil-bajado' : 'mastil-ruta';
  useStore.setState((s) => ({ notices: [...s.notices.filter((n) => n.id !== id), { id, key: Date.now(), text: lowered ? MAST_LOWERED : MAST_BLOCKED }].slice(-3) }));
}
