/**
 * Créditos de terceros que se muestran en "Más → Créditos". Mantener en sincronía con CREDITS.md.
 * Los nombres, enlaces y licencias no se traducen.
 */
export interface Credit {
  recurso: string;
  autor: string;
  fuente: string;
  url: string;
  licencia: string;
}

export const CREDITS: Credit[] = [
  { recurso: 'Modelos 3D (semirremolques, tractor, escenas) · 3D models', autor: 'Propios, generados por código · Own, procedural', fuente: '—', url: '', licencia: '—' },
  { recurso: 'HDRI Studio Small 08', autor: 'Sergej Majboroda', fuente: 'Poly Haven', url: 'https://polyhaven.com/a/studio_small_08', licencia: 'CC0 1.0' },
  { recurso: 'HDRI Sunflowers (Pure Sky)', autor: 'Sergej Majboroda, Jarod Guest', fuente: 'Poly Haven', url: 'https://polyhaven.com/a/sunflowers_puresky', licencia: 'CC0 1.0' },
  { recurso: 'Asphalt 031, Grass 004, Gravel 032, Planks 011, Diamond Plate 001, Fabric 061, Sheet Metal 002', autor: 'Lennart Demes', fuente: 'ambientCG', url: 'https://ambientcg.com', licencia: 'CC0 1.0' },
  { recurso: 'Inter', autor: 'Rasmus Andersson', fuente: 'Fontsource', url: 'https://fontsource.org/fonts/inter', licencia: 'SIL OFL 1.1' },
  { recurso: 'Manrope', autor: 'Mikhail Sharanda', fuente: 'Fontsource', url: 'https://fontsource.org/fonts/manrope', licencia: 'SIL OFL 1.1' },
  { recurso: 'Barlow Condensed', autor: 'Jeremy Tribby', fuente: 'Fontsource', url: 'https://fontsource.org/fonts/barlow-condensed', licencia: 'SIL OFL 1.1' },
  { recurso: 'Roboto Slab', autor: 'Christian Robertson', fuente: 'Fontsource', url: 'https://fontsource.org/fonts/roboto-slab', licencia: 'Apache 2.0' },
  { recurso: 'three.js', autor: 'three.js authors', fuente: 'GitHub', url: 'https://github.com/mrdoob/three.js', licencia: 'MIT' },
  { recurso: 'React Three Fiber, drei, detect-gpu', autor: 'Poimandres (pmndrs)', fuente: 'GitHub', url: 'https://github.com/pmndrs', licencia: 'MIT' },
  { recurso: 'postprocessing', autor: 'Raoul van Rüschen', fuente: 'GitHub', url: 'https://github.com/pmndrs/postprocessing', licencia: 'Zlib' },
  { recurso: 'N8AO', autor: 'N8python', fuente: 'GitHub', url: 'https://github.com/N8python/n8ao', licencia: 'CC0 1.0' },
  { recurso: 'three-gpu-pathtracer, three-mesh-bvh', autor: 'Garrett Johnson', fuente: 'GitHub', url: 'https://github.com/gkjohnson/three-gpu-pathtracer', licencia: 'MIT' },
  { recurso: 'Basis Universal transcoder', autor: 'Binomial LLC', fuente: 'GitHub', url: 'https://github.com/BinomialLLC/basis_universal', licencia: 'Apache 2.0' },
  { recurso: 'meshoptimizer', autor: 'Arseny Kapoulkine', fuente: 'GitHub', url: 'https://github.com/zeux/meshoptimizer', licencia: 'MIT' },
  { recurso: 'jsPDF', autor: 'James Hall, yWorks', fuente: 'GitHub', url: 'https://github.com/parallax/jsPDF', licencia: 'MIT' },
  { recurso: 'r3f-perf (?debug=1)', autor: 'Renaud Rohlinger (utsuboco)', fuente: 'GitHub', url: 'https://github.com/utsuboco/r3f-perf', licencia: 'MIT' },
];
