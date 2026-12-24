# Rainbow Factory · Cycles 版

## 燃料棒与 FACTORY 更新版

[新版全片](../../out/cycles/storm/previews/Rainbow_Factory_Breakthrough_1080p30.mp4) · [燃料棒](../../out/cycles/storm/previews/Ignition.mp4) · [穿过 O](../../out/cycles/storm/previews/Breakthrough.mp4)

全片沿用 30 fps 的原曲时间线。4170–4190 帧的入场动画作用于已保存的反应堆工程，复用原来的 VDB 和材质。5267–5334 帧来自独立的 [Houdini 工程](../../out/cycles/houdini/sets/RF_Lightlines_Breakthrough.hip)。字孔、逐层点灯和摄影机在 HIP 内。光束与管壁对齐、材质和快门在 Cycles 阶段处理，负片、出洞余光和接回 WHERE 在合成阶段处理。

重做几何时，先备份手工修改过的新版 HIP，再运行下列命令。只需重新合成时可以从已有的两套 EXR 开始。修改几何后重新渲染已存在的 EXR 时使用 `--force`。

~~~powershell
. ./scripts/local_paths.ps1
$hy = Get-RainbowPath 'RF_HYTHON' 'hython'
$blender = Get-RainbowPath 'RF_CYCLES_BLENDER' 'blender'
$batch = @('-b','--factory-startup','-noaudio','--disable-autoexec','--python-exit-code','1','-P')
& $blender @batch scripts/cycles/storm_queue.py -- --render ignition
& $hy scripts/houdini/line/impact.py
& $hy scripts/houdini/line/export_cycles.py --impact (5266..5335)
& $blender @batch scripts/cycles/lightlines.py -- --impact
& $blender @batch scripts/cycles/lightlines.py -- --impact --isolate-light
python -B scripts/cycles/impact_cut.py
node scripts/cycles/composite.mjs --storm --negative --breakthrough --list 4170-4190,5267-5334 --replace --workers 1
$env:PYTHONPATH = "out/cycles/finish/deps;$env:PYTHONPATH"
python -B scripts/cycles/breakthrough.py
python -B scripts/cycles/breakthrough.py --master
python -B scripts/cycles/storm_previews.py --publish-only
~~~

补帧底稿和新版分段分别位于 `out/cycles/finish/breakthrough/negative` 与 `graded`。两段之外继续读取旧版底稿，未改动的分段通过硬链接复用。旧版全片和原 HIP 保留。

## 全片调色版

[带原曲的全片](../../out/cycles/storm/previews/Rainbow_Factory_Graded_1080p30.mp4) · [拖动对比 30 个镜头](http://127.0.0.1:5173/scripts/cycles/finish.html) · [六组对照图](../../out/cycles/finish/compare.jpg) · [音画校验](../../out/cycles/storm/previews/qc/Rainbow_Factory_Graded_1080p30.json)

按 30 fps 输出第 0–6997 帧。原始合成保留时间线的失色动画，去掉网页末尾的统一颗粒和暗角。电弧、彩烟、Lightlines 字幕光流和透镜激波都在调色前合入。左侧显示这批合成底稿，右侧显示同帧调色结果。对比页按 A 或 D 换镜头，双击画面居中分界线。

在仓库根目录执行以下命令。调色使用 OpenCL，另需 NumPy、SciPy、OpenCV、PyOpenCL 和可用的 FFmpeg。此工作站将 PyOpenCL 单独放在 `out/cycles/finish/deps`。

~~~powershell
node scripts/cycles/composite.mjs --storm --negative --workers 3
$env:PYTHONPATH = "out/cycles/finish/deps;$env:PYTHONPATH"
python -B scripts/cycles/finish.py --proof --render --publish
python -B scripts/cycles/storm_previews.py --publish-only
~~~

中断后可重跑。底图或动画变更时，在第一条命令加 `--list 3938-4049 --replace` 等实际更新范围，重新采集对应的 PNG。调色参数和各段过渡在 [finish.py](finish.py)，高光扩散、色域保护、纸纹和颗粒在 [finish.cl](finish.cl)。仅改调色时可跳过第一条，先用 `--proof` 单独刷新静帧。编码会按脚本和输入帧信息复用未变化的段落，全片在重封装后逐帧解码，并与原曲核对时间。

## 本轮分段预览

[渲染和合成进度](http://127.0.0.1:5173/scripts/cycles/progress.html) · [带原曲的预览](../../out/cycles/storm/previews) · [音画校验记录](../../out/cycles/storm/previews/qc)

在项目根目录执行 `python -B scripts/cycles/storm_previews.py`，按全片时间输出已经出齐的修订镜头。已完成的视频段可以续用。加 `--publish-only` 只封装和检查已有视频段。每条片段通过检查后，队列页会显示播放链接。旧成片和下方的历史版本保持原样。

本轮使用 `composite.mjs --storm`。印刷机和反应堆在第 3664–3686 帧分别读取两张底图。第 3938–4049 帧使用 discharge 的电弧版并保留发射闪帧。反应堆分段预览停在第 4049 帧，全片从第 4050 帧接入新版烟雾旋涡。第 5246–5337 帧使用 Lightlines 的 prism 成品序列，第 5635–5658 帧使用已合成的透镜激波。更新底图后可用 `node scripts/cycles/composite.mjs --storm --crf 13 --list 3900-4049 --replace` 重出对应段，再执行上述封装命令。

## 已交付版本

[完整成片](../../out/cycles/Rainbow_Factory_Final_1080p30.mp4) · [反应堆片段](../../out/cycles/Rainbow_Factory_Reactor_1080p30.mp4) · [逐帧对比](http://127.0.0.1:5173/scripts/cycles/index.html?t=137.933&compare) · [镜头总览](../../out/cycles/delivery/overview.jpg) · [校验报告](../../out/cycles/qc/Rainbow_Factory_Final_1080p30.json)

主时间线从第 0 帧起，以 30 fps 采样，共 6,998 帧。原剪辑终点为 233.25 秒，输出按整帧取到 233.267 秒。原曲结束后保留尾屏和光标闪烁。成片采用 1920 × 1080 的 H.264、BT.709、AAC 48 kHz 立体声。输出放在项目的 out/cycles 目录，该目录由 Git 忽略。

## 反应堆更新版

完整影片和独立片段共用一套视频帧。片段从第 3664 帧开始，在第 4537 帧结束，保留前面的冲孔转场和后面的拨弦。可以在[反应堆分镜](../../out/cycles/delivery/reactor.jpg)和[静帧页](http://127.0.0.1:5173/scripts/cycles/stills.html?f=4138)查看。

| 全片帧号 | 内容 | 底图位置 |
| --- | --- | --- |
| 3946–4004 | 六个储罐各自发出单色光，在中心汇合 | [reactor_siphon](../../out/cycles/revised/reactor_siphon) |
| 4050–4268 | 保留彩虹全色，旋涡线在 Cycles 场景中渲染 | [reactor](../../out/cycles/delivery/reactor) |
| 4065–4247 | 白烟随旋涡向中心下卷，高密度处发光，从第 4214 帧起淡出 | [合并后的 VDB](../../out/cycles/houdini/vdb/master_mix) |

旋涡使用单独的渲染设置，采样上限 1024，最低 384，各向异性 −0.25，关闭降噪。[Houdini 工程](../../out/cycles/houdini/sets/RF_Axiom_Master.hip)读取外部缓存。需要重新解算时，按 [Houdini 环境设置](../houdini/README.md)准备好 hython 和 Axiom 4.1，依次运行 axiom_ring.py --even --sequence、even_core.py --sequence 和 bake_master_smoke.py。重用现有缓存可直接执行下面的命令。

~~~powershell
# 读取 houdini/test/aniso_04138.blend、houdini/cache/vortex 和 master_mix，补齐缺帧
.\scripts\cycles\run.ps1 vortex
.\scripts\cycles\run.ps1 delivery --plates
# 复用下方基础版的其他视频段，重合成受更新影响的段落
.\scripts\cycles\run.ps1 compose --delivery --crf 13 --list '3664-3686,3687-4034,4035-4477,4478-4537,4538-5265,5594-6171'
.\scripts\cycles\run.ps1 delivery --publish
~~~

上述命令从项目根目录运行。vortex 和 compose 默认跳过已有文件。改动烟雾或线条后，请先另存对应的旧缓存和旧底图，让相应帧重新生成，再运行带有 --replace 的 compose 更新 4035–4477 段。最后运行 delivery --publish 生成两份 MP4，验证画面、时间戳和音轨并刷新审片页。下文的 final 命令用于[原版](../../out/cycles/Rainbow_Factory_Cycles_1080p30.mp4)，运行会把审片页切回原版。

若只需恢复新版审片页，运行 **.\scripts\cycles\run.ps1 delivery --review**。脚本先核对成片 SHA-256，再生成或复用该版本的独立静帧目录。不会重新渲染或改写 MP4。

## 审片

项目根目录运行 **npm run dev** 即可使用审片页。若开发服务器已在运行，直接打开上方链接。默认定位于 108.433 秒，可在播放器左下角输入全片秒数，或点右侧镜头。绿色时间段是 Cycles 底图的覆盖范围。播放时看的是本地成片，暂停后可以打开同帧网页原版。左侧按当前项目实时绘制，右侧为合成输出。后续修改网页工程会改变左侧画面。

- 空格播放或暂停，C 切换划像对比，鼠标拖动白线。
- 左右方向键逐帧移动，按住 Shift 每次移动 1 秒。Home 和 End 跳到首尾。
- F 切换全屏，M 切换静音。底部链接可打开当前帧的 Cycles 原始 PNG。双层区间分别提供两个链接。
- 帧号使用全片时钟。进入任一 Blender 工程后，用 **全片帧号 − 该工程首帧号 + 1** 定位 Blender 的本地帧。例如 132.333 秒对应全片 3970、reactor.blend 的第 307 帧。
- 工程中的相机、几何、动画、灯光和贴图可独立使用。网页绘制的歌词和部分特效在合成时加入，直接在 Blender 按 F12 所见为底图。
- [静帧页](http://127.0.0.1:5173/scripts/cycles/stills.html?f=6286) 可以查看水冷头装配、外场线缆及晶圆反射。每段合成后，preview 从该段视频提取全分辨率截图。尚未合成的段落只显示当前工程的新版底图试帧。

## 渲染范围

下表首末帧都计入。时间栏显示首帧和下一段的第一帧，保留三位小数。正式出图 4,277 张，去除 23 帧重叠后覆盖 4,254 帧，即 141.80 秒。早期 Match 的 22.2 秒测试没有额外计入。

| Blender 工程 | 全片秒数 | 全片帧号 | 底图张数 | 画面 |
| --- | --- | --- | ---: | --- |
| [title](../../out/cycles/sets/title.blend) | 15.500–17.800 | 465–533 | 69 | 片头机械字、轴承 |
| [tower](../../out/cycles/sets/tower.blend) | 46.367–64.400 | 1391–1931 | 541 | 长滚轴、放电、机械光圈 |
| [hall](../../out/cycles/sets/hall.blend) | 86.200–94.500 | 2586–2834 | 249 | 前厅舱门及第一组机械字 |
| [forge](../../out/cycles/sets/forge.blend) | 94.500–112.267 | 2835–3367 | 533 | 锻造、机械变形字与冲压 |
| [feed](../../out/cycles/sets/feed.blend) | 112.267–115.433 | 3368–3462 | 95 | 印刷机进料与分色 |
| [inspection](../../out/cycles/sets/inspection.blend) | 116.200–122.900 | 3486–3686 | 201 | 印刷与质检平台、冲孔纸面 |
| [reactor](../../out/cycles/sets/reactor.blend) | 122.133–149.267 | 3664–4477 | 814 | 回收线、换料、下潜、开盖、旋涡和色块 |
| [arena](../../out/cycles/sets/arena.blend) | 151.267–175.533 | 4538–5265 | 728 | 竞技场、仿星器、彩虹弦 |
| [optics](../../out/cycles/sets/optics.blend) | 186.467–205.733 | 5594–6171 | 578 | 透镜冲击、光刻机与晶圆 |
| [compute](../../out/cycles/sets/compute.blend) | 205.733–221.367 | 6172–6640 | 469 | 芯片、服务器、机房、黑色神庙 |

- 3463–3485 是二维活塞。3664–3686 同时使用质检纸面和反应堆回收线，同一时刻只保留一帧成片。
- [city.blend](../../out/cycles/sets/city.blend) 另存 475 帧动画，挑选 6 帧试渲染，成片保留浮空城的线框画风。试片保存在 [city-demo](../../out/cycles/composite/city-demo)。
- 片头机械字两端、冲孔纸面离场时，部分透明图层可完全空白。底层画面由剪辑填入。
- 制作时只在私有 Vite 进程内替换三维绘制，不改普通网页的时间线。落锤的火花、蒸汽、局部反光和反应堆脉冲在 Blender 内制作。闪电、尘粒、歌词、透镜激波、晶圆彩色反射等继续沿用原项目的合成逻辑。需要遮挡时，原场景几何写入深度缓冲。
- 底图为 AgX 调色后的 16 位 PNG，片头机械字和质检段有透明通道。自适应采样上限 144，噪声阈值 0.016，OIDN 降噪。底图已含曝光和部分运动模糊，后续合成不宜重复套用色彩变换。

## 本轮修改与复查位置

| 时间 | 在 Blender 内查看 | 合成时保留的画面 |
| --- | --- | --- |
| 99.333 秒 | 锻造模具在最后一个形变采样后保持终态 | 落锤的少量图形火花 |
| 136.7 秒 | 旋涡使用六色珠光表面和流动高光。改色前后 3664–4032 帧的可见物体相同，因此沿用底图，来源记录在 [inherited.json](../../out/cycles/plates/reactor/inherited.json) | 字幕和漂浮粒子 |
| 160.1 秒 | 导管、外壳、线束在曲面共享法线，转折处保留硬边。检查口有独立的法兰、密封环、螺栓和暗色镜片 | 失色、红弦和计数器的实时状态 |
| 166.467 秒 | 门洞后导线、顶棚拉索和日冕刻线共 2,501 段，在场景中受遮挡。远处还有 2,100 个星点 | 滚筒文字、运动火花和弦的亮边。合成关闭静态外场线与星点 |
| 191.5–201.91 秒 | 8 段光路、48 盏条形面光和 24 处彩色接触光。按镜组依次点亮，能量波动由 [spectrum_lights.py](spectrum_lights.py) 控制 | 透镜激波、光束、晶圆微电路及镜像亮带。亮度波动与底图共用传播延迟 |
| 208.867–212.233 秒 | 单机采用双板四芯片布局。前方盘仓与风扇墙、中部收发板、背部电源与接口均独立建模。每块水冷模组有铜底、石墨色上盖、两侧压条和带色标的进回水接头 | 芯片电路和远景图形线 |

在 [details.json](../../out/cycles/qc/details.json) 中可以查看装配间隙、外场几何数量和光源起亮时间。间隙采用场景单位，覆盖内存、冷板、盘仓、风扇、导风罩和相邻机柜槽位。装配以动画中可见的结构为依据。

## 接续和重出

以下命令在仓库根目录的 PowerShell 运行。制作时使用 Blender 5.3 Beta、Cycles 和 RTX 5090 的 OptiX 后端。可通过 RF_CYCLES_BLENDER 环境变量指定兼容安装。启动器使用 out/cycles/state 下的设置、插件和临时目录，退出后恢复原环境。一次只启动一个 GPU 渲染进程。

需要本项目安装好的 Node 依赖、Edge、FFmpeg、ffprobe、Python 3.11 及以上、NumPy、OpenCV、Pillow。建场景还要用到 scripts/match、match_render 中的 Python 模块以及 match_render/5eVMat.zip。已有的 .blend 自带贴图。

~~~powershell
# 统计进度和工程帧号
.\scripts\cycles\run.ps1 status

# 复核全部工程的相机、实例变换和贴图
.\scripts\cycles\run.ps1 check

# 检查仿星器、光刻机和单机内部结构
.\scripts\cycles\run.ps1 details

# 按全片时间试渲染，可在 proof 子目录查看。不会改动正式序列
.\scripts\cycles\run.ps1 proof reactor --times '127.93,132.333,137.9'

# 补齐正式序列。省略场景名时补齐全部十段
.\scripts\cycles\run.ps1 plates reactor

# 检查所有正式底图。每个场景的 SHA-256 与像素统计均写入 qc
.\scripts\cycles\run.ps1 audit title tower hall forge feed inspection reactor arena optics compute

# 按既定范围补齐缺少的无声视频段，然后拼接、加音乐、校验并刷新审片页
.\scripts\cycles\run.ps1 compose
.\scripts\cycles\run.ps1 final
~~~

若要重建模型或改灯光，请先另存手工修改过的工程。capture 会替换相应采样数据，build 会替换同名 Blender 工程。修改 .blend 后重渲整个对应场景，避免混用不同版本。若只在 Blender 手动调整了材质或灯光，跳过 capture 和 build。

~~~powershell
# 以锻造段为例
.\scripts\cycles\run.ps1 capture forge
.\scripts\cycles\run.ps1 build forge
.\scripts\cycles\run.ps1 check
.\scripts\cycles\run.ps1 plates forge --replace
.\scripts\cycles\run.ps1 audit forge
.\scripts\cycles\run.ps1 compose --list '2835-3367' --replace
.\scripts\cycles\run.ps1 final
~~~

- **mux --ranges** 列出合成分段。**compose** 默认复用已有 MP4，传入 **--replace** 后会重出指定范围。重出质检段要包含 3486–3663、3664–3686 两段。重出反应堆要包含 3664–3686、3687–4034、4035–4477 三段。
- **compose --times '108.433,111.4' --name samples --png** 只生成选定时刻的合成图。加 **--web** 可获取原版。加 **--proof** 允许使用试片，顺序为正式底图、试渲染静帧、小样。正式视频合成缺底图时会停下并输出文件名。
- 出图写入临时文件后再改名。异常中断时可重新运行原命令。可用 **--first** 与 **--last** 指定全片补帧区间。工程文件或采样设置改变时需要完整重出该段。
- 镜头时间来自 [ranges.js](../match/ranges.js)。改变剪辑长度后需同步检查 [mux.py](mux.py) 的分段和 [audit.py](audit.py) 的预期帧数。当前版本以 6,998 帧为准。
- [validation.json](../../out/cycles/qc/validation.json) 记录 11 个工程与网页采样相机和几何的比对。[report.json](../../out/cycles/qc/report.json) 汇总底图覆盖、全片解码、视频时戳和原曲波形对齐结果。每段的底图校验值保存在 qc 目录下的 **场景名-plates.csv**，成片的亮度和相邻帧差异保存在 **影片名.csv**。
