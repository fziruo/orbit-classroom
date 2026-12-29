# 轨道教室 · Orbit Classroom

从一颗卫星出发，学会为具体任务设计星座。前七课用三维地球解释轨道参数，后五课让你比较构型、检查覆盖与连通性，完成一份可复现的初步设计报告。适合自学与课堂演示。

**[从基础开始](https://fziruo.github.io/orbit-classroom/)** · **[星座设计篇](https://fziruo.github.io/orbit-classroom/design/)** · [自由实验室](https://fziruo.github.io/orbit-classroom/studio/) · [下载离线版](https://github.com/fziruo/orbit-classroom/archive/refs/heads/main.zip)

## 星座设计篇 · 从需求到方案

**24 颗卫星怎么分到各个轨道面？** 在[第 9 课](https://fziruo.github.io/orbit-classroom/design/?lesson=9)比较 3 × 8、4 × 6、6 × 4 三种排布。时间条可以点击，定位一次中断，再看看当时的地球和卫星。三个基准方案固定，另有一个可自由改动的方案。

![星座构型对照实验及单站覆盖时间条](docs/design.png)

| 课程 | 动手任务 |
| --- | --- |
| [08 星地覆盖](https://fziruo.github.io/orbit-classroom/design/?lesson=8) | 观察首星地面轨迹、覆盖半径和地面站的可见时段 |
| [09 同星数排布](https://fziruo.github.io/orbit-classroom/design/?lesson=9) | 锁定总星数，区分时间覆盖率与最长中断 |
| [10 多层组合](https://fziruo.github.io/orbit-classroom/design/?lesson=10) | 分别编辑最多三个壳层，区分新增覆盖和重复覆盖 |
| [11 性能评价](https://fziruo.github.io/orbit-classroom/design/?lesson=11) | 分别检验单站覆盖和星间网络连通性 |
| [12 综合设计](https://fziruo.github.io/orbit-classroom/design/?lesson=12) | 定义卫星预算与性能门槛，比较、复核并导出报告 |

「我的方案」跨课保留。第 12 课可选择中纬度站、高纬度站、连续组网三个示例任务，或自定条件。报告给出模型、参数、对照结果、个人取舍和复现链接。详见[设计练习与指标口径](docs/design.md)。

## 轨道基础篇

![轨道教室的高度实验，显示三维地球、可调高度、绕行周期和速度](docs/classroom.png)

## 先做一个 30 秒实验

1. 打开[高度实验](https://fziruo.github.io/orbit-classroom/?lesson=1)，先猜一猜，轨道更高的卫星绕行一圈会更快还是更慢。
2. 点 **1200 km**，保留初始轨道对照。青色表示当前轨道，白色虚线表示初始轨道。
3. 按播放，比较相同时间内两颗卫星各走了多少。打开「高度和半长轴有什么关系？」查看解释。
4. 用「分享实验」把参数、视角和相对时间发给同学，对方可以从同一画面接着操作。

### 基础七课

| 课程 | 建议尝试 | 观察重点 |
| --- | --- | --- |
| [01 轨道高度](https://fziruo.github.io/orbit-classroom/?lesson=1&h=1200) | 对比 550 和 1,200 km | 周期与速度 |
| [02 轨道倾角](https://fziruo.github.io/orbit-classroom/?lesson=2&i=120) | 比较 60° 和 120° | 最高星下点纬度、顺行和逆行 |
| [03 升交点赤经](https://fziruo.github.io/orbit-classroom/?lesson=3&o=90) | 俯视北极，转动 Ω | 轨道面绕地轴的方向 |
| [04 偏心率](https://fziruo.github.io/orbit-classroom/?lesson=4&e=0.2) | 保持半长轴，增加 e | 近地点、远地点与地心的位置 |
| [05 轨道内位置](https://fziruo.github.io/orbit-classroom/?lesson=5) | 分别改变 ω 和 ν₀ | 椭圆转向和卫星起点 |
| [06 轨道面](https://fziruo.github.io/orbit-classroom/?lesson=6) | 切换 Walker-Δ 与 Walker-Star | 面数、每面星数和相邻面赤经差 |
| [07 相位因子](https://fziruo.github.io/orbit-classroom/?lesson=7&f=2) | 把 F 从 0 改到 2 | 轨道面保持不动，卫星沿轨错开 |

鼠标或手指拖动地球可旋转视角。键盘聚焦地球时，方向键旋转，空格播放或暂停。每课附概念说明和自测。右上角的「参数词典」可直达对应实验。

## 自由实验室

点击课程底部的「带入自由实验室」，可把当前轨道和星座排布带过去。直接从导航栏进入则使用独立实验场景。可在「恢复示例」后进行下列实验。

- 切换经典根数、笛卡尔状态和修正春分点根数，观察圆轨道或赤道轨道的退化情况。
- 展开「历元、坐标与传播校验」，比较相同初始状态下的二体传播和 J₂ 数值积分，查看 ECI、近似地固和相对 RTN 状态。
- 选择 SGP4，使用历史验证样本或自行输入一组两行根数。
- 选开第二、第三层，体验跨层连线、板卡配置和任务往返。演示场景不代表任何实际部署方案。

## 离线使用与开发

完整解压 ZIP 后双击根目录的 `index.html` 即可，设计篇也可以直接打开 `design/index.html`。不需要安装依赖或注册账号。请保留同级资源目录。地球纹理和 SGP4 库均随仓库提供。离线时分享按钮仍会生成指向在线站点的链接。

开发时可选用静态服务器，在仓库目录运行 `python -m http.server 8000` 后访问 <http://localhost:8000/>。使用 Node.js 22 或更新版本运行 `npm test`，无需安装依赖。

| 文件 | 用途 |
| --- | --- |
| [src/mechanics.js](src/mechanics.js) | 基础课程、设计篇和实验室共享的轨道计算 |
| [src/evaluation.js](src/evaluation.js) | 覆盖、时间统计、链路、连通性与阈值检验 |
| [design/](design/) | 构型编辑、三维和地图视图、任务复核与报告 |
| [src/lessons.js](src/lessons.js) | 课程、参数范围、解释、词典和题目 |
| [src/scene.js](src/scene.js) · [src/earth.js](src/earth.js) | 三维投影、遮挡、角度标注和地球纹理 |
| [src/classroom.js](src/classroom.js) | 参数联动、时间控制和分享链接 |
| [studio/](studio/) | 进阶实验室 |
| [tests/](tests/) | 轨道计算及离线资源检查 |

课程进度、最近设计和实验室状态保存在当前浏览器。项目不含统计脚本或后端服务。使用在线版时，静态托管服务会收到网页请求及网址查询参数。分享设计时，接收人可查看构型、观测和任务条件。请勿在共享设备的实验室中输入私密数据。

欢迎通过 [Issues](https://github.com/fziruo/orbit-classroom/issues) 提交容易误解的概念、公式校核和新课题建议。参见 [贡献说明](CONTRIBUTING.md)。

## 许可

项目采用 [MIT 许可证](LICENSE)。地图、SGP4 库和对照数据的来源见 [NOTICE.md](NOTICE.md)。工具用于教学与概念验证。实际定轨、碰撞分析和任务设计需要经验证的专业模型及数据。
