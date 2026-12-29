const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../studio/experiments.js');
const T = require('../studio/timeline.js');
const S = require('../studio/settings.js');
const N = require('../studio/network.js');
const P = require('../studio/propagation.js');
const Series = require('../studio/series.js');

test('已存基准和载入副本都与编辑中的对象隔离，装板变化可追踪', () => {
  const a = S.restoreSettings();
  a.cfg[0].offset[1] = [5, 6];
  const copy = E.snapshot(a);
  const data = E.loadShelf(JSON.stringify({ plans: [{ name: '初值', state: copy }], index: 0 }));
  const b = S.restoreSettings(data.plans[data.index].state);
  a.cfg[0].offset[1][0] = 88;
  a.layers[1] = true;
  assert.equal(b.cfg[0].offset[1][0], 5);
  assert.deepEqual(E.allocation(a), { count: 216, boards: [0, 48, 0], total: 48 });
  assert.deepEqual(E.allocation(b), { count: 168, boards: [14, 0, 0], total: 14 });
  assert.ok(E.changes(a, b).includes('A 层算力'));
  assert.ok(E.parameterChanges(a, b).some((row) => row.join('|') === 'A 装板星|14|0'));
  b.cfg[0].offset[1][0] = 12;
  assert.equal(
    E.snapshot(S.restoreSettings(data.plans[0].state)).modelContent.cfg[0].offset[1][0],
    5,
  );
});
test('同历元第 600 秒保持每面首星装板，原有执行星仍可就地处理', () => {
  const m = S.restoreSettings();
  const before = Series.sample(m, 600);
  const list = () =>
    N.solve(m)
      .pos.filter((u) => u.layer === 0 && Number.isFinite(u.calc))
      .map((u) => u.tag);
  const orig = list();
  m.layers[1] = true;
  const mid = Series.sample(m, 600);
  Object.assign(m.cfg[0], { policy: 'scatter', qty: m.cfg[0].p });
  assert.deepEqual(list(), orig);
  assert.equal(mid.latency.toFixed(1), '298.7');
  assert.equal(before.latency.toFixed(1), '238.2');
  assert.equal(Series.sample(m, 600).latency, before.latency);
});
test('只旋转相机、显示路径、切换时间时沿用曲线，动力学与观测变更使曲线失效', () => {
  const m = S.restoreSettings(),
    key = E.signature(m);
  Object.assign(m, { az: 66, mesh: true, mission: true, viewframe: 'inertial', t: 650 });
  assert.equal(E.signature(m), key);
  for (const patch of [
    { epoch: m.epoch + 1000 },
    { layers: [true, true, false] },
    { prop: 'j2' },
    { elements: true, seed: true },
    { opt: { ...m.opt, cut: 10 } },
    { goal: 'A01-01' },
    { cross: false },
  ])
    assert.notEqual(E.signature({ ...m, ...patch }), key);
  m.prop = 'sgp';
  m.tle = P.parseTLE(m.linesTLE.join('\n'));
  assert.equal(E.epoch(m), m.tle.epoch);
  assert.equal(E.allocation(m).count, 1);
  assert.equal(E.signature(S.restoreSettings(E.snapshot(m))), E.signature(m));
});
test('时间轴选最久空档起点与最大有效时延，终点仅供回看', () => {
  const data = [
    [0, 0, null],
    [60, 1, 45],
    [120, 0, null],
    [180, 0, null],
    [240, 1, 84],
    [300, 1, 1000],
  ].map(([t, visible, latency]) => ({ t, visible, latency }));
  assert.deepEqual(T.extremes(data), { peak: 4, longest: { start: 2, duration: 120 } });
  assert.deepEqual(T.extremes(data.slice(0, 2)), {
    peak: null,
    longest: { start: 0, duration: 60 },
  });
  assert.deepEqual(T.extremes([]), { peak: null, longest: null });
});
test('读取方案时忽略旧版本与无效索引', () => {
  assert.deepEqual(
    E.loadShelf(JSON.stringify({ plans: [null, { name: 'x', state: {} }], index: 1 })),
    { plans: [], index: -1 },
  );
  assert.deepEqual(E.loadShelf('null'), { plans: [], index: -1 });
});
