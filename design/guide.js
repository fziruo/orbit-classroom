/* Self-contained practice. Only the finish action navigates the classroom. */
function setupGuide(finish) {
  'use strict';
  const root = document.getElementById('tutorial');
  const box = document.getElementById('walkthrough');
  const D = Design;
  const task = D.missions.polar;
  const layouts = [
    D.shell(),
    D.shell(4, 6, { i: 75 }),
    D.shell(4, 3, { i: 75 }),
    D.shell(4, 3, { i: 75, f: 2 }),
    D.shell(3, 4, { i: 75, f: 2 }),
    D.shell(6, 4),
  ];
  const results = new Map();
  function trial(k, day = -1) {
    const key = k + '/' + day;
    if (!results.has(key)) {
      const opts = day < 0 ? task : { ...task, dt: 10, epoch: task.epoch + 86400000 * day };
      const r = D.evaluate([layouts[k]], opts);
      results.set(key, { ...r, ...D.assess(r, opts) });
    }
    return results.get(key);
  }
  const fmt = (x) => Number(x.toFixed(2));
  const problem = [
    [
      '诊断零覆盖',
      '一整天都看不见，先改什么？',
      '先比较最高星下点纬度和站点纬度。覆盖圈能再向北延伸一点。',
    ],
    [
      '核算星数',
      '已经达标，还能少用几颗星吗？',
      '保持倾角、轨道面数和相位不变。试着把每面 6 颗减到 3 颗，看看哪些检查会受到影响。',
    ],
    [
      '检查几何',
      '三个指标都达标，能交付吗？',
      '一圈内有两颗星会出现在同一位置。即使预算、覆盖和中断都达标，这个构型仍需修改。',
    ],
    [
      '比较排布',
      '同样 12 颗，怎样让单站可见更久？',
      '两组的高度、倾角和 F 相同。任务看重至少一星可见的时间。比较下面两组排布，你会选哪一个？',
    ],
    [
      '复核结论',
      '换个起始日期，结论还成立吗？',
      '用 10 秒步长，分别从两天的 UTC 零时开始各算 24 小时。两次试算独立，星间连通性不在本题要求内。',
    ],
  ];
  let step = 0;
  function row(k, title = '', day = -1) {
    const r = trial(k, day),
      l = layouts[k];
    return (
      '<tr><th scope="row">' +
      (title || l.p + ' × ' + l.s + '，F = ' + l.f) +
      '</th><td>' +
      fmt(r.coverage) +
      '%</td><td>' +
      fmt(r.longest) +
      ' 分钟</td><td class="' +
      (r.pass ? 'met' : 'unmet') +
      '">' +
      (r.blocked ? '星位重合' : r.pass ? '达标' : '未达标') +
      '</td></tr>'
    );
  }
  function draw(message = '', alt = false) {
    const k = alt ? 5 : Math.min(step, 3),
      l = layouts[k],
      r = trial(k),
      b = D.latitudeBand([l], task);
    const [name, q, instruction] = problem[step];

    const table =
      step === 4
        ? row(3, '1 月 1 日', 0) + row(3, '1 月 2 日', 1)
        : step === 3
          ? row(4) + row(3)
          : row(k);
    const band =
      '<div class="latitude" style="--end:' +
      (b.limit / 90) * 100 +
      '%;--site:' +
      (task.lat / 90) * 100 +
      '%"><i></i></div>' +
      '<div class="lat-label"><span>赤道 0°</span><span>◆ 站点 70°N</span><span>北极 90°</span></div>';
    const desc =
      step === 0
        ? '最北约 ' + b.track + '° + ' + fmt(b.half) + '° = ' + fmt(b.limit) + '°，够不到北纬 70°。'
        : step === 1
          ? '倾角提高后，站点进入可能覆盖的范围。对照任务门槛，覆盖率还有余量。'
          : step === 2
            ? '层内最小星间距约 ' + fmt(D.minSpacing(l)) + ' km。缩短时间步长无法改变星位。'
            : step === 3
              ? '3 面方案中，至少两星同时可见的时间占 ' +
                fmt(trial(4).multi) +
                '%，4 面为 ' +
                fmt(r.multi) +
                '%。重叠少，过境分得更开。'
              : '我选 4 面 × 3 颗、F = 2。两次试算都达到要求。比起 24 颗的方案，省下 12 颗星，代价是覆盖时间减少。';
    root.innerHTML =
      '<div class="brief"><b>课堂任务</b>　北纬 70°、东经 110° · 仰角 ≥ 10° · 最多 24 颗 · 覆盖率 ≥ 30% · 最长中断 ≤ 75 分钟</div>' +
      '<div class="guide-layout"><div><div class="guide-steps">' +
      problem.map((_, i) => '<i class="' + (i <= step ? 'active' : '') + '"></i>').join('') +
      '</div>' +
      '<span class="kicker">第 ' +
      (step + 1) +
      ' / 5 步　·　' +
      name +
      '</span><h3 tabindex="-1">' +
      q +
      '</h3><p>' +
      instruction +
      '</p>' +
      '<p class="feedback" role="status" ' +
      (message ? '' : 'hidden') +
      '>' +
      message +
      '</p></div>' +
      '<div class="guide-data"><b>Walker-Δ　' +
      l.h +
      ' km　·　' +
      l.i +
      '°　·　' +
      r.N +
      ' 颗</b>' +
      (step < 2 ? band : '') +
      '<div class="guide-table"><table><thead><tr><th>' +
      (step === 4 ? '起始日期' : '面 × 星') +
      '</th><th>覆盖率</th><th>最长中断</th><th>判断</th></tr></thead><tbody>' +
      table +
      '</tbody></table></div>' +
      '<p class="guide-explain">' +
      desc +
      '</p>' +
      '<small>2027 年 1 月' +
      (step === 4 ? '，两次分别' : ' 1 日起') +
      '观测 24 小时 · 地面步长 ' +
      (step === 4 ? 10 : 60) +
      ' 秒</small></div></div>' +
      '<div class="guide-actions"><div class="line"></div><button class="quiet" id="gBack">' +
      (step === 0 ? '重新开始' : '← 上一步') +
      '</button></div>';
    const buttons = root.querySelector('.line');
    function action(label, fn) {
      const button = document.createElement('button');
      button.textContent = label;
      button.className = step === 1 || step === 4 ? 'primary' : 'quiet';
      button.onclick = fn;
      buttons.append(button);
    }
    const advance = () => {
      step++;
      draw();
    };
    if (step === 0) {
      action('只换成 6 面 × 4 颗', () =>
        draw('面数变了，最北能到的纬度没变。试试改变倾角。', true),
      );
      action('把倾角调到 75°', advance);
    }
    if (step === 1) action('每面减至 3 颗，重新检验 →', advance);
    if (step === 2) {
      action('把 F 从 1 改成 2', advance);
      action('缩短采样步长', () =>
        draw(
          '用 10 秒重算，覆盖率为 ' +
            fmt(trial(2, 0).coverage) +
            '%，仍有星位重合。要改变卫星的相对位置。',
        ),
      );
    }
    if (step === 3) {
      action('选 3 面 × 4 颗', () =>
        draw('它也达标，且双星同时可见更多。本题优先延长至少一星可见的时间，请再比较覆盖率。'),
      );
      action('选 4 面 × 3 颗并复核', advance);
    }
    if (step === 4) action('回到自己的方案，做第 12 课 →', finish);
    root.querySelector('#gBack').onclick = () => {
      step = Math.max(0, step - 1);
      draw();
    };
    if (box.open && root.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' });
    if (step || message) root.querySelector('h3').focus({ preventScroll: true });
  }
  box.addEventListener('toggle', () => {
    if (box.open && !root.childElementCount) draw();
  });
}
