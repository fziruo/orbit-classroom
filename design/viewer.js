/* Interactive globe and equirectangular map share Earth-fixed data. */
(function () {
  const { R, rad, tau } = Orbit,
    { sin, cos, atan2, asin, acos, hypot, min, max, abs } = Math;
  const ink = ['#58ddff', '#ffbb6c', '#de99ff'],
    lime = '#69ffba',
    siteColor = '#fff391';
  const texture = new Image();
  texture.src = window.EARTH_JPEG;
  const clamp = (v, a, b) => max(a, min(b, v));
  class Viewer {
    constructor(canvas) {
      this.globe = new EarthGlobe();
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.lon = 90;
      this.lat = 18;
      this.type = 'earth';
      this.drag = false;
      this.rings = true;
      this.path = false;
      this.mesh = false;
      this.caps = true;
    }
    draw(model, time) {
      const cv = this.canvas,
        W = cv.clientWidth,
        H = cv.clientHeight,
        c = this.ctx;
      if (W < 120 || H < 100) return;
      const scale = min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(W * scale) || cv.height !== Math.round(H * scale)) {
        cv.width = Math.round(W * scale);
        cv.height = Math.round(H * scale);
      }
      c.setTransform(scale, 0, 0, scale, 0, 0);
      const isMap = this.type === 'map',
        x0 = W / 2,
        y0 = H / 2 + 3;
      const angle = this.lon * rad,
        elev = this.lat * rad,
        cl = cos(angle),
        sl = sin(angle),
        cp = cos(elev),
        sp = sin(elev);
      const earthRadius = (min(W - 32, H - 90) * 0.5) / 1.33;
      const nVisible = Design.propagate(model, time),
        nodes = model.nodes;
      const graph = this.mesh ? Design.links(model, true) : null;
      const gradient = c.createRadialGradient(x0 * 0.9, y0 * 0.85, 0, x0, y0, max(W, H) * 0.65);
      gradient.addColorStop(0, '#16345d');
      gradient.addColorStop(1, '#050f24');
      c.fillStyle = gradient;
      c.fillRect(0, 0, W, H);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const mapW = min(W, 2 * (H - 98)),
        mapH = mapW * 0.5;
      function pixel(lon, lat) {
        return [x0 + (lon * mapW) / 360, y0 - (lat * mapH) / 180, 1];
      }
      function proj(x, y, z, k = 1) {
        if (isMap) return pixel(atan2(y, x) / rad, asin(clamp(z, -1, 1)) / rad);
        const d = cl * x + sl * y,
          b = sp * d - cp * z;
        return [
          x0 + (cl * y - sl * x) * earthRadius * k,
          y0 + b * earthRadius * k,
          (cp * d + sp * z) * earthRadius * k,
        ];
      }
      const project = (v, k = 1) => proj(v.x, v.y, v.z, k);
      const point = (v) => project(v, v.r / R);
      const hidden = (q) => q[2] < 0 && hypot(q[0] - x0, q[1] - y0) < earthRadius;
      function seg(p, q, color, width = 1, alpha = 1) {
        if (isMap && abs(p[0] - q[0]) > mapW / 2) return;
        c.globalAlpha = alpha;
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.lineTo(q[0], q[1]);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
        c.globalAlpha = 1;
      }
      function dot(q, r, color, border = '#071732') {
        c.fillStyle = color;
        c.beginPath();
        c.arc(q[0], q[1], r, 0, tau);
        c.fill();
        c.lineWidth = 1.1;
        c.strokeStyle = border;
        c.stroke();
      }
      function arc(points, color, width, alpha, surface = false) {
        c.beginPath();
        let last = null;
        for (const p of points) {
          if (!isMap && (surface ? p[2] < 0 : hidden(p))) {
            last = null;
            continue;
          }
          if (last && (!isMap || abs(p[0] - last[0]) < mapW / 2)) c.lineTo(p[0], p[1]);
          else c.moveTo(p[0], p[1]);
          last = p;
        }
        c.globalAlpha = alpha;
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
        c.globalAlpha = 1;
      }
      function shape(n) {
        const h = hypot(n.x, n.y),
          u = h < 1e-9 ? 1 : n.x / h,
          v = h < 1e-9 ? 0 : n.y / h;
        const C = cos(n.half),
          S = sin(n.half),
          pts = [];
        const segments = nodes.length > 96 ? 28 : 64;
        for (let j = 0; j <= segments; j++) {
          const a = (tau * j) / segments,
            A = S * cos(a),
            B = S * sin(a);
          pts.push(proj(C * n.x - v * A - n.z * u * B, C * n.y + u * A - n.z * v * B, C * n.z + h * B));
        }
        const color = n.visible ? lime : ink[n.k];
        if (!isMap && pts.every((p) => p[2] >= 0)) {
          c.beginPath();
          pts.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.fillStyle = color + (n.visible ? '4a' : nodes.length > 65 ? '12' : '25');
          c.fill();
        } else if (isMap) {
          const lat = asin(clamp(n.z, -1, 1)),
            lon = atan2(n.y, n.x) / rad;
          const minY = max(0, Math.floor(mapH * (0.5 - (lat + n.half) / Math.PI)));
          const maxY = min(mapH, Math.ceil(mapH * (0.5 - (lat - n.half) / Math.PI)));
          c.fillStyle = color + (n.visible ? '52' : nodes.length > 65 ? '14' : '2b');
          for (let y = minY; y < maxY; y++) {
            const b = (0.5 - (y + 0.5) / mapH) * Math.PI;
            if (abs(b - lat) > n.half) continue;
            const width =
              (acos(clamp((C - sin(b) * n.z) / max(1e-12, cos(b) * h), -1, 1)) / tau) * mapW;
            const xx = x0 + (lon * mapW) / 360;
            for (const off of [-mapW, 0, mapW]) {
              const a = max(xx - width + off, x0 - mapW / 2),
                b = min(xx + width + off, x0 + mapW / 2);
              if (b > a) c.fillRect(a, y0 - mapH / 2 + y, b - a, 1.05);
            }
          }
        }
        arc(pts, color, n.visible ? 1.8 : 1, n.visible ? 1 : 0.7, true);
      }
      if (isMap) {
        if (texture.naturalWidth) c.drawImage(texture, x0 - mapW / 2, y0 - mapH / 2, mapW, mapH);
        c.fillStyle = '#011a3b88';
        c.fillRect(x0 - mapW / 2, y0 - mapH / 2, mapW, mapH);
        for (let x = -180; x <= 180; x += 30) seg(pixel(x, -90), pixel(x, 90), '#c4e5ff', 0.75, 0.24);
        for (let y = -60; y <= 60; y += 30)
          for (const x of [-180, 0])
            seg(pixel(x, y), pixel(x + 180, y), '#c4e5ff', y ? 1 : 1.4, y ? 0.23 : 0.5);
      } else {
        for (let i = 0; i < 210; i++) {
          c.fillStyle = 'rgba(190,224,255,' + (0.1 + (i % 8) * 0.052) + ')';
          c.fillRect((i * i * 781.1) % W, (i * 439.3) % H, 0.9 + (i % 3) * 0.27, 0.9 + (i % 3) * 0.27);
        }
        c.save();
        c.beginPath();
        c.arc(x0, y0, earthRadius, 0, tau);
        c.shadowBlur = 24;
        c.shadowColor = '#3693ff';
        c.fillStyle = '#2867a6';
        c.fill();
        c.restore();
        this.globe.draw(c, x0, y0, earthRadius, this.lon, this.lat, 0, this.drag);
        if (this.rings) {
          const rotation = Design.gmst(model.opts.epoch + time * 1000);
          model.plan.forEach((l, k) => {
            for (let p = 0; p < l.p; p++) {
              const [a, b] = Orbit.axes(l.i * rad, (l.o + Orbit.planeStep(l) * p) * rad - rotation);
              const pts = [];
              for (let j = 0; j <= 240; j++) {
                const u = (tau * j) / 240,
                  X = cos(u),
                  Y = sin(u);
                pts.push(proj(a[0] * X + b[0] * Y, a[1] * X + b[1] * Y, b[2] * Y, (R + l.h) / R));
              }
              arc(
                pts,
                ink[k],
                l.p === 1 ? 1.9 : 1.1,
                l.p === 1 ? 0.95 : model.plan.length === 1 ? 0.63 : 0.47,
              );
            }
          });
        }
      }
      if (this.caps) for (const n of nodes) shape(n);
      if (this.path)
        for (const { start } of model.groups) {
          const n = nodes[start],
            track = [];
          for (let j = 0; j <= 360; j++) {
            const q = Design.groundPoint(n, time + ((j / 360) * tau) / n.rate, model.opts);
            track.push(isMap ? pixel(...q) : proj(...Design.station(q[1], q[0])));
          }
          c.setLineDash([5, 4]);
          arc(track, '#ffffff', 1.65, 0.95, true);
          c.setLineDash([]);
        }
      if (graph && !isMap)
        for (const [a, b] of graph.edges) {
          const p = point(nodes[a]),
            q = point(nodes[b]);
          if (hidden(p) && hidden(q)) continue;
          const col = nodes[a].k === nodes[b].k ? '#bed9ff' : '#ffa1ef';
          if (p[2] >= 0 && q[2] >= 0) seg(p, q, col, 1.15, 0.74);
          else {
            const pts = [];
            for (let k = 0; k <= 32; k++) pts.push(p.map((v, j) => v + ((q[j] - v) * k) / 32));
            arc(pts, col, 1, 0.6);
          }
        }
      const site = proj(...model.site);
      for (const n of nodes) {
        const q = point(n),
          foot = project(n);
        if (hidden(q)) continue;
        if (n.visible && !hidden(site)) seg(q, site, lime, 1.65, 0.98);
        if (n.s === 0 && n.p === 0 && this.path && !hidden(foot) && !isMap) {
          seg(foot, q, ink[n.k], 1.4, 0.95);
          dot(foot, 3, 'white');
        }
        if (n.visible) dot(q, 6.4, '#0f6d5e', lime);
        dot(q, nodes.length === 1 ? 6 : nodes.length > 90 ? 2.4 : 3.9, ink[n.k]);
      }
      if (!hidden(site)) {
        c.save();
        c.translate(site[0], site[1]);
        c.rotate(Math.PI / 4);
        c.fillStyle = siteColor;
        c.fillRect(-4.2, -4.2, 8.4, 8.4);
        c.strokeStyle = '#05142b';
        c.lineWidth = 1.5;
        c.strokeRect(-4.2, -4.2, 8.4, 8.4);
        c.restore();
        const left = clamp(site[0] + (site[0] < W * 0.72 ? 10 : -65), 3, W - 64),
          top = clamp(site[1] + 8, 42, H - 57);
        c.fillStyle = '#061731df';
        c.beginPath();
        c.roundRect(left, top, 54, 22, 5);
        c.fill();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '12px "Microsoft YaHei",sans-serif';
        c.fillStyle = siteColor;
        c.fillText('地面站', left + 27, top + 11);
      }
      const best = nodes.reduce((best, n) => max(best, Design.elevation(n)), -90);
      return { nVisible, best, back: hidden(site), graph };
    }
  }
  Viewer.colors = ink;
  window.DesignView = Viewer;
})();
