const test = require('node:test');
const assert = require('node:assert/strict');
const { compare } = require('../studio/contact.js');
const Design = require('../src/evaluation.js');

const rows = compare();

test('自由实验室的地面站仰角判定在 444 个 SciPy 进出站边界上通过复核', () => {
  assert.deepEqual(rows.map((r) => r.boundaries), [9, 205, 230]);
  for (const row of rows) {
    assert.equal(row.errors, 0);
    assert.ok(Number.isFinite(row.maxBoundarySec) && row.maxBoundarySec <= 0.001);
  }
});

test('第 8、9 课以 10 秒区间的中点判定时，与连续参考解在相同采样点一致', () => {
  const cases = [Design.single(), Design.examples()[1], Design.examples()[2]];
  for (const [i, row] of rows.entries()) {
    const data = Design.evaluate(cases[i], { ...Design.conditions, dt: row.stepSec });
    assert.equal(row.stepSec, 10);
    assert.equal(row.mismatches, 0);
    assert.equal(row.passes, data.passes);
    assert.equal(row.coverage, data.coverage);
    assert.equal(row.longestGapSec, data.longest * 60);
    assert.equal(row.pass, true);
    assert.ok(Math.abs(row.coverage - row.referenceCoverage) < 0.05);
    assert.ok(Math.abs(row.longestGapSec - row.referenceLongestGapSec) < row.stepSec);
  }
});

test('B 方案的短空档会被 10 秒乃至 1 秒采样遗漏', () => {
  assert.deepEqual(rows.map((r) => r.passes), [5, 100, 116]);
  assert.deepEqual(rows.map((r) => r.referencePasses), [5, 103, 116]);
  const b = Design.evaluate(Design.examples()[1], { ...Design.conditions, dt: 1 });
  assert.equal(b.passes, 102);
});
