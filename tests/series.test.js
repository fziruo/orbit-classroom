const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../studio/network.js');
const P = require('../studio/propagation.js');
const S = require('../studio/settings.js');
const T = require('../studio/series.js');

test('时间序列从历元起算，创建时冻结输入，分批取样与主画面逐点一致', () => {
  const m = S.restoreSettings();
  m.t = 225;
  m.layers[1] = true;
  const expected = { ...structuredClone(m), mission: true };
  const iter = T.create(m, { duration: 610, step: 300 });
  m.cfg[0].h = 850;
  m.opt.cut = 65;
  m.layers[1] = false;
  for (const t of [0, 300, 600, 610]) {
    const { done, value: row } = iter.next();
    assert.equal(done, false);
    const net = N.solve({ ...expected, t });
    assert.equal(row.t, t);
    assert.equal(row.visible, net.visible);
    assert.equal(row.links, net.edges.length);
    assert.equal(row.station, net.pos[net.start]?.tag ?? null);
    assert.equal(row.latency, net.end === -1 ? null : net.total);
    assert.equal(row.target, net.pos[net.end]?.tag ?? null);
    assert.equal(row.hops, net.end === -1 ? null : net.ways.length);
    assert.equal(row.failure, net.failure);
  }
  assert.equal(iter.next().done, true);
  assert.equal(m.t, 225);
});

test('显示开关不改变时序结果，按层分工与保持原装板方案可分开核对', () => {
  const m = S.restoreSettings();
  m.t = 600;
  const a = T.sample(m);
  assert.equal(a.hops, 0);
  assert.equal(a.target, 'A02-01');
  assert.equal(a.latency.toFixed(3), '238.192');
  assert.deepEqual(T.sample({ ...m, mission: true, mesh: true }), a);
  m.layers[1] = true;
  const ab = T.sample(m);
  assert.equal(ab.target, 'B06-02');
  assert.equal(ab.hops, 3);
  assert.equal(ab.latency.toFixed(3), '298.666');
  m.cfg[0].policy = 'scatter';
  assert.equal(T.sample(m).latency, a.latency);
  assert.equal(m.mission, false);
  assert.equal(m.mesh, false);
});

test('J₂ 序列跨积分检查点与任意时刻回看一致，缓存可独立复用', () => {
  const m = S.restoreSettings();
  m.prop = 'j2';
  Object.assign(m.cfg[0], { p: 2, s: 4, f: 1 });
  const rows = [...T.create(m, { duration: 1279, step: 167 })];
  const numerical = P.createJ2();
  for (const row of rows.reverse()) {
    assert.deepEqual(T.sample(m, row.t, numerical), row);
    assert.equal(row.maxEl, N.solve({ ...m, mission: true, t: row.t }).maxEl);
  }
});

test('无地面接入和星间不可达分别报告，失败不当成零时延', () => {
  const m = S.restoreSettings();
  m.layers[1] = true;
  m.cross = false;
  const rows = [...T.create(m, { duration: 5, step: 5 })];
  assert.ok(rows[0].visible > 0);
  assert.match(rows[0].failure, /无法连到/);
  assert.equal(rows[0].latency, null);
  assert.equal(rows[0].hops, null);
  assert.equal(rows[0].target, null);
  assert.equal(T.summarize(rows).reachability, 0);
  assert.equal(T.summarize(rows).meanLatency, null);
  m.opt.cut = 70;
  const row = T.sample(m);
  assert.equal(row.station, null);
  assert.equal(row.visible, 0);
  assert.match(row.failure, /无可接入卫星/);
});

test('SGP4 独立于星座接入层，首星和空场景都不报告任务时延或链路', () => {
  const m = S.restoreSettings();
  const tle = P.parseTLE(P.example.join('\n'));
  const sgp = { ...m, prop: 'sgp', tle, access: '2' };
  const original = structuredClone(tle.rec);
  for (const model of [
    sgp,
    { ...m, elements: true, seed: true },
    { ...m, layers: [false, false, false] },
  ]) {
    const rows = [...T.create(model, { duration: 60, step: 60 })];
    assert.deepEqual(T.sample(model), rows[0]);
    assert.equal(rows[0].links, 0);
    assert.equal(rows[0].taskEnabled, false);
    assert.equal(rows[0].latency, null);
    assert.equal(T.summarize(rows).reachability, null);
  }
  const check = N.solve({ ...sgp, mission: true, access: 'all', tle: structuredClone(tle) });
  assert.equal(T.sample(sgp).maxEl, check.maxEl);
  assert.deepEqual(tle.rec, original);
});

test('首尾空档与短尾段按实际时长计算，末点不参与累计，平均时延只计可达时段', () => {
  const rows = [
    { t: 0, visible: 0, latency: null },
    { t: 10, visible: 1, latency: 100 },
    { t: 20, visible: 1, latency: null },
    { t: 30, visible: 2, latency: 400 },
    { t: 35, visible: 0, latency: null },
    { t: 40, visible: 0, latency: null },
    { t: 50, visible: 1, latency: 800 },
  ];
  assert.deepEqual(T.summarize(rows), {
    duration: 50,
    coverage: 50,
    longestGap: 15,
    reachability: 30,
    meanLatency: 200,
  });
  assert.throws(() => T.summarize(rows.reverse()), RangeError);
});

test('空时段不给出比例，终点只取一次，非法步长不会死循环', () => {
  const m = S.restoreSettings();
  const at = (duration, step) => [...T.create(m, { duration, step })].map((row) => row.t);
  assert.deepEqual(at(0, 60), [0]);
  assert.deepEqual(at(30, 60), [0, 30]);
  assert.deepEqual(at(0.3, 0.1), [0, 0.1, 0.2, 0.3]);
  assert.equal(T.summarize([]).coverage, null);
  assert.equal(T.summarize([T.sample(m)]).reachability, null);
  for (const v of [-1, NaN, Infinity]) {
    assert.throws(() => T.create(m, { duration: v, step: 10 }), RangeError);
    assert.throws(() => T.create(m, { duration: 60, step: v }), RangeError);
  }
  assert.throws(() => T.create(m, { duration: 60, step: 0 }), RangeError);
});
