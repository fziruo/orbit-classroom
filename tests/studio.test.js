const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../src/mechanics.js');
const D = require('../src/evaluation.js');
const P = require('../studio/propagation.js');
const N = require('../studio/network.js');
const S = require('../studio/settings.js');
const close = (x, y, tol = 1e-8) => assert.ok(Math.abs(x - y) < tol, x + ' ≠ ' + y);
test('SGP4 历元和 120 分钟的 TEME 状态对照 Vallado 06251', () => {
  const { rec } = P.parseTLE(P.example.join('\n'));
  for (const [minutes, reference] of [
    [0, [3988.31022699, 5498.96657235, 0.90055879, -3.290032738, 2.35765282, 6.496623475]],
    [120, [-3935.69800083, 409.10980837, 5471.33577327, -3.374784183, -6.635211043, -1.942056221]],
  ]) {
    P.tleState(rec, minutes * 60).forEach((x, k) => close(x, reference[k], k < 3 ? 1e-5 : 1e-7));
  }
});

test('拒绝行号或校验和错误的 TLE', () => {
  const [a, b] = P.example;
  assert.throws(() => P.parseTLE([b, a].join('\n')), /行长/);
  assert.throws(() => P.parseTLE(a.slice(0, -1) + '0\n' + b), /校验和/);
});

test('椭圆、圆轨道与赤道退化情形可由状态向量和修正等角根数还原', () => {
  for (const [i, e] of [
    [53, 0],
    [0, 0],
    [0, 0.045],
    [113, 0.06],
    [180, 0.03],
  ]) {
    const l = D.shell(1, 1, { h: 1200, i, e, o: 66, w: 25, u: 113 });
    const q = O.state(l);
    const restored = [P.cartesian(q)];
    if (i !== 180) restored.push(P.fromMEE(P.toMEE(l)));
    for (const elements of restored) {
      const rv = O.state({ ...elements, p: 1, s: 1, f: 0 });
      q.forEach((x, j) => close(rv[j], x));
    }
  }
});

test('J₂ 积分不受回放顺序或同名卫星的旧参数影响', () => {
  const integrate = P.createJ2();
  const layer = D.shell(1, 1);
  const at = (l, t) => integrate(l, 0, 0, t, 'A01-01');
  assert.deepEqual(at(layer, 0), O.state(layer));
  const a = at(layer, 731.5);
  assert.ok(Math.hypot(...P.minus(a, O.state(layer, 731.5)).slice(0, 3)) > 0.01);
  at(layer, 7560);
  assert.deepEqual(at(layer, 731.5), a);
  const higher = { ...layer, h: 900 };
  assert.deepEqual(at(higher, 731.5), P.createJ2()(higher, 0, 0, 731.5, 'A01-01'));
});

test('双层任务由接入星经同面、跨层链路传给计算星，再原路回传', () => {
  const m = S.restoreSettings();
  m.layers[1] = true;
  m.mission = true;
  const result = N.solve(m);
  assert.equal(result.pos.length, 216);
  assert.deepEqual(result.stats, [168, 180, 38]);
  assert.deepEqual(
    result.path.map((i) => result.pos[i].tag),
    ['A01-03', 'A01-02', 'B04-04'],
  );
  assert.deepEqual(
    result.steps.map((s) => s.kind),
    ['up', 'out', 'out', 'calc', 'back', 'back', 'down'],
  );
  close(
    result.steps.reduce((sum, s) => sum + s.dt, 0),
    result.total,
  );
  close(result.total, 267.0818939840985);
  const disconnected = N.solve({ ...m, cross: false });
  assert.equal(disconnected.end, -1);
  assert.deepEqual(disconnected.path, []);
  assert.equal(disconnected.stats[2], 0);
});

test('自定义面偏置、手工装板和视角可从原有格式恢复，非法目标退回自动选星', () => {
  const m = S.restoreSettings();
  Object.assign(m.cfg[0], {
    kind: 'free',
    policy: 'manual',
    units: '2' + '0'.repeat(575),
    offset: { 1: [15, -30] },
    spread: 180,
    phase: 12,
  });
  m.viewframe = 'rtn';
  m.goal = 'A01-02';
  const data = S.serializeSettings(m, { details: true, readout: true });
  const restored = S.restoreSettings(JSON.parse(data));
  assert.deepEqual(restored.cfg, m.cfg);
  assert.equal(restored.viewframe, 'rtn');
  assert.equal(restored.readout, true);
  const r = N.solve(restored);
  assert.equal(r.goal, 'auto');
  assert.equal(r.pos[0].calc, 24);
  assert.equal(r.pos[1].calc, Infinity);
  assert.equal(restored.goal, m.goal);
});

test('单星显示、全部隐藏和 TLE 模式不产生虚构的链路', () => {
  const model = { ...S.restoreSettings(), mesh: true };
  for (const [m, count] of [
    [{ ...model, elements: true, seed: true }, 1],
    [{ ...model, layers: [false, false, false] }, 0],
    [{ ...model, prop: 'sgp', tle: P.parseTLE(P.example.join('\n')) }, 1],
  ]) {
    const r = N.solve(m);
    assert.equal(r.pos.length, count);
    assert.equal(r.edges.length, 0);
  }
});
