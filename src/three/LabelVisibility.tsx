import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../state/store';
import { refineState } from '../render-kit/refine';
import { captureState } from './capture';

/**
 * Oculta hotspots y etiquetas 3D (clase `labels-off` en <body>) mientras:
 *  - se refina o se muestra la imagen refinada y el puntero lleva 1 s quieto,
 *  - hay una captura en curso (vistas del Resumen y del PDF),
 *  - el Resumen está abierto.
 */
export function LabelVisibility() {
  const lastPointer = useRef(0);
  const off = useRef(false);
  useEffect(() => {
    const onMove = () => (lastPointer.current = performance.now());
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      document.body.classList.remove('labels-off');
    };
  }, []);
  useFrame(() => {
    const st = useStore.getState();
    const refined = refineState.active && refineState.samples > 1 && performance.now() - lastPointer.current > 1000;
    const v = captureState.busy || captureState.lock || st.modal === 'summary' || st.recording || refined;
    if (v !== off.current) {
      off.current = v;
      document.body.classList.toggle('labels-off', v);
    }
  });
  // el refinado puede terminar sin pedir cuadros: revisar también fuera del bucle de render
  useEffect(() => {
    const id = window.setInterval(() => {
      const st = useStore.getState();
      const refined = refineState.active && refineState.samples > 1 && performance.now() - lastPointer.current > 1000;
      const v = captureState.busy || captureState.lock || st.modal === 'summary' || st.recording || refined;
      if (v !== off.current) {
        off.current = v;
        document.body.classList.toggle('labels-off', v);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
