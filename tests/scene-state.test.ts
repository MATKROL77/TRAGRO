import { describe, expect, it } from 'vitest';
import { useStore } from '../src/state/store';

const st = () => useStore.getState();

describe('estado de escena (Ruta → Estudio/Campo)', () => {
  it('de Ruta a Estudio vuelve a la posición de trabajo', () => {
    st().setScene('studio');
    st().setScene('road');
    expect(st().pose).toBe('transport');
    st().setScene('studio');
    expect(st().pose).toBe('work');
  });
  it('si el usuario plegó a mano en Estudio, al volver de Ruta queda plegada', () => {
    st().setScene('studio');
    st().setPoseManual('transport');
    st().setScene('road');
    st().setScene('studio');
    expect(st().pose).toBe('transport');
    // desplegar a mano limpia la marca
    st().setPoseManual('work');
    st().setScene('road');
    st().setScene('studio');
    expect(st().pose).toBe('work');
  });
  it('Campo siempre trabaja desplegada y olvida el plegado manual', () => {
    st().setScene('studio');
    st().setPoseManual('transport');
    st().setScene('field');
    expect(st().pose).toBe('work');
    expect(st().poseManual).toBe(false);
  });
  it('las cotas de transporte arrancan apagadas y se prenden con el botón', () => {
    expect(st().showDims).toBe(false);
    st().toggle('showDims');
    expect(st().showDims).toBe(true);
    st().toggle('showDims');
  });
});
