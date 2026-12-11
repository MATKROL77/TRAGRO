import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [glb, png, filt] = process.argv.slice(2);
const doc = await io.read(glb);
const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh();
  if (!m || !n.getName().includes(filt)) continue;
  for (const p of m.listPrimitives()) {
    const uv = p.getAttribute('TEXCOORD_1');
    if (!uv) { console.log(n.getName(), 'sin UV1'); continue; }
    const acc = [0, 0, 0, 0]; let k = 0;
    const el = []; 
    for (let i = 0; i < uv.getCount(); i++) {
      uv.getElement(i, el);
      const x = Math.min(info.width - 1, Math.max(0, Math.floor(el[0] * info.width)));
      const y = Math.min(info.height - 1, Math.max(0, Math.floor(el[1] * info.height)));
      const o = (y * info.width + x) * info.channels;
      for (let c = 0; c < 4; c++) acc[c] += data[o + Math.min(c, info.channels - 1)];
      k++;
    }
    console.log(n.getName(), p.getMaterial()?.getName(), 'RGBA medio', acc.map((v) => Math.round(v / k)).join(','), `(${k} v)`);
  }
}
