const test = require('node:test');
const assert = require('node:assert/strict');

const O = require('../src/mechanics.js');
const D = require('../src/evaluation.js');
const base = { ...D.conditions };
const close = (actual, expected, eps = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < eps, actual + ' vs ' + expected);
test('足迹边缘与仰角门限一致，天顶时足迹收敛', () => {
  for (const h of [300, 550, 1200, 2000]) {
    for (const el of [0, 10, 30, 70]) {
      const half = D.footprint(h, el);
      close(D.elevation({ r: O.R + h, dot: Math.cos(half) }), el);
    }
    close(D.footprint(h, 90), 0);
    assert.ok(D.footprint(h, 10) > D.footprint(h, 30));
  }
});
test('地固传播和独立旋转的二体状态一致', () => {
  const p = [D.shell(4, 6, { o: 81, u: 32 }), D.extra()],
    m = D.prepare(p, base);
  for (const t of [0, 450, 22000, 86395]) {
    const g = D.gmst(base.epoch + t * 1000),
      c = Math.cos(g),
      s = Math.sin(g);
    D.propagate(m, t);
    for (const n of m.nodes) {
      const [x, y, z] = O.state(p[n.k], t, n.p, n.s);
      close(n.x * n.r, c * x + s * y);
      close(n.y * n.r, c * y - s * x);
      close(n.z * n.r, z);
      const [lon, lat] = D.groundPoint(n, t, base),
        q = D.station(lat, lon);
      close(q[0], n.x);
      close(q[1], n.y);
      close(q[2], n.z);
      assert.equal(n.visible, D.elevation(n) >= base.el);
    }
  }
});
test('时间统计区分窗口边界中断、完整间隙和重数', () => {
  const r = D.summarize([0, 0, 1, 2, 0, 1, 0, 0, 0, 0], 60);
  close(r.coverage, 30);
  close(r.multi, 10);
  close(r.mean, 0.4);
  assert.equal(r.longest, 4);
  assert.equal(r.meanGap, 1);
  assert.deepEqual(r.worst, [360, 600]);
  assert.equal(r.passes, 2);
  for (const val of [0, 1]) {
    const t = D.summarize([val, val, val], 30);
    assert.equal(t.longest, val ? 0 : 1.5);
    assert.equal(t.meanGap, null);
  }
});
test('三个 24 星方案在共同条件下的可重复对照', () => {
  const data = D.examples()
    .slice(0, 3)
    .map((p) => D.evaluate(p, base));
  assert.deepEqual(
    data.map((r) => r.N),
    [24, 24, 24],
  );
  assert.deepEqual(
    data.map((r) => r.longest),
    [200, 86, 14],
  );
  assert.deepEqual(
    data.map((r) => Math.round(r.coverage * 100)),
    [4132, 5035, 5097],
  );
  assert.ok(D.criteria(data[2], base).every(Boolean));
  assert.ok(!D.criteria(data[1], base).every(Boolean));
});
test('完整星座的重数等于各层之和，新增层不会减少单站覆盖', () => {
  const a = D.shell(),
    b = D.extra(),
    both = D.evaluate([a, b], base),
    x = D.evaluate([a], base),
    y = D.evaluate([b], base);
  assert.ok(both.coverage >= Math.max(x.coverage, y.coverage));
  assert.ok(both.longest <= Math.min(x.longest, y.longest));
  both.bins.forEach((v, k) => assert.equal(v, x.bins[k] + y.bins[k]));
  const strict = D.evaluate([a, b], { ...base, el: 30 });
  strict.bins.forEach((v, k) => assert.ok(v <= both.bins[k]));
});
test('球体遮挡、距离上限以及跨层规则限制星间连边', () => {
  const two = [D.shell(1, 1), D.shell(1, 1, { h: 850 })];
  function count(p, overrides = {}) {
    const m = D.prepare(p, { ...base, ...overrides });
    D.propagate(m, 0);
    return D.links(m, true);
  }
  const sat = { horizon: 2000 };
  assert.equal(D.allowed(sat, sat, 0.0009 ** 2, 10), false);
  assert.equal(D.allowed(sat, sat, 0.001 ** 2, 10), true);
  assert.equal(count(two).count, 1);
  assert.equal(count(two, { cross: false }).count, 0);
  assert.equal(count(two, { reach: 200 }).count, 0);
  assert.equal(count([D.shell(1, 2)], { reach: 15000 }).count, 0);
  const polar = count([D.shell(2, 2, { kind: 'star', f: 0 })]);
  assert.equal(new Set(polar.edges.map(([i, j]) => [i, j].sort().join(','))).size, polar.count);
});
test('改变链路上限可使网络解体，但不改变地面可见性', () => {
  const p = [D.shell(6, 8, { h: 900 })];
  const a = D.evaluate(p, base),
    b = D.evaluate(p, { ...base, reach: 4000 });
  assert.deepEqual(a.bins, b.bins);
  assert.equal(a.connected, 100);
  assert.equal(b.connected, 0);
  assert.equal(b.linkMean, null);
});
test('采样粒度、时窗和预算独立生效', () => {
  const o = { ...base, hours: 6, dt: 10, budget: 20 },
    r = D.evaluate([D.shell()], o);
  assert.equal(r.bins.length, 2160);
  assert.equal(r.netBins.length, 72);
  assert.equal(D.criteria(r, o)[0], false);
  assert.equal(r.duration, 6 * 3600);
});

test('圆轨道层内间距检查能发现同相极轨重合', () => {
  close(D.minSpacing(D.shell(1, 4)), Math.sqrt(2) * (O.R + 550));
  assert.ok(D.minSpacing(D.shell(6, 4, { i: 90, f: 0 })) < 0.001);
  for (const p of D.examples()) assert.ok(D.minSpacing(p[0]) > 0);
});

test('高纬度站先判断纬度上限，最大可达纬度不受星数影响', () => {
  const opts = { ...base, lat: -70 };
  for (const i of [53, 127]) {
    const a = D.latitudeBand([D.shell(4, 6, { i })], opts);
    const b = D.latitudeBand([D.shell(6, 4, { i })], opts);
    assert.equal(a.outside, true);
    close(a.limit, b.limit);
    assert.ok(a.limit > 67.9 && a.limit < 68.1);
  }
  const both = D.latitudeBand([D.shell(), D.extra()], opts);
  assert.equal(both.index, 1);
  assert.equal(both.outside, false);
  assert.equal(both.limit, 90);
});
test('重合否决总评，即使任务指标在两个历元、不同步长下全部达标', () => {
  for (const day of [0, 1])
    for (const dt of [10, 60]) {
      const opts = {
        ...base,
        lat: 70,
        goal: 30,
        limit: 75,
        dt,
        epoch: base.epoch + 86400000 * day,
      };
      const conflict = D.evaluate([D.shell(4, 3, { i: 75, f: 1 })], opts);
      const assessment = D.assess(conflict, opts);
      assert.deepEqual(conflict.overlaps, [[1]]);
      assert.ok(assessment.checks.every(Boolean));
      assert.equal(assessment.blocked, true);
      assert.equal(assessment.pass, false);
      const candidate = D.evaluate([D.shell(4, 3, { i: 75, f: 2 })], opts);
      assert.equal(D.assess(candidate, opts).pass, true);
      if (dt === 10) {
        assert.equal(candidate.coverage.toFixed(2), ['45.05', '45.25'][day]);
        assert.equal(candidate.longest.toFixed(2), ['16.67', '16.33'][day]);
      }
    }
});
test('分层检查能区分层内重合、同高层间重合、不同高度与单星', () => {
  const a = D.shell(1, 1);
  const identify = (...layers) => D.overlaps(D.prepare(layers, base));
  assert.deepEqual(identify(a), []);
  assert.deepEqual(identify(a, { ...a, u: 30 }), []);
  assert.deepEqual(identify(a, { ...a, h: 560 }), []);
  assert.deepEqual(identify(a, { ...a }), [[1, 2]]);
  assert.deepEqual(identify(a, D.shell(4, 3, { i: 75, h: 750 })), [[2]]);
  // Different inclinations with the same initial u and node meet later at the equator.
  assert.deepEqual(identify({ ...a, u: 40 }, { ...a, i: 75, u: 40 }), [[1, 2]]);
  const multi = D.evaluate([a, { ...a }], { ...base, hours: 6 });
  assert.equal(D.assess(multi, { ...base, goal: 0, limit: 1440 }).pass, false);
});
test('任务未达标时不能仅凭没有重合给出通过结论', () => {
  const data = D.evaluate([D.shell()], base);
  assert.deepEqual(data.overlaps, []);
  assert.equal(D.assess(data, base).pass, false);
  assert.equal(D.assess(data, { ...base, limit: 90 }).pass, true);
  assert.equal(D.assess(data, { ...base, limit: 90, connected: 80 }).pass, false);
});

test('两个轨道面各一颗星时，Δ 首尾闭合只计一条无向边', () => {
  // At u = 0° the two tracks meet. Use 10° so the two nodes are distinct and within reach.
  const model = D.prepare([D.shell(2, 1, { i: 60, u: 10 })], base);
  assert.deepEqual(model.candidate, [[0, 1]]);
  D.propagate(model, 0);
  const links = D.links(model, true);
  assert.equal(links.count, 1);
  assert.deepEqual(links.edges, [[0, 1]]);
});
test('同一地固时刻，设计篇与实验室采用相同的层内和跨层连边', () => {
  const S = require('../studio/settings.js');
  const N = require('../studio/network.js');
  const layers = [D.shell(6, 8, { h: 900 }), D.extra()];
  const model = D.prepare(layers, base);
  const lab = S.restoreSettings({
    modelContent: {
      version: S.version,
      cfg: layers,
      layers: [true, true, false],
      mesh: true,
      epoch: base.epoch,
      opt: { reach: base.reach },
    },
  });
  const enumerate = (edges) => edges.map(([i, j]) => Math.min(i, j) + '/' + Math.max(i, j)).sort();
  for (const t of [0, 123, 17317]) {
    D.propagate(model, t);
    const a = D.links(model, true);
    const b = N.solve({ ...lab, t });
    assert.deepEqual(enumerate(a.edges), enumerate(b.edges.map((e) => [e.i, e.j])));
  }
});
