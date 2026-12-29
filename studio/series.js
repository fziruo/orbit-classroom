/* Station and task snapshots. Time in seconds, latency in ms, rates in percent. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const Network = isNode ? require('./network.js') : root.StudioNetwork;
  const Propagation = isNode ? require('./propagation.js') : root.StudioPropagation;

  // The mesh and route checkboxes control drawing. Evaluate the same hypothetical
  // request at each instant, including when the route is not shown on the globe.
  function sample(model, t = model.t, numerical) {
    if (!Number.isFinite(t) || t < 0) throw RangeError('采样时刻应为非负秒数。');
    const config = { ...model, t, mission: true };
    const taskEnabled = !Network.singleSatellite(model) && model.layers.some(Boolean);
    if (model.prop === 'sgp') {
      // A TLE is independent of layer selection. satellite.js writes to its record.
      config.access = 'all';
      config.tle = { ...model.tle, rec: { ...model.tle.rec } };
    }
    const net = Network.solve(config, numerical);
    const success = taskEnabled && net.end >= 0;
    return {
      t,
      visible: net.visible,
      links: net.edges.length,
      station: net.pos[net.start]?.tag ?? null,
      maxEl: net.maxEl < -90 ? null : net.maxEl,
      taskEnabled,
      latency: success ? net.total : null,
      target: success ? net.pos[net.end].tag : null,
      hops: success ? net.ways.length : null, // Outbound intersatellite links only.
      failure: taskEnabled ? net.failure : '',
    };
  }

  function* snapshots(model, duration, step) {
    const numerical = Propagation.createJ2();
    for (let i = 0; ; i++) {
      const t = i * step;
      if (duration - t <= Number.EPSILON * duration) break;
      yield sample(model, t, numerical);
    }
    yield sample(model, duration, numerical);
  }

  function create(model, { duration, step }) {
    if (!Number.isFinite(duration) || duration < 0) throw RangeError('时长应为非负秒数。');
    if (!Number.isFinite(step) || step <= 0 || duration / step > Number.MAX_SAFE_INTEGER)
      throw RangeError('请设置有效的正采样步长。');
    // Copy at creation, before the first next(). Keep UI edits out of a running series.
    const snapshot =
      typeof structuredClone === 'function'
        ? structuredClone(model)
        : JSON.parse(JSON.stringify(model));
    return snapshots(snapshot, duration, step);
  }

  // A sample represents [t_i, t_{i+1}). The last point is for inspection only.
  // Weight by actual interval length, including a possibly shorter final interval.
  function summarize(rows) {
    const duration = rows.length > 1 ? rows[rows.length - 1].t - rows[0].t : 0;
    let covered = 0,
      gap = 0,
      longestGap = 0,
      reachable = 0,
      latencySum = 0;
    for (let i = 0; i + 1 < rows.length; i++) {
      const row = rows[i];
      const dt = rows[i + 1].t - row.t;
      if (!Number.isFinite(dt) || dt <= 0) throw RangeError('采样时刻应严格递增。');
      if (row.visible > 0) {
        covered += dt;
        gap = 0;
      } else {
        gap += dt;
        longestGap = Math.max(longestGap, gap);
      }
      if (Number.isFinite(row.latency)) {
        reachable += dt;
        latencySum += row.latency * dt;
      }
    }
    return {
      duration,
      coverage: duration ? (100 * covered) / duration : null,
      longestGap: duration ? longestGap : null,
      reachability: duration && rows[0].taskEnabled !== false ? (100 * reachable) / duration : null,
      meanLatency: reachable ? latencySum / reachable : null,
    };
  }

  const api = { sample, create, summarize };
  if (isNode) module.exports = api;
  else root.StudioSeries = api;
})(globalThis);
