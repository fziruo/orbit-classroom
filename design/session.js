/* Learner state and v1 link format. Only the page controller reads browser storage. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const D = isNode ? require('../src/evaluation.js') : root.Design;
  const C = isNode ? require('../src/coverage.js') : root.Coverage;
  const storageKey = 'orbit-design-v1';
  const keyFor = (challenge) => (challenge ? 'orbit-challenge-v1' : storageKey);
  const isChallenge = (params) => params.get('lesson') === '12' && params.get('challenge') === '1';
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
  const sampleNet = () => [D.shell(6, 8, { h: 900 })];
  const defaultPlan = (n) => (n === 10 ? [D.shell(), D.extra()] : [D.shell()]);
  const bounded = (x, a, b, f) => (Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : f);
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
  function readShare(hash) {
    if (!hash || hash.length >= 8000) return null;
    try {
      const data = JSON.parse(decodeURIComponent(hash.slice(1)));
      return data?.v === 1 ? data : null;
    } catch {
      return null;
    }
  }
  // Share links restore a specific view. Local progress carries the learner's plan only.
  function restore(params, shared, saved) {
    const n = bounded(Number(params.get('lesson')) | 0, 8, 12, 8);
    const challenge = isChallenge(params);
    const opts = { ...D.conditions },
      plans = D.examples();
    let solo = D.single(),
      choice = 3,
      layer = 0,
      t = 0;
    const data = shared || saved;
    const valid = data?.v === 1;
    let origin = valid ? (shared ? '从分享链接载入' : '从本机继续') : '';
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
      if (shared && data.stage === n) {
        t = bounded(data.t, 0, opts.hours * 3600, 0);
        if (n !== 8) choice = bounded(data.choice | 0, 0, 3, 3);
        layer = bounded(data.layer | 0, 0, (n === 8 ? solo : plans[choice]).length - 1, 0);
      }
    }
    if (challenge) {
      // The task sheet stays fixed even when importing an edited link.
      Object.assign(opts, D.challenge);
      t = Math.min(t, opts.hours * 3600);
    } else if (params.get('from') === 'course' && !shared) {
      origin = '从基础篇带入构型';
      const l = {};
      for (const k of keys) if (params.has(k)) l[k] = Number(params.get(k));
      l.kind = params.get('kind');
      plans[3] = [cleanLayer(l)];
      choice = 3;
      layer = 0;
      t = bounded(Number(params.get('t')), 0, opts.hours * 3600, 0);
    }
    const map = valid && data.stage === n ? data.map : null;
    const area = C.valid(map?.area) ? map.area : null;
    const atlas = {
      area:
        opts.area ||
        (area && { south: area.south, north: area.north, west: area.west, east: area.east }),
      metric: map?.metric === 'longest' ? 'longest' : 'coverage',
      cell:
        Number.isInteger(map?.cell) && map.cell >= 0 && map.cell < C.width * C.height
          ? map.cell
          : null,
    };
    return { n, opts, plans, solo, choice, layer, t, origin, atlas };
  }
  function snapshot({ n, opts, plans, solo, choice, layer, t, atlas }) {
    return {
      v: 1,
      stage: n,
      p: plans[3],
      single: solo[0],
      c: opts,
      choice,
      layer,
      t: Math.floor(t),
      map: atlas,
    };
  }
  function share(data, stage = data.stage, idx = data.choice) {
    const url = new URL('https://fziruo.github.io/orbit-classroom/design/');
    url.searchParams.set('lesson', stage);
    if (data.c?.area && stage === 12) url.searchParams.set('challenge', '1');
    if (data.map?.open) url.searchParams.set('map', '1');
    url.hash = encodeURIComponent(JSON.stringify({ ...data, stage, choice: idx }));
    return url.href;
  }
  function studioLink(layers, { n, opts, t }) {
    const data = {
      layers,
      epoch: opts.epoch,
      t: Math.floor(t),
      cross: opts.cross,
      opts: { lat: opts.lat, lon: opts.lon, cut: opts.el, reach: opts.reach },
      challenge: !!opts.area,
      n,
    };
    return '../studio/index.html?from=design#' + encodeURIComponent(JSON.stringify(data));
  }
  const api = {
    storageKey,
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
  };
  if (isNode) module.exports = api;
  else root.DesignSession = api;
})(globalThis);
