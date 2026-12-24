# RainbowMV 独立渲染版 Match

先将单独保存的 Match 运行环境放到 `match_render/Match-W19-3d262793c/`。这里固定使用 Blender 5.3 RC 和 Match Wave 19（`3d262793c`），已启用 Wavefront。**从下面的 `.cmd` 启动**，无需安装插件或手动设置环境变量。直接打开 `host\blender.exe` 或沿用旧 README 的启动命令会绕过隔离设置。

## 打开场景

双击 `match_isolated.cmd` 打开 Blender，也可以在 PowerShell 中指定 `.blend` 文件。这个入口接受 Blender 原生命令行参数。

```powershell
Set-Location .\match_render
.\match_isolated.cmd .\reactor_127_135.blend
```

## 批量渲染 Reactor

在同一目录运行下面的命令。`render_isolated.cmd` 调用现有的 `render_match_720p.py`，不带参数只显示用法。

```powershell
.\render_isolated.cmd --help
# 在相同版本和采样设置下续渲 720p
.\render_isolated.cmd --first 1 --last 240 --samples 32 --resume
# 只渲染 Lookdev 的第 1 帧，1080p，开启 OIDN
.\render_isolated.cmd --lookdev --first 1 --last 1 --samples 128 --resume
```

**成片目录沿用原脚本。** 普通序列写入 `frames`，Lookdev 序列写入 `lookdev_frames`，计时 JSON 也沿用原路径。`--resume` 只检查文件是否存在，不核对版本和采样数。去掉它会覆盖同名帧。想整段统一为 Wave 19，请先单独保存旧输出，再从空输出目录渲染。不要让多个任务写同一帧。

## 缓存与版本

启动器在子进程中强制设置 `MATCH_SHADER_CACHE_DIR`，启动时会打印实际路径。相对项目根目录的路径如下

```text
match_render\Match-W19-3d262793c\state\shader-cache
```

同版本可以复用此缓存。首次遇到新着色器时会花时间编译。编译器快照、临时文件、日志和用户配置也在该版本的 `state` 下。启动器不会改系统环境变量。升级请另建版本目录、配套修改启动器中的版本路径和桥接 DLL 校验值，并使用新版本自己的空缓存。版本与文件校验值见 `Match-W19-3d262793c\release.json`。
