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
| [design/design.js](design/design.js) · [design/viewer.js](design/viewer.js) | 第 08–12 课的构型编辑、三维地球与地图、任务复核和报告 |
| [design/guide.js](design/guide.js) | 高纬度站跟做练习。示例独立计算，不写入个人方案 |
| [src/mechanics.js](src/mechanics.js) | 基础篇、设计篇与实验室共享的轨道计算 |
| [src/evaluation.js](src/evaluation.js) | 地面覆盖、时间统计、链路、连通性与阈值检验 |
| [studio/](studio/) | 自由实验室的操作、传播模型与任务演示 |
| [tests/](tests/) | 轨道、星座指标和离线资源的自动检验 |

## 修改课程

1. 用一个问题引入实验，明确哪些条件保持不变。基础篇的课程内容在 `src/lessons.js`，设计篇在 `design/design.js`。更改课程标题或顺序时，同步检查[首页](README.md)的课表和链接。
2. 调整 `src/scene.js` 中的几何标注时，同时检查斜视、俯视和正视轨道。优先让读者看到角度从哪里量起、方向如何定义。
3. 修改轨道模型时，写明单位、参考系和资料来源，在 `tests/orbits.test.js` 中增加可独立验证的数值对照。

## 提交前

- 运行 `npm test`，确认现有检验通过。
- 打开 `index.html`、`design/index.html` 和 `studio/index.html`，检查离线使用、参数重置、播放和小屏布局。
- 修改设计篇时，按 [设计练习](docs/design.md) 交叉核验默认算例，再检查链接复现、时间条回看与报告下载。
- 选择高纬度站，设 Walker-Δ、550 km、75°、4 面 × 3 颗。F = 1 时，即使指标都达标，总评、两次复核和下载报告也应提示重合。改为 F = 2 后旧复核要清空，重新复核应达标。
- 从第 08 课带 30° 仰角进入第 09 课，确认构型重置和条件还原各自独立。第 11 课试用组网示例，切课后检查原构型和星间距离上限恢复。走完跟做练习也应保留个人方案。
- 确认分享链接能恢复参数。使用第三方资料时，在 `NOTICE.md` 补充许可和来源。
- 通过 Pull Request 描述做了什么、如何验证。提交贡献时请确认可按本仓库 MIT 许可发布。
