# 参与轨道教室

欢迎报告概念、数值、无障碍或移动端体验问题。说明所在课次、复现步骤、预期现象和实际现象。可附「分享实验」生成的链接。请勿提交个人信息、非公开星历或账号凭据。

## 运行项目

完整解压仓库后，直接用浏览器打开 `index.html` 即可。也可以在仓库根目录运行 `python -m http.server 8000`，访问 <http://localhost:8000/> 调试在线行为。使用 Node.js 22 或更新版本运行 `npm test`，无需安装依赖。

## 在哪里修改

| 文件 | 用途 |
| --- | --- |
| [src/lessons.js](src/lessons.js) | 第 01–07 课的实验、解释、词典和随堂一问 |
| [src/classroom.js](src/classroom.js) | 基础篇参数联动、时间控制、进度和分享 |
| [src/scene.js](src/scene.js) · [src/earth.js](src/earth.js) | 三维投影、遮挡、角度标注和地球纹理 |
| [design/lessons.js](design/lessons.js) · [design/guide.js](design/guide.js) | 第 08–12 课的文字、反馈和独立的高纬度跟做练习 |
| [design/design.js](design/design.js) · [design/session.js](design/session.js) | 构型编辑、课程切换、输入校验、本机进度和分享链接 |
| [design/viewer.js](design/viewer.js) · [design/results.js](design/results.js) | 三维地球、地图、时间条、对比表和设计结论 |
| [design/atlas.js](design/atlas.js) · [design/heatmap.js](design/heatmap.js) | 热力图的分课展示、分批计算、缓存、区域读数与画布交互 |
| [design/report.js](design/report.js) | 页面与报告共用的判定文案、两日复核和 Markdown 导出 |
| [src/mechanics.js](src/mechanics.js) · [src/topology.js](src/topology.js) | 共用的轨道传播、相位、最小间距、层内邻接和跨层互选 |
| [src/evaluation.js](src/evaluation.js) | 共用时刻采样、单站与组网评价、挑战任务条件和阈值判定 |
| [src/coverage.js](src/coverage.js) | 多层足迹并集、格点时间覆盖率、最长中断与球面面积加权 |
| [studio/propagation.js](studio/propagation.js) · [studio/network.js](studio/network.js) | 自由实验室的根数转换、J₂、SGP4、算力分布和任务路由 |
| [studio/studio.js](studio/studio.js) · [studio/settings.js](studio/settings.js) | 实验室交互、参数范围、课程导入和配置存储 |
| [studio/viewer.js](studio/viewer.js) · [studio/inspector.js](studio/inspector.js) | 绘图与点选、邻星列表、任务步骤和坐标读数 |
| [studio/experiments.js](studio/experiments.js) · [studio/series.js](studio/series.js) · [studio/timeline.js](studio/timeline.js) | 方案副本、配置差异、单站时间序列和曲线回看 |
| [studio/reference.js](studio/reference.js) · [studio/contact.js](studio/contact.js) · [studio/validation.js](studio/validation.js) | 轨道与站点参考数据、离线复核、误差展示。参考数据的独立生成方式见 [Orekit](tools/validation/README.md) 和 [SciPy](docs/contact.md) |
| [src/base.css](src/base.css) | 课程共用样式。基础篇、设计篇和热力图的样式分别放在 `src/classroom.css`、`design/design.css` 和 `design/atlas.css` |
| [tests/](tests/) | 轨道、星座指标和离线资源的自动检验 |

三个入口都按 HTML 中声明的顺序加载本地脚本。计算模块可以直接在 Node.js 中测试，页面脚本负责连接控件和图形。修改轨道或连边规则时，先检查共用模块，再核对设计篇和实验室在同一时刻的输出。

## 修改课程

1. 用一个问题引入实验，明确哪些条件保持不变。基础篇的课程内容在 `src/lessons.js`，设计篇在 `design/lessons.js`。更改课程标题或顺序时，同步检查[首页](README.md)的课表和链接。
2. 调整 `src/scene.js` 中的几何标注时，同时检查斜视、俯视和正视轨道。优先让读者看到角度从哪里量起、方向如何定义。
3. 修改轨道模型时，写明单位、参考系和资料来源，在 `tests/orbits.test.js` 中增加可独立验证的数值对照。

## 提交前

- 运行 `npm test` 和 `git diff --check`。自动测试覆盖数值、任务路径、分享与报告，并检查三个入口的离线资源和脚本顺序。实际点击、绘图和布局仍需用浏览器核对。
- 打开 `index.html`、`design/index.html` 和 `studio/index.html`，检查离线使用、参数重置、播放和小屏布局。
- 修改设计篇时，按 [设计练习](docs/design.md) 交叉核验默认算例，再检查链接复现、时间条回看与报告下载。
- 选择高纬度站，设 Walker-Δ、550 km、75°、4 面 × 3 颗。F = 1 时，即使指标都达标，总评、两次复核和下载报告也应提示重合。改为 F = 2 后旧复核要清空，重新复核应达标。
- 从第 08 课带 30° 仰角进入第 09 课，确认构型重置和条件还原各自独立。第 11 课试用组网示例，切课后检查原构型和星间距离上限恢复。走完跟做练习也应保留个人方案。
- 在第 10 课切换合并和单层视图。在第 11 课用跨日界线的选区，分别核对极值定位、放大表和分享恢复。热力图与任务判定共用 `groundSamples` 和 `Coverage.Grid`，格点结果应与同坐标的单站时间条一致。
- 第 12 课分别编辑普通方案和毕业挑战，往返切换后检查构型和文字隔离。挑战的区域门槛同时参与试算、两日复核和报告。修改构型后旧复核必须失效。
- 确认分享链接能恢复参数。使用第三方资料时，在 `NOTICE.md` 补充许可和来源。
- 通过 Pull Request 描述做了什么、如何验证。提交贡献时请确认可按本仓库 MIT 许可发布。
