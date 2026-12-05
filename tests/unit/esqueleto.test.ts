import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { defaultConfig, applyChange } from '@/core/rules';
import type { Config } from '@/core/types';
import { buildTrailer, type ModelBuffers } from '@/three/model';
import { extractBuffers } from '@/three/kit/buffers';
import type { MaterialSet } from '@/three/materials';

const mat = new THREE.MeshBasicMaterial();
const mats = new Proxy({}, { get: () => mat }) as unknown as MaterialSet;

function variants(): [string, Config][] {
  const out: [string, Config][] = [];
  for (const tipo of ['tolva', 'batea', 'plataforma', 'furgon'] as const) out.push([tipo, defaultConfig(tipo)]);
  const sider = applyChange(defaultConfig('furgon'), 'variante', 'sider').config;
  out.push(['sider', sider]);
  let full = applyChange(sider, 'parantes', 'corredizos').config;
  for (const [k, v] of [['tablillas', 'aluminio'], ['techo', 'corredizo'], ['tensado', 'trinquete'], ['cajon', 2], ['portaauxilio', 1], ['tanqueAgua', true], ['lucesLed', true], ['faldones', true], ['ejes', 'tridem']] as const) full = applyChange(full, k, v).config;
  out.push(['sider completo', full]);
  out.push(['tolva eléctrica', applyChange(defaultConfig('tolva'), 'accionamientoLona', 'electrico').config]);
  // Tipos nuevos (y sus variantes con piezas animadas).
  for (const tipo of ['cisterna', 'termico', 'portacontenedor', 'equipo'] as const) out.push([tipo, defaultConfig(tipo)]);
  out.push(['cisterna 6 compartimentos con bomba', applyChange(applyChange(applyChange(defaultConfig('cisterna'), 'compartimentos', '6').config, 'producto', 'quimico').config, 'bomba', true).config]);
  out.push(['térmico 1 + lateral', applyChange(applyChange(defaultConfig('termico'), 'puertasTermico', 'unaMasLateral').config, 'cortinas', true).config]);
  out.push(['portacontenedor 2 × 20', applyChange(defaultConfig('portacontenedor'), 'configContenedor', '2x20').config]);
  out.push(['hormigonera', applyChange(defaultConfig('equipo'), 'equipoTipo', 'hormigonera').config]);
  out.push(['plataforma de equipos', applyChange(applyChange(defaultConfig('equipo'), 'equipoTipo', 'modular').config, 'modTanque', true).config]);
  // Plataforma elevadora trasera (rebatible y retráctil) en los tres cuerpos que la llevan.
  for (const [n, base] of [['furgón', defaultConfig('furgon')], ['sider', sider], ['plataforma', defaultConfig('plataforma')]] as const) {
    for (const k of ['rebatible', 'retractil']) out.push([`${n} con elevadora ${k}`, applyChange(base, 'plataformaElevadora', k).config]);
  }
  // Equipamiento común (báscula, presión, GPS, cámara, patas, chasis galvanizado, defensas de aluminio).
  const comun: [string, string | boolean][] = [['bascula', true], ['presionNeumaticos', true], ['gps', true], ['camaraRetroceso', true], ['patas', 'dosVelocidades'], ['chasisGalvanizado', true], ['protLaterales', 'aluminio']];
  for (const tipo of ['tolva', 'batea', 'plataforma', 'furgon', 'cisterna', 'termico', 'portacontenedor', 'equipo'] as const) {
    let c = defaultConfig(tipo);
    for (const [k, v] of comun) c = applyChange(c, k, v).config;
    out.push([`${tipo} con equipamiento común`, c]);
  }
  // Equipamiento por tipo.
  const con = (base: Config, ch: [string, string | boolean][]) => ch.reduce((c, [k, v]) => applyChange(c, k, v).config, base);
  out.push(['furgón con puerta lateral', con(defaultConfig('furgon'), [['puertaLateral', true]])]);
  out.push(['furgón isotérmico con puerta lateral y portapallets', con(defaultConfig('furgon'), [['isotermica', true], ['puertaLateral', true], ['portapallets', true]])]);
  out.push(['sider con kit de amarre y portapallets', con(sider, [['kitAmarreSider', true], ['portapallets', true]])]);
  out.push(['plataforma con rampas, twistlocks 20/40, guinche y kit de amarre', con(defaultConfig('plataforma'), [['rampas', true], ['twistlocks', '2040'], ['guinche', true], ['kitAmarre', true]])]);
  out.push(['plataforma con twistlocks 20', con(defaultConfig('plataforma'), [['twistlocks', '20']])]);
  out.push(['tolva con sinfín y pasarela', con(defaultConfig('tolva'), [['sinfin', true], ['pasarela', true]])]);
  out.push(['batea con apertura neumática del portón', con(defaultConfig('batea'), [['portonNeumatico', true]])]);
  return out;
}

describe('modelo armado en dos partes (worker + esqueleto)', () => {
  for (const [name, cfg] of variants()) {
    it(`${name}: el esqueleto con los buffers del worker da el mismo modelo`, () => {
      const full = buildTrailer(cfg, mats);
      const tris = full.stats.triangles;
      const keys = [...full.buckets.keys()].sort();
      const { buckets } = extractBuffers(full.buckets);
      const buffers: ModelBuffers = { key: full.key, buckets, ms: 0 };
      const t0 = performance.now();
      const skel = buildTrailer(cfg, mats, buffers);
      const ms = performance.now() - t0;
      expect([...skel.buckets.keys()].sort()).toEqual(keys);
      expect(skel.stats.triangles).toBe(tris);
      // Nodos y animación: misma jerarquía.
      const names = (r: THREE.Object3D) => { const n: string[] = []; r.traverse((o) => o.type === 'Group' && n.push(o.name)); return n.sort().join(','); };
      expect(names(skel.root)).toBe(names(full.root));
      skel.update({ accion: 0.5, lona: 0.5, susp: 0, elevado: 1, patas: 0, time: 1, dt: 0.016 });
      console.log(`${name}: ${keys.length} mallas, ${tris} triángulos · esqueleto ${ms.toFixed(1)} ms`);
      skel.dispose();
    });
  }
});
