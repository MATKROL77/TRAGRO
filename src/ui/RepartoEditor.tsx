import { compartmentLiters, MIN_COMPARTMENT_L, parseReparto, setCompartment } from '@/core/tank';
import type { GroupDef } from '@/core/types';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { Slider } from './primitives';

/**
 * Litros por compartimento de la cisterna: una barra con el reparto y un deslizador por
 * compartimento. Al mover uno, los demás se reacomodan para que siempre sumen la capacidad.
 */
export function RepartoEditor({ group }: { group: GroupDef }) {
  const { t, tx, lit } = useI18n();
  const cfg = useStore((s) => s.config);
  const setOption = useStore((s) => s.setOption);
  const n = Number(cfg.sel.compartimentos ?? 1);
  const litros = Number(cfg.sel.capacidad ?? 30000);
  const shares = parseReparto(cfg.sel.reparto, n);
  const liters = compartmentLiters(shares, litros);
  const name = tx(group.name);
  const set = (v: string) => setOption(group.id, v, group.foco ?? 'ninguno');
  return (
    <section className="group reparto" aria-label={name} data-testid="reparto">
      <div className="group-head">
        <h3>{name}</h3>
        <span className="valor">{t('reparto.total', { litros: lit(litros) })}</span>
      </div>
      {n > 1 && group.ayuda ? <p className="group-help">{tx(group.ayuda)}</p> : null}
      <div className="reparto-bar" aria-hidden="true">
        {shares.map((share, i) => (
          <span key={i} style={{ flexGrow: share }} className={`rc rc${i % 6}`}>
            {i + 1}
          </span>
        ))}
      </div>
      {n > 1
        ? liters.map((l, i) => (
            <div className="reparto-row" key={`${n}-${i}`} data-comp={i + 1}>
              <div className="group-head">
                <span className="nombre">{t('reparto.compartimento', { n: i + 1 })}</span>
                <span className="valor">{lit(l)}</span>
              </div>
              <Slider value={l} min={MIN_COMPARTMENT_L} max={litros - (n - 1) * MIN_COMPARTMENT_L} step={250} label={t('reparto.compartimento', { n: i + 1 })} format={(x) => lit(x)} onChange={(v) => set(setCompartment(shares, i, v, litros).join(','))} />
            </div>
          ))
        : null}
      {n > 1 ? (
        <button type="button" className="btn btn-fantasma btn-sm" onClick={() => set('')} data-testid="reparto-parejo">
          {t('reparto.parejo')}
        </button>
      ) : null}
    </section>
  );
}
