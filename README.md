# 轨道教室 · Orbit Classroom

轨道教室是一套中文互动课程，打开浏览器就能做轨道与星座设计实验。**12 节课**从调整一颗卫星的轨道开始，逐步带你设计多层星座。也可以直接进入**自由实验室**，在三维地球上比较不同方案，追踪一次请求从地面上行、星间转发到星上计算和结果回传的全过程。

**[从第 1 课开始](https://fziruo.github.io/orbit-classroom/?lesson=1)**　·　**[试排 24 颗卫星](https://fziruo.github.io/orbit-classroom/design/?lesson=9)**　·　**[打开自由实验室](https://fziruo.github.io/orbit-classroom/studio/)**　·　[全部课程](#12-节互动课)　·　[下载离线版](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)

[![自由实验室的三维地球显示地面站到计算星的路径，右侧对比两个方案前两小时的往返时延](docs/studio.jpg)](https://fziruo.github.io/orbit-classroom/studio/)

*自由实验室 · 第 10 分钟。绿色箭头标出任务路径。右图蓝实线表示当前方案，橙虚线表示基准。进入实验室后，点击曲线可回看对应时刻的星位。*

## 实验一　加了 48 颗卫星专做计算，为什么这次任务反而更慢？

[打开自由实验室](https://fziruo.github.io/orbit-classroom/studio/)。如果已经有自己的构型，先用「保存方案」留一份副本，再点「恢复示例」。

1. 在地球下方的「历元后」输入 **600** 秒，按回车。勾选「任务路径」，点击「保存方案」，命名为「仅 A 层」，再点「保存并设为基准」。
2. 勾选「计算层 B」，打开「方案对比」。先看任务多走了几跳，再展开「查看参数变化」，检查 A 层还有多少颗卫星装着计算板。
3. 打开「时间分析」，把绘图指标改为「往返时延 (ms)」，即可看到上图的两条曲线。回到「方案对比」，点击「保留 A 层每面首星装板」，再看第 600 秒的结果。

| 同一时刻的三种配置 | A 层装板星 | B 层装板星 | 执行计算的卫星 | 单程星间跳数 | 往返时延 |
| --- | ---: | ---: | --- | ---: | ---: |
| 仅启用 A 层 | 14 | 0 | A02-01 | 0 | 238.2 ms |
| 启用 B 层，默认按层分工 | 0 | 48 | B06-02 | 3 | 298.7 ms |
| 启用 B 层，保留 A 层原有计算板 | 14 | 48 | A02-01 | 0 | 238.2 ms |

**关键在于接入星能否就地计算。** 默认分工让 A 层专职转发。原先能执行任务的 A02-01 需要把请求转给 B06-02，再沿原路取回结果。保留原来的计算板后，这次请求又能就地完成。换个时刻，最短路径还会一样吗？

三种方案的计算板总数不同，这个实验用来观察任务路径怎样影响时延。每个采样时刻独立试发一次请求，任务期间固定星位，忽略排队与资源竞争。平均时延只计可达样本，比较时请一起看任务可达率。

<details>
<summary>自由实验室还可以做哪些实验？</summary>

- **换一种方式描述轨道。** 在「单星状态」中切换经典轨道根数、笛卡尔位置与速度、修正春分点根数。切换地固、惯性和相对视角，观察同一颗卫星的运动。
- **比较轨道模型。** 从同一初始状态出发，叠加二体与 J₂ 模型计算的星位。也可以输入两行根数（TLE），用 SGP4 传播单星轨道。
- **比较星座构型。** 保存多份方案，选一份作基准。两份方案的初始历元相同时，可在三维地球上叠加基准星位。
- **回看关键时刻。** 在 2、6 或 24 小时内查看可接入卫星数、最高仰角、链路数、跳数与时延。定位最长空档或最高时延，再用左右方向键逐个查看相邻采样点。

[自由实验室操作与计算说明](docs/studio.md)

</details>

## 实验二　同样是 24 颗卫星，为什么最长中断相差 72 分钟？

[进入第 9 课](https://fziruo.github.io/orbit-classroom/design/?lesson=9)。如果之前改过观测条件，先展开「观测条件」并点「还原观测条件」。依次选 B 和 C，点「定位最长中断」，在时间条上找出两种方案最长的灰色空档。

[![三种 24 星构型的全天可见时间条。灰色表示无星可见，蓝色表示一颗可见，绿色表示至少两颗可见](docs/design.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=9)

| 方案 | 轨道面数 × 每面星数 | 时间覆盖率 | 最长无星可见时长 |
| --- | ---: | ---: | ---: |
| A | 3 × 8 | 41.32% | 200 分钟 |
| B | 4 × 6 | 50.35% | 86 分钟 |
| C | 6 × 4 | 50.97% | 14 分钟 |

B 和 C 都有约一半时间能看见至少一颗卫星。**时间覆盖率告诉你一天里总共能看见多久，最长中断告诉你最久要等多久。** 如果地面站要求每次中断不超过 60 分钟，这三种方案中只有 C 达标。

<details>
<summary>复现实验条件，查看区域覆盖热力图</summary>

三组均为 Walker-Δ 圆轨道，高度 550 km，倾角 53°，相位因子 F = 1。地面站位于北纬 35°、东经 110°，最低仰角 10°。从 2027 年 1 月 1 日 00:00 UTC 起算 24 小时，每 60 秒取一次区间中点。表中统计的是几何可见性，实际通信还受天线、信号强度和资源分配等条件影响。

[打开第 11 课的全球覆盖热力图](https://fziruo.github.io/orbit-classroom/design/?lesson=11&map=1#atlas)，选择方案 B 和「东亚中纬」。在示例条件下，48 个格点的平均时间覆盖率约为 48.37%，最低值只有 37.22%。点击「最低时间覆盖率」可以定位这个格点。

[![全球覆盖热力图、各纬度带的平均时间覆盖率，以及东亚中纬区域的最低覆盖格点](docs/coverage.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=11&map=1#atlas)

</details>

## 12 节互动课

从零开始，可以先[对比 550 km 和 1,200 km 的圆轨道](https://fziruo.github.io/orbit-classroom/?lesson=1&h=1200&t=720&ref=1)。拖动地球切换视角，播放一段时间，看看哪颗卫星绕过的角度更大。想继续试自己的构型，可以在课程底部选择「带入自由实验室」。

[![第 6 课的 Walker-Star 星座，6 个颜色不同的轨道面上各有 8 颗卫星](docs/classroom.png)](https://fziruo.github.io/orbit-classroom/?lesson=6&kind=star&p=6&s=8&ref=0&t=300)

*第 6 课 · 点击图片打开这组 48 星构型。保持轨道面数不变，切换 Walker-Star 和 Walker-Δ，观察相邻轨道面的升交点赤经差 ΔΩ。*

| 轨道基础 | 动手试一试 |
| --- | --- |
| [01　轨道高度](https://fziruo.github.io/orbit-classroom/?lesson=1) | 升高圆轨道，观察速度和周期如何变化。 |
| [02　轨道倾角](https://fziruo.github.io/orbit-classroom/?lesson=2) | 对比 60° 与 120° 的轨道，找出星下点能到达的最高纬度和绕行方向。 |
| [03　升交点赤经](https://fziruo.github.io/orbit-classroom/?lesson=3) | 固定倾角，改变升交点赤经 Ω，观察轨道面绕哪条轴转动。 |
| [04　偏心率](https://fziruo.github.io/orbit-classroom/?lesson=4) | 固定半长轴，增大偏心率 e，比较近地点与远地点的高度。 |
| [05　轨道内位置](https://fziruo.github.io/orbit-classroom/?lesson=5) | 分别调整近地点幅角 ω 和初始真近点角 ν₀，区分椭圆转动与卫星沿轨道移动。 |
| [06　轨道面](https://fziruo.github.io/orbit-classroom/?lesson=6) | 保持总星数不变，尝试不同的分面方式。 |
| [07　相位因子](https://fziruo.github.io/orbit-classroom/?lesson=7) | 改变 F，观察相邻轨道面上的卫星如何错开。 |

| 星座设计 | 动手试一试 |
| --- | --- |
| [08　星地覆盖](https://fziruo.github.io/orbit-classroom/design/?lesson=8) | 把最低仰角从 10° 提高到 30°，观察单星覆盖范围与过境时长。 |
| [09　同星数排布](https://fziruo.github.io/orbit-classroom/design/?lesson=9) | 对比三组 24 星方案，定位最长的无星可见时段。 |
| [10　多层组合](https://fziruo.github.io/orbit-classroom/design/?lesson=10) | 在时间条和热力图上找出第二层补上的时段和纬度带。 |
| [11　性能评价](https://fziruo.github.io/orbit-classroom/design/?lesson=11) | 缩短星间链路距离上限，比较地面覆盖和全网连通性。 |
| [12　综合设计](https://fziruo.github.io/orbit-classroom/design/?lesson=12) | 在卫星数量、覆盖率和中断时长的限制下选构型，复核并导出设计报告。 |

第 12 课可以先跟做[北纬 70° 地面站练习](https://fziruo.github.io/orbit-classroom/design/?lesson=12&guide=1)，找出全天无星可见的原因。也可以直接挑战[南半球远洋科考任务](https://fziruo.github.io/orbit-classroom/design/?lesson=12&challenge=1)，在照顾科考站的同时满足周围 24 个海域格点的覆盖要求。详见[设计练习与参考结果](docs/design.md)。

## 怎样核对仿真结果？

在[自由实验室](https://fziruo.github.io/orbit-classroom/studio/)选择「模型验证」。浏览器会运行当前版本的计算代码，与项目内置的独立参考数据逐项比较。断网后也可以复算，无需安装 STK、Java 或 Python。

| 固定算例 | 对照方法 | 读数示例 |
| --- | --- | --- |
| [4 组轨道传播](docs/validation.md) | 用 Orekit 13.1.9 生成二体、两组 J₂ 和 SGP4 参考轨迹，每组取 6 个时刻，比较位置与速度向量。 | J₂ 初始圆轨道算例中，24 小时末的位置差约为 0.97 m。 |
| [3 组单站可见窗口](docs/contact.md) | 用 SciPy 逐星求解进出站时刻，再把各颗卫星的可见区间合并。 | 第 9 课方案 B 按 10 秒中点采样得到 100 段，连续求根得到 103 段。 |

**为什么少了 3 段仍能通过验证？** 三个短空档都落在相邻采样点之间，最短的只有约 0.14 秒。验证会分别核对相同采样时刻的可见性，以及已知进出站边界附近的时刻差。选择步长时，要考虑自己关心的事件有多短。

<details>
<summary>查看 J₂ 轨道对照截图与验证范围</summary>

![四组轨道算例的最大位置差，以及 J₂ 初始圆轨道各采样时刻的位置差和速度差](docs/validation.jpg)

这些差值衡量相同假设下不同实现的数值一致性。真实轨道预报精度需要结合实测星历评估。实验室中的「二体与 J₂ 位置差」体现引入地球扁率摄动的影响，和这里的同模型对照是两个问题。

[轨道根数与 Walker 约定](docs/model.md) · [覆盖与连通性指标](docs/design.md#计算口径) · [独立生成 Orekit 参考轨迹](tools/validation/README.md)

</details>

## 离线使用与参与开发

- **离线运行**　[下载 ZIP](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip) 并完整解压。双击 `index.html` 进入轨道基础，或打开 `design/index.html`、`studio/index.html` 直接进入星座设计和自由实验室。
- **保存与分享**　学习进度和实验室方案保存在当前浏览器。课程的「分享实验」链接包含实验参数，个人设计理由只写入下载的报告。分享前请检查参数中是否包含非公开信息。
- **测试与反馈**　开发者可在仓库根目录使用 Node.js 22 或更新版本运行 `npm test`。反馈问题时，请附上课次、操作步骤和预期结果，避免上传非公开星历。

[报告问题](https://github.com/fziruo/orbit-classroom/issues) · [贡献指南](CONTRIBUTING.md) · [MIT 许可证](LICENSE) · [地图、卫星库与数据来源](NOTICE.md)
