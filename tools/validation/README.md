# 重算 Orekit 参考轨迹

普通浏览器及 Node.js 复核使用仓库中的向量。只有从头计算参考向量时才需要此处的 Python 环境。[测试条件与结果](../../docs/validation.md)列出了模型、时间与误差单位。

在仓库根目录运行以下命令。示例用 [uv](https://docs.astral.sh/uv/) 创建临时隔离环境，首次下载依赖需要联网。在 Windows x64 和 Python 3.11 下测试通过。

```sh
uv run --no-project --python 3.11 --with-requirements tools/validation/requirements.txt python tools/validation/orekit_reference.py
```

也可以在单独的 Python 3.11 虚拟环境内执行以下命令。

```sh
python -m pip install -r tools/validation/requirements.txt
python tools/validation/orekit_reference.py
```

[orekit-jpype](https://pypi.org/project/orekit-jpype/13.1.9.1/) 提供 Orekit 13.1.9 和 Hipparchus，jdk4py 提供 Java 运行环境。Python 脚本仅在本进程设置 JAVA_HOME。安装依赖后，生成器可离线运行，无需额外的地球定向数据包。

默认操作为只读。脚本直接从根数和 TLE 生成向量，核对参考文件的输入、时间与向量，不调用 JavaScript。与存档的比较容差为 0.0001 m 和 0.0000001 m/s，用来容纳不同平台产生的舍入差异。这组容差仅用于两次 Orekit 运行之间的比较。

只有主动更新参考数据才使用 `--write`。该选项替换 [studio/reference.js](../../studio/reference.js) 的 OREKIT 标记区间。更新后检查数据变化，同步测试和文档，再运行浏览器侧的数值对照。

```sh
python tools/validation/orekit_reference.py --write
node --test tests/reference.test.js
```
