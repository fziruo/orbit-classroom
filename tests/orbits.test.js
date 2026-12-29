const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Orbit = require('../src/mechanics.js');
const { state, R, mu, metrics } = Orbit;
const { hypot, abs } = Math;
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const sandbox = { window: {}, Orbit };
vm.runInNewContext(read('src/lessons.js'), sandbox);
const { initial, lessons, fields } = sandbox.window.Course;
const close = (actual, expected, tolerance = 1e-8) =>
  assert.ok(abs(actual - expected) < tolerance, actual + ' ≠ ' + expected);
test('550 km 圆轨道的半径、周期与速度', () => {
  const m = metrics(initial);
  close(m.r, 6921);
  close(m.period / 60, 95.5, 0.05);
  close(m.speed, 7.59, 0.005);
  const higher = metrics({ ...initial, h: 1200 });
  assert.ok(higher.period > m.period && higher.speed < m.speed);
});
test('六个状态分量在一个二体周期后复原，机械能守恒', () => {
  for (const e of [0, 0.035, 0.2]) {
    const l = { ...initial, h: 2000, i: 123, o: 72, e, w: 200, u: 150 };
    const q = state(l),
      a = R + l.h;
    const last = state(l, Orbit.period(a));
    q.forEach((x, j) => close(x, last[j]));
    for (let t = 0; t < 86400; t += 1900) {
      const v = state(l, t),
        r = hypot(...v.slice(0, 3)),
        speed = hypot(...v.slice(3));
      close(speed ** 2 / 2 - mu / r, -mu / (2 * a));
    }
  }
});
test('顺行与逆行的最高星下点纬度', () => {
  for (const [i, expected] of [
    [0, 0],
    [53, 53],
    [90, 90],
    [120, 60],
    [180, 0],
  ]) {
    const m = metrics({ ...initial, i, u: 90 });
    close(m.latitude, expected, 2e-6);
    close(m.maxLat, expected);
  }
});
test('升交点的位置和运动方向', () => {
  const v = state({ ...initial, i: 50, o: 90, u: 0 });
  close(v[0], 0);
  close(v[1], R + 550);
  close(v[2], 0);
  assert.ok(v[5] > 0);
});
test('椭圆远近地点与速度关系', () => {
  const a = { ...initial, h: 2000, e: 0.2, u: 0 };
  const m = metrics(a),
    later = metrics(a, m.period / 2);
  close(m.altitude, m.perigee);
  close(later.altitude, m.apogee);
  assert.ok(m.speed > later.speed);
});
test('Walker-Δ 和 Walker-Star 的赤经跨度与相位约定', () => {
  const l = { ...initial, p: 4, s: 6, f: 2, i: 0, u: 0 };
  close(Orbit.planeStep(l), 90);
  close(Orbit.planeStep({ ...l, kind: 'star' }), 45);
  close(Orbit.phaseStep(l), 30);
  const r = state(l, 0, 1, 0);
  close(Math.atan2(r[1], r[0]) / Orbit.rad, 120);
  const a = state(l, 0, 4, 0),
    b = state(l, 0, 0, l.f);
  a.forEach((x, j) => close(x, b[j]));
});
test('所有课程的参数端点都产生有限的地表外状态', () => {
  for (const lesson of lessons) {
    const base = { ...initial, ...lesson.base };
    for (const key of lesson.fields) {
      for (const value of fields[key].slice(2, 4)) {
        const l = { ...base, [key]: value },
          m = metrics(l);
        assert.ok(m.perigee >= 200);
        assert.ok(l.f >= 0 && l.f < l.p);
        assert.ok(state(l, 123).every(Number.isFinite));
        assert.ok(lesson.metrics(l, m).every((d) => Number.isFinite(d[1])));
        assert.ok(lesson.observe(l, m, metrics(base)).length > 0);
      }
    }
  }
});

test('J2000 参考时刻的格林尼治平恒星时按弧度返回', () => {
  close(Orbit.gmst(Date.UTC(2000, 0, 1, 12)) / Orbit.rad, 280.46061837);
});
test('自由构型检查非首面之间的重合，传播使用相同的面偏置', () => {
  const l = {
    ...initial,
    p: 3,
    s: 1,
    kind: 'free',
    i: 45,
    spread: 180,
    phase: 30,
    offset: { 2: [-60, -30] },
  };
  const a = state(l, 1234, 1, 0),
    b = state(l, 1234, 2, 0);
  a.forEach((x, j) => close(x, b[j]));
  assert.ok(Orbit.minSpacing(l) < 0.001);
  assert.ok(Orbit.minSpacing({ ...l, offset: {} }) > 1);
  assert.equal(Orbit.minSpacing(initial), Infinity);
});
