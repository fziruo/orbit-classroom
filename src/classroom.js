(() => {
  'use strict';
  const { initial, lessons, fields, glossary } = Course;
  const $ = (id) => document.getElementById(id);
  const paths = {
    book: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
    lab: 'M8 3h8M10 3v6L4 19q-1 2 1 2h14q2 0 1-2L14 9V3M8 14h8',
    library: 'M3 5v15h4V5zM10 5v15h3V5zM16 6l3-1 3 14-3 1z',
    git: 'M9 20c-5 1-4-3-6-3m13 5v-4a3 3 0 0 0-1-2.5c3-.4 6-1.4 6-6a5 5 0 0 0-1.4-3.6A5 5 0 0 0 19.5 2s-1.2-.4-4.1 1.4a13 13 0 0 0-6.8 0C5.7 1.6 4.5 2 4.5 2a5 5 0 0 0-.1 3.9A5 5 0 0 0 3 9.5c0 4.6 3 5.6 6 6A3 3 0 0 0 8 18v4',
    share:
      'M8.5 10.5l7-4m-7 7 7 4M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    down: 'M6 9l6 6 6-6',
    expand: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
    move: 'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m14-6 3 3-3 3m-10 4 3 3 3-3',
    focus: 'M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5m12-3a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    play: 'M6.5 4l13 8-13 8z',
    pause: 'M6 5h3v14H6zM15 5h3v14h-3z',
    restart: 'M5 5v14m14-14L8 12l11 7z',
    reset: 'M3 5v6h6M4 10a8.5 8.5 0 1 1 1 7',
    tune: 'M3 7h6m4 0h8M3 17h11m4 0h3M13 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    lamp: 'M9 18h6m-5 3h4m1-6c0-3 3-3 3-7a6 6 0 0 0-12 0c0 4 3 4 3 7z',
    back: 'M19 12H5m6-6-6 6 6 6',
    forward: 'M5 12h14m-6-6 6 6-6 6',
    open: 'M6 18 18 6M6 6h12v12',
    quiz: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
    close: 'M6 6l12 12M18 6 6 18',
    check: 'M5 12l5 5L20 7',
  };
  const icon = (name) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (['play', 'pause'].includes(name) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] +
    '"/></svg>';
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  $('share').setAttribute('aria-label', '分享实验');
  const canvas = $('space'),
    scene = new OrbitScene(canvas);
  const pad = (n) => String(n).padStart(2, '0');
  const dec = (v, d = 1) => String(Number(v.toFixed(d)));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sliderFill = (el) =>
    el.style.setProperty('--at', (100 * (+el.value - el.min)) / (el.max - el.min) + '%');
  const qs = new URLSearchParams(location.search);
  const saved = {},
    done = new Set();
  try {
    for (const i of JSON.parse(localStorage.getItem('orbit-passed-v1') || '[]'))
      if (lessons[i] && Number.isInteger(i)) done.add(i);
  } catch {}
  let idx = 0,
    lesson,
    l,
    b,
    t = 0,
    crossingEnd = null,
    running = false,
    frame,
    last = 0,
    drag = null,
    toast;
  function stop() {
    crossingEnd = null;
    running = false;
    cancelAnimationFrame(frame);
    $('play').innerHTML = icon('play');
    $('play').setAttribute('aria-label', '播放轨道运动');
  }
  function showToast(s) {
    clearTimeout(toast);
    $('toast').textContent = s;
    $('toast').hidden = false;
    toast = setTimeout(() => ($('toast').hidden = true), 2300);
  }
  function popup(title, html) {
    stop();
    $('mtitle').textContent = title;
    $('mbody').innerHTML = html;
    if (!$('modal').open) $('modal').showModal();
  }
  $('dismiss').onclick = () => $('modal').close();
  $('modal').onclick = (e) => {
    if (e.target === $('modal')) $('modal').close();
  };
  function dictionary(focus) {
    const label = fields[focus]?.[0];
    popup(
      '参数词典',
      glossary
        .map(
          ([term, desc, n], i) =>
            '<section class="entry" id="term' +
            i +
            '"><b>' +
            term +
            '</b><p>' +
            desc +
            '</p><button data-lesson="' +
            n +
            '">' +
            (n >= lessons.length
              ? '打开自由实验室'
              : '第 ' + (n + 1) + ' 课 · ' + lessons[n].name) +
            ' →</button></section>',
        )
        .join(''),
    );
    const index = glossary.findIndex(
      (item) =>
        item[0].includes(label?.replace('初始', '').replace('轨道倾角', '倾角')) ||
        (['s', 'p'].includes(focus) && item[2] === 5),
    );
    $('modal').scrollTop = 0;
    if (index >= 0) {
      const target = $('term' + index);
      target.style.background = '#f0f6ff';
      $('modal').scrollTop = target.offsetTop - 65;
    }
    for (const el of $('mbody').querySelectorAll('button'))
      el.onclick = () => {
        $('modal').close();
        const n = Number(el.dataset.lesson);
        if (n === lessons.length) location.href = 'studio/index.html';
        else openLesson(n);
      };
  }
  $('dictionary').onclick = () => dictionary();
  $('limits').onclick = () =>
    popup(
      '模型与数据来源',
      '<p>七课均采用球形地球与二体解析传播，取平均半径 6,371 km，引力参数 398,600.4418 km³/s。按真实比例正投影。卫星图标为便于识别已放大。光照用于突出立体形状，不表示真实昼夜。</p><p>课程用相对时间。地球起始朝向用于展示，不能据此预报过境、判断碰撞风险或制定飞行计划。自由实验室内可选 UTC 历元、J₂ 或 SGP4。</p><p><a href="https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/">Natural Earth II 地图</a> · <a href="https://science.nasa.gov/earth/earth-observatory/catalog-of-earth-satellite-orbits/">NASA 轨道入门</a> · <a href="https://help.agi.com/stk/Content/stk/tools-12.htm">Walker 定义</a></p>',
    );
  function parameters() {
    const p = new URLSearchParams({ lesson: idx + 1 });
    for (const k of lesson.fields) p.set(k, l[k]);
    if (lesson.family) p.set('kind', l.kind);
    p.set('t', Math.floor(t));
    p.set('view', scene.which);
    if (scene.which === 'custom') {
      p.set('yaw', dec(scene.yaw));
      p.set('lat', dec(scene.lat));
    }
    p.set('ref', Number($('reference').checked));
    p.set('rate', $('rate').value);
    return p;
  }
  function siteURL() {
    const url =
      location.protocol === 'file:'
        ? new URL('https://fziruo.github.io/orbit-classroom/')
        : new URL(location.href);
    url.search = parameters().toString();
    url.hash = '';
    return url.href;
  }
  $('share').onclick = async () => {
    stop();
    const url = siteURL();
    try {
      await navigator.clipboard.writeText(url);
      showToast('已复制当前实验链接');
    } catch {
      popup(
        '分享当前实验',
        '<p>此链接保留参数、观察视角和时间。</p><input aria-label="实验链接" readonly>',
      );
      const inp = $('mbody').querySelector('input');
      inp.value = url;
      inp.select();
    }
  };
  function remember() {
    saved[idx] = { l: { ...l }, t, view: scene.which, yaw: scene.yaw, lat: scene.lat };
    if (location.protocol !== 'file:') {
      try {
        history.replaceState(null, '', '?' + parameters());
      } catch {}
    }
    $('as-plan').hidden = idx < 5;
    $('as-plan').href =
      'design/index.html?' +
      new URLSearchParams({ ...l, from: 'course', t: Math.floor(t), lesson: 9 });
    $('transfer').href =
      'studio/index.html?' + new URLSearchParams({ ...l, t: Math.floor(t), from: idx + 1 });
  }
  $('transfer').addEventListener('click', remember);
  function setView(v) {
    scene.view(v, l, idx);
    $('view').value = v;
  }
  function redraw() {
    scene.draw(l, b, idx, t, $('reference').checked);
    const mins = Math.floor(t / 60);
    $('elapsed').textContent = pad(mins) + ':' + pad(Math.floor(t % 60));
    $('time').value = Math.floor(t);
    sliderFill($('time'));
  }
  const changed = () => Object.keys(b).some((key) => b[key] !== l[key]);
  function refresh() {
    for (const k of lesson.fields) {
      const range = $('slider-' + k),
        num = $('num-' + k);
      range.value = l[k];
      sliderFill(range);
      if (num.valueAsNumber !== l[k] || !num.value) num.value = l[k];
    }
    for (const s of $('knobs').querySelectorAll('[data-stop]'))
      s.setAttribute('aria-pressed', +s.dataset.stop === l[lesson.fields[0]]);
    for (const s of $('knobs').querySelectorAll('[data-kind]'))
      s.setAttribute('aria-pressed', s.dataset.kind === l.kind);
    const m = Orbit.metrics(l),
      origin = Orbit.metrics(b),
      base = lesson.metrics(b, origin);
    const diff = changed(),
      ref = $('reference').checked && diff;
    const metrics = lesson.metrics(l, m);
    $('metrics').innerHTML = metrics
      .map(([label, val, d, unit], j) => {
        const delta = val - base[j][1],
          gap = Number(delta.toFixed(d));
        return (
          '<div class="metric"><span>' +
          label +
          '</span><strong>' +
          dec(val, d) +
          '<small>' +
          unit +
          '</small></strong>' +
          (ref
            ? '<span class="diff">' +
              (gap === 0 ? '与初始相同' : '较初始 ' + (gap > 0 ? '+' : '') + gap + ' ' + unit) +
              '</span>'
            : '') +
          '</div>'
        );
      })
      .join('');
    $('notetitle').textContent = diff ? '观察结果' : '动手试试';
    $('observation').textContent = lesson
      .observe(l, m, origin)
      .replace('空心点表示同一时刻 F = 0 的星位。', ref ? '空心点表示同一时刻 F = 0 的星位。' : '');
    const setup = $('lessonSetup');
    setup.hidden = idx < 4;
    if (idx === 4)
      setup.innerHTML =
        '<b>升交点</b>　→ ω ' + l.w + '° →　<b>近地点</b>　→ ν₀ ' + l.u + '° →　<b>初始星位</b>';
    if (idx === 5)
      setup.textContent =
        l.p + ' 面 × 每面 ' + l.s + ' 颗 = ' + m.total + ' 颗。这里 T 表示总星数。';
    if (idx === 6)
      setup.textContent =
        '本课换用固定示例，4 面 × 每面 6 颗。只突出前两面，每步相位差为 360° ÷ 24 = 15°。';
    $('crossing').hidden = ![1, 2].includes(idx) || l.i === 0 || l.i === 180;
    const parts = [['#53ddff', idx === 6 ? '第 1 面' : idx === 5 ? '轨道面' : '卫星轨道']];
    if (idx <= 2) parts.push(['#ffbf6b', '赤道', true]);
    if (idx === 6) parts.push(['#ffbf6b', '第 2 面']);
    if (ref) parts.push(['#e2f2ff', '初始对照', true]);
    $('legend').innerHTML = parts
      .map(
        ([color, text, dash]) =>
          '<span style="--swatch:' +
          color +
          '" class="' +
          (dash ? 'dashed' : '') +
          '">' +
          text +
          '</span>',
      )
      .join('');
    $('time').max = Math.ceil(Math.max(m.period, origin.period));
    t = Math.min(t, +$('time').max);
    redraw();
    remember();
  }
  function clamped(k, x) {
    const [, , a, z, d] = fields[k];
    return Number(clamp(a + Math.round((x - a) / d) * d, a, z).toFixed(5));
  }
  function setParam(k, v) {
    stop();
    l[k] = clamped(k, v);
    // The true anomaly control describes the epoch, so always show that instant.
    if (idx === 4) t = 0;
    refresh();
  }
  function controls() {
    const container = $('knobs');
    container.innerHTML = lesson.family
      ? '<div class="family"><button data-kind="delta">Walker-Δ · 360°</button><button data-kind="star">Walker-Star · 180°</button></div>'
      : '';
    for (const k of lesson.fields) {
      const [label, symbol, low, high, step, unit] = fields[k],
        id = 'slider-' + k;
      const field = document.createElement('div');
      field.innerHTML =
        '<div class="row"><div class="field-name row"><label for="' +
        id +
        '">' +
        label +
        ' <em>' +
        symbol +
        '</em></label><button class="help" aria-label="了解' +
        label +
        '">' +
        icon('quiz') +
        '</button></div><label class="number"><input type="number" id="num-' +
        k +
        '" aria-label="' +
        label +
        '数值" min="' +
        low +
        '" max="' +
        high +
        '" step="' +
        step +
        '">' +
        unit +
        '</label></div>' +
        '<input type="range" id="' +
        id +
        '" min="' +
        low +
        '" max="' +
        high +
        '" step="' +
        step +
        '" aria-label="' +
        label +
        '">' +
        '<div class="limits"><span>' +
        low +
        unit +
        '</span><span>' +
        high +
        unit +
        '</span></div>' +
        (lesson.stops
          ? '<div class="stops">' +
            lesson.stops
              .map(
                (x) =>
                  '<button data-stop="' +
                  x +
                  '">' +
                  (k === 'f' ? 'F = ' : '') +
                  x +
                  (k === 'h' ? ' km' : unit) +
                  '</button>',
              )
              .join('') +
            '</div>'
          : '');
      container.append(field);
      field.querySelector('.help').onclick = () => dictionary(k);
      $(id).oninput = (e) => setParam(k, e.target.valueAsNumber);
      $('num-' + k).onchange = (e) => {
        const x = e.target.valueAsNumber;
        setParam(k, Number.isFinite(x) ? x : l[k]);
      };
      $('num-' + k).onkeydown = (e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      };
    }
    for (const el of container.querySelectorAll('[data-stop]'))
      el.onclick = () => setParam(lesson.fields[0], +el.dataset.stop);
    for (const el of container.querySelectorAll('[data-kind]'))
      el.onclick = () => {
        stop();
        l.kind = el.dataset.kind;
        refresh();
      };
    $('initial').textContent =
      (lesson.family ? 'Δ · ' : '') +
      lesson.fields.map((k) => fields[k][1] + ' = ' + b[k] + fields[k][5]).join(' · ');
  }
  function progress() {
    $('progress').textContent = '基础篇已答对 ' + done.size + ' / 7';
    for (const [n, el] of [...$('lessons').children].entries()) {
      el.classList.toggle('solved', done.has(n));
      el.setAttribute('aria-current', idx === n ? 'step' : 'false');
      el.firstChild.innerHTML = done.has(n) && idx !== n ? icon('check') : pad(n + 1);
    }
  }
  function quiz() {
    const [question, answers, correct, explain] = lesson.quiz;
    $('quizprompt').textContent = question;
    $('explain').hidden = true;
    $('quizNext').hidden = true;
    $('quizNext').textContent =
      idx < 6 ? '下一课 · ' + lessons[idx + 1].name + ' →' : '第 08 课 · 星地覆盖 →';
    $('answers').replaceChildren();
    for (const [j, text] of answers.entries()) {
      const el = document.createElement('button');
      el.textContent = text;
      el.onclick = () => {
        for (const button of $('answers').children) button.className = '';
        const ok = j === correct;
        el.className = ok ? 'correct' : 'wrong';
        if (ok) {
          done.add(idx);
          try {
            localStorage.setItem('orbit-passed-v1', JSON.stringify([...done]));
          } catch {}
          progress();
        }
        $('explain').hidden = false;
        $('quizNext').hidden = false;
        $('explain').textContent = (ok ? '答对了。' : '再想一想。') + explain;
      };
      $('answers').append(el);
    }
  }
  function openLesson(n, init = false, reset = false) {
    stop();
    idx = n;
    lesson = lessons[n];
    b = { ...initial, ...lesson.base };
    const stored = reset ? null : saved[n];
    l = { ...b, ...stored?.l };
    t = stored?.t || 0;
    let view = stored?.view || lesson.view || 'tilt';
    if (init) {
      for (const k of lesson.fields)
        if (qs.has(k) && Number.isFinite(+qs.get(k))) l[k] = clamped(k, +qs.get(k));
      if (lesson.family && qs.get('kind') === 'star') l.kind = 'star';
      if (['tilt', 'side', 'north', 'face', 'custom'].includes(qs.get('view')))
        view = qs.get('view');
      if (['1', '30', '120', '300', '600'].includes(qs.get('rate')))
        $('rate').value = qs.get('rate');
      $('reference').checked = qs.get('ref') !== '0';
      t = clamp(Number(qs.get('t')) || 0, 0, 86400);
    }
    if (reset) $('reference').checked = true;
    setView(view);
    if (view === 'custom') {
      scene.yaw = stored?.yaw ?? clamp(+qs.get('yaw') || 0, -360, 360);
      scene.lat = stored?.lat ?? clamp(+qs.get('lat') || 0, -90, 90);
    }
    $('eyebrow').textContent = '轨道基础篇　·　' + pad(idx + 1) + ' / 12　·　' + lesson.name;
    $('question').textContent = lesson.question;
    document.title = lesson.name + ' · 轨道教室';
    $('concept').textContent = lesson.concept;
    $('meaning').innerHTML =
      '<p>' +
      lesson.text[0] +
      '</p><code>' +
      lesson.formula +
      '</code><p>' +
      lesson.text[1] +
      '</p>';
    $('theory').open = false;
    $('previous').disabled = idx === 0;
    $('next').querySelector('span').textContent = idx === 6 ? '08 星地覆盖' : '下一课';

    controls();
    quiz();
    progress();
    refresh();
    const menu = $('lessons'),
      sel = menu.children[idx];
    if (!init && !reset) {
      $('question').focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    menu.scrollLeft = sel.offsetLeft - menu.offsetLeft - (menu.clientWidth - sel.offsetWidth) / 2;
  }
  lessons.forEach((item, n) => {
    const btn = document.createElement('button');
    btn.innerHTML = '<b>' + pad(n + 1) + '</b>' + item.name;
    btn.onclick = () => openLesson(n);
    $('lessons').append(btn);
  });
  $('next').onclick = () => {
    if (idx < 6) openLesson(idx + 1);
    else {
      remember();
      location.href = 'design/index.html?lesson=8';
    }
  };
  $('goLearn').onclick = () => {
    stop();
    $('theory').open = true;
    $('theory').querySelector('summary').focus({ preventScroll: true });
    $('theory').scrollIntoView({ block: 'start' });
  };
  $('quizNext').onclick = () => $('next').click();
  $('previous').onclick = () => openLesson(idx - 1);
  $('reference').onchange = refresh;
  $('reset').onclick = () => openLesson(idx, false, true);
  $('view').onchange = () => {
    setView($('view').value);
    redraw();
    remember();
  };
  $('camera').onclick = () => {
    setView(lesson.view || 'tilt');
    redraw();
    remember();
  };
  $('time').oninput = () => {
    stop();
    t = $('time').valueAsNumber;
    redraw();
    remember();
  };
  $('zero').onclick = () => {
    stop();
    t = 0;
    redraw();
    remember();
  };
  $('rate').onchange = remember;
  function animate(now) {
    if (!running) return;
    if (now - last >= 24) {
      t += (Math.min(150, now - last) * Number($('rate').value)) / 1000;
      last = now;
      const until = crossingEnd ?? +$('time').max;
      if (t >= until) {
        t = until;
        stop();
        remember();
      }
      redraw();
    }
    if (running) frame = requestAnimationFrame(animate);
  }
  $('play').onclick = () => {
    if (running) {
      stop();
      remember();
      return;
    }
    if (t >= +$('time').max) t = 0;
    $('play').innerHTML = icon('pause');
    $('play').setAttribute('aria-label', '暂停轨道运动');
    running = true;
    last = performance.now();
    frame = requestAnimationFrame(animate);
  };
  $('crossing').onclick = () => {
    stop();
    // In these two circular lessons u is measured from the ascending node.
    const nodeTime = Orbit.metrics(l).period * (1 - l.u / 360);
    t = nodeTime - 120;
    if (idx === 1) setView('side');
    else free(l.o, 0);
    $('rate').value = '30';
    redraw();
    remember();
    $('viewport').scrollIntoView({ block: 'center' });
    crossingEnd = nodeTime + 120;
    $('play').click();
  };
  function free(yaw, lat) {
    scene.yaw = Orbit.wrap(yaw + 180) - 180;
    scene.lat = clamp(lat, -90, 90);
    setView('custom');
    redraw();
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, scene.yaw, scene.lat];
    scene.drag = true;
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const scale = 170 / Math.min(canvas.clientWidth, canvas.clientHeight);
    free(drag[2] - (e.clientX - drag[0]) * scale, drag[3] + (e.clientY - drag[1]) * scale);
  };
  canvas.onlostpointercapture = canvas.onpointercancel = () => {
    drag = null;
    scene.drag = false;
    redraw();
    remember();
  };
  canvas.onkeydown = (e) => {
    const dir = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[
      e.key
    ];
    if (dir) {
      e.preventDefault();
      free(scene.yaw + dir[0], scene.lat + dir[1]);
      remember();
    }
    if (e.code === 'Space') {
      e.preventDefault();
      $('play').click();
    }
  };
  $('expand').onclick = () => {
    const full = $('viewport').classList.toggle('large');
    $('expand').innerHTML = icon(full ? 'close' : 'expand');
    $('expand').setAttribute('aria-label', full ? '退出放大视图' : '放大视图');
    $('expand').title = $('expand').getAttribute('aria-label');
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('viewport').classList.contains('large')) $('expand').click();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      remember();
    }
  });
  openLesson(clamp(Math.trunc(+qs.get('lesson') || 1), 1, 7) - 1, true);
  new ResizeObserver(redraw).observe(canvas);
  window.addEventListener('earthready', redraw);
})();
