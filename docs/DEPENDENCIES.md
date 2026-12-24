# 运行环境与制作依赖

[返回首页](../README.md) · [时间线](ARCHITECTURE.md) · [本机制作目录](PROJECT_INDEX.md)

## 按任务安装

| 任务 | 所需软件 | 输入 |
| --- | --- | --- |
| 播放、构建和类型检查 | Node.js 22、npm、支持 WebGL 2 的浏览器 | 仓库中的 `assets/`、`src/` 和锁文件 |
| 输出静帧与视频 | Microsoft Edge，视频另需 FFmpeg、ffprobe | Playwright 驱动已安装的 Edge |
| Cycles 建场与合成 | Windows PowerShell、Blender 5.3、Python 3.11、NumPy、OpenCV、Pillow | 自行准备材质包 `match_render/5eVMat.zip` 与相应场景数据，详见 [Cycles 手册](../scripts/cycles/README.md) |
| 体积模拟和闪电 | Houdini 22、hython、Axiom 4.1 | 参考 HIP、发射器、缓存及字体按镜头准备，详见 [Houdini 手册](../scripts/houdini/README.md) |
| 独立 Match 渲染 | Match Wave 19 与匹配的 Blender 主程序 | [隔离环境说明](../match_render/MATCH_ISOLATED.md) |
| 分层封面 | Blender、Python、psd-tools 1.28.0、NumPy、OpenCV | 先生成分层通道，再执行 [PSD 合成脚本](../scripts/cover/psd.py) |

## 实时渲染版静态托管

`npm ci` 后运行 `npm run check`，将生成的 `dist/` 目录内容作为站点根目录。浏览器从页面所在的目录加载资源，可部署到 GitHub Pages 的仓库子路径。访问者点击播放后，由浏览器使用 WebGL 2 与 Canvas 实时绘制。

[线上播放器](https://vincentze.github.io/RainbowMV_v13/) 由 [GitHub Actions](../.github/workflows/build.yml) 部署。主分支通过检查后仅发布 `dist/`，拉取请求只运行构建检查。音频、歌词、模型和脚本均可由浏览器下载，具体使用范围见[授权与署名](../LICENSING.md)。

## 本机路径

仅网页预览和导出无需配置三维软件。制作机可将根目录的 [.env.example](../.env.example) 复制为 `.env.local`，逐行填写绝对路径，无需引号。进程环境变量优先。请勿提交本机配置。

| 变量 | 用途 | 未配置时 |
| --- | --- | --- |
| `RF_CYCLES_BLENDER` | Cycles 主程序 | 从 PATH 查找 blender |
| `RF_HYTHON` | Houdini Python | 从 PATH 查找 hython |
| `RF_RING_REFERENCE` | 重新取样彩环颜色的 HIP | `out/cycles/houdini/refs/Rainbow.hip` |
| `RF_MATCH_BLENDER` | 旧版 Match 启动器使用的 Blender | 从 PATH 查找 blender |
| `MATCH_SHADER_CACHE_DIR` | 旧版 Match 着色器缓存 | `out/match/cache/` |

Wave 19 的隔离启动器使用自己的运行环境。部分工序依赖 Windows 的 Impact 字体、sRGB 配置文件和本地插件。

## 备份范围

`out/` 同时包含正式 Blender、Houdini 工程、底稿和渲染结果。完整恢复制作环境需要另行备份这些文件、Match 工程、材质包与运行环境。`delivery/` 是本机文件链接，备份时要保留目标文件。项目文档中指向这些目录的链接需要恢复本机数据后才能使用。

自动构建只验证网页版。完整的场景重建与合成请按[渲染地图](RENDER_MAP.md)逐项复核。
