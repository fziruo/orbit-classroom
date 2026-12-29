/* Orbit Classroom · design track. All comparisons use one shared set of conditions. */
(() => {
  'use strict';
  const D = Design,
    $ = (id) => document.getElementById(id),
    all = (s) => Array.from(document.querySelectorAll(s));
  const names = ['A', 'B', 'C', '我的方案'],
    colors = ['#58ddff', '#ffbb6c', '#de99ff'];
  const course = [
    [
      '星地覆盖',
      '一颗卫星能看见哪里？',
      '改变高度和最低仰角，对照侧视图中的仰角和地图上的覆盖圈，再看地面站能看见卫星多久。',
      '将最低仰角从 10° 提高到 30°。覆盖半径和可见时间会一起增加吗？',
      '最低仰角越高，站点越难看见贴近地平线的卫星。用世界地图看星下点轨迹，再点击时间条观察一次过境。',
    ],
    [
      '同星数排布',
      '同样 24 颗星，怎么分到各个轨道面？',
      '固定总星数，对照 3 面 × 8 星、4 面 × 6 星和 6 面 × 4 星。先猜哪组中断最短，再看时间条。',
      '比较 B 和 C 的最长中断。选 C，点「用 C 替换我的方案」，再把 F 改为 0。先检查星位重合提示，再判断方案是否可用。',
      '总星数相同，增加轨道面会减少每面的卫星数。面间和面内间隔一起改变，覆盖时段可能更均匀，也可能更集中。结果取决于站点、时窗和初始位置。',
    ],
    [
      '多层组合',
      '第二层该补在哪里？',
      '给每层分别设置高度、倾角、轨道面和相位，比较各层单独可见的时段与组合后的覆盖。',
      '点「试北纬 70°」，记录第一层的空档。加一层，再从首层减去新增星数。若只服务这个站，第一层还有必要吗？',
      '组合覆盖是各层可见时间的并集。若两层同时可见，重数会增加，覆盖率不一定增加。同预算比较时，记得从原层扣除新增星数。',
    ],
    [
      '性能评价',
      '地面看得见，全网就能连通吗？',
      '把覆盖、可见重数、重访间隙和星间网络分开评价，判断每一个数值能回答什么问题。',
      '点「组网示例」，将星间距离上限从 6,000 km 降到 4,000 km。全网连通率和站点覆盖率各自怎样变化？',
      '地面几何可见性由轨道和仰角决定，星间连通性还要看拓扑、遮挡和距离上限。一个分离的网络仍然可能让地面站一直看到卫星。',
    ],
    [
      '综合设计',
      '你的星座能完成这项任务吗？',
      '先定义地面站和指标，再选择星座构型。用统一条件检验你的设计，并写出取舍依据。',
      '在卫星预算内提交一套构型。至少与一个同条件方案比较，再换一个起始历元或更细采样步长，判断结论是否稳健。',
      '若时间覆盖率很高却仍有长中断，优先检查空档分布。若站点超出倾角与覆盖半角所能到达的纬度范围，先检查倾角和高度。若只有连通率未通过，检查星间距离和面内间隔。',
    ],
  ];
  const field = {
    h: ['高度 h', 250, 2000, 10, ' km'],
    i: ['倾角 i', 0, 180, 1, '°'],
    p: ['轨道面 P', 1, 12, 1, ''],
    s: ['每面星数 S', 1, 12, 1, ''],
    f: ['相位因子 F', 0, 11, 1, ''],
    o: ['升交点赤经 Ω₀', 0, 359, 1, '°'],
    u: ['纬度幅角 u₀', 0, 359, 1, '°'],
    lat: ['站点纬度 °', -90, 90, 0.1],
    lon: ['站点经度 °', -180, 180, 0.1],
    el: ['最低仰角', 0, 70, 1, '°'],
    hours: ['时长 h', 0, 24, 1, '', [6, 12, 24]],
    dt: ['采样步长 s', 1, 60, 1, '', [10, 30, 60]],
    reach: ['星间距离上限 km', 500, 15000, 50],
    budget: ['卫星数上限', 1, 432, 1],
    goal: ['覆盖率下限 %', 0, 100, 0.1],
    limit: ['中断上限 min', 0, 1440, 1],
    connected: ['连通率下限 %', 0, 100, 0.1],
  };
  const keys = ['h', 'i', 'p', 's', 'f', 'o', 'u'],
    conds = ['lat', 'lon', 'el', 'hours', 'dt', 'reach'],
    goals = ['budget', 'goal', 'limit', 'connected'];
  const copy = (x) => JSON.parse(JSON.stringify(x)),
    num = (v, d = 1) => (v == null ? '—' : Number(v.toFixed(d)).toString()),
    meanCount = (v, precision = 2) =>
      v > 0 && +v.toFixed(precision) === 0 ? '＜' + 10 ** -precision : num(v, precision),
    percent = (v) => (v == null ? '—' : num(v) + '%'),
    pad = (v) => String(v).padStart(2, '0');
  const timeStr = (t) =>
    [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t % 60)].map(pad).join(':');
  const dateStr = () => new Date(opts.epoch).toISOString().slice(0, 16);
  const total = (l) => l.p * l.s;
  const code = (l) =>
    (l.kind === 'star' ? 'Star' : 'Δ') + ' ' + l.i + '° ' + total(l) + '/' + l.p + '/' + l.f;
  const layout = (p) => p.map((l) => l.p + '×' + l.s).join(' + ');
  const sampleNet = () => [D.shell(6, 8, { h: 900 })];
  const defaultPlan = (n) => (n === 10 ? [D.shell(), D.extra()] : [D.shell()]);
  const params = new URLSearchParams(location.search),
    bounded = (x, a, b, f) => (Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : f);
  const entry = bounded(Number(params.get('lesson')) | 0, 8, 12, 8);
  let n = entry,
    opts = { ...D.conditions },
    plans = D.examples(),
    solo = D.single(),
    choice = 3,
    layer = 0;
  let t = 0,
    locked = false,
    table = 'site',
    view = new DesignView($('sky')),
    model,
    results = [],
    perLayer = [],
    cache = new Map();
  let validations = null;
  let run = 0,
    dirty = 0,
    stamp = 0,
    noteTimer,
    pointer = null,
    undo = null,
    preview = null,
    origin = '';
  const active = () => (n === 8 ? solo : plans[choice]);
  const own = () => n === 8 || choice === 3;
  const current = () => active()[layer];
  const canLock = () => plans[3].length === 1 && total(plans[3][0]) === 24;
  const on = (el, flag) => el.setAttribute('aria-pressed', String(flag));
  function normalize(k, v, f) {
    const [, a, b, s, , choices] = field[k];
    if (!Number.isFinite(v) || (choices && !choices.includes(v))) return f;
    return +bounded(a + Math.round((v - a) / s) * s, a, b, f).toFixed(4);
  }
  function cleanLayer(v) {
    const l = D.shell();
    for (const k of keys) l[k] = normalize(k, v?.[k], l[k]);
    if (v?.kind === 'star') l.kind = 'star';
    l.f = Math.min(l.f, l.p - 1);
    return l;
  }
  function hydrate() {
    let data;
    if (location.hash.length < 8000)
      try {
        data = JSON.parse(decodeURIComponent(location.hash.slice(1)));
      } catch {}
    if (!data || data.v !== 1) {
      try {
        data = JSON.parse(localStorage.getItem('orbit-design-v1'));
      } catch {}
    }
    const valid = data?.v === 1;
    origin = valid ? (location.hash ? '从分享链接载入' : '从本机继续') : '';
    plans[3] = defaultPlan(n);
    if (valid) {
      if (Array.isArray(data.p) && data.p.length && data.p.length <= 3)
        plans[3] = data.p.map(cleanLayer);
      if (data.single) {
        solo = [cleanLayer(data.single)];
        Object.assign(solo[0], { p: 1, s: 1, f: 0 });
      }
      for (const k of [...conds, ...goals]) opts[k] = normalize(k, data.c?.[k], opts[k]);
      opts.cross = data.c?.cross !== false;
      opts.epoch = bounded(
        data.c?.epoch,
        Date.UTC(2000, 0, 1),
        Date.UTC(2099, 11, 30, 23, 59),
        opts.epoch,
      );
      if (location.hash && data.stage === n) {
        t = bounded(data.t, 0, opts.hours * 3600, 0);
        if (n !== 8) choice = bounded(data.choice | 0, 0, 3, 3);
        layer = bounded(data.layer | 0, 0, active().length - 1, 0);
      }
    }
    if (params.get('from') === 'course' && !location.hash) {
      origin = '从基础篇带入构型';
      const l = {};
      for (const k of keys) if (params.has(k)) l[k] = Number(params.get(k));
      l.kind = params.get('kind');
      plans[3] = [cleanLayer(l)];
      choice = 3;
      layer = 0;
      t = bounded(Number(params.get('t')), 0, opts.hours * 3600, 0);
    }
    locked = n === 9 && canLock();
  }
  function snapshot() {
    return {
      v: 1,
      stage: n,
      p: plans[3],
      single: solo[0],
      c: opts,
      choice,
      layer,
      t: Math.floor(t),
    };
  }
  function save() {
    try {
      // A temporary network demonstration must never replace a student's saved work.
      if (preview) return;
      localStorage.setItem('orbit-design-v1', JSON.stringify(snapshot()));
    } catch {}
  }
  function notify(msg) {
    clearTimeout(noteTimer);
    $('toast').textContent = msg;
    $('toast').hidden = false;
    noteTimer = setTimeout(() => ($('toast').hidden = true), 2300);
  }
  function setView(k) {
    view.type = k;
    if (k === 'earth') {
      view.lon = opts.lon - 22;
      view.lat = bounded(opts.lat - 13, -75, 75, 10);
    }
    if (k === 'polar') {
      view.lon = -90;
      view.lat = 90;
    }
    all('[data-view]').forEach((el) => on(el, el.dataset.view === k));
    $('rings').disabled = $('mesh').disabled = k === 'map';
    if (model) draw();
  }
  function fillRange(el) {
    el.style.setProperty('--at', (100 * (+el.value - el.min)) / Math.max(1, el.max - el.min) + '%');
  }
  function draw() {
    if (!model) return;
    const count = view.draw(model, t);
    if (!count) return;
    const { nVisible, best, back, graph } = count;
    $('now').textContent = '可见 ' + nVisible + ' 星 · 最高仰角 ' + num(best) + '°';
    $('corner').textContent = back
      ? '地面站在背面'
      : graph && view.type !== 'map'
        ? '星间链路 ' +
          graph.count +
          ' 条 · 最大连通分量 ' +
          graph.largest +
          '/' +
          model.nodes.length +
          ' 星'
        : view.type === 'map'
          ? '地固系 · 星下点与覆盖范围'
          : '拖动旋转 · 地固视角';
    $('time').value = Math.round(t);
    fillRange($('time'));
    $('clock').textContent = timeStr(t);
    all('.track i').forEach((el) => (el.style.left = (100 * t) / (opts.hours * 3600) + '%'));
  }
  function stop() {
    cancelAnimationFrame(run);
    run = 0;
    $('play').textContent = '▶';
    $('play').setAttribute('aria-label', '播放');
  }
  function clock(ms) {
    if (ms - stamp > 32) {
      t = Math.min(
        opts.hours * 3600,
        t + (Math.min(ms - stamp, 150) * Number($('speed').value)) / 1000,
      );
      stamp = ms;
      draw();
    }
    if (t >= opts.hours * 3600) {
      stop();
      return;
    }
    run = requestAnimationFrame(clock);
  }
  function seek(value) {
    stop();
    t = Math.max(0, Math.min(value, opts.hours * 3600));
    draw();
  }
  function quick() {
    const p = active();
    model = D.prepare(p, opts);
    $('keys').innerHTML =
      '<span style="color:#fff391">◆ 地面站</span>' +
      p
        .map(
          (_, k) =>
            '<span style="color:' +
            colors[k] +
            '">● ' +
            (n === 8 ? '卫星' : '第 ' + (k + 1) + ' 层') +
            '</span>',
        )
        .join('');
    $('time').max = opts.hours * 3600;
    t = Math.min(t, opts.hours * 3600);
    const l = current(),
      angle = D.footprint(l.h, opts.el),
      latMax = Math.min(l.i, 180 - l.i);
    $('modelstats').innerHTML =
      n === 8
        ? '<b>地表覆盖半径 ' +
          num(angle * Orbit.R, 0) +
          ' km</b> · 半角 ' +
          num(angle / Orbit.rad) +
          '°<br>绕行周期 ' +
          num(D.circuit(l) / 60) +
          ' 分钟 · 最高星下点纬度 ' +
          latMax +
          '°'
        : '<b>' +
          code(l) +
          '</b> · 共 ' +
          model.nodes.length +
          ' 颗星<br>面内间隔 ' +
          num(360 / l.s) +
          '°' +
          (l.p > 1
            ? ' · ΔΩ ' + num(Orbit.planeStep(l)) + '° · Δu ' + num(Orbit.phaseStep(l)) + '°'
            : '');
    if (n !== 8 && l.p * l.s > 1)
      $('modelstats').append(
        document.createElement('br'),
        '本层一圈内最小星间距约 ' + num(D.minSpacing(l), 1) + ' km',
      );
    if (n === 8) {
      const theta = opts.el * Orbit.rad;
      $('elevRay').setAttribute('transform', 'rotate(' + -opts.el + ' 32 105)');
      $('elevArc').setAttribute(
        'd',
        'M32 105 H72 A40 40 0 0 0 ' +
          (32 + 40 * Math.cos(theta)) +
          ' ' +
          (105 - 40 * Math.sin(theta)) +
          ' Z',
      );
      $('elLabel').textContent = '最低仰角 ' + opts.el + '°';
    }
    const warn = [];
    const hits = D.overlaps(model);
    if (hits.length) warn.push(overlapMessage(hits) + '。请调整 F 或排布，当前构型需修改。');
    const unreachable = latitudeHint(p);
    if (unreachable) warn.push(unreachable);
    if (p.some((v) => v.p > 1 && (v.i === 0 || v.i === 180)))
      warn.push('赤道轨道无法用升交点赤经区分多个轨道面。');
    if (new Set(p.map((v) => v.h)).size < p.length) warn.push('有壳层同高，还需另外评估交会风险。');
    $('hint').textContent = explain();
    $('warning').hidden = !warn.length;
    $('warning').textContent = warn.join(' ');
    draw();
  }
  function cached(p) {
    const key = JSON.stringify([p, ...conds.map((k) => opts[k]), opts.cross, opts.epoch]);
    if (!cache.has(key)) {
      if (cache.size >= 16) cache.delete(cache.keys().next().value);
      cache.set(key, D.evaluate(p, opts));
    }
    return cache.get(key);
  }
  function simulate() {
    const key = JSON.stringify([plans[3], opts]);
    if (validations?.key !== key) {
      validations = null;
      $('verification').textContent = '';
    }
    clearTimeout(dirty);
    dirty = 0;
    results = n === 8 ? [cached(solo)] : plans.map(cached);
    perLayer = n === 10 && active().length > 1 ? active().map((l) => cached([l])) : [];
    showResults();
    save();
  }
  function update(immediate = false) {
    stop();
    quick();
    clearTimeout(dirty);
    if (immediate) simulate();
    else {
      $('status').textContent = '正在重新计算…';
      dirty = setTimeout(simulate, 125);
    }
  }
  function explain() {
    const l = current();
    if (!own())
      return (
        '基准方案 ' +
        names[choice] +
        ' 固定为 550 km、53°、F = 1。可替换到「我的方案」再单独改动一个参数。'
      );
    if (n === 8)
      return '打开地面轨迹，白色虚线表示未来一圈的星下点路径。卫星进入本站视野时，地面站与卫星之间出现绿色连线。';
    if (n === 9)
      return (
        'T = P × S。' +
        (locked
          ? '总星数锁定为 24，改变轨道面数时，每面星数自动调整。'
          : '总星数已解锁，比较时请同时留意卫星数量。') +
        '相位因子 F 取 0 到 ' +
        (l.p - 1) +
        ' 的整数。'
      );
    if (n === 10)
      return active().length === 1
        ? '点「加一层」，给第二层设置不同的倾角和高度。下方会分开显示各层和合并后的可见时段。'
        : '各层共享历元，参数独立。只在第一层无星可见时补上的时段，才会提高单站时间覆盖率。';
    if (n === 11)
      return preview
        ? '在观测条件中把星间距离上限调到 4,000 km。比较全网连通率与单站覆盖率，再回到自己的方案。'
        : '点「组网示例」临时试用 48 颗星。全网连通时，每颗星都能直接或经其他星联系所有卫星。';
    return (
      '本层星下点最远到南北纬 ' +
      Math.min(l.i, 180 - l.i) +
      '°，单星覆盖半角约 ' +
      num(D.footprint(l.h, opts.el) / Orbit.rad, 2) +
      '°。先判断能否覆盖本站，再比较时间条。'
    );
  }
  function carryNotice() {
    const changed = conds
      .filter((k) => opts[k] !== D.conditions[k])
      .map(
        (k) =>
          ({
            lat: '纬度 ' + opts.lat + '°',
            lon: '经度 ' + opts.lon + '°',
            el: '最低仰角 ' + opts.el + '°（默认 10°）',
            hours: opts.hours + ' 小时',
            dt: '步长 ' + opts.dt + ' 秒',
            reach: '星间上限 ' + opts.reach + ' km',
          })[k],
      );
    if (opts.epoch !== D.conditions.epoch) changed.push('起始历元已调整');
    if (!opts.cross) changed.push('未启用跨层链路');
    const preset = Object.entries(D.missions).find(([, values]) =>
      Object.keys(values).every((k) => values[k] === opts[k]),
    )?.[0];
    for (const b of all('[data-mode]')) on(b, b.dataset.mode === preset);
    if (n === 12 && preset) changed.length = 0;
    $('restore').textContent = n === 12 ? '恢复默认观测（35°N，10°）' : '还原示例观测条件';
    const carry = n > 8 && origin && !preview && !changed.length;
    $('carry').hidden = !!preview || (!changed.length && !carry);
    $('restore').hidden = !changed.length;
    $('carryText').textContent =
      (origin ? origin + '。' : '') +
      (changed.length
        ? '与默认示例不同的观测条件　' + changed.join('、') + '。重置构型会保留这些条件。'
        : n === 9
          ? '第 08 课的单星参数单独保存。本课使用「我的方案」比较排布。'
          : n === 12
            ? '切换任务会更换观测条件与门槛，保留构型。'
            : '当前构型在「我的方案」中，基准 A、B、C 固定。');
    $('preview').hidden = !preview;
  }
  function setNumberFields(id, list) {
    $(id).innerHTML = list
      .map((k) => {
        const [label, lo, hi, step, , choices] = field[k];
        return (
          '<label>' +
          (k === 'el' ? '最低仰角 °' : label) +
          (choices
            ? '<select id="opt-' +
              k +
              '">' +
              choices.map((v) => '<option>' + v + '</option>').join('') +
              '</select>'
            : '<input type="number" required id="opt-' +
              k +
              '" min="' +
              lo +
              '" max="' +
              hi +
              '" step="' +
              step +
              '">') +
          '</label>'
        );
      })
      .join('');
    for (const k of list) {
      const el = $('opt-' + k);
      el.value = opts[k];
      el.onchange = () => {
        origin = '';
        opts[k] = normalize(k, el.value === '' ? NaN : Number(el.value), opts[k]);
        el.value = opts[k];
        if (k === 'lat' || k === 'lon') setView('earth');
        settingsText();
        controls();
        update(true);
      };
    }
  }
  function settingsText() {
    for (const k of [...conds, ...goals]) $('opt-' + k).value = opts[k];
    $('epoch').value = dateStr();
    $('cross').checked = opts.cross;
    $('condSummary').textContent =
      Math.abs(opts.lat) +
      '°' +
      (opts.lat < 0 ? 'S' : 'N') +
      '  ' +
      Math.abs(opts.lon) +
      '°' +
      (opts.lon < 0 ? 'W' : 'E') +
      '　仰角 ≥ ' +
      opts.el +
      '°　' +
      opts.hours +
      ' 小时　步长 ' +
      opts.dt +
      ' s　' +
      dateStr().replace('T', ' ') +
      ' UTC';
    carryNotice();
    $('goaltxt').textContent =
      (document.querySelector('[data-mode][aria-pressed="true"]')?.textContent || '自定任务') +
      '　·　目标站点见下方观测条件。连通率下限为 0 时不要求组网。';
  }
  function rangeHTML(k, v, l) {
    const [name, min, limit, step, suffix] = field[k],
      hi = k === 'f' ? l.p - 1 : limit;
    const value =
      k === 'p' && locked
        ? '<select id="r-p" aria-label="轨道面 P">' +
          [2, 3, 4, 6, 8, 12]
            .map(
              (p) =>
                '<option value="' +
                p +
                '" ' +
                (p === v ? 'selected' : '') +
                '>' +
                p +
                ' 面 × ' +
                24 / p +
                ' 星</option>',
            )
            .join('') +
          '</select>'
        : '<input id="r-' +
          k +
          '" type="range" min="' +
          min +
          '" max="' +
          hi +
          '" step="' +
          step +
          '" value="' +
          v +
          '" ' +
          (hi === min ? 'disabled' : '') +
          '>';
    return (
      '<div><label for="r-' +
      k +
      '" class="formrow">' +
      name +
      '<output id="v-' +
      k +
      '">' +
      v +
      (suffix || '') +
      '</output></label>' +
      value +
      '</div>'
    );
  }
  function controls() {
    const l = current(),
      p = active(),
      isSingle = n === 8;
    $('modelname').textContent = isSingle ? '单星与地面站' : n === 12 ? '02　构建方案' : '星座构型';
    $('tabs').hidden = isSingle;
    $('elevation').hidden = !isSingle;
    $('reset').textContent = isSingle ? '重置单星' : preview ? '重置示例' : '重置我的构型';
    $('tabs').innerHTML = names
      .map(
        (v, i) =>
          '<button data-pick="' + i + '" aria-pressed="' + (choice === i) + '">' + v + '</button>',
      )
      .join('');
    $('tabs')
      .querySelectorAll('button')
      .forEach((el) => (el.onclick = () => pick(+el.dataset.pick)));
    $('shelltools').hidden = isSingle || !own() || (n < 10 && p.length === 1);
    $('layers').innerHTML = p
      .map(
        (_, k) =>
          '<button data-layer="' +
          k +
          '" aria-pressed="' +
          (k === layer) +
          '">层 ' +
          (k + 1) +
          '</button>',
      )
      .join('');
    for (const el of $('layers').children)
      el.onclick = () => {
        layer = +el.dataset.layer;
        controls();
        quick();
        save();
      };
    $('add').hidden = p.length >= 3 || n < 10;
    $('remove').hidden = p.length === 1;
    $('offsets').hidden = !own() || isSingle;
    const arr = isSingle
      ? ['h', 'el', 'i', 'u']
      : own()
        ? ['h', 'i', 'p', ...(locked ? [] : ['s']), 'f']
        : [];
    const family =
      '<div class="switch full"><button id="delta" aria-pressed="' +
      (l.kind === 'delta') +
      '">Walker-Δ · 360°</button><button id="star" aria-pressed="' +
      (l.kind === 'star') +
      '">Walker-Star · 180°</button></div>';
    $('fields').innerHTML =
      (!isSingle && own() ? family : '') +
      arr.map((k) => rangeHTML(k, k === 'el' ? opts.el : l[k], l)).join('') +
      (!isSingle && own() && n === 9 && p.length === 1
        ? '<label class="check full"><input type="checkbox" id="lock" ' +
          (locked ? 'checked' : '') +
          '>锁定总星数 24 颗</label>'
        : '');
    $('angles').innerHTML =
      own() && !isSingle ? ['o', 'u'].map((k) => rangeHTML(k, l[k], l)).join('') : '';
    if ($('lock'))
      $('lock').onchange = () => {
        locked = $('lock').checked;
        if (locked && !canLock()) {
          l.p = 4;
          l.s = 6;
          l.f = Math.min(l.f, 3);
        }
        controls();
        update(true);
      };
    for (const k of ['delta', 'star'])
      if ($(k))
        $(k).onclick = () => {
          l.kind = k;
          controls();
          update(true);
        };
    for (const k of [...arr, 'o', 'u']) {
      const el = $('r-' + k);
      if (!el) continue;
      if (el.type === 'range') fillRange(el);
      el.oninput = () => {
        const x = Number(el.value);
        if (k === 'el') {
          origin = '';
          opts.el = x;
          settingsText();
        } else l[k] = x;
        if (k === 'p') {
          if (locked) l.s = 24 / l.p;
          l.f = Math.min(l.f, l.p - 1);
          $('r-f').max = l.p - 1;
          $('r-f').disabled = l.p === 1;
          $('r-f').value = l.f;
          $('v-f').textContent = l.f;
          fillRange($('r-f'));
        }
        $('v-' + k).textContent = x + (field[k][4] || '');
        if (el.type === 'range') fillRange(el);
        update();
      };
      el.onchange = () => {
        if (dirty) simulate();
      };
    }
    $('example').replaceChildren();
    const action = (label, fn) => {
      const el = document.createElement('button');
      el.className = 'quiet';
      el.textContent = label;
      el.onclick = fn;
      $('example').append(el);
    };
    if (!own()) action('用 ' + names[choice] + ' 替换我的方案', () => replacePlan(copy(p)));
    else if (n >= 10) {
      if (n === 10) {
        action('试北纬 70°', () => {
          opts.lat = 70;
          origin = '只改变站点纬度';
          settingsText();
          setView('earth');
          update(true);
        });
        action('双层示例', () => replacePlan(defaultPlan(10)));
      }
      if (n === 11 && !preview) action('组网示例', startPreview);
      if (preview) action('返回我的方案', () => finishPreview(false));
      if (n === 12) action('换成 48 星示例', () => replacePlan(sampleNet()));
      if (!preview) action('24 星起点', () => replacePlan([D.shell()]));
    }
    if (undo && !isSingle)
      action('撤销替换', () => {
        const last = undo;
        undo = null;
        plans[3] = last;
        pick(3);
      });
    $('hint').textContent = explain();
  }
  function pick(idx) {
    choice = idx;
    layer = 0;
    locked = n === 9 && canLock();
    controls();
    update(true);
  }
  function startPreview() {
    save();
    preview = { plan: plans[3], opts: { ...opts }, undo, origin };
    undo = null;
    plans[3] = sampleNet();
    opts.reach = D.conditions.reach;
    $('conditions').open = true;
    settingsText();
    pick(3);
    $('conditions').scrollIntoView({ block: 'start' });
  }
  function finishPreview(keep, leaving = false) {
    if (!preview) return;
    if (!keep) {
      plans[3] = preview.plan;
      opts = preview.opts;
      undo = preview.undo;
      origin = preview.origin;
    } else {
      undo = copy(preview.plan);
      origin = '已保留组网练习中的方案与条件';
    }
    preview = null;
    if (leaving) return;
    settingsText();
    setView('earth');
    pick(3);
  }
  $('returnPlan').onclick = () => finishPreview(false);
  $('keepPlan').onclick = () => finishPreview(true);
  function replacePlan(next) {
    undo = copy(plans[3]);
    plans[3] = next;
    pick(3);
  }
  function selected() {
    return results[n === 8 ? 0 : choice];
  }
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
  function strips() {
    const host = $('timelines');
    host.replaceChildren();
    const rows =
      n === 8
        ? [['本站可见', selected(), null]]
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
  function showTable() {
    if (n === 8) return;
    all('[data-table]').forEach((x) => on(x, x.dataset.table === table));
    const network = table === 'links';
    const head = network
      ? ['全网连通率', '平均最大分量', '平均链长 km', '最长链路 km']
      : ['时间覆盖率', '平均重数', '≥ 2 星占比', '最长中断 min', '完整间隙均值 min'];
    const body = results
      .map((r, j) => {
        const cells = network
          ? [percent(r.connected), percent(r.component), num(r.linkMean, 0), num(r.maxLink, 0)]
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
      : '可见时段按站点统计，分母为整个观测窗口。完整间隙不含窗口两端，若没有完整间隙则显示 —。';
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
  function latitudeHint(plan) {
    const b = D.latitudeBand(plan, opts);
    if (!b.outside) return '';
    return (
      '为什么看不见？' +
      (plan.length > 1 ? '覆盖最远的是第 ' + (b.index + 1) + ' 层。' : '') +
      '星下点最远到 ' +
      num(b.track) +
      '°，再加覆盖半角 ' +
      num(b.half, 2) +
      '°，最多约到 ' +
      num(b.limit, 2) +
      '°。站点纬度为 ' +
      Math.abs(opts.lat) +
      '°，超出范围。先让倾角靠近 90° 或提高轨道高度，只增加同轨卫星无效。'
    );
  }
  function guidance(r, status) {
    if (status.blocked)
      return (
        overlapMessage(r.overlaps) +
        '。即使数值达标也应排除。先试着改变相位因子 F 或面数，再检查星位和性能。'
      );
    const unreachable = latitudeHint(plans[3]);
    if (unreachable && opts.goal > 0) return unreachable;
    const [budget, coverage, gap, net] = status.checks;
    if (!budget)
      return (
        '超出预算 ' + (r.N - opts.budget) + ' 颗。先减少每面星数，或移除对目标站贡献很小的层。'
      );
    if (!coverage)
      return r.multi > 0
        ? '有 ' +
            percent(r.multi) +
            ' 的时间至少两星可见。固定总星数，试着改变面数或 F，让重叠的过境填补空档。'
        : '先确认站点是否接近覆盖边缘。适当提高高度可扩大单星覆盖圈，再比较覆盖时段。';
    if (!gap)
      return '点「定位最长中断」回看空档，固定总星数调整轨道面数和相位 F。比较最长中断是否缩短。';
    if (!net)
      return r.N < 2
        ? '单星无法评价全网连通率。先增加节点。'
        : '查看「星间网络」。先核对距离上限与遮挡，再试着增加每面星数、减小相邻星距离。';
    return '现在试着少用几颗星，或比较另一种同星数排布。写下你为哪一项指标作了取舍。';
  }
  function outcomes(r) {
    const names = ['卫星预算', '时间覆盖率', '最长中断', '全网连通率'];
    const actual = [
      r.N + ' 颗',
      percent(r.coverage),
      num(r.longest, 2) + ' 分钟',
      percent(r.connected),
    ];
    const target = [
      '≤ ' + opts.budget + ' 颗',
      '≥ ' + opts.goal + '%',
      '≤ ' + opts.limit + ' 分钟',
      '≥ ' + opts.connected + '%',
    ];
    return D.assess(r, opts)
      .checks.map((pass, i) => ({ pass, name: names[i], value: actual[i], target: target[i] }))
      .filter((_, i) => i !== 3 || opts.connected > 0);
  }
  function verdict() {
    const r = results[3],
      status = D.assess(r, opts),
      checks = outcomes(r);
    const heading = $('verdict');
    heading.dataset.state = status.blocked ? 'blocked' : status.pass ? 'pass' : 'miss';
    heading.textContent =
      decisionLabel(status) +
      '　·　我的方案 ' +
      layout(plans[3]) +
      (choice !== 3 ? '（上方正在查看基准 ' + names[choice] + '）' : '');
    $('inspection').textContent =
      (status.blocked ? '' : '几何初检未发现星位重合。') + guidance(r, status);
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
  function showResults() {
    const r = selected(),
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
    strips();
    showTable();
    if (n === 12) verdict();
  }
  function validateWindow() {
    if (dirty) simulate();
    const key = JSON.stringify([plans[3], opts]);
    const baseline = D.assess(results[3], opts);
    let changed = false;
    const text = [0, 1].map((day) => {
      const o = { ...opts, dt: 10, epoch: opts.epoch + day * 86400000 };
      const d = D.evaluate(plans[3], o),
        status = D.assess(d, o);
      if (status.pass !== baseline.pass) changed = true;
      return (
        new Date(o.epoch).toISOString().slice(0, 10) +
        ' · 覆盖率 ' +
        num(d.coverage, 2) +
        '% · 最长中断 ' +
        num(d.longest, 2) +
        ' min · 全网连通率 ' +
        percent(d.connected) +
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
    validations = { key, text };
    $('verification').textContent = text.join(String.fromCharCode(10));
  }
  $('verify').onclick = validateWindow;
  function report() {
    if (dirty) simulate();
    const r = results[3],
      checks = outcomes(r),
      status = D.assess(r, opts),
      msg = $('argument').value.trim();
    const md = [
      '# 星座构型初步设计报告' + (status.blocked ? '（构型需修改）' : ''),
      '',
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
        dateStr() +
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
      ...(validations
        ? ['## 10 秒步长复核', '', ...validations.text.map((s) => '- ' + s), '']
        : []),
      '## 设计取舍',
      '',
      msg
        ? msg
            .split(String.fromCharCode(10))
            .map((s) => '> ' + s.replaceAll('<', '&lt;').replaceAll('>', '&gt;'))
            .join(String.fromCharCode(10))
        : '待填写。建议比较同等预算下的覆盖率、最长中断与网络连通性。',
      '',
      '## 适用范围',
      '',
      '采用球形地球与二体圆轨道，单站几何可见性按区间中点采样。最长中断计入窗口边界，完整间隙均值不含窗口首尾。网络按 300 秒步长采样。未考虑容量、干扰、指向与交会安全等约束。结果仅用于教学和初步方案比较。',
      '',
      '[复现实验](' +
        link(12, 3) +
        ') · [计算方法](https://github.com/fziruo/orbit-classroom/blob/main/docs/design.md)',
    ];
    const url = URL.createObjectURL(
      new Blob([md.join(String.fromCharCode(10))], { type: 'text/markdown;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = status.blocked ? '轨道教室-构型需修改.md' : '轨道教室-星座设计报告.md';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function link(stage = n, idx = choice) {
    const url = new URL('https://fziruo.github.io/orbit-classroom/design/');
    url.searchParams.set('lesson', stage);
    url.hash = encodeURIComponent(JSON.stringify({ ...snapshot(), stage, choice: idx }));
    return url.href;
  }
  function page(step, init = false) {
    stop();
    n = step;
    if (!init) {
      const reverting = !!preview;
      finishPreview(false, true);
      origin = reverting ? '已退出组网示例，恢复原方案与观测条件' : '沿用上一课的观测条件';
      choice = 3;
      layer = 0;
      locked = step === 9 && canLock();
      t = 0;
      try {
        history.replaceState(null, '', '?lesson=' + step);
      } catch {}
    }
    const entry = course[n - 8];
    document.title = entry[0] + ' · 轨道教室';
    $('title').textContent = entry[1];
    $('kicker').textContent = '星座设计篇　·　' + pad(n) + ' / 12　·　' + entry[0];
    $('intro').textContent = entry[2];
    $('practiceText').textContent = entry[3];
    $('answer').textContent = entry[4];
    $('walkthrough').hidden = n < 11;
    $('walkthrough').open = n >= 11 && init && params.get('guide') === '1';
    $('launchGuide').hidden = n < 11;
    $('decision').hidden = $('spec').hidden = n !== 12;
    $('insight').open = false;
    $('offsets').open = false;
    $('prev').textContent = n === 8 ? '← 07 相位因子' : '← 上一课';
    $('next').textContent = n === 12 ? '查看设计结论 ↓' : '下一课 · ' + course[n - 7][0] + ' →';
    all('#lessons button').forEach((e, j) =>
      e.setAttribute('aria-current', j === n - 8 ? 'step' : 'false'),
    );
    const menu = $('lessons'),
      btn = menu.children[n - 8];
    menu.scrollLeft = btn.offsetLeft - menu.offsetLeft - (menu.clientWidth - btn.offsetWidth) / 2;
    for (const [k, value] of Object.entries({
      rings: true,
      caps: n !== 11,
      path: n === 8,
      mesh: n === 11,
    })) {
      view[k] = $(k).checked = value;
    }
    table = n === 11 ? 'links' : 'site';
    $('conditions').open = n === 11;
    model = null;
    setView('earth');
    settingsText();
    controls();
    update(true);
    if (!init) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  for (const [k, item] of course.entries()) {
    const b = document.createElement('button');
    b.innerHTML = '<b>' + pad(k + 8) + '</b>' + item[0];
    b.onclick = () => page(k + 8);
    $('lessons').append(b);
  }
  all('[data-view]').forEach((el) => (el.onclick = () => setView(el.dataset.view)));
  all('[data-table]').forEach(
    (el) =>
      (el.onclick = () => {
        table = el.dataset.table;
        showTable();
      }),
  );
  all('[data-mode]').forEach(
    (el) =>
      (el.onclick = () => {
        const key = el.dataset.mode;
        origin = '';
        Object.assign(opts, D.missions[key]);
        settingsText();
        controls();
        setView('earth');
        update(true);
        notify('已切换观测条件与任务阈值，保留当前构型');
      }),
  );
  $('add').onclick = () => {
    if (plans[3].length >= 3) return;
    const l = D.extra();
    if (plans[3].length === 2) Object.assign(l, { h: 1200, i: 42, kind: 'delta', u: 45 });
    plans[3].push(l);
    layer = plans[3].length - 1;
    controls();
    update(true);
  };
  $('remove').onclick = () => {
    if (plans[3].length < 2) return;
    undo = copy(plans[3]);
    plans[3].splice(layer, 1);
    layer = 0;
    controls();
    update(true);
  };
  $('reset').onclick = () => {
    if (n === 8) {
      solo = D.single();
      settingsText();
      choice = 3;
      layer = 0;
      controls();
      update(true);
    } else if (preview) {
      plans[3] = sampleNet();
      pick(3);
    } else replacePlan(defaultPlan(n));
    setView('earth');
    seek(0);
  };
  $('restore').onclick = () => $('defaults').click();
  $('defaults').onclick = () => {
    origin = '已还原默认观测条件，构型与任务门槛不变';
    for (const k of [...conds, 'cross', 'epoch']) opts[k] = D.conditions[k];
    settingsText();
    controls();
    setView('earth');
    update(true);
  };
  $('cross').onchange = () => {
    origin = '';
    opts.cross = $('cross').checked;
    settingsText();
    update(true);
  };
  $('epoch').onchange = () => {
    origin = '';
    const v = Date.parse($('epoch').value + 'Z');
    if ($('epoch').validity.valid && Number.isFinite(v)) opts.epoch = v;
    settingsText();
    update(true);
  };
  $('center').onclick = () => setView('earth');
  $('worst').onclick = () => {
    if (dirty) simulate();
    const [a, b] = selected().worst;
    if (b <= a) return;
    seek(a + (Math.floor((b - a) / opts.dt / 2) + 0.5) * opts.dt);
    $('viewport').scrollIntoView({ block: 'center' });
  };
  $('time').oninput = () => seek($('time').valueAsNumber);
  $('play').onclick = () => {
    if (run) {
      stop();
      return;
    }
    if (t >= opts.hours * 3600) t = 0;
    stamp = performance.now();
    $('play').textContent = 'Ⅱ';
    $('play').setAttribute('aria-label', '暂停');
    run = requestAnimationFrame(clock);
  };
  for (const k of ['path', 'mesh', 'caps', 'rings'])
    $(k).onchange = () => {
      view[k] = $(k).checked;
      draw();
    };
  $('share').onclick = async () => {
    stop();
    const url = link();
    try {
      await navigator.clipboard.writeText(url);
      notify('已复制实验链接，个人结论未包含在内');
    } catch {
      $('sharetext').value = url;
      $('dialog').showModal();
      $('sharetext').select();
    }
  };
  $('close').onclick = () => $('dialog').close();
  $('download').onclick = report;
  $('studio').onclick = () => {
    const data = {
      layers: active(),
      epoch: opts.epoch,
      t: Math.floor(t),
      cross: opts.cross,
      opts: { lat: opts.lat, lon: opts.lon, cut: opts.el, reach: opts.reach },
      n,
    };
    $('studio').href =
      '../studio/index.html?from=design#' + encodeURIComponent(JSON.stringify(data));
  };
  $('prev').onclick = () => {
    if (n === 8) location.href = '../index.html?lesson=7';
    else page(n - 1);
  };
  $('next').onclick = () => {
    if (n === 12) $('decision').scrollIntoView({ block: 'center' });
    else page(n + 1);
  };
  const sky = $('sky');
  sky.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || view.type === 'map') return;
    sky.setPointerCapture(e.pointerId);
    pointer = [e.clientX, e.clientY, view.lon, view.lat];
    view.drag = true;
  };
  function rotate(a, b) {
    view.lon = Orbit.wrap(a + 180) - 180;
    view.lat = Math.max(-90, Math.min(90, b));
    view.type = 'earth';
    all('[data-view]').forEach((el) => on(el, el.dataset.view === 'earth'));
    draw();
  }
  sky.onpointermove = (e) => {
    if (!pointer || !e.isPrimary) return;
    const s = 168 / Math.min(sky.clientWidth, sky.clientHeight);
    rotate(pointer[2] - (e.clientX - pointer[0]) * s, pointer[3] + (e.clientY - pointer[1]) * s);
  };
  sky.onlostpointercapture = sky.onpointercancel = () => {
    view.drag = false;
    pointer = null;
    draw();
  };
  sky.onkeydown = (e) => {
    const key = { ArrowUp: [0, 8], ArrowDown: [0, -8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[
      e.key
    ];
    if (key && view.type !== 'map') {
      e.preventDefault();
      rotate(view.lon + key[0], view.lat + key[1]);
    }
    if (e.code === 'Space') {
      e.preventDefault();
      $('play').click();
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  $('launchGuide').onclick = () => {
    stop();
    $('walkthrough').open = true;
    $('walkthrough').scrollIntoView({ block: 'start' });
  };
  setupGuide(() => {
    $('walkthrough').open = false;
    if (n === 11) page(12);
    $('spec').scrollIntoView({ block: 'start' });
    $('opt-budget').focus({ preventScroll: true });
  });
  hydrate();
  setNumberFields('settings', conds);
  setNumberFields('goals', goals);
  page(n, true);
  // Opening another experiment on this same lesson is a fragment navigation.
  // The browser does not reload the script, so restore the new state explicitly.
  window.addEventListener('hashchange', () => {
    if (!location.hash || location.hash.length >= 8000) return;
    let shared;
    try {
      shared = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    } catch {
      return;
    }
    if (shared?.v !== 1 || shared.stage !== n) return;
    preview = null;
    undo = null;
    hydrate();
    page(n, true);
    notify('已载入链接中的实验参数');
  });
  new ResizeObserver(() => {
    draw();
    if (results.length) strips();
  }).observe(sky);
  window.addEventListener('earthready', draw);
})();
