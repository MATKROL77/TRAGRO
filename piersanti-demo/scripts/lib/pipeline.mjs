/**
 * Pasos comunes del generador paramétrico y del importador CAD: atlas de calcomanías desde el spec y
 * compresión + manifest.json (el contrato con el configurador; ver docs/model-spec.md).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { compressGlb, encodeTexture, MATERIALS } from './model-post.mjs';
import { addAoStats } from './ao-stats.mjs';

export function validate(obj, schema, path = 'spec') {
  const errs = [];
  const walk = (o, s, p) => {
    if (!s) return;
    if (s.$ref) s = schema.$defs?.[s.$ref.split('/').pop()] ?? s;
    if (s.type === 'object' && (typeof o !== 'object' || o === null || Array.isArray(o))) return errs.push(`${p}: se esperaba un objeto`);
    if (s.type === 'array' && !Array.isArray(o)) return errs.push(`${p}: se esperaba una lista`);
    if (s.type === 'number' && typeof o !== 'number') return errs.push(`${p}: se esperaba un número`);
    if (s.type === 'integer' && !Number.isInteger(o)) return errs.push(`${p}: se esperaba un entero`);
    if (s.type === 'string' && typeof o !== 'string') return errs.push(`${p}: se esperaba un texto`);
    if (s.enum && !s.enum.includes(o)) errs.push(`${p}: "${o}" no es una opción válida (${s.enum.join(', ')})`);
    if (s.pattern && typeof o === 'string' && !new RegExp(s.pattern).test(o)) errs.push(`${p}: "${o}" no cumple ${s.pattern}`);
    if (typeof o === 'number' && s.minimum !== undefined && o < s.minimum) errs.push(`${p}: ${o} < ${s.minimum}`);
    if (typeof o === 'number' && s.maximum !== undefined && o > s.maximum) errs.push(`${p}: ${o} > ${s.maximum}`);
    for (const k of s.required ?? []) if (o?.[k] === undefined) errs.push(`${p}.${k}: falta`);
    if (s.properties && o && typeof o === 'object') for (const [k, sub] of Object.entries(s.properties)) if (o[k] !== undefined) walk(o[k], sub, `${p}.${k}`);
    if (s.items && Array.isArray(o)) o.forEach((x, i) => walk(x, s.items, `${p}[${i}]`));
  };
  walk(obj, schema, path);
  if (errs.length) {
    console.error('El spec no es válido:\n  ' + errs.join('\n  '));
    process.exit(1);
  }
  console.log('✓ spec válido');
}

export const ATLAS = 1024;
export function decalCells(spec) {
  const cells = {
  warn_0: [0, 0, 0.5, 0.125],
  warn_1: [0.5, 0, 1, 0.125],
  warn_2: [0, 0.125, 0.5, 0.25],
  reflective: [0.5, 0.125, 0.75, 0.375],
  reflective_red: [0.75, 0.125, 1, 0.375],
  serial: [0, 0.25, 0.5, 0.375],
  logo: [0, 0.375, 0.5, 0.625],
};
  spec.models.forEach((m, i) => (cells[`model_${m.id}`] = [0.5, 0.375 + i * 0.0625, 1, 0.4375 + i * 0.0625]));
  return cells;
}

/** Atlas de calcomanías generado desde el spec (advertencias, reflectivos, chapa de serie, nombres, logo). */
export async function makeDecals(spec, RAW, OUT) {
  const cells = decalCells(spec);
  const px = ([u0, v0, u1, v1]) => ({ x: u0 * ATLAS, y: v0 * ATLAS, w: (u1 - u0) * ATLAS, h: (v1 - v0) * ATLAS });
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ATLAS}" height="${ATLAS}"><rect width="100%" height="100%" fill="#ffffff" fill-opacity="0"/>`;
  spec.brand.decals.warningTexts.slice(0, 3).forEach((t, i) => {
    const c = px(cells[`warn_${i}`]);
    svg += `<g transform="translate(${c.x + 6},${c.y + 6})"><rect width="${c.w - 12}" height="${c.h - 12}" rx="10" fill="#f2c200" stroke="#111" stroke-width="6"/>
      <path d="M ${24} ${c.h - 36} L ${58} ${24} L ${92} ${c.h - 36} Z" fill="#111"/><rect x="${55}" y="${48}" width="6" height="${c.h - 104}" fill="#f2c200"/><rect x="${55}" y="${c.h - 50}" width="6" height="6" fill="#f2c200"/>
      <text x="${(c.w - 12) / 2 + 48}" y="${(c.h - 12) / 2 + 13}" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="34" text-anchor="middle" fill="#111">${esc(t)}</text></g>`;
  });
  for (const [k, colors] of [['reflective', ['#d81e1e', '#f4f4f4']], ['reflective_red', ['#d81e1e', '#ffb400']]]) {
    const c = px(cells[k]);
    svg += `<g transform="translate(${c.x},${c.y})"><rect width="${c.w}" height="${c.h}" fill="${colors[1]}"/>`;
    for (let i = -4; i < 8; i++) svg += `<path d="M ${i * 64} 0 L ${i * 64 + 32} 0 L ${i * 64 + 32 + c.h} ${c.h} L ${i * 64 + c.h} ${c.h} Z" fill="${colors[0]}"/>`;
    svg += `</g>`;
  }
  {
    const c = px(cells.serial);
    const serial = `${spec.brand.decals.serialPrefix}${String(spec.seed).slice(2, 6)}-${String(spec.seed % 100000).padStart(6, '0')}`;
    svg += `<g transform="translate(${c.x + 4},${c.y + 4})"><rect width="${c.w - 8}" height="${c.h - 8}" rx="8" fill="#c9cdd1" stroke="#6b7076" stroke-width="4"/>
      <text x="20" y="40" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="26" fill="#22272b">${esc(spec.brand.name)}</text>
      <text x="20" y="78" font-family="DejaVu Sans Mono, monospace" font-size="24" fill="#22272b">N° SERIE ${esc(serial)}</text>
      <text x="20" y="110" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" fill="#3a3f44">AÑO ${new Date().getFullYear()} · MASA SEGÚN CONFIGURACIÓN</text></g>`;
  }
  spec.models.forEach((m) => {
    const c = px(cells[`model_${m.id}`]);
    svg += `<text x="${c.x + c.w / 2}" y="${c.y + c.h * 0.78}" font-family="DejaVu Sans, Arial, sans-serif" font-weight="800" font-size="${c.h * 0.8}" text-anchor="middle" fill="#ffffff">${esc(m.name)}</text>`;
  });
  svg += '</svg>';
  let img = sharp(Buffer.from(svg));
  const layers = [];
  if (spec.brand.logo && existsSync(spec.brand.logo)) {
    const c = px(cells.logo);
    const logo = await sharp(readFileSync(spec.brand.logo), { density: 300 }).resize(Math.round(c.w - 16), Math.round(c.h - 16), { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    layers.push({ input: logo, left: Math.round(c.x + 8), top: Math.round(c.y + 8) });
  }
  const png = join(RAW, 'decals.png');
  await img.composite(layers).png().toFile(png);
  writeFileSync(join(RAW, 'decals.json'), JSON.stringify({ size: [ATLAS, ATLAS], cells }, null, 1));
  const r = await encodeTexture(png, join(OUT, 'decals'), { srgb: true });
  console.log(`✓ atlas de calcomanías · KTX2 ${(r.ktx2 / 1024).toFixed(0)} KB · WebP ${(r.webp / 1024).toFixed(0)} KB`);
  return cells;
}


/** GLB crudos + máscaras → public/models/<marca>/ comprimidos + manifest.json. */
/** LOD con la máscara heredada del LOD0 (el generador deja `<grupo>.lod<n>.transfer`): no se recalibra el AO. */
function transferOf(RAW, g, lod) {
  return lod > 0 && existsSync(join(RAW, `${g}.lod${lod}.transfer`)) ? { transfer: true } : {};
}

export async function finalize({ spec, specPath, RAW, OUT, cells, source, t0 = Date.now() }) {
  const brand = spec.brand.id;
const meta = JSON.parse(readFileSync(join(RAW, 'meta.json'), 'utf8'));
  const groups = {};
  for (const [g, info] of Object.entries(meta)) {
    const levels = [];
    for (const lod of [0, 1, 2]) {
      const raw = join(RAW, `${g}.lod${lod}.glb`);
      if (!existsSync(raw)) continue;
      const out = join(OUT, `${g}.lod${lod}.glb`);
      const r = await compressGlb(raw, out);
      const m = await encodeTexture(join(RAW, `${g}.lod${lod}.mask.png`), join(OUT, `${g}.lod${lod}.mask`));
      levels.push({ lod, file: `${g}.lod${lod}.glb`, mask: `${g}.lod${lod}.mask`, bytes: r.bytes, maskBytes: { ktx2: m.ktx2, webp: m.webp }, triangles: r.tris, ...transferOf(RAW, g, lod) });
      if (r.unknownMaterials.length) console.log(`  ⚠ ${g} LOD${lod}: materiales fuera del contrato: ${r.unknownMaterials.join(', ')}`);
      console.log(`  ${g} LOD${lod}: ${(r.bytes / 1024).toFixed(0)} KB · ${r.tris.toLocaleString('es-AR')} tri · máscara ${(m.ktx2 / 1024).toFixed(0)} KB`);
    }
    groups[g] = { ...info, lods: levels };
  }
  
  /** Anclajes por modelo (configuración por defecto; el configurador los recalcula para cada configuración). */
  function anchors(m) {
    const by = spec.frame.tube.centerHeightM;
    const bar = spec.frame.tube.sizeM;
    const sp = (m.defaultSpacingCm ?? m.spacingsCm[0]) / 100;
    const rows = m.rows.default;
    const rowX = Array.from({ length: rows }, (_, i) => +((i - (rows - 1) / 2) * sp).toFixed(4));
    let center = Math.max(2, Math.round(m.frame.centerTargetM / sp));
    if (center > rows) center = rows;
    if ((rows - center) % 2 !== 0) center = center - 1 >= 2 ? center - 1 : center + 1;
    const hingeX = +((center * sp) / 2).toFixed(4);
    const pv = by + bar / 2 + spec.frame.fold.hingeRiseM;
    return {
      bar_mounts: rowX.map((x) => [x, by, 0]),
      hinge_axes: [{ side: 'L', origin: [-hingeX, pv, 0], axis: [0, 0, 1] }, { side: 'R', origin: [hingeX, pv, 0], axis: [0, 0, 1] }],
      wheel_axes: [-1, 1].map((s) => ({ side: s < 0 ? 'L' : 'R', pivot: [s * 0.95, by - 0.06, m.transportAxle.zM], axle: [s * 0.95, by - 0.06, m.transportAxle.zM + 0.7], axis: [1, 0, 0] })),
      cylinder_axes: ['L', 'R'].map((sid) => {
        const s = sid === 'L' ? -1 : 1;
        return { name: `cyl_fold_${sid}`, a: [s * (hingeX - 0.62), pv + 0.04, 0.1], b: [s * (hingeX + 0.08), pv + 0.28, 0.1] };
      }),
      hitch_point: [0, m.hitch.hitchHeightM, m.hitch.workDrawbarM],
      transport_axle: { z: m.transportAxle.zM, track: m.transportAxle.trackM, carriageTrack: m.transportAxle.carriageTrackM },
      defaultRows: rows,
      defaultSpacingM: sp,
    };
  }
  
  const manifest = {
    version: 1,
    brand: { id: brand, name: spec.brand.name, colors: spec.brand.colors },
    generator: source ?? 'tools/generator (Blender bpy, sin interfaz)',
    spec: specPath,
    seed: spec.seed,
    units: 'm · Y arriba · la máquina mira a +Z (coordenadas de three.js)',
    materials: MATERIALS,
    textures: { masks: 'R = AO · G = desgaste de bordes · B = tierra · A = polvo (UV1)', decals: { file: 'decals', size: [ATLAS, ATLAS], cells } },
    groups,
    models: Object.fromEntries(spec.models.map((m) => [m.id, { name: m.name, anchors: anchors(m) }])),
    load: {
      first: Object.values(groups).flatMap((g) => g.lods.filter((l) => l.lod === 2).map((l) => l.file)),
      full: Object.values(groups).flatMap((g) => g.lods.filter((l) => l.lod !== 2).map((l) => l.file)),
    },
  };
  // conservar las máquinas nuevas ya generadas (otros specs) al regenerar la sembradora
  const prevPath = join(OUT, 'manifest.json');
  if (existsSync(prevPath)) {
    const prev = JSON.parse(readFileSync(prevPath, 'utf8'));
    for (const [k, v] of Object.entries(prev.groups ?? {})) if (k.endsWith('_parts') && !manifest.groups[k]) manifest.groups[k] = v;
    manifest.machines = { ...(prev.machines ?? {}), seeder: Object.keys(groups).filter((k) => k !== 'tractor') };
    manifest.load = {
      first: Object.values(manifest.groups).flatMap((x) => x.lods.filter((l) => l.lod === 2).map((l) => l.file)),
      full: Object.values(manifest.groups).flatMap((x) => x.lods.filter((l) => l.lod !== 2).map((l) => l.file)),
    };
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  await addAoStats(RAW, OUT, Object.keys(groups));
  const total = Object.values(groups).flatMap((g) => g.lods).reduce((a, l) => a + l.bytes + l.maskBytes.ktx2, 0);
  console.log(`✓ ${OUT}/manifest.json · ${(total / 1024 / 1024).toFixed(2)} MB en total · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

/**
 * Máquina nueva: comprime sólo su grupo (`<máquina>_parts`) y lo suma al manifest existente de la marca, con
 * la lista de grupos de cada máquina (`machines`), sin tocar los grupos de la sembradora ni del tractor.
 */
export async function finalizeMachine({ spec, specPath, RAW, OUT, machine, t0 = Date.now() }) {
  const g = `${machine}_parts`;
  const meta = JSON.parse(readFileSync(join(RAW, 'meta.json'), 'utf8'))[g] ?? {};
  const levels = [];
  for (const lod of [0, 1, 2]) {
    const raw = join(RAW, `${g}.lod${lod}.glb`);
    if (!existsSync(raw)) continue;
    const out = join(OUT, `${g}.lod${lod}.glb`);
    const r = await compressGlb(raw, out);
    const m = await encodeTexture(join(RAW, `${g}.lod${lod}.mask.png`), join(OUT, `${g}.lod${lod}.mask`));
    levels.push({ lod, file: `${g}.lod${lod}.glb`, mask: `${g}.lod${lod}.mask`, bytes: r.bytes, maskBytes: { ktx2: m.ktx2, webp: m.webp }, triangles: r.tris, ...transferOf(RAW, g, lod) });
    if (r.unknownMaterials.length) console.log(`  ⚠ ${g} LOD${lod}: materiales fuera del contrato: ${r.unknownMaterials.join(', ')}`);
    console.log(`  ${g} LOD${lod}: ${(r.bytes / 1024).toFixed(0)} KB · ${r.tris.toLocaleString('es-AR')} tri · máscara ${(m.ktx2 / 1024).toFixed(0)} KB`);
  }
  const mp = join(OUT, 'manifest.json');
  const manifest = JSON.parse(readFileSync(mp, 'utf8'));
  manifest.groups[g] = { ...meta, spec: specPath, lods: levels };
  manifest.machines ??= { seeder: Object.keys(manifest.groups).filter((k) => !k.endsWith('_parts') && k !== 'tractor') };
  manifest.machines[machine] = [g];
  manifest.materials = MATERIALS;
  manifest.load = {
    first: Object.values(manifest.groups).flatMap((x) => x.lods.filter((l) => l.lod === 2).map((l) => l.file)),
    full: Object.values(manifest.groups).flatMap((x) => x.lods.filter((l) => l.lod !== 2).map((l) => l.file)),
  };
  writeFileSync(mp, JSON.stringify(manifest, null, 1));
  await addAoStats(RAW, OUT, [g]);
  const total = levels.reduce((a, l) => a + l.bytes + l.maskBytes.ktx2, 0);
  console.log(`✓ ${g}: ${(total / 1024 / 1024).toFixed(2)} MB · manifest actualizado · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
