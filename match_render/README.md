# RainbowMV Reactor · 127.000–135.000 s

`reactor_127_135.blend` 包含几何、动画、灯光、相机、合成器和打包贴图。使用 Blender 5.3 打开即可查看。要用同一渲染管线重渲，先安装并启用带 Wave 7 的 `blender_match`，并在启动 Blender 前设置以下环境变量。外部机器可将缓存路径设为本机可写目录。

```powershell
. ./scripts/local_paths.ps1
$blender = Get-RainbowPath 'RF_MATCH_BLENDER' 'blender'
$env:MATCH_PT_WAVEFRONT_V1 = '1'
$env:MATCH_PT_WAVEFRONT_SPLIT_V1 = '1'
$env:MATCH_PT_WAVEFRONT_SPLIT_SHADE_V1 = '1'
$env:MATCH_PT_WAVEFRONT_SPLIT_SHADOW_V1 = '1'
$env:MATCH_PT_WAVEFRONT_TRIM_MEGAKERNEL_V1 = '1'
$env:MATCH_SHADER_CACHE_DIR = Get-RainbowPath 'MATCH_SHADER_CACHE_DIR' (Join-Path (Get-Location).Path 'out/match/cache')
```

在仓库根目录运行。重新截获需要项目的 Node 依赖和 Microsoft Edge。已有 `reactor_capture.json` 时可直接构建，已有 `.blend` 时可直接渲染。封装需要 Python 3、FFmpeg 和 FFprobe。

```powershell
node match_render/export_reactor.mjs
& $blender -b --factory-startup --python-exit-code 1 --python match_render/build_reactor.py
& $blender -b --factory-startup --python-exit-code 1 --python match_render/render_match_720p.py -- --stills
& $blender -b --factory-startup --python-exit-code 1 --python match_render/render_match_720p.py
python match_render/encode_master.py
```

中断后在相同设置下加 `-- --resume`，继续未完成的 PNG。每个 Blender 帧对应原曲 `127 + (frame - 1) / 30` 秒。最后一帧采样在 134.966667 s，视频于 135.000 s 结束。对比图按 128.45、132.345、134.12 s 的精确子帧渲染，拼图上排为 Three.js，下排为 Match。

工程使用 Standard 显示变换、−0.16 曝光、32 spp、8 次反弹、间接光钳制 10，关闭自适应采样、ReSTIR 和 RT 原生降噪。场景保留 Three.js 捕获的相机、变换、可见性和材质动画，`colourLoss` 在合成器中按原版显示空间公式运行。Phong、半球填充、镜头光晕、FogExp2、粒子及部分 GLSL 效果按 Blender / Match 的能力转换。三角面在写入 Blender 网格前按材质稳定排序，减少原生几何区段分配。
