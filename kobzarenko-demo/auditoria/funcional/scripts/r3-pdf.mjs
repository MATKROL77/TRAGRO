// Ronda 3 · Utilidades de PDF: texto, anotaciones de link y miniatura.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { RES, CAP } from './r3-lib.mjs';
export const PDFDIR = path.join(RES, 'pdf'); fs.mkdirSync(PDFDIR, { recursive: true });
export async function pdfFrom(page, buttonSel, name) {
  const dlp = page.waitForEvent('download', { timeout: 90000 }).catch(() => null);
  await page.click(buttonSel);
  const dl = await dlp; if (!dl) return null;
  const fp = path.join(PDFDIR, name + '.pdf'); await dl.saveAs(fp);
  const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8' }); } catch (e) { return 'ERR ' + e; } };
  const text = run('pdftotext', ['-layout', fp, '-']);
  const raw = run('pdftotext', ['-raw', fp, '-']);
  const info = run('pdfinfo', [fp]);
  const py = `
import sys, json
from pypdf import PdfReader
r = PdfReader(sys.argv[1]); out = []
for i, p in enumerate(r.pages):
    mb = [float(x) for x in p.mediabox]
    for a in (p.get('/Annots') or []):
        a = a.get_object()
        A = a.get('/A')
        if A is not None:
            A = A.get_object()
            if '/URI' in A: out.append({'page': i + 1, 'uri': str(A['/URI']), 'rect': [float(x) for x in a['/Rect']], 'media': mb})
print(json.dumps(out))
`;
  let annots = []; try { annots = JSON.parse(execFileSync('python3', ['-I', '-c', py, fp], { encoding: 'utf8' })); } catch (e) { annots = [{ err: String(e).slice(0, 200) }]; }
  // posición del texto del link con bbox
  const bbox = run('pdftotext', ['-bbox', fp, '-']);
  try { execFileSync('pdftoppm', ['-png', '-r', '70', fp, path.join(CAP, 'pdf-' + name)]); } catch {}
  return { fp, suggested: dl.suggestedFilename(), size: fs.statSync(fp).size, text, raw, info, annots, bbox };
}
/** Links impresos en el texto del PDF (une cortes de renglón dentro de un link). */
export function printedLinks(raw) {
  const out = []; const lines = raw.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/https?:\/\/\S+/);
    if (!m) continue;
    let s = m[0]; let j = i + 1;
    // sigue en el renglón siguiente si el renglón terminó en el link y el siguiente parece continuación (sin espacios, con = o &)
    while (lines[i].trim().endsWith(s.slice(-10)) && j < lines.length && /^[\w%&=.\-_~/?#+]+$/.test(lines[j].trim()) && /[&=]/.test(lines[j])) { s += lines[j].trim(); i = j; j++; }
    out.push(s);
  }
  return out;
}
