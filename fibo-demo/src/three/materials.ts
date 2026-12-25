// Biblioteca de materiales compartidos. Colores de colors.materials y visual_details.colors.
import { Color, DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector4, MeshBasicMaterial, MeshStandardMaterial, type Material, type Texture } from 'three';
import type { FiboConfig } from '../config/types';
import { addAntiTile, addAsphaltWear, addDirt, addEdgeFade, addEdgeWear, addMacroVariation, addRadialFade } from './patch';
import type { TierSettings } from './quality';
import { beltTexture, claddingTexture, foliageAtlas, gridAlpha, hazardTexture, stripAlpha, tuftTexture, logoTexture, noiseTexture, wordmarkTexture, chequerTexture, heightSignTexture, digitsTexture, radialFade, radialShadow, screenTexture, signTexture, yardTexture } from './textures';
import logoSvg from '../assets/brand/fibointercon_globe-square.min.svg?raw';

export type MatKey =
  | 'paint' | 'hopperDark' | 'galv' | 'convFrame' | 'belt' | 'rubber' | 'kiosk' | 'screen' | 'screenBezel'
  | 'concrete' | 'asphalt' | 'marking' | 'mesh' | 'ground' | 'sand' | 'gravel' | 'water' | 'grating'
  | 'pickup' | 'glass' | 'tyre' | 'bigBag' | 'ibc' | 'generator' | 'motor' | 'coverAuto' | 'coverPvc'
  | 'logo' | 'darkMetal' | 'ghost' | 'shadow' | 'dimLine'
  // planta v2 (colores de las fotos oficiales o neutros, ver NOTAS.md)
  | 'steel' | 'gearBlue' | 'vibRed' | 'rubberDS' | 'capYellow' | 'siloLabel' | 'chequer' | 'kioskWhite' | 'signRound' | 'hose' | 'galvP' | 'laneSurface' | 'digits' | 'motorBlack' | 'paintFlat'
  | 'yard' | 'grass' | 'curb' | 'block' | 'fenceMesh' | 'flag' | 'sign' | 'hazard' | 'laneDecal' | 'foliage' | 'bark' | 'shed' | 'shedRoof' | 'lamp'
  | 'tree' | 'tuft' | 'dryGrass' | 'grime' | 'waterDirty' | 'waterMid' | 'lot' | 'field' | 'bedSteel' | 'wetSpot' | 'sandStain' | 'freshConcrete' | 'alu' | 'aluDark' | 'tailLight';

export class MaterialLib {
  readonly m: Record<MatKey, Material>;
  /** Rectángulo de la losa (xMin, zMin, xMax, zMax) para fundir el borde con el piso de la foto. */
  readonly yardBounds = { value: new Vector4(-10, -10, 10, 10) };
  /** Centro (x, z) y radios del fundido del playón 3D con el piso de la foto. */
  readonly lotFade = { value: new Vector4(0, 0, 30, 50) };
  /** Campo alrededor del predio: se funde con la franja del horizonte de la foto lejos (centro xy, r0, r1). */
  readonly fieldFade = { value: new Vector4(0, 0, 1500, 2600) };
  private textures: Texture[] = [];
  private cfg: FiboConfig;

  constructor(cfg: FiboConfig, tier: TierSettings, onTextureUpdate: () => void) {
    this.cfg = cfg;
    const C = cfg.colors.materials;
    const V = cfg.visual_details.colors;
    const B = cfg.colors.brand;
    const s = tier.textureSize;
    const tex = <T extends Texture>(t: T) => { this.textures.push(t); return t; };

    const concreteMap = tex(noiseTexture(s, 11, { contrast: 0.55, speckles: 900, speckleSize: 1.2 }));
    const asphaltMap = tex(noiseTexture(s, 23, { contrast: 0.9, speckles: 2600, speckleSize: 1.1, blotches: 14 }));
    const sandMap = tex(noiseTexture(Math.min(s, 512), 5, { contrast: 0.7, speckles: 1600, speckleSize: 1.4 }));
    const gravelMap = tex(noiseTexture(Math.min(s, 512), 9, { contrast: 1.4, speckles: 1400, speckleSize: 3.2 }));
    const groundMap = tex(noiseTexture(s, 31, { contrast: 0.35, speckles: 500, speckleSize: 1.5, blotches: 40 }));
    groundMap.repeat.set(24, 24);
    const groundFade = tex(radialFade(256, 0.35));
    const meshAlpha = tex(gridAlpha(Math.min(s, 512), 16, 0.22));
    const belt = tex(beltTexture(Math.min(s, 512)));
    const shadow = tex(radialShadow(Math.min(s, 256)));
    const screen = tex(screenTexture(Math.min(s, 256), { bg: C.kiosk_screen.hex, primary: B.primary.hex, accent: B.green_bright.hex, glow: V.screen_glow }));
    const vd = cfg.visual_details;
    const logo = tex(logoTexture(Math.min(1024, s * 2), logoSvg, { plate: V.logo_plate, green: V.logo_green, word: vd.logo_word, aspect: vd.hopper.logo_plate_w / vd.hopper.logo_plate_h }, onTextureUpdate));

    const yardMap = tex(yardTexture(Math.min(1024, s * 2)));
    yardMap.repeat.set(1 / 8, 1 / 8);
    const grassMap = tex(noiseTexture(Math.min(s, 512), 41, { contrast: 0.6, speckles: 2200, speckleSize: 1.3, blotches: 30 }));
    grassMap.repeat.set(1 / 6, 1 / 6);
    const fenceAlpha = tex(gridAlpha(256, 12, 0.2));
    fenceAlpha.repeat.set(1, 1);
    const signs = tex(signTexture(256));
    const hazard = tex(hazardTexture(64));
    asphaltMap.repeat.set(1 / 4, 1 / 4);
    const foliage = tex(foliageAtlas(tier.tier === 'low' ? 128 : 256));
    const tuft = tex(tuftTexture(128));
    const cladding = tex(claddingTexture(128));
    const strip = tex(stripAlpha(64));

    const std = (hex: string, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
      Object.assign(new MeshStandardMaterial({ color: new Color(hex), roughness, metalness }), extra);

    this.m = {
      paint: std(C.plant_paint.hex, 0.4, 0.12),
      hopperDark: std(C.hopper_dark.hex, 0.6, 0.2),
      galv: std(C.galvanised_steel.hex, 0.42, 0.75),
      convFrame: std(C.conveyor_frame.hex, 0.55, 0.35),
      belt: std(C.conveyor_belt.hex, 0.92, 0, { map: belt }),
      rubber: std(V.rubber, 0.9, 0),
      kiosk: std(C.kiosk_body.hex, 0.45, 0.1),
      screen: new MeshBasicMaterial({ map: screen, toneMapped: false, color: new Color(0.82, 0.82, 0.82) }),
      screenBezel: std(C.kiosk_screen.hex, 0.35, 0.2),
      concrete: std(C.concrete_pad.hex, 0.95, 0, { map: concreteMap }),
      asphalt: std(C.asphalt.hex, 0.9, 0, { map: asphaltMap }),
      marking: std(C.lane_marking.hex, 0.7, 0),
      mesh: std(C.mesh_guard.hex, 0.5, 0.55, { alphaMap: meshAlpha, alphaTest: 0.5, side: DoubleSide, transparent: false }),
      ground: std(V.ground, 1, 0, { map: groundMap, alphaMap: groundFade, transparent: true, depthWrite: false }),
      sand: std(V.sand, 1, 0, { map: sandMap }),
      gravel: std(V.gravel, 1, 0, { map: gravelMap }),
      water: std(V.water, 0.06, 0.1, { envMapIntensity: 1.4 }),
      // cámaras de reciclaje: más turbia la que recibe el lavado (colores de escena, supuesto)
      // playón de asfalto 3D alrededor del predio, del tono del pavimento de la foto (se funde con ella)
      lot: std('#a9a69f', 0.95, 0, { map: asphaltMap, transparent: true, depthWrite: false }),
      // caja volcadora: aluminio de las barandas y faros traseros (colores de escena)
      // piso de la caja: chapa de acero lisa, gastada por la carga (sin textura: nada de manchas poligonales)
      bedSteel: std('#8a8d8f', 0.48, 0.8),
      // hormigón fresco de "See it in action" (húmedo: poco rugoso)
      freshConcrete: std('#7a7771', 0.34, 0),
      // zona mojada junto al lavado y manchas de áridos junto a las tolvas (calcos en el piso)
      wetSpot: std('#3b3c3b', 0.06, 0, { alphaMap: groundFade, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      sandStain: std('#b9a684', 1, 0, { alphaMap: groundFade, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      alu: std('#c9ccce', 0.38, 0.85),
      aluDark: std('#9a9ea1', 0.45, 0.8),
      tailLight: std('#8a1a14', 0.3, 0.1, { emissive: new Color('#3a0805') }),
      waterDirty: std('#6b665a', 0.2, 0.05),
      waterMid: std('#55605c', 0.12, 0.08, { envMapIntensity: 1.2 }),
      grating: std(V.grating, 0.55, 0.6),
      pickup: std(V.pickup_body, 0.42, 0.35),
      glass: std(V.pickup_glass, 0.08, 0.6),
      tyre: std(V.tyre, 0.85, 0),
      bigBag: std(V.big_bag, 0.85, 0),
      ibc: std(V.ibc_tank, 0.4, 0, { transparent: true, opacity: 0.88 }),
      generator: std(V.generator_canopy, 0.5, 0.25),
      motor: std(V.vibrator_motor, 0.45, 0.4),
      coverAuto: std(V.cover_automated, 0.7, 0.1),
      coverPvc: std(V.cover_pvc, 0.85, 0),
      logo: std(V.logo_plate, 0.5, 0, { map: logo, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      darkMetal: std(C.hopper_dark.hex, 0.5, 0.45),
      // Planta v2: neutros en lugar del gris azulado; azul de motorreductores y rojo de vibradores como en las
      // fotos oficiales; goma de doble cara (manga de descarga, faldones); tapa amarilla del tambor motriz.
      steel: std('#565859', 0.55, 0.5),
      gearBlue: std('#1f5ea6', 0.42, 0.3),
      vibRed: std('#b5271f', 0.45, 0.25),
      rubberDS: std('#141414', 0.85, 0, { side: DoubleSide }),
      capYellow: std('#e6b01c', 0.45, 0.15),
      siloLabel: std('#ffffff', 0.5, 0, { map: tex(wordmarkTexture(Math.min(1024, s * 2), { word: vd.logo_word, ink: '#ffffff', plate: '#1b2530', aspect: 1.3 }, onTextureUpdate)), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      // galvanizado liso de la planta: gris claro casi uniforme, sin la flor grande de la textura KTX2
      galvP: std('#b3b7ba', 0.5, 0.62),
      // carril: una sola malla con espesor y todo horneado en su textura (laneSurfaceTexture)
      laneSurface: std('#ffffff', 0.86, 0),
      digits: std('#ffffff', 0.5, 0, { map: tex(digitsTexture(64, onTextureUpdate)), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      motorBlack: std('#1c1d1f', 0.5, 0.35),
      // pintura de la planta para chapas planas grandes: más mate, para que el reflejo del horizonte no parezca una abolladura
      paintFlat: std(C.plant_paint.hex, 0.66, 0.05, { side: DoubleSide, envMapIntensity: 0.45 }),
      chequer: std('#c4c7c9', 0.4, 0.8, { map: tex(chequerTexture(Math.min(s, 256))) }),
      kioskWhite: std('#eceeee', 0.42, 0.15),
      signRound: std('#ffffff', 0.5, 0, { map: tex(heightSignTexture(Math.min(s, 256), '2.50m')), alphaTest: 0.5, side: DoubleSide }),
      hose: std('#2f6b4f', 0.6, 0),
      ghost: new MeshBasicMaterial({ color: new Color(B.accent.hex), transparent: true, opacity: 0.22, depthWrite: false }),
      shadow: new MeshBasicMaterial({ color: 0x000000, alphaMap: shadow, transparent: true, opacity: vd.site.contact_shadow_opacity, depthWrite: false }),
      dimLine: new MeshBasicMaterial({ color: new Color(V.dimension_line), depthTest: false, transparent: true }),
      // Predio (colores de escena, no datos del producto)
      yard: std('#ffffff', 0.92, 0, { map: yardMap, transparent: true }),
      grass: std('#7d8c5a', 1, 0, { map: grassMap }),
      // campo de pasto seco hasta el horizonte (tono de las lomas de la foto; colores de escena, supuesto)
      field: std('#9c9466', 1, 0, { map: grassMap.clone(), transparent: true, depthWrite: false }),
      curb: std('#c9c7c0', 0.85, 0),
      block: std('#b9b6ad', 0.95, 0, { map: concreteMap }),
      // alpha-to-coverage (con MSAA): la malla no se deshace en puntos sueltos a la distancia
      fenceMesh: std('#9aa1a3', 0.45, 0.7, { alphaMap: fenceAlpha, alphaTest: 0.25, alphaToCoverage: true, side: DoubleSide }),
      flag: std('#ffffff', 0.8, 0, { map: logo }),
      sign: std('#ffffff', 0.55, 0, { map: signs }),
      hazard: std('#ffffff', 0.6, 0.05, { map: hazard }),
      laneDecal: std(C.lane_marking.hex, 0.75, 0, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      foliage: std('#4f6440', 0.95, 0, { flatShading: true }),
      bark: std('#5a4a3a', 1, 0),
      shed: std('#ffffff', 0.55, 0.45, { map: cladding }),
      shedRoof: std('#8d969a', 0.55, 0.5),
      lamp: new MeshBasicMaterial({ color: new Color('#fff6dc') }),
      tree: std('#ffffff', 0.9, 0, { map: foliage, alphaTest: 0.5, side: DoubleSide }),
      tuft: std('#c9c08a', 0.95, 0, { map: tuft, alphaTest: 0.45, side: DoubleSide }),
      dryGrass: std('#a59a6a', 1, 0, { alphaMap: strip, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      grime: std('#ffffff', 0.9, 0, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    };
    (this.m.paint as MeshStandardMaterial).side = DoubleSide;
    this.m.paint.userData.paint = true;
    this.m.paintFlat.userData.paint = true;
    addDirt(this.m.paintFlat as MeshStandardMaterial, { top: 1.3, bottom: 0.02, amount: 0.42 });
    // Pintura semibrillante con suciedad por altura y desgaste de cantos (este último desde medium).
    addDirt(this.m.paint as MeshStandardMaterial, { top: 1.3, bottom: 0.02, amount: 0.42 });
    addDirt(this.m.galv as MeshStandardMaterial, { top: 0.8, bottom: 0.0, amount: 0.3 });
    addDirt(this.m.hopperDark as MeshStandardMaterial, { top: 1.0, bottom: 0.0, amount: 0.3 });
    addDirt(this.m.alu as MeshStandardMaterial, { top: 1.2, bottom: 0.9, amount: 0.25 });
    addDirt(this.m.bedSteel as MeshStandardMaterial, { top: 1.1, bottom: 0.9, amount: 0.35 });
    addMacroVariation(this.m.grass as MeshStandardMaterial, { scale: 40, amount: 0.7, tint: [0.34, 0.31, 0.16] });
    addMacroVariation(this.m.yard as MeshStandardMaterial, { scale: 14, amount: 0.45, tint: [0.42, 0.4, 0.36] });
    addEdgeFade(this.m.yard as MeshStandardMaterial, this.yardBounds, 0.06); // borde definido losa / asfalto
    addMacroVariation(this.m.lot as MeshStandardMaterial, { scale: 18, amount: 0.5, tint: [0.36, 0.34, 0.3] });
    addAsphaltWear(this.m.lot as MeshStandardMaterial);
    addRadialFade(this.m.lot as MeshStandardMaterial, this.lotFade);
    addMacroVariation(this.m.field as MeshStandardMaterial, { scale: 70, amount: 0.7, tint: [0.42, 0.38, 0.26] });
    addAntiTile(this.m.field as MeshStandardMaterial);
    addRadialFade(this.m.field as MeshStandardMaterial, this.fieldFade);
    if (tier.tier !== 'low') addEdgeWear(this.m.paint as MeshStandardMaterial, { amount: 0.55 });
    for (const k of ['paint', 'sand', 'gravel'] as MatKey[]) (this.m[k] as MeshStandardMaterial).side = DoubleSide;
  }

  /** Color de planta: tolvas, bastidor, silo y tanque comparten el material de pintura. */
  setPaint(presetId: string): void {
    const p = this.cfg.colors.custom_color_presets.find((c) => c.id === presetId);
    if (p) (this.m.paint as MeshStandardMaterial).color.set(p.hex);
  }

  /** Avanza la textura de la banda (m/s → repeticiones). */
  get beltMap(): Texture | null {
    return (this.m.belt as MeshStandardMaterial).map;
  }

  /** Pintura del carril (depende del plan): reemplaza la textura anterior. */
  setLaneDecal(t: Texture): void {
    const m = this.m.laneDecal as MeshStandardMaterial;
    m.map?.dispose();
    m.map = t;
    m.alphaMap = t;
    m.needsUpdate = true;
  }

  /** Superficie única del carril (depende del plan): reemplaza la textura anterior. */
  setLaneSurface(t: Texture): void {
    const m = this.m.laneSurface as MeshStandardMaterial;
    m.map?.dispose();
    m.map = t;
    m.needsUpdate = true;
  }

  /** Suciedad del carril (depende del plan). */
  setGrime(t: Texture): void {
    const m = this.m.grime as MeshStandardMaterial;
    m.map?.dispose();
    m.map = t;
    m.needsUpdate = true;
  }

  /** Texturas PBR KTX2 por tier (después del primer frame). Las UV de suelo están en metros. */
  async upgrade(load: (name: string) => Promise<Texture>, tier: 'low' | 'medium' | 'high'): Promise<void> {
    // campo: foto aérea de pasto y piedras (Poly Haven, CC0; 15 × 15 m por repetición), en todos los tiers
    const ft = await new TextureLoader().loadAsync(`/tex/field_${tier === 'low' ? '512' : '1k'}.webp`);
    ft.colorSpace = SRGBColorSpace;
    ft.wrapS = ft.wrapT = RepeatWrapping;
    ft.anisotropy = 8;
    ft.repeat.set(1 / 15, 1 / 15);
    const fm = this.m.field as MeshStandardMaterial;
    fm.map = ft;
    fm.color.set('#ffffff');
    fm.needsUpdate = true;
    if (tier === 'low') return;
    const set = (k: MatKey, props: Partial<Record<'map' | 'normalMap' | 'roughnessMap', Texture>>, tile: number, color?: string) => {
      const m = this.m[k] as MeshStandardMaterial;
      for (const [slot, t] of Object.entries(props) as [keyof typeof props, Texture][]) {
        t.repeat.set(1 / tile, 1 / tile);
        (m as unknown as Record<string, Texture>)[slot] = t;
      }
      if (props.roughnessMap) m.roughness = 1;
      if (color) m.color.set(color);
      m.needsUpdate = true;
    };
    const high = tier === 'high';
    // Todas las texturas primero y después todos los cambios juntos, en la misma tarea: la escena recompila una sola vez
    // (y lo hace antes de dibujar, ver FiboScene.settle), sin frames intermedios con materiales a medio cambiar.
    const [ac, an, ar, gc] = await Promise.all(['asphalt_color', 'asphalt_normal', 'asphalt_rough', 'gravel_color'].map(load));
    const [gn, gvc] = high ? await Promise.all(['gravel_normal', 'galvanized_color'].map(load)) : [null, null];
    set('asphalt', { map: ac, normalMap: an, roughnessMap: ar }, 5, '#ffffff');
    set('lot', { map: ac.clone(), normalMap: an.clone(), roughnessMap: ar.clone() }, 5);
    // el asfalto KTX2 es oscuro: se aclara (lineal > 1) hasta el tono del pavimento de la foto
    (this.m.lot as MeshStandardMaterial).color.setRGB(1.0, 0.98, 0.94); // playón propio (ya no imita el pavimento de una foto)
    set('gravel', { map: gc }, 1.2, '#ffffff');
    if (gn && gvc) {
      set('gravel', { normalMap: gn }, 1.2);
      set('galv', { map: gvc }, 2, '#ffffff');
    }
  }

  all(): Material[] {
    return Object.values(this.m);
  }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    for (const m of this.all()) m.dispose();
  }
}
