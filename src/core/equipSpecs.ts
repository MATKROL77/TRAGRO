/**
 * Ficha técnica del equipamiento agregado (equipamiento.json): una fila por opción elegida y el
 * aviso legal en línea de la plataforma elevadora rebatible cuando el conjunto se pasa de largo.
 * Sin opciones nuevas elegidas no agrega nada (los tipos de siempre quedan idénticos).
 */
import { groupDef } from './catalog';
import { computeLayout, ISO_EXTRA_M, type Layout } from './layout';
import { counts } from './rules';
import type { Config, Tx } from './types';
import type { LegalCheck, SpecExtra, TechAviso } from './specs';

export function equipSpecs(cfg: Config, layout: Layout, checks: LegalCheck[]): { extra: SpecExtra[]; avisos: TechAviso[] } {
  const s = cfg.sel;
  const extra: SpecExtra[] = [];
  const avisos: TechAviso[] = [];
  const optName = (g: string): Tx | undefined => groupDef(g)?.opciones?.find((o) => o.id === s[g])?.name;
  const txt = (key: string, params: Record<string, string | number> = {}, tx?: Tx) => extra.push({ key, value: 0, unit: 'txt', params, tx });

  const lift = s.plataformaElevadora;
  if (lift === 'rebatible' || lift === 'retractil') {
    txt('elevadora', { cap: Number(s.capElevadora ?? 1500) }, optName('plataformaElevadora'));
    if (s.mandoElevadora === 'remoto') txt('mandoElevadora');
    const largo = checks.find((c) => c.id === 'largo');
    if (lift === 'rebatible' && largo && largo.level === 'bad') {
      avisos.push({
        id: 'elevadora-largo',
        level: 'bad',
        grupos: ['plataformaElevadora'],
        msg: 'aviso.elevadoraLargo',
        params: {
          totalM: largo.value,
          limiteM: largo.limit,
          excesoM: Math.round((largo.value - largo.limit) * 100) / 100,
        },
      });
    }
  }
  if (s.bascula === true) txt('bascula');
  if (s.presionNeumaticos === true) txt('presionNeumaticos', { n: counts(cfg).ruedas });
  if (s.patas === 'dosVelocidades') txt('patas');
  if (s.chasisGalvanizado === true) txt('chasisGalvanizado');
  if (s.gps === true) txt('gps');
  if (s.camaraRetroceso === true) txt('camaraRetroceso');
  if (s.protLaterales === 'aluminio') txt('protLaterales');
  if (s.portapallets === true) txt('portapallets');
  if (cfg.tipo === 'plataforma') {
    if (s.rampas === true) txt('rampas');
    const tw = String(s.twistlocks ?? 'sin');
    if (tw !== 'sin')
      extra.push({
        key: 'twistlocks',
        value: tw === '2040' ? 8 : 4,
        unit: 'u',
      });
    if (s.guinche === true) txt('guinche');
    if (s.kitAmarre === true) txt('kitAmarre');
  }
  if (cfg.tipo === 'furgon') {
    if (s.puertaLateral === true) txt('puertaLateral');
    if (s.isotermica === true && s.variante !== 'sider') {
      const seco = computeLayout({ ...cfg, sel: { ...s, isotermica: false } }).volumeM3 ?? 0;
      const menos = Math.max(0, Math.round((seco - (layout.volumeM3 ?? seco)) * 10) / 10);
      txt('isotermica', {
        esp: Math.round((0.02 + ISO_EXTRA_M) * 1000),
        menos,
      });
    }
    if (s.kitAmarreSider === true && s.variante === 'sider') txt('kitAmarreSider');
  }
  if (cfg.tipo === 'tolva' && s.sinfin === true) txt('sinfin');
  if (cfg.tipo === 'batea' && s.portonNeumatico === true) txt('portonNeumatico');
  return { extra, avisos };
}
