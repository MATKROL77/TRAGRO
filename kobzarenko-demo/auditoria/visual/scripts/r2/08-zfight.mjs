// Parpadeo entre caras coplanares: pares de capturas con la cámara movida 2 cm; se mide la diferencia y se guardan los pares.
import { launch, open, set, look, shot, sleep, hideUI, log, sheet, OUT } from './lib.mjs';
import { DEF, genViews, rearViews } from './common.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
const CFGS = [
  ['39-def', { model: 'TZP-39', ...DEF }, true, ['lo45', 'lo135', 'lo225', 'lo315', 'hi90', 'axlesL', 'hitchL', 'gate', 'frontQ', 'tractorL', 'couplingL', 'insideTop']],
  ['27-allon', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader', extensions: true, cover: 'platform', tyres: '850_40_r26_5', steering_axle: true }, false, ['lo45', 'lo225', 'frontTopL', 'frontTopR', 'roofSide', 'axlesL', 'fender', 'rq', 'rcl', 'rtip', 'topDown', 'hitchL']],
  ['46-spreader-guides', { model: 'TZP-46', ...DEF, rear_unit: 'manure_spreader', extensions: true, cover: 'guides', tyres: '650_50_r22_5' }, false, ['lo45', 'lo225', 'topEdgeL', 'topEdgeRearL', 'roofSide', 'axlesL', 'rq', 'rcl', 'rlow', 'hi135']],
  ['22-discs-na-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger', cover: 'guides' }, true, ['lo45', 'lo225', 'rq', 'rcl', 'rtip', 'axlesL', 'tractorFront', 'hi270']],
];
const b = await launch();
try {
  const { page } = await open(b);
  await hideUI(page);
  const rows = [];
  for (const [id, cfg, T, keys] of CFGS) {
    await page.evaluate((T) => window.__kz.view({ show_vehicle: T }), T);
    await set(page, cfg, 2200);
    const plan = await page.evaluate(() => window.__kz.plan());
    const RV = rearViews(plan);
    const V = { ...genViews(plan, T), rq: RV.q3L, rcl: RV.closeL, rtip: RV.tip, rlow: RV.low };
    for (const k of keys) {
      const [p, t] = V[k];
      await look(page, p, t, 900);
      const a = await shot(page, `08-zfight/${id}__${k}__a.png`, { clip: CLIP, type: 'png', quality: undefined });
      const d = [p[0] + 0.012, p[1] + 0.012, p[2] + 0.012];
      await look(page, d, t, 900);
      const bb = await shot(page, `08-zfight/${id}__${k}__b.png`, { clip: CLIP, type: 'png', quality: undefined });
      let ae = -1;
      try { execFileSync('compare', ['-metric', 'AE', '-fuzz', '12%', a, bb, `${OUT}/08-zfight/${id}__${k}__diff.png`], { stdio: 'pipe' }); ae = 0; } catch (e) { ae = parseFloat(String(e.stderr)); }
      rows.push({ id, k, ae, look: [p, t] });
      log('08-zfight/log.jsonl', { id, k, ae, look: [p, t] });
    }
    console.log('done', id);
  }
  rows.sort((x, y) => y.ae - x.ae);
  console.log(rows.map((r) => `${r.id} ${r.k} ${r.ae}`).join('\n'));
} finally { await b.close(); }
