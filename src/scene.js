/* All orbits, ground directions and markers use one orthographic camera. */
(function () {
  const { sin, cos, asin, atan2, hypot, PI, min, max, abs } = Math;
  const { R, rad, tau, axes, state, metrics } = Orbit;
  const cyan = '#53ddff',
    orange = '#ffbf6b',
    white = '#ebf7ff';
  const colors = [cyan, orange, '#879ffb', '#77e2ba', '#eb9eea', '#adceff'];
  const globe = new EarthGlobe();
  class Scene {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.yaw = -56;
      this.lat = 16;
      this.drag = false;
      this.stars = [];
      let n = 125,
        random = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
      for (let j = 0; j < 470; j++)
        this.stars.push([random(), random(), random() ** 3 * 0.93 + 0.2, 0.12 + random() * 0.57]);
    }
    view(which, l, k) {
      this.which = which;
      if (which === 'face') {
        this.yaw = l.o - 90;
        this.lat = 90 - l.i;
      }
      if (which === 'tilt') {
        this.yaw = k === 6 ? -39 : -56;
        this.lat = k === 6 ? 27 : 16;
      }
      if (which === 'north') {
        this.yaw = -90;
        this.lat = 90;
      }
      if (which === 'side') {
        this.yaw = 0;
        this.lat = 0;
      }
    }
    draw(l, b, lesson, t, reference) {
      const c = this.ctx,
        cv = this.canvas,
        W = cv.clientWidth,
        H = cv.clientHeight;
      if (W < 90 || H < 98) return;
      const dpr = min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      const x0 = W * 0.5,
        y0 = H * 0.5;
      const mobile = W < 550;
      const outer = min((W - 22) / 2, (H - (mobile ? 68 : 53)) / 2);
      const limit = [1.33, 1.19, 1.18, 1.64, 1.63, 1.24, 1.27][lesson];
      const r = outer / limit;
      const lon = this.yaw * rad,
        lat = this.lat * rad;
      const cl = cos(lon),
        sl = sin(lon),
        cp = cos(lat),
        sp = sin(lat);
      function proj(v) {
        const a = (cl * v[0] + sl * v[1]) / R;
        return [
          (r * (cl * v[1] - sl * v[0])) / R,
          r * (sp * a - (cp * v[2]) / R),
          r * (cp * a + (sp * v[2]) / R),
        ];
      }
      function blocked(q) {
        return q[2] < 0 && hypot(q[0], q[1]) < r;
      }
      const sky = c.createRadialGradient(x0 * 0.87, y0 * 0.7, r * 0.35, x0, y0, max(W, H) * 0.73);
      sky.addColorStop(0, '#162f57');
      sky.addColorStop(0.65, '#091830');
      sky.addColorStop(1, '#060f21');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#d4e7ff';
      for (const [x, y, size, alpha] of this.stars) {
        c.globalAlpha = alpha;
        c.beginPath();
        c.arc(x * W, y * H, size, 0, tau);
        c.fill();
      }
      c.globalAlpha = 1;
      c.translate(x0, y0);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const haze = c.createRadialGradient(0, 0, r * 0.98, 0, 0, r * 1.23);
      haze.addColorStop(0, '#5bbfff78');
      haze.addColorStop(0.21, '#438eff33');
      haze.addColorStop(1, '#145df000');
      c.fillStyle = haze;
      c.fillRect(-r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
      const shapes = [],
        dots = [],
        labels = [];
      function trace(a, p, color, dash, weight, opacity, base = false) {
        const [ex, ey] = axes(a.i * rad, (a.o + p * Orbit.planeStep(a)) * rad);
        const X = proj(ex.map((x) => x * R)),
          Y = proj(ey.map((x) => x * R));
        const at = (angle) => {
          const radius = (((R + a.h) / R) * (1 - a.e * a.e)) / (1 + a.e * cos(angle - a.w * rad));
          return X.map((x, j) => radius * (x * cos(angle) + Y[j] * sin(angle)));
        };
        const front = new Path2D(),
          back = new Path2D();
        // Split at the two limb crossings rather than drawing through the globe.
        let ang = atan2(-X[2], Y[2]);
        if (hypot(X[2], Y[2]) < 1e-7) ang = 0;
        for (let j = 0; j <= 240; j++) {
          const [x, y] = at(ang + (tau * j) / 240);
          if (!j) front.moveTo(x, y);
          else if (j <= 120) front.lineTo(x, y);
          if (j === 120) back.moveTo(x, y);
          else if (j > 120) back.lineTo(x, y);
        }
        shapes.push({ front, back, color, dash, weight, opacity, flat: hypot(X[2], Y[2]) < 1e-7 });
        if (!base && lesson === 4 && p === 0) labels.push([at(0), '升交点', white]);
        return at;
      }
      const changed = Object.keys(b).some((key) => l[key] !== b[key]);
      const overlay = changed && reference;
      const orbitSet = (a, ghost) => {
        for (let p = 0; p < a.p; p++) {
          const muted = lesson === 6 && p > 1,
            col = ghost ? white : muted ? '#839fc8' : colors[p % colors.length];
          if (!ghost || ![4, 6].includes(lesson) || (lesson === 4 && a.w !== l.w)) {
            const at = trace(
              a,
              p,
              col,
              ghost ? [5, 5] : [],
              ghost ? 1.4 : a.p > 1 ? 1.55 : 2.3,
              ghost ? 0.7 : muted ? 0.45 : 1,
              ghost,
            );
            if (!ghost && !p && a.e) {
              labels.push(
                [at(a.w * rad), '近地点', orange],
                [at(a.w * rad + PI), '远地点', orange],
              );
            }
            if (!ghost && !p && lesson === 2) labels.push([at(0), '升交点 Ω', cyan]);
          }
          for (let s = 0; s < a.s; s++) {
            const v = state(a, t, p, s),
              q = proj(v);
            dots.push({
              q,
              muted,
              col,
              ghost,
              p,
              s,
              ang: Math.atan2(...proj(v.slice(3)).slice(0, 2).reverse()),
            });
          }
        }
      };
      if (overlay) orbitSet(b, true);
      orbitSet(l, false);
      const equator = lesson < 3;
      if (equator) trace({ ...l, h: 0, e: 0, i: 0, o: 0 }, 0, orange, [5, 5], 1.25, 0.95, true);
      function strokes(side) {
        for (const path of shapes) {
          c.save();
          c.setLineDash(path.dash);
          c.strokeStyle = path.color;
          c.lineWidth = path.weight;
          c.globalAlpha = path.opacity * (side === 'front' || path.flat ? 1 : 0.64);
          if (path.weight > 2) {
            c.shadowBlur = 9;
            c.shadowColor = path.color;
          }
          c.stroke(path[side]);
          c.restore();
        }
      }
      strokes('back');
      // The teaching clock defines an illustrative, fixed initial Earth orientation.
      globe.draw(c, 0, 0, r, this.yaw + 159 - (t * 360) / 86164.0905, this.lat, 0, this.drag);
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.lineWidth = 1.2;
      c.strokeStyle = '#abe4ffbc';
      c.stroke();
      if (lesson === 2) {
        const vector = (a, d) => [cos(a) * d, sin(a) * d, 0];
        for (const [ang, text, color] of [
          [0, '参考方向 X', white],
          [l.o * rad, '', cyan],
        ]) {
          const q = proj(vector(ang, R + l.h));
          c.setLineDash([5, 4]);
          c.strokeStyle = color;
          c.lineWidth = 1.15;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(q[0], q[1]);
          c.stroke();
          c.setLineDash([]);
          if (text) labels.push([proj(vector(ang, R * 0.66)), text, color]);
        }
        if (this.which === 'north' && l.o) {
          c.strokeStyle = cyan;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(0, 0, r * 0.35, 0, -l.o * rad, true);
          c.stroke();
        }
      }
      strokes('front');
      function angleArc(from, delta, scale, label, color) {
        if (Math.abs(delta) < 0.01) return;
        const a = -from * rad,
          end = a - delta * rad,
          z = r * scale;
        c.save();
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, z, a, end, true);
        c.closePath();
        c.fillStyle = color + '26';
        c.fill();
        c.beginPath();
        c.arc(0, 0, z, a, end, true);
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.stroke();
        if (delta >= 15) {
          const m = (a + end) / 2,
            sz = mobile ? 11 : 13;
          c.font = 'bold ' + sz + 'px Georgia';
          c.fillStyle = '#fff';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.shadowColor = '#001532';
          c.shadowBlur = 4;
          c.fillText(label, (z + 11) * cos(m), (z + 11) * sin(m));
        }
        c.restore();
      }
      if (lesson === 1 && this.which === 'side') {
        angleArc(0, l.i, 0.44, 'i', orange);
      }
      if (lesson === 4 && this.which === 'face') {
        const angle = Orbit.wrap(atan2(-proj(state(l, t))[1], proj(state(l, t))[0]) / rad - l.w);
        c.save();
        c.lineWidth = 1;
        c.strokeStyle = '#ffffffa6';
        c.setLineDash([4, 3]);
        for (const q of [...labels.map((item) => item[0]), dots.find((d) => !d.ghost).q]) {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(q[0], q[1]);
          c.stroke();
        }
        c.restore();
        angleArc(0, l.w, 0.36, 'ω', orange);
        angleArc(l.w, angle, 0.63, 'ν', cyan);
      }
      if (equator && lesson !== 2) {
        const ang = lon + (this.lat < 0 ? 1.13 : -1.1);
        labels.push([proj([R * cos(ang), R * sin(ang), 0]), '赤道', orange]);
      }
      function disc(q, sz, col, outline, weight = 1.3) {
        c.beginPath();
        c.arc(q[0], q[1], sz, 0, tau);
        c.fillStyle = col;
        c.fill();
        c.lineWidth = weight;
        c.strokeStyle = outline;
        c.stroke();
      }
      const used = [];
      function tag(q, text, col, side = 1, pin = false) {
        if (blocked(q)) return;
        const size = mobile ? 11 : 12.5;
        c.font = '550 ' + size + 'px "Segoe UI","Microsoft YaHei",sans-serif';
        const w = c.measureText(text).width + 16,
          h = size + 11;
        const sx = q[0] > 0 ? 1 : -1,
          sy = q[1] > 0 ? 1 : -1;
        const clamp = (x, A, B) => max(A, min(x, B));
        let box;
        for (const [dx, dy] of [
          [sx, sy * side],
          [sx, -sy * side],
          [-sx, sy * side],
          [-sx, -sy * side],
          [0, -sy * 2],
          [0, sy * 2],
        ]) {
          const x = clamp(
            q[0] + dx * (w * 0.5 + (pin ? 22 : 11)),
            -x0 + w * 0.5 + 5,
            x0 - w * 0.5 - 5,
          );
          const y = clamp(
            q[1] + dy * (h * 0.5 + (pin ? 17 : 6)),
            -y0 + h * 0.5 + 48,
            y0 - h * 0.5 - 34,
          );
          if (
            used.some((b) => abs(x - b.x) < (w + b.w) / 2 + 4 && abs(y - b.y) < (h + b.h) / 2 + 4)
          )
            continue;
          if (abs(x - q[0]) < w * 0.5 && abs(y - q[1]) < h * 0.5 + 2) continue;
          box = { x, y, w, h };
          break;
        }
        if (!box) return;
        used.push(box);
        const { x, y } = box;
        c.strokeStyle = col;
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(q[0], q[1]);
        c.lineTo(x, y);
        c.stroke();
        c.beginPath();
        c.roundRect(x - w / 2, y - h / 2, w, h, 6);
        c.fillStyle = 'rgba(6,23,45,.91)';
        c.fill();
        c.strokeStyle = col + '58';
        c.stroke();
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.fillStyle = col;
        c.fillText(text, x, y + 0.7);
      }
      const primary = dots.find((d) => !d.ghost);
      if ((lesson === 1 || lesson === 2) && !blocked(primary.q)) {
        const q = primary.q;
        if (lesson === 1 && q[2] >= 0) {
          const foot = q.map((x) => (x * R) / (R + l.h));
          c.save();
          c.strokeStyle = '#b9efdc';
          c.setLineDash([3, 3]);
          c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(q[0], q[1]);
          c.lineTo(foot[0], foot[1]);
          c.stroke();
          c.restore();
          disc(foot, 3, '#85f2be', '#16454f');
          if (hypot(q[0] - foot[0], q[1] - foot[1]) > 9) tag(foot, '星下点', '#85f2be', -1);
        }
        c.save();
        c.translate(q[0], q[1]);
        c.rotate(primary.ang);
        c.strokeStyle = cyan;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(10, 0);
        c.lineTo(29, 0);
        c.lineTo(23, -4);
        c.moveTo(29, 0);
        c.lineTo(23, 4);
        c.stroke();
        c.restore();
      }
      if (l.p === 1 && !blocked(primary.q)) {
        const value =
          lesson === 0
            ? l.h + ' km'
            : lesson === 1
              ? 'i = ' + l.i + '°'
              : lesson === 3 || lesson === 4
                ? '当前 ' + Math.round(metrics(l, t).altitude) + ' km'
                : '卫星';
        tag(primary.q, value, cyan, 1, true);
      }
      if (l.p === 1 && blocked(primary.q)) {
        c.fillStyle = '#d7e8ff';
        c.font = '12px "Microsoft YaHei"';
        c.textAlign = 'center';
        c.fillText('卫星被地球遮挡', 0, r * 0.72);
      }
      for (const [q, text, color] of labels) {
        if (
          blocked(q) ||
          (!blocked(primary.q) && hypot(q[0] - primary.q[0], q[1] - primary.q[1]) < 17)
        )
          continue;
        disc(q, 2.8, color, '#061932', 1);
        tag(q, text, color);
      }
      for (const d of dots) {
        const { q, ghost, muted, col } = d;
        if (blocked(q)) continue;
        if (ghost) {
          disc(q, l.p === 1 ? 5.2 : 3.5, '#0d203c9e', '#edf5ff', 1.3);
          continue;
        }
        if (l.p > 1) {
          disc(q, mobile ? 3.1 : 4, col, muted ? '#26395e' : '#061326', 1.25);
          continue;
        }
        // A solar array icon turns with the projected velocity vector.
        c.save();
        c.translate(q[0], q[1]);
        c.rotate(d.ang);
        if (mobile) c.scale(0.82, 0.82);
        c.shadowColor = '#001020';
        c.shadowBlur = 7;
        c.fillStyle = '#e4f9ff';
        c.fillRect(-1, -16, 2, 32);
        c.shadowBlur = 0;
        for (const n of [-16, 6]) {
          c.fillStyle = '#196ddb';
          c.strokeStyle = '#a1e9ff';
          c.lineWidth = 1.2;
          c.fillRect(-4, n, 8, 10);
          c.strokeRect(-4, n, 8, 10);
          c.beginPath();
          c.moveTo(0, n);
          c.lineTo(0, n + 10);
          for (let j = 1; j < 3; j++) {
            c.moveTo(-4, n + (j * 10) / 3);
            c.lineTo(4, n + (j * 10) / 3);
          }
          c.lineWidth = 0.55;
          c.stroke();
        }
        c.fillStyle = orange;
        c.fillRect(-5, -4, 10, 8);
        c.strokeStyle = '#fff';
        c.lineWidth = 1.4;
        c.strokeRect(-5, -4, 10, 8);
        c.fillStyle = '#fff';
        c.fillRect(5, -2, 3, 4);
        c.restore();
      }
      return overlay;
    }
  }
  window.OrbitScene = Scene;
})();
