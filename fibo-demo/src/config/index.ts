// Punto único de acceso al JSON en el cliente. El build ya lo validó (vite.config.ts).
import raw from './fibo-collect-config.json';
import type { FiboConfig } from './types';

export const CONFIG = raw as unknown as FiboConfig;
