/* Shared numerical model for the design lessons. Times are seconds from epoch.
   Coordinates in this module are Earth-fixed unit vectors unless stated otherwise. */
(function (root) {
  'use strict';
  const O = typeof module === 'object' && module.exports ? require('./mechanics.js') : root.Orbit;
  const { R, rad, tau } = O;
  const { sin, cos, acos, asin, atan2, sqrt, hypot, min, max, abs } = Math;
  const clamp = (x, a, b) => max(a, min(x, b));
  const circuit = (l) => O.period(R + l.h);
  const epoch = Date.UTC(2027, 0, 1, 0);
  const conditions = {
    lat: 35,
    lon: 110,
    el: 10,
    hours: 24,
    dt: 60,
    reach: 6000,
    cross: true,
    budget: 24,
    goal: 50,
    limit: 60,
    connected: 0,
    epoch,
  };
  const missions = {
    standard: { ...conditions },
    polar: { ...conditions, lat: 70, goal: 30, limit: 75 },
    net: { ...conditions, budget: 48, connected: 95, goal: 90, limit: 20 },
  };
  function shell(p = 4, s = 6, overrides = {}) {
    return {
      kind: 'delta',
      h: 550,
      i: 53,
      p,
      s,
      f: p > 1 ? 1 : 0,
      o: 0,
      u: 0,
      e: 0,
      w: 0,
      ...overrides,
    };
  }
  const single = () => [shell(1, 1, { o: 179, u: 51 })];
  const extra = () => shell(2, 4, { h: 950, i: 85, kind: 'star', o: 30, u: 15 });
  function examples() {
    return [[shell(3, 8)], [shell(4, 6)], [shell(6, 4)], [shell(4, 6)]];
  }
  // Maximum surface central angle from subsatellite point at elevation threshold.
  function footprint(h, el) {
    return acos(clamp((R * cos(rad * el)) / (R + h), -1, 1)) - el * rad;
  }
  // A necessary latitude bound, independent of phase, population and longitude.
  function latitudeBand(plan, opts) {
    const bands = plan.map((l, index) => {
      const track = min(l.i, 180 - l.i);
      const half = footprint(l.h, opts.el) / rad;
      return { index, track, half, limit: min(90, track + half) };
    });
    const best = bands.reduce((a, b) => (a.limit >= b.limit ? a : b));
    return { ...best, outside: abs(opts.lat) > best.limit + 1e-9 };
  }
  function gmst(time) {
    const d = time / 86400000 - 10957.5,
      T = d / 36525;
    return (
      O.wrap(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T ** 3 / 38710000) * rad
    );
  }
  function station(lat, lon) {
    return [cos(lat * rad) * cos(lon * rad), cos(lat * rad) * sin(lon * rad), sin(lat * rad)];
  }
  function elements(a) {
    const r = R + a.h;
    return { r, rate: tau / circuit(a), horizon: sqrt(r * r - R * R) };
  }
  // Each circular trajectory is a linear combination of its initial radial
  // and tangential unit vectors. Produce those once using the shared propagator.
  function prepare(plan, opts) {
    const site = station(opts.lat, opts.lon),
      nodes = [],
      candidate = [],
      groups = [];
    for (const [k, l] of plan.entries()) {
      const m = elements(l),
        half = footprint(l.h, opts.el),
        start = nodes.length;
      for (let p = 0; p < l.p; p++)
        for (let s = 0; s < l.s; s++) {
          const q = O.state(l, 0, p, s),
            v = hypot(...q.slice(3)),
            id = nodes.length;
          nodes.push({
            id,
            k,
            p,
            s,
            ...m,
            half,
            threshold: cos(half),
            A: q.slice(0, 3).map((x) => x / m.r),
            B: q.slice(3).map((x) => x / v),
            x: 0,
            y: 0,
            z: 0,
            visible: false,
            dot: 0,
          });
          // One undirected ring per plane and equal-index links between consecutive planes.
          if (l.s > 2 || (l.s === 2 && s === 0))
            candidate.push([id, start + p * l.s + ((s + 1) % l.s)]);
          if (p < l.p - 1) candidate.push([id, id + l.s]);
          else if (l.kind === 'delta' && (l.p > 2 || (l.p === 2 && l.f !== 0)))
            candidate.push([id, start + ((s + l.f) % l.s)]);
        }
      groups.push({ start, end: nodes.length, ...m });
    }
    const n = nodes.length;
    return {
      plan,
      nodes,
      candidate,
      groups,
      site,
      opts,
      parent: new Int32Array(n),
      nearest: new Int32Array(n),
      dist: new Float64Array(n),
    };
  }
  function propagate(model, t) {
    const { groups, nodes, site, opts } = model;
    const g = gmst(opts.epoch + 1000 * t),
      cg = cos(g),
      sg = sin(g);
    let count = 0;
    for (const group of groups) {
      const c = cos(t * group.rate),
        s = sin(t * group.rate);
      for (let i = group.start; i < group.end; i++) {
        const n = nodes[i],
          a = n.A,
          b = n.B,
          X = a[0] * c + b[0] * s,
          Y = a[1] * c + b[1] * s;
        n.x = X * cg + Y * sg;
        n.y = Y * cg - X * sg;
        n.z = a[2] * c + b[2] * s;
        n.dot = n.x * site[0] + n.y * site[1] + n.z * site[2];
        n.visible = n.dot >= n.threshold - 1e-12;
        if (n.visible) count++;
      }
    }
    return count;
  }
  function groundPoint(n, t, opts) {
    const c = cos(t * n.rate),
      s = sin(t * n.rate);
    return [
      O.wrap(
        (atan2(n.A[1] * c + n.B[1] * s, n.A[0] * c + n.B[0] * s) - gmst(opts.epoch + t * 1000)) /
          rad +
          180,
      ) - 180,
      asin(clamp(n.A[2] * c + n.B[2] * s, -1, 1)) / rad,
    ];
  }
  function elevation(n) {
    return atan2(n.r * n.dot - R, n.r * sqrt(max(0, 1 - n.dot * n.dot))) / rad;
  }
  function distance2(a, b) {
    return (
      (a.r * a.x - b.r * b.x) ** 2 + (a.r * a.y - b.r * b.y) ** 2 + (a.r * a.z - b.r * b.z) ** 2
    );
  }
  function allowed(a, b, d2, limit2) {
    return d2 > 1e-6 && d2 <= limit2 && d2 < (a.horizon + b.horizon) ** 2;
  }
  function links(model, keep = false) {
    const { groups, nodes, candidate, parent, dist, nearest, opts } = model;
    const n = nodes.length,
      limit = opts.reach ** 2,
      edges = [];
    parent.fill(-1);
    let largest = 1,
      count = 0,
      sum = 0,
      maxLink = 0;
    function find(i) {
      while (parent[i] >= 0) i = parent[i];
      return i;
    }
    function join(i, j, d2) {
      if (!allowed(nodes[i], nodes[j], d2, limit)) return;
      const d = sqrt(d2);
      count++;
      sum += d;
      maxLink = max(maxLink, d);
      if (keep) edges.push([i, j]);
      let a = find(i),
        b = find(j);
      if (a === b) return;
      if (parent[a] > parent[b]) [a, b] = [b, a];
      parent[a] += parent[b];
      parent[b] = a;
      largest = max(largest, -parent[a]);
    }
    for (const [i, j] of candidate) join(i, j, distance2(nodes[i], nodes[j]));
    if (opts.cross)
      for (let x = 0; x < groups.length; x++)
        for (let y = x + 1; y < groups.length; y++) {
          const a = groups[x],
            b = groups[y];
          dist.fill(Infinity);
          nearest.fill(-1);
          for (let i = a.start; i < a.end; i++)
            for (let j = b.start; j < b.end; j++) {
              const d = distance2(nodes[i], nodes[j]);
              if (!allowed(nodes[i], nodes[j], d, limit)) continue;
              if (d < dist[i] - 1e-6) {
                nearest[i] = j;
                dist[i] = d;
              }
              if (d < dist[j] - 1e-6) {
                nearest[j] = i;
                dist[j] = d;
              }
            }
          for (let i = a.start; i < a.end; i++) {
            const j = nearest[i];
            if (j >= 0 && nearest[j] === i) join(i, j, dist[i]);
          }
        }
    return { edges, largest, connected: largest === n, count, sum, maxLink };
  }
  // A bin represents [t,t+dt). Evaluate its midpoint and retain both boundary gaps.
  function summarize(bins, dt) {
    let covered = 0,
      multiple = 0,
      total = 0,
      peak = 0,
      passes = 0;
    const gaps = [],
      windows = [];
    for (let k = 0; k < bins.length; ) {
      const start = k,
        on = bins[k] > 0;
      while (k < bins.length && bins[k] > 0 === on) {
        const v = bins[k++];
        covered += Number(v > 0);
        multiple += Number(v >= 2);
        total += v;
        peak = max(peak, v);
      }
      (on ? windows : gaps).push([start * dt, k * dt]);
      if (on) passes++;
    }
    const duration = bins.length * dt;
    const inner = gaps.filter(([a, b]) => a > 0 && b < duration);
    const worst = gaps.reduce((a, b) => (a[1] - a[0] >= b[1] - b[0] ? a : b), [0, 0]);
    return {
      duration,
      bins,
      dt,
      windows,
      passes,
      gaps,
      worst,
      peak,
      coverage: (100 * covered) / bins.length,
      multi: (100 * multiple) / bins.length,
      mean: total / bins.length,
      longest: (worst[1] - worst[0]) / 60,
      meanGap: inner.length ? inner.reduce((s, [a, b]) => s + b - a, 0) / inner.length / 60 : null,
    };
  }
  function evaluate(plan, opts) {
    const m = prepare(plan, opts),
      T = opts.hours * 3600;
    const bins = new Uint16Array(T / opts.dt);
    for (let k = 0; k < bins.length; k++) bins[k] = propagate(m, (k + 0.5) * opts.dt);
    const data = summarize(bins, opts.dt),
      N = m.nodes.length;
    let largest = 0,
      connected = 0,
      edges = 0,
      dist = 0,
      maxLink = 0;
    const frames = T / 300;
    const netBins = new Uint8Array(frames);
    for (let i = 0; N > 1 && i < frames; i++) {
      propagate(m, (i + 0.5) * 300);
      const g = links(m);
      netBins[i] = Number(g.connected);
      connected += netBins[i];
      largest += g.largest;
      edges += g.count;
      dist += g.sum;
      maxLink = max(maxLink, g.maxLink);
    }
    return {
      ...data,
      N,
      overlaps: overlaps(m),
      netBins,
      connected: N > 1 ? (100 * connected) / frames : null,
      component: N > 1 ? (100 * largest) / N / frames : null,
      linkMean: edges ? dist / edges : null,
      maxLink: edges ? maxLink : null,
    };
  }
  // Largest dot product over one revolution for a pair of equal-radius
  // circular trajectories. Symmetry lets us use plane zero as the origin.
  function minSpacing(l) {
    const c = cos(l.i * rad),
      s = sin(l.i * rad);
    let q = -Infinity;
    for (let i = 0; i < l.p; i++)
      for (let j = 0; j < l.s; j++) {
        if (!i && !j) continue;
        const d = O.planeStep(l) * i * rad,
          u = (O.phaseStep(l) * i + (360 * j) / l.s) * rad;
        q = max(
          q,
          0.5 * ((1 + c * c) * cos(d) + s * s) * cos(u) -
            c * sin(d) * sin(u) +
            0.5 * s * s * (1 - cos(d)),
        );
      }
    return (R + l.h) * sqrt(max(0, 2 - 2 * q));
  }
  // Same-radius circular trajectories have a common angular frequency.
  // The squared separation for a cross-layer pair is |dA cos(nt) + dB sin(nt)|² r².
  // Its minimum is the smaller eigenvalue of the 2 by 2 Gram matrix times r².
  const toleranceKm = 0.001;
  function coincident(a, b) {
    let aa = 0,
      bb = 0,
      ab = 0;
    for (let k = 0; k < 3; k++) {
      const x = a.A[k] - b.A[k],
        y = a.B[k] - b.B[k];
      aa += x * x;
      bb += y * y;
      ab += x * y;
    }
    return ((aa + bb - hypot(aa - bb, 2 * ab)) * a.r * a.r) / 2 < toleranceKm ** 2;
  }
  function overlaps({ plan, groups, nodes }) {
    const hits = [];
    for (const [k, layer] of plan.entries()) {
      if (minSpacing(layer) < toleranceKm) hits.push([k + 1]);
      const group = groups[k];
      for (let j = 0; j < k; j++) {
        const other = groups[j];
        if (group.r !== other.r) continue;
        pairs: for (let a = group.start; a < group.end; a++)
          for (let b = other.start; b < other.end; b++)
            if (coincident(nodes[a], nodes[b])) {
              hits.push([j + 1, k + 1]);
              break pairs;
            }
      }
    }
    return hits;
  }
  // Keep individual thresholds for feedback even if the geometry vetoes a design.
  function assess(data, opts) {
    const checks = criteria(data, opts);
    const blocked = data.overlaps.length > 0;
    return { checks, blocked, pass: !blocked && checks.every(Boolean) };
  }
  function criteria(data, opts) {
    return [
      data.N <= opts.budget,
      data.coverage + 1e-8 >= opts.goal,
      data.longest <= opts.limit,
      opts.connected === 0 || (data.connected !== null && data.connected + 1e-8 >= opts.connected),
    ];
  }
  const api = {
    shell,
    extra,
    single,
    conditions,
    missions,
    examples,
    footprint,
    latitudeBand,
    overlaps,
    assess,
    gmst,
    prepare,
    propagate,
    groundPoint,
    elevation,
    links,
    allowed,
    summarize,
    evaluate,
    criteria,
    station,
    circuit,
    minSpacing,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Design = api;
})(globalThis);
