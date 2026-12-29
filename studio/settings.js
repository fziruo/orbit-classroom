/* Lab controls, storage format and constrained imports from both course pages. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const Orbit = isNode ? require('../src/mechanics.js') : root.Orbit;
  const StudioPropagation = isNode ? require('./propagation.js') : root.StudioPropagation;
  const StudioNetwork = isNode ? require('./network.js') : root.StudioNetwork;
  const { R, rad, wrap, gmst } = Orbit;
  const { spin } = StudioNetwork;
  const { orbitCopy, example, parseTLE } = StudioPropagation;
  const { round, min, max } = Math;
  const finite = Number.isFinite;
  const clip = (x, a, b) => min(b, max(a, x));
  const other = {
    lat: ['站点纬度', -90, 90, 0.1, '°', 35],
    lon: ['站点经度', -180, 180, 0.1, '°', 110],
    cut: ['最低仰角', 0, 70, 1, '°', 25],
    reach: ['星间距离上限', 500, 15000, 50, ' km', 6500],
    up: ['地面净上行', 5, 60, 0.5, ' Mbit/s', 21],
    size: ['请求数据量', 10, 1500, 10, ' kB', 440],
    isl: ['星间净速率', 25, 2000, 1, ' Mbit/s', 313],
  };
  const base = [
    {
      h: 1225,
      i: 49.5,
      p: 14,
      s: 12,
      f: 3,
      o: 0,
      u: 0,
      e: 0,
      w: 0,
      kind: 'delta',
      qty: 14,
      count: 1,
      latency: 48,
    },
    {
      h: 300,
      i: 68.5,
      p: 6,
      s: 8,
      f: 1,
      o: 18,
      u: 0,
      e: 0,
      w: 0,
      kind: 'delta',
      qty: 24,
      count: 2,
      latency: 36,
    },
    {
      h: 760,
      i: 86.5,
      p: 6,
      s: 12,
      f: 1,
      o: 9,
      u: 15,
      e: 0,
      w: 0,
      kind: 'star',
      qty: 12,
      count: 1,
      latency: 60,
    },
  ];
  const fields = {
    h: ['高度 H', 250, 3000, 1, ' km'],
    i: ['倾角 i', 0, 180, 0.1, '°'],
    p: ['轨道面 P', 1, 24, 1, ''],
    s: ['每面星数 S', 1, 24, 1, ''],
    f: ['相位因子 F', 0, 23, 1, ''],
    o: ['升交点赤经 Ω₀', 0, 359.9, 0.1, '°'],
    u: ['纬度幅角 u₀', 0, 359.9, 0.1, '°'],
    e: ['偏心率 e', 0, 0.3, 0.001, ''],
    w: ['近地点幅角 ω', 0, 359.9, 0.1, '°'],
    spread: ['赤经跨度', 0, 360, 0.1, '°'],
    phase: ['相位步长', -180, 180, 0.1, '°'],
    qty: ['装板卫星数', 1, 576, 1, ' 颗'],
    count: ['每星板数', 1, 4, 1, ' 块'],
    unit: ['本星板数', 0, 4, 1, ' 块'],
    latency: ['单板计算耗时', 1, 300, 1, ' ms'],
    dx: ['赤经偏置', -180, 180, 0.1, '°'],
    du: ['相位偏置', -180, 180, 0.1, '°'],
  };
  const version = 'orbit-studio-1';
  const numeric = (x, a, b, f) => (finite(x) ? clip(x, a, b) : f);
  const oneOf = (x, list, f) => (list.includes(x) ? x : f);
  const textValue = (x) => (typeof x === 'string' && x.length < 30 ? x : '');
  function validLayer(defaults, src) {
    const d = { ...defaults, policy: 'auto', spread: 360, phase: 0, offset: {}, configured: false };
    if (!src || typeof src !== 'object') return d;
    for (const k of Object.keys(d)) {
      if (!fields[k]) continue;
      d[k] = numeric(src[k], fields[k][1], ['w', 'u', 'o'].includes(k) ? 360 : fields[k][2], d[k]);
      if (['p', 's', 'f', 'qty', 'count'].includes(k)) d[k] = round(d[k]);
    }
    d.kind = oneOf(src.kind, ['delta', 'star', 'free'], d.kind);
    d.policy = oneOf(src.policy, ['auto', 'none', 'cluster', 'scatter', 'every', 'manual'], 'auto');
    if (typeof src.units === 'string' && /^[0-4]{576}$/.test(src.units)) d.units = src.units;
    else if (d.policy === 'manual') d.units = '0'.repeat(576);
    d.configured = src.configured === true;
    d.f = min(d.f, d.p - 1);
    d.qty = min(d.qty, d.p * d.s);
    d.e = min(d.e, (d.h - 200) / (d.h + R));
    for (let i = 1; i < 24; i++)
      if (Array.isArray(src.offset?.[i]))
        d.offset[i] = [0, 1].map((k) => numeric(src.offset[i][k], -180, 180, 0));
    return orbitCopy(d);
  }
  // Persisted model and display preferences are validated before they enter the UI.
  function restoreSettings(state) {
    const valid = state?.modelContent?.version === version,
      m = valid ? state.modelContent : {},
      v = (valid && state.privateContent) || {};
    const bool = (x, d = false) => (typeof x === 'boolean' ? x : d);
    const cfg = base.map((l, i) => validLayer(l, m.cfg?.[i]));
    const layers = cfg.map((_, i) => bool(m.layers?.[i], i === 0));
    const opt = Object.fromEntries(
      Object.entries(other).map(([k, d]) => [k, numeric(m.opt?.[k], d[1], d[2], d[5])]),
    );
    const elements = bool(m.elements);
    const cards = !elements && bool(m.cards);
    const seed = bool(m.seed, true);
    const epoch = numeric(
      m.epoch,
      Date.UTC(1957, 0, 1),
      Date.UTC(2099, 11, 31, 23, 59, 59),
      Date.UTC(2027, 0, 1, 13),
    );
    let t = numeric(m.t, 0, 86400, 0);
    let edit = oneOf(m.edit, [0, 1, 2], 0);
    if (!layers[edit]) edit = max(0, layers.indexOf(true));
    const plane = round(numeric(v.plane, 1, max(1, cfg[edit].p - 1), 1));
    const one = round(numeric(v.one, 0, 575, 0));
    let prop = oneOf(m.prop, ['kepler', 'j2', 'sgp'], 'kepler');
    let linesTLE =
      Array.isArray(v.linesTLE) &&
      v.linesTLE.length === 2 &&
      v.linesTLE.every((s) => typeof s === 'string' && s.length === 69)
        ? v.linesTLE
        : example.slice();
    let tle = null,
      warning = '';
    if (prop === 'sgp') {
      try {
        tle = parseTLE(linesTLE.join('\n'));
      } catch (e) {
        prop = 'kepler';
        t = 0;
        linesTLE = example.slice();
        warning = e.message;
      }
    }
    const any = prop === 'sgp' || layers.some(Boolean);
    const solo = StudioNetwork.singleSatellite({ prop, elements, seed });
    const mesh = any && !solo && bool(m.mesh);
    const mission = any && !solo && bool(m.mission);
    const rings = bool(v.rings, true);
    const dots = !rings || bool(v.dots, true);
    const along = bool(m.along, true);
    const side = bool(m.side, true);
    const cross = bool(m.cross, true);
    const format = oneOf(m.format, ['kep', 'rv', 'mee'], 'kep');
    const access = oneOf(m.access, ['auto', '0', '1', '2', 'all'], 'auto');
    const goal = textValue(m.goal) || 'auto';
    const inspect = textValue(v.inspect);
    const probe = textValue(m.probe);
    const viz = oneOf(v.viz, ['all', 'near', 'between', 'internal'], 'all');
    const viewframe = oneOf(m.viewframe, ['fixed', 'inertial', 'rtn'], 'fixed');
    const boost = bool(v.boost);
    const zoom = mission && bool(v.zoom);
    const faceOn = any && bool(v.faceOn);
    const compare = bool(v.compare);
    const az = numeric(v.az, -180, 180, 82);
    const tilt = numeric(v.tilt, -90, 90, 24);
    return {
      cfg,
      layers,
      opt,
      elements,
      cards,
      seed,
      epoch,
      t,
      edit,
      plane,
      one,
      prop,
      linesTLE,
      mesh,
      mission,
      rings,
      dots,
      along,
      side,
      cross,
      format,
      access,
      goal,
      inspect,
      probe,
      viz,
      viewframe,
      boost,
      zoom,
      faceOn,
      compare,
      az,
      tilt,
      tle,
      warning,
      details: bool(v.details),
      readout: bool(v.readout),
    };
  }
  // Lesson links deliberately transport a subset of fields, never private TLE data.
  function importLesson({ search, hash }) {
    const params = new URLSearchParams(search);
    const opened = Number(params.get('from'));
    if (params.get('from') === 'design') {
      try {
        const d = JSON.parse(decodeURIComponent(hash.slice(1)));
        if (Array.isArray(d.layers) && d.layers.length >= 1 && d.layers.length <= 3) {
          const keys = ['h', 'i', 'p', 's', 'f', 'kind', 'o', 'u'];
          const cfgIn = d.layers.map((l) => ({
            ...Object.fromEntries(keys.map((k) => [k, l[k]])),
            e: 0,
            w: 0,
          }));
          const state = {
            modelContent: {
              version,
              cfg: cfgIn,
              layers: [true, cfgIn.length >= 2, cfgIn.length === 3],
              epoch: d.epoch,
              t: d.t,
              opt: d.opts,
              cross: d.cross !== false,
            },
            privateContent: {},
          };
          return {
            state,
            design: true,
            home:
              '../design/index.html?lesson=' +
              numeric(d.n, 8, 12, 12) +
              (d.n === 12 && d.challenge === true ? '&challenge=1' : ''),
          };
        }
      } catch {}
    }
    if (Number.isInteger(opened) && opened >= 1 && opened <= 7) {
      const l = { ...base[0] };
      for (const k of ['p', 's', 'f', 'h', 'i', 'o', 'u', 'w', 'e'])
        if (params.has(k) && finite(+params.get(k))) l[k] = +params.get(k);
      l.kind = params.get('kind') === 'star' ? 'star' : 'delta';
      const time = numeric(Number(params.get('t')), 0, 86400, 0);
      const day = Date.UTC(2027, 0, 1),
        start = day + Math.round((wrap(201 - gmst(day) / rad) / 360) * 86164.0905) * 1000;
      const state = {
        modelContent: {
          version,
          cfg: [l],
          epoch: start,
          t: time,
          elements: opened <= 5,
          seed: false,
        },
        privateContent: {
          az: Orbit.wrapSigned(103 - (time * spin) / rad),
          tilt: 16,
          faceOn: opened === 4 || opened === 5,
        },
      };
      return {
        state,
        design: false,
        home: '../index.html?' + new URLSearchParams({ ...l, lesson: opened, t: time }),
      };
    }
    return null;
  }
  // Explicit allowlists keep parsed propagator state out of storage. TLE lines stay private.
  const modelKeys = [
    'layers',
    'cfg',
    'opt',
    'access',
    'mesh',
    'mission',
    'along',
    'side',
    'cross',
    'goal',
    'epoch',
    't',
    'prop',
    'viewframe',
    'edit',
    'elements',
    'seed',
    'cards',
    'format',
    'probe',
  ];
  const privateKeys = [
    'linesTLE',
    'plane',
    'one',
    'inspect',
    'viz',
    'rings',
    'dots',
    'boost',
    'az',
    'tilt',
    'zoom',
    'faceOn',
    'compare',
  ];
  function serializeSettings(model, { epochUTC, details, readout }) {
    const pick = (keys) => Object.fromEntries(keys.map((k) => [k, model[k]]));
    const modelContent = { version, ...pick(modelKeys), epochUTC };
    if (model.prop === 'sgp') modelContent.catalog = model.tle.tag;
    const privateContent = { ...pick(privateKeys), details, readout };
    return JSON.stringify({ modelContent, privateContent });
  }
  const api = { fields, other, version, restoreSettings, serializeSettings, importLesson };
  if (isNode) module.exports = api;
  else root.StudioSettings = api;
})(globalThis);
