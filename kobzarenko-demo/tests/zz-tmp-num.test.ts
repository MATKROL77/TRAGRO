import { it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig } from '../src/config/types';
import { collisionBoxes, computePlan } from '../src/three/plan';
const cfg = raw as unknown as KzConfig;
it('nums', () => {
  const T = cfg.visual_details.trailer;
  console.log('T', JSON.stringify({ rail_z: T.rail_z, rail_w: T.rail_w, rail_h: T.rail_h, bumper_y: T.bumper_y, bumper_h: T.bumper_h, light_bar_h: T.light_bar_h, stand_x: T.stand_x, wall: T.wall }));
  for (const id of ['TZP-22', 'TZP-39', 'TZP-46']) for (const unit of ['reloading_auger', 'beet_clamp']) {
    const p = computePlan(cfg, { ...cfg.defaults, model: id, rear_unit: unit, cover: 'platform', suspension: 'hydraulic' });
    const f = (n: number) => +n.toFixed(2);
    const bx = collisionBoxes(cfg, p, true).filter((b) => /^(stand|ladder|toolbox|lightbar|bumper|rear:|hyd)/.test(b.name)).map((b) => `${b.name}[x ${f(b.xMin)}..${f(b.xMax)} y ${f(b.yMin)}..${f(b.yMax)} z ${f(b.zMin)}..${f(b.zMax)}]`);
    console.log(id, unit, JSON.stringify({ bx0: f(p.body.x0), bx1: f(p.body.x1), floorY: f(p.body.floorY), halfIn: f(p.body.halfIn), halfOut: f(p.body.halfOut), cx0: f(p.chassis.x0), cbot: f(p.chassis.bottom), ctop: f(p.chassis.top), lightBarY: f(p.lightBarY), axles: p.axles.map((a) => f(a.x)), r: f(p.tyre.r), gap: f(p.fender.gap), wheelZ: f(p.wheelZ), tw: f(p.tyre.w), path: p.rear.path.map((q) => [f(q.x), f(q.y), f(q.z)]) }));
    console.log(bx.join('\n'));
  }
});
it('auger', () => {
  const p = computePlan(cfg, { ...cfg.defaults, model: 'TZP-39', rear_unit: 'reloading_auger' });
  const f = (n: number) => +n.toFixed(2);
  console.log(collisionBoxes(cfg, p, true).filter((b) => /^(auger|rear:)/.test(b.name)).map((b) => `${b.name}[x ${f(b.xMin)}..${f(b.xMax)} y ${f(b.yMin)}..${f(b.yMax)} z ${f(b.zMin)}..${f(b.zMax)}]`).join('\n'));
  const q = computePlan(cfg, { ...cfg.defaults, model: 'TZP-22', rear_unit: 'beet_clamp' });
  console.log(collisionBoxes(cfg, q, true).filter((b) => /^(conveyor:arm|conveyor:cross|rear:)/.test(b.name)).map((b) => `${b.name}[x ${f(b.xMin)}..${f(b.xMax)} y ${f(b.yMin)}..${f(b.yMax)} z ${f(b.zMin)}..${f(b.zMax)}]`).join('\n'));
});
