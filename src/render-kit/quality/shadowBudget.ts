/**
 * Presupuesto de sombras: en niveles bajos solo proyectan sombra las piezas grandes (la pasada
 * de sombra dibuja de nuevo cada objeto que la proyecta: menos llamadas y triángulos).
 * Guarda el valor original en userData y lo restituye con `minSize = 0`.
 */
import * as THREE from 'three';

const _sphere = new THREE.Sphere();
const _scale = new THREE.Vector3();

export function applyShadowBudget(root: THREE.Object3D, minSize: number): void {
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.userData.castShadow0 === undefined) m.userData.castShadow0 = m.castShadow;
    const orig = m.userData.castShadow0 as boolean;
    if (!orig || minSize <= 0) {
      m.castShadow = orig;
      return;
    }
    const g = m.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    _sphere.copy(g.boundingSphere!);
    m.getWorldScale(_scale);
    const r = _sphere.radius * Math.max(_scale.x, _scale.y, _scale.z);
    // Instancias (ruedas): cuenta el tamaño de una sola.
    m.castShadow = r * 2 >= minSize || (m as unknown as THREE.InstancedMesh).isInstancedMesh === true && r * 2 >= minSize * 0.6;
  });
}
