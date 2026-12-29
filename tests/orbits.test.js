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
test('SGP4 历元和 120 分钟的 TEME 状态对照 Vallado 06251', () => {
  const sgp = require('../vendor/satellite-6.0.1.min.js');
  const lines = read('studio/studio.js').match(/[12] 06251[^\r\n'"]{62}/g);
  assert.equal(lines.length, 2);
  const satellite = sgp.twoline2satrec(...lines);
  for (const [minutes, reference] of [
    [0, [3988.31022699, 5498.96657235, 0.90055879, -3.290032738, 2.35765282, 6.496623475]],
    [120, [-3935.69800083, 409.10980837, 5471.33577327, -3.374784183, -6.635211043, -1.942056221]],
  ]) {
    const { position: r, velocity: v } = sgp.sgp4(satellite, minutes);
    [r.x, r.y, r.z, v.x, v.y, v.z].forEach((x, k) => close(x, reference[k], k < 3 ? 1e-5 : 1e-7));
  }
});
test('两个入口所需的脚本和样式均在离线包内', () => {
  for (const file of ['index.html', 'studio/index.html']) {
    for (const [, ref] of read(file).matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g)) {
      assert.ok(fs.existsSync(path.resolve(__dirname, '..', path.dirname(file), ref)), ref);
    }
  }
});
