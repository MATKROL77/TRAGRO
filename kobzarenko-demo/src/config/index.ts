// Punto único de acceso al JSON en el cliente. El build ya lo validó (vite.config.ts).
import raw from './kobzarenko-config.json';
import type { KzConfig } from './types';

export const CONFIG = raw as unknown as KzConfig;
