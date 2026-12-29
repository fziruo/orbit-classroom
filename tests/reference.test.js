const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const reference = require('../studio/reference.js');

test('与 Orekit 独立生成的四组参考轨迹逐时刻比对', () => {
  const results = reference.compare();
  assert.deepEqual(results.map((row) => row.id), ['kepler', 'j2', 'j2-eccentric', 'sgp4']);
  for (const row of results) {
    assert.equal(row.frame, row.id === 'sgp4' ? 'TEME' : 'EME2000');
    assert.deepEqual(row.samples.map((s) => s.seconds), [0, 731.5, 3600, 7200, 21600, 86400]);
    assert.ok(row.pass, JSON.stringify(row));
    for (const s of row.samples) {
      assert.ok(s.positionM >= 0 && s.positionM <= row.positionLimitM);
      assert.ok(s.velocityMps >= 0 && s.velocityMps <= row.velocityLimitMps);
    }
    assert.equal(row.maxPositionM, Math.max(...row.samples.map((s) => s.positionM)));
    assert.equal(row.maxVelocityMps, Math.max(...row.samples.map((s) => s.velocityMps)));
  }
});

test('离线浏览器每次重算，能识别位置或速度的单项偏差', () => {
  const scope = vm.createContext({});
  for (const file of ['src/mechanics.js', 'vendor/satellite-6.0.1.min.js',
    'studio/propagation.js', 'studio/reference.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), scope);
  }
  const { StudioReference: ref, Orbit: orbit } = scope;
  assert.ok(ref.compare().every((row) => row.pass));
  const original = orbit.state;
  for (const index of [0, 3]) {
    orbit.state = (...args) => {
      const state = original(...args);
      if (args[1] === 3600) state[index] += 0.001;
      return state;
    };
    const [kepler, ...others] = ref.compare();
    assert.equal(kepler.pass, false);
    const sample = kepler.samples.find((s) => s.seconds === 3600);
    assert.ok(Math.abs((index === 0 ? sample.positionM : sample.velocityMps) - 1) < 1e-6);
    assert.ok(others.every((row) => row.pass));
  }
});
