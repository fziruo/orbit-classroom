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
  function planeStep({ kind, p }) {
    return (kind === 'star' ? 180 : 360) / p;
  }
  function phaseStep({ p, s, f }) {
    return (360 * f) / (p * s);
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
  // Plane and satellite indices start at zero. For ellipses, phase is mean anomaly.
  function state(l, t = 0, plane = 0, slot = 0) {
    return kepler(
      l,
      (l.o + planeStep(l) * plane) * rad,
      meanAtEpoch(l) + rad * (phaseStep(l) * plane + (360 * slot) / l.s),
      t,
    );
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
