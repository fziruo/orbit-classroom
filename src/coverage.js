/* Equal-angle grid. Cells sample their centres, starting at the north-west corner.
   Coordinates are degrees. A west edge east of the east edge crosses the date line. */
(function (root) {
  'use strict';
  const { rad } =
    typeof module === 'object' && module.exports ? require('./mechanics.js') : root.Orbit;
  const step = 5,
    width = 360 / step,
    height = 180 / step;
  const world = { south: -90, north: 90, west: -180, east: 180 };
  const longitude = (x) => (x + 0.5) * step - 180;
  const latitude = (y) => 90 - (y + 0.5) * step;
  const wrap = (x) => (x + width) % width;
  const rows = Array.from({ length: height }, (_, y) => {
    const angle = latitude(y) * rad;
    return { sin: Math.sin(angle), cos: Math.cos(angle) };
  });
  function valid(area) {
    if (
      !area ||
      !Object.keys(world).every((k) => Number.isInteger(area[k]) && area[k] % step === 0)
    )
      return false;
    const { south, north, west, east } = area;
    return (
      south >= -90 &&
      south < north &&
      north <= 90 &&
      west >= -180 &&
      west < 180 &&
      east > -180 &&
      east <= 180 &&
      west !== east
    );
  }
  function extent(area) {
    if (!valid(area)) throw new RangeError('Invalid coverage grid bounds');
    return {
      left: (area.west + 180) / step,
      top: (90 - area.north) / step,
      cols: ((area.east - area.west + 360) % 360 || 360) / step,
      rows: (area.north - area.south) / step,
    };
  }
  function index(lat, lon) {
    const y = Math.min(height - 1, Math.max(0, Math.floor((90 - lat) / step)));
    const x = Math.min(width - 1, Math.max(0, Math.floor((180 + lon) / step)));
    return y * width + x;
  }
  function position(k) {
    return { lat: latitude(Math.floor(k / width)), lon: longitude(k % width) };
  }

  // On each latitude a spherical footprint is one longitude interval, possibly
  // split at ±180°. Range additions form the union of *all* layers before counting.
  class Grid {
    constructor(dt, area = world) {
      const box = extent(area);
      this.start = box.top;
      this.end = box.top + box.rows;
      this.dt = dt;
      this.frames = 0;
      this.changes = new Int16Array((width + 1) * height);
      this.hits = new Uint16Array(width * height);
      this.gap = new Uint16Array(width * height);
      this.peak = new Uint16Array(width * height);
    }
    add(nodes) {
      const d = this.changes,
        scale = step * rad;
      d.fill(0, this.start * (width + 1), this.end * (width + 1));
      for (const node of nodes) {
        const lat = Math.asin(Math.min(1, Math.max(-1, node.z)));
        const first = Math.max(this.start, Math.floor((Math.PI / 2 - lat - node.half) / scale));
        const last = Math.min(this.end, Math.ceil((Math.PI / 2 - lat + node.half) / scale));
        if (last <= first) continue;
        const centre = (Math.atan2(node.y, node.x) + Math.PI) / scale - 0.5;
        const horizontal = Math.sqrt(node.x * node.x + node.y * node.y);
        for (let y = first; y < last; y++) {
          const base = y * (width + 1);
          const projection = horizontal * rows[y].cos;
          const target = node.threshold - 1e-12 - node.z * rows[y].sin;
          if (target > projection) continue;
          if (target <= -projection) {
            d[base]++;
            continue;
          }
          const half = Math.acos(target / projection) / scale;
          const a = Math.ceil(centre - half),
            b = Math.floor(centre + half);
          if (b < a) continue;
          const left = wrap(a),
            right = wrap(b);
          if (left > right) d[base]++;
          d[base + left]++;
          d[base + right + 1]--;
        }
      }
      for (let y = this.start; y < this.end; y++) {
        let active = 0;
        for (let k = y * width; k < (y + 1) * width; k++) {
          active += d[k + y];
          if (active) {
            this.hits[k]++;
            this.gap[k] = 0;
          } else if (++this.gap[k] > this.peak[k]) this.peak[k] = this.gap[k];
        }
      }
      this.frames++;
    }
    coverage(k) {
      return (100 * this.hits[k]) / this.frames;
    }
    longest(k) {
      return (this.peak[k] * this.dt) / 60;
    }
    summary(area = world) {
      const box = extent(area);
      if (!this.frames || box.top < this.start || box.top + box.rows > this.end)
        throw new RangeError('Region outside sampled latitudes');
      let sum = 0,
        weight = 0,
        weakest = box.top * width + box.left,
        worst = weakest;
      for (let y = box.top; y < box.top + box.rows; y++) {
        let hits = 0;
        for (let x = 0; x < box.cols; x++) {
          const k = y * width + wrap(box.left + x);
          hits += this.hits[k];
          if (this.hits[k] < this.hits[weakest]) weakest = k;
          if (this.peak[k] > this.peak[worst]) worst = k;
        }
        // Cell area is proportional to cos(centre latitude) for equal angular steps.
        const mean = (100 * hits) / (box.cols * this.frames);
        sum += mean * rows[y].cos;
        weight += rows[y].cos;
      }
      return {
        area,
        count: box.cols * box.rows,
        mean: sum / weight,
        weakest,
        minimum: this.coverage(weakest),
        worst,
        longest: this.longest(worst),
      };
    }
  }
  const api = { step, width, height, world, valid, extent, index, position, Grid };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Coverage = api;
})(globalThis);
