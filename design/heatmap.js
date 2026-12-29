/* Equirectangular view of time statistics. The playback clock is deliberately absent. */
window.Heatmap = (() => {
  'use strict';
  const C = Coverage;
  const coverage = ['#12254e', '#255eaf', '#0cabbd', '#75dfbc', '#ffe28b'];
  const gap = ['#153960', '#3a77a6', '#efcf84', '#f18655', '#b63053'];
  function scale(metric, single, hours) {
    if (metric === 'longest')
      return {
        title: '最长中断',
        unit: '分钟',
        colors: gap,
        ticks: [0, 15, 60, 240, hours * 60],
      };
    return {
      title: '时间覆盖率',
      unit: '%',
      colors: coverage,
      ticks: single ? [0, 1, 3, 10, 100] : [0, 25, 50, 75, 100],
    };
  }
  // Each labelled interval occupies one quarter of the colour bar.
  function palette({ colors, ticks }) {
    const rgb = colors.map((hex) =>
      hex
        .slice(1)
        .match(/../g)
        .map((s) => parseInt(s, 16)),
    );
    return (v) => {
      let i = 0;
      while (i < ticks.length - 2 && v > ticks[i + 1]) i++;
      const t = (v - ticks[i]) / (ticks[i + 1] - ticks[i]);
      const color = rgb[i].map((a, j) => Math.round(a + t * (rgb[i + 1][j] - a)));
      return 'rgb(' + color.join(',') + ')';
    };
  }
  function create(canvas, choose) {
    const base = document.createElement('canvas');
    const b = base.getContext('2d');
    const ctx = canvas.getContext('2d');
    let selected = 0;
    function draw(grid, metric, legend, opts, area) {
      const W = canvas.clientWidth;
      if (!W) return;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = base.width = Math.round(W * ratio);
      canvas.height = base.height = Math.round((W * ratio) / 2);
      const H = W / 2,
        size = W / C.width;
      b.scale(ratio, ratio);
      const color = palette(legend);
      for (let y = 0; y < C.height; y++)
        for (let x = 0; x < C.width; x++) {
          b.fillStyle = color(grid[metric](y * C.width + x));
          b.fillRect(x * size, y * size, size + 1, size + 1);
        }
      const image = EarthGlobe.texture;
      if (image.naturalWidth) {
        b.globalAlpha = 0.23;
        b.drawImage(image, 0, 0, W, H);
        b.globalAlpha = 1;
      }
      for (let y = 6; y < C.height; y += 6) {
        b.fillStyle = y === 18 ? '#ffffff99' : '#ffffff40';
        b.fillRect(0, y * size, W, 0.8);
      }
      b.fillStyle = '#ffffff30';
      for (let x = 6; x < C.width; x += 6) b.fillRect(x * size, 0, 0.7, H);
      if (area) {
        const { left, top, cols, rows } = C.extent(area);
        for (const start of [left, left - C.width]) {
          if (start + cols <= 0) continue;
          b.lineWidth = 3;
          b.strokeStyle = '#0c1e47';
          b.strokeRect(start * size, top * size, cols * size, rows * size);
          b.lineWidth = 1.7;
          b.strokeStyle = '#ffe493';
          b.strokeRect(start * size, top * size, cols * size, rows * size);
        }
      }
      b.font = (W < 420 ? 10 : 12) + 'px Arial,sans-serif';
      b.lineWidth = 3;
      b.lineJoin = 'round';
      b.strokeStyle = '#0a224bba';
      b.fillStyle = 'white';
      for (let lat = -60; lat <= 60; lat += 30) {
        const label = DesignReport.latitude(lat),
          y = ((90 - lat) * W) / 360 - 4;
        b.strokeText(label, 6, y);
        b.fillText(label, 6, y);
      }
      b.save();
      b.translate(((180 + opts.lon) * W) / 360, ((90 - opts.lat) * W) / 360);
      b.rotate(Math.PI / 4);
      b.fillStyle = '#ffdf67';
      b.strokeStyle = '#142247';
      b.lineWidth = 1.4;
      b.fillRect(-3.5, -3.5, 7, 7);
      b.strokeRect(-3.5, -3.5, 7, 7);
      b.restore();
    }
    function focus(k, band) {
      selected = k;
      const s = canvas.width / C.width;
      const x = k % C.width,
        y = Math.floor(k / C.width);
      ctx.drawImage(base, 0, 0);
      if (band) {
        ctx.fillStyle = '#03143165';
        ctx.fillRect(0, 0, canvas.width, band[0] * s);
        ctx.fillRect(0, band[1] * s, canvas.width, canvas.height);
      }
      for (const [width, color] of [
        [3.5, '#081937'],
        [1.7, '#fff'],
      ]) {
        ctx.lineWidth = width * Math.min(devicePixelRatio || 1, 2);
        ctx.strokeStyle = color;
        ctx.strokeRect(x * s, y * s, s, s);
      }
    }
    canvas.onclick = (e) => {
      const r = canvas.getBoundingClientRect();
      choose(
        C.index(
          90 - ((e.clientY - r.top) * 180) / r.height,
          ((e.clientX - r.left) * 360) / r.width - 180,
        ),
      );
    };
    canvas.onkeydown = (e) => {
      const key = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -C.width, ArrowDown: C.width }[e.key];
      if (!key) return;
      e.preventDefault();
      const row = Math.floor(selected / C.width) * C.width;
      choose(
        Math.abs(key) === 1
          ? row + ((selected + key + C.width) % C.width)
          : Math.max(
              selected % C.width,
              Math.min(selected + key, (C.height - 1) * C.width + (selected % C.width)),
            ),
      );
    };
    return { draw, focus };
  }
  return { create, scale, palette };
})();
