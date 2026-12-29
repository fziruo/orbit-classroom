/* Globe projection, occlusion, camera framing and picking. All inputs come from one snapshot. */
window.StudioViewer = (() => {
  'use strict';
  const { PI, cos, sin, asin, atan2, hypot, max, min, abs, round } = Math;
  const { R, rad, tau } = Orbit;
  const finite = Number.isFinite;
  const clip = (x, a, b) => min(b, max(a, x));
  const equator = (l) => l.i === 0 || l.i === 180;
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
  function project(x, y, z, m) {
    return {
      x: x * m[0] + y * m[1] + z * m[8],
      y: x * m[2] + y * m[3] + z * m[4],
      z: x * m[5] + y * m[6] + z * m[7],
    };
  }
  function projected(u, m, scale, boost) {
    const f = ((1 + ((boost ? 2 : 1) * (u.r - R)) / R) * scale) / u.r;
    return project(u.x * f, u.y * f, u.z * f, m);
  }
  function bestView(nd, boost) {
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
        const qs = nd.map((u) => projected(u, m, 1, boost));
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
              const h = clip(
                ((q.x - v.x) * dx + (q.y - v.y) * dy) / (dx * dx + dy * dy + 1e-12),
                0,
                1,
              );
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
    return view;
  }
  function create(root, map, planet, close) {
    const ctx = map.getContext('2d'),
      globe = new EarthGlobe(),
      C = {};
    let w = 0,
      r0 = 0,
      sprites = [],
      shiftX = 0,
      shiftY = 0,
      mag = 1,
      screen = '';
    const layerColor = (k) => [C.a, C.b, C.d][k];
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
    const blocked = (q) => q.z < 0 && q.x * q.x + q.y * q.y < r0 * r0;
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
            const x = clip(
              q.x + sx * (13 + tw / 2 + v) - tw / 2,
              -limit - shiftX,
              limit - tw - shiftX,
            );
            const y = clip(
              q.y + sy * (12 + hh / 2 + 0.64 * v) - hh / 2,
              -limit - shiftY,
              limit - hh - shiftY,
            );
            const dx = clip(q.x, x, x + tw),
              dy = clip(q.y, y, y + hh);
            let score = hypot(dx - q.x, dy - q.y) + 0.14 * v;
            const inside = (z, r) =>
              z.x > x - r && z.x < x + tw + r && z.y > y - r && z.y < y + hh + r;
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
    function pick(e) {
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
      return id;
    }
    function draw(
      net,
      {
        cam,
        axes,
        viewframe,
        moving,
        zoom,
        boost,
        rings,
        dots,
        mesh,
        mission,
        viz,
        inspect,
        stage,
        frac,
        prop,
        elements,
        dual,
        solo,
        cards,
        selected,
        compare,
        otherPoint,
        baseline,
        probe,
        readout,
      },
    ) {
      if (!net || !w || !C.a) return;
      const sgp = prop === 'sgp',
        extra = boost ? 2 : 1;
      const pointAt = (u, m, scale) => projected(u, m, scale, boost);
      function axesMark() {
        if (viewframe === 'fixed' && (!readout || mission || mesh)) return;
        ctx.save();
        const x = -w / 2 + 42 - shiftX,
          y = w / 2 - 42 - shiftY;
        ctx.font = '500 12px ' + C.font;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        const points = axes.map((b, j) => ({ q: project(...b, cam), k: j }));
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
      function drawEarth() {
        const lon = atan2(cam[6], cam[5]) / rad,
          lat = asin(clip(cam[7], -1, 1)) / rad;
        const standard = camera(lon, lat);
        const roll = atan2(
          standard[0] * cam[2] + standard[1] * cam[3],
          standard[0] * cam[0] + standard[1] * cam[1],
        );
        globe.draw(ctx, 0, 0, r0, lon, lat, roll, moving);
      }
      function orbits() {
        if (!rings) return;
        for (const p of net.planes) {
          const X = project(...p.ex, cam),
            Y = project(...p.ey, cam),
            l = p.orbit,
            a = R + l.h;
          const a0 = atan2(X.z, -Y.z),
            face = hypot(X.z, Y.z) < 1e-7;
          for (let front = 0; front < 2; front++) {
            ctx.save();
            if (!front) earthClip();
            const clean = !mesh && !mission,
              chosen = (elements || sgp) && p.p === 0;
            ctx.lineWidth = chosen ? 2.05 : clean ? 1.25 : 1;
            ctx.strokeStyle = layerColor(p.layer);
            ctx.globalAlpha =
              (front || face ? 1 : 0.77) *
              (chosen
                ? 0.97
                : clean
                  ? (dual ? 0.45 : 0.58) * min(1, 11 / l.p)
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
                rr = r0 * (1 + extra * (r / R - 1));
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
      function fitView() {
        const ceiling = max(
          2000,
          ...net.planes.map(({ orbit: l }) => l.h + l.e * (R + l.h)),
          baseline?.ceiling || 0,
        );
        const ratio = 0.467 / (1 + (extra * ceiling) / R);
        mag = 1;
        shiftX = 0;
        shiftY = 0;
        if (zoom && mission) {
          const nodes = [-1, ...net.nodes];
          const key = net.ids.get(inspect);
          if (key !== undefined)
            nodes.splice(
              0,
              nodes.length,
              key,
              ...net.graph[key].map((e) => (e.i === key ? e.j : e.i)),
            );
          else if (nodes.length > 6 && net.steps[stage])
            nodes.splice(0, nodes.length, net.steps[stage].from, net.steps[stage].to);
          const qs = nodes.map((i) => pointAt(net.node(i), cam, ratio));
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
          planet.style.inset = [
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
        close.setAttribute('aria-pressed', String(zoom));
      }
      fitView();
      ctx.clearRect(-w - shiftX, -w - shiftY, 2 * w, 2 * w);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      drawEarth();
      orbits();
      const { pos, edges, nodes, ground, steps, path, ways, start, end, ids } = net;
      const coords = pos.map((u) => pointAt(u, cam, r0)),
        station = pointAt(ground, cam, r0);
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
              : (viz === 'internal' && cross) ||
                (viz === 'near' && !adj) ||
                (viz === 'between' && !cross)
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
      // Use the current scene's projection, Earth occultation and display scale.
      // The reference markers never participate in picking, routing or auto-focus.
      if (baseline) {
        ctx.save();
        ctx.globalAlpha = 0.94;
        for (const u of baseline.pos) {
          const q = pointAt(u, cam, r0);
          if (!onScreen(q) || blocked(q)) continue;
          circle(q.x, q.y, 4.8 * dense, null, '#492f16', 2.4);
          circle(q.x, q.y, 4.8 * dense, null, '#ffda82', 1.4);
        }
        ctx.restore();
      }
      for (const { id, q } of sprites) {
        if (bright.has(id) || local.has(id)) continue;
        const l = pos[id].layer;
        const key = (elements || sgp) && !pos[id].p && !pos[id].s && !mission && !mesh;
        const hasBoard = cards && !sgp && finite(pos[id].calc);
        marker(
          q,
          l,
          key ? 5.7 : (l ? 3.8 : 3.35) * dense,
          (q.z < 0 ? 0.69 : 1) *
            (look ? 0.32 : stage >= 0 ? 0.43 : cards && !hasBoard ? 0.48 : 0.95),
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
      if (mission && !blocked(station))
        marker(station, -1, 5.25, look ? 0.56 : 1, look ? null : C.fg);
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
        compare && otherPoint && readout && !sgp && !mesh && !mission && dots && ids.has(probe);
      if (solo && dots && !mission && !mesh) {
        for (const nd of pos)
          if (!overlay || nd.tag !== probe)
            label(nd.id, nd.tag + ' · ' + round(nd.r - R).toLocaleString('en-US') + ' km');
        if (pos.length === 1 && rings) {
          const nd = pos[0],
            p = net.planes[0],
            l = p.orbit;
          const landmark = (arg, r, name) => {
            const X = r * cos(arg),
              Y = r * sin(arg);
            const loc = {
              x: X * p.ex[0] + Y * p.ey[0],
              y: X * p.ex[1] + Y * p.ey[1],
              z: Y * p.ey[2],
              r,
            };
            const q = pointAt(loc, cam, r0);
            if (blocked(q) || !onScreen(q)) return;
            if (hypot(q.x - coords[0].x, q.y - coords[0].y) < 14 && !blocked(coords[0])) {
              if (hypot(nd.x - loc.x, nd.y - loc.y, nd.z - loc.z) < 0.01 && labels[0])
                labels[0].text = name + ' · ' + round(nd.r - R).toLocaleString('en-US') + ' km';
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
      if (selected && !mission && !mesh && dots && ids.has(selected.tag)) {
        const tag = selected.tag,
          id = ids.get(tag),
          q = coords[id];
        if (!blocked(q) && onScreen(q)) {
          marker(q, pos[id].layer, 5.5, 1, C.fg);
          label(id, tag + ' · ' + selected.count + ' 块');
        }
      }
      if (overlay) {
        const id = ids.get(probe),
          a = coords[id],
          b = pointAt(otherPoint, cam, r0),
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
    return {
      draw,
      pick,
      fit,
      palette,
      layerColor,
      get dragScale() {
        return w * mag;
      },
    };
  }
  return { create, camera, projected, bestView };
})();
