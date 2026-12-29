/* One shared elapsed-time axis. Work is interruptible and runs locally, including on file://. */
(function (root) {
  'use strict';
  const fmt = (t) =>
    [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  const units = { links: ' 条', visible: ' 颗', latency: ' ms', hops: ' 跳', maxEl: '°' };
  const value = (x, k) =>
    Number.isFinite(x) ? x.toFixed(k === 'latency' || k === 'maxEl' ? 1 : 0) + units[k] : '—';
  function extremes(rows) {
    let peak = null,
      longest = null,
      start = null;
    for (let i = 0; i < rows.length - 1; i++) {
      if (rows[i].visible === 0) {
        if (start === null) start = i;
        const duration = rows[i + 1].t - rows[start].t;
        if (!longest || duration > longest.duration) longest = { start, duration };
      } else start = null;
      if (
        Number.isFinite(rows[i].latency) &&
        (peak === null || rows[i].latency > rows[peak].latency)
      )
        peak = i;
    }
    return { peak, longest };
  }
  function attach($, { seek, table, stop }) {
    const canvas = $('curve'),
      metric = $('metric'),
      status = $('job'),
      calc = $('calculate');
    let input,
      available = false,
      series = null,
      job = null,
      active = false,
      index = -1,
      clock = 0;
    const size = () => ({
      duration: Number($('duration').value),
      step: Number($('stepsec').value),
    });
    const pad = 38,
      right = 12;
    function cancel() {
      if (!job) return;
      cancelAnimationFrame(job.frame);
      for (const iter of job.iters) iter.return?.();
      job = null;
      calc.textContent = '计算曲线';
      $('progress').hidden = true;
    }
    function clear() {
      cancel();
      series = null;
      index = -1;
      $('curves').hidden = true;
      calc.disabled = !available;
      status.textContent = available
        ? '从初始历元开始。计算后可沿曲线回看各时刻。'
        : '请先选择至少一个轨道层。';
    }
    function configure(current, base, enabled) {
      input = base ? [current, base] : [current];
      available = enabled;
      clear();
    }
    function leave() {
      active = false;
      if (job) clear();
    }
    function enter() {
      active = true;
      if (series) paint();
      else if (available && !job) start();
    }
    function start() {
      if (job) {
        clear();
        status.textContent = '已停止计算，可调整时长或采样间隔后重算。';
        return;
      }
      if (!available) return;
      stop();
      const opts = size(),
        n = Math.ceil(opts.duration / opts.step) + 1;
      const ref = {
        iters: input.map((m) => StudioSeries.create(m, opts)),
        rows: input.map(() => []),
        count: 0,
        opts,
      };
      job = ref;
      series = null;
      index = -1;
      $('curves').hidden = true;
      $('progress').hidden = false;
      $('progress').max = n * input.length;
      $('progress').value = 0;
      calc.textContent = '取消计算';
      status.textContent = '正在计算当前场景…';
      function tick() {
        if (ref !== job) return;
        try {
          const until = performance.now() + 11;
          do {
            const k = Math.floor(ref.count / n),
              point = ref.iters[k].next();
            if (point.done) throw Error('采样数量不足');
            ref.rows[k].push(point.value);
            ref.count++;
          } while (ref.count < n * input.length && performance.now() < until);
          $('progress').value = ref.count;
          status.textContent = '已采样 ' + ref.count + ' / ' + n * input.length + ' 点';
          if (ref.count < n * input.length) {
            ref.frame = requestAnimationFrame(tick);
            return;
          }
          cancel();
          series = ref.rows;
          finish();
        } catch (e) {
          clear();
          status.textContent = '采样中止，' + e.message;
        }
      }
      ref.frame = requestAnimationFrame(tick);
    }
    calc.onclick = start;
    $('duration').onchange = $('stepsec').onchange = clear;
    const jump = (i) => {
      if (series) seek(series[0][Math.max(0, Math.min(i, series[0].length - 1))].t);
    };
    function finish() {
      $('curves').hidden = false;
      $('otherkey').hidden = series.length === 1;
      const summary = series.map((rows) => StudioSeries.summarize(rows));
      const fields = (x) => [x.coverage, x.longestGap / 60, x.reachability, x.meanLatency];
      table(
        $('summary'),
        ['覆盖率 %', '最长空档 min', '任务可达 %', '平均往返 ms'],
        fields(summary[0]),
        summary[1] && fields(summary[1]),
        [2, 2, 2, 1],
      );
      const tasks = series[0][0].taskEnabled;
      for (const option of metric.options)
        option.disabled = !tasks && !['visible', 'maxEl'].includes(option.value);
      if (metric.selectedOptions[0].disabled) metric.value = 'visible';
      const { peak, longest } = extremes(series[0]);
      $('highlights').replaceChildren();
      function btn(label, i, k) {
        const b = document.createElement('button');
        b.className = 'btn';
        b.textContent = label;
        b.onclick = () => {
          metric.value = k;
          jump(i);
          paint();
        };
        $('highlights').append(b);
      }
      if (longest) btn('定位最长空档', longest.start, 'visible');
      if (peak !== null) btn('定位最高时延', peak, 'latency');
      btn('回到起点', 0, metric.value);
      canvas.setAttribute('aria-valuemax', series[0].length - 1);
      status.textContent = tasks
        ? '曲线按各自起点对齐。打开「任务路径」可看分段耗时。'
        : '单星模式仅分析站点可见性和仰角。';
      cursor(clock, true);
    }
    function cursor(t, force = false) {
      clock = t;
      if (!active || !series) return;
      const { step, duration } = size();
      const next = t > duration ? -1 : Math.round(t / step);
      if (index === next && !force) return;
      index = next;
      paint();
    }
    function read(k) {
      const rows = series.map((s) => s[index]);
      const out = $('sample');
      out.replaceChildren();
      const line = (text, cls = '') => {
        const div = document.createElement('div');
        div.textContent = text;
        div.className = cls;
        out.append(div);
      };
      const label =
        index < 0
          ? '当前时刻在分析区间外，点击曲线跳转。'
          : '+' +
            fmt(rows[0].t) +
            ' · ' +
            rows.map((r, i) => (i ? '基准 ' : '当前 ') + value(r[k], k)).join('  /  ');
      line(label, 'lab-readout');
      canvas.setAttribute('aria-valuenow', index < 0 ? series[0].length - 1 : index);
      canvas.setAttribute('aria-valuetext', label);
      if (index < 0) return;
      rows.forEach((r, i) => {
        const detail = r.target
          ? '接入 ' +
            r.station +
            ' → 计算 ' +
            r.target +
            ' · ' +
            r.hops +
            ' 跳 · ' +
            value(r.latency, 'latency')
          : r.failure || '可见 ' + r.visible + ' 星 · 最高仰角 ' + value(r.maxEl, 'maxEl');
        line((i ? '基准' : '当前') + ' · ' + detail, 'lab-help');
      });
    }
    function paint() {
      if (!series || !active) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const k = metric.value;
      read(k);
      const ctx = canvas.getContext('2d'),
        dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(w * dpr),
        height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      let lo = Infinity,
        hi = -Infinity;
      for (const rows of series)
        for (const r of rows)
          if (Number.isFinite(r[k])) {
            lo = Math.min(lo, r[k]);
            hi = Math.max(hi, r[k]);
          }
      const empty = !Number.isFinite(hi);
      if (empty) {
        lo = 0;
        hi = 1;
      }
      const span = Math.max(1, hi - lo);
      lo =
        k === 'maxEl'
          ? Math.floor(lo)
          : k === 'latency' || k === 'links'
            ? Math.max(0, Math.floor(lo - span * 0.1))
            : 0;
      hi = Math.max(lo + 1, Math.ceil(hi));
      const last = series[0].length - 1;
      const x = (i) => pad + ((w - pad - right) * i) / last;
      const y = (v) => 13 + ((h - 39) * (hi - v)) / (hi - lo);
      ctx.font = '11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#556984';
      function line(x1, y1, x2, y2, color) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      for (let i = 0; i <= 4; i++) {
        ctx.textAlign = 'right';
        const v = lo + ((hi - lo) * i) / 4;
        if ((k === 'visible' || k === 'hops' || k === 'links') && !Number.isInteger(v)) continue;
        line(pad, y(v), w - right, y(v), '#dce5ef');
        ctx.fillText(String(+v.toFixed(1)), pad - 5, y(v) + 4, pad - 6);
      }
      const marks = w < 360 ? 2 : 4;
      for (let i = 0; i <= marks; i++) {
        ctx.textAlign = i === 0 ? 'left' : i === marks ? 'right' : 'center';
        ctx.fillText(fmt((size().duration * i) / marks).slice(0, 5), x((last * i) / marks), h - 6);
      }
      const colors = ['#175ed6', '#bf6218'];
      if (empty) {
        ctx.textAlign = 'center';
        ctx.fillText('当前区间无有效样本', w / 2, h / 2);
      }
      for (let n = 0; n < series.length; n++) {
        const rows = series[n];
        ctx.lineWidth = n ? 1.8 : 1.6;
        ctx.strokeStyle = colors[n];
        ctx.fillStyle = colors[n];
        ctx.setLineDash(n ? [5, 3] : []);
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i <= last; i++) {
          const v = rows[i][k];
          if (!Number.isFinite(v)) {
            pen = false;
            continue;
          }
          if (!pen) ctx.moveTo(x(i), y(v));
          else ctx.lineTo(x(i), y(v));
          if (!pen && !Number.isFinite(rows[i + 1]?.[k]))
            ctx.fillRect(x(i) - 1.5, y(v) - 1.5, 3, 3);
          pen = true;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (index >= 0) {
        line(x(index), 9, x(index), h - 23, '#1f3458');
        for (let i = series.length - 1; i >= 0; i--) {
          const v = series[i][index][k];
          if (!Number.isFinite(v)) continue;
          ctx.beginPath();
          ctx.arc(x(index), y(v), i ? 5 : 3.5, 0, 2 * Math.PI);
          ctx.fillStyle = colors[i];
          ctx.fill();
        }
      }
    }
    function pick(e) {
      if (!series) return;
      const box = canvas.getBoundingClientRect();
      const i = Math.round(
        ((e.clientX - box.left - pad) / (box.width - pad - right)) * (series[0].length - 1),
      );
      if (i !== index || series[0][i]?.t !== clock) jump(i);
    }
    canvas.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      pick(e);
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) pick(e);
    };
    canvas.onkeydown = (e) => {
      if (!series) return;
      const to = {
        ArrowLeft: index - 1,
        ArrowRight: index + 1,
        Home: 0,
        End: series[0].length - 1,
      }[e.key];
      if (to !== undefined) {
        e.preventDefault();
        jump(to);
      }
    };
    new ResizeObserver(paint).observe(canvas);
    metric.onchange = paint;
    return { configure, enter, leave, cursor };
  }
  const api = { extremes, attach };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudioTimeline = api;
})(globalThis);
