// Vistas con nombre, calculadas a partir de __kz.plan() del modelo dibujado.
export function views(plan) {
  const x0 = plan.rear[0], x1 = plan.eye[0];
  const bx0 = plan.body[0], bx1 = plan.body[1], fl = plan.body[2], top = plan.body[3];
  const ax = plan.axles, amid = (ax[0] + ax[ax.length - 1]) / 2;
  const cx = (x0 + x1) / 2, L = x1 - x0, R = 1.3 * L + 2;
  const tr = plan.tractor;
  const tcx = (x0 + tr[1]) / 2, TL = tr[1] - x0, TR = 1.15 * TL + 2;
  return {
    // equipo trasero
    rearL: [[x0 - 6.5, 2.6, -6.5], [x0 - 0.6, 2.2, -0.6]],
    rearR: [[x0 - 6.0, 5.2, 6.0], [x0 - 0.6, 2.0, 0]],
    rearBack: [[x0 - 9.5, 2.4, 0.02], [x0, 2.4, 0]],
    rearSideL: [[x0 - 0.8, 2.2, -8.5], [x0 - 0.8, 2.4, 0]],
    rearSideR: [[x0 - 0.8, 2.2, 8.5], [x0 - 0.8, 2.4, 0]],
    rearTop: [[x0 - 2.5, 9.5, -2.5], [x0 - 0.3, 1.5, 0]],
    rearClose: [[x0 - 3.4, 1.9, -2.6], [x0 - 0.2, 1.7, 0]],
    rearCloseR: [[x0 - 3.2, 1.4, 2.8], [x0 - 0.2, 1.6, 0]],
    rearLow: [[x0 - 3.0, 0.6, 1.2], [x0 + 0.3, 1.2, 0]],
    rearWideL: [[x0 - 9, 4.0, -11], [x0 - 1.5, 2.6, -1.5]],
    // secuencia
    actWide: [[x0 - 13, 7, -15], [x0 - 3, 1.5, 0]],
    actAuger: [[x0 - 11, 9, -17], [x0, 1.5, -2]],
    actFan: [[x0 - 26, 17, -21], [x0 - 7, 0.5, 0]],
    actInside: [[x0 - 5, top + 5, -0.3], [cx - 1, fl + 0.3, 0]],
    actInsideFront: [[bx1 + 4, top + 5, -0.3], [cx - 2, fl + 0.3, 0]],
    actSide: [[x0 - 2, 2.4, -15], [x0 - 2, 2.4, 0]],
    actRearClose: [[x0 - 5.5, 3.2, -4.5], [x0 - 0.5, 2.2, 0]],
    actPileBack: [[x0 - 16, 2.0, 0.5], [x0, 1.8, 0]],
    // generales
    q3frontL: [[cx + R * 0.7, 3.2, -R * 0.7], [cx, 1.7, 0]],
    q3rearL: [[cx - R * 0.7, 3.2, -R * 0.7], [cx, 1.7, 0]],
    q3rearR: [[cx - R * 0.7, 3.2, R * 0.7], [cx, 1.7, 0]],
    q3frontR: [[cx + R * 0.7, 3.2, R * 0.7], [cx, 1.7, 0]],
    sideL: [[cx, 1.9, -R], [cx, 1.8, 0]],
    sideR: [[cx, 1.9, R], [cx, 1.8, 0]],
    front: [[x1 + R * 0.7, 2.2, 0.02], [cx, 2.0, 0]],
    back: [[x0 - R * 0.7, 2.2, 0.02], [cx, 2.0, 0]],
    highL: [[cx + R * 0.45, 9, -R * 0.6], [cx, 1.8, 0]],
    highRearL: [[cx - R * 0.45, 9, -R * 0.6], [cx, 1.8, 0]],
    topDown: [[cx, R * 1.2, 0.02], [cx, 0, 0]],
    // cuerpo / lona / suplementos
    topEdgeL: [[bx1 + 2.2, top + 1.3, -3.4], [bx1 - 1.6, top - 0.2, 0]],
    topEdgeRearL: [[bx0 - 2.4, top + 1.4, -3.4], [bx0 + 1.6, top - 0.2, 0]],
    frontTopClose: [[bx1 + 3.4, top + 0.6, -2.4], [bx1 - 0.3, top - 0.5, 0]],
    frontTopCloseR: [[bx1 + 3.2, top + 1.2, 2.6], [bx1 - 0.3, top - 0.5, 0]],
    frontFace: [[bx1 + 6.5, 2.6, -0.02], [bx1, 2.5, 0]],
    insideFromRear: [[bx0 - 0.5, top + 2.2, 0.3], [bx1 - 1, fl + 0.4, 0]],
    insideFromFront: [[bx1 + 0.5, top + 2.2, -0.3], [bx0 + 1, fl + 0.4, 0]],
    roofSide: [[cx, top + 0.9, -6.5], [cx, top - 0.2, 0]],
    // tren rodante
    axlesL: [[amid + 0.4, 1.0, -5.6], [amid, 0.8, 0]],
    axlesR: [[amid - 0.4, 1.0, 5.6], [amid, 0.8, 0]],
    axlesLow: [[amid + 3.6, 0.4, -3.0], [amid, 0.75, 0]],
    axlesLowRear: [[amid - 4.2, 0.45, -2.2], [amid, 0.75, 0]],
    axlesFront: [[ax[0] + 4.5, 0.9, -0.3], [ax[0], 0.7, 0]],
    axlesBack: [[ax[ax.length - 1] - 4.5, 0.9, 0.3], [ax[ax.length - 1], 0.7, 0]],
    axlesTop: [[amid, 9.5, -0.6], [amid, 0, 0]],
    underL: [[amid + 1.0, 0.28, -2.4], [amid - 0.6, 0.85, 0.4]],
    underFromFront: [[bx1 - 0.6, 0.5, -0.9], [amid, 0.8, 0]],
    wheel1: [[ax[0] + 0.2, 0.8, -3.2], [ax[0], 0.65, -1.0]],
    wheelLast: [[ax[ax.length - 1] - 0.2, 0.8, -3.2], [ax[ax.length - 1], 0.65, -1.0]],
    fenderToolbox: [[bx1 - 0.6, 1.6, -4.2], [(bx1 + ax[0]) / 2, 1.0, -0.9]],
    // enganche
    hitchL: [[x1 + 0.3, 1.9, -4.6], [x1 - 0.6, 0.9, 0]],
    hitchR: [[x1 + 0.6, 1.6, 4.4], [x1 - 0.6, 0.9, 0]],
    hitchTop: [[x1 + 0.2, 6.5, -0.6], [x1 + 0.2, 0.5, 0]],
    hitchLow: [[x1 + 1.0, 0.5, -2.4], [x1 - 0.2, 0.75, 0]],
    couplingL: [[x1 + 0.9, 1.5, -3.4], [x1 + 0.7, 0.8, 0]],
    couplingR: [[x1 + 0.9, 1.4, 3.4], [x1 + 0.7, 0.8, 0]],
    couplingTop: [[x1 + 0.8, 5.0, -0.5], [x1 + 0.8, 0.5, 0]],
    // con tractor
    tQ3frontL: [[tcx + TR * 0.72, 4.2, -TR * 0.7], [tcx, 1.5, 0]],
    tQ3rearL: [[tcx - TR * 0.72, 4.2, -TR * 0.7], [tcx, 1.5, 0]],
    tSideL: [[tcx, 1.8, -TR], [tcx, 1.7, 0]],
    tSideR: [[tcx, 1.8, TR], [tcx, 1.7, 0]],
    tTop: [[tcx, TR * 1.15, 0.02], [tcx, 0, 0]],
    tractorL: [[(tr[0] + tr[1]) / 2 + 2, 2.2, -8], [(tr[0] + tr[1]) / 2, 1.5, 0]],
    tractorFront: [[tr[1] + 6.5, 2.0, -3.2], [tr[1] - 2, 1.4, 0]],
    tractorRearR: [[tr[0] - 1.5, 2.6, 6.5], [(tr[0] + tr[1]) / 2, 1.4, 0]],
  };
}
