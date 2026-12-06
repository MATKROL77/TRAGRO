// "See it in action": contrato entre la secuencia 3D (action.ts) y la interfaz (barra, aviso, gancho de pruebas).
// Solo tipos: la interfaz lo importa sin arrastrar el chunk 3D.

/** idle: nada en escena · playing: secuencia en curso · done: terminó y el montón queda en la caja. */
export type ActionState = 'idle' | 'playing' | 'done';

/** Etapas de la carga, en orden. */
export type ActionPhase = 'idle' | 'batching' | 'mixing' | 'conveying' | 'discharging' | 'finishing' | 'done';

export interface ActionEvent {
  state: ActionState;
  phase: ActionPhase;
  /** Volumen de la amasada en m³ (capacidad neta del mezclador del modelo elegido). */
  volumeM3: number;
  /** true si se saltó la animación por prefers-reduced-motion (estado final directo). */
  reduced: boolean;
}

/** Lo que la interfaz y las pruebas pueden pedirle a la secuencia. */
export interface ActionApi {
  readonly state: ActionState;
  readonly phase: ActionPhase;
  /** Duración total de la animación en segundos (ilustrativa). */
  readonly duration: number;
  /** Tiempo actual de la secuencia en segundos. */
  readonly time: number;
  play(): void;
  /** Corta la secuencia (o quita el montón si ya terminó) y deja la escena limpia. */
  stop(): void;
  /** play() si está en reposo o terminada; stop() si está corriendo. */
  toggle(): void;
  /** Para pruebas y capturas: congela la secuencia en el segundo t (0…duration). */
  seek(t: number): void;
}
