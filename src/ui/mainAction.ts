import { useStore } from '@/state/store';

/**
 * "Ver en acción" / "Volver a cerrar" fuera de la ruta. En el predio (Exterior) la tolva hace la
 * descarga completa: abre las compuertas y enrolla la lona; al volver a cerrar corta el chorro,
 * cierra las compuertas y desenrolla la lona.
 */
export function toggleMainAction(): void {
  const st = useStore.getState();
  const on = (st.anim.accion ?? 0) <= 0.5;
  st.setAnim('accion', on ? 1 : 0);
  if (st.config.tipo === 'tolva' && st.ui.env === 'exterior') st.setAnim('lona', on ? 1 : 0);
}
