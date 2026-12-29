/* Fixed examples only. Recompute both comparisons without touching the open scene. */
(function (root) {
  'use strict';
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const number = (v) => {
    if (!Number.isFinite(v)) return '—';
    if (v === 0) return '0';
    if (v >= 0.0001) return String(+v.toPrecision(4));
    const [mantissa, power] = v.toExponential(2).split('e-');
    return +mantissa + ' × 10⁻' + power.replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  };
  const status = (pass) => el('span', pass ? 'ev-ok' : 'ev-fail', pass ? '通过' : '未通过');
  function heading(title, cases) {
    const bar = el('div', 'ev-head');
    const count = cases.filter((c) => c.pass).length;
    const checked = status(count === cases.length);
    checked.textContent = count + ' / ' + cases.length + ' 通过';
    bar.append(
      el('h3', '', title),
      checked,
      el('span', 'ev-source', '参考计算 · ' + cases[0].source),
    );
    return bar;
  }
  function table(label, headings, cls) {
    const grid = el('table', cls);
    grid.setAttribute('aria-label', label);
    const row = grid.createTHead().insertRow();
    for (const text of headings) {
      const cell = el('th', '', text);
      cell.scope = 'col';
      row.append(cell);
    }
    grid.createTBody();
    return grid;
  }
  function barCell(value, peak, limit) {
    const cell = el('td');
    const metric = el('div', 'ev-metric');
    const track = el('span', 'ev-track');
    track.setAttribute('aria-hidden', 'true');
    const ink = el('span');
    ink.style.width = (peak > 0 ? (100 * value) / peak : 0) + '%';
    track.append(ink);
    const label = el('span', '', number(value));
    if (value > limit || !Number.isFinite(value)) {
      label.prepend('超限 ');
      metric.classList.add('ev-fail');
    }
    metric.append(track, label);
    cell.append(metric);
    return cell;
  }
  function trajectory(c) {
    const grid = table(
      c.name + '与参考轨道的差值',
      ['历元后', '位置差 (m)', '速度差 (m/s)'],
      'ev-plot',
    );
    const [, position, velocity] = grid.tHead.rows[0].cells;
    position.append(el('small', '', '容限 ' + number(c.positionLimitM)));
    velocity.append(el('small', '', '容限 ' + number(c.velocityLimitMps)));
    for (const point of c.samples) {
      const row = grid.tBodies[0].insertRow();
      const t = point.seconds;
      const label = t && t % 3600 === 0 ? t / 3600 + ' h' : t + ' s';
      const tick = el('th', '', label);
      tick.scope = 'row';
      row.append(
        tick,
        barCell(point.positionM, c.maxPositionM, c.positionLimitM),
        barCell(point.velocityMps, c.maxVelocityMps, c.velocityLimitMps),
      );
    }
    return grid;
  }
  function orbitPanel(cases, host) {
    const panel = el('section', 'ev-orbits');
    const choices = el('div', 'ev-cases');
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', '选择轨道算例');
    const plot = el('div');
    const show = (c) => {
      host.dataset.orbitCase = c.id;
      for (const button of choices.children)
        button.setAttribute('aria-pressed', String(button.dataset.case === c.id));
      plot.replaceChildren(
        el('p', 'ev-spec', c.description + '　·　' + c.frame + ' 参考系'),
        trajectory(c),
      );
    };
    for (const c of cases) {
      const button = el('button', 'btn');
      button.type = 'button';
      button.dataset.case = c.id;
      const line = el('span', 'ev-case-name');
      line.append(el('b', '', c.name), status(c.pass));
      button.append(line, el('span', '', '最大位置差 ' + number(c.maxPositionM) + ' m'));
      button.addEventListener('click', () => show(c));
      choices.append(button);
    }
    // Start on a failed case if any. Otherwise keep the selected example across reruns.
    const selected = host.dataset.orbitCase || 'j2';
    show(cases.find((c) => !c.pass) || cases.find((c) => c.id === selected) || cases[0]);
    panel.append(
      heading('轨道传播', cases),
      choices,
      plot,
      el(
        'p',
        'lab-help',
        '数值为两个三维向量之差的长度。条长按各列最大值分别缩放。只有所有时刻的位置差和速度差都在容限内，该算例才通过。',
      ),
    );
    return panel;
  }
  function contactTable(c) {
    const group = el('div', 'ev-contact');
    const title = el('div', 'ev-case-name');
    title.append(el('h4', '', c.name), status(c.pass));
    const grid = table(
      c.name + '的单站可见窗口',
      ['指标', c.stepSec + ' s 中点', '连续求根'],
      'ev-windows',
    );
    const rows = [
      ['可见段数', c.passes, c.referencePasses],
      ['覆盖率', c.coverage.toFixed(3) + '%', c.referenceCoverage.toFixed(3) + '%'],
      ['最长空档 (s)', c.longestGapSec, c.referenceLongestGapSec.toFixed(2)],
    ];
    for (const [metric, sampled, reference] of rows) {
      const row = grid.tBodies[0].insertRow();
      const head = el('th', '', metric);
      head.scope = 'row';
      row.append(head, el('td', '', sampled), el('td', '', reference));
      if (metric === '可见段数' && sampled !== reference) row.className = 'ev-different';
    }
    const discrepancy =
      c.maxBoundarySec == null ? '未能定位' : number(c.maxBoundarySec * 1e6) + ' μs';
    const note = el('p', 'ev-edge', '最大边界差 ' + discrepancy);
    if (!c.pass) {
      note.classList.add('ev-fail');
      if (c.mismatches) note.append(' · 可见性不符 ' + c.mismatches + ' 次');
      if (c.errors) note.append(' · 未定位 ' + c.errors + ' 个边界');
    }
    group.append(title, grid, note);
    return group;
  }
  function contactPanel(cases) {
    const panel = el('section', 'ev-ground');
    const tables = el('div', 'ev-contacts');
    const conditions = root.Design?.conditions;
    for (const c of cases) tables.append(contactTable(c));
    panel.append(heading('单站可见窗口', cases));
    if (conditions) {
      const { lat, lon, el: elevation, hours, epoch } = conditions;
      const date = new Date(epoch).toISOString().slice(0, 16).replace('T', ' ');
      panel.append(
        el(
          'p',
          'ev-spec',
          '北纬 ' +
            lat +
            '°，东经 ' +
            lon +
            '°　·　最低仰角 ' +
            elevation +
            '°　·　' +
            date +
            ' UTC 起 ' +
            hours +
            ' 小时',
        ),
      );
    }
    panel.append(tables);
    const b = cases.find((c) => c.id === 'B');
    if (b && b.pass && b.passes < b.referencePasses) {
      const diff = b.referencePasses - b.passes;
      panel.append(
        el(
          'p',
          'ev-why',
          '方案 B 为什么少了 ' +
            diff +
            ' 段？　' +
            b.stepSec +
            ' 秒中点采样漏掉了 ' +
            diff +
            ' 个短空档，把相邻可见段合并了。连续求根能分辨这些间隔。',
        ),
      );
    }
    panel.append(
      el(
        'p',
        'lab-help',
        '连续求根先逐星求出可见窗口，再取并集。页面按相同步长核对每个中点的可见性和汇总指标，再在参考边界附近用二分法复核进出站时刻。两项均吻合且最大边界差不超过 1 ms 才通过。边界差不代表中点采样的时间精度。',
      ),
    );
    return panel;
  }
  function run($) {
    const host = $('evidence');
    host.replaceChildren(
      orbitPanel(root.StudioReference.compare(), host),
      contactPanel(root.StudioContact.compare()),
    );
  }
  root.StudioValidation = { run };
})(globalThis);
