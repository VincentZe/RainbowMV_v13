# Rainbow Factory · V13

![Rainbow Factory · 一颗星星掠过彩色旋涡](docs/previews/cover.jpg)

**[▶ 在线播放实时渲染版](https://vincentze.github.io/RainbowMV_v13/)**　3 分 53 秒 · 1920 × 1080 · 30 fps

[镜头时间线](docs/ARCHITECTURE.md) · [制作依赖](docs/DEPENDENCIES.md) · [渲染流程](docs/RENDER_MAP.md) · [版本记录](CHANGELOG.md)

原曲　[Glaze — Rainbow Factory（SoundCloud）](https://soundcloud.com/glaze/rainbow-factory)

一颗星星穿过 FACTORY 的齿轮，拨响六根弦。第六条色带在印刷线上脱轨，013 号样张缺色退印。镜头跟着色带进入反应堆，最后沿着一束彩虹抵达晶圆和机房。

网页版用 Three.js 和 Canvas 2D 按音乐节拍逐帧绘制。下方画面截自 Clean 成片，包含 Blender Cycles 重渲的镜头与 Houdini 特效。

| 片头机械字 | 长滚轴与电弧 | 锻造车间 |
| :---: | :---: | :---: |
| ![片头](docs/previews/00498.jpg) | ![电弧](docs/previews/01576.jpg) | ![锻造](docs/previews/03253.jpg) |
| **反应堆旋涡** | **仿星器** | **晶圆曝光** |
| ![旋涡](docs/previews/04137.jpg) | ![仿星器](docs/previews/04836.jpg) | ![晶圆](docs/previews/05954.jpg) |

## 播放网页版

使用 Node.js 22 和支持 WebGL 2 的浏览器。在仓库根目录运行以下命令，打开终端显示的本地地址。

```sh
npm ci
npm run dev
```

点击画面或按空格播放、暂停。点击扬声器调节音量或静音，按 `↑` / `↓` 每次调节 5%。浏览器会记住音量。

按 `←` / `→` 跳转，`[` 和 `]` 切换镜头，`H` 隐藏或显示控制栏。在网址末尾加 `?t=16.6` 可直达片头机械字。

| 命令 | 用途 |
| --- | --- |
| `npm run check` | 检查 TypeScript、构建网页并核对音频、模型和时间线数据 |
| `npm run preview` | 在本机查看构建后的网页 |
| `npm run stills -- --t 16.6,52.4,137.9` | 用 Microsoft Edge 导出三张静帧 |
| `npm run render -- --from 0 --to 5 --out out/previews/intro.mp4` | 用 Edge 和 FFmpeg 导出前五秒 |

## 继续制作

- [时间线与实现](docs/ARCHITECTURE.md)按秒列出场景、源文件和导出参数。
- 下载仓库后可双击 [镜头表](docs/SHOTS.html)，查看 10 个镜头的缩略图并按帧号检索。工程和分段预览入口需要本机制作文件。
- [项目目录](docs/PROJECT_INDEX.md)和[渲染地图](docs/RENDER_MAP.md)说明工程、底图、缓存及交付文件的位置。

仓库包含网页运行所需的音频、歌词、模型与时间线数据。完整成片、可编辑三维工程、第三方工具和缓存单独保存。

## 授权

原创代码采用 [MIT](LICENSE)，原创模型与贴图采用 [CC BY-NC 4.0](LICENSES/CC-BY-NC-4.0.txt)，原创成片、封面与截图采用 [CC BY-NC-ND 4.0](LICENSES/CC-BY-NC-ND-4.0.txt)。音乐、歌词和第三方素材另遵其授权。详见[授权与署名](LICENSING.md)。

![Rainbow Factory · 制作完成，项目统计与制作记录](docs/previews/result.jpg)
