import { create } from 'zustand';

/**
 * Fase de la primera carga: `visible` (primer cuadro con la máquina) e `interactive` (hilo libre después).
 * Lo caro que no cambia la imagen de entrada (AO, bloom, sombra de contacto) se monta recién en `interactive`.
 */
export const useLoadPhase = create<{ visible: boolean; interactive: boolean }>(() => ({ visible: false, interactive: false }));
