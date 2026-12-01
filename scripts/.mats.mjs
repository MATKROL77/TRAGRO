import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [file, filt] = process.argv.slice(2);
const doc = await io.read(file);
const out = {};
for (const n of doc.getRoot().listNodes()) {
  const m = n.getMesh();
  if (!m) continue;
  if (filt && !n.getName().includes(filt)) continue;
  const mats = m.listPrimitives().map((p) => p.getMaterial()?.getName());
  out[n.getName()] = mats.join(',');
}
console.log(JSON.stringify(out, null, 0));
