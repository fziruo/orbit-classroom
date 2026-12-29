# 来源与许可

项目原创代码、中文讲义、图标及题目按 [MIT](LICENSE) 发布。下列外部资料保留各自的许可条件。

- `assets/earth.js` 使用 [Natural Earth II with Shaded Relief and Water, 1:50m v3.2.0](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-natural-earth-2/) 的地球栅格。[Natural Earth 将数据置于公有领域](https://www.naturalearthdata.com/about/terms-of-use/)。源文件为 [NE2_50M_SR_W.zip](https://naturalearth.s3.amazonaws.com/50m_raster/NE2_50M_SR_W.zip)，重采样为 2304 × 1152 的 JPEG 并内嵌，便于本地离线运行。程序对纹理应用了着色和示意光照。
- `vendor/satellite-6.0.1.min.js` 是 [satellite.js 6.0.1](https://www.npmjs.com/package/satellite.js/v/6.0.1) 发行包中的 `dist/satellite.min.js`，供自由实验室中的 TLE / SGP4 功能使用。原始版权与 [MIT 许可证](vendor/satellite-LICENSE.md) 保持不变。
- 06251 的两行根数以及测试所用的数值基准来自 Vallado 等人 2006 年 [Revisiting Spacetrack Report #3](https://celestrak.org/publications/AIAA/2006-6753/) 附带的 SGP4 验证用例。使用其公开的历元状态及 120 分钟后状态作数值对照。[输入](https://github.com/brandon-rhodes/python-sgp4/blob/master/sgp4/SGP4-VER.TLE)和[对照输出](https://github.com/brandon-rhodes/python-sgp4/blob/master/sgp4/tcppver.out)可供复核。这组历史数据只用于检验实现。

模型说明和教学参考见 [docs/model.md](docs/model.md)。
