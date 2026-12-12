/**
 * Laboratorio de la cosechadora genérica: escena mínima (luz + RoomEnvironment + piso gris) para mirar y capturar.
 * `npx vite --port 5182` → http://localhost:5182/lab/combine.html
 * window.lab = { look(pos, target), set(spec), height(y), mask(id), throat(on), drive(dist, working), stats(), box() }
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { getMaterials, setMachineColors } from '../three/materials';
import { CombineModel, type CombineSpec, type MaskId } from '../machines/draper/Combine';

type XYZ = [number, number, number];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
// misma luz que el Estudio del configurador (StudioScene.tsx): AgX, HDR studio.hdr ×0,6 girado 60°, clave cálida,
// relleno frío y contorno desde atrás
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f7f6f5');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;
scene.environmentRotation.set(0, Math.PI / 3, 0);
new RGBELoader().load('/hdri/studio.hdr', (t) => {
  t.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(t).texture;
  t.dispose();
  envReady = true;
});
let envReady = false;

const sun = new THREE.DirectionalLight('#fff7ee', 3.4);
sun.position.set(-8.5, 12, 8.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -11;
sun.shadow.camera.right = 11;
sun.shadow.camera.top = 11;
sun.shadow.camera.bottom = -11;
sun.shadow.camera.far = 50;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.target.position.set(0, 0, -4);
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#ffffff', '#b9b5ad', 0.16));
const fill = new THREE.DirectionalLight('#dfe8ff', 0.32);
fill.position.set(9, 4, 5);
const rim = new THREE.DirectionalLight('#f2f6ff', 1.15);
rim.position.set(3, 7, -11);
scene.add(fill, rim);

const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#e9e7e4', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 200);
camera.position.set(9, 5, 6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.8, -4);
controls.update();

const mats = getMaterials();
// el cabezal (y la máscara, que usa paintMain) es gris claro con cardanes amarillos
setMachineColors('#c4c7c9', '#f0bc00');
let spec: CombineSpec = { cls: 7, feederWidth: 1.4, mask: 'deere', paint: '#d4d7d9' };
let model: CombineModel | null = null;
let distance = 0;
let detail = 1;
let working = false;

// "preembocador" del cabezal: caja gris de 1,45 × 0,62 en z > 0 delante de la máscara
const throatMat = new THREE.MeshStandardMaterial({ color: '#b9bdc0', roughness: 0.5, metalness: 0.3 });
const throat = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.62, 0.7), throatMat);
throat.castShadow = true;
throat.visible = false;
scene.add(throat);

function rebuild() {
  const y = model?.getCouplingHeight();
  model?.dispose();
  model = new CombineModel(spec, mats, detail);
  scene.add(model.root, model.mask);
  if (y !== undefined) model.setCouplingHeight(y);
  placeThroat();
  info();
}
function placeThroat() {
  if (!model) return;
  throat.position.set(0, model.getCouplingHeight(), 0.1 + 0.35);
}
function info() {
  const el = document.getElementById('info');
  if (!el || !model) return;
  const s = model.stats();
  el.textContent = `clase ${spec.cls} · máscara ${spec.mask} · ${s.triangles.toLocaleString('es-AR')} triángulos · ${s.drawCalls} llamadas`;
}

const lab = {
  look(pos: XYZ, target: XYZ) {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
  },
  detail(d: number) {
    detail = d;
    rebuild();
  },
  set(s: Partial<CombineSpec>) {
    spec = { ...spec, ...s };
    rebuild();
  },
  height(y: number) {
    model?.setCouplingHeight(y);
    placeThroat();
  },
  /** separa la cosechadora g metros hacia atrás (como la vista "Detalle del acople" del configurador) */
  gap(g: number) {
    if (!model) return;
    model.setCouplingHeight(model.getCouplingHeight());
    model.root.position.z -= g;
  },
  mask(id: MaskId) {
    spec = { ...spec, mask: id };
    model?.setMask(id);
    info();
  },
  throat(on: boolean) {
    throat.visible = on;
  },
  drive(d: number, w: boolean) {
    distance = d;
    working = w;
  },
  fov(f: number) {
    camera.fov = f;
    camera.updateProjectionMatrix();
  },
  stats: () => model?.stats(),
  box: () => {
    const b = model?.box();
    return b ? { min: b.min.toArray(), max: b.max.toArray() } : null;
  },
  frames: 0,
  envReady: () => envReady,
};
(window as unknown as { lab: typeof lab }).lab = lab;
rebuild();

let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  model?.update(dt, distance, working);
  renderer.render(scene, camera);
  lab.frames++;
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
