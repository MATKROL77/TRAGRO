import { useEffect, useState } from 'react';

const MARKS = ['js-ready', 'manifest', 'lod2-visible', 'lod0-visible', 'interactive'];
const DEBUG = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';

/** ?debug=1: tiempos de carga (performance.mark) arriba a la izquierda del visor. */
export function LoadMarks() {
  const [rows, setRows] = useState<[string, number][]>([]);
  useEffect(() => {
    if (!DEBUG) return;
    const id = window.setInterval(() => {
      const r = MARKS.map((m) => [m, performance.getEntriesByName(m, 'mark')[0]?.startTime ?? -1] as [string, number]);
      setRows(r);
      if (r.every(([, v]) => v >= 0)) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, []);
  if (!DEBUG) return null;
  return (
    <div className="load-marks" aria-hidden>
      {rows.map(([k, v]) => (
        <div key={k}>
          <span>{k}</span> <strong>{v < 0 ? '…' : `${(v / 1000).toFixed(2)} s`}</strong>
        </div>
      ))}
    </div>
  );
}
