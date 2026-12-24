# Rainbow Factory · Houdini 镜头试验

在项目根目录运行。工程和生成物位于 `out/cycles/houdini`，帧号按全片 30 fps 计，起止帧均包含。所有命令只生成独立镜头和试帧。原片仅供读取镜头前后画面和声音。

| 工程 | 帧号 | 调节位置 |
|---|---|---|
| `sets/RF_vortex.hip` | 4050–4268 | `/obj/FX_VORTEX/CTRL` 调节旋流、抬升、薄面和飞溅 |
| `sets/RF_factory.hip` | 5281–5323 | `/obj/FX_FACTORY/CTRL` 调节字边粒子、撕裂、拖尾 |
| `sets/RF_lens.hip` | 5635–5658 | `/obj/FX_LENS/CTRL` 调节激波、夹爪放电、光丝 |
| `sets/RF_factory_prism.hip` | 同 FACTORY | `/obj/FX_FACTORY/PRISM` 调节光条的能量、长度、粗细、发散和衍射 |
| `sets/RF_Reservoir_Arcs.hip` | 3937–4049 | `/obj/SIX_DISCHARGES/CTRL` 调节通道宽度、偏折、换形频率、吸附概率和峰值帧 |

## 六罐供能

切到 `/obj/CAM_DISCHARGE` 查看。罐体、管线与夹爪的碰撞面在 `/obj/TANKS_CASING_AND_CLAMPS`，其中 `Hardware_motion` 记录 20 个活动零件的逐帧变换。放电 SOP 从电极外表面起弧，逐段检测与金属的第一次碰撞，再沿网格贴面爬行。点属性 `contact` 标出贴面部分。电弧与硬件都已嵌入 HIP。

`CTRL` 上的 `redraw` 默认为 6，主干通常保持 4–6 帧，细枝每两帧错开换形，微小转折逐帧颤动。六路分三组起弧，冲刺时沿同一条通道生长，重击后交替回闪。用 `lift` 调节离开罐体的距离，`braid` 调节分流再汇合的概率，`wall` 调节外墙放电，`corona` 调节罐端和汇合点放电，`forks` 调节各级分叉密度。碰撞导出半径为 29，包含外壁金属接口。

Cycles 的 `beam_optics.py` 依据每个点的能量分别计算白芯、内缘和外晕的颜色。六罐各有一盏接触灯和一盏独立的墙面闪光灯。合成时 `src/reactor/launch.ts` 在强放电附近加入轻微的热扰动，保留三帧红白黑冲击。带原曲的二版预览位于 [Discharge-v2.mp4](../../out/cycles/storm/previews/Discharge-v2.mp4)。

| Primitive 属性 `kind` | 通道 |
| --- | --- |
| 0 | 六罐供能主干 |
| 1 | 一级分叉与汇合前的前端放电 |
| 2 | 主干到机身的接地分支 |
| 3 | 罐端到侧壁、汇合点到夹爪的放电 |
| 4、5 | 二级、三级细分叉 |
| 6 | 分流后重新接入主干的电弧 |

首次从当前反应堆导出模型和相机，或机位、模型有变化时，在项目根目录运行以下命令。第二条命令会重建 HIP，有手调版本时请先备份。仅从已保存的 HIP 更新电弧缓存时只运行第二条并追加 `--cache`。

```powershell
. ./scripts/local_paths.ps1
& (Get-RainbowPath 'RF_CYCLES_BLENDER' 'blender') -b --factory-startup --disable-autoexec --python-exit-code 1 out/cycles/storm/sets/reactor.blend -P scripts/cycles/arc_colliders.py
& (Get-RainbowPath 'RF_HYTHON' 'hython') scripts/houdini/reservoir_arcs.py
```

`scripts/cycles/discharge.py` 从原工程和 `cache/discharge` 生成独立的 `out/cycles/storm/sets/reactor_arcs.blend`，保留间接光并关闭旧粒子集合。该脚本不会覆盖已有工程。工程已内嵌几何与主束纹理，渲染不再需要 hython。用 `python -B scripts/cycles/storm.py check discharge` 检查，`04_Render_Discharge.cmd` 单独渲染。全片 3938–4049 对应 Blender 275–386，输出至 `out/cycles/storm/frames/discharge`。离线合成的 `--delivery` 会读取这批补帧。对已有视频分段重新合成时加 `--replace`。

用场景的 `CAM_*` 相机查看。相机背景图使用相对于工程的 `$HIP/../refs` 路径。可编辑的 SOP 和 VEX 已嵌入工程。视口的 `VIEW` 裁掉无光的点便于检查。基础缓存读 `OUT`，光条试验单读 `OUT_PRISM`。视口显示几何形状，折射、眩光和景深遮挡在外部计算。旋涡用解析曲面和沿流线运动的粒子。

## 试帧

启动仓库的 Vite 服务后，打开 [/scripts/houdini/prism.html](http://127.0.0.1:5173/scripts/houdini/prism.html)。五张效果图的帧号为 5290、5294、5301、5308、5312。白色版本输出到 `test/prism/study`，彩色版本输出到 `test/prism/edge`。底图沿用现有 FACTORY 试片，未包含后续彩虹的重建。

在 PowerShell 内用独立的 hython 运行。下面的设置只影响该终端及其子进程。

```powershell
. ./scripts/local_paths.ps1
$hy = Get-RainbowPath 'RF_HYTHON' 'hython'
$fx = Join-Path (Get-Location).Path 'out/cycles/houdini'
$env:HOUDINI_USER_PREF_DIR = Join-Path $fx 'pref/houdini__HVER__'
$env:HOUDINI_TEMP_DIR = Join-Path $fx 'temp'
$env:TMP = $env:TEMP = $env:HOUDINI_TEMP_DIR
$env:NUMBA_CACHE_DIR = Join-Path $fx 'temp/jit'
$env:HOUDINI_NO_ENV_FILE = '1'
$env:PYTHONNOUSERSITE = '1'
& $hy scripts/houdini/prism.py
python -B scripts/houdini/prism_stills.py --white
python -B scripts/houdini/prism_stills.py
```

不加 `--build` 会读取已经手调保存的工程。只有要从脚本重建工程才用 `--build`，它会重写对应 HIP。改动字边基础特效时先更新下面的 factory 试片帧。光条试帧不会写回这个基础版本。

## 三段基础试片

在 [/scripts/houdini/](http://127.0.0.1:5173/scripts/houdini/) 看带音乐的逐帧对比。A 与 B 在同一视频帧的左右两侧。下载版仅保留试片，尺寸为 1920 × 1080。

```powershell
& $hy scripts/houdini/build.py factory
python -B scripts/houdini/expose.py factory
python -B scripts/houdini/preview.py factory
```

将 `factory` 替换为 `vortex` 或 `lens` 即可重算单个镜头。每个入口都支持同时给出三个名称。`preview.py --test lens` 将片段另存到 `test/loops`。需要 Python、OpenCV、NumPy、Numba 和 FFmpeg。若原场景或构图已变，先运行 `node scripts/cycles/composite.mjs --fxSource factory` 获取新底图、相机和遮罩。所有镜头底图就绪后执行 `python -B scripts/houdini/prepare.py`，再按需重建 HIP。

`cache` 内是 bgeo.sc 和 NumPy 点属性，`frames` 是试片 PNG，`exr` 中的 light 为发光能量，correction 为带正负号的线性修正。重建时先将原 PNG 从 sRGB 解码为线性 RGB，再用下式计算并编码回 sRGB。

```python
surface = original_linear + correction
result = surface + (1.0 - surface) * (1.0 - np.exp(-light))
```

`verify_hip.py` 在 hython 中检查基础工程、参数开关和缓存。`proof.py` 重建各帧并检查半精度误差。`node scripts/houdini/check_review.mjs` 检查本地对比页。
