// Genera src/config/fibo-collect-config.json = docs/fibo/fibo-collect-config.json + src/config/demo-additions.json.
// docs/fibo es de solo lectura: toda corrección o agregado del demo va en demo-additions.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const original = JSON.parse(readFileSync(resolve(here, '../../docs/fibo/fibo-collect-config.json'), 'utf8'));
const additions = JSON.parse(readFileSync(resolve(here, '../src/config/demo-additions.json'), 'utf8'));

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  if (!isObj(a) || !isObj(b)) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? merge(a[k], v) : v;
  return out;
}
const merged = merge(original, additions);
writeFileSync(resolve(here, '../src/config/fibo-collect-config.json'), JSON.stringify(merged, null, 2) + '\n');
console.log('Config sincronizada.');
