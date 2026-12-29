/* Common result formatting, two-day checks and Markdown reports. No DOM access. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const D = isNode ? require('../src/evaluation.js') : root.Design;
  const C = isNode ? require('../src/coverage.js') : root.Coverage;
  const names = ['A', 'B', 'C', '我的方案'];
  const num = (v, d = 1) => (v == null ? '—' : Number(v.toFixed(d)).toString()),
    meanCount = (v, precision = 2) =>
      v > 0 && +v.toFixed(precision) === 0 ? '＜' + 10 ** -precision : num(v, precision),
    percent = (v) => (v == null ? '—' : num(v) + '%'),
    pad = (v) => String(v).padStart(2, '0');
  const timeStr = (t) =>
    [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t % 60)].map(pad).join(':');
  const dateStr = (opts) => new Date(opts.epoch).toISOString().slice(0, 16);
  const total = (l) => l.p * l.s;
  const layout = (p) => p.map((l) => l.p + '×' + l.s).join(' + ');
  const latitude = (v) => Math.abs(v) + '°' + (v < 0 ? 'S' : v > 0 ? 'N' : '');
  const longitude = (v) => Math.abs(v) + '°' + (v < 0 ? 'W' : v > 0 ? 'E' : '');
  function cellName(k) {
    const { lat, lon } = C.position(k);
    return latitude(lat) + ' ' + longitude(lon);
  }
  function bounds(area) {
    return (
      latitude(area.south) +
      '–' +
      latitude(area.north) +
      '，' +
      longitude(area.west) +
      '–' +
      longitude(area.east) +
      (area.west > area.east ? '（跨日界线）' : '')
    );
  }
  function overlapMessage(hits) {
    return hits
      .map((group) =>
        group.length === 1
          ? '第 ' + group[0] + ' 层内星位重合'
          : '第 ' + group[0] + '、' + group[1] + ' 层之间星位重合',
      )
      .join('，');
  }
  function decisionLabel(status) {
    if (status.blocked) return '构型需修改 · 星位重合';
    return status.pass ? '本次试算达标' : '任务指标未达标';
  }
  function describe(r, opts) {
    const status = D.assess(r, opts);
    const labels = ['卫星预算', '本站时间覆盖率', '本站最长中断', '全网连通率'];
    const actual = [
      r.N + ' 颗',
      num(r.coverage, 2) + '%',
      num(r.longest, 2) + ' 分钟',
      percent(r.connected),
    ];
    const target = [
      '≤ ' + opts.budget + ' 颗',
      '≥ ' + opts.goal + '%',
      '≤ ' + opts.limit + ' 分钟',
      '≥ ' + opts.connected + '%',
    ];
    if (opts.area) {
      labels.push('最高轨道高度', '区域最低覆盖率');
      actual.push(r.height + ' km', num(r.region.minimum, 2) + '%');
      target.push('≤ ' + opts.ceiling + ' km', '≥ ' + opts.floor + '%');
    }
    const checks = status.checks
      .map((pass, i) => ({ pass, name: labels[i], value: actual[i], target: target[i] }))
      .filter((_, i) => i !== 3 || opts.connected > 0);
    return { status, checks };
  }
  const validationKey = (plan, opts) => JSON.stringify([plan, opts]);
  function validateWindow(plan, opts, baselineResult) {
    const key = validationKey(plan, opts);
    const baseline = D.assess(baselineResult, opts);
    let changed = false;
    let pass = true;
    const text = [0, 1].map((day) => {
      const o = D.reviewConditions(opts, day);
      const d = D.evaluate(plan, o),
        status = D.assess(d, o);
      if (status.pass !== baseline.pass) changed = true;
      if (!status.pass) pass = false;
      return (
        new Date(o.epoch).toISOString().slice(0, 10) +
        ' · 覆盖率 ' +
        num(d.coverage, 2) +
        '% · 最长中断 ' +
        num(d.longest, 2) +
        (opts.area
          ? ' min · 区域最低覆盖率 ' + num(d.region.minimum, 2) + '%'
          : ' min · 全网连通率 ' + percent(d.connected)) +
        ' · ' +
        decisionLabel(status)
      );
    });
    text.push(
      baseline.blocked
        ? '两次复核均有星位重合。缩短采样步长不能消除重合，请调整构型。'
        : changed
          ? '至少一次复核改变了原方案的达标结论。请检查临界阈值和过境时刻。'
          : '两次复核均与当前判断一致。两次独立试算均从相同初始轨道参数开始。',
    );
    return { key, text, pass };
  }
  function challengeStatus(status, review, msg) {
    if (!status.pass) return '初检或指标未通过';
    if (!review) return '试算达标，待两日复核';
    if (!review.pass) return '两日复核未通过';
    return msg?.trim() ? '两日复核通过，已记录设计取舍' : '两日复核通过，待填写设计取舍';
  }
  function regionLines(region) {
    if (!region) return [];
    return [
      '## 区域覆盖',
      '',
      bounds(region.area) + '。以 5° × 5° 网格中心采样，共 ' + region.count + ' 点。',
      '',
      '- 时间覆盖率按格子面积加权，平均为 ' + num(region.mean, 2) + '%。',
      '- 最低时间覆盖率为 ' + num(region.minimum, 2) + '%，位于 ' + cellName(region.weakest) + '。',
      '- 各点最长中断中的最大值为 ' +
        num(region.longest, 2) +
        ' 分钟，位于 ' +
        cellName(region.worst) +
        '。',
      '',
      '统计只代表观测窗口中的网格中心，不保证格点之间也达到同样的水平。',
      '',
    ];
  }
  function report({ plans, results, opts, validations, msg, link, region }) {
    const r = results[3],
      { checks, status } = describe(r, opts);
    const review = validations?.key === validationKey(plans[3], opts) ? validations : null;
    const md = [
      '# ' +
        (opts.area ? '毕业挑战 · 南半球远洋科考通信' : '星座构型初步设计报告') +
        (status.blocked ? '（构型需修改）' : ''),
      '',
      ...(opts.area ? ['**挑战进度**　' + challengeStatus(status, review, msg), ''] : []),
      '**总评**　' +
        decisionLabel(status) +
        '。' +
        (status.blocked
          ? overlapMessage(r.overlaps) + '。请调整构型。以下任务指标仅供分析。'
          : '几何初检未发现星位重合。'),
      '',
      '## 任务与观测条件',
      '',
      '地面站纬度 ' +
        opts.lat +
        '°，经度 ' +
        opts.lon +
        '°（北纬、东经为正），最低仰角 ' +
        opts.el +
        '°。起始历元 ' +
        dateStr(opts) +
        ' UTC，时长 ' +
        opts.hours +
        ' 小时，覆盖采样步长 ' +
        opts.dt +
        ' 秒。星间距离上限 ' +
        opts.reach +
        ' km，跨层互选' +
        (opts.cross ? '启用' : '关闭') +
        '。',
      '',
      '## 我的方案',
      '',
      '| 层 | 构型 | 高度 km | 倾角 ° | 面 P | 每面 S | 相位 F | Ω₀ ° | u₀ ° | 星数 |',
      '|---|---|---|---|---|---|---|---|---|---|',
      ...plans[3].map(
        (l, k) =>
          '| ' +
          [
            k + 1,
            l.kind === 'delta' ? 'Walker-Δ' : 'Walker-Star',
            l.h,
            l.i,
            l.p,
            l.s,
            l.f,
            l.o,
            l.u,
            total(l),
          ].join(' | ') +
          ' |',
      ),
      '',
      '## 任务指标（按未舍入值判定）',
      '',
      ...checks.map(
        (c) =>
          '- ' +
          c.name +
          '　' +
          c.value +
          '，目标 ' +
          c.target +
          '，' +
          (c.pass ? '满足' : '未满足'),
      ),
      '',
      '几何初检只检查理想圆轨道一圈内的层内与同高度层间星位重合，不代表工程安全结论。',
      '',
      ...regionLines(r.region || region),
      '## 同条件比较',
      '',
      'A、B、C 分别为 3 × 8、4 × 6、6 × 4，均为 Walker-Δ，550 km，53°，F = 1，Ω₀ = u₀ = 0°。',
      '',
      '| 方案 | 星数 | 时间覆盖率 | 平均重数 | 多重覆盖率 | 最长中断 min | 完整间隙均值 min | 全网连通率 | 平均最大分量 | 平均链长 km |',
      '|---|---|---|---|---|---|---|---|---|---|',
      ...results.map(
        (d, i) =>
          '| ' +
          [
            names[i],
            d.N,
            percent(d.coverage),
            meanCount(d.mean, 3),
            percent(d.multi),
            num(d.longest, 2),
            num(d.meanGap, 2),
            percent(d.connected),
            percent(d.component),
            num(d.linkMean, 1),
          ].join(' | ') +
          ' |',
      ),
      '',
      ...(opts.area
        ? [
            '区域最低覆盖率对照　' +
              results.map((d, i) => names[i] + ' ' + num(d.region.minimum, 2) + '%').join('，') +
              '。',
            '',
          ]
        : []),
      ...(review ? ['## 10 秒步长复核', '', ...review.text.map((s) => '- ' + s), ''] : []),
      '## 设计取舍',
      '',
      msg
        ? msg
            .split('\n')
            .map((s) => '> ' + s.replaceAll('<', '&lt;').replaceAll('>', '&gt;'))
            .join('\n')
        : '待填写。建议比较同等预算下的覆盖率、最长中断与网络连通性。',
      '',
      '## 适用范围',
      '',
      '采用球形地球与二体圆轨道，单站几何可见性按区间中点采样。最长中断计入窗口边界，完整间隙均值不含窗口首尾。网络按 300 秒步长采样。未考虑容量、干扰、指向与交会安全等约束。结果仅用于教学和初步方案比较。',
      '',
      '[复现实验](' +
        link +
        ') · [计算方法](https://github.com/fziruo/orbit-classroom/blob/main/docs/design.md)',
    ];
    return {
      text: md.join('\n'),
      filename: status.blocked
        ? '轨道教室-构型需修改.md'
        : opts.area
          ? '轨道教室-毕业挑战.md'
          : '轨道教室-星座设计报告.md',
    };
  }
  const api = {
    names,
    num,
    meanCount,
    percent,
    pad,
    timeStr,
    dateStr,
    total,
    layout,
    latitude,
    longitude,
    cellName,
    bounds,
    challengeStatus,
    overlapMessage,
    decisionLabel,
    describe,
    validationKey,
    validateWindow,
    report,
  };
  if (isNode) module.exports = api;
  else root.DesignReport = api;
})(globalThis);
