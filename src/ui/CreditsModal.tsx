import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { CREDITS } from '@/data/credits';
import { Modal } from './primitives';

/** Más → Créditos: autor, fuente y licencia de cada recurso de terceros. */
export function CreditsModal() {
  const { t } = useI18n();
  const open = useStore((s) => s.ui.modal === 'creditos');
  const setUi = useStore((s) => s.setUi);
  return (
    <Modal open={open} onClose={() => setUi({ modal: null })} title={t('top.creditos')} wide>
      <p className="credits-intro">{t('creditos.intro')}</p>
      <div className="credits-scroll">
        <table className="tabla credits">
          <thead>
            <tr>
              <th>{t('creditos.recurso')}</th>
              <th>{t('creditos.autor')}</th>
              <th>{t('creditos.fuente')}</th>
              <th>{t('creditos.licencia')}</th>
            </tr>
          </thead>
          <tbody>
            {CREDITS.map((c) => (
              <tr key={c.recurso}>
                <td>{c.recurso}</td>
                <td>{c.autor}</td>
                <td>{c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer">{c.fuente}</a> : c.fuente}</td>
                <td>{c.licencia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
