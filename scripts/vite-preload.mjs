import { existsSync, readFileSync } from 'node:fs';

/**
 * Precarga del camino crítico del 3D desde el HTML (antes de que llegue el JS): manifest de la marca, LOD2 de
 * la máquina activa (?maquina= o la última usada), HDR del Estudio y transcoder de Basis.
 */
export function preloadCritical() {
  return {
    name: 'umbral-preload-critical',
    transformIndexHtml() {
      const man = 'public/models/umbral/manifest.json';
      const groups = {};
      if (existsSync(man)) {
        const m = JSON.parse(readFileSync(man, 'utf8'));
        const machines = m.machines ?? { seeder: Object.keys(m.groups).filter((g) => g !== 'tractor') };
        for (const [f, gs] of Object.entries(machines)) groups[f] = gs.flatMap((g) => m.groups[g]?.lods.filter((l) => l.lod === 2).map((l) => l.file) ?? []);
      }
      const code = `(function(){try{var F=${JSON.stringify(groups)},S={sembradora:'seeder',cabezal:'header',pulverizadora:'sprayer',tolva:'cart',mixer:'mixer'};var q=new URLSearchParams(location.search),f=S[(q.get('maquina')||q.get('machine')||'').toLowerCase()];if(!f&&!q.get('cfg')){try{f=localStorage.getItem('umbral:family')}catch(e){}}if(!F[f])f='seeder';var br=q.get('brand')||'umbral',b='/models/'+br+'/',h=document.head;function a(u){var l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';l.href=u;h.appendChild(l)}if(q.get('glb')!=='0'){a(b+'manifest.json');if(br==='umbral')(F[f]||[]).forEach(function(x){a(b+x)})}a('/hdri/studio.hdr');a('/basis/basis_transcoder.wasm');a('/basis/basis_transcoder.js')}catch(e){}})();`;
      return [{ tag: 'script', children: code, injectTo: 'head-prepend' }];
    },
  };
}

