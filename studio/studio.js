(() => {
  'use strict';
  const root = document.getElementById('orbit-studio-cn'),
    $ = (s) => root.querySelector('#os-' + s);
  const world = $('world'),
    map = $('map');
  const { atan2, hypot, max, min, abs, round, floor } = Math;
  const { R, wrapSigned: wrap, rad, tau, meanAtEpoch, kepler, phaseStep, minSpacing } = Orbit;
  const { orbitCopy, dot, zrot, rtBasis, cartesian, toMEE, fromMEE, createJ2, parseTLE } =
    StudioPropagation;
  const { makeTag } = StudioNetwork;
  const numerical = createJ2();
  const inspector = createStudioInspector($, numerical);
  const { span, decimals, km, ms, names, symbols, equator, setChoices } = inspector;
  const { other, fields, version, restoreSettings, importLesson } = StudioSettings;
  const { camera, bestView, projected } = StudioViewer;
  const viewer = StudioViewer.create(root, map, $('planet'), $('close'));
  const { layerColor, fit, palette } = viewer;
  const clip = (x, a, b) => min(b, max(a, x)),
    pad = (x) => String(x).padStart(2, '0');
  const tstr = (v) => [floor(v / 3600), floor(v / 60) % 60, floor(v) % 60].map(pad).join(':');
  const coord = (val, k) =>
    val === 0
      ? '0°'
      : (k === 'lat' ? (val > 0 ? '北纬 ' : '南纬 ') : val > 0 ? '东经 ' : '西经 ') +
        abs(val) +
        '°';
  const maxE = (h) => floor((1000 * (h - 200)) / (R + h) + 1e-8) / 1000;
  const floorH = (e) => max(250, Math.ceil((R + 200) / (1 - e) - R - 1e-7));
  const deg = (x) => Number(x.toFixed(2)) + '°';
  // Current experiment. Configuration defaults and storage schema live in settings.js.
  let model, lab;
  let net = null,
    otherPoint = null,
    formKey = '',
    savedView = null;
  let play = 'idle',
    raf = 0,
    lastTick = 0,
    stage = -1,
    frac = 0,
    queued = 0;
  const sgp = () => model.prop === 'sgp',
    active = () => model.layers.map((v, k) => (v ? k : -1)).filter((k) => k >= 0);
  const dual = () => !sgp() && active().length > 1,
    any = () => sgp() || model.layers.some(Boolean),
    first = () => (sgp() ? 0 : Math.max(0, model.layers.indexOf(true)));
  const solo = () => StudioNetwork.singleSatellite(model);
  const clockEpoch = () => (sgp() ? model.tle.epoch : model.epoch),
    iso = (d) => new Date(d).toISOString().slice(0, 19);
  const ell = (x) => x.e > 1e-9,
    finite = Number.isFinite;
  const selectedUnit = () => makeTag(model.edit, floor(model.one / 24), model.one % 24);
  const manualBoards = () => model.cards && !sgp() && model.cfg[model.edit].policy === 'manual';
  const boards = (k, p, s) => StudioNetwork.boards(model.cfg, model.layers, k, p, s);

  function solve() {
    return StudioNetwork.solve(model, numerical);
  }
  window.addEventListener('earthready', () => draw());
  function reference() {
    if (!net) return;
    return net.pos.find((u) => u.layer === model.edit) || net.pos[0];
  }
  function frameAxes() {
    const nd = reference();
    if (model.viewframe === 'rtn' && nd) return rtBasis(nd.ri, nd.vi).map((v) => zrot(v, -net.gm));
    return [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ].map((v) => (model.viewframe === 'inertial' ? zrot(v, -net.gm) : v));
  }
  function cameraNow() {
    const src = camera(model.az, model.tilt);
    if (model.faceOn && net.planes.length) {
      const l = (net.planes.find((p) => p.layer === model.edit) || net.planes[0]).orbit;
      return camera(l.o - net.gm / rad - 90, 90 - l.i);
    }
    if (model.viewframe === 'inertial') return camera(model.az - net.gm / rad, model.tilt);
    if (model.viewframe !== 'rtn' || !net.pos.length) return src;
    const [r, t, n] = frameAxes();
    const out = src.slice();
    for (const [i, j, k] of [
      [0, 1, 8],
      [2, 3, 4],
      [5, 6, 7],
    ])
      [i, j, k].forEach((v, u) => {
        out[v] = src[i] * r[u] + src[j] * t[u] + src[k] * n[u];
      });
    return out;
  }
  function changeBasis(name) {
    if (!net || name === model.viewframe) return;
    const old = cameraNow();
    model.viewframe = name;
    model.faceOn = false;
    $('viewframe').value = name;
    const [x, y, z] = frameAxes().map((e) => dot(e, old.slice(5, 8)));
    model.az = atan2(y, x) / rad;
    model.tilt = atan2(z, hypot(x, y)) / rad;
    axisLabels();
  }
  function axisLabels() {
    const rt = model.viewframe === 'rtn';
    $('polar').textContent = rt ? '沿法向看' : '北极俯视';
    $('equator').textContent = rt ? '沿径向看' : '赤道侧视';
  }
  function focus(ids) {
    model.faceOn = false;
    changeBasis('fixed');
    const use = ids || [-1, ...(net.end < 0 ? [...net.nodes] : net.path)];
    const nd = [...new Set(use)].map(net.node);
    const view = bestView(nd, model.boost);
    model.az = wrap(view[0]);
    model.tilt = view[1];
  }
  function draw() {
    if (!net) return;
    viewer.draw(net, {
      cam: cameraNow(),
      axes: frameAxes(),
      viewframe: model.viewframe,
      moving: !!pointer || (play === 'orbit' && model.viewframe !== 'fixed'),
      zoom: model.zoom,
      boost: model.boost,
      rings: model.rings,
      dots: model.dots,
      mesh: model.mesh,
      mission: model.mission,
      viz: model.viz,
      inspect: model.inspect,
      stage,
      frac,
      prop: model.prop,
      elements: model.elements,
      dual: dual(),
      solo: solo(),
      cards: model.cards,
      selected: manualBoards()
        ? { tag: selectedUnit(), count: boards(model.edit, floor(model.one / 24), model.one % 24) }
        : null,
      compare: model.compare,
      otherPoint,
      baseline: lab?.overlay(),
      probe: model.probe,
      readout: $('dyn').open,
    });
  }
  // Parameter editor and layer controls
  const epochText = () =>
    (sgp() ? new Date(clockEpoch()).toISOString().slice(0, 23) : iso(clockEpoch())).replace(
      'T',
      ' ',
    ) + ' UTC';
  function changeSlider(k, x) {
    const l = model.cfg[model.edit];
    if (other[k]) model.opt[k] = x;
    else if (k === 'unit') l.units = l.units.slice(0, model.one) + x + l.units.slice(model.one + 1);
    else if (k === 'dx' || k === 'du') {
      l.offset[model.plane] ??= [0, 0];
      l.offset[model.plane][k === 'dx' ? 0 : 1] = x;
    } else {
      if (k === 'h' && (model.elements || ell(l))) x -= R;
      l[k] = x;
      l.f = min(l.f, l.p - 1);
      l.qty = min(l.qty, l.p * l.s);
      if (k === 'e' || k === 'i') Object.assign(l, orbitCopy(l));
      model.plane = clip(model.plane, 1, max(1, l.p - 1));
    }
    pause();
    cancelTask();
    model.inspect = '';
    model.zoom = false;
    refreshControls();
    schedule();
  }
  function addSlider(holder, k, d) {
    const label = document.createElement('div'),
      row = span('', 'os-split'),
      name = span(d[0]),
      out = document.createElement('input'),
      units = span('', 'lab-unit'),
      el = document.createElement('input');
    el.type = 'range';
    el.className = 'form-range';
    el.id = 'os-r-' + k;
    label.className = 'form-label';
    label.id = 'os-field-' + k;
    el.min = d[1];
    el.max = d[2];
    el.step = d[3];
    el.setAttribute('aria-label', d[0]);
    out.type = 'number';
    out.className = 'lab-value';
    out.required = true;
    out.id = 'os-val-' + k;
    units.id = 'os-unit-' + k;
    out.onchange = () => {
      if (!out.validity.valid || !out.value) {
        const range = el.min + ' 至 ' + el.max + '，步长 ' + el.step;
        out.value = out.dataset.last;
        out.setCustomValidity('请输入 ' + range);
        out.reportValidity();
        out.setCustomValidity('');
        return;
      }
      changeSlider(k, out.valueAsNumber);
      save();
    };
    out.onkeydown = (e) => {
      if (e.key === 'Escape') out.value = out.dataset.last;
      if (e.key === 'Enter' || e.key === 'Escape') out.blur();
    };
    name.id = 'os-label-' + k;
    row.append(name, out, units);
    label.append(row, el);
    holder.append(label);
    el.oninput = () => changeSlider(k, el.valueAsNumber);
    el.onchange = save;
  }
  for (const [k, d] of Object.entries(fields))
    addSlider(k === 'dx' || k === 'du' ? $('tweak') : $('mainparams'), k, d);
  for (const [k, d] of Object.entries(other)) addSlider($('settings'), k, d);
  function slider(k, value, label = null, opts = {}) {
    const el = $('r-' + k),
      [defaultLabel, low, high, step, suffix] = fields[k] || other[k];
    const shown = opts.text ?? decimals(value, opts.prec ?? (step === 0.001 ? 5 : 2)) + suffix;
    $('field-' + k).hidden = false;
    el.min = opts.min ?? low;
    el.max = opts.max ?? high;
    if (el.valueAsNumber !== value) el.value = String(value);
    el.disabled = !!opts.disabled || +el.min >= +el.max;
    el.setAttribute('aria-label', label || defaultLabel);
    el.setAttribute('aria-valuetext', shown);
    $('label-' + k).textContent = label || defaultLabel;
    const box = $('val-' + k);
    box.min = el.min;
    box.max = el.max;
    box.step = el.step;
    box.disabled = el.disabled;
    box.setAttribute('aria-label', (label || defaultLabel) + ' 数值' + suffix);
    box.dataset.last = String(Number(value.toFixed(8)));
    if (box !== document.activeElement || box.valueAsNumber !== value) box.value = box.dataset.last;
    $('unit-' + k).textContent = opts.text === '退化' ? '退化' : suffix.trim();
  }
  const formats = {
    rv: ['x · km', 'y · km', 'z · km', 'vx · km/s', 'vy · km/s', 'vz · km/s'],
    mee: ['p · km', 'f', 'g', 'h', 'k', '真经度 L · °'],
  };
  for (let j = 0; j < 6; j++) {
    const label = document.createElement('label'),
      el = document.createElement('input');
    label.className = 'form-label os-vrow';
    el.className = 'form-control';
    el.type = 'number';
    el.step = 'any';
    el.id = 'os-v' + j;
    label.htmlFor = el.id;
    label.append(span(''), el);
    $('components').append(label);
    el.onkeydown = (e) => {
      if (e.key === 'Enter') $('apply').click();
    };
  }
  function showError(id, msg = '') {
    $(id).textContent = msg;
    $(id).hidden = !msg;
  }
  function vectorEditor(l) {
    const bad = model.format === 'mee' && l.i === 180;
    $('vector').hidden = model.format === 'kep';
    if (model.format === 'kep') return;
    const state = model.format === 'mee' ? toMEE(l) : kepler(l, l.o * rad, meanAtEpoch(l), 0);
    const sig = [model.format, model.edit, ...state].join('/');
    if (formKey !== sig) {
      formKey = sig;
      for (let j = 0; j < 6; j++) {
        const input = $('v' + j),
          num = Number(state[j].toFixed(11));
        input.previousElementSibling.textContent = formats[model.format][j];
        if (bad) input.value = '';
        else if (input.valueAsNumber !== num) input.value = String(num);
      }
      showError('err', bad ? '顺行型 MEE 在倾角 180° 处奇异。' : '');
    }
  }
  function applyVector() {
    try {
      const v = Array.from({ length: 6 }, (_, j) => $('v' + j).valueAsNumber);
      if (!v.every(finite)) throw Error('六个分量均需为有限数。');
      const y = model.format === 'rv' ? cartesian(v) : fromMEE(v);
      if (!Object.values(y).every(finite) || y.e >= 1 || y.h < 249.999999 || y.h > 3000.000001)
        throw Error('需为椭圆或圆轨道，半长轴限 6621 至 9371 km。');
      if (y.h - (R + y.h) * y.e < 199.99999) throw Error('近地点高度需至少为 200 km。');
      if (model.format === 'mee' && y.i === 180) throw Error('倾角 180° 时请选择笛卡尔状态。');
      y.h = clip(y.h, 250, 3000);
      Object.assign(model.cfg[model.edit], y);
      model.t = 0;
      formKey = '';
      showError('err');
      rebuild();
    } catch (err) {
      showError('err', err.message);
    }
  }
  function checkGeometry() {
    const warnings = [],
      use = active();
    for (const k of use) {
      const l = model.cfg[k],
        name = 'ABC'[k] + ' 层';
      if (!solo() && l.p > 1 && equator(l)) warnings.push(name + '各轨道面均在赤道面');
      if (!solo() && !ell(l) && minSpacing(l) < Topology.toleranceKm)
        warnings.push(name + '二体模型下一圈内有星位重合');
      for (const j of use)
        if (j > k) {
          const b = model.cfg[j];
          if (abs(l.h - b.h) <= l.e * (R + l.h) + b.e * (R + b.h))
            warnings.push('ABC'[k] + '、' + 'ABC'[j] + ' 高度范围重叠，需另做交会分析');
        }
    }
    showError('alert', warnings.join(' · '));
  }
  function editor() {
    const l = model.cfg[model.edit],
      design = !model.cards && !model.elements,
      custom = l.kind === 'free',
      eq = equator(l),
      ellip = ell(l),
      kep = model.elements && model.format === 'kep';
    $('params').classList.toggle('os-empty', !any());
    $('tlebox').hidden = !sgp();
    for (const id of ['modes', 'head', 'remark', 'metrics']) $(id).hidden = sgp();
    $('chooser').hidden = !dual();
    $('cardbox').hidden = sgp() || !model.cards;
    $('statebox').hidden = sgp() || !model.elements;
    $('onebox').hidden = !manualBoards();
    $('layoutbox').hidden = sgp() || !design;
    $('overrides').hidden = sgp() || !design || !custom || l.p < 2;
    $('mainparams').hidden = sgp() || (model.elements && !kep);
    $('alert').hidden = true;
    if (sgp()) {
      $('tleinfo').textContent =
        model.tle.tag + ' · ' + epochText() + ' · ' + (tau / model.tle.rec.no).toFixed(2) + ' min';
      return;
    }
    if (!any()) {
      $('remark').textContent = '当前未启用轨道层';
      return;
    }
    for (let i = 0; i < 3; i++) {
      $('tab' + i).hidden = !model.layers[i];
      $('tab' + i).setAttribute('aria-pressed', model.edit === i);
    }
    for (const [name, b] of [
      ['design', design],
      ['elements', model.elements],
      ['cards', model.cards],
    ])
      $(name).setAttribute('aria-pressed', b);
    $('layout').value = l.kind;
    $('format').value = model.format;
    $('policyselect').value = l.policy;
    $('seed').checked = model.seed;
    const period = Orbit.period(R + l.h) / 60,
      T = l.p * l.s,
      fmt = custom ? T + ' 颗' : deg(l.i) + ' ' + T + '/' + l.p + '/' + l.f;
    const head = span(names[model.edit]),
      icon = document.createElement('i');
    icon.className = symbols[model.edit];
    head.prepend(icon);
    $('head').replaceChildren(
      head,
      span(model.elements ? makeTag(model.edit, 0, 0) : fmt),
      span('周期 ' + period.toFixed(1) + ' min'),
    );
    $('initstamp').textContent = epochText();
    const show = new Set(
      design
        ? ['h', 'i', 'p', 's', ...(custom ? ['spread', 'phase'] : ['f']), 'o', 'u']
        : kep
          ? ['h', 'e', 'i', 'o', 'w', 'u']
          : [],
    );
    if (model.cards && l.policy !== 'none') {
      if (['scatter', 'cluster'].includes(l.policy)) show.add('qty');
      if (manualBoards()) {
        const sel = $('one'),
          key = model.edit + '/' + l.p + '/' + l.s;
        if (floor(model.one / 24) >= l.p || model.one % 24 >= l.s) model.one = 0;
        if (sel.dataset.key !== key) {
          const choices = [];
          for (let p = 0; p < l.p; p++)
            for (let s = 0; s < l.s; s++)
              choices.push(new Option(makeTag(model.edit, p, s), String(p * 24 + s)));
          sel.replaceChildren(...choices);
          sel.dataset.key = key;
        }
        sel.value = String(model.one);
        show.add('unit');
      } else show.add('count');
      show.add('latency');
    }
    $('mainparams').classList.toggle('os-compact', !model.cards);
    for (const key of Object.keys(fields)) {
      const lab = $('field-' + key);
      if (!['dx', 'du'].includes(key)) lab.hidden = !show.has(key);
    }
    let seq = 0;
    for (const key of show) {
      $('field-' + key).style.order = seq++;
      const v = l[key];
      if (key === 'h') {
        const a = kep || ellip ? R : 0;
        slider(key, v + a, kep || ellip ? '半长轴 a' : '高度 H', {
          min: a + floorH(l.e),
          max: a + 3000,
        });
      } else if (key === 'o')
        slider(key, v, design ? '起始 Ω₀' : '升交点赤经 Ω', {
          disabled: eq,
          text: eq ? '退化' : deg(v),
        });
      else if (key === 'w')
        slider(key, v, eq ? '近地点经度 ϖ' : '近地点幅角 ω', {
          disabled: !ellip,
          text: ellip ? deg(v) : '退化',
        });
      else if (key === 'u')
        slider(key, v, ellip ? '真近点角 ν₀' : eq ? '真经度 λ₀' : '纬度幅角 u₀');
      else if (key === 'f') slider(key, v, null, { max: l.p - 1 });
      else if (key === 'e') slider(key, v, null, { max: maxE(l.h) });
      else if (key === 'qty') slider(key, v, null, { max: T });
      else if (key === 'unit') slider(key, Number(l.units?.[model.one] || 0));
      else slider(key, v);
    }
    if (model.elements) vectorEditor(l);
    if (!$('overrides').hidden) {
      const pick = $('plane');
      if (pick.options.length !== l.p - 1)
        pick.replaceChildren(
          ...Array.from(
            { length: l.p - 1 },
            (_, i) => new Option('轨道面 ' + (i + 2), String(i + 1)),
          ),
        );
      pick.value = String(model.plane);
      slider('dx', l.offset[model.plane]?.[0] || 0);
      slider('du', l.offset[model.plane]?.[1] || 0);
    }
    let detail = [],
      remark = '';
    if (model.cards) {
      let count = 0,
        total = 0;
      for (let p = 0; p < l.p; p++)
        for (let s = 0; s < l.s; s++) {
          const n = boards(model.edit, p, s);
          if (n) count++;
          total += n;
        }
      $('boardstats').textContent = count + ' / ' + T + ' 颗装板 · 共 ' + total + ' 块';
      const n = manualBoards() ? Number(l.units?.[model.one] || 0) : count ? l.count : 0;
      detail = n
        ? [
            (manualBoards() ? '本星 ' : '每任务 ') + ms((l.latency * Math.ceil(4 / n)) / 4),
            '四等份并行',
          ]
        : manualBoards()
          ? ['本星仅转发']
          : [];
      const policy =
        l.policy === 'auto'
          ? model.edit === 1
            ? '每星装板'
            : model.edit === 0 && model.layers[1]
              ? 'A 层专职通信'
              : '每面首星装板'
          : manualBoards()
            ? '逐星配置'
            : '按层配置';
      remark = '外圈标出装板星 · ' + policy;
    } else if (model.elements) {
      const dh = (R + l.h) * l.e;
      detail = ellip
        ? ['近地点 ' + km(l.h - dh), '远地点 ' + km(l.h + dh)]
        : ['圆轨道 · ' + km(l.h)];
      remark =
        model.format === 'mee'
          ? '顺行型 MEE · L 为真经度'
          : model.format === 'rv'
            ? '惯性位置与速度 · km、km/s'
            : !ellip
              ? eq
                ? '赤道圆轨道 · 仅真经度有意义'
                : '圆轨道 · 以纬度幅角定位'
              : eq
                ? '赤道椭圆 · Ω 取零'
                : '椭圆轨道 · 首星以真近点角定位';
    } else {
      const spacing = custom ? l.spread : l.kind === 'delta' ? 360 : 180;
      detail = ['面内 ' + deg(360 / l.s)];
      if (l.p > 1)
        detail.push(
          'ΔΩ ' + deg(spacing / l.p),
          'Δ' + (ellip ? 'M' : 'u') + ' ' + deg(phaseStep(l)),
        );
      remark = ellip
        ? '椭圆扩展 · 按平近点角排布 · e = ' + decimals(l.e, 5)
        : custom
          ? '基准等间隔 · 单面偏置相对基准'
          : 'T / P / F · 总星数 / 轨道面数 / 相位因子';
    }
    $('metrics').replaceChildren(...detail.map((x) => span(x)));
    $('metrics').hidden = !detail.length;
    $('remark').textContent = remark;
    checkGeometry();
  }
  function refreshControls() {
    if (!sgp() && !model.layers[model.edit]) model.edit = first();
    const showNet = model.mesh || model.mission;
    $('layers').hidden = sgp();
    $('example').hidden = sgp();
    $('comparebox').hidden = sgp() || !any() || model.mesh || model.mission || !model.dots;
    $('compare').checked = model.compare;
    for (let k = 0; k < 3; k++) $('layer' + k).checked = model.layers[k];
    for (const k of ['mesh', 'mission']) $(k).disabled = !any();
    for (const [id, b] of Object.entries({
      mesh: model.mesh,
      mission: model.mission,
      boost: model.boost,
      rings: model.rings,
      dots: model.dots,
      along: model.along,
      side: model.side,
      cross: model.cross,
    }))
      $(id).checked = b;
    $('face').hidden = !any() || (!solo() && !model.elements);
    $('run').disabled = !any();
    $('time').disabled = !any();
    $('viewframe').disabled = !any();
    $('prop').value = model.prop;
    $('viewframe').value = model.viewframe;
    $('epoch').disabled = sgp();
    $('epoch').value = iso(clockEpoch());
    $('main').classList.toggle('os-service', showNet);
    for (const id of ['legend', 'links', 'topo']) $(id).hidden = !showNet;
    $('more').hidden = !any();
    for (const id of [
      'task',
      'goalwrap',
      'focus',
      'close',
      'ground',
      'taskkey',
      'stationkey',
      'accessbox',
      'returnrule',
      'times',
      'static',
      'policy',
    ])
      $(id).hidden = !model.mission;
    $('viewwrap').hidden = !model.mesh;
    $('samekey').hidden = !model.mesh || model.viz === 'between';
    $('samekey').className = dual() ? 'os-both' : first() === 1 ? 'os-just-b' : '';
    $('samekey').firstElementChild.style.borderColor = dual()
      ? 'var(--muted-foreground)'
      : layerColor(first());
    $('crosskey').hidden = !model.mesh || !dual() || model.viz === 'internal';
    $('cross').parentElement.hidden = $('crossrule').hidden = !dual();
    $('opt-near').disabled = !model.mission;
    for (const id of ['opt-cross', 'opt-intra']) $(id).disabled = !dual();
    if (
      (!dual() && ['between', 'internal'].includes(model.viz)) ||
      (!model.mission && model.viz === 'near')
    )
      model.viz = 'all';
    $('view').value = model.viz;
    $('options').textContent = solo() ? '地面站设置' : '地面站、链路与任务设置';
    $('accessbox').hidden = sgp();
    $('along').parentElement.parentElement.hidden = solo();
    $('returnrule').parentElement.hidden = solo();
    const a = $('access');
    a.replaceChildren(
      new Option('默认 · ' + names[first()], 'auto'),
      ...active().map((k) => new Option(names[k], String(k))),
      new Option('全部启用层', 'all'),
    );
    if (model.access !== 'all' && model.access !== 'auto' && !model.layers[Number(model.access)])
      model.access = 'auto';
    a.value = model.access;
    for (const [k, d] of Object.entries(other)) {
      slider(k, model.opt[k], null, {
        text: ['lat', 'lon'].includes(k) ? coord(model.opt[k], k) : model.opt[k] + d[4],
      });
      $('field-' + k).hidden = solo() && !['lat', 'lon', 'cut'].includes(k);
    }
    editor();
    axisLabels();
  }
  const updateChoice = () => inspector.updateChoice(model, net);
  const routeSummary = () => inspector.routeSummary(model, net, stage, play);
  function readout() {
    otherPoint = inspector.readout(model, net, reference());
  }
  function updateNet() {
    try {
      net = solve();
    } catch (e) {
      if (!sgp()) throw e;
      pause();
      showError('warn', e.message + ' 已回到历元。');
      model.t = 0;
      net = solve();
    }
    model.goal = net.goal;
    const { pos, stats, visible } = net;
    if ($('time').valueAsNumber !== round(model.t)) $('time').value = round(model.t);
    $('date').textContent = iso(clockEpoch() + model.t * 1000).replace('T', ' ') + ' UTC';
    $('clock').textContent = '+' + tstr(model.t);
    if (document.activeElement !== $('seconds')) $('seconds').value = floor(model.t);
    if (model.mission) {
      const avail = pos.filter((u) => finite(u.calc));
      setChoices($('goal'), avail, 'go' + avail.map((u) => u.tag).join(','), '自动择优');
      $('goal').value = model.goal;
      $('ground').textContent =
        coord(model.opt.lat, 'lat') +
        ' · ' +
        coord(model.opt.lon, 'lon') +
        ' · 可接入 ' +
        visible +
        ' 星';
      const counts = active()
        .map((k) => 'ABC'[k] + ' ' + avail.filter((u) => u.layer === k).length)
        .join(' / ');
      $('policy').textContent =
        '装板星数 ' +
        counts +
        ' · ' +
        (model.goal === 'auto'
          ? '自动选择传输与计算总耗时最短的可达星'
          : '指定执行星 ' + model.goal);
    }
    if (model.mesh || model.mission)
      $('network').textContent =
        '同面 ' + stats[0] + ' · 邻面 ' + stats[1] + (dual() ? ' · 跨层 ' + stats[2] : '') + ' 条';
    $('kind').textContent =
      (!sgp() ? pos.length + ' 星 · ' + net.planes.length + ' 面' : 'TLE ' + model.tle.tag) +
      ' · ' +
      (model.boost ? '高度显示 ×2' : '真实比例') +
      ' · 球形地球' +
      (model.prop === 'kepler' ? '' : ' · 各面首星瞬时密切轨道');
    map.setAttribute(
      'aria-label',
      pos.length +
        ' 颗卫星，' +
        net.planes.length +
        ' 个轨道面。' +
        (model.mesh ? '点选卫星查看邻星。' : '') +
        (model.mission ? $('policy').textContent : ''),
    );
    updateChoice();
    routeSummary();
    readout();
    lab?.update();
  }
  // Simulation clock and task playback
  function schedule() {
    if (!queued)
      queued = requestAnimationFrame(() => {
        queued = 0;
        updateNet();
        draw();
      });
  }
  function sync() {
    if (queued) {
      cancelAnimationFrame(queued);
      queued = 0;
      updateNet();
    }
  }
  function pause() {
    play = 'idle';
    cancelAnimationFrame(raf);
    raf = 0;
    $('run').textContent = '运行轨道 60×';
  }
  function cancelTask() {
    stage = -1;
    frac = 0;
  }
  function keepInView() {
    const step = net.steps[stage];
    const arr = step ? [step.from, step.to] : stage >= net.steps.length ? [-1] : [-1, ...net.path];
    const m = cameraNow();
    const qs = arr.map((i) => projected(net.node(i), m, 1, model.boost));
    if (
      qs.some((q) => q.z < 0 && hypot(q.x, q.y) < 1.02) ||
      (step && step.from !== step.to && hypot(qs[1].x - qs[0].x, qs[1].y - qs[0].y) < 0.125)
    ) {
      focus(arr);
    }
  }
  function stepTo(k, f) {
    stage = clip(k, -1, net.steps.length);
    frac = f;
    if (stage >= net.steps.length) {
      pause();
      save();
    }
    keepInView();
    routeSummary();
    draw();
  }
  function frame(now) {
    if (play === 'idle') return;
    const dt = max(0, min(96, now - lastTick));
    if (play === 'orbit') {
      if (dt >= 32) {
        lastTick = now;
        model.t = min(86400, model.t + dt * 0.06);
        if (model.t >= 86400) {
          pause();
          save();
        }
        updateNet();
        draw();
      }
    } else {
      lastTick = now;
      frac += dt / 1450;
      if (frac >= 1) stepTo(stage + 1, 0);
      else draw();
    }
    if (play !== 'idle') raf = requestAnimationFrame(frame);
  }
  function startRun(which) {
    play = which;
    lastTick = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function rebuild(center = false) {
    if (queued) {
      cancelAnimationFrame(queued);
      queued = 0;
    }
    pause();
    cancelTask();
    model.inspect = '';
    model.zoom = false;
    formKey = '';
    if (!any()) {
      model.mesh = model.mission = false;
      model.faceOn = false;
    }
    if (!solo() && !model.elements) model.faceOn = false;
    if (solo()) {
      model.mesh = model.mission = false;
    }
    refreshControls();
    updateNet();
    if (center && model.mission) focus();
    draw();
    save();
  }
  // Interaction handlers
  function editMode(mode) {
    const wasSolo = solo();
    model.elements = mode === 'elements';
    model.cards = mode === 'cards';
    if (model.elements && model.seed) {
      model.mesh = model.mission = false;
      model.faceOn = true;
    }
    if (wasSolo && !solo()) model.faceOn = false;
    model.probe = '';
    rebuild();
  }
  for (const name of ['design', 'elements', 'cards']) $(name).onclick = () => editMode(name);
  for (let k = 0; k < 3; k++) {
    $('tab' + k).onclick = () => {
      model.edit = k;
      model.plane = 1;
      model.probe = '';
      rebuild();
    };
    $('layer' + k).onchange = () => {
      model.layers[k] = $('layer' + k).checked;
      if (model.layers[k]) model.edit = k;
      else if (model.edit === k) model.edit = first();
      model.plane = 1;
      model.probe = '';
      model.goal = 'auto';
      rebuild(model.mission);
    };
  }
  $('mesh').onchange = () => {
    model.mesh = $('mesh').checked;
    if (model.mesh && model.elements) {
      model.seed = false;
      model.faceOn = false;
    }
    rebuild();
  };
  $('mission').onchange = () => {
    model.mission = $('mission').checked;
    if (model.mission) {
      savedView = {
        az: model.az,
        tilt: model.tilt,
        viewframe: model.viewframe,
        faceOn: model.faceOn,
      };
      if (model.elements) model.seed = false;
      model.faceOn = false;
    } else if (savedView) {
      ({
        az: model.az,
        tilt: model.tilt,
        viewframe: model.viewframe,
        faceOn: model.faceOn,
      } = savedView);
      savedView = null;
    }
    rebuild(model.mission);
  };
  $('seed').onchange = () => {
    model.seed = $('seed').checked;
    model.faceOn = model.seed;
    rebuild();
  };
  $('format').onchange = () => {
    model.format = $('format').value;
    formKey = '';
    editor();
    save();
  };
  $('apply').onclick = applyVector;
  $('policyselect').onchange = () => {
    const l = model.cfg[model.edit],
      next = $('policyselect').value;
    if (next === 'manual' && !l.units) {
      const a = Array(576).fill(0);
      for (let p = 0; p < l.p; p++)
        for (let s = 0; s < l.s; s++) a[p * 24 + s] = boards(model.edit, p, s);
      l.units = a.join('');
    }
    l.policy = next;
    model.goal = 'auto';
    model.one = 0;
    rebuild(model.mission);
  };
  $('one').onchange = () => {
    model.one = Number($('one').value);
    editor();
    if (!model.mission && !model.mesh && net.ids.has(selectedUnit()))
      focus([net.ids.get(selectedUnit())]);
    draw();
    save();
  };
  $('layout').onchange = () => {
    const l = model.cfg[model.edit],
      next = $('layout').value;
    if (next === 'free' && !l.configured) {
      l.spread = l.kind === 'star' ? 180 : 360;
      l.phase = wrap(phaseStep(l));
      l.configured = true;
    }
    l.kind = next;
    model.plane = 1;
    rebuild(model.mission);
  };
  $('plane').onchange = () => {
    model.plane = Number($('plane').value);
    editor();
    save();
  };
  $('along').onchange = () => {
    model.along = $('along').checked;
    rebuild(model.mission);
  };
  $('side').onchange = () => {
    model.side = $('side').checked;
    rebuild(model.mission);
  };
  $('cross').onchange = () => {
    model.cross = $('cross').checked;
    rebuild(model.mission);
  };
  $('access').onchange = () => {
    model.access = $('access').value;
    rebuild(model.mission);
  };
  $('epoch').onchange = () => {
    const field = $('epoch'),
      v = Date.parse(field.value + 'Z');
    if (sgp() || !finite(v) || !field.validity.valid) {
      field.value = iso(clockEpoch());
      return;
    }
    model.epoch = v;
    model.t = 0;
    rebuild(model.mission);
  };
  function centerProbe() {
    if (!model.compare || model.mesh || model.mission || !net.ids.has(model.probe)) return;
    if (model.viewframe === 'fixed' && !model.faceOn) {
      const u = net.pos[net.ids.get(model.probe)];
      model.az = atan2(u.y, u.x) / rad;
      model.tilt = atan2(u.z, hypot(u.x, u.y)) / rad;
    }
  }
  $('probe').onchange = () => {
    model.probe = $('probe').value;
    readout();
    centerProbe();
    draw();
    save();
  };
  $('compare').onchange = () => {
    model.compare = $('compare').checked;
    readout();
    centerProbe();
    draw();
    save();
  };
  $('dyn').querySelector('summary').onclick = () =>
    setTimeout(() => {
      readout();
      draw();
      save();
    }, 0);
  $('viewframe').onchange = () => {
    const next = $('viewframe').value;
    changeBasis(next);
    model.faceOn = false;
    if (next === 'rtn') {
      model.az = 30;
      model.tilt = 28;
    }
    draw();
    save();
  };
  let beforeTLE = null;
  function tleInput() {
    try {
      model.tle = parseTLE($('tle').value);
      model.linesTLE = model.tle.parts;
      showError('tleerr');
      showError('warn');
      model.t = 0;
      rebuild();
    } catch (e) {
      showError('tleerr', e.message);
    }
  }
  function switchProp(next) {
    showError('warn');
    if (next === 'sgp') {
      try {
        model.tle = parseTLE(model.linesTLE.join(String.fromCharCode(10)));
      } catch (e) {
        $('prop').value = model.prop;
        showError('warn', e.message);
        return;
      }
      $('tle').value = model.linesTLE.join(String.fromCharCode(10));
      beforeTLE = {
        mesh: model.mesh,
        mission: model.mission,
        t: model.t,
        az: model.az,
        tilt: model.tilt,
        faceOn: model.faceOn,
        probe: model.probe,
        goal: model.goal,
        viewframe: model.viewframe,
        edit: model.edit,
      };
      model.mesh = model.mission = false;
      model.probe = '';
      model.faceOn = true;
      model.t = 0;
      showError('tleerr');
    } else if (sgp()) {
      if (beforeTLE)
        ({
          mesh: model.mesh,
          mission: model.mission,
          t: model.t,
          az: model.az,
          tilt: model.tilt,
          faceOn: model.faceOn,
          probe: model.probe,
          goal: model.goal,
          viewframe: model.viewframe,
          edit: model.edit,
        } = beforeTLE);
      else {
        model.t = 0;
        model.faceOn = false;
        model.probe = '';
      }
      beforeTLE = null;
    }
    model.prop = next;
    $('viewframe').options[1].textContent = sgp() ? '惯性 TEME' : '惯性 ECI';
    rebuild();
  }
  $('loadtle').onclick = tleInput;
  $('prop').onchange = () => switchProp($('prop').value);
  function setView(a, b, face = false) {
    model.faceOn = face;
    model.zoom = false;
    model.az = a;
    model.tilt = b;
    draw();
    save();
  }
  $('oblique').onclick = () => setView(82, 24);
  $('equator').onclick = () => setView(model.viewframe === 'rtn' ? 0 : 82, 0);
  $('face').onclick = () => setView(model.az, model.tilt, true);
  $('dots').onchange = () => {
    model.dots = $('dots').checked;
    if (!model.dots && !model.rings) {
      model.rings = true;
      $('rings').checked = true;
    }
    $('comparebox').hidden = sgp() || !any() || model.mesh || model.mission || !model.dots;
    draw();
    save();
  };
  $('run').onclick = () => {
    sync();
    if (play === 'orbit') {
      pause();
      routeSummary();
      save();
      return;
    }
    pause();
    cancelTask();
    model.zoom = false;
    if (model.t >= 86400) model.t = 0;
    updateNet();
    draw();
    $('run').textContent = '暂停轨道';
    startRun('orbit');
  };
  $('time').oninput = () => {
    pause();
    cancelTask();
    model.t = $('time').valueAsNumber;
    $('clock').textContent = tstr(model.t);
    schedule();
  };
  $('time').onchange = save;
  $('play').onclick = () => {
    sync();
    if (net.end < 0) return;
    if (play === 'task') {
      pause();
      routeSummary();
      return;
    }
    pause();
    model.inspect = '';
    updateChoice();
    if (stage < 0 || stage >= net.steps.length) {
      stage = 0;
      frac = 0;
    }
    keepInView();
    startRun('task');
    routeSummary();
    draw();
    save();
  };
  function manual(delta) {
    sync();
    pause();
    model.inspect = '';
    updateChoice();
    stepTo(stage + delta, 0.5);
  }
  $('prev').onclick = () => manual(-1);
  $('next').onclick = () => manual(1);
  function lookAt(tag, center) {
    sync();
    pause();
    cancelTask();
    model.inspect = tag;
    updateChoice();
    if (center && model.inspect) {
      model.faceOn = false;
      changeBasis('fixed');
      const u = net.pos[net.ids.get(model.inspect)];
      model.az = atan2(u.y, u.x) / rad;
      model.tilt = atan2(u.z, hypot(u.x, u.y)) / rad;
    }
    routeSummary();
    draw();
    save();
  }
  $('view').onchange = () => {
    const v = $('view').value;
    if (v.startsWith('node:')) lookAt(v.slice(5), true);
    else {
      model.viz = v;
      refreshControls();
      lookAt('', false);
    }
  };
  function target(value) {
    sync();
    pause();
    cancelTask();
    model.inspect = '';
    model.goal = value;
    refreshControls();
    updateNet();
    focus();
    draw();
    save();
  }
  $('goal').onchange = () => target($('goal').value);
  $('pin').onclick = () => target(model.inspect === model.goal ? 'auto' : model.inspect);
  $('unpick').onclick = () => {
    lookAt('', false);
    if (model.mission) focus();
    draw();
    save();
  };
  $('boost').onchange = () => {
    model.boost = $('boost').checked;
    updateNet();
    draw();
    save();
  };
  $('rings').onchange = () => {
    model.rings = $('rings').checked;
    if (!model.rings && !model.dots) {
      model.dots = true;
      $('dots').checked = true;
    }
    $('comparebox').hidden = sgp() || !any() || model.mesh || model.mission || !model.dots;
    draw();
    save();
  };
  function taskView(close) {
    sync();
    model.inspect = '';
    model.zoom = close;
    updateChoice();
    focus();
    if (stage >= 0) keepInView();
    draw();
    save();
  }
  $('focus').onclick = () => taskView(false);
  $('close').onclick = () => taskView(!model.zoom);
  $('polar').onclick = () => setView(82, 90);
  let pointer = null,
    dragFrame = 0;
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    let a = model.az,
      b = model.tilt;
    if (model.faceOn) {
      const [x, y, z] = frameAxes().map((axis) => dot(axis, cameraNow().slice(5, 8)));
      a = atan2(y, x) / rad;
      b = atan2(z, hypot(x, y)) / rad;
    }
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, a, b, drag: false };
    map.setPointerCapture(e.pointerId);
  };
  map.onpointermove = (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y;
    if (!pointer.drag && hypot(dx, dy) < 4) return;
    pointer.drag = true;
    model.faceOn = false;
    model.az = wrap(pointer.a - (dx * 170) / viewer.dragScale);
    model.tilt = clip(pointer.b + (dy * 170) / viewer.dragScale, -90, 90);
    if (!dragFrame)
      dragFrame = requestAnimationFrame(() => {
        dragFrame = 0;
        draw();
      });
  };
  map.onpointerup = (e) => {
    const p = pointer;
    if (!p || e.pointerId !== p.id) return;
    pointer = null;
    if (p.drag) {
      save();
      return;
    }
    if (!model.mesh && !manualBoards()) return;
    const id = viewer.pick(e);
    const next = id < 0 ? '' : net.pos[id].tag;
    if (!model.mesh && manualBoards()) {
      const sat = net.pos[id];
      if (sat && sat.layer === model.edit) {
        model.one = sat.p * 24 + sat.s;
        editor();
        draw();
        save();
      }
      return;
    }
    if (next || model.inspect) lookAt(next === model.inspect ? '' : next, false);
  };
  map.onpointercancel = map.onlostpointercapture = () => {
    pointer = null;
  };
  // Local persistence and lesson imports
  function save() {
    try {
      localStorage.setItem(
        version,
        StudioSettings.serializeSettings(model, {
          epochUTC: epochText(),
          details: $('more').open,
          readout: $('dyn').open,
        }),
      );
    } catch {}
  }
  function restore(state) {
    pause();
    cancelTask();
    if (queued) {
      cancelAnimationFrame(queued);
      queued = 0;
    }
    beforeTLE = null;
    savedView = null;
    formKey = '';
    model = restoreSettings(state);
    showError('warn', model.warning);
    showError('tleerr');
    $('tle').value = model.linesTLE.join('\n');
    $('viewframe').options[1].textContent = sgp() ? '惯性 TEME' : '惯性 ECI';
    $('more').open = model.details;
    $('dyn').open = model.readout;
    refreshControls();
    fit();
    updateNet();
    draw();
  }
  $('more').querySelector('summary').onclick = () => setTimeout(save, 0);
  const imported = importLesson(location);
  let startup = imported?.state;
  if (imported) {
    const info = document.getElementById('imported');
    info.hidden = false;
    document.getElementById('home').href = imported.home;
    if (imported.design)
      info.textContent =
        '已带入设计篇的轨道层、地面站、历元和时刻。A、B、C 对应第 1、2、3 层。通信与算力角色采用实验室示例配置。';
  } else {
    try {
      startup = JSON.parse(localStorage.getItem(version));
    } catch {}
  }
  palette();
  restore(startup);
  lab = StudioExperiments.attach($, {
    model: () => model,
    numerical,
    stop() {
      sync();
      pause();
      cancelTask();
      routeSummary();
      draw();
    },
    apply(state) {
      restore(state);
      save();
      document.getElementById('imported').hidden = true;
      history.replaceState(null, '', location.pathname);
    },
    seek(t) {
      pause();
      cancelTask();
      model.t = t;
      updateNet();
      if (model.mission) focus();
      draw();
      save();
    },
    rebuild: () => rebuild(model.mission),
    redraw() {
      fit();
      draw();
    },
  });
  lab.update();
  $('zero').onclick = () => lab.seek(0);
  $('seconds').onfocus = () => lab.stop();
  $('seconds').onchange = () => {
    const input = $('seconds');
    if (!input.value || !input.validity.valid) {
      input.value = floor(model.t);
      return;
    }
    lab.seek(input.valueAsNumber);
  };
  $('seconds').onkeydown = (e) => {
    if (e.key === 'Escape') $('seconds').value = floor(model.t);
    if (e.key === 'Enter' || e.key === 'Escape') $('seconds').blur();
  };
  document.getElementById('defaults').onclick = () => {
    lab.go('edit');
    restore(null);
    save();
    document.getElementById('imported').hidden = true;
    history.replaceState(null, '', location.pathname);
  };
  const repaint = () => {
    if (!world.clientWidth) return;
    palette();
    fit();
    draw();
  };
  new ResizeObserver(repaint).observe(world);
  new MutationObserver(repaint).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style', 'data-theme'],
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && play !== 'idle') {
      pause();
      routeSummary();
      save();
    }
  });
})();
