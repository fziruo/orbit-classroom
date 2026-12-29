/* Satellite, route and reference-frame readouts for a single lab. */
window.createStudioInspector = function ($, numerical) {
  'use strict';
  const { R, rad, mu, kepler, wrapSigned: wrap } = Orbit;
  const { relativeState, cartesian, zrot, minus, dtJ, tleState, example } = StudioPropagation;
  const { abs, round, hypot } = Math;
  const finite = Number.isFinite;
  const km = (d) => round(d).toLocaleString('en-US') + ' km';
  const ms = (v) => v.toFixed(1) + ' ms';

  const span = (s, cls = '') => {
    const el = document.createElement('span');
    el.className = cls;
    el.textContent = s;
    return el;
  };
  const decimals = (v, n = 3) => String(Number(v.toFixed(n)));

  const names = ['通信层 A', '计算层 B', '混合层 C'],
    symbols = ['os-c', 'os-b', 'os-m'];

  const equator = (l) => l.i === 0 || l.i === 180;

  function updateChoice(model, net) {
    if (!model.mesh) {
      model.inspect = '';
      $('inspector').hidden = true;
      return;
    }
    const el = $('view'),
      key = model.cfg.map((l, i) => (model.layers[i] ? l.p + '/' + l.s : 'off')).join(',');
    if (el.dataset.key !== key) {
      for (const g of el.querySelectorAll('optgroup')) g.remove();
      for (const k of [0, 1, 2]) {
        if (!model.layers[k]) continue;
        const g = document.createElement('optgroup');
        g.label = names[k] + ' 的邻星';
        for (const u of net.pos)
          if (u.layer === k) g.append(new Option(u.tag + ' 的邻星', 'node:' + u.tag));
        el.append(g);
      }
      el.dataset.key = key;
    }
    if (!net.ids.has(model.inspect)) model.inspect = '';
    const val = model.inspect ? 'node:' + model.inspect : model.viz;
    if (el.value !== val) el.value = val;
    $('inspector').hidden = !model.inspect;
    if (!model.inspect) return;
    const id = net.ids.get(model.inspect),
      u = net.pos[id],
      list = [[], [], []];
    for (const e of net.graph[id]) list[e.kind].push(net.pos[e.i === id ? e.j : e.i].tag);
    $('selname').textContent = model.inspect + '  ·  ' + km(u.r - R);
    $('neighbors').textContent =
      list
        .map((v, k) => (v.length ? ['同面 ', '邻面 ', '跨层 '][k] + v.join('、') : ''))
        .filter(Boolean)
        .join('　') || '当前没有相连的邻星';
    $('pin').hidden = !model.mission || !finite(u.calc);
    $('pin').textContent = model.goal === model.inspect ? '改为自动选星' : '指定为计算目标';
  }
  function routeSummary(model, net, stage, play) {
    if (!model.mission) return;
    const { end, start, steps, path, pos, ways, failure, total, forward, upload, ret } = net;
    const fail = end < 0,
      active = steps[stage],
      back = active?.kind === 'back' || active?.kind === 'down' || stage >= steps.length;
    const view = fail ? [-1, ...(start < 0 ? [] : [start])] : [-1, ...path];
    const line = $('trace'),
      message = $('step');
    line.replaceChildren();
    for (let j = 0; j < view.length; j++) {
      const i = view[j],
        tag = net.node(i).tag;
      const on = active && (active.from === i || active.to === i);
      if (j) {
        const lit =
          on &&
          active.from !== active.to &&
          (active.from === view[j - 1] || active.to === view[j - 1]);
        line.append(span(back && !fail ? '←' : '→', lit ? 'os-lit' : 'os-arrow'));
      }
      const node = span(tag, on ? 'os-lit' : '');
      if (i >= 0) {
        const symbol = document.createElement('i');
        symbol.className = symbols[pos[i].layer];
        node.prepend(symbol);
      } else node.prepend(document.createTextNode('◆ '));
      line.append(node);
    }
    $('result').textContent = fail
      ? '无法送达'
      : '单程星间 ' + ways.length + ' 跳 · 往返 ' + ms(total);
    $('result').classList.toggle('text-destructive', fail);
    $('play').disabled = fail;
    $('prev').disabled = fail || stage < 0;
    $('next').disabled = fail || stage >= steps.length;
    $('play').textContent =
      play === 'task'
        ? '暂停任务'
        : stage < 0 || fail
          ? '播放任务'
          : !active
            ? '重播任务'
            : '继续播放';
    $('parts').replaceChildren();
    message.replaceChildren();
    if (fail) {
      message.append(span(failure, 'text-destructive'));
      if (start >= 0)
        $('parts').append(span('已接入 ' + pos[start].tag + ' · 星地斜距 ' + km(net.slant)));
      return;
    }
    const stat = document.createElement('strong');
    if (active) {
      stat.textContent = stage + 1 + ' / ' + steps.length + '  ' + active.name;
      const target =
        active.kind === 'calc'
          ? net.node(active.to).tag
          : net.node(active.from).tag + ' → ' + net.node(active.to).tag;
      message.append(
        stat,
        span(target),
        span((active.d ? km(active.d) + ' · ' : '') + ms(active.dt)),
        span('本段结束 ' + ms(active.elapsed + active.dt), 'text-small text-muted'),
      );
    } else if (stage >= steps.length) {
      stat.textContent = '结果已回到地面站';
      message.append(stat, span('执行星 ' + pos[end].tag), span('返回 1 kB'));
    } else {
      message.append(
        span('请求 ' + model.opt.size + ' kB · 返回 1 kB'),
        span('接入仰角 ' + net.maxEl.toFixed(1) + '°'),
        span('分段慢放 · 共 ' + steps.length + ' 段', 'text-small text-muted'),
      );
    }
    for (const v of [
      '上行 ' + ms(upload),
      '星间转发 ' + ms(forward),
      '计算 ' + ms(pos[end].calc),
      '全部回传 ' + ms(ret),
    ])
      $('parts').append(span(v));
  }
  function setChoices(select, options, code, label = '') {
    if (select.dataset.ver === code) return;
    select.replaceChildren(
      ...(label ? [new Option(label, 'auto')] : []),
      ...options.map((u) => new Option(u.tag, u.tag)),
    );
    select.dataset.ver = code;
  }
  function readout(model, net, ref) {
    if (!net) return;
    const { ids, pos } = net,
      sgp = model.prop === 'sgp',
      pick = $('probe');
    if (!ref) {
      pick.replaceChildren();
      pick.dataset.ver = '';
      $('triples').replaceChildren();
      for (const id of ['abs', 'ref', 'deviation', 'method']) $(id).textContent = '';
      return;
    }
    if (!$('dyn').open) return;
    const code = pos.map((u) => u.tag).join('|');
    setChoices(pick, pos, code);
    if (!ids.has(model.probe))
      model.probe = pos.find((u) => u.layer !== ref.layer)?.tag || pos[1]?.tag || ref.tag;
    if (pick.value !== model.probe) pick.value = model.probe;
    const nd = pos[ids.get(model.probe)];
    const { position: rel, velocity: out } = relativeState(ref, nd, model.prop);
    const sv = cartesian([...nd.ri, ...nd.vi], sgp ? 398600.8 : mu);
    $('abs').replaceChildren(
      ...[
        '高度 ' + decimals(nd.r - R, 2) + ' km',
        '惯性速率 ' + hypot(...nd.vi).toFixed(4) + ' km/s',
        'i ' + decimals(sv.i, 4) + '°',
        'e ' + sv.e.toFixed(6),
        ...(equator(sv) ? [] : ['Ω ' + decimals(sv.o, 4) + '°']),
      ].map((x) => span(x)),
    );
    $('ref').textContent =
      'RTN 原点 ' + ref.tag + ' · 径向 / 横向 / 法向 · 相距 ' + decimals(hypot(...rel), 3) + ' km';
    const states = [
      [sgp ? 'TEME' : 'ECI', nd.ri, nd.vi],
      [sgp ? '近似地固' : 'ECEF', nd.rf, nd.vf],
      ['相对 RTN', rel, out],
    ];
    const tbody = $('triples');
    while (tbody.children.length < states.length) {
      const tr = tbody.insertRow();
      for (let k = 0; k < 3; k++) tr.insertCell();
    }
    for (let k = 0; k < states.length; k++) {
      const row = tbody.children[k],
        vs = states[k];
      for (let j = 0; j < 3; j++) {
        const str =
          j === 0
            ? vs[j]
            : vs[j]
                .map((x) =>
                  abs(x) < (j === 1 ? 0.000005 : 0.00000005) ? '0' : x.toFixed(j === 1 ? 5 : 7),
                )
                .join('，');
        if (row.cells[j].textContent !== str) row.cells[j].textContent = str;
      }
    }
    const desc = $('deviation');
    if (!sgp) {
      const l = model.cfg[nd.layer];
      const simple =
        model.prop === 'kepler' ? [...nd.ri, ...nd.vi] : kepler(l, nd.theta, nd.M, model.t);
      const pert =
        model.prop === 'j2' ? [...nd.ri, ...nd.vi] : numerical(l, nd.theta, nd.M, model.t, nd.tag);
      const dist = hypot(...minus(pert, simple)),
        spd = hypot(...minus(pert.slice(3), simple.slice(3)));
      desc.replaceChildren(
        span('同历元初值 · J₂ 与二体之差'),
        span('位置 ' + dist.toFixed(3) + ' km'),
        span('速度 ' + (spd * 1000).toFixed(3) + ' m/s'),
      );
      if (!equator(l))
        desc.append(span('ΔΩ ' + wrap(cartesian(pert).o - nd.theta / rad).toFixed(4) + '°'));
      const [x, y, z] = zrot(model.prop === 'kepler' ? pert : simple, -net.gm);

      $('method').textContent =
        '理想惯性系 · GMST 近似地转 · UTC ≈ UT1 · J₂ 四阶 RK，步长 ' +
        dtJ +
        ' s · 未计阻力、日月引力';
      return { x, y, z, r: hypot(x, y, z) };
    } else {
      const q = tleState(model.tle.rec, 0);
      if (model.tle.parts.join() === example.join()) {
        const test = [
          3988.31022699, 5498.96657235, 0.90055879, -3.290032738, 2.35765282, 6.496623475,
        ];
        desc.textContent =
          'Vallado 06251 历元检验 · 位置差 ' + (1000 * hypot(...minus(q, test))).toFixed(5) + ' m';
      } else desc.textContent = 'TLE 历元 ' + new Date(model.tle.epoch).toISOString();
      $('method').textContent = 'TEME 经 GMST 旋转至近似地固系 · UTC ≈ UT1 · 忽略极移';
    }
  }

  return {
    span,
    decimals,
    km,
    ms,
    names,
    symbols,
    equator,
    updateChoice,
    routeSummary,
    readout,
    setChoices,
  };
};
