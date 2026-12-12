import type * as THREE from 'three';

/**
 * Como `renderer.compileAsync`, pero tolera que un material se descarte mientras se espera la compilación
 * (p. ej. el modelo se reconstruye por un cambio rápido de opción): three consulta `currentProgram.isReady()`
 * en un setTimeout y, si el material ya no tiene programa, tira un error no capturado.
 */
export function safeCompileAsync(gl: THREE.WebGLRenderer, obj: THREE.Object3D, cam: THREE.Camera, target: THREE.Object3D | null = null): Promise<void> {
  let materials: Set<THREE.Material>;
  try {
    materials = gl.compile(obj, cam, target as THREE.Scene | null) as unknown as Set<THREE.Material>;
  } catch {
    return Promise.resolve();
  }
  const props = (gl as unknown as { properties: { get(m: THREE.Material): { currentProgram?: { isReady?: () => boolean } } } }).properties;
  const t0 = performance.now();
  return new Promise((resolve) => {
    const check = () => {
      try {
        materials.forEach((m) => {
          const p = props.get(m)?.currentProgram;
          // sin programa (material descartado) o listo: se saca de la lista
          if (!p || !p.isReady || p.isReady()) materials.delete(m);
        });
      } catch {
        materials.clear();
      }
      // tope de 20 s por si un driver nunca informa "listo"
      if (materials.size === 0 || performance.now() - t0 > 20000) resolve();
      else setTimeout(check, 10);
    };
    check();
  });
}
