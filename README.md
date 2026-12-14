# Rainbow Factory · Rush

全片约 3 分 50 秒。星星拖着彩虹冲进片名，穿过 FACTORY 的齿轮 O，拨响六根弦，给立体书上色。六号色带脱轨后，013 号样张缺色被退印。星星再拨同一组弦，图案却只剩轮廓。第二遍副歌只留一根红弦，尾奏中六色依次回到波形，样张通过复检。

画面为 1920 × 1080、30 fps，使用 Three.js / WebGL 2 渲染动态彩带、机械字和印刷机，Canvas 2D 绘制动态图形并合成，FFmpeg 封装音频。

## 视觉章节

| 时间 | 视觉系统 | 场景代码 |
| --- | --- | --- |
| 0:00–0:15.29 | 白线划开黑幕，六色端点亮起。0.97 秒推近，持续加速。六根弦从彩虹分离，弹开成环，细丝向外甩出，约 3.2 秒穿出首环。8.19 秒滚转压弯，星尘按相对速度拖影。13.27 秒再次抽弦，约 14.3 秒穿过末环，俯冲到片名。 | `spectrum` … `star-chase` |
| 0:15.29–0:17.79 | RAINBOW 炸开、六色残影回收，15.94 秒 FACTORY 机械字落位，穿过齿轮 O。 | `starburst` |
| 0:17.79–0:27.79 | 齿轮里的弦松开，星星拨出糖果、山丘和城堡。21.637 秒拉紧，22.022 秒放弦，彩虹、微缩气象城和糖果分层起立。回到书页正面，第一声 Now 落在拱桥下。 | `unwind` … `pop-up` |
| 0:27.79–0:35.82 | 天马在云间起伏，翅膀擦过镜头后切到背后跟拍。镜头掠过柱廊，天马越过云城神庙，彩虹拖尾甩出画面上沿。 | `tale` |
| 0:35.82–0:46.36 | 山墙上的星标旋开，彩虹分成六股卷进工厂。镜头穿过三层机械环，PEGASUS 和 DEVICE 上下分开，露出行进中的龙门架。跟随六路色线卷入滚筒。 | `device` … `drum` |
| 0:46.36–0:59.30 | 穿过三道轴承，沿六根弦滑入柱廊。八芒星放电，夹具逐拍锁住前五根弦。紫弦弹离轨道，54.50 秒起三连击将它拉回锁住。六色沿五段印刷长轴向上下点亮，再推入压合。上下压梁与 117 秒的印刷机共用 INK、KEY 标识和配色。 | `drum` … `die` |
| 0:59.30–1:04.69 | 冲压模开启，拉远露出电路和双层涡轮，再穿过糖果螺旋回到云城。 | `sugar-rotor` |
| 1:04.69–1:07.34 | 沿糖果螺旋钻进 Deeper 的 D，穿过六层彩纸，纸城从 Rainbow Philosophy 下方升起。 | `delve` |
| 1:07.34–1:10.82 | 镜头绕过云上神庙的两侧柱廊，彩虹从八柱主殿流下台阶。69.60 秒唱到 Mythology，红弦拉动山墙上的星标，城体回摆，波动沿六色瀑布传到下方，挂饰滞后甩动。 | `myth` … `city` |
| 1:10.82–1:27.75 | Floating City 起云层退开，镜头跟着词从神庙檐口滑向侧廊，沿承重梁下潜。双涡轮分接 GREAT 和 THINGS，拉远看整座悬城，再冲向 13 号仓门。门号翻成一对镜像问号，TO WHICH 从两边拉开。 | `city` … `stage-13` |
| 1:27.75–1:34.47 | 穿行两列色匣料架，歌词沿舱门接缝拆开。六色 RAINBOW 左右分离，橙色 FACTORY 上下退开，最后一道门在 COME TRUE 露出换料桥和环形格栅。镜头贴近 13 号色匣。 | `hall` |
| 1:34.47–1:52.35 | 沿六根彩虹弦进入锻造车间。轧辊压扁弦线，红黄蓝三条色带折成闪电。机械臂沿云边走线并灌白釉，夹具将两件对齐。013 号锤落下，徽章翻正，白釉反光接到印刷机。 | `fold` … `forge` |
| 1:52.35–1:58.39 | 滚筒咬合、六路分色、紫带脱轨、六号压头停机。两次落印形成 013 号缺色样张。 | `intake` … `letterpress` |
| 1:58.39–2:02.90 | 跟拍 013 号样张进入质检台。扫描停在第六格，读数亮出 05/06，退印章落下。冲刀沿缺色弧切开纸面，镜头穿孔进入卷轴机房。 | `inspection` |
| 2:02.90–2:07.73 | 六号卷轴反转，灰弦回弹。镜头跟着灰弦转弯，贴着另外五道色带穿过料架和龙门架，抬头露出 13 号换料桥。 | `return` … `colour-track` |
| 2:07.73–2:16.95 | 桥吊将 13 号色匣送往侧仓。镜头穿过格栅，从堆底仰看六个径向横罐。132.345 秒夹臂扣合，光脉冲上行。蓝色消失，升出对侧格栅，扫过采光井、控制室和料仓。锁环反转，三对盖板随双击分层退入栅格下方。 | `reactor` |
| 2:16.95–2:29.25 | 137.15 秒堆口完全显露，余下四色照亮大厅。绿色被旋涡抽走。穿过漏斗，六股色流落进方块阵列，掀起波浪。再拉高俯冲，色块排平收成弦。 | `vortex` … `shift` |
| 2:29.25–2:35.02 | 星形拨片打开竞技场，六根弦顺着仿星器的五瓣轨道翻转。六色光短暂绕场，拱廊逐层亮起。 | `dry-pluck` … `colosseum` |
| 2:35.02–2:41.54 | 沿弦穿过线圈，黄、橙、红依次消失。俯视场心计数盘归零，红线抽出，磁力线收成副歌图形。 | `stellarator` … `zero-field` |
| 2:41.54–3:06.44 | 灰阶副歌，最后一根红弦从字行之间穿过。 | `voice-1` … `voice-4` |
| 3:06.44–3:49.97 | 红弦回到叠环，按红至紫逐色回填，展开成波形。重印 013 号样张，复检后收回白线与片名。 | `rosette` … `sign-off` |

## 预览与导出

首次执行 `npm ci` 安装依赖，再执行 `npm run dev`，用支持 WebGL 2 的浏览器打开终端显示的网址。空格播放或暂停，左右键跳动时间，方括号切换镜头，H 隐藏控制栏。网址可追加 `?t=2.97` 查看彩虹圈、`?t=8.19` 查看转弯、`?t=16.65` 查看片名、`?t=35.82` 查看工程图转场、`?t=59.3` 查看涡轮、`?t=155.1` 查看立柱波阵入场、`?t=204.3` 查看复检。片名上排使用本机 Cooper Black 字体，缺失时会回退到替代字体。

离线导出需要本机 Edge、FFmpeg、`audio/rainbow.mp3` 和 `data/` 下的音频分析与歌词文件。`master` 使用 WebCodecs 编码 H.264；不支持时可把 `master` 改为 `video`，由 FFmpeg 编码。`--seg 1` 至 `--seg 4` 可按章节导出。

```powershell
node scripts/render.mjs master --from 0 --to 17 --fps 30 --out out/sprint_0-17.mp4
node scripts/render.mjs master --from 15 --to 30 --fps 30 --out out/strings_15-30.mp4
node scripts/render.mjs master --from 22 --to 28 --fps 30 --out out/doric_book_22-28.mp4
node scripts/render.mjs master --from 62 --to 77 --fps 30 --out out/doric_cloudsdale_62-77.mp4
node scripts/render.mjs master --from 70 --to 95 --fps 30 --out out/city_gates_70-95.mp4
node scripts/render.mjs master --from 92 --to 116 --fps 30 --out out/rainbow_forge_92-116.mp4
node scripts/render.mjs master --from 111 --to 126 --fps 30 --out out/derail_111-126.mp4
node scripts/render.mjs master --from 116 --to 130 --fps 30 --out out/rf013_return_116-130.mp4
node scripts/render.mjs master --from 125 --to 150 --fps 30 --out out/bank_125-150.mp4
node scripts/reactor-guide/export.mjs
node scripts/render.mjs master --from 148.6 --to 164.6 --fps 30 --out out/rf_stellarator_colosseum_148-164.mp4
node scripts/render.mjs stills --t 0.95,2.97,8.19,10.84,16.65,45.3,61.67,156.6 --out out/stills
node scripts/render.mjs sheet --from 0 --to 229.974 --n 36 --cols 4 --out out/rush_contact_sheet.jpg
node scripts/render.mjs master --fps 30 --out out/rainbow_factory_rush.mp4
node scripts/check-sync.mjs out/rainbow_factory_starflight.mp4 out/rainbow_factory_rush.mp4
```

节奏版沿用原曲。`src/rhythm.ts` 从 `data/audio.json` 读取底鼓、军鼓、踩镲起音，将每次击打转换为短促形变和累积位移。段落转折按乐句编排，童话与副歌大字按 `data/lyrics.json` 落位。`check-sync.mjs` 比较强底鼓附近与相邻帧的画面变化，供定位松散段落，不是音画质量评分。

首秒参考 `out/rainbow_factory_chase.mp4`，上一版 `out/rainbow_factory_starflight.mp4` 保留供对照。默认导出使用新片名，输出目录不纳入 Git。

从 Sugar Works V4（`b9d2198`）选用彩虹圈、产线、涡轮和立柱波阵。片头的圈改为沿相机轨迹布置的三维弧线，原 16–20 秒的涡轮移到冲压之后。`data/motion.json` 提供响度和瞬态，`data/score.json` 提供音级强度和重音，驱动六路色线与设备。相关实现：[工程图转场](src/sugar/transfer.ts) · [生产线](src/sugar/production.ts) · [涡轮](src/sugar/plant.ts)。

仓门外的工程图和厂内共用[入场轨迹和地板标高](src/reactor/approach.ts)。[八道内门及落字时间](src/reactor/gates.ts)按分离人声校准，门的位置固定在场景中。RF / 13 的各个镜头共用[换料桥和格栅](src/reactor/deck.ts)、[六罐、夹臂和线束](src/reactor/bank.ts)与[主机](src/reactor/works.ts)。[堆口、格栅半径和罐位](src/reactor/layout.ts)统一定义。[相机](src/reactor/index.ts) 按全片秒数采样，[灯光](src/reactor/light.ts)和[舱盖、旋涡与方块阵列](src/reactor/core.ts)共用鼓点。可用 `?t=87.51`、`?t=128.45`、`?t=130.02`、`?t=130.68`、`?t=132.345`、`?t=134.12`、`?t=137.62`、`?t=142.23` 检查关键机位。

[竞技场内圈](src/arena/colosseum.ts)有 40 个开间，[中、外圈](src/arena/galleries.ts)分别有 50 和 64 个开间。三圈拱廊逐层退台，内圈和中圈的[检修走道与管束](src/arena/catwalk.ts)按各自的柱位布置。追光从内圈传至外圈，挑篷在日蚀方向留出缺口。仿星器的[银色线圈、橙色固定架和彩虹弦](src/arena/field.ts)、[线束、分瓣半包外壳及回管](src/arena/vessel.ts)和[相机](src/arena/camera.ts)共用[五瓣轴线](src/arena/path.ts)。155.02–156.949 秒的 11 个底鼓对应连续 11 组线圈。[星形开场与线稿转场](src/arena/index.ts)按三维投影接到拨弦和副歌。可用 `?t=151.84`、`?t=152.37`、`?t=153.23`、`?t=154.77`、`?t=155.8`、`?t=158.85`、`?t=161.13` 检查。

[锻造车间](src/forge/index.ts)沿同一条横向轨道经过[三个工位](src/forge/mill.ts)。[徽章轮廓、弯折和上釉](src/forge/emblem.ts)以参考图的像素坐标建模。[副歌落字](src/forge/lettering.ts)随轧辊、模盘和夹具移动。用 `?t=97.95`、`?t=103.98`、`?t=111.4`、`?t=111.98` 检查折弯、上釉、落锤和出厂。

画幅固定 16:9，浏览器按单次采样预览。离线导出对追逐段使用五次帧内采样，端点星星单独合成。锻造车间的快速移镜采用七次帧内采样。

拨弦和回声共用 [弦线与波形](src/strings.ts)，[立体书](src/popUp.ts) 的每张纸片绕自己的折痕旋转。[气象城](src/cloudsdale.ts) 的七层剪纸共用于立体书、[绕城镜头](src/paperCity.ts) 和舞台布景。绕城时额外展开两面侧廊，提线末端跟随主殿屋脊星标的三维投影。[逐色丢失与回填](src/colourLoss.ts) 在镜头合成后按色相处理，`off` 和 `on` 以红、橙、黄、绿、蓝、紫为索引，最后一根红弦在这道处理之后绘制。

片头：[空间轨迹、惯性细线与彩虹着色](src/starFlight.ts) · [抽弦成环](src/flightCoils.ts) · [分层星尘与相对速度拖影](src/starfield.ts) · [片名字效与转场](src/overture.ts) · [FACTORY 机械模型](src/machineType.ts)

核心文件：[时间轴](src/scenes.ts) · [合成](src/frame.ts) · [运镜与转场](src/motion.ts) · [印刷机](src/pressLine.ts) · [样张](src/registration.ts) · [质检与冲孔](src/return/inspection.ts) · [穿孔镜头](src/return/path.ts) · [卷轴与色轨](src/return/reels.ts) · [图形与分色](src/spectrum.ts) · [童话](src/storybook.ts) · [舞台](src/understage.ts) · [工厂](src/scenes3.ts) · [动态排版](src/kinetic.ts) · [尾声](src/coda.ts)
