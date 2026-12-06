// Biblioteca de materiales compartidos. Colores de colors.materials y visual_details.colors.
import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, type Material, type Texture } from 'three';
import type { FiboConfig } from '../config/types';
import type { TierSettings } from './quality';
import { beltTexture, gridAlpha, logoTexture, noiseTexture, radialFade, radialShadow, screenTexture } from './textures';
import logoSvg from '../assets/brand/fibointercon_globe-square.min.svg?raw';

export type MatKey =
  | 'paint' | 'hopperDark' | 'galv' | 'convFrame' | 'belt' | 'rubber' | 'kiosk' | 'screen' | 'screenBezel'
  | 'concrete' | 'asphalt' | 'marking' | 'mesh' | 'ground' | 'sand' | 'gravel' | 'water' | 'grating'
  | 'pickup' | 'glass' | 'tyre' | 'bigBag' | 'ibc' | 'generator' | 'motor' | 'coverAuto' | 'coverPvc'
  | 'logo' | 'darkMetal' | 'ghost' | 'shadow' | 'dimLine';

export class MaterialLib {
  readonly m: Record<MatKey, Material>;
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

    const std = (hex: string, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
      Object.assign(new MeshStandardMaterial({ color: new Color(hex), roughness, metalness }), extra);

    this.m = {
      paint: std(C.plant_paint.hex, 0.5, 0.15),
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
      water: std(V.water, 0.15, 0.1),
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
      ghost: new MeshBasicMaterial({ color: new Color(B.accent.hex), transparent: true, opacity: 0.22, depthWrite: false }),
      shadow: new MeshBasicMaterial({ color: 0x000000, alphaMap: shadow, transparent: true, opacity: vd.site.contact_shadow_opacity, depthWrite: false }),
      dimLine: new MeshBasicMaterial({ color: new Color(V.dimension_line), depthTest: false, transparent: true }),
    };
    (this.m.paint as MeshStandardMaterial).side = DoubleSide;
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

  all(): Material[] {
    return Object.values(this.m);
  }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    for (const m of this.all()) m.dispose();
  }
}
