/** Estado compartido (no React) del video de la configuración: lo lee el controlador dentro del lienzo 3D. */
export interface VideoCaption {
  kind: 'intro' | 'step' | 'outro';
  title: string;
  sub?: string;
  list?: string[];
  /** número de paso (1…n) y total, para la etiqueta "Opcional 2 de 4" */
  step?: number;
  total?: number;
  t0: number;
}

export const videoState = {
  /** hay un video en preparación o grabación (bloquea calidad automática, giro por inactividad, etc.) */
  active: false,
  /** se están copiando cuadros al lienzo de salida */
  recording: false,
  caption: null as VideoCaption | null,
  /** lienzo de salida (cuadrado) del que sale el stream */
  out: null as HTMLCanvasElement | null,
  size: 1080,
};
