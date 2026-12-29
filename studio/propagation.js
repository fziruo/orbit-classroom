/* Orbit conversions, J₂ integration and TLE propagation. Positions in km, velocities in km/s. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const Orbit = isNode ? require('../src/mechanics.js') : root.Orbit;
  const satellite = isNode ? require('../vendor/satellite-6.0.1.min.js') : root.satellite;
  const { R, mu, rad, wrap, axes, kepler } = Orbit;
  const { PI, cos, sin, atan2, hypot, sqrt, abs, floor } = Math;
  const finite = Number.isFinite;
  const example = [
    '1 06251U 62025E   06176.82412014  .00008885  00000-0  12808-3 0  3985',
    '2 06251  58.0579  54.0425 0030035 139.1568 221.1854 15.56387291  6774',
  ];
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
    for (const key of ['o', 'w', 'u']) l[key] = wrap(l[key]);
    return l;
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
    wrap(l.o + l.w + l.u),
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
  // Checkpoints are local to one lab and keyed by both the satellite and its elements.
  function createJ2() {
    const cache = new Map();
    return function numerical(l, theta, M, dt, tag) {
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
    };
  }
  function tleState(rec, dt) {
    const y = satellite.sgp4(rec, dt / 60);
    if (!y?.position || !y?.velocity || rec.error) throw Error('SGP4 在此时刻无有效解。');
    const q = [y.position.x, y.position.y, y.position.z, y.velocity.x, y.velocity.y, y.velocity.z];
    if (!q.every(finite) || hypot(...q.slice(0, 3)) < R) throw Error('轨道已衰减或超出有效范围。');
    return q;
  }
  function parseTLE(input) {
    if (!satellite?.twoline2satrec) throw Error('SGP4 库尚未加载，请稍后重试。');
    const parts = input
      .split('\n')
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
    const rec = satellite.twoline2satrec(...parts),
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
  // Relative velocity includes rotation of the reference satellite's RTN frame.
  function relativeState(ref, nd, prop) {
    const rt = rtBasis(ref.ri, ref.vi),
      dr = minus(nd.ri, ref.ri),
      dv = minus(nd.vi, ref.vi);
    const rel = rt.map((e) => dot(e, dr)),
      vel = rt.map((e) => dot(e, dv)),
      H = hypot(...vec(ref.ri, ref.vi));
    const an = prop === 'j2' ? (-2 * mu * coeff * ref.ri[2] * rt[2][2]) / ref.r ** 5 : 0;
    const rotate = vec([(ref.r * an) / H, 0, H / (ref.r * ref.r)], rel);
    return { position: rel, velocity: minus(vel, rotate) };
  }
  const api = {
    example,
    orbitCopy,
    dot,
    minus,
    zrot,
    rtBasis,
    cartesian,
    toMEE,
    fromMEE,
    relativeState,
    dtJ,
    createJ2,
    tleState,
    parseTLE,
  };
  if (isNode) module.exports = api;
  else root.StudioPropagation = api;
})(globalThis);
