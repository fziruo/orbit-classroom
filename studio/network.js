/* Instantaneous lab network and task routing. Link lengths in km, delays in ms. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const Orbit = isNode ? require('../src/mechanics.js') : root.Orbit;
  const Topology = isNode ? require('../src/topology.js') : root.Topology;
  const StudioPropagation = isNode ? require('./propagation.js') : root.StudioPropagation;
  const { R, rad, gmst, mu, axes, separation, initialAnomaly, kepler } = Orbit;
  const { cartesian, zrot, tleState, createJ2 } = StudioPropagation;
  const { cos, sin, asin, hypot, sqrt, max, min } = Math;
  const finite = Number.isFinite;
  const spin = 7.292115e-5,
    c = 299792.458;
  const clip = (x, a, b) => min(b, max(a, x));
  const pad = (x) => String(x).padStart(2, '0');
  const makeTag = (k, p, s) => 'ABC'[k] + pad(p + 1) + '-' + pad(s + 1);
  const gap = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2 + (u.z - v.z) ** 2;
  function onboard(l, layers, k, p, s) {
    if (l.policy === 'none') return false;
    if (l.policy === 'every') return true;
    if (l.policy === 'cluster') return p * l.s + s < l.qty;
    if (l.policy === 'scatter') {
      const num = Math.ceil(((p + 1) * l.qty) / l.p) - Math.ceil((p * l.qty) / l.p);
      return Math.ceil(((s + 1) * num) / l.s) > Math.ceil((s * num) / l.s);
    }
    return k === 1 || ((k === 2 || !layers[1]) && s === 0);
  }
  const boards = (cfg, layers, k, p, s) =>
    cfg[k].policy === 'manual'
      ? Number(cfg[k].units?.[p * 24 + s] || 0)
      : onboard(cfg[k], layers, k, p, s)
        ? cfg[k].count
        : 0;
  function boardTime(cfg, layers, k, p, s) {
    const n = boards(cfg, layers, k, p, s);
    return n ? (cfg[k].latency * Math.ceil(4 / n)) / 4 : Infinity;
  }
  // Build one ground-fixed snapshot with inertial states for the inspector.
  function snapshot({ cfg, layers, opt, epoch, t, prop, tle, mission, access, solo }, numerical) {
    const sgp = prop === 'sgp';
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
      ranges = [];
    const gm = gmst((sgp ? tle.epoch : epoch) + 1000 * t);
    const stationLayer = access === 'auto' ? Math.max(0, layers.indexOf(true)) : Number(access);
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
        calc: sgp ? Infinity : boardTime(cfg, layers, layer, p, s),
      };
      pos.push(node);

      ids.set(tag, id);
      if (!s) {
        const orbit =
          prop === 'kepler'
            ? { ...cfg[layer], o: theta / rad }
            : { ...cartesian(q, sgp ? 398600.8 : mu), p: sgp ? 1 : cfg[layer].p };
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
    if (sgp) put(0, 0, 0, tle.tag, tleState(tle.rec, t), 0, 0);
    else
      for (const [k, enabled] of layers.entries()) {
        if (!enabled) continue;
        const l = cfg[k],
          base = pos.length;
        for (let p = 0; p < (solo ? 1 : l.p); p++) {
          const theta = (l.o + separation(l, p)) * rad;
          for (let s = 0; s < (solo ? 1 : l.s); s++) {
            const M = initialAnomaly(l, p, s),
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
        ranges.push({ start: base, end: pos.length, layer: k });
      }
    return { ground, pos, ids, planes, ranges, start, maxEl, visible, slant, gm };
  }
  // A link carries the request outbound and a 1 kB result on the return path.
  function connect({ pos, ranges }, { opt, cfg, mission, mesh, along, side, cross, solo }) {
    const edges = [],
      graph = pos.map(() => []),
      stats = [0, 0, 0],
      reach = opt.reach ** 2;
    function add(i, j, kind, q = gap(pos[i], pos[j])) {
      if (!Topology.allowed(pos[i], pos[j], q, reach)) return;
      const d = sqrt(q),
        out = (opt.size * 8) / opt.isl + (1000 * d) / c,
        back = 8 / opt.isl + (1000 * d) / c;
      const ed = { i, j, d, kind, out, back, dt: out + back };

      edges.push(ed);
      graph[i].push(ed);
      graph[j].push(ed);
      stats[kind]++;
    }
    if ((mesh || mission) && !solo) {
      for (const { layer, start } of ranges)
        Topology.layerPairs(cfg[layer], start, along, side, add);
      if (cross) Topology.crossPairs(ranges, pos, reach, gap, (i, j, q) => add(i, j, 2, q));
    }
    return { edges, graph, stats };
  }
  // Dijkstra minimizes round-trip link time plus on-board processing time.
  function route({ pos, ids, ground, start, slant, maxEl }, graph, opt, goal) {
    const n = pos.length;
    if (goal !== 'auto' && !finite(pos[ids.get(goal)]?.calc)) goal = 'auto';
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
        rec(
          path[k + 1],
          path[k],
          ['同面回传', '邻面回传', '跨层回传'][e.kind],
          e.d,
          e.back,
          'back',
        );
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
      goal,
      end,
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
    };
  }
  function singleSatellite({ prop, elements, seed }) {
    return prop === 'sgp' || (elements && seed);
  }
  function solve(model, numerical = createJ2()) {
    const config = { ...model, solo: singleSatellite(model) };
    const frame = snapshot(config, numerical);
    const network = connect(frame, config);
    const task = route(frame, network.graph, config.opt, config.goal);
    return { ...frame, ...network, ...task };
  }
  const api = { spin, makeTag, boards, singleSatellite, solve };
  if (isNode) module.exports = api;
  else root.StudioNetwork = api;
})(globalThis);
