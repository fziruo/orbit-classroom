/* Lessons 08–12 progressively reveal the same map, latitude profile and region tools. */
window.createAtlas = function (bindings) {
  'use strict';
  const { $, all, on, save, pick } = bindings;
  const C = Coverage,
    D = Design;
  const { names, num, cellName, bounds } = DesignReport;
  const presets = {
    east: ['东亚中纬', { south: 20, north: 50, west: 100, east: 140 }],
    north: ['北方高纬', { south: 60, north: 80, west: 100, east: 140 }],
    tropics: ['赤道附近', { south: -10, north: 10, west: 100, east: 140 }],
    world: ['全球', C.world],
    custom: ['自选范围', null],
  };
  const panel = $('atlas'),
    selector = $('region'),
    form = $('areaForm');
  const map = Heatmap.create($('heatmap'), selectCell);
  const lens = $('lens'),
    table = $('regionTable');
  const cache = new Map();
  let state,
    grid,
    frame,
    layer = -1,
    band = null,
    stats;
  const current = () => (state.n === 8 ? state.solo : state.plans[state.choice]);
  const source = () => (layer < 0 ? current() : [current()[layer]]);
  const area = () => state.opts.area || state.atlas.area || presets.east[1];
  const keyFor = (plan) => {
    const { el, epoch, hours, dt } = state.opts;
    return JSON.stringify([plan, el, epoch, hours, dt]);
  };
  function selectCell(k, highlight = null) {
    if (!grid) return;
    band = highlight;
    state.atlas.cell = k;
    readCell();
    save();
  }
  function readCell() {
    const { atlas, opts } = state;
    const k = atlas.cell ?? C.index(opts.lat, opts.lon);
    map.focus(k, band);
    $('cellName').textContent = cellName(k);
    $('cellReading').textContent =
      '时间覆盖率 ' + num(grid.coverage(k), 2) + '%　最长中断 ' + num(grid.longest(k), 2) + ' 分钟';
    if (lens.open && !lens.hidden) {
      const selected = table.querySelector('[data-cell="' + k + '"]');
      for (const b of table.querySelectorAll('button')) on(b, b === selected);
      $('lensValue').textContent = selected
        ? cellName(k) + '　' + $('cellReading').textContent
        : '点击格点查看时间覆盖率和最长中断。横向为经度，纵向为纬度。';
    }
    for (const b of $('bandRows').children) on(b, Number(b.dataset.start) === band?.[0]);
  }
  function latitudeProfile() {
    const host = $('bandRows');
    host.replaceChildren();
    for (let north = 90; north > -90; north -= 30) {
      const south = north - 30;
      const strip = { ...C.world, north, south };
      const { top, rows } = C.extent(strip);
      const mean = grid.summary(strip).mean;
      const b = document.createElement('button');
      b.dataset.start = top;
      const label =
        Math.min(Math.abs(north), Math.abs(south)) +
        '–' +
        Math.max(Math.abs(north), Math.abs(south)) +
        '°' +
        (north > 0 ? 'N' : 'S');
      b.innerHTML =
        '<span>' +
        label +
        '</span><i><i style="width:' +
        mean +
        '%"></i></i><b>' +
        num(mean, 1) +
        '%</b>';
      b.onclick = () => {
        const cell = state.atlas.cell ?? C.index(state.opts.lat, state.opts.lon);
        selectCell((top + Math.floor(rows / 2)) * C.width + (cell % C.width), [top, top + rows]);
      };
      host.append(b);
    }
  }
  function drawLens(legend) {
    if (!lens.open || lens.hidden) return;
    const box = C.extent(area()),
      metric = state.atlas.metric;
    const color = Heatmap.palette(legend);
    const cells = (y) =>
      Array.from(
        { length: box.cols },
        (_, x) => (box.top + y) * C.width + ((box.left + x) % C.width),
      );
    const header = cells(0).map(
      (k) => '<th scope="col">' + DesignReport.longitude(C.position(k).lon) + '</th>',
    );
    const rows = Array.from({ length: box.rows }, (_, y) => {
      const line = cells(y);
      const values = line.map((k) => {
        const v = grid[metric](k);
        const label = cellName(k) + ' ' + legend.title + ' ' + num(v, 2) + legend.unit;
        return (
          '<td><button data-cell="' +
          k +
          '" style="--color:' +
          color(v) +
          '" aria-label="' +
          label +
          '">' +
          num(v) +
          '</button></td>'
        );
      });
      return (
        '<tr><th scope="row">' +
        DesignReport.latitude(C.position(line[0]).lat) +
        '</th>' +
        values.join('') +
        '</tr>'
      );
    });
    table.innerHTML =
      '<caption>' +
      legend.title +
      '（' +
      legend.unit +
      '）</caption><thead><tr><th>纬度</th>' +
      header.join('') +
      '</tr></thead><tbody>' +
      rows.join('') +
      '</tbody>';
  }
  table.onclick = (e) => {
    if (e.target.dataset.cell) selectCell(Number(e.target.dataset.cell));
  };
  lens.ontoggle = () => {
    if (lens.open) paint();
  };
  function regionStats() {
    stats = grid.summary(area());
    const box = C.extent(area());
    lens.hidden = box.cols > 12 || box.rows > 12;
    $('areaTitle').textContent =
      (state.opts.area ? '任务海域' : selector.selectedOptions[0].text) +
      ' · ' +
      names[state.choice];
    $('areaCount').textContent = bounds(area()) + '　共 ' + stats.count + ' 个格点';
    $('areaMean').textContent = num(stats.mean, 2) + '%';
    $('areaMin').textContent = num(stats.minimum, 2) + '%';
    $('areaGap').textContent = num(stats.longest, 2) + ' 分钟';
    $('weakest').querySelector('small').textContent = '定位 ' + cellName(stats.weakest) + ' ↗';
    $('worstCell').querySelector('small').textContent = '定位 ' + cellName(stats.worst) + ' ↗';
    $('areaNote').textContent =
      '平均值按各格面积加权，和最低值相差约 ' +
      num(stats.mean - stats.minimum) +
      ' 个百分点。点击后两项可找到对应格点。若多处并列，图中只定位一处。';
  }
  function paint() {
    if (!grid || !panel.open) return;
    const { n, atlas, opts } = state;
    const legend = Heatmap.scale(atlas.metric, n === 8, opts.hours);
    $('unit').textContent = legend.title + '（' + legend.unit + '）';
    $('scaleBar').style.background = 'linear-gradient(to right,' + legend.colors.join(',') + ')';
    $('scaleTicks').innerHTML = legend.ticks.map((t) => '<span>' + t + '</span>').join('');
    $('heatmap').setAttribute(
      'aria-label',
      '全球' + legend.title + '热力图，点击或用方向键选取格点',
    );
    map.draw(
      grid,
      atlas.metric,
      legend,
      opts,
      n >= 11 && stats.count !== C.width * C.height ? area() : null,
    );
    if (n >= 11) drawLens(legend);
    readCell();
  }
  function display(result) {
    grid = result;
    $('mapWait').hidden = true;
    panel.setAttribute('aria-busy', 'false');
    if (state.n >= 10) latitudeProfile();
    if (state.n >= 11) regionStats();
    paint();
  }
  // Slice long, fine-step runs across animation frames. Never show the previous plan's numbers.
  function compute() {
    cancelAnimationFrame(frame);
    grid = null;
    if (!state || !panel.open) return;
    const plan = source(),
      key = keyFor(plan);
    if (cache.has(key)) return display(cache.get(key));
    const { opts } = state,
      result = new C.Grid(opts.dt);
    const model = D.prepare(plan, opts),
      samples = D.groundSamples(model);
    panel.setAttribute('aria-busy', 'true');
    $('mapWait').hidden = false;
    $('mapWait').textContent = '正在计算全球覆盖…';
    function batch() {
      const end = performance.now() + 10;
      while (!samples.next().done) {
        result.add(model.nodes);
        if (result.frames % 16 === 0 && performance.now() >= end) {
          $('mapWait').textContent =
            '正在计算全球覆盖　' + Math.floor((result.frames * opts.dt) / (opts.hours * 36)) + '%';
          frame = requestAnimationFrame(batch);
          return;
        }
      }
      if (cache.size >= 6) cache.delete(cache.keys().next().value);
      cache.set(key, result);
      display(result);
    }
    frame = requestAnimationFrame(batch);
  }
  function chooseArea(value) {
    state.atlas.area = value;
    $('extent').textContent = bounds(value);
    $('areaError').textContent = '';
    if (grid) {
      regionStats();
      paint();
    }
    save();
  }
  function showFields() {
    form.hidden = selector.value !== 'custom';
    if (!form.hidden)
      for (const key of Object.keys(C.world)) form.elements[key].value = area()[key];
    $('areaError').textContent = '';
  }
  for (const [id, [label]] of Object.entries(presets)) selector.add(new Option(label, id));
  selector.onchange = () => {
    showFields();
    if (presets[selector.value][1]) chooseArea(presets[selector.value][1]);
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const value = Object.fromEntries(
      Object.keys(C.world).map((k) => [k, form.elements[k].valueAsNumber]),
    );
    if (!C.valid(value)) {
      $('areaError').textContent = '南界须小于北界，东西界须不同。上次选区仍然有效。';
      return;
    }
    chooseArea(value);
  };
  for (const b of all('[data-metric]'))
    b.onclick = () => {
      state.atlas.metric = b.dataset.metric;
      for (const other of all('[data-metric]')) on(other, other === b);
      paint();
      save();
    };
  $('nearSite').onclick = () => {
    if (!grid) return;
    state.atlas.cell = null;
    band = null;
    readCell();
    save();
  };
  function locate(k) {
    selectCell(k);
    $('heatmap').focus({ preventScroll: true });
    $('heatmap').scrollIntoView({ block: 'center' });
  }
  $('weakest').onclick = () => locate(stats.weakest);
  $('worstCell').onclick = () => locate(stats.worst);
  function sources() {
    const host = $('atlasSource'),
      layers = state.n === 10 && current().length > 1;
    host.replaceChildren();
    const labels = layers ? ['合并', ...current().map((_, k) => '仅第 ' + (k + 1) + ' 层')] : names;
    host.hidden = state.n === 8;
    for (const [i, label] of labels.entries()) {
      const b = document.createElement('button');
      b.textContent = label;
      on(b, layers ? i - 1 === layer : i === state.choice);
      b.onclick = () => {
        if (!layers) return pick(i);
        layer = i - 1;
        show(state);
        save();
      };
      host.append(b);
    }
  }
  function show(next) {
    state = next;
    const { n, opts, atlas } = state;
    if (n !== 10 || current().length <= 1 || layer >= current().length) layer = -1;
    const label =
      n === 8 ? '单星' : names[state.choice] + (layer < 0 ? '' : ' · 仅第 ' + (layer + 1) + ' 层');
    $('atlasLabel').textContent = label + '　·　' + opts.hours + ' 小时　·　' + opts.dt + ' 秒一步';
    const lesson = DesignLessons.maps[opts.area ? 'challenge' : n];
    $('atlasTitle').textContent = lesson.title;
    $('atlasIntro').textContent =
      current().length === 1 && lesson.single ? lesson.single : lesson.intro;
    $('mapLesson').hidden = n >= 10;
    $('mapPrompt').textContent = lesson.prompt || '';
    $('bands').hidden = n < 10;
    $('areaStats').hidden = n < 11;
    $('toDecision').hidden = n !== 12;
    $('areaTools').hidden = n < 11 || !!opts.area;
    selector.value =
      Object.keys(presets).find((k) =>
        Object.keys(C.world).every((dir) => presets[k][1]?.[dir] === area()[dir]),
      ) || 'custom';
    $('extent').textContent = bounds(area());
    showFields();
    if ($('areaTools').hidden) form.hidden = true;
    $('mapMethod').textContent =
      '每格 ' +
      C.step +
      '° × ' +
      C.step +
      '°，只算中心点。颜色汇总整个窗口，播放不会改变统计。本站与附近格点可能有差异。';
    for (const b of all('[data-metric]')) on(b, b.dataset.metric === atlas.metric);
    sources();
    compute();
  }
  function reset(experiment, expand, sharedLayer) {
    band = null;
    lens.open = false;
    layer = Number.isInteger(sharedLayer) ? Math.max(-1, sharedLayer) : -1;
    panel.open = expand ?? (experiment.n === 10 || experiment.n === 11 || !!experiment.opts.area);
  }
  function reportRegion(plan) {
    if (!panel.open || state.opts.area) return;
    const saved = cache.get(keyFor(plan));
    if (saved) return saved.summary(area());
    const model = D.prepare(plan, state.opts),
      result = new C.Grid(state.opts.dt, area());
    for (const _ of D.groundSamples(model)) result.add(model.nodes);
    return result.summary(area());
  }
  $('openAtlas').onclick = () => {
    panel.open = true;
    panel.scrollIntoView({ block: 'start' });
    panel.querySelector('summary').focus({ preventScroll: true });
  };
  $('editOrbits').onclick = () => $('editor').scrollIntoView({ block: 'start' });
  $('toDecision').onclick = () => $('decision').scrollIntoView({ block: 'start' });
  panel.ontoggle = compute;
  new ResizeObserver(paint).observe($('heatmap'));
  window.addEventListener('earthready', paint);
  return { show, reset, reportRegion, view: () => ({ open: panel.open, layer }) };
};
