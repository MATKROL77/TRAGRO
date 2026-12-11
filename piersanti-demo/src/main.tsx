// primero: pedidos del camino crítico del 3D en paralelo con el resto del JS (efecto al importar)
import './boot/preload';
// el visor 3D (chunk aparte) se pide ya, en paralelo con el resto del arranque
void import('./three/Viewer');
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/open-sans';
import '@fontsource-variable/figtree';
import './ui/styles.css';
import { App } from './ui/App';
import { bootstrap } from './state/bootstrap';

bootstrap().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});

// Ganchos para pruebas automatizadas (Playwright): estado y métricas del visor.
import { useStore } from './state/store';
import { runtime } from './three/runtime';
(window as unknown as { __sp: unknown }).__sp = { store: useStore, runtime };
