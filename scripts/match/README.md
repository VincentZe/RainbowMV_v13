# Rainbow Factory · 三段 Blender 渲染与合成

## Cycles 范围核对

[渲染范围表](http://127.0.0.1:5173/scripts/match/ranges.html)可切换旧版测试、原三场景完整段、推荐工业段和可选镜头，勾选后可以导出 CSV。缩略图取自网页。当前 Match 视频合计 22.2 秒，Cycles 的两个对比机位是静帧。下方三段工程仍使用旧版测试的局部帧号。

在项目根目录运行 `node scripts/match/audit-ranges.mjs --thumbs` 可重新检查整条时间线，并更新 `out/match/ranges/` 内的网页缩略图、`cycles.csv` 和 `ranges.json`。只核对调用范围时省略 `--thumbs`。脚本通过独立的 Vite 服务记录每帧调用的三维场景，不会启动 Blender。剪辑变化导致区间不一致时，检查 `ranges.js` 中对应的入点和出点。

正式范围按全片 30 fps 计。第 `f` 帧的音乐时间是 `f/30`，从第 0 帧开始。清单的 `first` 和 `last` 均包含在内。换算为分段 Blender 工程时，第 1 帧应采样 `first/30`，直接使用音乐入点会导致部分镜头偏移。统计按场景调用保留转场余量，遮罩尚未揭开时也可能需要相机和弦的位置。多次快门采样只计一张底图。

## Match 测试工程

在项目根目录运行下列命令。工程、采样数据和渲染结果都在 `out/match/`，原始 `match_render/` 仅供读取。`out/` 默认由 Git 忽略，备份时请保留三份 `.blend`。

| 镜头 | 音乐区间（右端不含） | 帧号 | 工程 |
| --- | --- | --- | --- |
| forge | 107–112.2 s | 1–156 | `forge_107_112.2.blend` |
| reactor | 127–135 s | 1–240 | `reactor_127_135.blend` |
| compute | 206–215 s | 1–270 | `compute_206_215.blend` |

每个工程的第 1 帧对应区间起点，音乐秒数等于起点加 `(帧号 - 1) / 30`。摄像机、部件、材质动画和贴图保存在工程内，音乐在编码时加入。

## 5eVMat 材质和相机样帧

最新三个工程和八张样帧在 `out/match/5evmat/`。上版工程和同机位样帧保留在 `out/match/surface/`。[对比页](http://127.0.0.1:5173/scripts/match/review.html#206.9)默认左侧显示上版材质，右侧显示同一时刻的 5eVMat 版。拖动分界线对照，用 A / D 切换机位。也可选当前网页和初版 Match 作为参照。初版按最近的 30 fps 帧显示，实际时间在下方标出。新版未叠加网页粒子和调色。`details.jpg` 和 `comparison.jpg` 分别是原尺寸局部对照和八帧总览。

`evmat.py` 从 `match_render/5eVMat.zip` 读取指定贴图，保留零件的底色和灯光动画。0036 划痕与 0110 黑色钣金控制壳体反光，0150 去掉原有明暗分区后用作圆形端面车纹，0247 和 0314 分别用于涂层、胶套侧面。0082 叠加在电路板的粗糙度和法线上，保留原走线。0151 控制服务器铜冷板的色差、光泽和凹凸。材质的自定义属性 `5eVMat` 记录来源编号。工程已打包贴图，只有重建时需要原压缩包。

三个场景都从当前网页采样几何与相机。反应堆使用同一份采样重建栅格和轨迹，取消出口仰角、额外广角和锻造双牌的视角补偿。`finishes.py` 依据零件尺寸和形状调整纹理比例，细长轴杆沿轴向拉丝，罐体与套环沿圆周拉丝。铸件保留细颗粒，护套、金属导管和徽标分别控制反光。粗糙度和切线空间法线贴图均已打包，打开工程无需加载原参考文件。

在 Match Wave 19 的 1080p 锻造样帧中，拆分内核偶尔使机械字变暗、徽标出现横纹。`take.py` 仅在渲染锻造的 `--surface` 或 `--evmat` 版时对该进程启用非拆分 Wavefront。请用下方命令复现，直接打开工程渲染时不会自动应用这个设置。隔离版启动器和其他镜头保持原有配置。

```powershell
# 重建前先另存手工编辑过的工程。单改材质可跳过重新采集
node scripts/match/export.mjs --surface
# --evmat 从 surface 读取同一份采样。只在需要重建左侧参照时将 $edition 改为 '--surface'
$edition = '--evmat'
$times = @{forge='108.433333333,109.1';reactor='130.666666667,133.94,134.12,134.866666667';compute='206.9,209.533333333'}
foreach ($shot in $times.Keys) {
  ./match_render/match_isolated.cmd -b --disable-autoexec --python-exit-code 1 --python scripts/match/take.py -- $shot build $edition
  if ($LASTEXITCODE) { throw "Build failed for $shot" }
  ./match_render/match_isolated.cmd -b --disable-autoexec --python-exit-code 1 --python scripts/match/take.py -- $shot stills $edition --times $times[$shot]
  if ($LASTEXITCODE) { throw "Render failed for $shot" }
}
./match_render/match_isolated.cmd -b --disable-autoexec --python-exit-code 1 --python scripts/match/check_camera.py -- $edition
```

## 上版视频测试 · 隔离版 Match Wave 19

成片在 `out/match/w19/`。每段的 `_clean.mp4` 包含 Blender 画面和音乐，`_fx.mp4` 另有网页合成的粒子、光效和调色。`overview.jpg` 是合成版的九帧概览。

运行 `npm run dev` 后，用 [锻造](http://127.0.0.1:5173/?match=1&t=107)、[反应堆](http://127.0.0.1:5173/?match=1&t=127)、[机房](http://127.0.0.1:5173/?match=1&t=206) 预览。只在网址带有 `?match=1` 时启用，去掉这个参数可以看原来的实时 3D。网页预览用 JPG，离线合成用 `--match` 逐帧读取原始 PNG。两者使用同一套相机数据和 480×270 深度采样来判断粒子遮挡，细小轮廓附近可能存在误差。

从现有的三个工程渲染时，`wave19.ps1` 调用 `match_render/match_isolated.cmd`。脚本会检查 Blender 和插件路径以及 Match 版本 `3d262793c`。本次三个镜头都使用 Blender 5.3 RC，开启 Wavefront，1920×1080，30 fps，每帧 96 采样，OIDN 降噪。

```powershell
# 渲染三段。只跑指定范围时可加 -Shot forge -First 1 -Last 156
./scripts/match/wave19.ps1
# 三段底片齐全后，校验序列并生成网页资源。需要 Python、NumPy 和 OpenCV
python scripts/match/plates.py
# 输出带音乐的两套 MP4。需要 FFmpeg、ffprobe 和项目 Node 依赖
python scripts/match/clean.py
./scripts/match/finish.ps1
# 检查帧数、时长和原曲同步，更新 overview.jpg
python scripts/match/verify.py
```

每个镜头的子目录保留 16 位 PNG、全分辨率浮点深度 `z_####.npy` 和相机 `cam_####.json`。续渲时脚本先比对 `settings.json` 中的工程哈希和设置，再跳过三个文件均存在的帧。修改工程后请先把原镜头目录另存，避免混用两版画面。只改网页粒子时，直接运行 `./scripts/match/finish.ps1 -Shot reactor` 即可重新合成对应镜头，镜头名可换成 `forge` 或 `compute`。

## 早期灯光测试与工程重建

下列 `run.ps1` 命令使用原来的本机环境。隔离版出片请用上面的流程。`out/match/look.jpg` 为试渲概览，`reactor_compare.jpg` 左列取自旧版 `lookdev_stills`，右列为新灯光。`stills/` 内有 16 张 1920×1080、16 位 RGB、64 采样的 PNG。`proof/` 的小图用于测试。

### 重渲样帧

使用本机的 Blender 5.3、`blender_match` 和随 Blender 提供的 OIDN。`run.ps1` 默认采用 `match_render` 中的 Blender 路径，可用 `-Blender` 覆盖。样图使用 Match RT，在合成之前对线性画面做 OIDN 降噪。直接在 Blender 界面渲染，降噪会有差异。三个镜头都默认开启分拆 Wavefront。渲染 `forge` 需要包含网格发光实例映射修复的 Match 插件。

```powershell
# 重新生成一段的高清样帧。省略 -Samples 默认 96 采样
./scripts/match/run.ps1 forge stills -Samples 64
# 快速检查指定音乐秒数。-KeyOnly 只关掉辅助灯，保留自发光材质和环境光
./scripts/match/run.ps1 reactor proof -Times '130.68,132.345' -KeyOnly
# 渲染一段连续帧，首尾帧都包含在内。省略 -First 和 -Last 可渲整段
./scripts/match/run.ps1 compute frames -First 92 -Last 114 -Resume
```

PNG 输出到 `out/match/<任务>/<镜头>/`，`-KeyOnly` 会在任务名后加 `_key`。`-Resume` 跳过已有文件，请在相同设置下续渲。

### 从网页重新构建

重建会更新 `out/match` 里对应的工程，手工调整过的工程请先另存。保留根目录下的 `match_render/`，该目录包含网格、材质、渲染及 OIDN 工具。重新采集使用项目现有 Node 依赖和 Edge，在独立端口启动临时 Vite 服务。反应堆也需要重新采样。

```powershell
node scripts/match/export.mjs
./scripts/match/run.ps1 forge build
./scripts/match/run.ps1 compute build
./scripts/match/run.ps1 reactor build
```

## 画面和编辑

- `optics.py` 按灯具自身轴线生成 UV。长灯用分段窄发光芯、接缝和侧面点阵，短灯用圆形透镜。灯座、外壳和电缆可接收金属反光。搜索 `Recess |` 可调整灯具材质的 Emission Strength。
- 主光带 `Key` 自定义属性。锻造机采用斜上方长条面光，反应堆上下各有一盏主灯，机房主灯随镜头后退。反应堆保留了中心的瞬态脉冲。
- 网页里的点阵、芯片表面、机房灯和玻璃管线使用 Blender 材质近似。机械字保留 GLB 部件的变形运动。Blender 工程没有烘焙网页叠层。Wave 19 的火花、聚光和总线光点由 `src/effects/matchFx.ts` 合成。
