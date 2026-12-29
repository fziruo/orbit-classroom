# 轨道教室 · Orbit Classroom

**从一颗卫星开始，动手学轨道力学与星座设计。**

轨道教室是一套面向初学者的中文开源互动课程，打开浏览器即可自学或做课堂演示。第 1 课，你在三维地球上调整一颗卫星的轨道高度，观察它飞得有多快。到了第 12 课，你将为地面站设计一套星座，用仿真结果解释自己的选择。

**[开始第 1 课](https://fziruo.github.io/orbit-classroom/?lesson=1&view=face)**　·　[浏览 12 节课](#12-节互动课)　·　[从星座设计开始](https://fziruo.github.io/orbit-classroom/design/?lesson=8)　·　[下载离线版](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)

## 先猜一猜，轨道越高，卫星飞得越快吗？

两颗卫星分别在离地 **550 km** 和 **1,200 km** 的圆轨道上飞行。如果同时开始计时，哪一颗先绕完一圈？

[![第 1 课，正视一颗卫星的圆轨道。右侧可以调节高度，读取绕行周期和轨道速度。](docs/height.jpg)](https://fziruo.github.io/orbit-classroom/?lesson=1&view=face)

1. [打开高度实验](https://fziruo.github.io/orbit-classroom/?lesson=1&view=face)，记下 550 km 时的「绕行周期」和「轨道速度」。
2. 点击「1200 km」，保持勾选「对照初始轨道」，按下播放。白色虚线上的空心圆代表原来的卫星，青色轨道上是调高后的卫星。
3. 看看谁先转过半圈。点击「讲解与自测」，用一道小题检验自己的判断。

<details>
<summary>做完了？展开看结果和原因</summary>

**550 km 的卫星先绕完一圈。** 圆轨道越高，绕一圈的路越长，卫星飞得也越慢。把高度从 550 km 调到 1,200 km，轨道速度从 7.59 km/s 降至 7.26 km/s，绕行周期从 95.5 分钟增加到 109.3 分钟。

[回看出发 12 分钟后的画面](https://fziruo.github.io/orbit-classroom/?lesson=1&h=1200&view=face&t=720&ref=1)，比较两颗卫星绕地心转过的角度。

</details>

## 12 节互动课

### 第 1–5 课 · 一颗卫星怎样绕地球飞？

每次只改一个参数，先预测画面会怎么变，再拖动滑块验证。遇到陌生符号，可以打开右上角的「参数词典」。

| 轨道基础 | 动手试一试 |
| --- | --- |
| [01　轨道高度](https://fziruo.github.io/orbit-classroom/?lesson=1&view=face) | 把圆轨道降到 350 km，绕一圈会用更长还是更短的时间？ |
| [02　轨道倾角](https://fziruo.github.io/orbit-classroom/?lesson=2) | 对比 60° 和 120°。两颗卫星都能飞到北纬 60° 上空，它们穿过赤道时往哪边飞？ |
| [03　升交点赤经](https://fziruo.github.io/orbit-classroom/?lesson=3) | 俯视北极，把升交点赤经 Ω 从 0° 调到 90°，轨道面绕哪条轴转动？ |
| [04　偏心率](https://fziruo.github.io/orbit-classroom/?lesson=4) | 保持半长轴不变，增大偏心率。近地点和远地点的高度分别怎么变？ |
| [05　轨道内位置](https://fziruo.github.io/orbit-classroom/?lesson=5) | 分别调整近地点幅角和初始真近点角。哪个会转动椭圆，哪个会改变卫星的出发位置？ |

### 第 6–7 课 · 多颗卫星怎样排成星座？

[![第 6 课，6 个颜色不同的轨道面，每面各有 8 颗卫星。](docs/classroom.png)](https://fziruo.github.io/orbit-classroom/?lesson=6&kind=star&p=6&s=8&ref=0&t=300)

**[06　轨道面](https://fziruo.github.io/orbit-classroom/?lesson=6&kind=star&p=6&s=8&ref=0&t=300)**　图中每种颜色代表一个轨道面，6 个面上各有 8 颗卫星。点击图片，把每面星数减半，看看哪些间隔发生了变化。

现在有 **24 颗卫星**。切换到 Walker-Δ，分别试试 [4 面 × 6 颗](https://fziruo.github.io/orbit-classroom/?lesson=6&kind=delta&p=4&s=6&ref=0) 和 [6 面 × 4 颗](https://fziruo.github.io/orbit-classroom/?lesson=6&kind=delta&p=6&s=4&ref=0)。哪种排法的相邻轨道面间隔更小？哪种排法让同一轨道上的卫星离得更近？

**[07　相位因子](https://fziruo.github.io/orbit-classroom/?lesson=7)**　保持轨道面和卫星数量不变，把相位因子 F 从 0 调到 2。看看相邻轨道面上的卫星怎样沿轨道错开。

### 第 8–12 课 · 地面站要等多久才能看见下一颗卫星？

| 星座设计 | 动手试一试 |
| --- | --- |
| [08　星地覆盖](https://fziruo.github.io/orbit-classroom/design/?lesson=8) | 把最低仰角从 10° 提高到 30°，地面站每次能看见卫星的时间怎么变？ |
| [09　同星数排布](https://fziruo.github.io/orbit-classroom/design/?lesson=9) | 比较 24 颗卫星的三种排法，找出每种方案里最长的一段等待。 |
| [10　多层组合](https://fziruo.github.io/orbit-classroom/design/?lesson=10) | 对照各层单独和合并后的时间条，第二层补上了哪些空档？ |
| [11　性能评价](https://fziruo.github.io/orbit-classroom/design/?lesson=11) | 打开「组网示例」，缩短星间链路距离上限。地面站能看见卫星，卫星之间就一定能互通吗？ |
| [12　综合设计](https://fziruo.github.io/orbit-classroom/design/?lesson=12) | 在卫星数量、覆盖率和中断时长的限制下选择排法，复核结果，写下理由并下载设计报告。 |

## 同样是 24 颗卫星，你会怎么排？

换到地面站的视角，再看第 6 课里的两种排法。假设接下来的 24 小时里，地面站至少要有 **12 小时** 能看见卫星，任何一次中断都不能超过 **60 分钟**。你会选哪一种？

[打开第 9 课](https://fziruo.github.io/orbit-classroom/design/?lesson=9)，用这节课统一设定的轨道高度和倾角比较三种排法。如果改过站点或仰角，先展开「观测条件」并点「还原观测条件」。

依次选 B 和 C，点击「定位最长中断」。每行代表一天，灰色表示没有卫星可见。哪一行的灰色空档更长？

[![第 9 课的全天可见时间条。方案 B 有两段较长的灰色空档，方案 C 的空档较短且分散。](docs/design.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=9)

<details>
<summary>对照三种排法，看看哪种满足要求</summary>

| 方案 | 轨道面数 × 每面星数 | 时间覆盖率 | 最长中断 |
| --- | ---: | ---: | ---: |
| A | 3 × 8 | 41.32% | 200 分钟 |
| B | 4 × 6 | 50.35% | 86 分钟 |
| C | 6 × 4 | 50.97% | 14 分钟 |

**只有 C 同时满足两项要求。** B 和 C 一天里能看见卫星的总时间很接近，最长一次等待却相差 72 分钟。时间覆盖率回答「一天里总共能看见多久」，最长中断回答「最久要等多久」。

这里用第 9 课的默认条件。三组卫星的高度均为 550 km，倾角 53°，相位因子 F = 1。地面站在北纬 35°、东经 110°，最低仰角 10°，连续观察 24 小时，每分钟采样一次。换个纬度再试，结论还一样吗？

</details>

<details>
<summary>再想一步，如果周围整片区域都需要覆盖呢？</summary>

[打开第 11 课的全球覆盖热力图](https://fziruo.github.io/orbit-classroom/design/?lesson=11&map=1#atlas)，选择方案 B 和「东亚中纬」。把每个格子的中心想成一座地面站。先看区域平均值，再点「最低时间覆盖率」，看看覆盖最少的格点比区域平均值低多少。

[![全球覆盖热力图，金框内是东亚中纬区域，图下方列出平均覆盖率、最低覆盖率和最长中断。](docs/coverage.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=11&map=1#atlas)

</details>

## 第 12 课 · 独立设计一套星座

- **[跟做一次](https://fziruo.github.io/orbit-classroom/design/?lesson=12&guide=1)**　示例中的北纬 70° 地面站为什么一整天都看不到卫星？先找出原因，再调整轨道，看看能否用更少的卫星达到目标。
- **[毕业挑战](https://fziruo.github.io/orbit-classroom/design/?lesson=12&challenge=1)**　为南半球的科考站和周边海域设计星座。最多用 24 颗卫星，既要照顾科考站，也要逐一检查 24 个海域格点。复核当日和次日的结果，把你的取舍写进设计报告。详见[设计练习与参考结果](docs/design.md)。

## 自学与课堂使用

- **一起做实验**　在轨道基础课点击「分享实验」，同学就能从同一组参数和视角开始。可以先各自猜结果，再播放对照，最后用「随堂一问」检查理解。
- **继续探索**　在课程底部选择「带入自由实验室」，沿用自己的构型，保存并对比不同方案。也可以[直接进入自由实验室](https://fziruo.github.io/orbit-classroom/studio/)或查看[操作说明](docs/studio.md)。
- **离线使用**　[下载 ZIP](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip) 并完整解压，双击 `index.html` 即可开始，无需安装依赖或注册账号。学习进度和方案保存在当前浏览器。分享链接包含实验参数，请勿放入非公开数据。

## 模型说明与开源贡献

课程采用简化模型，适合教学与初步方案比较。计算假设和可复算的对照算例见[轨道模型](docs/model.md)、[覆盖与连通性](docs/design.md#计算口径)、[轨道计算对照](docs/validation.md)和[地面站可见时段对照](docs/contact.md)。

欢迎反馈你在学习或授课时遇到的疑问。请附上课次、操作步骤和预期结果。开发者可使用 Node.js 22 或更新版本运行 `npm test`。

[报告问题](https://github.com/fziruo/orbit-classroom/issues) · [贡献指南](CONTRIBUTING.md) · [MIT 许可证](LICENSE) · [地图、卫星库与数据来源](NOTICE.md)
