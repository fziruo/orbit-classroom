(() => {
  'use strict';
  const root = document.getElementById('orbit-studio-cn'),
    $ = (s) => root.querySelector('#os-' + s);
  const world = $('world'),
    map = $('map'),
    ctx = map.getContext('2d');
  const globe = new EarthGlobe();
  const { PI, cos, sin, asin, acos, atan2, hypot, sqrt, max, min, abs, round, floor } = Math;
  const { R, mu, rad, tau, meanAtEpoch, axes, kepler } = Orbit;
  const spin = 7.292115e-5,
    c = 299792.458;
  const clip = (x, a, b) => min(b, max(a, x)),
    pad = (x) => String(x).padStart(2, '0');
  const other = {
    lat: ['站点纬度', -90, 90, 0.1, '°', 35],
    lon: ['站点经度', -180, 180, 0.1, '°', 110],
    cut: ['最低仰角', 0, 70, 1, '°', 25],
    reach: ['星间距离上限', 500, 15000, 50, ' km', 6500],
    up: ['地面净上行', 5, 60, 0.5, ' Mbit/s', 21],
    size: ['请求数据量', 10, 1500, 10, ' kB', 440],
  };
  const tstr = (v) => [floor(v / 3600), floor(v / 60) % 60, floor(v) % 60].map(pad).join(':');
  const km = (d) => round(d).toLocaleString('en-US') + ' km';
  const ms = (v) => v.toFixed(1) + ' ms';
  const coord = (val, k) =>
    val === 0
      ? '0°'
      : (k === 'lat' ? (val > 0 ? '北纬 ' : '南纬 ') : val > 0 ? '东经 ' : '西经 ') + abs(val) + '°';
  let cfg,
    opt,
    t = 0,
    goal = 'auto',
    viz = 'all',
    inspect = '',
    boost = false,
    rings = true,
    net = null;
  let az = 82,
    tilt = 24,
    C = {},
    w = 0,
    r0 = 0,
    cam,
    sprites = [];
  let savedView = null,
    faceOn = false;
  const maxE = (h) => floor((1000 * (h - 200)) / (R + h) + 1e-8) / 1000;
  const floorH = (e) => max(250, Math.ceil((R + 200) / (1 - e) - R - 1e-7));
  const equator = (l) => l.i === 0 || l.i === 180;
  const full = (v) => ((v % 360) + 360) % 360;
  const deg = (x) => Number(x.toFixed(2)) + '°';
  let play = 'idle',
    raf = 0,
    lastTick = 0,
    stage = -1,
    frac = 0,
    queued = 0;
  let zoom = false,
    shiftX = 0,
    shiftY = 0,
    mag = 1,
    screen = '',
    lastSnapshot = '';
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
  const names = ['通信层 A', '计算层 B', '混合层 C'],
    symbols = ['os-c', 'os-b', 'os-m'];
  const layerColor = (k) => [C.a, C.b, C.d][k];
  const example = [
    '1 06251U 62025E   06176.82412014  .00008885  00000-0  12808-3 0  3985',
    '2 06251  58.0579  54.0425 0030035 139.1568 221.1854 15.56387291  6774',
  ];
  other.isl = ['星间净速率', 25, 2000, 1, ' Mbit/s', 313];
  let layers,
    mesh = false,
    mission = false,
    elements = false,
    cards = false,
    seed = true,
    dots = true,
    edit = 0,
    plane = 0,
    format = 'kep',
    one = 0;
  let prop = 'kepler',
    viewframe = 'fixed',
    epoch,
    probe = '',
    access = 'auto',
    along = true,
    side = true,
    cross = true;
  let tle = null,
    linesTLE = example.slice(),
    formKey = '',
    cache = new Map(),
    compare = false,
    otherPoint = null;
  const sgp = () => prop === 'sgp',
    active = () => layers.map((v, k) => (v ? k : -1)).filter((k) => k >= 0);
  const dual = () => !sgp() && active().length > 1,
    any = () => sgp() || layers.some(Boolean),
    first = () => (sgp() ? 0 : Math.max(0, layers.indexOf(true)));
  const solo = () => sgp() || (elements && seed),
    makeTag = (k, p, s) => 'ABC'[k] + pad(p + 1) + '-' + pad(s + 1);
  const clockEpoch = () => (sgp() ? tle.epoch : epoch),
    iso = (d) => new Date(d).toISOString().slice(0, 19);
  const ell = (x) => x.e > 1e-9,
    finite = Number.isFinite;
  const gap = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2 + (u.z - v.z) ** 2;
  const separation = (l, p) =>
    l.kind === 'free' ? (l.spread * p) / l.p + (l.offset[p]?.[0] || 0) : p * Orbit.planeStep(l);
  const phaseStep = (l) => (l.kind === 'free' ? l.phase : Orbit.phaseStep(l));
  const phaseOffset = (l, p) => p * phaseStep(l) + (l.kind === 'free' ? l.offset[p]?.[1] || 0 : 0);
  const initial = (l, p, s) => meanAtEpoch(l) + ((360 * s) / l.s + phaseOffset(l, p)) * rad;
  function onboard(k, p, s) {
    const l = cfg[k];
    if (l.policy === 'none') return false;
    if (l.policy === 'every') return true;
    if (l.policy === 'cluster') return p * l.s + s < l.qty;
    if (l.policy === 'scatter') {
      const num = Math.ceil(((p + 1) * l.qty) / l.p) - Math.ceil((p * l.qty) / l.p);
      return Math.ceil(((s + 1) * num) / l.s) > Math.ceil((s * num) / l.s);
    }
    return k === 1 || ((k === 2 || !layers[1]) && s === 0);
  }
  const boards = (k, p, s) =>
    cfg[k].policy === 'manual'
      ? Number(cfg[k].units?.[p * 24 + s] || 0)
      : onboard(k, p, s)
        ? cfg[k].count
        : 0;
  function boardTime(k, p, s) {
    const n = boards(k, p, s);
    return n ? (cfg[k].latency * Math.ceil(4 / n)) / 4 : Infinity;
  }
  const selectedUnit = () => makeTag(edit, floor(one / 24), one % 24);
  const manualBoards = () => cards && !sgp() && cfg[edit].policy === 'manual';
  function orbitCopy(x) {
    const l = { ...x };
    if (l.i < 1e-7 || l.i > 180 - 1e-7) {
      l.i = l.i < 90 ? 0 : 180;
      l.w += l.i === 0 ? l.o : -l.o;
      l.o = 0;
    }
    if (l.e < 1e-9) {
      l.e = 0;
      l.u += l.w;
      l.w = 0;
    }
    for (const key of ['o', 'w', 'u']) l[key] = full(l[key]);
    return l;
  }
  function minDistance(l) {
    const ci = cos(l.i * rad),
      si = sin(l.i * rad);
    let mind = Infinity;
    for (let p = 0; p < (l.kind === 'free' ? l.p : 1); p++)
      for (let b = p; b < l.p; b++)
        for (let j = 0; j < l.s; j++) {
          if (b === p && !j) continue;
          const da = rad * (separation(l, b) - separation(l, p)),
            df = rad * ((360 * j) / l.s + phaseOffset(l, b) - phaseOffset(l, p));
          const q =
            0.5 * ((1 + ci * ci) * cos(da) + si * si) * cos(df) -
            ci * sin(da) * sin(df) +
            0.5 * si * si * (1 - cos(da));
          mind = min(mind, (R + l.h) * sqrt(max(0, 2 * (1 - q))));
        }
    return mind;
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vec = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const unit = (a) => {
    const r = hypot(...a);
    return a.map((x) => x / r);
  };
  const minus = (a, b) => a.map((x, k) => x - b[k]);
  const zrot = (a, g) => [cos(g) * a[0] - sin(g) * a[1], sin(g) * a[0] + cos(g) * a[1], a[2]];
  const rtBasis = (r, v) => {
    const er = unit(r),
      en = unit(vec(r, v));
    return [er, vec(en, er), en];
  };
  function sidereal(date) {
    const d = date / 86400000 - 10957.5,
      T = d / 36525;
    return rad * full(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T ** 3 / 38710000);
  }
  function cartesian(q, gm = mu) {
    const r = q.slice(0, 3),
      v = q.slice(3),
      d = hypot(...r),
      H = vec(r, v),
      m = hypot(...H);
    if (d < 1 || m < 1e-7) throw Error('位置与速度需确定一个非退化的轨道面。');
    const a = 1 / (2 / d - dot(v, v) / gm),
      i = atan2(hypot(H[0], H[1]), H[2]);
    const O = abs(sin(i)) < 1e-10 ? 0 : atan2(H[0], -H[1]),
      [ex, ey] = axes(i, O);
    const ev = vec(v, H).map((x, k) => x / gm - r[k] / d),
      e = hypot(...ev),
      w = e < 1e-9 ? 0 : atan2(dot(ev, ey), dot(ev, ex));
    const u = atan2(dot(r, ey), dot(r, ex)) - w;
    return orbitCopy({ h: a - R, e, i: i / rad, o: O / rad, w: w / rad, u: u / rad });
  }
  const toMEE = (l) => [
    (R + l.h) * (1 - l.e * l.e),
    l.e * cos((l.w + l.o) * rad),
    l.e * sin((l.w + l.o) * rad),
    Math.tan((l.i * rad) / 2) * cos(l.o * rad),
    Math.tan((l.i * rad) / 2) * sin(l.o * rad),
    full(l.o + l.w + l.u),
  ];
  function fromMEE([p, f, g, h, k, L]) {
    const e = hypot(f, g),
      O = hypot(h, k) < 1e-11 ? 0 : atan2(k, h) / rad,
      peri = e < 1e-9 ? O : atan2(g, f) / rad;
    return orbitCopy({
      h: p / (1 - e * e) - R,
      e,
      i: (2 * Math.atan(hypot(h, k))) / rad,
      o: O,
      w: peri - O,
      u: L - peri,
    });
  }
  const dtJ = 12,
    coeff = 1.5 * 1.08262668e-3 * 6378.1363 ** 2;
  // Central gravity plus J2. Integrate the same Cartesian state used by the analytic solution.
  function advance(q, d) {
    let x = q[0],
      y = q[1],
      z = q[2],
      u = q[3],
      v = q[4],
      w = q[5];
    let s = x * x + y * y + z * z,
      b = -mu / (s * sqrt(s)),
      k = coeff / s,
      D = b * (1 + k * (1 - (5 * z * z) / s));
    const a = x * D,
      f = y * D,
      g = z * (D + 2 * b * k),
      h = d / 2;
    let X = x + h * u,
      Y = y + h * v,
      Z = z + h * w;
    s = X * X + Y * Y + Z * Z;
    b = -mu / (s * sqrt(s));
    k = coeff / s;
    D = b * (1 + k * (1 - (5 * Z * Z) / s));
    const A = X * D,
      F = Y * D,
      G = Z * (D + 2 * b * k);
    X = x + h * (u + h * a);
    Y = y + h * (v + h * f);
    Z = z + h * (w + h * g);
    s = X * X + Y * Y + Z * Z;
    b = -mu / (s * sqrt(s));
    k = coeff / s;
    D = b * (1 + k * (1 - (5 * Z * Z) / s));
    const B = X * D,
      H = Y * D,
      I = Z * (D + 2 * b * k);
    X = x + d * (u + h * A);
    Y = y + d * (v + h * F);
    Z = z + d * (w + h * G);
    s = X * X + Y * Y + Z * Z;
    b = -mu / (s * sqrt(s));
    k = coeff / s;
    D = b * (1 + k * (1 - (5 * Z * Z) / s));
    q[0] = x + d * (u + (d / 6) * (a + A + B));
    q[1] = y + d * (v + (d / 6) * (f + F + H));
    q[2] = z + d * (w + (d / 6) * (g + G + I));
    q[3] = u + (d * (a + 2 * A + 2 * B + X * D)) / 6;
    q[4] = v + (d * (f + 2 * F + 2 * H + Y * D)) / 6;
    q[5] = w + (d * (g + 2 * G + 2 * I + Z * (D + 2 * b * k))) / 6;
    return q;
  }
  function numerical(l, theta, M, dt, tag) {
    const key = [l.h, l.i, l.e, l.w, theta, M].join('/');
    let row = cache.get(tag);
    if (!row || row.key !== key) {
      row = { key, states: [kepler(l, theta, M, 0)] };
      cache.set(tag, row);
    }
    const arr = row.states,
      chunk = 50 * dtJ,
      k = floor(dt / chunk);
    while (arr.length <= k) {
      const s = arr[arr.length - 1].slice();
      for (let n = 0; n < 50; n++) advance(s, dtJ);
      arr.push(s);
    }
    const q = arr[k].slice(),
      d = dt - k * chunk;
    for (let n = 0; n < floor(d / dtJ); n++) advance(q, dtJ);
    return d % dtJ ? advance(q, d % dtJ) : q;
  }
  function tleState(rec, dt) {
    const y = window.satellite.sgp4(rec, dt / 60);
    if (!y?.position || !y?.velocity || rec.error) throw Error('SGP4 在此时刻无有效解。');
    const q = [y.position.x, y.position.y, y.position.z, y.velocity.x, y.velocity.y, y.velocity.z];
    if (!q.every(finite) || hypot(...q.slice(0, 3)) < R) throw Error('轨道已衰减或超出有效范围。');
    return q;
  }
  function parseTLE(input) {
    if (!window.satellite?.twoline2satrec) throw Error('SGP4 库尚未加载，请稍后重试。');
    const parts = input
      .split(String.fromCharCode(10))
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(-2);
    if (
      parts.length !== 2 ||
      parts.some((s, i) => s.length !== 69 || !s.startsWith(i + 1 + ' ')) ||
      parts[0].slice(2, 7) !== parts[1].slice(2, 7)
    )
      throw Error('请检查两行的卫星编号和行长，每行需 69 个字符。');
    for (const s of parts) {
      let sum = 0;
      for (const c of s.slice(0, 68)) sum += c === '-' ? 1 : Number(c) || 0;
      if (sum % 10 !== Number(s[68])) throw Error('第 ' + s[0] + ' 行 TLE 校验和不符。');
    }
    const rec = window.satellite.twoline2satrec(...parts),
      ep = (rec.jdsatepoch - 2440587.5) * 86400000;
    if (
      !finite(ep) ||
      !finite(rec.no) ||
      rec.no <= 0 ||
      !(rec.ecco >= 0 && rec.ecco < 1) ||
      !(rec.inclo >= 0 && rec.inclo <= PI)
    )
      throw Error('TLE 的历元或轨道参数无效。');
    const state = tleState(rec, 0),
      l = cartesian(state, 398600.8);
    if (l.h < 0 || l.h > 5000 || l.e >= 1)
      throw Error('本视图仅接受半长轴在 6371 至 11371 km 之间的地球卫星。');
    return { rec, epoch: ep, parts, tag: '№ ' + parts[0].slice(2, 7) };
  }
  function solve() {
    const ground = {
      x: R * cos(opt.lat * rad) * cos(opt.lon * rad),
      y: R * cos(opt.lat * rad) * sin(opt.lon * rad),
      z: R * sin(opt.lat * rad),
      r: R,
      id: -1,
      tag: '地面站',
      layer: -1,
    };
    let start = -1,
      maxEl = -100,
      visible = 0,
      slant = 0;
    const pos = [],
      ids = new Map(),
      planes = [],
      edges = [],
      graph = [],
      stats = [0, 0, 0],
      ranges = [];
    const gm = sidereal(clockEpoch() + 1000 * t);
    const stationLayer = access === 'auto' ? first() : Number(access);
    function put(layer, p, s, tag, q, theta, M) {
      const ri = q.slice(0, 3),
        vi = q.slice(3),
        rf = zrot(ri, -gm),
        vf = zrot(vi, -gm);
      vf[0] += spin * rf[1];
      vf[1] -= spin * rf[0];
      const [x, y, z] = rf,
        id = pos.length,
        r = hypot(x, y, z),
        horizon = sqrt(max(0, r * r - R * R));
      const node = {
        id,
        tag,
        layer,
        p,
        s,
        r,
        horizon,
        x,
        y,
        z,
        ri,
        vi,
        rf,
        vf,
        theta,
        M,
        calc: sgp() ? Infinity : boardTime(layer, p, s),
      };
      pos.push(node);
      graph.push([]);
      ids.set(tag, id);
      if (!s) {
        const orbit =
          prop === 'kepler'
            ? { ...cfg[layer], o: theta / rad }
            : { ...cartesian(q, sgp() ? 398600.8 : mu), p: sgp() ? 1 : cfg[layer].p };
        const [ex, ey] = axes(orbit.i * rad, orbit.o * rad - gm);
        planes.push({ ex, ey, layer, p, orbit });
      }
      if (mission && (access === 'all' || layer === stationLayer)) {
        const d = sqrt(gap(node, ground)),
          el =
            asin(
              clip(
                (node.x * ground.x + node.y * ground.y + node.z * ground.z - R * R) / (R * d),
                -1,
                1,
              ),
            ) / rad;
        maxEl = max(maxEl, el);
        if (el >= opt.cut) {
          visible++;
          if (start === -1 || el > pos[start].elev + 1e-8) {
            node.elev = el;
            start = id;
            slant = d;
          }
        }
      }
    }
    if (sgp()) put(0, 0, 0, tle.tag, tleState(tle.rec, t), 0, 0);
    else
      for (const k of active()) {
        const l = cfg[k],
          base = pos.length;
        for (let p = 0; p < (solo() ? 1 : l.p); p++) {
          const theta = (l.o + separation(l, p)) * rad;
          for (let s = 0; s < (solo() ? 1 : l.s); s++) {
            const M = initial(l, p, s),
              tag = makeTag(k, p, s);
            put(
              k,
              p,
              s,
              tag,
              prop === 'j2' ? numerical(l, theta, M, t, tag) : kepler(l, theta, M, t),
              theta,
              M,
            );
          }
        }
        ranges.push([base, pos.length]);
      }
    if (goal !== 'auto' && !finite(pos[ids.get(goal)]?.calc)) goal = 'auto';
    const n = pos.length,
      seen = new Set(),
      reach = opt.reach ** 2;
    function add(i, j, kind) {
      if (i === j) return;
      const key = min(i, j) * n + max(i, j);
      if (seen.has(key)) return;
      const q = gap(pos[i], pos[j]);
      if (q > reach || q >= (pos[i].horizon + pos[j].horizon) ** 2 || q < 1e-6) return;
      const d = sqrt(q),
        out = (opt.size * 8) / opt.isl + (1000 * d) / c,
        back = 8 / opt.isl + (1000 * d) / c;
      const ed = { i, j, d, kind, out, back, dt: out + back };
      seen.add(key);
      edges.push(ed);
      graph[i].push(ed);
      graph[j].push(ed);
      stats[kind]++;
    }
    if ((mesh || mission) && !solo()) {
      for (const a of pos) {
        const l = cfg[a.layer],
          base = a.id - a.s - a.p * l.s;
        if (along) add(a.id, base + a.p * l.s + ((a.s + 1) % l.s), 0);
        if (side && l.p > 1) {
          if (a.p < l.p - 1) add(a.id, a.id + l.s, 1);
          else if (l.kind === 'delta') add(a.id, base + ((a.s + l.f) % l.s), 1);
        }
      }
      if (cross)
        for (let ia = 0; ia < ranges.length; ia++)
          for (let ib = ia + 1; ib < ranges.length; ib++) {
            const [a, b] = ranges[ia],
              [d, f] = ranges[ib];
            const closest = new Int32Array(n).fill(-1),
              near = new Float64Array(n).fill(Infinity);
            for (let i = a; i < b; i++)
              for (let j = d; j < f; j++) {
                const q = gap(pos[i], pos[j]);
                if (q > reach || q >= (pos[i].horizon + pos[j].horizon) ** 2 || q < 1e-6) continue;
                if (q < near[i] - 1e-6) {
                  near[i] = q;
                  closest[i] = j;
                }
                if (q < near[j] - 1e-6) {
                  near[j] = q;
                  closest[j] = i;
                }
              }
            for (let i = a; i < b; i++) {
              const j = closest[i];
              if (j >= 0 && closest[j] === i) add(i, j, 2);
            }
          }
    }
    const cost = new Float64Array(n).fill(Infinity),
      via = [],
      done = new Uint8Array(n);
    let end = -1,
      bestTotal = Infinity;
    if (start >= 0) {
      cost[start] = 0;
      for (let cnt = 0; cnt < n; cnt++) {
        let cur = -1,
          best = Infinity;
        for (let j = 0; j < n; j++)
          if (!done[j] && cost[j] < best) {
            best = cost[j];
            cur = j;
          }
        if (cur < 0 || best >= bestTotal) break;
        const dest = pos[cur];
        if ((goal === 'auto' || goal === dest.tag) && best + dest.calc < bestTotal) {
          end = cur;
          bestTotal = best + dest.calc;
        }
        done[cur] = 1;
        for (const e of graph[cur]) {
          const k = e.i === cur ? e.j : e.i;
          if (best + e.dt < cost[k] - 1e-9) {
            cost[k] = best + e.dt;
            via[k] = e;
          }
        }
      }
    }
    const path = [],
      ways = [],
      steps = [];
    const node = (i) => (i === -1 ? ground : pos[i]);
    let total = 0,
      upload = 0,
      forward = 0,
      ret = 0;
    const rec = (from, to, name, d, dt, kind) => {
      steps.push({ from, to, name, d, dt, kind, elapsed: total });
      total += dt;
    };
    if (end >= 0) {
      for (let j = end; j !== start; ) {
        path.unshift(j);
        const e = via[j];
        ways.unshift(e);
        j = e.i === j ? e.j : e.i;
      }
      path.unshift(start);
      upload = 12 + (8 * opt.size) / opt.up + (1000 * slant) / c;
      rec(-1, start, '地面上行', slant, upload, 'up');
      for (let k = 0; k < ways.length; k++) {
        const e = ways[k];
        forward += e.out;
        rec(path[k], path[k + 1], ['同面转发', '邻面转发', '跨层转发'][e.kind], e.d, e.out, 'out');
      }
      rec(end, end, '星上计算', 0, pos[end].calc, 'calc');
      for (let k = ways.length - 1; k >= 0; k--) {
        const e = ways[k];
        ret += e.back;
        rec(path[k + 1], path[k], ['同面回传', '邻面回传', '跨层回传'][e.kind], e.d, e.back, 'back');
      }
      const down = 8 / 25 + (1000 * slant) / c;
      ret += down;
      rec(start, -1, '结果下行', slant, down, 'down');
    }
    const failure =
      end >= 0
        ? ''
        : start < 0
          ? '地面站无可接入卫星 · 最高仰角 ' + maxEl.toFixed(1) + '°，门限 ' + opt.cut + '°'
          : !pos.some((a) => finite(a.calc))
            ? '当前启用的壳层均未装计算板。'
            : goal !== 'auto'
              ? '指定计算星与接入星之间没有可用路径。'
              : '接入星无法连到已装板卫星。';
    const nodes = new Set(end >= 0 ? path : start >= 0 ? [start] : []);
    return {
      pos,
      ids,
      planes,
      edges,
      stats,
      graph,
      ground,
      start,
      slant,
      visible,
      end,
      maxEl,
      path,
      ways,
      steps,
      total,
      upload,
      forward,
      ret,
      node,
      failure,
      nodes,
      gm,
    };
  }
  function palette() {
    const p = document.createElement('span');
    root.append(p);
    for (const [name, v] of Object.entries({
      fg: 'foreground',
      bg: 'background',
      ink: 'os-label',
      a: 'os-comm',
      b: 'os-comp',
      d: 'os-aux',
      task: 'os-task',
      cross: 'os-cross',
      water: 'viz-series-1',
      muted: 'muted-foreground',
    })) {
      p.style.color = 'var(--' + v + ')';
      C[name] = getComputedStyle(p).color;
    }
    C.font = getComputedStyle(root).fontFamily;
    p.remove();
  }
  window.addEventListener('earthready', () => draw());
  const camera = (a, b) => {
    const x = a * rad,
      y = b * rad;
    return [
      -sin(x),
      cos(x),
      sin(y) * cos(x),
      sin(y) * sin(x),
      -cos(y),
      cos(y) * cos(x),
      cos(y) * sin(x),
      sin(y),
      0,
    ];
  };
  function reference() {
    return net.pos.find((u) => u.layer === edit) || net.pos[0];
  }
  function frameAxes() {
    const nd = reference();
    if (viewframe === 'rtn' && nd) return rtBasis(nd.ri, nd.vi).map((v) => zrot(v, -net.gm));
    return [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ].map((v) => (viewframe === 'inertial' ? zrot(v, -net.gm) : v));
  }
  function cameraNow() {
    const src = camera(az, tilt);
    if (faceOn && net.planes.length) {
      const l = (net.planes.find((p) => p.layer === edit) || net.planes[0]).orbit;
      return camera(l.o - net.gm / rad - 90, 90 - l.i);
    }
    if (viewframe === 'inertial') return camera(az - net.gm / rad, tilt);
    if (viewframe !== 'rtn' || !net.pos.length) return src;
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
    if (!net || name === viewframe) return;
    const old = cameraNow();
    viewframe = name;
    faceOn = false;
    $('viewframe').value = name;
    const [x, y, z] = frameAxes().map((e) => dot(e, old.slice(5, 8)));
    az = atan2(y, x) / rad;
    tilt = atan2(z, hypot(x, y)) / rad;
    axisLabels();
  }
  function axisLabels() {
    const rt = viewframe === 'rtn';
    $('polar').textContent = rt ? '沿法向看' : '北极俯视';
    $('equator').textContent = rt ? '沿径向看' : '赤道侧视';
  }
  function axesMark() {
    if (viewframe === 'fixed' && (!$('dyn').open || mission || mesh)) return;
    ctx.save();
    const x = -w / 2 + 42 - shiftX,
      y = w / 2 - 42 - shiftY;
    ctx.font = '500 12px ' + C.font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const points = frameAxes().map((b, j) => ({ q: project(...b), k: j }));
    points.sort((a, b) => a.q.z - b.q.z);
    for (const { q, k } of points) {
      if (hypot(q.x, q.y) < 0.24) continue;
      const a = { x, y, z: 0 },
        b = { x: x + q.x * 23, y: y + q.y * 23, z: 0 };
      ctx.strokeStyle = C.muted;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      arrow(a, b, 1, 4.5, C.muted);
      ctx.fillStyle = C.fg;
      ctx.fillText((viewframe === 'rtn' ? 'RTN' : 'XYZ')[k], x + q.x * 34, y + q.y * 34);
    }
    ctx.restore();
  }
  function project(x, y, z, m = cam) {
    return {
      x: x * m[0] + y * m[1] + z * m[8],
      y: x * m[2] + y * m[3] + z * m[4],
      z: x * m[5] + y * m[6] + z * m[7],
    };
  }
  const extra = () => (boost ? 2 : 1);
  function projected(u, m, scale) {
    const f = ((1 + (extra() * (u.r - R)) / R) * scale) / u.r;
    return project(u.x * f, u.y * f, u.z * f, m);
  }
  const blocked = (q) => q.z < 0 && q.x * q.x + q.y * q.y < r0 * r0;
  function focus(ids) {
    faceOn = false;
    changeBasis('fixed');
    let use = ids || [-1, ...(net.end < 0 ? [...net.nodes] : net.path)];
    const nd = [...new Set(use)].map(net.node);
    let ax = 0,
      ay = 0,
      az0 = 0;
    for (const u of nd) {
      ax += u.x / u.r;
      ay += u.y / u.r;
      az0 += u.z / u.r;
    }
    const lon = atan2(ay, ax) / rad,
      lat = atan2(az0, hypot(ax, ay)) / rad;
    let best = -Infinity,
      view;
    for (let sx = -70; sx <= 70; sx += 10)
      for (let sy = -60; sy <= 60; sy += 10) {
        const a = lon + sx,
          b = clip(lat + sy, -89, 89),
          m = camera(a, b);
        const qs = nd.map((u) => projected(u, m, 1));
        let score = 0,
          sep = 1,
          nearest = 1,
          dist = 0;
        for (let j = 0; j < qs.length; j++) {
          const q = qs[j];
          if (q.z < 0 && hypot(q.x, q.y) < 1.04) score -= 40;
          if (q.z < 0.22) score -= 2 * (0.22 - q.z);
          dist += q.x * q.x + q.y * q.y;
          for (let k = 0; k < j; k++) sep = min(sep, hypot(q.x - qs[k].x, q.y - qs[k].y));
          for (let k = 1; k < qs.length; k++)
            if (j !== k && j !== k - 1) {
              const v = qs[k - 1],
                dx = qs[k].x - v.x,
                dy = qs[k].y - v.y;
              const h = clip(((q.x - v.x) * dx + (q.y - v.y) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1);
              nearest = min(nearest, hypot(q.x - v.x - h * dx, q.y - v.y - h * dy));
            }
        }
        score +=
          14 * min(sep, 0.24) +
          6 * min(nearest, 0.22) -
          (0.5 * dist) / qs.length -
          0.0015 * (abs(sx + 20) + abs(sy + 25));
        if (score > best) {
          best = score;
          view = [a, b];
        }
      }
    az = wrap(view[0]);
    tilt = view[1];
  }
  const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  function fit() {
    w = map.getBoundingClientRect().width;
    if (!w) return;
    const dpr = min(2.5, window.devicePixelRatio || 1),
      px = round(w * dpr);
    if (map.width !== px || map.height !== px) {
      map.width = px;
      map.height = px;
    }
    ctx.setTransform(px / w, 0, 0, px / w, px / 2, px / 2);
  }
  function circle(x, y, r, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function earthClip() {
    ctx.beginPath();
    ctx.rect(-5 * w, -5 * w, 10 * w, 10 * w);
    ctx.moveTo(r0, 0);
    ctx.arc(0, 0, r0, 0, tau);
    ctx.clip('evenodd');
  }
  function drawEarth() {
    const lon = atan2(cam[6], cam[5]) / rad,
      lat = asin(clip(cam[7], -1, 1)) / rad;
    const standard = camera(lon, lat);
    const roll = atan2(
      standard[0] * cam[2] + standard[1] * cam[3],
      standard[0] * cam[0] + standard[1] * cam[1],
    );
    globe.draw(ctx, 0, 0, r0, lon, lat, roll, !!pointer || (play === 'orbit' && viewframe !== 'fixed'));
  }
  function orbits() {
    if (!rings) return;
    for (const p of net.planes) {
      const X = project(...p.ex),
        Y = project(...p.ey),
        l = p.orbit,
        a = R + l.h;
      const a0 = atan2(X.z, -Y.z),
        face = hypot(X.z, Y.z) < 1e-7;
      for (let front = 0; front < 2; front++) {
        ctx.save();
        if (!front) earthClip();
        const clean = !mesh && !mission,
          chosen = (elements || sgp()) && p.p === 0;
        ctx.lineWidth = chosen ? 2.05 : clean ? 1.25 : 1;
        ctx.strokeStyle = layerColor(p.layer);
        ctx.globalAlpha =
          (front || face ? 1 : 0.77) *
          (chosen
            ? 0.97
            : clean
              ? (dual() ? 0.45 : 0.58) * min(1, 11 / l.p)
              : mesh && viz === 'all'
                ? 0.1
                : inspect || stage >= 0
                  ? 0.115
                  : 0.225);
        if (!front && clean && !face) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        for (let j = 0; j <= 120; j++) {
          const b = a0 + PI * (front + j / 120);
          const r = (a * (1 - l.e * l.e)) / (1 + l.e * cos(b - l.w * rad)),
            rr = r0 * (1 + extra() * (r / R - 1));
          const x = (X.x * cos(b) + Y.x * sin(b)) * rr,
            y = (X.y * cos(b) + Y.y * sin(b)) * rr;
          if (!j) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  const mix = (a, b, v) => ({
    x: a.x + (b.x - a.x) * v,
    y: a.y + (b.y - a.y) * v,
    z: a.z + (b.z - a.z) * v,
  });
  function segment(a, b, ink, width, opacity, dash = false) {
    if (a.z < 0 && b.z < 0 && blocked(a) && blocked(b)) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    if (dash) ctx.setLineDash([4.5, 3]);
    function line(a, b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    if (a.z >= 0 && b.z >= 0) line(a, b);
    else if (a.z < 0 && b.z < 0) {
      earthClip();
      line(a, b);
    } else {
      const m = mix(a, b, a.z / (a.z - b.z));
      line(a.z >= 0 ? a : b, m);
      earthClip();
      line(m, a.z < 0 ? a : b);
    }
    ctx.restore();
  }
  function arrow(a, b, f, size, ink) {
    const q = mix(a, b, f),
      angle = atan2(b.y - a.y, b.x - a.x);
    if (blocked(q)) return;
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(size * 0.8, 0);
    ctx.lineTo(-size * 0.54, size * 0.62);
    ctx.lineTo(-size * 0.54, -size * 0.62);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.restore();
  }
  function marker(q, layer, r, alpha, ring) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const fill = layer >= 0 ? layerColor(layer) : C.fg;
    if (ring) circle(q.x, q.y, r + 3.3, C.bg, ring, 1.7);
    if (layer === 0) circle(q.x, q.y, r, fill, C.bg, ring ? 1 : 0.65);
    else if (layer === 2) {
      ctx.translate(q.x, q.y);
      ctx.fillStyle = fill;
      ctx.strokeStyle = C.bg;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, -1.35 * r);
      ctx.lineTo(1.18 * r, r);
      ctx.lineTo(-1.18 * r, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.translate(q.x, q.y);
      if (layer === -1) ctx.rotate(PI / 4);
      ctx.fillStyle = fill;
      ctx.strokeStyle = C.bg;
      ctx.lineWidth = ring ? 1 : 0.7;
      ctx.beginPath();
      ctx.roundRect(-r, -r, 2 * r, 2 * r, layer === 1 ? 1.35 : 0.8);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  function annotate(labels, obstacles, lines) {
    const fs = w < 380 ? 11.4 : 12.5,
      hh = fs + 7,
      limit = w / 2 - 2,
      rects = [];
    ctx.save();
    ctx.font = '500 ' + fs + 'px ' + C.font;
    ctx.textBaseline = 'middle';
    for (const { q, text } of labels) {
      const tw = ctx.measureText(text).width + 10;
      let best = null;
      for (const v of [0, 13, 29, 48])
        for (const [sx, sy] of [
          [1, -1],
          [-1, 1],
          [1, 1],
          [-1, -1],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = clip(q.x + sx * (13 + tw / 2 + v) - tw / 2, -limit - shiftX, limit - tw - shiftX);
          const y = clip(
            q.y + sy * (12 + hh / 2 + 0.64 * v) - hh / 2,
            -limit - shiftY,
            limit - hh - shiftY,
          );
          const dx = clip(q.x, x, x + tw),
            dy = clip(q.y, y, y + hh);
          let score = hypot(dx - q.x, dy - q.y) + 0.14 * v;
          const inside = (z, r) => z.x > x - r && z.x < x + tw + r && z.y > y - r && z.y < y + hh + r;
          for (const b of rects)
            if (x < b.x + b.w + 3 && x + tw > b.x - 3 && y < b.y + hh + 3 && y + hh > b.y - 3)
              score += 10000;
          for (const z of obstacles) if (inside(z, 10)) score += 2000;
          for (const z of sprites) if (inside(z.q, 3.7)) score += 2.5;
          for (const [a, b] of lines)
            for (let j = 1; j < 15; j++) if (inside(mix(a, b, j / 15), 3)) score += 25;
          if (!best || score < best.score) best = { x, y, w: tw, dx, dy, score };
        }
      if (!best || best.score > 9000) continue;
      rects.push(best);
      const { x, y, dx, dy } = best;
      const d = hypot(dx - q.x, dy - q.y) || 1;
      ctx.strokeStyle = C.muted;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(q.x + ((dx - q.x) * 8) / d, q.y + ((dy - q.y) * 8) / d);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.roundRect(x, y, tw, hh, 3);
      ctx.fill();
      ctx.fillStyle = C.fg;
      ctx.fillText(text, x + 5, y + hh / 2 + 0.5);
    }
    ctx.restore();
  }
  const onScreen = (q) => abs(q.x + shiftX) < w / 2 + 2 && abs(q.y + shiftY) < w / 2 + 2;
  function fitView() {
    const ceiling = max(2000, ...net.planes.map(({ orbit: l }) => l.h + l.e * (R + l.h)));
    const ratio = 0.467 / (1 + (extra() * ceiling) / R);
    mag = 1;
    shiftX = 0;
    shiftY = 0;
    if (zoom && mission) {
      const nodes = [-1, ...net.nodes];
      const key = net.ids.get(inspect);
      if (key !== undefined)
        nodes.splice(0, nodes.length, key, ...net.graph[key].map((e) => (e.i === key ? e.j : e.i)));
      else if (nodes.length > 6 && net.steps[stage])
        nodes.splice(0, nodes.length, net.steps[stage].from, net.steps[stage].to);
      const qs = nodes.map((i) => projected(net.node(i), cam, ratio));
      const xs = qs.map((q) => q.x),
        ys = qs.map((q) => q.y);
      const width = max(...xs) - min(...xs),
        height = max(...ys) - min(...ys);
      mag = clip(min(0.68 / width, 0.69 / height), 1, 3.4);
      shiftX = -w * mag * (min(...xs) + max(...xs)) * 0.5;
      shiftY = -w * mag * (min(...ys) + max(...ys)) * 0.5;
    }
    const key = [mag, shiftX, shiftY, ratio, w].join(':');
    if (key !== screen) {
      r0 = w * ratio * mag;
      $('planet').style.inset = [
        w * 0.5 + shiftY - r0,
        w * 0.5 - shiftX - r0,
        w * 0.5 - shiftY - r0,
        w * 0.5 + shiftX - r0,
      ]
        .map((x) => x + 'px')
        .join(' ');
      screen = key;
    }
    const k = map.width / w;
    ctx.setTransform(k, 0, 0, k, (w / 2 + shiftX) * k, (w / 2 + shiftY) * k);
    $('close').setAttribute('aria-pressed', String(zoom));
  }
  function draw() {
    if (!net || !w || !C.a) return;
    cam = cameraNow();
    fitView();
    ctx.clearRect(-w - shiftX, -w - shiftY, 2 * w, 2 * w);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    drawEarth();
    orbits();
    const { pos, edges, nodes, ground, steps, path, ways, start, end, ids } = net;
    const coords = pos.map((u) => projected(u, cam, r0)),
      station = projected(ground, cam, r0);
    const point = (i) => (i < 0 ? station : coords[i]);
    const focusId = ids.get(inspect),
      look = mesh && focusId !== undefined;
    const active = steps[stage],
      finished = stage >= steps.length && steps.length > 0;
    const bright = new Set(),
      local = new Set();
    for (const n of look ? [focusId] : nodes) bright.add(n);
    if (mesh)
      for (const e of edges) {
        const a = pos[e.i],
          adj = bright.has(e.i) || bright.has(e.j),
          cross = e.kind === 2;
        if (
          look
            ? !adj
            : (viz === 'internal' && cross) || (viz === 'near' && !adj) || (viz === 'between' && !cross)
        )
          continue;
        if (!look && ways.includes(e)) continue;
        const col = cross ? C.cross : layerColor(a.layer);
        if (adj) {
          local.add(e.i);
          local.add(e.j);
        }
        const alpha = look
          ? 0.98
          : adj
            ? stage >= 0
              ? 0.36
              : 0.7
            : cross
              ? stage >= 0
                ? 0.26
                : viz === 'between'
                  ? 0.98
                  : 0.76
              : 0.31;
        segment(
          coords[e.i],
          coords[e.j],
          col,
          cross ? (look || viz === 'between' ? 2.35 : 1.7) : look ? 1.9 : adj ? 1.45 : 1,
          alpha,
          cross,
        );
      }
    const way = end >= 0 ? [-1, ...path] : start >= 0 ? [-1, start] : [-1];
    const reverse = finished || active?.kind === 'back' || active?.kind === 'down';
    const lines = [];
    sprites = [];
    if (dots)
      for (let i = 0; i < pos.length; i++)
        if (onScreen(coords[i]) && !blocked(coords[i])) sprites.push({ id: i, q: coords[i] });
    sprites.sort((a, b) => a.q.z - b.q.z);
    const dense = clip(1.12 - pos.length * 0.0008, 0.52, 1);
    for (const { id, q } of sprites) {
      if (bright.has(id) || local.has(id)) continue;
      const l = pos[id].layer;
      const key = (elements || sgp()) && !pos[id].p && !pos[id].s && !mission && !mesh;
      const hasBoard = cards && !sgp() && finite(pos[id].calc);
      marker(
        q,
        l,
        key ? 5.7 : (l ? 3.8 : 3.35) * dense,
        (q.z < 0 ? 0.69 : 1) * (look ? 0.32 : stage >= 0 ? 0.43 : cards && !hasBoard ? 0.48 : 0.95),
        key ? C.fg : hasBoard ? C.task : null,
      );
    }
    for (const id of local)
      if (!bright.has(id) && !blocked(coords[id]))
        marker(coords[id], pos[id].layer, look ? 4.9 : 4.05, 1, look ? C.muted : null);
    if (!look)
      for (let j = 1; j < way.length; j++) {
        const a = point(way[j - 1]),
          b = point(way[j]),
          go =
            active &&
            active.from !== active.to &&
            [active.from, active.to].includes(way[j]) &&
            [active.from, active.to].includes(way[j - 1]);
        const col = end < 0 ? C.fg : C.task,
          across = j > 1 && ways[j - 2]?.kind === 2;
        const alpha = active && !go ? 0.56 : 1;
        lines.push([a, b]);
        segment(a, b, C.bg, go ? 7 : 5.8, 0.95);
        segment(a, b, col, go ? 4 : 3.1, alpha, across);
        if (hypot(a.x - b.x, a.y - b.y) > 24 && !go)
          arrow(reverse ? b : a, reverse ? a : b, 0.52, 7.1, col);
      }
    for (const id of bright) {
      if (blocked(coords[id])) continue;
      marker(coords[id], pos[id].layer, 5.6, 1, look || end < 0 ? C.fg : C.task);
    }
    if (mission && !blocked(station)) marker(station, -1, 5.25, look ? 0.56 : 1, look ? null : C.fg);
    const labels = [],
      obstacles = [];
    const label = (id, text) => {
      const q = point(id);
      if (onScreen(q) && !blocked(q)) {
        labels.push({ q, text });
        obstacles.push(q);
      }
    };
    if (look) {
      label(focusId, inspect + ' · 选中');
      for (const j of local) if (!bright.has(j)) label(j, pos[j].tag);
    } else if (mission) {
      label(-1, '地面站');
      if (start >= 0 && start !== end) label(start, '接入 ' + pos[start].tag);
      if (end >= 0) label(end, (start === end ? '接入并计算 ' : '计算 ') + pos[end].tag);
      for (const j of path.slice(1, -1))
        if (path.length < 6 || active?.from === j || active?.to === j) label(j, pos[j].tag);
      if (active) {
        const a = point(active.from),
          b = point(active.to),
          q = mix(a, b, frac);
        if (!blocked(q)) {
          if (active.kind === 'calc') {
            ctx.save();
            ctx.globalAlpha = 0.9 - 0.5 * frac;
            circle(q.x, q.y, 11 + 11 * ((frac * 2) % 1), null, C.task, 2);
            ctx.restore();
          } else {
            circle(q.x, q.y, 5.6, C.task, C.bg, 2.1);
            arrow(a, b, frac, 4, C.bg);
          }
        }
      }
    }
    const overlay =
      compare && otherPoint && $('dyn').open && !sgp() && !mesh && !mission && dots && ids.has(probe);
    if (solo() && dots && !mission && !mesh) {
      for (const nd of pos)
        if (!overlay || nd.tag !== probe) label(nd.id, nd.tag + ' · ' + km(nd.r - R));
      if (pos.length === 1 && rings) {
        const nd = pos[0],
          p = net.planes[0],
          l = p.orbit;
        const landmark = (arg, r, name) => {
          const X = r * cos(arg),
            Y = r * sin(arg);
          const loc = { x: X * p.ex[0] + Y * p.ey[0], y: X * p.ex[1] + Y * p.ey[1], z: Y * p.ey[2], r };
          const q = projected(loc, cam, r0);
          if (blocked(q) || !onScreen(q)) return;
          if (hypot(q.x - coords[0].x, q.y - coords[0].y) < 14 && !blocked(coords[0])) {
            if (hypot(nd.x - loc.x, nd.y - loc.y, nd.z - loc.z) < 0.01 && labels[0])
              labels[0].text = name + ' · ' + km(nd.r - R);
            return;
          }
          circle(q.x, q.y, 3.8, C.bg, C.fg, 1.35);
          obstacles.push(q);
          labels.push({ q, text: name });
        };
        if (l.e) {
          landmark(l.w * rad, (R + l.h) * (1 - l.e), '近地点');
          landmark(l.w * rad + PI, (R + l.h) * (1 + l.e), '远地点');
        } else if (!equator(l)) landmark(0, R + l.h, '升交点');
      }
    }
    if (manualBoards() && !mission && !mesh && dots && ids.has(selectedUnit())) {
      const tag = selectedUnit(),
        id = ids.get(tag),
        q = coords[id];
      if (!blocked(q) && onScreen(q)) {
        marker(q, edit, 5.5, 1, C.fg);
        label(id, tag + ' · ' + boards(edit, pos[id].p, pos[id].s) + ' 块');
      }
    }
    if (overlay) {
      const id = ids.get(probe),
        a = coords[id],
        b = projected(otherPoint, cam, r0),
        j = prop === 'j2';
      const apart = hypot(b.x - a.x, b.y - a.y) > 9,
        visA = !blocked(a) && onScreen(a),
        visB = !blocked(b) && onScreen(b);
      if (visB && (!visA || apart)) {
        circle(b.x, b.y, 4.6, C.bg, C.cross, 2);
        obstacles.push(b);
        labels.unshift({ q: b, text: j ? '二体' : 'J₂' });
      }
      if (visA) {
        marker(a, pos[id].layer, 5, 1, C.fg);
        obstacles.push(a);
        labels.unshift({
          q: a,
          text: probe + ' · ' + (apart || !visB ? (j ? 'J₂' : '二体') : '二体 / J₂'),
        });
      }
    }
    axesMark();
    if (labels.length) annotate(labels, obstacles, lines);
  }
  const span = (s, cls = '') => {
    const el = document.createElement('span');
    el.className = cls;
    el.textContent = s;
    return el;
  };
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
  const decimals = (v, n = 3) => String(Number(v.toFixed(n)));
  const epochText = () =>
    (sgp() ? new Date(clockEpoch()).toISOString().slice(0, 23) : iso(clockEpoch())).replace('T', ' ') +
    ' UTC';
  function changeSlider(k, x) {
    const l = cfg[edit];
    if (other[k]) opt[k] = x;
    else if (k === 'unit') l.units = l.units.slice(0, one) + x + l.units.slice(one + 1);
    else if (k === 'dx' || k === 'du') {
      l.offset[plane] ??= [0, 0];
      l.offset[plane][k === 'dx' ? 0 : 1] = x;
    } else {
      if (k === 'h' && (elements || ell(l))) x -= R;
      l[k] = x;
      l.f = min(l.f, l.p - 1);
      l.qty = min(l.qty, l.p * l.s);
      if (k === 'e' || k === 'i') Object.assign(l, orbitCopy(l));
      plane = clip(plane, 1, max(1, l.p - 1));
    }
    pause();
    cancelTask();
    inspect = '';
    zoom = false;
    refreshControls();
    schedule();
  }
  function addSlider(holder, k, d) {
    const label = document.createElement('label'),
      row = span('', 'os-split'),
      name = span(d[0]),
      out = document.createElement('output'),
      el = document.createElement('input');
    el.type = 'range';
    el.className = 'form-range';
    el.id = 'os-r-' + k;
    label.className = 'form-label';
    label.htmlFor = el.id;
    label.id = 'os-field-' + k;
    el.min = d[1];
    el.max = d[2];
    el.step = d[3];
    el.setAttribute('aria-label', d[0]);
    out.htmlFor = el.id;
    out.id = 'os-val-' + k;
    name.id = 'os-label-' + k;
    row.append(name, out);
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
    $('val-' + k).textContent = shown;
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
    const bad = format === 'mee' && l.i === 180;
    $('vector').hidden = format === 'kep';
    if (format === 'kep') return;
    const state = format === 'mee' ? toMEE(l) : kepler(l, l.o * rad, meanAtEpoch(l), 0);
    const sig = [format, edit, ...state].join('/');
    if (formKey !== sig) {
      formKey = sig;
      for (let j = 0; j < 6; j++) {
        const input = $('v' + j),
          num = Number(state[j].toFixed(11));
        input.previousElementSibling.textContent = formats[format][j];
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
      const y = format === 'rv' ? cartesian(v) : fromMEE(v);
      if (!Object.values(y).every(finite) || y.e >= 1 || y.h < 249.999999 || y.h > 3000.000001)
        throw Error('需为椭圆或圆轨道，半长轴限 6621 至 9371 km。');
      if (y.h - (R + y.h) * y.e < 199.99999) throw Error('近地点高度需至少为 200 km。');
      if (format === 'mee' && y.i === 180) throw Error('倾角 180° 时请选择笛卡尔状态。');
      y.h = clip(y.h, 250, 3000);
      Object.assign(cfg[edit], y);
      t = 0;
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
      const l = cfg[k],
        name = 'ABC'[k] + ' 层';
      if (!solo() && l.p > 1 && equator(l)) warnings.push(name + '各轨道面均在赤道面');
      if (!solo() && !ell(l) && minDistance(l) < 0.001)
        warnings.push(name + '二体模型下一圈内有星位重合');
      for (const j of use)
        if (j > k) {
          const b = cfg[j];
          if (abs(l.h - b.h) <= l.e * (R + l.h) + b.e * (R + b.h))
            warnings.push('ABC'[k] + '、' + 'ABC'[j] + ' 高度范围重叠，需另做交会分析');
        }
    }
    showError('alert', warnings.join(' · '));
  }
  function editor() {
    const l = cfg[edit],
      design = !cards && !elements,
      custom = l.kind === 'free',
      eq = equator(l),
      ellip = ell(l),
      kep = elements && format === 'kep';
    $('params').classList.toggle('os-empty', !any());
    $('tlebox').hidden = !sgp();
    for (const id of ['modes', 'head', 'remark', 'metrics']) $(id).hidden = sgp();
    $('chooser').hidden = !dual();
    $('cardbox').hidden = sgp() || !cards;
    $('statebox').hidden = sgp() || !elements;
    $('onebox').hidden = !manualBoards();
    $('layoutbox').hidden = sgp() || !design;
    $('overrides').hidden = sgp() || !design || !custom || l.p < 2;
    $('mainparams').hidden = sgp() || (elements && !kep);
    $('alert').hidden = true;
    if (sgp()) {
      $('tleinfo').textContent =
        tle.tag + ' · ' + epochText() + ' · ' + (tau / tle.rec.no).toFixed(2) + ' min';
      return;
    }
    if (!any()) {
      $('remark').textContent = '当前未启用轨道层';
      return;
    }
    for (let i = 0; i < 3; i++) {
      $('tab' + i).hidden = !layers[i];
      $('tab' + i).setAttribute('aria-pressed', edit === i);
    }
    for (const [name, b] of [
      ['design', design],
      ['elements', elements],
      ['cards', cards],
    ])
      $(name).setAttribute('aria-pressed', b);
    $('layout').value = l.kind;
    $('format').value = format;
    $('policyselect').value = l.policy;
    $('seed').checked = seed;
    const period = (tau * sqrt((R + l.h) ** 3 / mu)) / 60,
      T = l.p * l.s,
      fmt = custom ? T + ' 颗' : deg(l.i) + ' ' + T + '/' + l.p + '/' + l.f;
    const head = span(names[edit]),
      icon = document.createElement('i');
    icon.className = symbols[edit];
    head.prepend(icon);
    $('head').replaceChildren(
      head,
      span(elements ? makeTag(edit, 0, 0) : fmt),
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
    if (cards && l.policy !== 'none') {
      if (['scatter', 'cluster'].includes(l.policy)) show.add('qty');
      if (manualBoards()) {
        const sel = $('one'),
          key = edit + '/' + l.p + '/' + l.s;
        if (floor(one / 24) >= l.p || one % 24 >= l.s) one = 0;
        if (sel.dataset.key !== key) {
          const choices = [];
          for (let p = 0; p < l.p; p++)
            for (let s = 0; s < l.s; s++)
              choices.push(new Option(makeTag(edit, p, s), String(p * 24 + s)));
          sel.replaceChildren(...choices);
          sel.dataset.key = key;
        }
        sel.value = String(one);
        show.add('unit');
      } else show.add('count');
      show.add('latency');
    }
    $('mainparams').classList.toggle('os-compact', !cards);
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
      else if (key === 'u') slider(key, v, ellip ? '真近点角 ν₀' : eq ? '真经度 λ₀' : '纬度幅角 u₀');
      else if (key === 'f') slider(key, v, null, { max: l.p - 1 });
      else if (key === 'e') slider(key, v, null, { max: maxE(l.h) });
      else if (key === 'qty') slider(key, v, null, { max: T });
      else if (key === 'unit') slider(key, Number(l.units?.[one] || 0));
      else slider(key, v);
    }
    if (elements) vectorEditor(l);
    if (!$('overrides').hidden) {
      const pick = $('plane');
      if (pick.options.length !== l.p - 1)
        pick.replaceChildren(
          ...Array.from({ length: l.p - 1 }, (_, i) => new Option('轨道面 ' + (i + 2), String(i + 1))),
        );
      pick.value = String(plane);
      slider('dx', l.offset[plane]?.[0] || 0);
      slider('du', l.offset[plane]?.[1] || 0);
    }
    let detail = [],
      remark = '';
    if (cards) {
      let count = 0,
        total = 0;
      for (let p = 0; p < l.p; p++)
        for (let s = 0; s < l.s; s++) {
          const n = boards(edit, p, s);
          if (n) count++;
          total += n;
        }
      $('boardstats').textContent = count + ' / ' + T + ' 颗装板 · 共 ' + total + ' 块';
      const n = manualBoards() ? Number(l.units?.[one] || 0) : count ? l.count : 0;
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
          ? edit === 1
            ? '每星装板'
            : edit === 0 && layers[1]
              ? 'A 层专职通信'
              : '每面首星装板'
          : manualBoards()
            ? '逐星配置'
            : '按层配置';
      remark = '外圈标出装板星 · ' + policy;
    } else if (elements) {
      const dh = (R + l.h) * l.e;
      detail = ellip ? ['近地点 ' + km(l.h - dh), '远地点 ' + km(l.h + dh)] : ['圆轨道 · ' + km(l.h)];
      remark =
        format === 'mee'
          ? '顺行型 MEE · L 为真经度'
          : format === 'rv'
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
        detail.push('ΔΩ ' + deg(spacing / l.p), 'Δ' + (ellip ? 'M' : 'u') + ' ' + deg(phaseStep(l)));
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
    if (!sgp() && !layers[edit]) edit = first();
    const showNet = mesh || mission;
    $('layers').hidden = sgp();
    $('example').hidden = sgp();
    $('comparebox').hidden = sgp() || !any() || mesh || mission || !dots;
    $('compare').checked = compare;
    for (let k = 0; k < 3; k++) $('layer' + k).checked = layers[k];
    for (const k of ['mesh', 'mission']) $(k).disabled = !any();
    for (const [id, b] of Object.entries({ mesh, mission, boost, rings, dots, along, side, cross }))
      $(id).checked = b;
    $('face').hidden = !any() || (!solo() && !elements);
    $('run').disabled = !any();
    $('time').disabled = !any();
    $('viewframe').disabled = !any();
    $('prop').value = prop;
    $('viewframe').value = viewframe;
    $('epoch').disabled = sgp();
    $('epoch').value = iso(clockEpoch());
    $('main').classList.toggle('os-service', showNet);
    for (const id of ['legend', 'links', 'topo', 'more']) $(id).hidden = !showNet;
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
      $(id).hidden = !mission;
    $('viewwrap').hidden = !mesh;
    $('samekey').hidden = !mesh || viz === 'between';
    $('samekey').className = dual() ? 'os-both' : first() === 1 ? 'os-just-b' : '';
    $('samekey').firstElementChild.style.borderColor = dual()
      ? 'var(--muted-foreground)'
      : layerColor(first());
    $('crosskey').hidden = !mesh || !dual() || viz === 'internal';
    $('cross').parentElement.hidden = $('crossrule').hidden = !dual();
    $('opt-near').disabled = !mission;
    for (const id of ['opt-cross', 'opt-intra']) $(id).disabled = !dual();
    if ((!dual() && ['between', 'internal'].includes(viz)) || (!mission && viz === 'near')) viz = 'all';
    $('view').value = viz;
    $('options').textContent = mission ? '地面站、链路与任务设置' : '星间链路设置';
    const a = $('access');
    a.replaceChildren(
      new Option('默认 · ' + names[first()], 'auto'),
      ...active().map((k) => new Option(names[k], String(k))),
      new Option('全部启用层', 'all'),
    );
    if (access !== 'all' && access !== 'auto' && !layers[Number(access)]) access = 'auto';
    a.value = access;
    for (const [k, d] of Object.entries(other)) {
      slider(k, opt[k], null, { text: ['lat', 'lon'].includes(k) ? coord(opt[k], k) : opt[k] + d[4] });
      $('field-' + k).hidden = !mission && k !== 'reach';
    }
    editor();
    axisLabels();
  }
  function updateChoice() {
    if (!mesh) {
      inspect = '';
      $('inspector').hidden = true;
      return;
    }
    const el = $('view'),
      key = cfg.map((l, i) => (layers[i] ? l.p + '/' + l.s : 'off')).join(',');
    if (el.dataset.key !== key) {
      for (const g of el.querySelectorAll('optgroup')) g.remove();
      for (const k of [0, 1, 2]) {
        if (!layers[k]) continue;
        const g = document.createElement('optgroup');
        g.label = names[k] + ' 的邻星';
        for (const u of net.pos)
          if (u.layer === k) g.append(new Option(u.tag + ' 的邻星', 'node:' + u.tag));
        el.append(g);
      }
      el.dataset.key = key;
    }
    if (!net.ids.has(inspect)) inspect = '';
    const val = inspect ? 'node:' + inspect : viz;
    if (el.value !== val) el.value = val;
    $('inspector').hidden = !inspect;
    if (!inspect) return;
    const id = net.ids.get(inspect),
      u = net.pos[id],
      list = [[], [], []];
    for (const e of net.graph[id]) list[e.kind].push(net.pos[e.i === id ? e.j : e.i].tag);
    $('selname').textContent = inspect + '  ·  ' + km(u.r - R);
    $('neighbors').textContent =
      list
        .map((v, k) => (v.length ? ['同面 ', '邻面 ', '跨层 '][k] + v.join('、') : ''))
        .filter(Boolean)
        .join('　') || '当前没有相连的邻星';
    $('pin').hidden = !mission || !finite(u.calc);
    $('pin').textContent = goal === inspect ? '改为自动选星' : '指定为计算目标';
  }
  function routeSummary() {
    if (!mission) return;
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
          on && active.from !== active.to && (active.from === view[j - 1] || active.to === view[j - 1]);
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
    $('result').textContent = fail ? '无法送达' : '单程星间 ' + ways.length + ' 跳 · 往返 ' + ms(total);
    $('result').classList.toggle('text-destructive', fail);
    $('play').disabled = fail;
    $('prev').disabled = fail || stage < 0;
    $('next').disabled = fail || stage >= steps.length;
    $('play').textContent =
      play === 'task' ? '暂停任务' : stage < 0 || fail ? '播放任务' : !active ? '重播任务' : '继续播放';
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
        span('请求 ' + opt.size + ' kB · 返回 1 kB'),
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
  function readout() {
    if (!net) return;
    const { ids, pos } = net,
      ref = reference(),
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
    if (!ids.has(probe)) probe = pos.find((u) => u.layer !== ref.layer)?.tag || pos[1]?.tag || ref.tag;
    if (pick.value !== probe) pick.value = probe;
    const nd = pos[ids.get(probe)],
      rt = rtBasis(ref.ri, ref.vi),
      dr = minus(nd.ri, ref.ri),
      dv = minus(nd.vi, ref.vi);
    const rel = rt.map((e) => dot(e, dr)),
      vel = rt.map((e) => dot(e, dv)),
      H = hypot(...vec(ref.ri, ref.vi));
    const an = prop === 'j2' ? (-2 * mu * coeff * ref.ri[2] * rt[2][2]) / ref.r ** 5 : 0;
    const rotate = vec([(ref.r * an) / H, 0, H / (ref.r * ref.r)], rel);
    const out = minus(vel, rotate);
    const sv = cartesian([...nd.ri, ...nd.vi], sgp() ? 398600.8 : mu);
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
      [sgp() ? 'TEME' : 'ECI', nd.ri, nd.vi],
      [sgp() ? '近似地固' : 'ECEF', nd.rf, nd.vf],
      ['相对 RTN', rel, out],
    ];
    const tbody = $('triples');
    if (!tbody.children.length)
      for (const row of states) {
        const tr = tbody.insertRow();
        for (let k = 0; k < 3; k++) tr.insertCell();
      }
    for (let k = 0; k < 3; k++) {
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
    if (!sgp()) {
      const l = cfg[nd.layer];
      const simple = prop === 'kepler' ? [...nd.ri, ...nd.vi] : kepler(l, nd.theta, nd.M, t);
      const pert = prop === 'j2' ? [...nd.ri, ...nd.vi] : numerical(l, nd.theta, nd.M, t, nd.tag);
      const dist = hypot(...minus(pert, simple)),
        spd = hypot(...minus(pert.slice(3), simple.slice(3)));
      desc.replaceChildren(
        span('同历元初值 · J₂ 与二体之差'),
        span('位置 ' + dist.toFixed(3) + ' km'),
        span('速度 ' + (spd * 1000).toFixed(3) + ' m/s'),
      );
      if (!equator(l))
        desc.append(span('ΔΩ ' + wrap(cartesian(pert).o - nd.theta / rad).toFixed(4) + '°'));
      const [x, y, z] = zrot(prop === 'kepler' ? pert : simple, -net.gm);
      otherPoint = { x, y, z, r: hypot(x, y, z) };
      $('method').textContent =
        '理想惯性系 · GMST 近似地转 · UTC ≈ UT1 · J₂ 四阶 RK，步长 ' + dtJ + ' s · 未计阻力、日月引力';
    } else {
      const q = tleState(tle.rec, 0);
      if (tle.parts.join() === example.join()) {
        const test = [3988.31022699, 5498.96657235, 0.90055879, -3.290032738, 2.35765282, 6.496623475];
        desc.textContent =
          'Vallado 06251 历元检验 · 位置差 ' + (1000 * hypot(...minus(q, test))).toFixed(5) + ' m';
      } else desc.textContent = 'TLE 历元 ' + new Date(tle.epoch).toISOString();
      $('method').textContent = 'TEME 经 GMST 旋转至近似地固系 · UTC ≈ UT1 · 忽略极移';
    }
  }
  function updateNet() {
    try {
      net = solve();
    } catch (e) {
      if (!sgp()) throw e;
      pause();
      showError('warn', e.message + ' 已回到历元。');
      t = 0;
      net = solve();
    }
    const { pos, stats, visible } = net;
    if ($('time').valueAsNumber !== round(t)) $('time').value = round(t);
    $('date').textContent = iso(clockEpoch() + t * 1000).replace('T', ' ') + ' UTC';
    $('clock').textContent = '+' + tstr(t);
    if (mission) {
      const avail = pos.filter((u) => finite(u.calc));
      setChoices($('goal'), avail, 'go' + avail.map((u) => u.tag).join(','), '自动择优');
      $('goal').value = goal;
      $('ground').textContent =
        coord(opt.lat, 'lat') + ' · ' + coord(opt.lon, 'lon') + ' · 可接入 ' + visible + ' 星';
      const counts = active()
        .map((k) => 'ABC'[k] + ' ' + avail.filter((u) => u.layer === k).length)
        .join(' / ');
      $('policy').textContent =
        '装板星数 ' +
        counts +
        ' · ' +
        (goal === 'auto' ? '自动选择传输与计算总耗时最短的可达星' : '指定执行星 ' + goal);
    }
    if (mesh || mission)
      $('network').textContent =
        '同面 ' + stats[0] + ' · 邻面 ' + stats[1] + (dual() ? ' · 跨层 ' + stats[2] : '') + ' 条';
    $('kind').textContent =
      (!sgp() ? pos.length + ' 星 · ' + net.planes.length + ' 面' : 'TLE ' + tle.tag) +
      ' · ' +
      (boost ? '高度显示 ×2' : '真实比例') +
      ' · 球形地球' +
      (prop === 'kepler' ? '' : ' · 各面首星瞬时密切轨道');
    map.setAttribute(
      'aria-label',
      pos.length +
        ' 颗卫星，' +
        net.planes.length +
        ' 个轨道面。' +
        (mesh ? '点选卫星查看邻星。' : '') +
        (mission ? $('policy').textContent : ''),
    );
    updateChoice();
    routeSummary();
    readout();
  }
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
    const qs = arr.map((i) => projected(net.node(i), m, 1));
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
        t = min(86400, t + dt * 0.06);
        if (t >= 86400) {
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
    inspect = '';
    zoom = false;
    formKey = '';
    if (!any()) {
      mesh = mission = false;
      faceOn = false;
    }
    if (!solo() && !elements) faceOn = false;
    if (solo()) {
      mesh = mission = false;
    }
    refreshControls();
    updateNet();
    if (center && mission) focus();
    draw();
    save();
  }
  function editMode(mode) {
    const wasSolo = solo();
    elements = mode === 'elements';
    cards = mode === 'cards';
    if (elements && seed) {
      mesh = mission = false;
      faceOn = true;
    }
    if (wasSolo && !solo()) faceOn = false;
    probe = '';
    rebuild();
  }
  for (const name of ['design', 'elements', 'cards']) $(name).onclick = () => editMode(name);
  for (let k = 0; k < 3; k++) {
    $('tab' + k).onclick = () => {
      edit = k;
      plane = 1;
      probe = '';
      rebuild();
    };
    $('layer' + k).onchange = () => {
      layers[k] = $('layer' + k).checked;
      if (layers[k]) edit = k;
      else if (edit === k) edit = first();
      plane = 1;
      probe = '';
      goal = 'auto';
      rebuild(mission);
    };
  }
  $('mesh').onchange = () => {
    mesh = $('mesh').checked;
    if (mesh && elements) {
      seed = false;
      faceOn = false;
    }
    rebuild();
  };
  $('mission').onchange = () => {
    mission = $('mission').checked;
    if (mission) {
      savedView = { az, tilt, viewframe, faceOn };
      if (elements) seed = false;
      faceOn = false;
    } else if (savedView) {
      ({ az, tilt, viewframe, faceOn } = savedView);
      savedView = null;
    }
    rebuild(mission);
  };
  $('seed').onchange = () => {
    seed = $('seed').checked;
    faceOn = seed;
    rebuild();
  };
  $('format').onchange = () => {
    format = $('format').value;
    formKey = '';
    editor();
    save();
  };
  $('apply').onclick = applyVector;
  $('policyselect').onchange = () => {
    const l = cfg[edit],
      next = $('policyselect').value;
    if (next === 'manual' && !l.units) {
      const a = Array(576).fill(0);
      for (let p = 0; p < l.p; p++) for (let s = 0; s < l.s; s++) a[p * 24 + s] = boards(edit, p, s);
      l.units = a.join('');
    }
    l.policy = next;
    goal = 'auto';
    one = 0;
    rebuild(mission);
  };
  $('one').onchange = () => {
    one = Number($('one').value);
    editor();
    if (!mission && !mesh && net.ids.has(selectedUnit())) focus([net.ids.get(selectedUnit())]);
    draw();
    save();
  };
  $('layout').onchange = () => {
    const l = cfg[edit],
      next = $('layout').value;
    if (next === 'free' && !l.configured) {
      l.spread = l.kind === 'star' ? 180 : 360;
      l.phase = wrap(phaseStep(l));
      l.configured = true;
    }
    l.kind = next;
    plane = 1;
    rebuild(mission);
  };
  $('plane').onchange = () => {
    plane = Number($('plane').value);
    editor();
    save();
  };
  $('along').onchange = () => {
    along = $('along').checked;
    rebuild(mission);
  };
  $('side').onchange = () => {
    side = $('side').checked;
    rebuild(mission);
  };
  $('cross').onchange = () => {
    cross = $('cross').checked;
    rebuild(mission);
  };
  $('access').onchange = () => {
    access = $('access').value;
    rebuild(mission);
  };
  $('epoch').onchange = () => {
    const field = $('epoch'),
      v = Date.parse(field.value + 'Z');
    if (sgp() || !finite(v) || !field.validity.valid) {
      field.value = iso(clockEpoch());
      return;
    }
    epoch = v;
    t = 0;
    rebuild(mission);
  };
  function centerProbe() {
    if (!compare || mesh || mission || !net.ids.has(probe)) return;
    if (viewframe === 'fixed' && !faceOn) {
      const u = net.pos[net.ids.get(probe)];
      az = atan2(u.y, u.x) / rad;
      tilt = atan2(u.z, hypot(u.x, u.y)) / rad;
    }
  }
  $('probe').onchange = () => {
    probe = $('probe').value;
    readout();
    centerProbe();
    draw();
    save();
  };
  $('compare').onchange = () => {
    compare = $('compare').checked;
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
    faceOn = false;
    if (next === 'rtn') {
      az = 30;
      tilt = 28;
    }
    draw();
    save();
  };
  let beforeTLE = null;
  function tleInput() {
    try {
      tle = parseTLE($('tle').value);
      linesTLE = tle.parts;
      showError('tleerr');
      showError('warn');
      t = 0;
      rebuild();
    } catch (e) {
      showError('tleerr', e.message);
    }
  }
  function switchProp(next) {
    showError('warn');
    if (next === 'sgp') {
      try {
        tle = parseTLE(linesTLE.join(String.fromCharCode(10)));
      } catch (e) {
        $('prop').value = prop;
        showError('warn', e.message);
        return;
      }
      $('tle').value = linesTLE.join(String.fromCharCode(10));
      beforeTLE = { mesh, mission, t, az, tilt, faceOn, probe, goal, viewframe, edit };
      mesh = mission = false;
      probe = '';
      faceOn = true;
      t = 0;
      showError('tleerr');
    } else if (sgp()) {
      if (beforeTLE) ({ mesh, mission, t, az, tilt, faceOn, probe, goal, viewframe, edit } = beforeTLE);
      else {
        t = 0;
        faceOn = false;
        probe = '';
      }
      beforeTLE = null;
    }
    prop = next;
    $('viewframe').options[1].textContent = sgp() ? '惯性 TEME' : '惯性 ECI';
    rebuild();
  }
  $('loadtle').onclick = tleInput;
  $('prop').onchange = () => switchProp($('prop').value);
  function setView(a, b, face = false) {
    faceOn = face;
    zoom = false;
    az = a;
    tilt = b;
    draw();
    save();
  }
  $('oblique').onclick = () => setView(82, 24);
  $('equator').onclick = () => setView(viewframe === 'rtn' ? 0 : 82, 0);
  $('face').onclick = () => setView(az, tilt, true);
  $('dots').onchange = () => {
    dots = $('dots').checked;
    if (!dots && !rings) {
      rings = true;
      $('rings').checked = true;
    }
    $('comparebox').hidden = sgp() || !any() || mesh || mission || !dots;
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
    zoom = false;
    if (t >= 86400) t = 0;
    updateNet();
    draw();
    $('run').textContent = '暂停轨道';
    startRun('orbit');
  };
  $('time').oninput = () => {
    pause();
    cancelTask();
    t = $('time').valueAsNumber;
    $('clock').textContent = tstr(t);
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
    inspect = '';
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
    inspect = '';
    updateChoice();
    stepTo(stage + delta, 0.5);
  }
  $('prev').onclick = () => manual(-1);
  $('next').onclick = () => manual(1);
  function lookAt(tag, center) {
    sync();
    pause();
    cancelTask();
    inspect = tag;
    updateChoice();
    if (center && inspect) {
      faceOn = false;
      changeBasis('fixed');
      const u = net.pos[net.ids.get(inspect)];
      az = atan2(u.y, u.x) / rad;
      tilt = atan2(u.z, hypot(u.x, u.y)) / rad;
    }
    routeSummary();
    draw();
    save();
  }
  $('view').onchange = () => {
    const v = $('view').value;
    if (v.startsWith('node:')) lookAt(v.slice(5), true);
    else {
      viz = v;
      refreshControls();
      lookAt('', false);
    }
  };
  function target(value) {
    sync();
    pause();
    cancelTask();
    inspect = '';
    goal = value;
    refreshControls();
    updateNet();
    focus();
    draw();
    save();
  }
  $('goal').onchange = () => target($('goal').value);
  $('pin').onclick = () => target(inspect === goal ? 'auto' : inspect);
  $('unpick').onclick = () => {
    lookAt('', false);
    if (mission) focus();
    draw();
    save();
  };
  $('boost').onchange = () => {
    boost = $('boost').checked;
    updateNet();
    draw();
    save();
  };
  $('rings').onchange = () => {
    rings = $('rings').checked;
    if (!rings && !dots) {
      dots = true;
      $('dots').checked = true;
    }
    $('comparebox').hidden = sgp() || !any() || mesh || mission || !dots;
    draw();
    save();
  };
  function taskView(close) {
    sync();
    inspect = '';
    zoom = close;
    updateChoice();
    focus();
    if (stage >= 0) keepInView();
    draw();
    save();
  }
  $('focus').onclick = () => taskView(false);
  $('close').onclick = () => taskView(!zoom);
  $('polar').onclick = () => setView(82, 90);
  let pointer = null,
    dragFrame = 0;
  map.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    let a = az,
      b = tilt;
    if (faceOn) {
      const [x, y, z] = frameAxes().map((axis) => dot(axis, cam.slice(5, 8)));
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
    faceOn = false;
    az = wrap(pointer.a - (dx * 170) / w / mag);
    tilt = clip(pointer.b + (dy * 170) / w / mag, -90, 90);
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
    if (!mesh && !manualBoards()) return;
    const r = map.getBoundingClientRect(),
      x = e.clientX - r.left - w / 2 - shiftX,
      y = e.clientY - r.top - w / 2 - shiftY;
    let near = e.pointerType === 'touch' ? 17 : 11,
      id = -1;
    for (const mark of sprites) {
      const d = hypot(mark.q.x - x, mark.q.y - y);
      if (d <= near) {
        near = d;
        id = mark.id;
      }
    }
    const next = id < 0 ? '' : net.pos[id].tag;
    if (!mesh && manualBoards()) {
      const sat = net.pos[id];
      if (sat && sat.layer === edit) {
        one = sat.p * 24 + sat.s;
        editor();
        draw();
        save();
      }
      return;
    }
    if (next || inspect) lookAt(next === inspect ? '' : next, false);
  };
  map.onpointercancel = map.onlostpointercapture = () => {
    pointer = null;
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
  function save() {
    const modelContent = {
      version,
      layers: layers.slice(),
      cfg: JSON.parse(JSON.stringify(cfg)),
      opt: { ...opt },
      access,
      mesh,
      mission,
      along,
      side,
      cross,
      goal,
      epoch,
      epochUTC: epochText(),
      t,
      prop,
      viewframe,
      edit,
      elements,
      seed,
      cards,
      format,
      probe,
    };
    if (sgp()) modelContent.catalog = tle.tag;
    const privateContent = {
      linesTLE: linesTLE.slice(),
      plane,
      one,
      inspect,
      viz,
      rings,
      dots,
      boost,
      az,
      tilt,
      zoom,
      faceOn,
      compare,
      details: $('more').open,
      readout: $('dyn').open,
    };
    const snapshot = { modelContent, privateContent };
    lastSnapshot = JSON.stringify(snapshot);
    try {
      localStorage.setItem(version, lastSnapshot);
    } catch {}
  }

  function restore(state) {
    pause();
    cancelTask();
    if (queued) {
      cancelAnimationFrame(queued);
      queued = 0;
    }
    const valid = state?.modelContent?.version === version,
      m = valid ? state.modelContent : {},
      v = (valid && state.privateContent) || {};
    const bool = (x, d = false) => (typeof x === 'boolean' ? x : d);
    beforeTLE = null;
    savedView = null;
    formKey = '';
    showError('warn');
    showError('tleerr');
    cfg = base.map((l, i) => validLayer(l, m.cfg?.[i]));
    layers = cfg.map((_, i) => bool(m.layers?.[i], i === 0));
    opt = Object.fromEntries(
      Object.entries(other).map(([k, d]) => [k, numeric(m.opt?.[k], d[1], d[2], d[5])]),
    );
    elements = bool(m.elements);
    cards = !elements && bool(m.cards);
    seed = bool(m.seed, true);
    epoch = numeric(
      m.epoch,
      Date.UTC(1957, 0, 1),
      Date.UTC(2099, 11, 31, 23, 59, 59),
      Date.UTC(2027, 0, 1, 13),
    );
    t = numeric(m.t, 0, 86400, 0);
    edit = oneOf(m.edit, [0, 1, 2], 0);
    if (!layers[edit]) edit = max(0, layers.indexOf(true));
    plane = round(numeric(v.plane, 1, max(1, cfg[edit].p - 1), 1));
    one = round(numeric(v.one, 0, 575, 0));
    prop = oneOf(m.prop, ['kepler', 'j2', 'sgp'], 'kepler');
    linesTLE =
      Array.isArray(v.linesTLE) &&
      v.linesTLE.length === 2 &&
      v.linesTLE.every((s) => typeof s === 'string' && s.length === 69)
        ? v.linesTLE
        : example.slice();
    $('tle').value = linesTLE.join(String.fromCharCode(10));
    if (sgp()) {
      try {
        tle = parseTLE($('tle').value);
      } catch (e) {
        prop = 'kepler';
        t = 0;
        if (!window.satellite) {
          showError('warn', 'SGP4 库加载失败');
        } else linesTLE = example.slice();
        showError('warn', e.message);
      }
    }
    $('viewframe').options[1].textContent = sgp() ? '惯性 TEME' : '惯性 ECI';
    mesh = any() && !solo() && bool(m.mesh);
    mission = any() && !solo() && bool(m.mission);
    rings = bool(v.rings, true);
    dots = !rings || bool(v.dots, true);
    along = bool(m.along, true);
    side = bool(m.side, true);
    cross = bool(m.cross, true);
    format = oneOf(m.format, ['kep', 'rv', 'mee'], 'kep');
    access = oneOf(m.access, ['auto', '0', '1', '2', 'all'], 'auto');
    goal = textValue(m.goal) || 'auto';
    inspect = textValue(v.inspect);
    probe = textValue(m.probe);
    viz = oneOf(v.viz, ['all', 'near', 'between', 'internal'], 'all');
    viewframe = oneOf(m.viewframe, ['fixed', 'inertial', 'rtn'], 'fixed');
    boost = bool(v.boost);
    zoom = mission && bool(v.zoom);
    faceOn = any() && bool(v.faceOn);
    compare = bool(v.compare);
    az = numeric(v.az, -180, 180, 82);
    tilt = numeric(v.tilt, -90, 90, 24);
    $('more').open = bool(v.details);
    $('dyn').open = bool(v.readout);
    refreshControls();
    fit();
    updateNet();
    draw();
  }
  $('more').querySelector('summary').onclick = () => setTimeout(save, 0);
  const params = new URLSearchParams(location.search);
  const opened = Number(params.get('from'));
  let startup = null;
  try {
    startup = JSON.parse(localStorage.getItem(version));
  } catch {}
  if (params.get('from') === 'design') {
    try {
      const d = JSON.parse(decodeURIComponent(location.hash.slice(1)));
      if (Array.isArray(d.layers) && d.layers.length >= 1 && d.layers.length <= 3) {
        const fields = ['h', 'i', 'p', 's', 'f', 'kind', 'o', 'u'];
        const cfgIn = d.layers.map((l) => ({
          ...Object.fromEntries(fields.map((k) => [k, l[k]])),
          e: 0,
          w: 0,
        }));
        startup = {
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
        const info = document.getElementById('imported');
        info.hidden = false;
        info.textContent =
          '已带入设计篇的轨道层、地面站、历元和时刻。A、B、C 对应第 1、2、3 层。通信与算力角色采用实验室示例配置。';
        document.getElementById('home').href = '../design/index.html?lesson=' + numeric(d.n, 8, 12, 12);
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
      start = day + Math.round((full(201 - sidereal(day) / rad) / 360) * 86164.0905) * 1000;
    startup = {
      modelContent: { version, cfg: [l], epoch: start, t: time, elements: opened <= 5, seed: false },
      privateContent: {
        az: wrap(103 - (time * spin) / rad),
        tilt: 16,
        faceOn: opened === 4 || opened === 5,
      },
    };
    document.getElementById('imported').hidden = false;
    document.getElementById('home').href =
      '../index.html?' + new URLSearchParams({ ...l, lesson: opened, t: time });
  }
  palette();
  restore(startup);
  document.getElementById('defaults').onclick = () => {
    restore(null);
    save();
    document.getElementById('imported').hidden = true;
    history.replaceState(null, '', location.pathname);
  };
  const repaint = () => {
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
