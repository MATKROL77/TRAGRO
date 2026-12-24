// Datos comunes de la ronda 2: qué admite cada modelo (según el JSON de datos) y vistas calculadas desde __kz.plan().
export const MODELS = ['TZP-22', 'TZP-27', 'TZP-27-3', 'TZP-35', 'TZP-35-3', 'TZP-39', 'TZP-46'];
export const UNITS = {
  'TZP-22': ['tailgate', 'reloading_auger', 'manure_spreader'],
  'TZP-27': ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'],
  'TZP-27-3': ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'],
  'TZP-35': ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp'],
  'TZP-35-3': ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp'],
  'TZP-39': ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'],
  'TZP-46': ['tailgate', 'reloading_auger', 'manure_spreader', 'beet_clamp'],
};
export const TYRES = {
  'TZP-22': ['560_60_r22_5', '850_40_r26_5'],
  'TZP-27': ['560_60_r22_5', '650_50_r22_5', '650_55_r26_5', '710_50_r26_5', '850_40_r26_5'],
  'TZP-27-3': ['560_60_r22_5', '650_50_r22_5', '650_55_r26_5', '710_50_r26_5'],
  'TZP-35': ['560_60_r22_5', '650_50_r22_5', '650_55_r26_5', '710_50_r26_5', '850_40_r26_5'],
  'TZP-35-3': ['560_60_r22_5', '650_50_r22_5', '650_55_r26_5', '710_50_r26_5', '850_40_r26_5'],
  'TZP-39': ['560_60_r22_5', '650_50_r22_5', '650_55_r26_5'],
  'TZP-46': ['560_60_r22_5', '650_50_r22_5'],
};
export const STEER = ['TZP-27', 'TZP-27-3', 'TZP-35', 'TZP-35-3', 'TZP-39'];
export const DEF = { rear_unit: 'tailgate', shaft_set: false, extensions: false, cover: 'none', tyres: '560_60_r22_5', suspension: 'leaf', steering_axle: false };
const r2 = (v) => +v.toFixed(2);
const R = (a) => a.map((p) => p.map(r2));
// Vistas del equipo trasero, relativas al fin de la caja y a la punta del equipo.
export function rearViews(plan) {
  const bx0 = plan.body[0], rx = plan.rear[0], rtop = plan.rear[1];
  const span = bx0 - rx, c = (bx0 + rx) / 2, D = Math.max(9.5, span * 1.5 + 6, rtop * 2.2), hy = Math.max(2.1, rtop / 2);
  const v = {
    sideL: [[c, hy, -D - 3], [c, hy, 0]],
    sideR: [[c, hy, D + 3], [c, hy, 0]],
    back: [[rx - D - 2, hy + 0.3, 0.02], [bx0, hy, 0]],
    q3L: [[rx - D * 0.6, 3.2, -D * 0.9], [c, hy, 0]],
    q3R: [[rx - D * 0.6, 5.0, D * 0.9], [c, hy, 0]],
    top: [[c - 0.5, D * 1.2 + 4, -0.5], [c, 1.5, 0]],
    closeL: [[bx0 - 3.2, 1.8, -3.0], [bx0 - 0.3, 1.6, 0]],
    closeR: [[bx0 - 3.0, 1.4, 3.0], [bx0 - 0.3, 1.5, 0]],
    low: [[bx0 - 3.5, 0.5, 1.4], [bx0, 1.2, 0]],
    frontq: [[bx0 + 5, 5.5, -6], [c, hy, 0]],
    backClose: [[bx0 - 4.2, 1.7, 0.02], [bx0, 1.5, 0]],
    tip: [[rx - 2.5, rtop + 0.6, -4], [rx + 0.8, rtop - 0.7, 0]],
  };
  for (const k in v) v[k] = R(v[k]);
  return v;
}
export function genViews(plan, withTractor = false) {
  const x0 = plan.rear[0], x1 = withTractor ? plan.tractor[1] : plan.eye[0];
  const bx0 = plan.body[0], bx1 = plan.body[1], fl = plan.body[2], top = plan.body[3];
  const ax = plan.axles, amid = (ax[0] + ax[ax.length - 1]) / 2;
  const cx = (x0 + x1) / 2, L = x1 - x0, Rr = 0.95 * L + 3;
  const e = plan.eye[0];
  const v = {};
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    v[`lo${i * 45}`] = [[cx + Rr * Math.cos(a), 2.2, -Rr * Math.sin(a) + 0.02], [cx, 1.7, 0]];
    v[`hi${i * 45}`] = [[cx + Rr * 0.85 * Math.cos(a), 8.5, -Rr * 0.85 * Math.sin(a) + 0.02], [cx, 1.5, 0]];
  }
  Object.assign(v, {
    person: [[cx + 4, 1.7, -(L * 0.55 + 4)], [cx, 1.7, 0]],
    topDown: [[cx, Rr * 1.25, 0.02], [cx, 0, 0]],
    hitchL: [[e + 0.6, 1.9, -4.2], [e - 0.6, 0.9, 0]],
    hitchR: [[e + 0.8, 1.6, 4.2], [e - 0.6, 0.9, 0]],
    hitchTop: [[e + 0.2, 6.0, -0.6], [e + 0.2, 0.5, 0]],
    frontFace: [[bx1 + 7, 2.6, -0.02], [bx1, 2.3, 0]],
    frontQ: [[bx1 + 4.5, 3.0, -4.5], [bx1 - 0.5, 2.0, 0]],
    axlesL: [[amid + 0.4, 1.0, -5.6], [amid, 0.8, 0]],
    axlesR: [[amid - 0.4, 1.0, 5.6], [amid, 0.8, 0]],
    axlesLow: [[amid + 3.6, 0.4, -3.0], [amid, 0.75, 0]],
    underL: [[amid + 1.0, 0.28, -2.4], [amid - 0.6, 0.85, 0.4]],
    wheel1: [[ax[0] + 0.3, 0.8, -3.0], [ax[0], 0.65, -1.0]],
    fender: [[bx1 - 0.6, 1.6, -4.2], [(bx1 + ax[0]) / 2, 1.0, -0.9]],
    gate: [[bx0 - 5.5, 2.4, -2.4], [bx0, 2.2, 0]],
    gateBack: [[bx0 - 6.5, 2.4, 0.02], [bx0, 2.3, 0]],
    insideRear: [[bx0 - 0.5, top + 2.4, 0.3], [bx1 - 1, fl + 0.4, 0]],
    insideFront: [[bx1 + 0.5, top + 2.4, -0.3], [bx0 + 1, fl + 0.4, 0]],
    insideTop: [[(bx0 + bx1) / 2, top + 7, 0.3], [(bx0 + bx1) / 2, fl, 0]],
    topEdgeL: [[bx1 + 2.2, top + 1.3, -3.4], [bx1 - 1.6, top - 0.2, 0]],
    topEdgeRearL: [[bx0 - 2.4, top + 1.4, -3.4], [bx0 + 1.6, top - 0.2, 0]],
    frontTopL: [[bx1 + 3.4, top + 0.6, -2.4], [bx1 - 0.3, top - 0.5, 0]],
    frontTopR: [[bx1 + 3.2, top + 1.2, 2.6], [bx1 - 0.3, top - 0.5, 0]],
    roofSide: [[(bx0 + bx1) / 2, top + 1.2, -6.5], [(bx0 + bx1) / 2, top - 0.2, 0]],
  });
  if (plan.tractor) {
    const tr = plan.tractor, tc = (tr[0] + tr[1]) / 2;
    Object.assign(v, {
      tractorL: [[tc + 2, 2.2, -8], [tc, 1.5, 0]],
      tractorFront: [[tr[1] + 6.5, 2.0, -3.2], [tr[1] - 2, 1.4, 0]],
      tractorRearR: [[tr[0] - 1.5, 2.6, 6.5], [tc, 1.4, 0]],
      couplingL: [[e + 0.9, 1.5, -3.4], [e + 0.7, 0.8, 0]],
      couplingTop: [[e + 0.8, 5.0, -0.5], [e + 0.8, 0.5, 0]],
    });
  }
  for (const k in v) v[k] = R(v[k]);
  return v;
}
