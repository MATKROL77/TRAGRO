import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
async function per(glb, png) {
  const doc = await io.read(glb);
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const r = {};
  const p = [[0,0,0],[0,0,0],[0,0,0]], t = [[0,0],[0,0],[0,0]];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const key = node.getName().replace(/__LOD\d/, '');
    const acc = r[key] ??= [0,0,0,0,0];
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_1'), idx = prim.getIndices();
      if (!uv) continue;
      const n = idx ? idx.getCount() : pos.getCount();
      for (let i = 0; i + 2 < n; i += 3) {
        for (let k = 0; k < 3; k++) { const v = idx ? idx.getScalar(i+k) : i+k; pos.getElement(v, p[k]); uv.getElement(v, t[k]); }
        const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],az=p[1][2]-p[0][2],bx=p[2][0]-p[0][0],by=p[2][1]-p[0][1],bz=p[2][2]-p[0][2];
        const a = 0.5*Math.hypot(ay*bz-az*by, az*bx-ax*bz, ax*by-ay*bx); if (!(a>0)) continue;
        // muestreo en 4 puntos interiores
        for (const [w0,w1] of [[1/3,1/3],[0.6,0.2],[0.2,0.6],[0.2,0.2]]) {
          const u = t[0][0]*w0+t[1][0]*w1+t[2][0]*(1-w0-w1), w = t[0][1]*w0+t[1][1]*w1+t[2][1]*(1-w0-w1);
          const x = Math.min(info.width-1, Math.max(0, Math.floor(u*info.width))), y = Math.min(info.height-1, Math.max(0, Math.floor(w*info.height)));
          for (let c = 0; c < 4; c++) acc[c] += data[(y*info.width+x)*info.channels+c]/255*a/4;
        }
        acc[4] += a;
      }
    }
  }
  return r;
}
const d = "/tmp/claude-0/gen/rawtest"; const X = process.argv[2];
const a = await per(`${d}/tanks.lod0.glb`, `${d}/tanks.lod0.mask.png`), b = await per(`${d}/tanks.lod2.glb`, `${X ?? d + "/tanks.lod2.mask.png"}`);
const rows = Object.keys(a).map(k => [k, a[k][4], a[k].slice(0,4).map(v=>v/a[k][4]), b[k] ? b[k].slice(0,4).map(v=>v/b[k][4]) : null]).sort((x,y)=>y[1]-x[1]).slice(0,10);
for (const [k, ar, x, y] of rows) console.log(k.padEnd(34), ar.toFixed(2), x.map(v=>v.toFixed(2)).join(' '), '|', y?.map(v=>v.toFixed(2)).join(' '));
