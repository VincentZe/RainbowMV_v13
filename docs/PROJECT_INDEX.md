# Rainbow Factory · 项目目录

[按镜头查找](SHOTS.html) · [交付目录](../delivery/) · [渲染地图](RENDER_MAP.md) · [工作流参考](WORKFLOW-REFERENCES.md) · [时间线与导出](ARCHITECTURE.md)

> 本页供本地制作使用。`out/`、`delivery/` 和 `archive/` 下的链接依赖本机文件。仅克隆代码时请从[快速开始](../README.md)进入。

## 制作与审片

在资源管理器中双击 [SHOTS.html](SHOTS.html)，按编号、名称或帧号查看 10 个正式镜头的 Blender 工程、底图、分段预览与校验记录。编号只用于分类，渲染命令沿用场景名，例如 `reactor`。

| 目录 | 内容 |
| --- | --- |
| [assets](../assets/) | [主音频](../assets/audio/rainbow.mp3)、[时间线数据](../assets/data/)、[字模](../assets/models/rf-s03-studio.glb) |
| [src](../src/) · [scripts](../scripts/) | 网页动画源码、建场景与渲染脚本 |
| [match_render](../match_render/) | Match 启动环境、原始工程与材质包 |
| [out/shots](../out/shots/) | 按 SH010–SH100 编排的试渲、旧预览和检查图 |
| [out/cycles](../out/cycles/) | [工程](../out/cycles/sets/) · [底图](../out/cycles/plates/) · [合成](../out/cycles/finish/) · [分段](../out/cycles/reels/) · [校验](../out/cycles/qc/) |
| [特效](../out/cycles/storm/) | [旋涡](../out/cycles/storm/RF_Storm_04050-04268.blend) · [Houdini](../out/cycles/houdini/sets/) · [VDB](../out/cycles/houdini/vdb/) |
| [Match](../out/match/) · [封面](../out/cover/) | 各自的制作工程与输出 |
| [out/previews](../out/previews/) · [out/qc](../out/qc/) · [out/tests](../out/tests/) | 跨镜头预览、检查图和实验 |
| [archive](../archive/) | [历史源码](../archive/sources/)和两份整理前快照 |

**交付目录包含 6 个相对符号链接。** 链接指向[成片原件](../out/cycles/storm/previews/Rainbow_Factory_Clean_1080p30.mp4)和[封面及附加文件](../out/cover/delivery/)。同路径重渲后可直接查看新版。通过链接写入会影响原件。对外打包时请复制实际文件内容，并检查压缩包能否独立打开。

## 交付文件

### 正式成片

- [Clean 成片 · 1080p30](../delivery/master/Rainbow_Factory_Clean_1080p30.mp4)
- [网页审片页](http://127.0.0.1:5173/scripts/cycles/finish.html)
- [渲染队列与进度页](http://127.0.0.1:5173/scripts/cycles/progress.html)
- [带音预览与分段清单](../out/cycles/storm/previews/clips.json)

历史成片可查看 [Graded](../out/cycles/storm/previews/Rainbow_Factory_Graded_1080p30.mp4) 和 [Breakthrough](../out/cycles/storm/previews/Rainbow_Factory_Breakthrough_1080p30.mp4)。网页审片和进度页需先启动本地 Vite 服务。

### 封面

- [封面 4K PNG](../delivery/cover/Rainbow_Factory_Cover_4K.png)
- [封面 1080p JPG](../delivery/cover/Rainbow_Factory_Cover_1080p.jpg)
- [分层封面 PSD](../delivery/cover/Rainbow_Factory_Layered_4K.psd)
- [封面 Blender 工程](../out/cover/delivery/Rainbow_Factory_Cover_4K.blend)
- [制作时间轴](../delivery/extras/Rainbow_Factory_Timeline.png)
- [每日统计 CSV](../delivery/extras/Rainbow_Factory_Daily.csv)

## 常用入口

```powershell
# 查看正式底图和工程状态
.\scripts\cycles\run.ps1 status

# 复核相机、实例变换和贴图
.\scripts\cycles\run.ps1 check

# 查看结构细节
.\scripts\cycles\run.ps1 details

# 启动网页审片
npm run dev

# 将完整 PNG 序列编码为高质量 H.264
.\scripts\encode_sequence.ps1 -Profile h264
```

## 维护与备份

- [抽帧检查图](../out/qc/shot-check.jpg)覆盖 12 个时间点。[Cycles 操作手册](../scripts/cycles/README.md)列出建场景与重渲参数。
- 正式工程与底图之间使用相对路径。备份时保留 `out/` 内的原件、缓存和 `match_render/` 中的材质与工具。这些大文件大多由 Git 忽略。
- `delivery/` 的 6 个相对链接能随项目整体移动。需要补建时，在项目根目录运行 `.\scripts\project_links.ps1`。此命令只补建缺失的链接。
- 整理前的源码、脚本和文档快照存放在本地 `archive/`，不含完整媒体。
- 用 `python scripts/project_inventory.py` 刷新本机容量统计，输出为 `docs/PROJECT_INVENTORY.csv` 和同名 JSON。父目录统计包含子目录。
