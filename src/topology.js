/* Undirected in-plane, adjacent-plane and mutual-nearest cross-layer links. */
(function (root) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  // Squared distances in km². This tolerance is for numerical coincidence only.
  const toleranceKm = 0.001;
  function allowed(a, b, d2, limit2) {
    return d2 >= toleranceKm ** 2 && d2 <= limit2 && d2 < (a.horizon + b.horizon) ** 2;
  }
  // Enumerate each undirected ring and adjacent-plane edge once, in slot order.
  function layerPairs(l, start, along, side, visit) {
    for (let p = 0; p < l.p; p++)
      for (let s = 0; s < l.s; s++) {
        const id = start + p * l.s + s;
        if (along && (l.s > 2 || (l.s === 2 && s === 0)))
          visit(id, start + p * l.s + ((s + 1) % l.s), 0);
        if (!side) continue;
        if (p < l.p - 1) visit(id, id + l.s, 1);
        else if (l.kind === 'delta' && (l.p > 2 || (l.p === 2 && l.f % l.s !== 0)))
          visit(id, start + ((s + l.f) % l.s), 1);
      }
  }
  // Each layer pair gets its own mutual-nearest search. Reuse scratch arrays
  // across timesteps and keep the first candidate when distances tie.
  function crossPairs(
    groups,
    nodes,
    limit,
    distance2,
    visit,
    nearest = new Int32Array(nodes.length),
    dist = new Float64Array(nodes.length),
  ) {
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
          if (j >= 0 && nearest[j] === i) visit(i, j, dist[i]);
        }
      }
  }
  const api = { toleranceKm, allowed, layerPairs, crossPairs };
  if (isNode) module.exports = api;
  else root.Topology = api;
})(globalThis);
