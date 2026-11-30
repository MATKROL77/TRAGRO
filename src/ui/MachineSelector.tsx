import { useStore } from '../state/store';
import { useT } from '../i18n/useT';
import { FAMILIES } from '../domain/catalog';
import { FamilyGlyph } from './ConfigPanel';

/** Selector de máquina (arriba): sembradora, cabezal, pulverizadora, tolva, mixer. */
export function MachineSelector({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const family = useStore((s) => s.config.family);
  const setFamily = useStore((s) => s.setFamily);
  return (
    <nav className={`msel${compact ? ' msel-compact' : ''}`} aria-label={t('families.label')}>
      <div className="msel-track" role="radiogroup" aria-label={t('families.label')}>
        {FAMILIES.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={family === f}
            className={`msel-btn${family === f ? ' is-selected' : ''}`}
            onClick={() => setFamily(f)}
            title={t(`families.${f}.name`)}
            data-testid={`machine-${f}`}
          >
            <span className="msel-ico" aria-hidden><FamilyGlyph family={f} scale={1.1} /></span>
            <span className="msel-name">{t(`families.${f}.short`)}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
