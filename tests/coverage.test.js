const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/evaluation.js');
const C = require('../src/coverage.js');
const O = require('../src/mechanics.js');
const Session = require('../design/session.js');
const Report = require('../design/report.js');

function gridFor(plan, opts) {
  const m = D.prepare(plan, opts);
  const grid = new C.Grid(opts.dt);
  for (const _ of D.groundSamples(m)) grid.add(m.nodes);
  return grid;
}

test('逐格核对球面覆盖，含极点、跨日界线、重叠足迹和恰在边界的格点', () => {
  const grid = new C.Grid(30);
  function cap(lat, lon, radius) {
    const [x, y, z] = D.station(lat, lon);
    return { x, y, z, half: radius * O.rad, threshold: Math.cos(radius * O.rad) };
  }
  const scenes = [
    [],
    [cap(90, 120, 22.5)],
    [cap(-90, 0, 8)],
    [cap(0, 179, 25), cap(0, -176, 18)],
    [cap(81, -170, 14), cap(-72, 169, 30), cap(16, -14, 22)],
    [cap(2.5, 2.5, 5), cap(2.5, 2.5, 5)],
    [],
  ];
  for (const nodes of scenes) grid.add(nodes);
  for (let k = 0; k < C.width * C.height; k++) {
    const { lat, lon } = C.position(k);
    assert.equal(C.index(lat, lon), k);
    const [x, y, z] = D.station(lat, lon);
    const bins = scenes.map(
      (nodes) => nodes.filter((n) => x * n.x + y * n.y + z * n.z >= n.threshold - 1e-12).length,
    );
    const site = D.summarize(bins, grid.dt);
    assert.equal(grid.coverage(k), site.coverage);
    assert.equal(grid.longest(k), site.longest);
  }
});

test('多层热力图每个抽查点均与同条件时间条一致，换链路距离不改变图', () => {
  const plan = [D.shell(3, 4, { i: 112, o: 126 }), D.extra()];
  const opts = { ...D.conditions, dt: 30, hours: 6, el: 23 };
  const grid = gridFor(plan, opts);
  assert.equal(grid.frames, 720);
  for (const k of [0, 71, 432, 863, 1260, 1391, 1655, 2112, 2591]) {
    const d = D.evaluate(plan, { ...opts, ...C.position(k), reach: 1500 });
    assert.equal(grid.coverage(k), d.coverage);
    assert.equal(grid.longest(k), d.longest);
  }
  const copy = gridFor(plan, { ...opts, reach: 1000, lat: -82, cross: false });
  assert.deepEqual(copy.hits, grid.hits);
  assert.deepEqual(copy.peak, grid.peak);
});

test('区域按球面面积加权，全球和跨日界线的格点无重复', () => {
  const grid = new C.Grid(60);
  // One snapshot covers only the northern cap above 60 degrees.
  grid.add([{ x: 0, y: 0, z: 1, half: 30 * O.rad, threshold: Math.cos(30 * O.rad) }]);
  const global = grid.summary();
  assert.equal(global.count, 2592);
  assert.ok(Math.abs(global.mean - 50 * (1 - Math.sin(60 * O.rad))) < 1e-10);
  const area = { south: 45, north: 90, west: 170, east: -175 };
  const polar = grid.summary(area);
  assert.equal(polar.count, 27);
  assert.ok(
    Math.abs(polar.mean - (100 * (1 - Math.sin(60 * O.rad))) / (1 - Math.sin(45 * O.rad))) < 1e-10,
  );
  assert.equal(polar.minimum, 0);
  assert.equal(polar.longest, 1);
  assert.equal(grid.summary({ ...area, south: 60 }).mean, 100);
  for (const invalid of [
    { south: 90 },
    { north: 91 },
    { west: 31 },
    { east: 170 },
    { west: 180 },
    { north: null },
  ]) {
    assert.equal(C.valid({ ...area, ...invalid }), false);
  }
  const region = gridFor([D.shell()], D.conditions);
  const west = region.summary({ ...area, east: 180 }),
    east = region.summary({ ...area, west: -180 });
  const union = region.summary(area);
  assert.equal(union.minimum, Math.min(west.minimum, east.minimum));
  assert.equal(union.longest, Math.max(west.longest, east.longest));
  assert.ok(Math.abs(union.mean - (2 * west.mean + east.mean) / 3) < 1e-10);
});

test('毕业挑战的本站达标不能代替区域最低覆盖率，过高构型也不能通过', () => {
  const opts = D.challenge;
  for (const plan of D.examples()) assert.equal(D.assess(D.evaluate(plan, opts), opts).pass, false);
  const plan = [D.shell(6, 4, { h: 800 })];
  const d = D.evaluate(plan, opts);
  const check = D.assess(d, opts);
  assert.deepEqual(check.checks, [true, true, true, true, true, false]);
  assert.equal(check.pass, false);
  assert.equal(d.region.count, 24);
  assert.deepEqual(d.region, gridFor(plan, opts).summary(opts.area));
  const tall = D.evaluate([D.shell(6, 4, { h: 1200, i: 60 })], opts);
  assert.equal(D.assess(tall, opts).pass, false);
  assert.equal(D.assess(tall, opts).checks[4], false);
});

test('两日复核重算任务海域，导出时区分试算、复核和个人记录', () => {
  const opts = D.challenge;
  const plans = D.examples();
  plans[3] = [D.shell(6, 4, { h: 800, i: 60 })];
  const results = plans.map((p) => D.evaluate(p, opts));
  const r = results[3];
  const status = D.assess(r, opts);
  assert.equal(status.pass, true);
  const validations = Report.validateWindow(plans[3], opts, r);
  assert.equal(validations.pass, true);
  assert.match(validations.text[0], /区域最低覆盖率 63\.1%/);
  assert.match(validations.text[1], /区域最低覆盖率 63\.19%/);
  assert.match(Report.challengeStatus(status, null, ''), /待两日复核/);
  assert.match(Report.challengeStatus(status, { pass: false }, '已有理由'), /未通过/);
  assert.match(Report.challengeStatus(status, validations, ' '), /待填写/);
  const { text } = Report.report({
    plans,
    opts,
    results,
    validations,
    msg: '我的比较',
    link: 'https://example.org',
  });
  assert.match(text, /毕业挑战/);
  assert.match(text, /两日复核通过，已记录设计取舍/);
  assert.match(text, /62\.99%/);
  assert.match(text, /共 24 点/);
  assert.match(text, /我的比较/);
});

test('挑战与常规练习分开存储，链接恢复构型及选区，禁止通过链接降低固定目标', () => {
  assert.notEqual(Session.keyFor(true), Session.keyFor(false));
  const fixed = new URLSearchParams('lesson=12&challenge=1');
  const exp = Session.restore(fixed, {
    v: 1,
    stage: 12,
    c: { goal: 0, el: 0, budget: 432 },
    p: [D.extra()],
  });
  assert.deepEqual(exp.opts, D.challenge);
  assert.deepEqual(exp.plans[3], [D.extra()]);
  const studio = new URL(Session.studioLink(exp.plans[3], exp), 'https://example.org/design/');
  assert.equal(
    require('../studio/settings.js').importLesson(studio).home,
    '../design/index.html?lesson=12&challenge=1',
  );
  const ordinary = Session.restore(new URLSearchParams('lesson=11'));
  ordinary.atlas = {
    cell: 715,
    metric: 'longest',
    area: { south: -10, north: 20, west: 160, east: -175 },
  };
  for (const item of [exp, ordinary]) {
    const url = new URL(Session.share(Session.snapshot(item)));
    assert.equal(url.searchParams.has('challenge'), item === exp);
    const restored = Session.restore(url.searchParams, Session.readShare(url.hash));
    assert.deepEqual(restored.opts, item.opts);
    assert.deepEqual(restored.atlas, item.atlas);
    assert.deepEqual(restored.plans, item.plans);
  }
  const invalid = Session.restore(new URLSearchParams('lesson=11'), {
    v: 1,
    stage: 11,
    map: { area: { west: -170 }, cell: 77777, metric: 'bad' },
  });
  assert.deepEqual(invalid.atlas, { cell: null, area: null, metric: 'coverage' });
});
