// Tipos de "See it in action": descarga por empuje en dos etapas. Sin three: los usa la interfaz sin cargar el 3D.

export type ActionState = 'idle' | 'playing' | 'done';
/** Etapas: abre el portón, etapa 1 (piso + pared hasta la mitad), etapa 2 (pared hasta el fondo), vuelve todo. */
export type ActionPhase = 'idle' | 'opening' | 'stage1' | 'stage2' | 'returning' | 'done';

export interface ActionEvent {
  state: ActionState;
  phase: ActionPhase;
  /** Volumen de la carga (m³): el del modelo, con o sin suplementos. */
  volumeM3: number;
  /** true si se saltó al estado final (prefers-reduced-motion). */
  reduced: boolean;
  /** Texto de la etapa para la unidad trasera elegida, ya resuelto (ui.action.units.<unidad>.<etapa>). */
  caption?: string;
  /** Hasta 3 datos publicados de esa unidad (ui.action.facts.<unidad>). */
  facts?: string[];
}

export interface ActionApi {
  readonly state: ActionState;
  readonly phase: ActionPhase;
  /** Duración total de la secuencia (s). */
  readonly duration: number;
  /** Tiempo actual (s). */
  readonly time: number;
  play(): void;
  stop(): void;
  toggle(): void;
  /** Para pruebas: lleva la secuencia a un instante y la deja en pausa ahí. */
  seek(t: number): void;
}
