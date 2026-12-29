/* Orbit Classroom · design track. All comparisons use one shared set of conditions. */
(() => {
  'use strict';
  const D = Design,
    $ = (id) => document.getElementById(id),
    all = (s) => Array.from(document.querySelectorAll(s));
  const { course, latitudeHint, explain } = DesignLessons;
  const {
    keyFor,
    isChallenge,
    field,
    conds,
    goals,
    normalize,
    bounded,
    sampleNet,
    defaultPlan,
    readShare,
    restore,
    snapshot,
    share,
    studioLink,
  } = DesignSession;
  const {
    names,
    num,
    pad,
    timeStr,
    dateStr,
    total,
    overlapMessage,
    validationKey,
    validateWindow,
    report,
  } = DesignReport;
  const colors = DesignView.colors;
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const code = (l) =>
    (l.kind === 'star' ? 'Star' : 'Δ') + ' ' + l.i + '° ' + total(l) + '/' + l.p + '/' + l.f;
  const params = new URLSearchParams(location.search);
  let experiment;
  let locked = false,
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
    preview = null;
  const active = () => (experiment.n === 8 ? experiment.solo : experiment.plans[experiment.choice]);
  const own = () => experiment.n === 8 || experiment.choice === 3;
  const current = () => active()[experiment.layer];
  const canLock = () => experiment.plans[3].length === 1 && total(experiment.plans[3][0]) === 24;
  const on = (el, flag) => el.setAttribute('aria-pressed', String(flag));
  const panel = createDesignResults({ pick, seek, $, all, on });
  const atlas = createAtlas({ $, all, on, save, pick });
  const resultState = () => ({ ...experiment, results, perLayer, table });
  const drafts = new Map();
  const challenging = () => !!experiment.opts.area;
  function hydrate(shared, query = new URLSearchParams(location.search)) {
    let saved;
    if (!shared) {
      try {
        saved = JSON.parse(localStorage.getItem(keyFor(isChallenge(query))));
      } catch {}
    }
    experiment = restore(query, shared, saved);
    locked = experiment.n === 9 && canLock();
  }
  function link(stage = experiment.n, idx = experiment.choice) {
    const data = snapshot(experiment);
    data.map = { ...data.map, ...atlas.view() };
    return share(data, stage, idx);
  }
  function save() {
    try {
      // A temporary network demonstration must never replace a student's saved work.
      if (preview) return;
      localStorage.setItem(keyFor(challenging()), JSON.stringify(snapshot(experiment)));
    } catch {}
  }
  function swapDraft(toChallenge) {
    if (toChallenge === challenging()) return;
    if (dirty) simulate();
    save();
    drafts.set(challenging(), { experiment, undo, validations, argument: $('argument').value });
    const draft = drafts.get(toChallenge);
    if (draft) experiment = draft.experiment;
    else hydrate(null, new URLSearchParams('lesson=12' + (toChallenge ? '&challenge=1' : '')));
    undo = draft?.undo ?? null;
    validations = draft?.validations ?? null;
    $('verification').textContent = validations?.text.join('\n') || '';
    $('argument').value = draft?.argument || '';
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
      view.lon = experiment.opts.lon - 22;
      view.lat = bounded(experiment.opts.lat - 13, -75, 75, 10);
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
    const count = view.draw(model, experiment.t);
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
    $('time').value = Math.round(experiment.t);
    fillRange($('time'));
    $('clock').textContent = timeStr(experiment.t);
    all('.track i').forEach(
      (el) => (el.style.left = (100 * experiment.t) / (experiment.opts.hours * 3600) + '%'),
    );
  }
  function stop() {
    cancelAnimationFrame(run);
    run = 0;
    $('play').textContent = '▶';
    $('play').setAttribute('aria-label', '播放');
  }
  function clock(ms) {
    if (ms - stamp > 32) {
      experiment.t = Math.min(
        experiment.opts.hours * 3600,
        experiment.t + (Math.min(ms - stamp, 150) * Number($('speed').value)) / 1000,
      );
      stamp = ms;
      draw();
    }
    if (experiment.t >= experiment.opts.hours * 3600) {
      stop();
      return;
    }
    run = requestAnimationFrame(clock);
  }
  function seek(value) {
    stop();
    experiment.t = Math.max(0, Math.min(value, experiment.opts.hours * 3600));
    draw();
  }
  function quick() {
    const p = active();
    model = D.prepare(p, experiment.opts);
    $('keys').innerHTML =
      '<span style="color:#fff391">◆ 地面站</span>' +
      p
        .map(
          (_, k) =>
            '<span style="color:' +
            colors[k] +
            '">● ' +
            (experiment.n === 8 ? '卫星' : '第 ' + (k + 1) + ' 层') +
            '</span>',
        )
        .join('');
    $('time').max = experiment.opts.hours * 3600;
    experiment.t = Math.min(experiment.t, experiment.opts.hours * 3600);
    const l = current(),
      angle = D.footprint(l.h, experiment.opts.el),
      latMax = Math.min(l.i, 180 - l.i);
    $('modelstats').innerHTML =
      experiment.n === 8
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
    if (experiment.n !== 8 && l.p * l.s > 1)
      $('modelstats').append(
        document.createElement('br'),
        '本层一圈内最小星间距约 ' + num(D.minSpacing(l), 1) + ' km',
      );
    if (experiment.n === 8) {
      const theta = experiment.opts.el * Orbit.rad;
      $('elevRay').setAttribute('transform', 'rotate(' + -experiment.opts.el + ' 32 105)');
      $('elevArc').setAttribute(
        'd',
        'M32 105 H72 A40 40 0 0 0 ' +
          (32 + 40 * Math.cos(theta)) +
          ' ' +
          (105 - 40 * Math.sin(theta)) +
          ' Z',
      );
      $('elLabel').textContent = '最低仰角 ' + experiment.opts.el + '°';
    }
    const warn = [];
    const hits = D.overlaps(model);
    if (hits.length)
      warn.push(
        overlapMessage(hits) + (challenging() ? '。' : '。请调整 F 或排布，当前构型需修改。'),
      );
    const unreachable = latitudeHint(p, experiment.opts);
    if (unreachable && !challenging()) warn.push(unreachable);
    if (p.some((v) => v.p > 1 && (v.i === 0 || v.i === 180)))
      warn.push('赤道轨道无法用升交点赤经区分多个轨道面。');
    if (new Set(p.map((v) => v.h)).size < p.length) warn.push('有壳层同高，还需另外评估交会风险。');
    $('hint').hidden = challenging();
    $('hint').textContent = challenging() ? '' : explain(experiment, locked, preview);
    $('warning').hidden = !warn.length;
    $('warning').textContent = warn.join(' ');
    draw();
  }
  function cached(p) {
    const key = JSON.stringify([
      p,
      ...conds.map((k) => experiment.opts[k]),
      experiment.opts.cross,
      experiment.opts.epoch,
      experiment.opts.area,
    ]);
    if (!cache.has(key)) {
      if (cache.size >= 16) cache.delete(cache.keys().next().value);
      cache.set(key, D.evaluate(p, experiment.opts));
    }
    return cache.get(key);
  }
  function simulate() {
    const key = validationKey(experiment.plans[3], experiment.opts);
    if (validations?.key !== key) {
      validations = null;
      $('verification').textContent = '';
    }
    clearTimeout(dirty);
    dirty = 0;
    results = experiment.n === 8 ? [cached(experiment.solo)] : experiment.plans.map(cached);
    perLayer = experiment.n === 10 && active().length > 1 ? active().map((l) => cached([l])) : [];
    const state = resultState();
    panel.showResults(state);
    atlas.show(state);
    panel.progress(state, validations);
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
  function carryNotice() {
    const changed = conds
      .filter((k) => experiment.opts[k] !== D.conditions[k])
      .map(
        (k) =>
          ({
            lat: '纬度 ' + experiment.opts.lat + '°',
            lon: '经度 ' + experiment.opts.lon + '°',
            el: '最低仰角 ' + experiment.opts.el + '°（默认 10°）',
            hours: experiment.opts.hours + ' 小时',
            dt: '步长 ' + experiment.opts.dt + ' 秒',
            reach: '星间上限 ' + experiment.opts.reach + ' km',
          })[k],
      );
    if (experiment.opts.epoch !== D.conditions.epoch) changed.push('起始历元已调整');
    if (!experiment.opts.cross) changed.push('未启用跨层链路');
    const preset = Object.entries(D.missions).find(([, values]) =>
      Object.keys(values).every((k) => values[k] === experiment.opts[k]),
    )?.[0];
    for (const b of all('[data-mode]')) on(b, b.dataset.mode === preset);
    if (experiment.n === 12 && preset) changed.length = 0;
    $('restore').textContent =
      experiment.n === 12 ? '恢复默认观测（35°N，10°）' : '还原示例观测条件';
    const carry = experiment.n > 8 && experiment.origin && !preview && !changed.length;
    $('carry').hidden = challenging() || !!preview || (!changed.length && !carry);
    $('restore').hidden = !changed.length;
    $('carryText').textContent =
      (experiment.origin ? experiment.origin + '。' : '') +
      (changed.length
        ? '与默认示例不同的观测条件　' + changed.join('、') + '。重置构型会保留这些条件。'
        : experiment.n === 9
          ? '第 08 课的单星参数单独保存。本课使用「我的方案」比较排布。'
          : experiment.n === 12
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
      el.value = experiment.opts[k];
      el.onchange = () => {
        experiment.origin = '';
        experiment.opts[k] = normalize(
          k,
          el.value === '' ? NaN : Number(el.value),
          experiment.opts[k],
        );
        el.value = experiment.opts[k];
        if (k === 'lat' || k === 'lon') setView('earth');
        settingsText();
        controls();
        update(true);
      };
    }
  }
  function settingsText() {
    for (const k of [...conds, ...goals]) $('opt-' + k).value = experiment.opts[k];
    $('epoch').value = dateStr(experiment.opts);
    $('cross').checked = experiment.opts.cross;
    $('condSummary').textContent =
      Math.abs(experiment.opts.lat) +
      '°' +
      (experiment.opts.lat < 0 ? 'S' : 'N') +
      '  ' +
      Math.abs(experiment.opts.lon) +
      '°' +
      (experiment.opts.lon < 0 ? 'W' : 'E') +
      '　仰角 ≥ ' +
      experiment.opts.el +
      '°　' +
      experiment.opts.hours +
      ' 小时　步长 ' +
      experiment.opts.dt +
      ' s　' +
      dateStr(experiment.opts).replace('T', ' ') +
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
      isSingle = experiment.n === 8;
    $('modelname').textContent = isSingle
      ? '单星与地面站'
      : experiment.n === 12
        ? '02　构建方案'
        : '星座构型';
    $('tabs').hidden = isSingle;
    $('elevation').hidden = !isSingle;
    $('reset').textContent = isSingle ? '重置单星' : preview ? '重置示例' : '重置我的构型';
    $('tabs').innerHTML = names
      .map(
        (v, i) =>
          '<button data-pick="' +
          i +
          '" aria-pressed="' +
          (experiment.choice === i) +
          '">' +
          v +
          '</button>',
      )
      .join('');
    $('tabs')
      .querySelectorAll('button')
      .forEach((el) => (el.onclick = () => pick(+el.dataset.pick)));
    $('shelltools').hidden = isSingle || !own() || (experiment.n < 10 && p.length === 1);
    $('layers').innerHTML = p
      .map(
        (_, k) =>
          '<button data-layer="' +
          k +
          '" aria-pressed="' +
          (k === experiment.layer) +
          '">层 ' +
          (k + 1) +
          '</button>',
      )
      .join('');
    for (const el of $('layers').children)
      el.onclick = () => {
        experiment.layer = +el.dataset.layer;
        controls();
        quick();
        save();
      };
    $('add').hidden = p.length >= 3 || experiment.n < 10;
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
      arr.map((k) => rangeHTML(k, k === 'el' ? experiment.opts.el : l[k], l)).join('') +
      (!isSingle && own() && experiment.n === 9 && p.length === 1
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
          experiment.origin = '';
          experiment.opts.el = x;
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
    if (!own())
      action('用 ' + names[experiment.choice] + ' 替换我的方案', () => replacePlan(copy(p)));
    else if (experiment.n >= 10 && !challenging()) {
      if (experiment.n === 10) {
        action('试北纬 70°', () => {
          experiment.opts.lat = 70;
          experiment.origin = '只改变站点纬度';
          settingsText();
          setView('earth');
          update(true);
        });
        action('双层示例', () => replacePlan(defaultPlan(10)));
      }
      if (experiment.n === 11 && !preview) action('组网示例', startPreview);
      if (preview) action('返回我的方案', () => finishPreview(false));
      if (experiment.n === 12) action('换成 48 星示例', () => replacePlan(sampleNet()));
      if (!preview) action('24 星起点', () => replacePlan([D.shell()]));
    }
    if (undo && !isSingle)
      action('撤销替换', () => {
        const last = undo;
        undo = null;
        experiment.plans[3] = last;
        pick(3);
      });
  }
  function pick(idx) {
    experiment.choice = idx;
    experiment.layer = 0;
    locked = experiment.n === 9 && canLock();
    controls();
    update(true);
  }
  function startPreview() {
    save();
    preview = {
      plan: experiment.plans[3],
      opts: { ...experiment.opts },
      atlas: { ...experiment.atlas },
      undo,
      origin: experiment.origin,
    };
    undo = null;
    experiment.plans[3] = sampleNet();
    experiment.opts.reach = D.conditions.reach;
    $('conditions').open = true;
    settingsText();
    pick(3);
    $('conditions').scrollIntoView({ block: 'start' });
  }
  function finishPreview(keep, leaving = false) {
    if (!preview) return;
    if (!keep) {
      experiment.plans[3] = preview.plan;
      experiment.opts = preview.opts;
      experiment.atlas = preview.atlas;
      undo = preview.undo;
      experiment.origin = preview.origin;
    } else {
      undo = copy(preview.plan);
      experiment.origin = '已保留组网练习中的方案与条件';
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
    undo = copy(experiment.plans[3]);
    experiment.plans[3] = next;
    pick(3);
  }
  function selected() {
    return results[experiment.n === 8 ? 0 : experiment.choice];
  }
  $('verify').onclick = () => {
    if (dirty) simulate();
    validations = validateWindow(experiment.plans[3], experiment.opts, results[3]);
    $('verification').textContent = validations.text.join('\n');
    panel.progress(resultState(), validations);
  };
  $('argument').oninput = () => panel.progress(resultState(), validations);
  function downloadReport() {
    if (dirty) simulate();
    const { text, filename } = report({
      plans: experiment.plans,
      results,
      opts: experiment.opts,
      validations,
      msg: $('argument').value.trim(),
      region: atlas.reportRegion(experiment.plans[3]),
      link: link(12, 3),
    });
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function page(step, init = false, shared = null) {
    stop();
    if (challenging() && step !== 12) swapDraft(false);
    if (experiment.n !== step) {
      experiment.atlas.metric = 'coverage';
      experiment.atlas.cell = null;
    }
    experiment.n = step;
    if (!init) {
      const reverting = !!preview;
      finishPreview(false, true);
      experiment.origin = reverting
        ? '已退出组网示例，恢复原方案与观测条件'
        : '沿用上一课的观测条件';
      experiment.choice = 3;
      experiment.layer = 0;
      locked = step === 9 && canLock();
      experiment.t = 0;
      try {
        history.replaceState(null, '', '?lesson=' + step + (challenging() ? '&challenge=1' : ''));
      } catch {}
    }
    const entry = course[experiment.n - 8];
    const challenge = challenging();
    document.title = (challenge ? '毕业挑战' : entry.name) + ' · 轨道教室';
    $('title').textContent = challenge ? '为科考站和周边海域设计星座' : entry.title;
    $('kicker').textContent = '星座设计篇　·　' + pad(experiment.n) + ' / 12　·　' + entry.name;
    $('intro').textContent = challenge
      ? '这次由你决定轨道参数和星座排布。按照任务书检验方案，用数据说明选择。'
      : entry.intro;
    $('practiceText').textContent = entry.practice;
    $('answer').textContent = entry.answer;
    $('walkthrough').hidden = experiment.n < 11 || challenge;
    $('walkthrough').open = !$('walkthrough').hidden && init && params.get('guide') === '1';
    $('launchGuide').hidden = experiment.n < 11;
    $('decision').hidden = $('tracks').hidden = experiment.n !== 12;
    $('spec').hidden = experiment.n !== 12 || challenge;
    $('brief').hidden = $('progress').hidden = !challenge;
    $('conditions').hidden = $('practice').hidden = challenge;
    on($('regular'), !challenge);
    on($('independent'), challenge);
    $('argument').placeholder = challenge
      ? '与哪套排布比较？引用科考站和海域格点的数据，说明方案取舍与两日复核结果。'
      : '我选择哪一种构型？与基准方案相比，哪项指标改善了，代价是什么？结论对哪些条件敏感？';
    atlas.reset(
      experiment,
      init ? (params.get('map') === '1' ? true : shared?.map?.open) : undefined,
      shared?.map?.layer,
    );
    $('insight').open = false;
    $('offsets').open = false;
    $('prev').textContent = experiment.n === 8 ? '← 07 相位因子' : '← 上一课';
    $('next').textContent =
      experiment.n === 12
        ? challenge
          ? '返回设计练习'
          : '进入毕业挑战 →'
        : '下一课 · ' + course[experiment.n - 7].name + ' →';
    all('#lessons button').forEach((e, j) =>
      e.setAttribute('aria-current', j === experiment.n - 8 ? 'step' : 'false'),
    );
    const menu = $('lessons'),
      btn = menu.children[experiment.n - 8];
    menu.scrollLeft = btn.offsetLeft - menu.offsetLeft - (menu.clientWidth - btn.offsetWidth) / 2;
    for (const [k, value] of Object.entries({
      rings: true,
      caps: experiment.n !== 11,
      path: experiment.n === 8,
      mesh: experiment.n === 11,
    })) {
      view[k] = $(k).checked = value;
    }
    table = experiment.n === 11 ? 'links' : 'site';
    $('conditions').open = experiment.n === 11;
    model = null;
    setView('earth');
    settingsText();
    controls();
    update(true);
    if (!init) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function chooseTrack(challenge) {
    if (challenging() === challenge) return;
    swapDraft(challenge);
    page(12);
  }
  $('regular').onclick = () => chooseTrack(false);
  $('independent').onclick = () => chooseTrack(true);
  for (const [k, item] of course.entries()) {
    const b = document.createElement('button');
    b.innerHTML = '<b>' + pad(k + 8) + '</b>' + item.name;
    b.onclick = () => page(k + 8);
    $('lessons').append(b);
  }
  all('[data-view]').forEach((el) => (el.onclick = () => setView(el.dataset.view)));
  all('[data-table]').forEach(
    (el) =>
      (el.onclick = () => {
        table = el.dataset.table;
        panel.showTable(resultState());
      }),
  );
  all('[data-mode]').forEach(
    (el) =>
      (el.onclick = () => {
        const key = el.dataset.mode;
        experiment.origin = '';
        Object.assign(experiment.opts, D.missions[key]);
        settingsText();
        controls();
        setView('earth');
        update(true);
        notify('已切换观测条件与任务阈值，保留当前构型');
      }),
  );
  $('add').onclick = () => {
    if (experiment.plans[3].length >= 3) return;
    const l = D.extra();
    if (experiment.plans[3].length === 2)
      Object.assign(l, { h: 1200, i: 42, kind: 'delta', u: 45 });
    experiment.plans[3].push(l);
    experiment.layer = experiment.plans[3].length - 1;
    controls();
    update(true);
  };
  $('remove').onclick = () => {
    if (experiment.plans[3].length < 2) return;
    undo = copy(experiment.plans[3]);
    experiment.plans[3].splice(experiment.layer, 1);
    experiment.layer = 0;
    controls();
    update(true);
  };
  $('reset').onclick = () => {
    if (experiment.n === 8) {
      experiment.solo = D.single();
      settingsText();
      experiment.choice = 3;
      experiment.layer = 0;
      controls();
      update(true);
    } else if (preview) {
      experiment.plans[3] = sampleNet();
      pick(3);
    } else replacePlan(defaultPlan(experiment.n));
    setView('earth');
    seek(0);
  };
  $('restore').onclick = () => $('defaults').click();
  $('defaults').onclick = () => {
    experiment.origin = '已还原默认观测条件，构型与任务门槛不变';
    for (const k of [...conds, 'cross', 'epoch']) experiment.opts[k] = D.conditions[k];
    settingsText();
    controls();
    setView('earth');
    update(true);
  };
  $('cross').onchange = () => {
    experiment.origin = '';
    experiment.opts.cross = $('cross').checked;
    settingsText();
    update(true);
  };
  $('epoch').onchange = () => {
    experiment.origin = '';
    const v = Date.parse($('epoch').value + 'Z');
    if ($('epoch').validity.valid && Number.isFinite(v)) experiment.opts.epoch = v;
    settingsText();
    update(true);
  };
  $('center').onclick = () => setView('earth');
  $('worst').onclick = () => {
    if (dirty) simulate();
    const [a, b] = selected().worst;
    if (b <= a) return;
    seek(a + (Math.floor((b - a) / experiment.opts.dt / 2) + 0.5) * experiment.opts.dt);
    $('viewport').scrollIntoView({ block: 'center' });
  };
  $('time').oninput = () => seek($('time').valueAsNumber);
  $('play').onclick = () => {
    if (run) {
      stop();
      return;
    }
    if (experiment.t >= experiment.opts.hours * 3600) experiment.t = 0;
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
  $('download').onclick = downloadReport;
  $('studio').onclick = () => {
    $('studio').href = studioLink(active(), experiment);
  };
  $('prev').onclick = () => {
    if (experiment.n === 8) location.href = '../index.html?lesson=7';
    else page(experiment.n - 1);
  };
  $('next').onclick = () => {
    if (experiment.n === 12) chooseTrack(!challenging());
    else page(experiment.n + 1);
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
    if (experiment.n === 11) page(12);
    $('spec').scrollIntoView({ block: 'start' });
    $('opt-budget').focus({ preventScroll: true });
  });
  const initialShare = readShare(location.hash);
  hydrate(initialShare);
  setNumberFields('settings', conds);
  setNumberFields('goals', goals);
  page(experiment.n, true, initialShare);
  // Opening another experiment on this same lesson is a fragment navigation.
  // The browser does not reload the script, so restore the new state explicitly.
  window.addEventListener('hashchange', () => {
    const shared = readShare(location.hash);
    if (!shared || shared.stage !== experiment.n) return;
    preview = null;
    undo = null;
    $('argument').value = '';
    hydrate(shared);
    page(experiment.n, true, shared);
    notify('已载入链接中的实验参数');
  });
  new ResizeObserver(() => {
    draw();
    if (results.length) panel.strips(resultState());
  }).observe(sky);
  window.addEventListener('earthready', draw);
})();
