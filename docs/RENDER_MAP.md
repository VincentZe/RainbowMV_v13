# Cycles / Houdini 渲染地图

## 正式帧输出

| 类型 | 路径 | 用途 |
| --- | --- | --- |
| Blender 工程 | `out/cycles/sets/` | 10 个正式三维场景，另有两个变体或可选场景 |
| 正式底图 | `out/cycles/plates/<shot>/` | Cycles PNG 序列 |
| 旋涡局部帧 | `out/cycles/storm/frames/` | 139 秒燃料棒和旋涡局部重渲 |
| Houdini VDB | `out/cycles/houdini/vdb/` | 白烟、彩烟、Axiom 和闪电模拟 |
| 合成底稿 | `out/cycles/finish/` | 线性合成与 Clean 版底稿 |
| QC | `out/cycles/qc/` | 帧覆盖、相机、几何和成片校验 |

## 主要特效工程

| 特效 | 工程或脚本 |
| --- | --- |
| FACTORY 冲击和光束 | `out/cycles/houdini/sets/RF_Lightlines_Breakthrough.hip` |
| 彩虹光流 | `out/cycles/houdini/sets/RF_In_The_Rainbow_Factory_Lightlines.hip` |
| 反应堆供能 | `out/cycles/houdini/sets/RF_Reactor_Energy.hip` |
| 旋涡主工程 | `out/cycles/storm/RF_Storm_04050-04268.blend` |
| 旋涡源材质 | `out/cycles/storm/source_04138.blend` |
| 封面工程 | `out/cover/delivery/Rainbow_Factory_Cover_4K.blend` |

## 重渲入口

```powershell
# Blender Cycles
.\scripts\cycles\run.ps1 status
.\scripts\cycles\run.ps1 proof reactor --times '127.93,132.333,137.9'
.\scripts\cycles\run.ps1 plates reactor

# Match 隔离版
.\match_render\match_isolated.cmd
.\match_render\render_isolated.cmd
```

完整参数和注意事项见 [scripts/cycles/README.md](../scripts/cycles/README.md) 与 [match_render/MATCH_ISOLATED.md](../match_render/MATCH_ISOLATED.md)。

## 图像序列编码

完整底稿序列目前位于 `out/cycles/finish/negative/`，共 6,998 帧，1920×1080、30fps、8-bit RGB。编码脚本会生成两个无音频文件。

- `H.264 / CRF 10 / preset slow / yuv420p` 作为兼容性最高的高质量视频。
- 如需更小文件，可改用 H.265 `CRF 12 / yuv420p10le`。

```powershell
.\scripts\encode_sequence.ps1 -Profile h264
.\scripts\encode_sequence.ps1 -Profile h265
```

源序列是合成前底稿，输出文件名保留了 `NegativeSequence` 标识。正式带音成片仍使用 `Rainbow_Factory_Clean_1080p30.mp4`。

编码默认输出到 `out/cycles/delivery/sequence/`。本次整理时该目录不存在。[带音成片](../delivery/master/Rainbow_Factory_Clean_1080p30.mp4)可直接查看。
