import { EffectComposer, N8AO, Bloom, SMAA, FXAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useStore } from '../state/store';
import { QUALITY_PRESETS } from '../render-kit/quality';
import { useLoadPhase } from './loadPhase';

/**
 * Post-procesado por nivel de calidad (no por escena): cambiar entre Estudio, Campo y Ruta no recrea
 * el compositor ni recompila sus shaders.
 *  - Alto: N8AO + bloom muy sutil (sólo reflejos por encima de 1,0) + viñeta leve + SMAA
 *  - Medio: N8AO a media resolución + SMAA
 *  - Bajo: sólo FXAA
 * Mapeo de tonos: neutro en Estudio y AgX en Campo y Ruta (salida sRGB).
 */
export function PostFX() {
  const quality = useStore((s) => s.quality);
  const p = QUALITY_PRESETS[quality];
  // AO y bloom entran después del primer cuadro con la máquina (no demoran la carga; no recompilan la escena)
  const ready = useLoadPhase((s) => s.interactive);
  // Estudio: mapeo neutro (Khronos PBR Neutral), el de los renders de producto: fondo blanco y pintura con contraste.
  // Campo y Ruta: AgX (cielo y sol con mucho rango).
  const studio = useStore((s) => s.scene === 'studio');
  return (
    <EffectComposer key={quality} multisampling={0} enableNormalPass={false}>
      {p.ao !== 'off' && ready ? <N8AO aoRadius={0.6} intensity={p.ao === 'full' ? 2.4 : 1.8} distanceFalloff={0.6} halfRes={p.ao !== 'full'} quality={p.ao === 'full' ? 'medium' : 'low'} /> : <></>}
      {p.bloom && ready ? <Bloom intensity={0.18} luminanceThreshold={1.0} luminanceSmoothing={0.12} mipmapBlur /> : <></>}
      <ToneMapping mode={studio ? ToneMappingMode.NEUTRAL : ToneMappingMode.AGX} />
      {p.bloom ? <Vignette offset={0.32} darkness={0.32} /> : <></>}
      {p.aa === 'smaa' ? <SMAA /> : <FXAA />}
    </EffectComposer>
  );
}
