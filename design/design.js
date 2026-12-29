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
      '改变高度和最低仰角，看看脚下的覆盖圈和地面站的可见时段如何变化。',
      '将最低仰角从 10° 提高到 30°。覆盖半径和可见时间会一起增加吗？',
      '最低仰角越高，站点越难看见贴近地平线的卫星。用世界地图看星下点轨迹，再点击时间条观察一次过境。',
    ],
    [
      '同星数排布',
      '同样 24 颗星，怎么分到各个轨道面？',
      '固定总星数，对照 3 面 × 8 星、4 面 × 6 星和 6 面 × 4 星。先猜哪组中断最短，再看时间条。',
      '比较 B 和 C，覆盖率接近时，两者最长中断也接近吗？把 F 改成 0，再比较。',
      '总星数相同，增加轨道面会减少每面的卫星数。面间和面内间隔一起改变，覆盖时段可能更均匀，也可能更集中。结果取决于站点、时窗和初始位置。',
    ],
    [
      '多层组合',
      '第二层该补在哪里？',
      '给每层分别设置高度、倾角、轨道面和相位，比较各层单独可见的时段与组合后的覆盖。',
      '把地面站切到高纬度。先看第一层无法覆盖哪些时段，再加一个近极轨层，检查新增卫星主要带来补盲还是重叠。',
      '组合覆盖是各层可见时间的并集。若两层同时可见，重数会增加，覆盖率不一定增加。同预算比较时，记得从原层扣除新增星数。',
    ],
    [
      '性能评价',
      '地面看得见，全网就能连通吗？',
      '把覆盖、可见重数、重访间隙和星间网络分开评价，判断每一个数值能回答什么问题。',
      '使用组网示例，将星间距离上限从 6,000 km 降到 4,000 km。全网连通率和站点覆盖率各自怎样变化？',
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
  const defaultPlan = (n) => (n === 10 ? [D.shell(), D.extra()] : n === 11 ? sampleNet() : [D.shell()]);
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
    undo = null;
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
    if (params.get('from') === 'course') {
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
    return { v: 1, stage: n, p: plans[3], single: solo[0], c: opts, choice, layer, t: Math.floor(t) };
  }
  function save() {
    try {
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
    const warn = [];
    if (
      p.every(
        (v) => Math.min(v.i, 180 - v.i) + D.footprint(v.h, opts.el) / Orbit.rad < Math.abs(opts.lat),
      )
    )
      warn.push('站点超出所有层的理论可见纬度范围。');
    if (p.some((v) => v.p > 1 && (v.i === 0 || v.i === 180)))
      warn.push('赤道轨道无法用升交点赤经区分多个轨道面。');
    if (new Set(p.map((v) => v.h)).size < p.length) warn.push('有壳层同高，可能发生轨道交会。');
    if (p.some((v) => D.minSpacing(v) < 0.001))
      warn.push('理想圆轨道下一圈内有层内星位重合。请调整 F、倾角或排布，不能直接采用该构型。');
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
    if (n === 11) return '修改观测条件里的星间距离上限。比较连通性和地面可见性，观察它们能否独立变化。';
    return '先用一组构型试算，再根据下方的逐项检验调整。预算限制所有层的卫星总数，指标只对当前站点与时窗有效。';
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
    $('goaltxt').textContent =
      '目标站点见下方观测条件。连通率下限为 0 时不设组网要求。可调整所有阈值。';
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
      if (n === 10) action('双层示例', () => replacePlan(defaultPlan(10)));
      if (n === 11 || n === 12) action('组网示例', () => replacePlan(sampleNet()));
      action('24 星起点', () => replacePlan([D.shell()]));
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
        label + '时间覆盖率 ' + percent(data.coverage) + '，最长中断 ' + num(data.longest) + ' 分钟',
      );
      drawStrip(cv, data.bins);
      const when = (e) =>
        Math.min(
          data.duration - 0.001,
          Math.max(0, ((e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth) * data.duration),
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
              num(r.mean, 2),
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
    return D.criteria(r, opts)
      .map((pass, i) => ({ pass, name: names[i], value: actual[i], target: target[i] }))
      .filter((_, i) => i !== 3 || opts.connected > 0);
  }
  function verdict() {
    const checks = outcomes(results[3]),
      miss = checks.filter((item) => !item.pass);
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
    $('verdict').textContent =
      (plans[3].some((l) => D.minSpacing(l) < 0.001) ? '警告：存在层内星位重合，需修改构型。' : '') +
      '检验对象为「我的方案」' +
      layout(plans[3]) +
      '。' +
      (miss.length
        ? '还需调整 ' + miss.map((x) => x.name).join('、') + '。'
        : '在当前采样条件下满足全部已设指标。请再用 10 秒步长校验。') +
      (choice !== 3 ? '上方正在查看基准 ' + names[choice] + '。' : '');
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
      ['平均可见重数', num(r.mean, 2), '颗'],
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
      ? '最长一次中断在 +' + timeStr(a) + ' 至 +' + timeStr(b) + '，共 ' + num(r.longest, 2) + ' 分钟。'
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
    const text = [0, 1].map((day) => {
      const o = { ...opts, dt: 10, epoch: opts.epoch + day * 86400000 };
      const d = D.evaluate(plans[3], o),
        pass = D.criteria(d, o).every(Boolean);
      return (
        new Date(o.epoch).toISOString().slice(0, 10) +
        ' · 覆盖率 ' +
        num(d.coverage, 2) +
        '% · 最长中断 ' +
        num(d.longest, 2) +
        ' min · 全网连通率 ' +
        percent(d.connected) +
        ' · ' +
        (pass ? '通过' : '未通过')
      );
    });
    const changed = text.some(
      (str) => str.endsWith('未通过') === D.criteria(results[3], opts).every(Boolean),
    );
    text.push(
      changed
        ? '至少一次复核改变了原方案的达标结论。请检查临界阈值和过境时刻。'
        : '两次复核均与当前达标判断一致。更长时间窗仍需单独检验。',
    );
    validations = { key, text };
    $('verification').textContent = text.join(String.fromCharCode(10));
  }
  $('verify').onclick = validateWindow;
  function report() {
    if (dirty) simulate();
    const r = results[3],
      checks = outcomes(r),
      passed = checks.every((k) => k.pass),
      msg = $('argument').value.trim();
    const md = [
      '# 星座构型初步设计报告',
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
      '## 条件检验',
      '',
      ...checks.map(
        (c) =>
          '- ' + c.name + '　' + c.value + '，目标 ' + c.target + '，' + (c.pass ? '通过' : '未通过'),
      ),
      '',
      '按未四舍五入的采样值检验，' + (passed ? '全部已设条件通过。' : '部分条件尚未通过。'),
      '',
      ...(plans[3].some((l) => D.minSpacing(l) < 0.001)
        ? ['**几何警告**　检测到层内星位重合，需调整构型。', '']
        : []),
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
            num(d.mean, 3),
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
      ...(validations ? ['## 10 秒步长复核', '', ...validations.text.map((s) => '- ' + s), ''] : []),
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
    a.download = '轨道教室-星座设计报告.md';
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
        Object.assign(
          opts,
          D.conditions,
          key === 'polar'
            ? { lat: 70, goal: 30, limit: 75 }
            : key === 'net'
              ? { budget: 48, connected: 95, goal: 90, limit: 20 }
              : {},
        );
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
      opts.el = D.conditions.el;
      settingsText();
      choice = 3;
      layer = 0;
      controls();
      update(true);
    } else replacePlan(defaultPlan(n));
    setView('earth');
    seek(0);
  };
  $('defaults').onclick = () => {
    for (const k of [...conds, 'cross', 'epoch']) opts[k] = D.conditions[k];
    settingsText();
    controls();
    setView('earth');
    update(true);
  };
  $('cross').onchange = () => {
    opts.cross = $('cross').checked;
    update(true);
  };
  $('epoch').onchange = () => {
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
    $('studio').href = '../studio/index.html?from=design#' + encodeURIComponent(JSON.stringify(data));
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
    const key = { ArrowUp: [0, 8], ArrowDown: [0, -8], ArrowLeft: [-8, 0], ArrowRight: [8, 0] }[e.key];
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
