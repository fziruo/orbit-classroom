# 轨道教室 · Orbit Classroom

**从轨道基础到星座构型设计**

轨道教室是一款面向初学者的中文开源教学工具。你可以在三维地球上调整轨道参数，观察卫星的运动轨迹，逐步搭建星座，并用仿真结果解释自己的设计选择。

项目包含 12 节互动课程和一个可独立使用的自由实验室。

- **轨道基础（01–07）**　通过单星实验认识轨道六根数，再学习如何将多颗卫星分布到不同轨道面上。
- **星座设计（08–12）**　从一个地面站出发，比较不同纬度和区域的覆盖，检验星间连通性，完成一份初步设计报告。
- **自由实验室**　自定义多层星座，比较轨道传播模型，观察通信卫星与计算卫星如何协作。

**[在线体验](https://fziruo.github.io/orbit-classroom/?lesson=1)**　·　[星座设计篇](https://fziruo.github.io/orbit-classroom/design/?lesson=8)　·　[自由实验室](https://fziruo.github.io/orbit-classroom/studio/)　·　[下载离线版](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)

[![第 06 课的三维星座与参数面板，六种颜色分别标出六个轨道面](docs/classroom.png)](https://fziruo.github.io/orbit-classroom/?lesson=6&kind=star&p=6&s=8&ref=0&t=300)

*第 06 课 · Walker-Star 星座。图中有 6 个轨道面，每面 8 颗卫星。点击图片可打开相同的实验设置。*

## 课程体系

### 轨道基础篇 · 01–07

前五课介绍轨道的大小、形状和空间朝向，以及卫星在轨道上的初始位置。第 06、07 课介绍 Walker 星座中轨道面的分布和相邻轨道面之间的相位关系。

| 课程 | 实验内容 | 观察重点 |
| --- | --- | --- |
| [01 轨道高度](https://fziruo.github.io/orbit-classroom/?lesson=1) | 对比 550 km 和 1200 km 的圆轨道 | 绕行周期与轨道速度 |
| [02 轨道倾角](https://fziruo.github.io/orbit-classroom/?lesson=2) | 对比 60° 和 120° 的轨道 | 星下点的纬度范围与绕行方向 |
| [03 升交点赤经](https://fziruo.github.io/orbit-classroom/?lesson=3) | 固定倾角，改变升交点赤经 Ω | 升交点的位置与轨道面的朝向 |
| [04 偏心率](https://fziruo.github.io/orbit-classroom/?lesson=4) | 固定半长轴，增大偏心率 e | 近地点与远地点的高度变化 |
| [05 轨道内位置](https://fziruo.github.io/orbit-classroom/?lesson=5) | 分别改变近地点幅角 ω 和初始真近点角 ν₀ | 椭圆的朝向与卫星在椭圆上的位置 |
| [06 轨道面](https://fziruo.github.io/orbit-classroom/?lesson=6) | 切换 Walker-Δ 与 Walker-Star | 相邻轨道面的升交点赤经差 |
| [07 相位因子](https://fziruo.github.io/orbit-classroom/?lesson=7) | 固定轨道面，改变相位因子 F | 相邻面上同编号卫星的相对位置 |

初次使用可以打开[第 01 课的双轨道对照](https://fziruo.github.io/orbit-classroom/?lesson=1&h=1200&t=720)。青色实线表示 1200 km 的圆轨道，白色虚线表示初始的 550 km 圆轨道。点击播放，可比较两颗卫星在相同时间内转过的角度。每课都附有「讲解与自测」，常用符号可在「参数词典」中查阅。

### 星座设计篇 · 08–12

卫星陆续进入和离开地面站的视野。**时间覆盖率**表示观测期间至少有一颗卫星可见的时间占比。**最长中断**表示地面站连续看不到任何卫星的最长时间。

| 课程 | 实验内容 | 观察重点 |
| --- | --- | --- |
| [08 星地覆盖](https://fziruo.github.io/orbit-classroom/design/?lesson=8) | 将最低仰角从 10° 提高到 30° | 单星覆盖范围与过境时长 |
| [09 同星数排布](https://fziruo.github.io/orbit-classroom/design/?lesson=9) | 比较 24 颗卫星的三种排布 | 各方案的时间覆盖率与最长中断 |
| [10 多层组合](https://fziruo.github.io/orbit-classroom/design/?lesson=10) | 对照各层单独和合并后的时间条与热力图 | 第二层补上了哪些时段、哪些纬度 |
| [11 性能评价](https://fziruo.github.io/orbit-classroom/design/?lesson=11) | 切换服务区域，再调整星间链路距离上限 | 区域平均、最弱地点与全网连通性 |
| [12 综合设计](https://fziruo.github.io/orbit-classroom/design/?lesson=12) | 从单站练习走向独立的远洋科考任务 | 在约束下选择构型、复核并解释取舍 |

第 09 课的三种排布分别为 A（3 × 8）、B（4 × 6）和 C（6 × 4）。其中 3 × 8 表示 3 个轨道面，每面 8 颗卫星。在默认观测条件下，方案 B 和 C 的时间覆盖率相差不到 1 个百分点，最长中断却相差 72 分钟。

[![第 09 课的覆盖时间条，展示三种 24 星排布与自定义方案的可见时段](docs/design.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=9)

*第 09 课 · 每行代表一种构型。灰色表示无星可见，蓝色表示一颗可见，绿色表示至少两颗可见。进入实验后，点击时间条可回看对应时刻的星座位置。*

### 从一个地面站到一片区域

把每个格子的中心想成一座地面站。第 08、09 课读完时间条后，可以展开全球覆盖热力图。点击一点，就能看到这个地点的时间覆盖率和最长中断。第 10 课切换「仅第 1 层」和「合并」，观察第二层对各纬度带的贡献。

[![第 11 课的全球覆盖热力图、纬度带统计和东亚中纬选区](docs/coverage.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=11#atlas)

*第 11 课 · 金框圈出研究区域。先读平均值，再点击「最低时间覆盖率」定位最弱的格点。切换到「北方高纬」，观察同一套星座的表现。*

### 第 12 课 · 从跟做到独立设计

[高纬度站引导练习](https://fziruo.github.io/orbit-classroom/design/?lesson=12&guide=1)以北纬 70° 的地面站为例，分五步演示如何诊断全天无星可见的原因、调整构型、排查星位重合、比较方案和复核结果。练习使用独立数据，保留「我的方案」。

在[设计练习](https://fziruo.github.io/orbit-classroom/design/?lesson=12)中，可以选择一项任务或自己设置目标。以「中纬度站」为例，卫星总数上限为 24 颗，要求在 24 小时内达到至少 50% 的时间覆盖率，最长中断不超过 60 分钟。

[毕业挑战](https://fziruo.github.io/orbit-classroom/design/?lesson=12&challenge=1)给出一项虚构的南半球远洋科考任务。科考站要尽量少掉线，周边海域的 24 个格点也各有覆盖要求。任务条件固定，由你选择轨道和排布。挑战与日常练习分别保存。

完成几何初检后，可用 10 秒步长复核当日和次日的结果。下载的报告包含任务条件、各层参数、指标对照、设计理由和复现链接。详见[设计练习与参考结果](docs/design.md)。

## 自由实验室

[自由实验室](https://fziruo.github.io/orbit-classroom/studio/)可以独立运行，也可以通过课程底部的「带入自由实验室」沿用当前构型。

- **轨道表示**　切换经典轨道根数、笛卡尔状态向量和修正春分点根数。
- **轨道传播**　比较二体模型与考虑 J₂ 摄动的数值积分结果，或使用两行根数（TLE）进行 SGP4 传播。
- **多层组网**　分别启用通信层、计算层和混合层，调整星间链路与计算板配置，跟踪任务从地面上行、星间转发、星上计算到结果回传的过程。
- **方案对比**　保存多个本地方案，选一份作基准。查看同一相对时刻的参数、装板星数、路径和时延差异。历元相同还可在地球上叠加基准星位。
- **时间分析**　查看 2、6 或 24 小时内的可接入卫星数、最高仰角、链路数、跳数和时延。点击曲线回看对应星位，定位最长空档或最高时延。
- **模型验证**　在浏览器中复算四组 [Orekit 轨道对照](docs/validation.md)和三组[单站可见窗口](docs/contact.md)。参考数据随项目提供，离线操作无需安装 STK、Java 或 Python。

**建议先试一次对照。** 打开[在线实验室](https://fziruo.github.io/orbit-classroom/studio/?v=2.3.0)或[本地实验室](studio/index.html)，恢复示例，在「历元后」输入 600 秒并保存方案。启用计算层 B，进入「方案对比」，再点「保留 A 层每面首星装板」。同一时刻的任务为什么从 238.2 ms 变到 298.7 ms，又回到 238.2 ms？详见[自由实验室操作与计算说明](docs/studio.md)。

## 使用方法

- **操作**　拖动地球可旋转视角。键盘焦点在三维视图内时，可用方向键旋转，空格键播放或暂停。
- **跨课设置**　第 09–12 课的常规练习共用「我的方案」。重置构型会保留观测条件。要恢复默认站点和仰角，可在「观测条件」中选择「还原观测条件」。第 11 课的组网示例仅在选择「保留当前修改」后带入下一课。
- **保存与分享**　学习进度和最近的设计保存在当前浏览器。分享链接包含实验参数，个人结论仅写入下载的报告。
- **离线使用**　完整解压 [ZIP 文件](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)，双击根目录的 `index.html`，无需安装依赖或注册账号。也可分别打开 `design/index.html` 和 `studio/index.html`。
- **数据与隐私**　项目没有统计脚本或后端。在线托管服务会收到网页请求及查询参数，请勿输入或分享私密数据。

## 模型与开源信息

课程采用简化模型，适用于教学与初步方案比较。工程设计还需专业模型和数据验证。计算方法见[轨道根数与 Walker 约定](docs/model.md)和[覆盖与连通性指标](docs/design.md#计算口径)。

欢迎通过 [Issues](https://github.com/fziruo/orbit-classroom/issues) 反馈问题。开发环境、目录和测试见[贡献指南](CONTRIBUTING.md)。项目采用 [MIT 许可证](LICENSE)，地图、SGP4 库和对照数据的来源见[第三方声明](NOTICE.md)。
