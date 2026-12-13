# Rainbow Factory · Sugar Works

整曲动画 MV，1920 × 1080、30 fps。旋纹糖、彩虹滑道和云上城堡对应童话段，分色转盘、压机与阵列对应工厂段。歌词参与镜头排版，预览和导出共享 Canvas 渲染路径。

## 预览与导出

项目使用 Node.js、Playwright Core、Microsoft Edge 和 FFmpeg。安装依赖后运行 `npm run dev`，打开终端显示的网址。空格播放或暂停，左右键跳动时间，方括号切换镜头。网址可追加 `?t=27.18` 定位到第一段主歌。绘制使用本机 Cooper Black、Impact、Consolas 等字体。

```powershell
npm run sheet -- --times 5,17,23,29.7,32.9,38.9,46,72.4,85.3,90,100,163.2 --cols 3 --out out/sugar.jpg
npm run render -- --from 0 --to 229.974 --fps 30 --out out/rainbow_factory_sugar_works_v2.mp4
```

## 动画结构

- [镜头时间轴与擦除转场](src/sugar/edit.ts)：按秒定位镜头，方括号跳转也使用这份列表。
- [童话场景](src/sugar/candy.ts)：旋纹糖、云朵、滑道与城堡。
- [机械场景](src/sugar/plant.ts)：分色转盘、压机、隧道、阵列与信号曲线。
- [透视工厂](src/sugar/space.ts)：Three.js 透视相机投影到 Canvas，绘制桁架长廊、分色装置和输送线。
- [歌词编排](src/sugar/type.ts)：主歌单词分组、字形弹性与副歌字模、扫描、闸门。原始 [逐词时间](data/lyrics.json) 保持独立，部分起句和入场时间做了视觉偏移。
- [声音驱动](src/sugar/design.ts)：从 [节拍和起音](data/audio.json)、[低频包络](data/motion.json) 读取动画控制量；视频使用 [原曲](audio/rainbow.mp3) 的立体声音轨。
