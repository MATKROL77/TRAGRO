/**
 * Laboratorio del draper DF2100: escena mínima de three (luz + RoomEnvironment + piso gris) para mirar y
 * capturar la pieza sin el resto de la app. `window.lab = { look, set, work, crop, pose, stats, detail }`.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getMaterials, setMachineColors } from '../three/materials';
import { setDetail } from '../machines/seeder/parts';
import { DraperModel } from '../machines/draper/DraperModel';
import type { Configuration } from '../domain/types';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eef0f1');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.05, 200);
camera.position.set(-9, 5, 10);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.6, 1.2);

const sun = new THREE.DirectionalLight('#ffffff', 2.4);
sun.position.set(-6, 14, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera as THREE.OrthographicCamera;
sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 60;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(new THREE.HemisphereLight('#ffffff', '#8d9093', 0.35));

const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#e4e6e7', roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const mats = getMaterials();
setMachineColors('#9A9E9F', '#F2C230');

let cfg: Configuration = {
  family: 'draper',
  model: 'df2140',
  rows: 0,
  spacingCm: 0,
  selections: {},
  colors: { main: '#9A9E9F', accent: '#F2C230', mainRal: '', accentRal: '' },
  text: '',
};
let model: DraperModel | null = null;
let poseT = 0;
let detail = 1;

function build() {
  model?.dispose();
  setDetail(detail);
  try {
    model = new DraperModel(cfg, mats);
  } finally {
    setDetail(1);
  }
  scene.add(model.root);
  model.applyPose(poseT, true);
  model.state.poseT = poseT;
}
build();

const info = document.getElementById('info')!;
const clock = new THREE.Clock();
const dist = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  if (model) model.update(dt, poseT, dist, 1 / 3.5);
  controls.update();
  renderer.render(scene, camera);
  info.textContent = `${cfg.model} · tris ${renderer.info.render.triangles.toLocaleString()} · calls ${renderer.info.render.calls}`;
  requestAnimationFrame(frame);
}
frame();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function stats() {
  let tris = 0;
  let calls = 0;
  model?.root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry;
    const n = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3;
    const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
    tris += n * inst;
    calls++;
  });
  return { tris: Math.round(tris), calls };
}

declare global {
  interface Window {
    lab: Record<string, unknown>;
  }
}
window.lab = {
  look(pos: [number, number, number], target: [number, number, number], fov?: number) {
    camera.position.set(...pos);
    controls.target.set(...target);
    if (fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    controls.update();
  },
  set(c: Partial<Configuration> & { selections?: Record<string, string> }) {
    cfg = { ...cfg, ...c, selections: { ...cfg.selections, ...(c.selections ?? {}) } };
    build();
  },
  detail(d: number) {
    detail = d;
    build();
  },
  work(on: boolean, speed = 1) {
    model?.setWorking(on, speed);
  },
  crop(on: boolean) {
    model?.setCropFlow(on);
  },
  pose(t: number) {
    poseT = t;
    if (model) {
      model.state.poseT = t;
      model.applyPose(t, true);
    }
  },
  anchor(name: string) {
    const a = model?.anchors[name];
    if (!a) return null;
    const p = a.getWorldPosition(new THREE.Vector3());
    const t = a.userData.target as THREE.Vector3 | undefined;
    return { pos: p.toArray(), target: t ? t.toArray() : null };
  },
  stats,
  renderStats: () => ({ tris: renderer.info.render.triangles, calls: renderer.info.render.calls }),
};
