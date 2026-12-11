/**
 * Laboratorio del lote de trigo (lab/wheat.html): cielo HDR, suelo de la escena Campo, el `WheatField` y dos
 * cajas grises haciendo de cabezal y cosechadora. `window.lab = { look, set, go }` para las capturas.
 * Con ?ktx2=0 las texturas del suelo se cargan en WebP.
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { WheatField, type WheatParams } from '../three/wheatField';
import { createGroundMaterial } from '../three/ground';
import { initTextures } from '../render-kit/textures';

const SKY_ROT_Y = 3.02;
const SKY_HORIZON = '#c6ced8';
const SUN_TEX = new THREE.Vector3(0.553, 0.743, 0.377);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
initTextures(renderer);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(SKY_HORIZON, 0.0042);
scene.backgroundRotation.set(0, SKY_ROT_Y, 0);
scene.environmentRotation.set(0, SKY_ROT_Y, 0);
scene.environmentIntensity = 0.7;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(-3, 3, -6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.8, 6);
controls.update();

let envReady = false;
new RGBELoader().load(`${import.meta.env.BASE_URL}hdri/sky.hdr`, (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = hdr;
  scene.environment = hdr;
  envReady = true;
});

scene.add(new THREE.HemisphereLight('#cfe0f2', '#7a6a50', 0.22));
const sunDir = SUN_TEX.clone().applyEuler(new THREE.Euler(0, SKY_ROT_Y, 0));
const sun = new THREE.DirectionalLight('#fff0db', 3.4);
sun.position.copy(sunDir).multiplyScalar(24);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const ground = createGroundMaterial({ straw: 0.95 });
const plane = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), ground.material);
plane.rotation.x = -Math.PI / 2;
plane.receiveShadow = true;
scene.add(plane);

const params: WheatParams = { cutWidth: 9.07, cutZ: 2.6, extraLeft: 8, extraRight: 10, density: 1, crop: 'wheat' };
const field = new WheatField(params);
scene.add(field.group);

const grey = new THREE.MeshStandardMaterial({ color: '#8d9196', roughness: 0.6, metalness: 0.2 });
const header = new THREE.Mesh(new THREE.BoxGeometry(1, 1.1, 2.8), grey);
const combine = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.8, 8), grey);
header.castShadow = combine.castShadow = true;
header.receiveShadow = combine.receiveShadow = true;
combine.position.set(0, 1.9, -4);
scene.add(header, combine);
function placeBoxes() {
  header.scale.x = params.cutWidth;
  header.position.set(0, 0.55, 1.4);
}
placeBoxes();

let distance = 0;
let speed = 0;
const hud = document.getElementById('hud')!;
function setHud() {
  const s = field.stats();
  hud.textContent = `${params.crop} · ancho ${params.cutWidth} m · densidad ${params.density} · ${s.triangles.toLocaleString('es-AR')} triángulos · ${s.drawCalls} llamadas · ${s.tufts} matas · d = ${distance.toFixed(1)} m`;
}

const lab = {
  look(pos: [number, number, number], target: [number, number, number]) {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
  },
  set(p: Partial<WheatParams>) {
    Object.assign(params, p);
    field.setParams(params);
    placeBoxes();
    setHud();
  },
  go(d: number) {
    distance = d;
    field.update(d);
    ground.uniforms.uOffset.value = d;
    setHud();
  },
  drive(v: number) {
    speed = v;
  },
  ready: () => envReady,
  stats: () => field.stats(),
  field,
  scene,
  renderer,
};
(window as unknown as { lab: typeof lab }).lab = lab;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (speed) lab.go(distance + speed * dt);
  renderer.render(scene, camera);
});
lab.go(0);
