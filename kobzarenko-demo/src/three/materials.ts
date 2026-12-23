// Biblioteca de materiales compartidos. Colores publicados: cfg.shared.paint (RAL 6003 / RAL 7016);
// el resto: visual_details.colors (colores de escena, supuestos).
import { Color, DoubleSide, type Scene, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector4, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, type Material, type Texture } from 'three';
import type { KzConfig } from '../config/types';
import { DecalAtlas } from './decals';
import { addAntiTile, addDirt, addEdgeWear, addPaintGrain, addMacroVariation, addRadialFade, patchMaterial } from './patch';
import type { LoadKind } from './plan';
import type { TierSettings } from './quality';
import { beltRubberTexture, expandedMetalAlpha, fanTexture, gridAlpha, noiseTexture, plateTexture, radialFade, radialShadow, scaleTexture, tyreTexture, floorPlateTexture } from './textures';

export type MatKey =
  | 'body' | 'frame' | 'bedSteel' | 'steel' | 'chrome' | 'rubber' | 'tyre' | 'tyreAg' | 'rim' | 'rimTractor' | 'scale' | 'red' | 'amber' | 'lens'
  | 'plate' | 'mesh' | 'grating' | 'wallPlate' | 'tarp' | 'belt' | 'tractorBody' | 'tractorDark' | 'glass' | 'lampGlass' | 'ptoGuard' | 'beacon' | 'load' | 'ground' | 'field'
  | 'shadow' | 'dimLine' | 'tree' | 'fan' | 'decal' | 'sign' | 'seat';

export class MaterialLib {
  readonly m: Record<MatKey, Material>;
  /** Campo: se funde con el horizonte de la foto lejos (centro xz, r0, r1). */
  readonly fieldFade = { value: new Vector4(0, 0, 1300, 2550) };
  private textures: Texture[] = [];
  /** Atlas de rotulado y señalización (materiales `decal` y `sign`). */
  readonly decals: DecalAtlas;
  private tyreMaps = new Map<string, Texture>();
  private readonly tyreSize: number;
  /** Polvo de las ruedas: 1 en el campo, 0 en el estudio (cubiertas y llantas limpias). */
  private readonly wheelDirt = { value: 1 };
  private studioAuto = true;

  constructor(private readonly cfg: KzConfig, tier: TierSettings, private readonly onTextureUpdate: () => void) {
    const V = cfg.visual_details.colors, P = cfg.shared.paint, F = cfg.visual_details.field;
    const s = tier.textureSize;
    const tex = <T extends Texture>(t: T) => { this.textures.push(t); return t; };
    const std = (hex: string, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
      Object.assign(new MeshStandardMaterial({ color: new Color(hex), roughness, metalness }), extra);

    // pintura: con barniz (capa transparente) fuera del nivel bajo, como la chapa pintada real
    const paint = (hex: string, roughness: number, metalness: number, clearcoat: number, clearcoatRoughness: number) =>
      tier.tier === 'low' ? std(hex, roughness, metalness) : new MeshPhysicalMaterial({ color: new Color(hex), roughness, metalness, clearcoat, clearcoatRoughness });
    const groundMap = tex(noiseTexture(s, 31, { contrast: 0.35, speckles: 500, speckleSize: 1.5, blotches: 40 }));
    groundMap.repeat.set(24, 24);
    const groundFade = tex(radialFade(256, 0.35));
    const grassMap = tex(noiseTexture(Math.min(s, 512), 41, { contrast: 0.6, speckles: 2200, speckleSize: 1.3, blotches: 30 }));
    grassMap.repeat.set(1 / 6, 1 / 6);
    const loadMap = tex(noiseTexture(Math.min(s, 512), 9, { contrast: 1.5, speckles: 2600, speckleSize: 2.6 }));
    loadMap.repeat.set(0.9, 0.9);
    const belt = tex(beltRubberTexture(Math.min(s, 512)));
    belt.repeat.set(1 / 1.2, 1);
    this.tyreSize = Math.max(512, Math.min(1024, s * 2));
    const block = this.tyreMap(cfg.shared.tyres[String(cfg.defaults.tyres)]?.label ?? '');
    const ag = this.tyreMap('');
    const bed = tex(floorPlateTexture(Math.min(s, 512)));
    bed.repeat.set(1 / 3.3, 1 / 3.3);
    this.decals = new DecalAtlas(cfg.brand.name, () => this.onTextureUpdate());
    const atlas = this.decals.texture;
    const meshAlpha = tex(gridAlpha(Math.min(s, 512), 14, 0.2));
    meshAlpha.repeat.set(3, 1);
    const gratingAlpha = tex(expandedMetalAlpha(tier.tier === 'low' ? 128 : 256));

    this.m = {
      // pintura del remolque: semibrillante, con suciedad por altura y desgaste de cantos
      body: paint(P.body.screen, 0.5, 0.12, 0.32, 0.34),
      frame: paint(P.frame_tailgate.screen, 0.52, 0.2, 0.22, 0.4),
      bedSteel: std(V.bed_steel, 0.46, 0.75, { map: bed }),
      steel: std(V.steel, 0.45, 0.7),
      chrome: std(V.chrome, 0.12, 1),
      rubber: std(V.rubber, 0.85, 0),
      tyre: std(V.tyre, 0.9, 0, { map: block, bumpMap: block, bumpScale: 1.6 }),
      tyreAg: std(V.tyre, 0.92, 0, { map: ag, bumpMap: ag, bumpScale: 1.6 }),
      // llantas: el color de vértice separa disco, tapa de maza, bulones y campana de freno
      rim: std(V.rim, 0.42, 0.7, { side: DoubleSide, vertexColors: true }),
      rimTractor: std(V.tractor_rim, 0.45, 0.45, { side: DoubleSide, vertexColors: true }),
      scale: std('#ffffff', 0.6, 0, { map: tex(scaleTexture(256)) }),
      red: std(V.light_red, 0.25, 0.1, { emissive: new Color('#3a0705') }),
      amber: std(V.light_amber, 0.25, 0.1, { emissive: new Color('#402304') }),
      lens: std(V.light_white, 0.2, 0.2),
      plate: std('#ffffff', 0.45, 0, { map: tex(plateTexture(256)) }),
      // mallas: mezcla con el alfa promediado por los mipmaps (con corte por alfa hacían muaré de lejos)
      mesh: std(V.mesh, 0.55, 0.5, { alphaMap: meshAlpha, transparent: true, alphaTest: 0.04, depthWrite: false, side: DoubleSide }),
      // piso de la plataforma: metal desplegado opaco, recortado por alfa (UV métrico, baldosa de 0,24 m)
      grating: std(V.steel, 0.58, 0.6, { alphaMap: gratingAlpha, alphaTest: 0.34, side: DoubleSide }),
      // chapa de la pared corrediza: un gris más claro que el bastidor, para que marcos y nervios se lean
      wallPlate: std('#' + new Color(P.frame_tailgate.screen).lerp(new Color(V.steel), 0.4).getHexString(), 0.56, 0.25),
      tarp: std(V.tarp, 0.8, 0, { side: DoubleSide }),
      // la goma se enciende apenas con su propia trama: el ramal de retorno queda en sombra y, sin eso, es negro pleno
      belt: std(V.belt, 0.9, 0, { map: belt, bumpMap: belt, bumpScale: 2.2, emissive: new Color(V.belt), emissiveMap: belt, emissiveIntensity: 1.6 }),
      tractorBody: paint(V.tractor_body, 0.4, 0.12, 0.7, 0.16),
      tractorDark: std(V.tractor_dark, 0.55, 0.35),
      // vidrio tintado: refleja el cielo y deja adivinar el interior
      glass: std(V.glass, 0.05, 0.6, { envMapIntensity: 2.4, transparent: true, opacity: 0.68, depthWrite: false }),
      // cristal claro de faros y luces de trabajo
      lampGlass: std('#dfe8ec', 0.04, 0.3, { envMapIntensity: 2.2, transparent: true, opacity: 0.3, depthWrite: false }),
      ptoGuard: std(V.pto_guard, 0.6, 0),
      beacon: std(V.beacon, 0.3, 0, { emissive: new Color('#5a2a02') }),
      load: std(V.load_silage, 1, 0, { map: loadMap, side: DoubleSide }),
      ground: std(V.ground, 1, 0, { map: groundMap, alphaMap: groundFade, transparent: true, depthWrite: false }),
      // campo hasta el horizonte (tono de las lomas de la foto mientras llega la textura)
      field: std('#9c9466', 1, 0, { map: grassMap, transparent: true, depthWrite: false }),
      shadow: new MeshBasicMaterial({ color: 0x000000, alphaMap: tex(radialShadow(Math.min(s, 256))), transparent: true, opacity: F.contact_opacity, depthWrite: false }),
      dimLine: new MeshBasicMaterial({ color: new Color(V.dimension_line), depthTest: false, transparent: true }),
      tree: std('#ffffff', 0.95, 0, { side: DoubleSide, alphaTest: 0.36, visible: false, vertexColors: true }),
      decal: std('#ffffff', 0.55, 0, { map: atlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      sign: std('#ffffff', 0.34, 0.05, { map: atlas, emissiveMap: atlas, emissive: new Color('#ffffff'), emissiveIntensity: 0.14 }),
      seat: std('#3c4044', 0.9, 0),
      fan: std(V.load_manure, 1, 0, { alphaMap: tex(fanTexture(Math.min(512, s * 2))), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    };
    this.m.body.userData.paint = true;
    for (const k of ['body', 'frame', 'tractorBody'] as const) addPaintGrain(this.m[k] as MeshStandardMaterial, 0.5);
    addDirt(this.m.body as MeshStandardMaterial, { top: 1.6, bottom: 0.3, amount: 0.34 });
    addDirt(this.m.frame as MeshStandardMaterial, { top: 1.3, bottom: 0.1, amount: 0.38 });
    addDirt(this.m.tractorBody as MeshStandardMaterial, { top: 1.5, bottom: 0.3, amount: 0.3 });
    const k = this.wheelDirt;
    addDirt(this.m.rim as MeshStandardMaterial, { top: 1.2, bottom: 0, amount: 0.3, k });
    addDirt(this.m.tyre as MeshStandardMaterial, { top: 0.9, bottom: 0, amount: 0.5, color: [0.2, 0.17, 0.12], k });
    addDirt(this.m.tyreAg as MeshStandardMaterial, { top: 1.2, bottom: 0, amount: 0.5, color: [0.2, 0.17, 0.12], k });
    // la escena no avisa del ambiente a esta librería: se deduce del fondo de respaldo (en el estudio es el color
    // `studio.bottom`), justo antes de dibujar cada rueda. `setStudio` lo fija a mano y apaga la deducción.
    const studioHex = new Color(cfg.visual_details.studio.bottom).getHex();
    const sense = (_r: unknown, scene: Scene) => {
      if (!this.studioAuto) return;
      const bg = scene.background as Color | null;
      if (bg && bg.isColor) k.value = bg.getHex() === studioHex ? 0 : 1;
    };
    for (const key of ['rim', 'tyre', 'tyreAg'] as const) this.m[key].onBeforeRender = sense;
    addMacroVariation(this.m.field as MeshStandardMaterial, { scale: 70, amount: 0.7, tint: [0.42, 0.38, 0.26] });
    addAntiTile(this.m.field as MeshStandardMaterial);
    addRadialFade(this.m.field as MeshStandardMaterial, this.fieldFade);
    if (tier.tier !== 'low') {
      addEdgeWear(this.m.body as MeshStandardMaterial, { amount: 0.5 });
      addEdgeWear(this.m.frame as MeshStandardMaterial, { amount: 0.45 });
    }
    if (tier.antialias) (this.m.tree as MeshStandardMaterial).alphaToCoverage = true;
    // árboles de tarjetas: se levantan las sombras del atlas y las dos caras reciben la misma luz
    patchMaterial(this.m.tree, 'tree-lift', (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.72));`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  normal = normalize(vNormal);`);
    });
  }

  /** Color de la carga según el equipo trasero (ensilado, grano, estiércol o remolacha). */
  setLoad(kind: LoadKind): void {
    const V = this.cfg.visual_details.colors;
    (this.m.load as MeshStandardMaterial).color.set(V[`load_${kind}`]);
    (this.m.fan as MeshStandardMaterial).color.set(V.load_manure);
  }

  /** Ambiente de estudio: ruedas limpias, sin el polvo del campo. */
  setStudio(on: boolean): void {
    this.studioAuto = false;
    this.wheelDirt.value = on ? 0 : 1;
  }

  private tyreMap(label: string): Texture {
    let t = this.tyreMaps.get(label);
    if (!t) { t = tyreTexture(this.tyreSize, label); this.tyreMaps.set(label, t); this.textures.push(t); }
    return t;
  }

  /** Medida moldeada en el flanco de las cubiertas del remolque (la textura queda en caché por medida). */
  setTyreLabel(label: string): void {
    const m = this.m.tyre as MeshStandardMaterial, t = this.tyreMap(label);
    if (m.map === t) return;
    m.map = t; m.bumpMap = t;
    m.needsUpdate = true;
  }

  get beltMap(): Texture | null { return (this.m.belt as MeshStandardMaterial).map; }

  /** Después del primer frame: foto del campo y atlas de árboles del horizonte (Poly Haven, CC0), según el tier. */
  async upgrade(tier: 'low' | 'medium' | 'high'): Promise<void> {
    const suffix = tier === 'low' ? '512' : '1k';
    const loader = new TextureLoader();
    const [ft, tt] = await Promise.all([loader.loadAsync(`/tex/field_${suffix}.webp`), loader.loadAsync(`/tex/trees_${suffix}.webp`)]);
    this.textures.push(ft, tt);
    ft.colorSpace = SRGBColorSpace;
    ft.wrapS = ft.wrapT = RepeatWrapping;
    ft.anisotropy = 8;
    const tile = this.cfg.visual_details.field.texture_tile;
    ft.repeat.set(1 / tile, 1 / tile);
    const fm = this.m.field as MeshStandardMaterial;
    fm.map = ft;
    fm.color.set('#ffffff');
    fm.needsUpdate = true;
    tt.colorSpace = SRGBColorSpace;
    tt.anisotropy = 4;
    const tm = this.m.tree as MeshStandardMaterial;
    tm.map = tt;
    tm.color.setRGB(0.82, 0.98, 0.72); // las vistas del atlas se renderizaron sin tone mapping: quedan oscuras y oliva
    tm.visible = true;
    tm.needsUpdate = true;
    this.onTextureUpdate();
  }

  all(): Material[] { return Object.values(this.m); }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    this.decals.dispose();
    for (const m of this.all()) m.dispose();
  }
}
