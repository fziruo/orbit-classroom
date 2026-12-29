/* Local, immutable comparison snapshots. The working scene stays in studio.js. */
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const Settings = node ? require('./settings.js') : root.StudioSettings;
  const Network = node ? require('./network.js') : root.StudioNetwork;
  const storageKey = Settings.version + '-plans';
  const epoch = (m) => (m.prop === 'sgp' ? m.tle.epoch : m.epoch);
  const sources = { kepler: '二体', j2: 'J₂', sgp: 'SGP4' };
  const snapshot = (m, view = {}) => JSON.parse(Settings.serializeSettings(m, view));
  // Display settings, the clock cursor and camera changes leave time series valid.
  function signature(m) {
    const station = [m.opt.lat, m.opt.lon, m.opt.cut];
    return JSON.stringify(
      m.prop === 'sgp'
        ? [m.prop, m.linesTLE, station]
        : [
            m.prop,
            m.epoch,
            m.layers,
            m.cfg.map((c, i) => (m.layers[i] ? c : null)),
            Network.singleSatellite(m),
            m.opt,
            m.along,
            m.side,
            m.cross,
            m.access,
            m.goal,
          ],
    );
  }
  function allocation(m) {
    if (m.prop === 'sgp') return { count: 1, boards: [0, 0, 0], total: 0 };
    const solo = Network.singleSatellite(m);
    let count = 0;
    const boards = m.cfg.map((l, k) => {
      if (!m.layers[k]) return 0;
      const p = solo ? 1 : l.p,
        s = solo ? 1 : l.s;
      count += p * s;
      let n = 0;
      for (let i = 0; i < p; i++)
        for (let j = 0; j < s; j++) if (Network.boards(m.cfg, m.layers, k, i, j)) n++;
      return n;
    });
    return { count, boards, total: boards.reduce((a, b) => a + b, 0) };
  }
  function changes(a, b) {
    if (!b) return [];
    const list = [];
    if (epoch(a) !== epoch(b)) list.push('起始历元');
    if (a.prop !== b.prop) list.push('传播模型');
    if (['lat', 'lon', 'cut'].some((k) => a.opt[k] !== b.opt[k])) list.push('站点或最低仰角');
    if (a.prop === 'sgp' || b.prop === 'sgp') {
      if (a.prop === b.prop && a.linesTLE.join() !== b.linesTLE.join()) list.push('TLE');
      return list;
    }
    if (Network.singleSatellite(a) !== Network.singleSatellite(b)) list.push('首星筛选');
    for (let k = 0; k < 3; k++) {
      const tag = 'ABC'[k] + ' 层';
      if (a.layers[k] !== b.layers[k]) list.push(tag + (a.layers[k] ? '启用' : '关闭'));
      else if (a.layers[k]) {
        const x = a.cfg[k],
          y = b.cfg[k];
        const diff = (keys) => keys.some((n) => JSON.stringify(x[n]) !== JSON.stringify(y[n]));
        if (
          diff(['kind', 'p', 's', 'h', 'o', 'w', 'f', 'i', 'u', 'e', 'phase', 'offset', 'spread'])
        )
          list.push(tag + '轨道');
        if (
          diff(['policy', 'qty', 'units', 'count', 'latency']) ||
          (k === 0 && x.policy === 'auto' && a.layers[1] !== b.layers[1])
        )
          list.push(tag + '算力');
      }
    }
    if (a.access !== b.access || a.goal !== b.goal) list.push('接入或计算目标');
    if (
      ['reach', 'up', 'size', 'isl'].some((k) => a.opt[k] !== b.opt[k]) ||
      ['along', 'side', 'cross'].some((k) => a[k] !== b[k])
    )
      list.push('链路或任务');
    return list;
  }
  function loadShelf(raw) {
    const data = JSON.parse(raw || '{}');
    const plans = Array.isArray(data?.plans)
      ? data.plans.filter(
          (x) =>
            typeof x?.name === 'string' &&
            x.name.trim() &&
            x.state?.modelContent?.version === Settings.version,
        )
      : [];
    return {
      plans,
      index:
        Number.isInteger(data?.index) && data.index >= 0 && data.index < plans.length
          ? data.index
          : -1,
    };
  }
  function parameterChanges(m, b) {
    const rows = [];
    const put = (name, a, y) => {
      if (a !== y) rows.push([name, String(y), String(a)]);
    };
    put('历元 UTC', new Date(epoch(m)).toISOString(), new Date(epoch(b)).toISOString());
    put('传播', sources[m.prop], sources[b.prop]);
    for (const [k, f] of Object.entries(Settings.other)) put(f[0] + f[4], m.opt[k], b.opt[k]);
    if (m.prop === 'sgp' || b.prop === 'sgp') {
      if (m.prop === b.prop && m.linesTLE.join() !== b.linesTLE.join())
        put('TLE', m.linesTLE.join(' '), b.linesTLE.join(' '));
      return rows;
    }
    const names = {
      delta: 'Walker-Δ',
      star: 'Walker-Star',
      free: '自定义',
      auto: '按层分工',
      none: '无',
      every: '全装',
      scatter: '分散',
      cluster: '集中',
      manual: '逐星',
    };
    const tag = (a, k) => (a.layers[k] ? a.cfg[k].p + ' × ' + a.cfg[k].s : '关闭');
    const aCount = allocation(m),
      bCount = allocation(b);
    const label = {
      access: '接入层',
      goal: '计算目标',
      cross: '跨层互选',
      along: '同面链路',
      side: '邻面链路',
    };
    const display = { auto: '自动', all: '全部', 0: 'A', 1: 'B', 2: 'C', true: '开', false: '关' };
    for (const k of Object.keys(label)) put(label[k], display[m[k]] ?? m[k], display[b[k]] ?? b[k]);
    put('只看首星', display[Network.singleSatellite(m)], display[Network.singleSatellite(b)]);
    for (let k = 0; k < 3; k++) {
      const name = 'ABC'[k] + ' ',
        x = m.cfg[k],
        y = b.cfg[k];
      put(name + '面 × 星', tag(m, k), tag(b, k));
      put(name + '装板星', aCount.boards[k], bCount.boards[k]);
      if (!m.layers[k] || !b.layers[k]) continue;
      put(name + '构型', names[x.kind], names[y.kind]);
      put(name + '装板方式', names[x.policy], names[y.policy]);
      for (const key of [
        'h',
        'i',
        'o',
        'w',
        'u',
        'e',
        'f',
        'spread',
        'phase',
        'count',
        'latency',
      ]) {
        const f = Settings.fields[key];
        const keyName = key === 'h' ? 'a − R' : key === 'u' ? 'u₀ / ν₀' : f[0];
        put(name + keyName + f[4], x[key], y[key]);
      }
      const num = Math.min(x.p, y.p);
      if (x.kind === 'free' || y.kind === 'free')
        for (let i = 1; i < num; i++)
          put(
            name + '第 ' + (i + 1) + ' 面偏置 °',
            (x.offset[i] || [0, 0]).join(' / '),
            (y.offset[i] || [0, 0]).join(' / '),
          );
      if (x.policy === 'manual' || y.policy === 'manual') {
        let changed = 0;
        for (let p = 0; p < num; p++)
          for (let s = 0; s < Math.min(x.s, y.s); s++)
            if (
              Network.boards(m.cfg, m.layers, k, p, s) !== Network.boards(b.cfg, b.layers, k, p, s)
            )
              changed++;
        if (changed) put(name + '板数变化', changed + ' 颗', '原分配');
      }
    }
    return rows;
  }
  function table(where, labels, values, base, precisions = [], delta = true) {
    const grid = document.createElement('table');
    grid.className = 'lab-table tabular-nums';
    const header = grid.createTHead().insertRow();
    const headers = base ? ['指标', '基准', '当前'] : ['指标', '当前'];
    if (base && delta) headers.push('差值');
    for (const title of headers) {
      const th = document.createElement('th');
      th.textContent = title;
      header.append(th);
    }
    const tbody = grid.createTBody();
    const format = (x, p) => (Number.isFinite(x) ? x.toFixed(p) : (x ?? '—'));
    labels.forEach((label, i) => {
      const row = tbody.insertRow(),
        p = precisions[i] || 0;
      row.insertCell().textContent = label;
      if (base) row.insertCell().textContent = format(base[i], p);
      row.insertCell().textContent = format(values[i], p);
      if (base && delta) {
        const d =
          Number.isFinite(values[i]) && Number.isFinite(base[i])
            ? +(values[i] - base[i]).toFixed(p)
            : null;
        const cell = row.insertCell();
        cell.textContent = d === null ? '—' : (d > 0 ? '+' : '') + d.toFixed(p);
        if (d) cell.className = 'lab-diff';
      }
    });
    where.replaceChildren(grid);
  }
  function attach($, api) {
    const { model, stop, seek } = api;
    let page = 'edit',
      shelf,
      base,
      undo,
      removed,
      lastTime,
      lastKey,
      config,
      ghost,
      hasVerified = false;
    const baseIntegrator = StudioPropagation.createJ2();
    const note = (s) => {
      $('message').hidden = !s;
      $('message').textContent = s;
    };
    const timeline = StudioTimeline.attach($, { seek, table, stop });
    try {
      shelf = loadShelf(localStorage.getItem(storageKey));
    } catch {
      shelf = loadShelf();
      note('未读到本机方案，仍可在本页对比。');
    }
    function persist() {
      try {
        localStorage.setItem(storageKey, JSON.stringify(shelf));
      } catch {
        note('无法写入浏览器存储。此处修改只在本次打开期间保留。');
      }
    }
    function select() {
      const x = shelf.plans[shelf.index];
      base = x ? Settings.restoreSettings(x.state) : null;
      ghost = null;
      $('baseline').replaceChildren(
        new Option('仅看当前方案', '-1'),
        ...shelf.plans.map((p, i) => new Option(p.name, String(i))),
      );
      $('baseline').value = String(shelf.index);
      $('baseline').disabled = !shelf.plans.length;
      $('copy').disabled = $('drop').disabled = !x;
      $('undo').hidden = !removed;
      $('unload').hidden = !undo;
      lastTime = lastKey = null;
      config = null;
    }
    function overlay() {
      if (
        !base ||
        !$('ghost').checked ||
        $('ghostbox').hidden ||
        !['timeline', 'plans'].includes(page)
      )
        return null;
      const t = model().t;
      if (ghost?.time === t) return ghost;
      try {
        const frame = Network.solve({ ...base, t, mesh: false, mission: false }, baseIntegrator);
        ghost = {
          time: t,
          pos: frame.pos,
          ceiling: Math.max(0, ...frame.planes.map(({ orbit: l }) => l.h + l.e * (Orbit.R + l.h))),
        };
        return ghost;
      } catch (e) {
        $('ghost').checked = false;
        note('无法叠加基准星位，' + e.message);
        return null;
      }
    }
    $('ghost').onchange = api.redraw;
    select();
    function archive() {
      $('planname').setCustomValidity('');
      if ($('archive').hidden) {
        stop();
        $('archive').hidden = false;
        let n = shelf.plans.length + 1;
        while (shelf.plans.some((p) => p.name === '方案 ' + n)) n++;
        $('planname').value = '方案 ' + n;
        $('planname').focus();
        $('planname').select();
      } else $('archive').hidden = true;
    }
    function capture() {
      return snapshot(model(), { details: $('more').open, readout: $('dyn').open });
    }
    $('snap').onclick = archive;
    $('dismiss').onclick = () => {
      $('archive').hidden = true;
    };
    $('archive').onkeydown = (e) => {
      if (e.key === 'Escape') $('dismiss').click();
    };
    $('planname').oninput = () => $('planname').setCustomValidity('');
    $('archive').onsubmit = (e) => {
      e.preventDefault();
      const name = $('planname').value.trim();
      if (!name || shelf.plans.some((p) => p.name === name)) {
        $('planname').setCustomValidity(name ? '已有同名方案，请换一个名字。' : '请输入方案名。');
        $('planname').reportValidity();
        return;
      }
      stop();
      shelf.index = shelf.plans.push({ name, state: capture() }) - 1;
      $('archive').hidden = true;
      select();
      note('已保存「' + name + '」并设为基准。修改当前场景后，打开「方案对比」查看差异。');
      persist();
      update();
      api.redraw();
    };
    $('baseline').onchange = () => {
      shelf.index = Number($('baseline').value);
      select();
      note('');
      persist();
      update();
      api.redraw();
    };
    $('copy').onclick = () => {
      if (!base) return;
      stop();
      undo = capture();
      $('unload').hidden = false;
      api.apply(shelf.plans[shelf.index].state);
      note('已载入可编辑副本，基准保持不变。可在「方案对比」撤销本次载入。');
    };
    $('unload').onclick = () => {
      if (!undo) return;
      api.apply(undo);
      undo = null;
      $('unload').hidden = true;
      note('已恢复载入前的场景。');
    };
    $('drop').onclick = () => {
      if (!base) return;
      removed = shelf.plans.splice(shelf.index, 1)[0];
      shelf.index = -1;
      select();
      note('已移除「' + removed.name + '」，可撤销。');
      persist();
      update();
      api.redraw();
    };
    $('undo').onclick = () => {
      if (!removed) return;
      while (shelf.plans.some((p) => p.name === removed.name)) removed.name += ' 副本';
      shelf.index = shelf.plans.push(removed) - 1;
      removed = null;
      select();
      note('已恢复方案。');
      persist();
      update();
      api.redraw();
    };
    function verify() {
      $('verify').disabled = true;
      $('evidence').textContent = '正在复算轨道与过境窗口…';
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          try {
            StudioValidation.run($);
            hasVerified = true;
          } catch (e) {
            $('evidence').textContent = '复算失败，' + e.message;
          } finally {
            $('verify').disabled = false;
          }
        }),
      );
    }
    $('verify').onclick = verify;
    function go(next) {
      if (page !== 'validation') stop();
      page = next;
      $('archive').hidden = true;
      note('');
      $('pages').closest('#orbit-studio-cn').dataset.page = page;
      for (const el of $('pages').querySelectorAll('button'))
        el.setAttribute('aria-pressed', String(el.dataset.page === page));
      $('params').hidden = page !== 'edit';
      $('analysis').hidden = !['plans', 'timeline'].includes(page);
      $('plans').hidden = page !== 'plans';
      $('timeline').hidden = page !== 'timeline';
      $('validation').hidden = page !== 'validation';
      $('snap').hidden = page === 'validation';
      if (page !== 'timeline') timeline.leave();
      if (page === 'validation') {
        if (!hasVerified && !$('verify').disabled) verify();
        return;
      }
      lastTime = null;
      update();
      api.redraw();
      if (page === 'timeline') timeline.enter();
    }
    for (const btn of $('pages').querySelectorAll('button'))
      btn.onclick = () => go(btn.dataset.page);
    $('editplan').onclick = () => go('edit');
    $('serieslink').onclick = () => go('timeline');
    $('hold').onclick = () => {
      const l = model().cfg[0];
      l.policy = 'scatter';
      l.qty = l.p;
      model().goal = 'auto';
      api.rebuild();
      note('已让 A 层每面首星装板。可在「算力」中改回「按层分工」。');
    };
    const summary = (m, n) =>
      sources[m.prop] +
      ' · ' +
      n.count +
      ' 星 · ' +
      m.opt.lat +
      '°, ' +
      m.opt.lon +
      '° · 仰角 ≥ ' +
      m.opt.cut +
      '°';
    function describe(m) {
      const n = allocation(m);
      $('snap').disabled = !n.count;
      $('seconds').disabled = $('zero').disabled = !n.count;
      $('ghostbox').hidden = !base || epoch(m) !== epoch(base) || !n.count;
      const diffRows = base ? parameterChanges(m, base) : [];
      $('differences').hidden = !diffRows.length;
      if (diffRows.length) {
        table(
          $('diffrows'),
          diffRows.map((r) => r[0]),
          diffRows.map((r) => r[2]),
          diffRows.map((r) => r[1]),
          [],
          false,
        );
      }
      const linked =
        m.layers[0] && m.layers[1] && m.cfg[0].policy === 'auto' && !Network.singleSatellite(m);
      $('boardnote').hidden = !linked;
      if (linked) {
        $('boardexplain').textContent =
          '「按层分工」启用 B 后，A 层仅转发。A 层装板星从 ' + m.cfg[0].p + ' 颗变为 0 颗。';
        $('hold').textContent = '保留 A 层每面首星装板';
      }
      const hints = [summary(m, n)];
      if (base) {
        const diff = changes(m, base);
        hints.push(diff.length ? '相对基准变化 · ' + diff.join('、') : '两份方案的计算条件相同');
        if (epoch(m) !== epoch(base))
          hints.push('历元不同，按各自起点的相对时间比较，不叠加星位。');
        if (m.opt.lat !== base.opt.lat || m.opt.lon !== base.opt.lon || m.opt.cut !== base.opt.cut)
          hints.push('基准站点与仰角 · ' + summary(base, allocation(base)));
      } else
        hints.push(
          shelf.plans.length ? '可选择已存方案进行对照。' : '先保存一份方案，再改参数即可对照。',
        );
      $('conditions').textContent = hints.join('\n');
      timeline.configure(m, base, !!n.count);
      config = { n, b: base ? allocation(base) : null };
    }
    function compare(m) {
      const r = $('instant');
      const t = m.t;
      if (t === lastTime) return;
      lastTime = t;
      try {
        const a = StudioSeries.sample(m, t, api.numerical);
        const b = base ? StudioSeries.sample(base, t, baseIntegrator) : null;
        const values = (s, n) => [
          n.count,
          n.total,
          n.boards.join(' / '),
          s.visible,
          s.taskEnabled ? s.links : null,
          s.station,
          s.target,
          s.hops,
          s.latency,
        ];
        table(
          r,
          [
            '总星数',
            '装板星',
            'A / B / C',
            '可接入星',
            '链路数',
            '接入星',
            '计算星',
            '单程跳数',
            '往返 ms',
          ],
          values(a, config.n),
          b && values(b, config.b),
          [0, 0, 0, 0, 0, 0, 0, 0, 1],
        );
        const p = document.createElement('p');
        p.className = 'lab-help';
        p.textContent = [
          '相对时刻 ' + $('clock').textContent + ' · 差值按当前减基准计算。',
          a.failure ? '当前 · ' + a.failure : '',
          b?.failure ? '基准 · ' + b.failure : '',
          !a.taskEnabled ? '单星或无星场景不计算任务。' : '按此刻星位试发一次任务。',
        ]
          .filter(Boolean)
          .join('\n');
        r.append(p);
      } catch (e) {
        r.textContent = '无法计算当前时刻，' + e.message;
      }
    }
    function update() {
      const m = model(),
        key = signature(m);
      if (key !== lastKey || !config) {
        lastKey = key;
        lastTime = null;
        describe(m);
      }
      if (page === 'plans') compare(m);
      if (page === 'timeline') timeline.cursor(m.t);
    }
    return { go, update, seek, overlay, stop };
  }
  const api = {
    snapshot,
    allocation,
    changes,
    parameterChanges,
    loadShelf,
    signature,
    epoch,
    attach,
  };
  if (node) module.exports = api;
  else root.StudioExperiments = api;
})(globalThis);
