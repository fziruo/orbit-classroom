/* Lesson text, live parameter hints and feedback for lessons 08–12. */
window.DesignLessons = (() => {
  'use strict';
  const D = Design;
  const { names, num, overlapMessage, percent } = DesignReport;
  const course = [
    {
      name: '星地覆盖',
      title: '一颗卫星能看见哪里？',
      intro: '改变高度和最低仰角，对照侧视图中的仰角和地图上的覆盖圈，再看地面站能看见卫星多久。',
      practice: '将最低仰角从 10° 提高到 30°。覆盖半径和可见时间会一起增加吗？',
      answer:
        '最低仰角越高，站点越难看见贴近地平线的卫星。用世界地图看星下点轨迹，再点击时间条观察一次过境。',
    },
    {
      name: '同星数排布',
      title: '同样 24 颗星，怎么分到各个轨道面？',
      intro:
        '固定总星数，对照 3 面 × 8 星、4 面 × 6 星和 6 面 × 4 星。先猜哪组中断最短，再看时间条。',
      practice:
        '比较 B 和 C 的最长中断。选 C，点「用 C 替换我的方案」，再把 F 改为 0。先检查星位重合提示，再判断方案是否可用。',
      answer:
        '总星数相同，增加轨道面会减少每面的卫星数。面间和面内间隔一起改变，覆盖时段可能更均匀，也可能更集中。结果取决于站点、时窗和初始位置。',
    },
    {
      name: '多层组合',
      title: '第二层该补在哪里？',
      intro: '给每层分别设置高度、倾角、轨道面和相位，比较各层单独可见的时段与组合后的覆盖。',
      practice:
        '点「试北纬 70°」，记录第一层的空档。加一层，再从首层减去新增星数。若只服务这个站，第一层还有必要吗？',
      answer:
        '组合覆盖是各层可见时间的并集。若两层同时可见，重数会增加，覆盖率不一定增加。同预算比较时，记得从原层扣除新增星数。',
    },
    {
      name: '性能评价',
      title: '地面看得见，全网就能连通吗？',
      intro: '把覆盖、可见重数、重访间隙和星间网络分开评价，判断每一个数值能回答什么问题。',
      practice:
        '点「组网示例」，将星间距离上限从 6,000 km 降到 4,000 km。全网连通率和站点覆盖率各自怎样变化？',
      answer:
        '地面几何可见性由轨道和仰角决定，星间连通性还要看拓扑、遮挡和距离上限。一个分离的网络仍然可能让地面站一直看到卫星。',
    },
    {
      name: '综合设计',
      title: '你的星座能完成这项任务吗？',
      intro: '先定义地面站和指标，再选择星座构型。用统一条件检验你的设计，并写出取舍依据。',
      practice:
        '在卫星预算内提交一套构型。至少与一个同条件方案比较，再换一个起始历元或更细采样步长，判断结论是否稳健。',
      answer:
        '若时间覆盖率很高却仍有长中断，优先检查空档分布。若站点超出倾角与覆盖半角所能到达的纬度范围，先检查倾角和高度。若只有连通率未通过，检查星间距离和面内间隔。',
    },
  ];
  function explain({ n, choice, opts, layer, plans, solo }, locked, preview) {
    const plan = n === 8 ? solo : plans[choice],
      l = plan[layer];
    if (n !== 8 && choice !== 3)
      return (
        '基准方案 ' +
        names[choice] +
        ' 固定为 550 km、53°、F = 1。可替换到「我的方案」再单独改动一个参数。'
      );
    if (n === 8)
      return '打开地面轨迹，白色虚线表示未来一圈的星下点路径。卫星进入本站视野时，地面站与卫星之间出现绿色连线。';
    if (n === 9)
      return (
        'T = P × S。' +
        (locked
          ? '总星数锁定为 24，改变轨道面数时，每面星数自动调整。'
          : '总星数已解锁，比较时请同时留意卫星数量。') +
        '相位因子 F 取 0 到 ' +
        (l.p - 1) +
        ' 的整数。'
      );
    if (n === 10)
      return plan.length === 1
        ? '点「加一层」，给第二层设置不同的倾角和高度。下方会分开显示各层和合并后的可见时段。'
        : '各层共享历元，参数独立。只在第一层无星可见时补上的时段，才会提高单站时间覆盖率。';
    if (n === 11)
      return preview
        ? '在观测条件中把星间距离上限调到 4,000 km。比较全网连通率与单站覆盖率，再回到自己的方案。'
        : '点「组网示例」临时试用 48 颗星。全网连通时，每颗星都能直接或经其他星联系所有卫星。';
    return (
      '本层星下点最远到南北纬 ' +
      Math.min(l.i, 180 - l.i) +
      '°，单星覆盖半角约 ' +
      num(D.footprint(l.h, opts.el) / Orbit.rad, 2) +
      '°。先判断能否覆盖本站，再比较时间条。'
    );
  }
  function latitudeHint(plan, opts) {
    const b = D.latitudeBand(plan, opts);
    if (!b.outside) return '';
    return (
      '为什么看不见？' +
      (plan.length > 1 ? '覆盖最远的是第 ' + (b.index + 1) + ' 层。' : '') +
      '星下点最远到 ' +
      num(b.track) +
      '°，再加覆盖半角 ' +
      num(b.half, 2) +
      '°，最多约到 ' +
      num(b.limit, 2) +
      '°。站点纬度为 ' +
      Math.abs(opts.lat) +
      '°，超出范围。先让倾角靠近 90° 或提高轨道高度，只增加同轨卫星无效。'
    );
  }
  function guidance(r, status, plan, opts) {
    if (status.blocked)
      return (
        overlapMessage(r.overlaps) +
        '。即使数值达标也应排除。先试着改变相位因子 F 或面数，再检查星位和性能。'
      );
    const unreachable = latitudeHint(plan, opts);
    if (unreachable && opts.goal > 0) return unreachable;
    const [budget, coverage, gap, net] = status.checks;
    if (!budget)
      return (
        '超出预算 ' + (r.N - opts.budget) + ' 颗。先减少每面星数，或移除对目标站贡献很小的层。'
      );
    if (!coverage)
      return r.multi > 0
        ? '有 ' +
            percent(r.multi) +
            ' 的时间至少两星可见。固定总星数，试着改变面数或 F，让重叠的过境填补空档。'
        : '先确认站点是否接近覆盖边缘。适当提高高度可扩大单星覆盖圈，再比较覆盖时段。';
    if (!gap)
      return '点「定位最长中断」回看空档，固定总星数调整轨道面数和相位 F。比较最长中断是否缩短。';
    if (!net)
      return r.N < 2
        ? '单星无法评价全网连通率。先增加节点。'
        : '查看「星间网络」。先核对距离上限与遮挡，再试着增加每面星数、减小相邻星距离。';
    return '现在试着少用几颗星，或比较另一种同星数排布。写下你为哪一项指标作了取舍。';
  }
  return { course, explain, latitudeHint, guidance };
})();
