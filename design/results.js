/* Timeline, comparison table and verdict for the current experiment. */
window.createDesignResults = function (bindings) {
  'use strict';
  const { pick, seek, $, all, on } = bindings;
  const { num, percent, timeStr, names, layout, meanCount, decisionLabel, describe } = DesignReport;
  function drawStrip(canvas, bins) {
    const dpr = Math.max(2, devicePixelRatio || 1),
      w = (canvas.width = Math.round(canvas.clientWidth * dpr)),
      h = (canvas.height = 32);
    const c = canvas.getContext('2d');
    // Aggregate by pixel using the mean of the per-bin colors, preserving short events.
    const rgb = [
      [226, 232, 242],
      [77, 138, 243],
      [3, 152, 135],
    ];
    for (let i = 0; i < w; i++) {
      const a = Math.floor((i * bins.length) / w),
        b = Math.max(a + 1, Math.floor(((i + 1) * bins.length) / w)),
        s = [0, 0, 0];
      for (let j = a; j < b; j++) {
        const pixel = rgb[Math.min(2, bins[j])];
        for (let k = 0; k < 3; k++) s[k] += pixel[k];
      }
      c.fillStyle = 'rgb(' + s.map((x) => Math.round(x / (b - a))).join(',') + ')';
      c.fillRect(i, 0, 1, h);
    }
  }
  function strips({ n, results, plans, perLayer, choice, t, opts }) {
    const host = $('timelines');
    host.replaceChildren();
    const rows =
      n === 8
        ? [['本站可见', results[0], null]]
        : results.map((r, j) => [names[j] + ' ' + (j === 3 ? '' : layout(plans[j])), r, j]);
    if (perLayer.length) rows.push(...perLayer.map((r, k) => ['仅第 ' + (k + 1) + ' 层', r, null]));
    for (const [label, data, j] of rows) {
      const row = document.createElement('div');
      row.className = 'trow';
      row.innerHTML =
        '<button class="' +
        (choice === j ? 'active' : '') +
        '">' +
        label +
        '</button><div class="track"><canvas role="img"></canvas><i></i></div>';
      host.append(row);
      const button = row.firstChild,
        cv = row.querySelector('canvas');
      if (j !== null) button.onclick = () => pick(j);
      else button.disabled = true;
      cv.setAttribute(
        'aria-label',
        label +
          '时间覆盖率 ' +
          percent(data.coverage) +
          '，最长中断 ' +
          num(data.longest) +
          ' 分钟',
      );
      drawStrip(cv, data.bins);
      const when = (e) =>
        Math.min(
          data.duration - 0.001,
          Math.max(
            0,
            ((e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth) * data.duration,
          ),
        );
      cv.onpointermove = (e) => {
        const t0 = when(e);
        cv.title = timeStr(t0) + ' · 采样可见 ' + data.bins[Math.floor(t0 / data.dt)] + ' 星';
      };
      cv.onclick = (e) => {
        const sec = (Math.floor(when(e) / data.dt) + 0.5) * data.dt;
        if (j !== null) pick(j);
        seek(sec);
      };
      row.querySelector('i').style.left = (100 * t) / data.duration + '%';
    }
    $('ticks').innerHTML = [0, 0.25, 0.5, 0.75, 1]
      .map((x) => '<span>+' + num(x * opts.hours) + ' h</span>')
      .join('');
  }
  function showTable({ n, plans, results, choice, table, opts }) {
    if (n === 8) return;
    all('[data-table]').forEach((x) => on(x, x.dataset.table === table));
    const network = table === 'links';
    const head = network
      ? ['全网连通率', '平均最大分量', '平均链长 km', '最长链路 km']
      : opts.area
        ? ['本站覆盖率', '本站最长中断 min', '区域平均覆盖率', '区域最低覆盖率']
        : ['时间覆盖率', '平均重数', '≥ 2 星占比', '最长中断 min', '完整间隙均值 min'];
    const body = results
      .map((r, j) => {
        const cells = network
          ? [percent(r.connected), percent(r.component), num(r.linkMean, 0), num(r.maxLink, 0)]
          : opts.area
            ? [
                num(r.coverage, 2) + '%',
                num(r.longest, 2),
                num(r.region.mean, 2) + '%',
                num(r.region.minimum, 2) + '%',
              ]
            : [
                percent(r.coverage),
                meanCount(r.mean, 2),
                percent(r.multi),
                num(r.longest, 2),
                num(r.meanGap, 2),
              ];
        return (
          '<tr class="' +
          (j === choice ? 'chosen' : '') +
          '"><td><button data-row="' +
          j +
          '">' +
          names[j] +
          '</button></td><td>' +
          layout(plans[j]) +
          '</td><td>' +
          r.N +
          '</td>' +
          cells.map((s) => '<td>' + s + '</td>').join('') +
          '</tr>'
        );
      })
      .join('');
    $('numbers').innerHTML =
      '<thead><tr>' +
      ['方案', '面 × 星', '星数', ...head].map((s) => '<th>' + s + '</th>').join('') +
      '</tr></thead><tbody>' +
      body +
      '</tbody>';
    all('[data-row]').forEach((el) => (el.onclick = () => pick(+el.dataset.row)));
    $('caption').textContent = network
      ? '全网连通率按每 5 分钟的连通状态统计。平均最大分量为最大连通分量所含星数占比的时间平均。无可用链路时链长显示为 —。'
      : opts.area
        ? '时间条只显示科考站。区域平均和最低覆盖率由海域内所有网格中心分别统计。'
        : '可见时段按站点统计，分母为整个观测窗口。完整间隙不含窗口两端，若没有完整间隙则显示 —。';
  }
  function brief(opts, checks) {
    const { latitude, longitude, bounds, dateStr } = DesignReport;
    const box = Coverage.extent(opts.area);
    $('missionText').textContent =
      '为科考站（' +
      latitude(opts.lat) +
      '，' +
      longitude(opts.lon) +
      '）和周边海域设计一套星座。航区为 ' +
      bounds(opts.area) +
      '，每个 5° × 5° 格子的中心都要达到区域下限，共 ' +
      box.cols * box.rows +
      ' 个格点。';
    $('requirements').replaceChildren(
      ...checks.map((check) => {
        const item = document.createElement('span');
        item.textContent = check.name + ' ' + check.target;
        return item;
      }),
    );
    $('missionSettings').textContent =
      dateStr(opts).replace('T', ' ') +
      ' UTC 起，观测 ' +
      opts.hours +
      ' 小时，最低仰角 ' +
      opts.el +
      '°，每 ' +
      opts.dt +
      ' 秒采样。只考查几何覆盖。比较一套备选排布，通过几何初检和两日复核后，写下取舍理由。';
  }
  function progress({ results, opts }, review) {
    if (!opts.area) return;
    const status = Design.assess(results[3], opts);
    $('progress').textContent =
      '毕业挑战　·　' +
      DesignReport.challengeStatus(status, review, $('argument').value) +
      '。设计理由请自行核对，系统只检查是否填写。';
  }
  function verdict({ plans, choice, results, opts }) {
    const r = results[3],
      { status, checks } = describe(r, opts);
    const heading = $('verdict');
    heading.dataset.state = status.blocked ? 'blocked' : status.pass ? 'pass' : 'miss';
    heading.textContent =
      decisionLabel(status) +
      '　·　我的方案 ' +
      layout(plans[3]) +
      (choice !== 3 ? '（上方正在查看基准 ' + names[choice] + '）' : '');
    if (opts.area) brief(opts, checks);
    $('inspection').textContent = opts.area
      ? (status.blocked
          ? DesignReport.overlapMessage(r.overlaps) + '。'
          : '几何初检未发现星位重合。') +
        '海域内最低覆盖率出现在 ' +
        DesignReport.cellName(r.region.weakest) +
        '。'
      : (status.blocked ? '' : '几何初检未发现星位重合。') +
        DesignLessons.guidance(r, status, plans[3], opts);
    $('tests').classList.toggle('blocked', status.blocked);
    $('verification').classList.toggle('blocked', status.blocked);
    $('download').textContent = status.blocked ? '下载待修改的报告 ↓' : '下载设计报告 ↓';
    $('tests').innerHTML = checks
      .map(
        (k) =>
          '<div class="' +
          (k.pass ? '' : 'miss') +
          '"><b>' +
          (k.pass ? '✓ 已满足' : '未满足') +
          ' · ' +
          k.name +
          '</b><br>' +
          k.value +
          '（目标 ' +
          k.target +
          '）</div>',
      )
      .join('');
  }
  function showResults(state) {
    const { n, choice, opts, results, perLayer } = state;
    const r = results[n === 8 ? 0 : choice],
      single = n === 8;
    $('resultTitle').textContent =
      n === 12 ? '03　检验与比较' : single ? '本站什么时候能看见卫星？' : '覆盖时段与性能';
    $('status').textContent =
      (single ? '单星' : names[choice]) +
      ' · ' +
      r.bins.length.toLocaleString('en-US') +
      ' 个样本 · ' +
      opts.dt +
      ' 秒一步';
    const metrics = [
      ['时间覆盖率', num(r.coverage, 2), '%'],
      ['平均可见重数', meanCount(r.mean, 2), '颗'],
      ['最长中断', num(r.longest, 2), '分钟'],
      ['完整间隙均值', num(r.meanGap, 2), r.meanGap === null ? '' : '分钟'],
      single
        ? ['可见窗口', r.passes, '次']
        : ['全网连通率', num(r.connected, 1), r.connected === null ? '' : '%'],
    ];
    $('stats').innerHTML = metrics
      .map(
        ([a, b, c]) =>
          '<div><span>' + a + '</span><strong>' + b + '<small>' + c + '</small></strong></div>',
      )
      .join('');
    $('worst').disabled = !r.longest;
    $('worst').textContent = r.longest ? '定位最长中断' : '全窗无采样中断';
    const [a, b] = r.worst;
    let text = r.longest
      ? '最长一次中断在 +' +
        timeStr(a) +
        ' 至 +' +
        timeStr(b) +
        '，共 ' +
        num(r.longest, 2) +
        ' 分钟。'
      : '本次采样未发现中断。';
    if (!r.passes) text = '整个观测窗口都没有采到可见卫星。';
    if (n === 9)
      text +=
        '基准 B 与 C 的覆盖率相差 ' +
        num(Math.abs(results[1].coverage - results[2].coverage), 2) +
        ' 个百分点，最长中断相差 ' +
        num(Math.abs(results[1].longest - results[2].longest), 2) +
        ' 分钟。';
    if (n === 10 && perLayer.length)
      text +=
        '相对只用第 1 层，增加 ' +
        (r.N - perLayer[0].N) +
        ' 颗星，额外覆盖了 ' +
        num((r.coverage - perLayer[0].coverage) * 0.01 * opts.hours * 60, 2) +
        ' 分钟。';
    if (n === 11 && r.connected !== null)
      text +=
        '在 ' +
        opts.reach +
        ' km 链路上限下，平均最大连通分量占全体卫星的 ' +
        percent(r.component) +
        '。';
    $('reading').textContent = text + '点击任意时间条可回看对应采样时刻。';
    $('compare').hidden = single;
    strips(state);
    showTable(state);
    if (n === 12) verdict(state);
  }
  return { strips, showTable, showResults, progress };
};
