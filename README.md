# Rainbow Factory · Signal Bloom / pdoom opening study

这版 MV 先用 0:00-1:27.75 的试片验证 pdoom-video 式的视觉方向：骨白工程纸、黑色印刷线、橙色单点信号、严格的网格与节拍切镜。原始 Rainbow Factory 镜头仍保留在 `scenes2.ts` / `scenes3.ts` 中，作为后续扩展和对照参考。

画面为 1920 × 1080、30 fps，使用浏览器 Canvas 逐帧绘制，并用 FFmpeg 封装音频。

## 视觉章节

| 时间 | 视觉系统 | 场景代码 |
| --- | --- | --- |
| 0:00–0:27.79 | pdoom 风格的构造纸、光谱分离板、工厂控制蓝图与标题锁定。 | `open-pdoom` / `plate-pdoom` / `blueprint-pdoom` / `title-pdoom` |
| 0:27.79–0:44.70 | 第一段人声的手册页、配方图与过载设备。 | `verse-pdoom` / `drop-pdoom` |
| 0:44.70–1:27.75 | 排序线、光谱读数、夜班信号、哲学图表与检修门。 | `line-pdoom` … `door-pdoom` |
| 1:27.75–2:41.54 | 两次副歌的巨大标题与径向光束，中间插入余像和液态彩带。 | `chorus-1` / `afterimage` / `liquid` / `chorus-2` |
| 2:41.54–3:49.97 | 晨光洗掉噪点，颜色退成七条水平线，最终溶解成单一信号。 | `wash` / `dissolve` |

## 预览与导出

在本目录执行 `npm run dev`，打开终端显示的网址。空格播放或暂停，左右键跳动时间，方括号切换镜头；网址可追加 `?t=10` 定位到试片中的光谱分离段。

```powershell
node scripts/render.mjs stills --t 1.2,4.0,8.6,15.8,22.2,25.6 --out out/pdoom_opening_stills
node scripts/render.mjs sheet --from 0 --to 27.7875 --n 24 --out out/pdoom_opening_sheet.jpg
node scripts/render.mjs video --from 0 --to 27.7875 --fps 30 --out out/rainbow_factory_pdoom_opening.mp4
```

核心文件：[时间轴](src/film.ts) · [Signal Bloom 主渲染器](src/signal-bloom.ts) · [歌词动效](src/lyrics.ts) · [原曲](audio/rainbow.mp3)
