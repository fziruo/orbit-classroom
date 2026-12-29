/* Public teaching model. Angles in degrees, distance in km, time in seconds.
   Node and browser use the same functions, including the advanced lab. */
(function (scope) {
  'use strict';
  const R = 6371,
    mu = 398600.4418,
    rad = Math.PI / 180,
    tau = 2 * Math.PI;
  const { cos, sin, atan2, sqrt, hypot } = Math;
  const period = (a) => tau * sqrt(a ** 3 / mu);
  const speed = (a, radius = a) => sqrt(mu * (2 / radius - 1 / a));
  const wrap = (a) => ((a % 360) + 360) % 360;
  const wrapSigned = (a) => wrap(a + 180) - 180;
  function planeStep({ kind, p, spread }) {
    if (kind === 'free') return spread / p;
    return (kind === 'star' ? 180 : 360) / p;
  }
  function phaseStep({ kind, p, s, f, phase }) {
    if (kind === 'free') return phase;
    return (360 * f) / (p * s);
  }
  // Plane offsets are [RAAN, phase] in degrees. Free layouts can bias each plane.
  function separation(l, p) {
    return l.kind === 'free' ? (l.spread * p) / l.p + (l.offset?.[p]?.[0] || 0) : p * planeStep(l);
  }
  function phaseOffset(l, p) {
    return p * phaseStep(l) + (l.kind === 'free' ? l.offset?.[p]?.[1] || 0 : 0);
  }
  // UTC milliseconds to approximate Greenwich mean sidereal angle (radians).
  function gmst(time) {
    const d = time / 86400000 - 10957.5,
      T = d / 36525;
    return wrap(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T ** 3 / 38710000) * rad;
  }
  // Minimum distance (km) over one revolution for equal-radius circular orbits.
  // Walker symmetry fixes the first plane. Biased planes require all pairs.
  function minSpacing(l) {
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
          mind = Math.min(mind, (R + l.h) * sqrt(Math.max(0, 2 * (1 - q))));
        }
    return mind;
  }
  function meanAtEpoch({ u, e }) {
    const v = u * rad;
    if (!e) return v;
    const E = atan2(sqrt(1 - e * e) * sin(v), e + cos(v));
    return E - e * sin(E);
  }
  function axes(i, O) {
    return [
      [cos(O), sin(O), 0],
      [-cos(i) * sin(O), cos(O) * cos(i), sin(i)],
    ];
  }
  // M is the mean anomaly at epoch, or argument of latitude on a circle.
  // theta and M in radians, matching the numerical propagator in the lab.
  function kepler(l, theta, M, dt) {
    const a = R + l.h,
      e = l.e,
      n = sqrt(mu / a ** 3),
      b = sqrt(1 - e * e),
      m = M + n * dt;
    let E = m;
    for (let it = 0; it < 12 && e; it++) {
      const q = (E - e * sin(E) - m) / (1 - e * cos(E));
      E -= q;
      if (Math.abs(q) < 1e-14) break;
    }
    const a1 = (a * n) / (1 - e * cos(E)),
      X = a * (cos(E) - e),
      Y = a * b * sin(E);
    const V = -a1 * sin(E),
      W = a1 * b * cos(E);
    const [ex, ey] = axes(l.i * rad, theta),
      cw = cos(l.w * rad),
      sw = sin(l.w * rad);
    const out = [];
    for (let j = 0; j < 3; j++) {
      const P = cw * ex[j] + sw * ey[j],
        Q = cw * ey[j] - sw * ex[j];
      out[j] = P * X + Q * Y;
      out[j + 3] = P * V + Q * W;
    }
    return out;
  }
  function initialAnomaly(l, p, s) {
    return meanAtEpoch(l) + rad * (phaseOffset(l, p) + (360 * s) / l.s);
  }
  // Plane and satellite indices start at zero. For ellipses, phase is mean anomaly.
  function state(l, t = 0, plane = 0, slot = 0) {
    return kepler(l, (l.o + separation(l, plane)) * rad, initialAnomaly(l, plane, slot), t);
  }
  function metrics(l, t = 0) {
    const rv = state(l, t),
      a = R + l.h,
      r = hypot(...rv.slice(0, 3));
    return {
      r,
      altitude: r - R,
      a,
      perigee: a * (1 - l.e) - R,
      apogee: a * (1 + l.e) - R,
      latitude: Math.asin(Math.min(1, Math.max(-1, rv[2] / r))) / rad,
      speed: speed(a, r),
      period: period(a),
      maxLat: Math.min(l.i, 180 - l.i),
      planeStep: planeStep(l),
      phaseStep: phaseStep(l),
      total: l.p * l.s,
      slots: 360 / l.s,
    };
  }
  const api = {
    R,
    mu,
    rad,
    tau,
    period,
    speed,
    wrap,
    wrapSigned,
    gmst,
    minSpacing,
    separation,
    phaseOffset,
    initialAnomaly,
    planeStep,
    phaseStep,
    meanAtEpoch,
    axes,
    kepler,
    state,
    metrics,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else scope.Orbit = api;
})(globalThis);
