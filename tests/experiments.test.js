const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/evaluation.js');
const Session = require('../design/session.js');
const Report = require('../design/report.js');
const Lab = require('../studio/settings.js');

test('旧版分享优先于本机记录，能还原所选层、观测条件与时刻', () => {
  const params = new URLSearchParams('lesson=10');
  const shared = {
    v: 1,
    stage: 10,
    p: [D.shell(), D.extra()],
    choice: 3,
    layer: 1,
    c: { el: 30, lat: 70 },
    t: 6300,
  };
  const hash = '#' + encodeURIComponent(JSON.stringify(shared));
  const exp = Session.restore(params, Session.readShare(hash), { v: 1, p: [D.shell()] });
  assert.equal(exp.layer, 1);
  assert.equal(exp.t, 6300);
  assert.deepEqual(exp.plans[3], shared.p);
  assert.equal(exp.opts.el, 30);
  const link = new URL(Session.share(Session.snapshot(exp)));
  assert.deepEqual(Session.restore(link.searchParams, Session.readShare(link.hash)), exp);
  assert.equal(Session.readShare('#%'), null);
  assert.equal(Session.readShare('#' + encodeURIComponent('{"v":2}')), null);
  const local = Session.restore(params, null, shared);
  assert.equal(local.origin, '从本机继续');
  assert.equal(local.t, 0);
});
test('基础篇带入的参数按设计篇范围校正，转到实验室保留观测条件', () => {
  const params = new URLSearchParams('from=course&lesson=9&i=52&h=650&p=3&s=8&f=99&t=908');
  const exp = Session.restore(params, null, { v: 1, c: { el: 30, reach: 4500, cross: false } });
  const plan = exp.plans[3];
  assert.equal(plan[0].f, 2);
  assert.deepEqual([plan[0].p, plan[0].s], [3, 8]);
  const url = new URL(Session.studioLink(plan, exp), 'https://example.org/design/');
  const imported = Lab.importLesson(url);
  assert.equal(imported.home, '../design/index.html?lesson=9');
  const model = Lab.restoreSettings(imported.state);
  assert.equal(model.cfg[0].i, 52);
  assert.equal(model.opt.cut, 30);
  assert.equal(model.opt.reach, 4500);
  assert.equal(model.cross, false);
  assert.equal(model.t, 908);
  assert.equal(model.epoch, exp.opts.epoch);
});
test('个人结论仅写入报告，重合提示和复核结果随构型更新', () => {
  const exp = Session.restore(new URLSearchParams('lesson=12'));
  const { plans, opts } = exp;
  Object.assign(opts, D.missions.polar);
  plans[3] = [D.shell(4, 3, { i: 75, f: 1 })];
  const results = plans.map((p) => D.evaluate(p, opts));
  const validate = () => Report.validateWindow(plans[3], opts, results[3]);
  const msg = '我的理由 <示例>';
  const download = (validations) =>
    Report.report({
      plans,
      opts,
      results,
      validations,
      msg,
      link: Session.share(Session.snapshot(exp), 12, 3),
    });
  const previous = validate();
  const a = download(previous);
  assert.match(a.filename, /构型需修改/);
  assert.match(a.text, /两次复核均有星位重合/);
  assert.match(a.text, /我的理由 &lt;示例&gt;/);
  const url = a.text.match(/\[复现实验\]\(([^)]+)\)/)[1];
  assert.ok(!decodeURIComponent(url).includes('我的理由'));
  assert.equal(Session.readShare(new URL(url).hash).choice, 3);
  plans[3][0].f = 2;
  results[3] = D.evaluate(plans[3], opts);
  assert.doesNotMatch(download(previous).text, /10 秒步长复核/);
  const b = download(validate());
  assert.match(b.filename, /星座设计报告/);
  assert.match(b.text, /45\.05%/);
  assert.match(b.text, /45\.25%/);
  assert.match(b.text, /本次试算达标/);
  assert.doesNotMatch(b.text, /构型需修改/);
});
