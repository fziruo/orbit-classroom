/* Orthographic rasterizer for a rotating spherical Earth. No network requests. */
(function () {
  'use strict';
  const DEG = Math.PI / 180,
    { sin, cos, sqrt, asin, atan2, floor, min, max } = Math;
  const image = new Image();
  let texture, width, height;
  image.onload = () => {
    const source = document.createElement('canvas');
    width = source.width = image.width;
    height = source.height = image.height;
    const c = source.getContext('2d', { willReadFrequently: true });
    c.drawImage(image, 0, 0);
    texture = c.getImageData(0, 0, width, height).data;
    // Deep ocean tones separate the surface from the orbital overlays.
    for (let k = 0; k < texture.length; k += 4) {
      const r = texture[k],
        g = texture[k + 1],
        b = texture[k + 2];
      const water = min(1, max(0, (b - r - 13) / 42)) * min(1, max(0, (b - g + 3) / 14));
      const relief = max(0, b - 148);
      const dry = 1 - water;
      texture[k] = dry * (r * 0.87 - 14) + water * (8 + 0.14 * relief);
      texture[k + 1] = dry * (g * 0.95 + 1) + water * (44 + 0.62 * relief);
      texture[k + 2] = dry * (b * 0.91 + 9) + water * (94 + 0.76 * relief);
    }
    window.dispatchEvent(new Event('earthready'));
  };
  image.src = window.EARTH_JPEG;
  class Globe {
    constructor() {
      this.layer = document.createElement('canvas');
      this.c = this.layer.getContext('2d');
      this.key = '';
    }
    // Cache latitude, longitude offset and lighting. A changing longitude then
    // needs only a row offset into the source texture for each visible pixel.
    prepare(n, pitch) {
      const layer = this.layer;
      layer.width = layer.height = n;
      const N = n * n;
      this.img = this.c.createImageData(n, n);
      this.start = new Int32Array(n);
      this.lookup = new Int32Array(N);
      this.bright = new Float32Array(N);
      this.haze = new Float32Array(N);
      const size = n / 2,
        cp = cos(pitch),
        sp = sin(pitch);
      for (let y = 0; y < n; y++) {
        const v = (size - y - 0.5) / size;
        const x0 = (this.start[y] = Math.ceil(size - 0.5 - size * sqrt(1 - v * v)));
        for (let x = x0; x < n - x0; x++) {
          const u = (x + 0.5 - size) / size,
            j = y * n + x,
            z = sqrt(max(0, 1 - u * u - v * v));
          const lon = atan2(u, z * cp - v * sp);
          const lat = asin(min(1, max(-1, z * sp + v * cp)));
          const ty = min(height - 1, floor(height * (0.5 - lat / Math.PI)));
          const tx = floor(width * (0.5 + lon / (Math.PI * 2))) % width;
          this.lookup[j] = ty * width + tx;
          const light = -0.53 * u + 0.42 * v + 0.7 * z;
          const rim = (1 - z) ** 3;
          this.bright[j] = 0.23 + 0.87 * min(1, max(0, light + 0.12)) ** 0.62;
          this.haze[j] = (16 * (1 - z) + 115 * rim) * (0.82 + 0.34 * light);
        }
      }
      this.lastX = -1;
    }
    draw(ctx, x, y, r, lon, lat, roll = 0, coarse = false) {
      if (!texture) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = '#16406d';
        ctx.fill();
        return;
      }
      const factor = min(2, window.devicePixelRatio || 1);
      const n = min(coarse ? 420 : 1040, Math.ceil(r * factor) * 2);
      const key = n + ':' + lat.toFixed(4);
      if (this.key !== key) {
        this.prepare(n, lat * DEG);
        this.key = key;
      }
      const shift = Math.round(((((lon / 360) % 1) + 1) % 1) * width) % width;
      if (this.lastX !== shift) {
        const data = this.img.data;
        for (let i = 0; i < n; i++) {
          const start = this.start[i] + i * n,
            end = (i + 1) * n - this.start[i];
          for (let j = start; j < end; j++) {
            const base = this.lookup[j],
              offset = base + shift - ((base % width) + shift >= width ? width : 0);
            const k = offset * 4,
              t = 4 * j,
              b = this.bright[j],
              a = this.haze[j];
            data[t] = texture[k] * b + a * 0.52;
            data[t + 1] = texture[k + 1] * b + a * 1.3;
            data[t + 2] = texture[k + 2] * b + a * 2 + 6;
            data[t + 3] = 255;
          }
        }
        this.c.putImageData(this.img, 0, 0);
        this.lastX = shift;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(roll);
      ctx.drawImage(this.layer, -r, -r, r * 2, r * 2);
      ctx.restore();
    }
  }
  Globe.texture = image;
  window.EarthGlobe = Globe;
})();
