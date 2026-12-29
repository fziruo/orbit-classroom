# 轨道教室 · Orbit Classroom

**同样 24 颗卫星，怎样排布能缩短地面站的最长中断时间？**

轨道教室是一套面向初学者的中文互动课程。通过 12 个实验，你会从三维地球上的一颗卫星出发，学会描述轨道、搭建星座、比较地面覆盖与星间连通性，最后用一份可复现的设计报告说明自己的选择。

**[从第 01 课开始 →](https://fziruo.github.io/orbit-classroom/?lesson=1)**　·　[下载离线版](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)

## 第一次动手，先看一颗卫星

轨道越高，卫星绕地球一圈要花的时间越长，还是越短？先猜一猜，再用 30 秒验证。

1. 打开第 01 课，记下 **550 km** 圆轨道的绕行周期和速度。
2. 选 **1200 km**，保留「对照初始轨道」。青色实线是当前轨道，白色虚线是原来的轨道。
3. 点播放，比较相同时间内哪颗卫星转过的角度更大。白色空心点标记原轨道上的卫星。展开「高度和半长轴有什么关系？」核对你的解释。

[![打开第 01 课模拟 12 分钟后的画面，比较青色的 1200 km 圆轨道与白色虚线的 550 km 圆轨道](docs/classroom.png)](https://fziruo.github.io/orbit-classroom/?lesson=1&h=1200&t=720)

## 轨道基础篇 · 01–07

前五课每次只关注一个问题。学完后，试着向同学描述一颗卫星的轨道有多大、是什么形状、朝向哪里，以及卫星从哪里出发。

| 课程 | 动手试一试 | 你能解释吗？ |
| --- | --- | --- |
| [01 轨道高度](https://fziruo.github.io/orbit-classroom/?lesson=1) | 对比两条不同高度的圆轨道 | 为什么轨道越高，绕一圈越久？ |
| [02 轨道倾角](https://fziruo.github.io/orbit-classroom/?lesson=2) | 比较 60° 和 120° | 为什么星下点的最高纬度相同，绕行方向却不同？ |
| [03 升交点赤经](https://fziruo.github.io/orbit-classroom/?lesson=3) | 从北极上方观察，改变 Ω | 倾角不变时，轨道面怎样转动？ |
| [04 偏心率](https://fziruo.github.io/orbit-classroom/?lesson=4) | 固定半长轴，逐渐增大 e | 近地点和远地点各向哪里移动？ |
| [05 轨道内位置](https://fziruo.github.io/orbit-classroom/?lesson=5) | 分别改变近地点幅角 ω 和初始真近点角 ν₀ | 哪个转动椭圆，哪个移动卫星？ |

现在把一颗卫星扩展到 **24 颗**。先把它们分到不同轨道面，再让相邻面上的卫星彼此错开。用这两步读懂常见的 Walker 星座排布。

| 课程 | 动手试一试 | 你能解释吗？ |
| --- | --- | --- |
| [06 轨道面](https://fziruo.github.io/orbit-classroom/?lesson=6) | 保持 4 面、每面 6 颗，切换 Walker-Δ 和 Walker-Star | 相邻轨道面的升交点赤经差怎样变化？ |
| [07 相位因子](https://fziruo.github.io/orbit-classroom/?lesson=7) | 把相位因子 F 从 0 调到 2 | 为什么轨道面没动，卫星却错开了？ |

基础篇每课都有概念说明和随堂一问。拖动地球可以旋转视角，键盘聚焦地球后可用方向键旋转、空格键播放或暂停。忘记符号时，打开「参数词典」就能回到对应实验。

## 星座设计篇 · 08–12

把观察位置换到一座地面站。**一天下来总共能看见卫星多久？最长要等多久才能再看见一颗？** 带着这两个问题，比较 3 面 × 8 颗、4 面 × 6 颗和 6 面 × 4 颗三种排布。

| 课程 | 动手试一试 | 你能解释吗？ |
| --- | --- | --- |
| [08 星地覆盖](https://fziruo.github.io/orbit-classroom/design/?lesson=8) | 把最低仰角从 10° 提高到 30° | 地面站能看见这颗卫星的时段有什么变化？ |
| [09 同星数排布](https://fziruo.github.io/orbit-classroom/design/?lesson=9) | 比较三种排布，定位最长中断 | 覆盖率接近，最长中断也会接近吗？ |
| [10 多层组合](https://fziruo.github.io/orbit-classroom/design/?lesson=10) | 给星座加一层，对齐两层的可见时段 | 第二层填补了哪些空档，哪些时段重复覆盖？ |
| [11 性能评价](https://fziruo.github.io/orbit-classroom/design/?lesson=11) | 在组网示例里缩短星间链路的距离上限 | 地面站看得见卫星，全网就能连通吗？ |
| [12 综合设计](https://fziruo.github.io/orbit-classroom/design/?lesson=12) | 设定卫星预算和指标，复核方案并导出报告 | 你为什么选择这套构型？换一天还有同样的结论吗？ |

下图是第 09 课的时间条。每一行代表一个方案，灰色表示地面站看不见任何卫星。点图进入实验，试着在时间条上找到最长的一段灰色，点击回看当时的星座位置。

[![打开第 09 课，比较三种 24 星排布与自己方案的可见时段和中断](docs/design.png)](https://fziruo.github.io/orbit-classroom/design/?lesson=9)

### 试着独立完成一份设计

在[第 12 课](https://fziruo.github.io/orbit-classroom/design/?lesson=12)选择「中纬度站」任务。最多用 **24 颗卫星**，要求 24 小时内至少 **50%** 的时间有卫星可见，最长中断不超过 **60 分钟**。先自己试，再用[设计练习与参考结果](docs/design.md)核对。

第 09 至 12 课共用「我的方案」。在第 12 课写下你比较了哪些构型、选择依据和仍然存在的限制。下载的报告包含任务条件、各层参数、指标对照、个人结论和复现链接。

## 课后探索 · 自由实验室

点课程底部的「带入自由实验室」，可以沿用当前构型。也可以[直接打开实验室](https://fziruo.github.io/orbit-classroom/studio/)，用「恢复示例」从独立场景开始。

- 想理解同一轨道的不同表示，可以切换经典根数、笛卡尔状态和修正春分点根数。
- 想研究传播模型，可以比较二体与 J₂ 模型的预测，或用历史两行根数体验 SGP4。
- 想看通信与计算卫星怎样协作，可以打开第二、第三层，查看跨层连线，调整计算板数量，跟踪任务往返。

## 使用与参考

- **离线使用**　完整解压 [ZIP](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)，双击根目录的 `index.html`。保留同级资源目录，无需安装依赖或注册账号。设计篇和实验室也可分别打开 `design/index.html` 和 `studio/index.html`。
- **保存与分享**　进度和最近的设计保存在当前浏览器。「分享实验」生成在线链接，包含实验参数，设计篇的个人结论只写入下载的报告。项目没有统计脚本或后端，在线托管服务会收到网页请求及查询参数。请勿输入或分享私密数据。
- **模型与边界**　参阅[轨道根数与 Walker 约定](docs/model.md)和[覆盖与连通性指标](docs/design.md#计算口径)。课程使用简化模型，适用于教学与初步方案比较。实际工程设计还需专业模型和数据验证。
- **参与项目**　欢迎通过 [Issues](https://github.com/fziruo/orbit-classroom/issues) 提出问题。开发环境、目录和测试见[贡献指南](CONTRIBUTING.md)。

项目采用 [MIT 许可证](LICENSE)。地图、SGP4 库和对照数据的来源见[第三方声明](NOTICE.md)。
