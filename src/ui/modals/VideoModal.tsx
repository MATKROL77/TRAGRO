import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { configHash } from '@/core/serialize';
import { planVideo } from '@/core/videoPlan';
import { useI18n } from '@/i18n';
import { useStore } from '@/state/store';
import { whenModelCurrent } from '@/three/capture';
import type { VideoFormat, VideoResult } from '@/three/video/record';
import { Icon } from '../Icon';
import { Button, Modal } from '../primitives';

type Phase = 'elegir' | 'creando' | 'listo' | 'error' | 'sin-soporte';

function saveFile(url: string, name: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Video automático de la configuración: se elige el formato, se arma a la vista y se descarga solo. */
export default function VideoModal() {
  const { t, lang } = useI18n();
  const config = useStore((s) => s.config);
  const units = useStore((s) => s.ui.unidades);
  const setUi = useStore((s) => s.setUi);
  const [format, setFormat] = useState<VideoFormat>('horizontal');
  const [phase, setPhase] = useState<Phase>('elegir');
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState<{ url: string; file: File } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const job = useRef<AbortController | null>(null);
  const n = useMemo(() => planVideo(config).steps.length, [config]);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);

  const start = useCallback(async () => {
    const el = canvas.current;
    if (!el || job.current) return;
    const ctl = new AbortController();
    job.current = ctl;
    setFile(null);
    setProgress(0);
    setPhase('creando');
    try {
      const [{ recordVideo }] = await Promise.all([import('@/three/video/record'), whenModelCurrent()]);
      const r: VideoResult = await recordVideo(config, { format, lang, units, canvas: el, signal: ctl.signal, onProgress: setProgress });
      const name = `semirremolque-${configHash(config)}${format === 'vertical' ? '-vertical' : ''}.${r.ext}`;
      const f = new File([r.blob], name, { type: r.blob.type });
      const url = URL.createObjectURL(f);
      saveFile(url, name);
      setFile({ url, file: f });
      setPhase('listo');
    } catch (e) {
      if (ctl.signal.aborted) setPhase('elegir');
      else {
        console.error('[configurador] no se pudo crear el video', e);
        setPhase(e instanceof Error && e.message === 'sin-codec' ? 'sin-soporte' : 'error');
      }
    } finally {
      job.current = null;
    }
  }, [config, format, lang, units]);

  // Cerrar mientras se arma lo cancela y vuelve a la elección; si no, cierra la ventana.
  const close = () => (job.current ? job.current.abort() : setUi({ modal: null }));
  const canShare = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file.file] });
  const busy = phase === 'creando';

  const footer =
    phase === 'creando' ? (
      <Button icon="x" onClick={close} data-testid="video-cancelar">
        {t('video.cancelar')}
      </Button>
    ) : phase === 'listo' && file ? (
      <>
        <Button onClick={() => setPhase('elegir')} data-testid="video-otro">
          {t('video.otro')}
        </Button>
        <Button variant={canShare ? 'secundario' : 'primario'} icon="descargar" onClick={() => saveFile(file.url, file.file.name)} data-testid="video-descargar">
          {t('video.descargar')}
        </Button>
        {canShare ? (
          <Button variant="primario" icon="compartir" onClick={() => void navigator.share({ files: [file.file] }).catch(() => undefined)} data-testid="video-compartir">
            {t('video.compartir')}
          </Button>
        ) : null}
      </>
    ) : (
      <Button variant="primario" icon="video" onClick={() => void start()} data-testid="video-crear">
        {t('video.crear')}
      </Button>
    );

  return (
    <Modal open onClose={close} title={t('video.titulo')} footer={footer}>
      <div className="video" data-testid="video" data-fase={phase}>
        {phase === 'creando' || phase === 'listo' ? null : (
          <>
            <p className="muted">{t('video.intro')}</p>
            <div className="video-formats" role="radiogroup" aria-label={t('video.formato')}>
              {(['horizontal', 'vertical'] as const).map((f) => (
                <button key={f} type="button" role="radio" aria-checked={format === f} className={`video-format ${format === f ? 'is-on' : ''}`} onClick={() => setFormat(f)} data-testid={`video-${f}`}>
                  <i className={`video-shape is-${f}`} aria-hidden="true" />
                  <span>
                    <b>{t(`video.${f}`)}</b>
                    <small>{t(`video.${f}Uso`)}</small>
                  </span>
                </button>
              ))}
            </div>
            <p className="video-count">{n ? t(n === 1 ? 'video.pasos.one' : 'video.pasos.other', { n }) : t('video.sinPasos')}</p>
            {phase === 'error' || phase === 'sin-soporte' ? (
              <p className="callout warn" role="alert">
                <Icon name="alerta" size={18} />
                {t(phase === 'error' ? 'video.error' : 'video.noSoporta')}
              </p>
            ) : null}
          </>
        )}
        <div className={`video-stage is-${format}`} hidden={phase !== 'creando' && phase !== 'listo'}>
          <canvas ref={canvas} hidden={!busy} aria-hidden="true" />
          {phase === 'listo' && file ? <video src={file.url} controls playsInline muted autoPlay loop aria-label={t('video.titulo')} data-testid="video-final" /> : null}
        </div>
        <div aria-live="polite">
          {busy ? (
            <div className="video-progress">
              <p>
                <b>{t('video.generando')}</b> <span className="tnum">{Math.round(progress * 100)}%</span>
              </p>
              <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t('video.generando')}>
                <i style={{ width: `${progress * 100}%` }} />
              </div>
              <p className="muted">{t('video.aviso')}</p>
            </div>
          ) : null}
          {phase === 'listo' ? (
            <p className="video-done">
              <Icon name="check" size={18} />
              <span>
                <b>{t('video.listo')}</b> {t('video.listoTexto')}
              </span>
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
