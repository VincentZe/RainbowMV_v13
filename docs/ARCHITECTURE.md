# Rainbow Factory · 时间线与实现

[返回首页](../README.md) · [渲染地图](RENDER_MAP.md)

全片 3 分 53.25 秒。星星拖着彩虹冲进片名，穿过 FACTORY 的齿轮 O，拨响六根弦，给立体书上色。六号色带脱轨后，013 号样张缺色被退印。星星再次拨弦，六根弦扭入仿星器。第二遍副歌从一根红弦开始，镜头再次进入仿星器时六色依次恢复，汇成光束。彩虹激活透镜，经过五次反射落在晶圆上。晶圆上的彩色反光掠过裸片。镜头跟着其中一颗芯片，看它装入服务器，接着退出机房，回到浮空城。穿过云层后，小马在 Claudsdale 的输入框上方留下一道彩虹。

画面为 1920 × 1080、30 fps，使用 Three.js / WebGL 2 渲染动态彩带、机械字和印刷机，Canvas 2D 绘制动态图形并合成，FFmpeg 封装音频。

## 视觉章节

| 时间 | 视觉系统 | 场景代码 |
| --- | --- | --- |
| 0:00–0:15.29 | 白线划开黑幕，六色端点亮起。0.97 秒推近，持续加速。六根弦从彩虹分离，弹开成环，细丝向外甩出，约 3.2 秒穿出首环。8.19 秒滚转压弯，星尘按相对速度拖影。13.27 秒再次抽弦，约 14.3 秒穿过末环，俯冲到片名。 | `spectrum` … `star-chase` |
| 0:15.29–0:17.79 | RAINBOW 炸开、六色残影回收，15.94 秒 FACTORY 机械字落位，穿过齿轮 O。 | `starburst` |
| 0:17.79–0:27.79 | 齿轮里的弦松开，星星拨出糖果、山丘和城堡。21.637 秒拉紧，22.022 秒放弦，彩虹与三维神庙分层起立，四朵小云先后垂下彩虹瀑布。回到书页正面，第一声 Now 落在拱桥下。 | `unwind` … `pop-up` |
| 0:27.79–0:35.82 | 天马在云间起伏，翅膀擦过镜头后切到背后跟拍。镜头掠过柱廊，天马越过云城神庙，彩虹拖尾甩出画面上沿。 | `tale` |
| 0:35.82–0:46.36 | 山墙上的星标旋开，彩虹分成六股卷进工厂。镜头穿过三层机械环，PEGASUS 和 DEVICE 上下分开，露出行进中的龙门架。跟随六路色线卷入滚筒。 | `device` … `drum` |
| 0:46.36–0:59.30 | 穿过三道轴承，沿六根弦滑入柱廊。八芒星放电，夹具逐拍锁住前五根弦。紫弦弹离轨道，54.50 秒起三连击将它拉回锁住。六色沿五段印刷长轴向上下点亮，再推入压合。上下压梁与 117 秒的印刷机共用 INK、KEY 标识和配色。 | `drum` … `die` |
| 0:59.30–1:04.69 | 冲压模开启，沿两侧供料轨拉远，露出立体机械光圈。镜头穿过糖果螺旋，旋转的糖粉和碎星散开，露出纸雕云城。 | `sugar-rotor` |
| 1:04.69–1:07.34 | 沿糖果螺旋钻进 Deeper 的 D，穿过六层彩纸，纸城从 Rainbow Philosophy 下方升起。 | `delve` |
| 1:07.34–1:10.82 | 镜头绕过云上神庙的两侧柱廊，彩虹从八柱主殿流下台阶。69.60 秒唱到 Mythology，红弦拉动山墙上的星标，城体回摆，波动沿六色瀑布传到下方，挂饰滞后甩动。 | `myth` … `city` |
| 1:10.82–1:27.75 | Floating City 起云层退开，镜头跟着词从神庙檐口滑向侧廊，沿承重梁下潜。双涡轮分接 GREAT 和 THINGS，拉远看整座悬城，再冲向 13 号仓门。门号翻成一对镜像问号，TO WHICH 从两边拉开。 | `city` … `stage-13` |
| 1:27.75–1:34.47 | 穿行两列色匣料架，歌词沿舱门接缝拆开。六色 RAINBOW 左右分离，橙色 FACTORY 上下退开，最后一道门在 COME TRUE 露出换料桥和环形格栅。镜头贴近 13 号色匣。 | `hall` |
| 1:34.47–1:52.35 | 沿六根彩虹弦进入锻造车间。轧辊压扁弦线，红黄蓝三条色带折成闪电。模盘分度定位，机械臂沿云边走线并灌白釉，双导轨夹具将两件对齐。013 号锤落下，徽章翻正，白釉反光接到印刷机。 | `fold` … `forge` |
| 1:52.35–1:58.39 | 滚筒咬合、六路分色、紫带脱轨、六号压头停机。两次落印形成 013 号缺色样张。 | `intake` … `letterpress` |
| 1:58.39–2:02.90 | 跟拍 013 号样张进入质检台。扫描停在第六格，读数亮出 05/06，退印章落下。冲刀沿缺色弧切开纸面，镜头穿孔进入卷轴机房。 | `inspection` |
| 2:02.90–2:07.73 | 六号卷轴反转，灰弦回弹。镜头跟着灰弦转弯，贴着另外五道色带穿过料架和龙门架，抬头露出 13 号换料桥。 | `return` … `colour-track` |
| 2:07.73–2:16.95 | 桥吊将 13 号色匣送往侧仓。镜头穿过格栅，从堆底仰看六个径向横罐。132.345 秒夹臂扣合，光脉冲上行。蓝色消失，镜头保持平视堆芯，绕到对侧穿出格栅，再俯看锁环。锁环反转，三对盖板随双击分层退入栅格下方。 | `reactor` |
| 2:16.95–2:29.25 | 137.15 秒堆口完全显露，余下四色照亮大厅。绿色被旋涡抽走。穿过漏斗，六股色流落进方块阵列，掀起波浪。再拉高俯冲，色块排平收成弦。 | `vortex` … `shift` |
| 2:29.25–2:35.02 | 星形拨片沿六根弦往返。镜头贴近波峰转入五瓣轨道，六色短暂回填。星星继续沿弦跳跃，依次拨去紫、蓝两色。 | `dry-pluck` … `colosseum` |
| 2:35.02–2:41.54 | 沿弦穿过线圈，星星再拨去绿、黄、橙、红。镜头沿切线甩出，露出竞技场。俯视场心计数盘归零，红弦中点在 160.00 和 160.40 秒两次弹起，形成心电图尖峰，每次都回弹并向两端传波，计数盘随三次底鼓抬升。 | `stellarator` … `zero-field` |
| 2:41.54–2:47.74 | 镜头从计数盘顶面翻到侧面，三层字辊转出第一句歌词，红弦沿辊间凹槽滑动。 | `voice-1` |
| 2:47.74–2:54.01 | 跟随红弦俯冲回线圈并逐渐加速。立体字牌沿轨道分列在彩虹两侧，六根弦由红至紫逐根复色。 | `voice-2` |
| 2:54.01–3:06.44 | 彩虹从 FACTORY 字缝向镜头投出光柱，六道光在 178 秒达到全速。镜头转到侧面，光束沿水平方向冲散最后一组字。 | `voice-3` … `voice-4` |
| 3:06.44–3:13.84 | 星星随彩虹端点掠过导轨，撞击透镜时镜头急停。机械夹爪收紧再放行。镜头斜向后撤，五面折返镜依次亮起，彩虹穿过物镜落到晶圆上。 | `optics` |
| 3:13.84–3:21.51 | 掩模台和晶圆台反向扫描。沿晶圆表面看密集鼓点驱动短行程曝光。 | `exposure` |
| 3:21.51–3:25.73 | 载台移出物镜，弯曲的彩色反光扫过晶圆。镜头从俯拍推近至中央裸片。 | `wafer` |
| 3:25.73–3:29.21 | 裸片脱离晶圆，依次装上基板、存储器和金属框。四颗芯片落在深蓝电路板上，液冷板盖合，彩虹线束随横梁落座。 | `chip-package` … `server` |
| 3:29.21–3:35.34 | 装配台分开，机柜沿中轴靠近，上下两组服务器依次收回。中央托盘沿导轨入柜，机柜转向后滑入右排，通道两侧的指示灯依次点亮。 | `rack` … `data-hall` |
| 3:35.34–3:39.04 | 镜头沿机房中轴后退，穿过神庙内殿与正门。两扇门合成星纹，镜头越过柱廊露出浮空城。 | `service-deck` |
| 3:39.04–3:44.00 | 反向扫描恢复白色神庙，镜头下移，穿过四层云海。 | `homecoming` … `cloud-layer` |
| 3:44.00–3:53.25 | 星星点亮逐格变色的字符彩虹。小马水平飞过输入框，悬停在右上角。音乐结束后光标再闪三次。 | `claudsdale` |

## 网页版导出与场景实现


首次执行 `npm ci` 安装依赖，再执行 `npm run dev`，用支持 WebGL 2 的浏览器打开终端显示的网址。点击画面或按空格播放、暂停。点击扬声器调节音量或静音，上下键每次调整 5%，左右键跳动时间，方括号切换镜头，H 隐藏控制栏。网址可追加 `?t=2.97` 查看彩虹圈、`?t=8.19` 查看转弯、`?t=16.65` 查看片名、`?t=35.82` 查看工程图转场、`?t=59.3` 查看机械光圈、`?t=63.93` 查看糖粉过渡、`?t=155.1` 查看立柱波阵入场、`?t=185.8` 查看光束入场、`?t=187.1` 查看星星冲刺、`?t=187.83` 查看撞镜、`?t=192.28` 查看折返光路、`?t=198.7` 查看曝光、`?t=204.4` 查看晶圆反光、`?t=205.58` 查看裸片封装、`?t=207.1` 查看板卡装配、`?t=209.2` 查看彩虹线束、`?t=211` 查看入柜、`?t=213.5` 查看机柜转向、`?t=215.8` 查看神庙出口、`?t=219.7` 查看神庙变色、`?t=224` 查看片尾界面。片名上排使用本机 Cooper Black 字体，缺失时会回退到替代字体。

离线导出需要本机 Edge、FFmpeg、`assets/audio/rainbow.mp3` 和 `assets/data/` 下的音频分析与歌词文件。`master` 使用 WebCodecs 编码 H.264；不支持时可把 `master` 改为 `video`，由 FFmpeg 编码。`--seg 1` 至 `--seg 4` 可按章节导出。

```powershell
node scripts/render.mjs master --from 0 --to 17 --fps 30 --out out/shots/SH010_title/previews/sprint_0-17.mp4
node scripts/render.mjs master --from 15 --to 30 --fps 30 --out out/previews/city/strings_15-30.mp4
node scripts/render.mjs master --from 22 --to 28 --fps 30 --out out/previews/city/doric_book_22-28.mp4
node scripts/render.mjs master --from 62 --to 77 --fps 30 --out out/previews/city/doric_cloudsdale_62-77.mp4
node scripts/render.mjs master --from 70 --to 95 --fps 30 --out out/previews/city/city_gates_70-95.mp4
node scripts/render.mjs master --from 92 --to 116 --fps 30 --out out/shots/SH040_forge/previews/rainbow_forge_92-116.mp4
node scripts/render.mjs master --from 111 --to 126 --fps 30 --out out/shots/SH040_forge/previews/derail_111-126.mp4
node scripts/render.mjs master --from 116 --to 130 --fps 30 --out out/shots/SH060_inspection/previews/rf013_return_116-130.mp4
node scripts/render.mjs master --from 125 --to 150 --fps 30 --out out/shots/SH070_reactor/previews/bank_125-150.mp4
node scripts/reactor-guide/export.mjs
node scripts/render.mjs master --from 148.6 --to 164.6 --fps 30 --out out/shots/SH080_arena/previews/rf_stellarator_colosseum_148-164.mp4
node scripts/render.mjs stills --t 0.95,2.97,8.19,10.84,16.65,45.3,61.67,156.6 --out out/tests/stills/current
node scripts/render.mjs sheet --from 0 --to 233.25 --n 36 --cols 4 --out out/qc/rush_contact_sheet.jpg
node scripts/render.mjs master --fps 30 --out out/previews/rainbow_factory_rush.mp4
node scripts/check-sync.mjs out/previews/edits/rainbow_factory_starflight.mp4 out/previews/rainbow_factory_rush.mp4
```

节奏版沿用原曲。`src/rhythm.ts` 从 `assets/data/audio.json` 读取底鼓、军鼓、踩镲起音，将每次击打转换为短促形变和累积位移。段落转折按乐句编排，童话与副歌大字按 `assets/data/lyrics.json` 落位。`check-sync.mjs` 比较强底鼓附近与相邻帧的画面变化，供定位松散段落，不是音画质量评分。

首秒参考 `out/previews/edits/rainbow_factory_chase.mp4`，上一版 `out/previews/edits/rainbow_factory_starflight.mp4` 保留供对照。默认导出使用新片名，输出目录不纳入 Git。

从 Sugar Works V4（`b9d2198`）选用彩虹圈、产线、涡轮和立柱波阵。片头的圈改为沿相机轨迹布置的三维弧线，原 16–20 秒的涡轮移到冲压之后，重建成与冲压机共用供料轨的三维光圈。`assets/data/motion.json` 提供响度和瞬态，`assets/data/score.json` 提供音级强度和重音，驱动六路色线与设备。相关实现：[工程图转场](../src/sugar/transfer.ts) · [生产线](../src/sugar/production.ts) · [机械光圈](../src/sugar/diaphragm.ts) · [糖果螺旋](../src/sugar/candy.ts)。

仓门外的工程图和厂内共用[入场轨迹和地板标高](../src/reactor/approach.ts)。[八道内门及落字时间](../src/reactor/gates.ts)按分离人声校准，门的位置固定在场景中。RF / 13 的各个镜头共用[换料桥和格栅](../src/reactor/deck.ts)、[六罐、夹臂和线束](../src/reactor/bank.ts)与[主机](../src/reactor/works.ts)。[堆口、格栅半径和罐位](../src/reactor/layout.ts)统一定义。[相机](../src/reactor/index.ts) 按全片秒数采样，[灯光](../src/reactor/light.ts)和[舱盖、旋涡与方块阵列](../src/reactor/core.ts)共用鼓点。可用 `?t=87.51`、`?t=128.45`、`?t=130.02`、`?t=130.68`、`?t=132.345`、`?t=134.12`、`?t=137.62`、`?t=142.23` 检查关键机位。

[竞技场内圈](../src/arena/colosseum.ts)有 40 个开间，[中、外圈](../src/arena/galleries.ts)分别有 50 和 64 个开间。三圈拱廊逐层退台，内圈和中圈的[检修走道与管束](../src/arena/catwalk.ts)按各自的柱位布置。[门洞深处的线条和栏杆](../src/arena/passage.ts)分布在不同半径上。追光沿门槛和分叉的线缆传播，挑篷在日蚀方向留出缺口。仿星器的[银色线圈、橙色固定架和彩虹弦](../src/arena/field.ts)、[线束、分瓣半包外壳及回管](../src/arena/vessel.ts)和[相机](../src/arena/camera.ts)共用[五瓣轴线](../src/arena/path.ts)。155.02–156.949 秒的 11 个底鼓对应连续 11 组线圈。[回声段拨弦](../src/arena/reprise.ts)按原曲时间触发 15 次，最后五次触弦沿环轨双向传波，邻弦逐根延迟 32 毫秒。[转场](../src/arena/index.ts)投影和三维弦线共用同一组径向、竖向位移，这五次振动在 154.95 秒前衰减完毕。从 151.93 秒开始，[星形拨片](../src/arena/pick.ts)沿三维轨道继续跳跃，按吉他分轨的转折音和收尾重拍安排 25 次触弦。152.53、153.87、155.40、155.80、156.57、158.47 秒的六次主拨逐色退去，其余 19 次轻触只带动弦的振动。最后星星落在红线中点，随两次鼓击上下弹动。

[跟随粒子与散线](../src/arena/wake.ts)按相机行程采样。[场心字辊](../src/arena/register.ts)和[隧道字牌](../src/arena/iris.ts)共用[副歌人声时间](../src/arena/vocal.ts)。四次 IN 对应全片 162.68、168.83、174.98、181.13 秒，首个 WHERE 在 165.55 秒。168 秒起逐色恢复，174.63 秒起[直线光束](../src/arena/beam.ts)沿原三维弦的投影展开。175.96 秒 FACTORY 正面入画，字面转暗。[逆光着色器](../src/arena/runoff.ts)在同一条彩虹上沿光线采样字形，六条色带展开时从字缝透出光柱，随镜头转向收拢。177.09 秒开始转向，178 秒达到全速。178.58 秒从斜侧看到 FEARS 紧贴彩虹，随后镜头在 180.94 秒转入侧视。[六色色带](../src/arena/ribbon.ts)与[歌词网格](../src/arena/pressure.ts)共用三维轨道和透视相机。上下两行分别沿红、紫两侧翻起，字缘顺着光流撕裂，[前景光丝与碎片](../src/arena/abrasion.ts)沿接触处的切线飞过笔画。管道逐圈转换为线框，约 184 秒隐去。六次[黑白红闪帧](../src/arena/impact.ts)落在 179.217、179.999、180.753、183.072、185.187 和 186.337 秒，红底负片伴随画面前冲和沿光束方向的错位。前五次各约 134 毫秒，最后一次到 186.44 秒入舱时结束。可用 `?t=151.93`、`?t=152.37`、`?t=156.96`、`?t=162.76`、`?t=165.64`、`?t=168.93`、`?t=173.84`、`?t=176.76`、`?t=178.58`、`?t=179.22`、`?t=186.38` 检查。

[锻造车间](../src/forge/index.ts)沿同一条横向轨道经过[三个工位](../src/forge/mill.ts)。每个机位分别记录到达与释放时刻，快速进给后短暂停靠，压合时镜头随冲击回弹。[徽章轮廓、弯折和上釉](../src/forge/emblem.ts)以参考图的像素坐标建模。[副歌落字](../src/forge/lettering.ts)随轧辊转动，两组弧形字各由十二片扇片沿模盘外圈翻下。[送字臂](../src/forge/typeRig.ts)用两段定长连杆把字牌送到镜头前。折弯工位保留逐字翻片。WHERE、SOUL 和 AND 由[机械笔画](../src/forge/glyphParts.ts)沿[分层滑座](../src/forge/transform.ts)依次展开。SOUL 的方形 O 用两组直角夹爪合拢。可从 `?t=97.05`、`?t=98.55`、`?t=104.83`、`?t=108.02` 查看。104.556 秒起，部分歌词在上釉、压合夹具和锤头的[四排翻板与点阵屏](../src/forge/flip.ts)上换词。灯点固定在翻板上，屏幕共 28 行。左右字牌在 104.654 和 105.153 秒分别撞停，106.209 秒 COME 和 TRUE 合拢，镜头沿撞击方向回震。可从 `?t=96.8`、`?t=101.3`、`?t=104.35`、`?t=109.35` 检查这几处动作。用 `?t=97.95`、`?t=103.98`、`?t=111.4`、`?t=111.98` 检查折弯、上釉、落锤和出厂。

[光刻机](../src/lithography/index.ts)与[锻造夹具](../src/forge/drives.ts)复用[倒角、套筒和线束](../src/studio/machining.ts)。[镜组](../src/lithography/optics.ts)与[光束](../src/lithography/light.ts)共用[光路](../src/lithography/path.ts)。186.44 秒最后一次闪帧结束，星星随彩虹从右向左冲入镜组。飞行距离为 420 个场景单位，长廊两侧的支架向透镜方向逐渐加密。相机贴着光束端点掠过导轨，视角拉宽到 90°，星星始终位于六色交汇处。跟拍相机横移，星星被拉到画面右侧，187.61 秒开始向左弹出。187.83 秒随吉他长音撞上透镜，镜头急停并保持到 188.16 秒。只有首次撞击会从接触点激起一道激波，扫过镜框和彩虹时产生短暂的折射和色散。188.44 秒光束穿透。五面镜子在 189.22、189.976、190.744、191.511、192.283 秒的鼓点上依次激活，每次镜间传递约 0.09 秒。光束在掩模处等待，193.835 秒抵达晶圆。189.22 至 193.259 秒，镜头沿[机舱](../src/lithography/chamber.ts)斜向推进，焦点从近处镜座移向后排镜组。[金属反光](../src/lithography/reflections.ts)随各段光束的实际长度变化。用 `?t=188.9` 预览机舱视角，`?t=188.9&optics=side` 对比同一光路的连续侧视镜头。每条色束按镜面和机架深度裁切，六个光点沿光束前端移动，在落点产生局部散射。[载台](../src/lithography/stage.ts)按鼓点换向，201.508 秒结束曝光，载台离开物镜。晶圆和裸片共用[电路纹理与反光着色器](../src/lithography/silicon.ts)。光场固定在物镜与检测台的空间位置，电路纹理随硅片移动。六道光束在晶圆上的倒影按视角、光束长度与表面粗糙度计算。

[RF S03 字模](../assets/models/rf-s03-studio.glb)在加载时按[连通零件](../src/studio/studioDies.ts)分组，两个场景共用网格和材质，分别驱动[机械关节](../src/studio/studioType.ts)。89.312 秒 RAINBOW 的 N 在左右门闩之间接合，89.933 秒 FACTORY 从中央向两侧展开，O 的六片外壳围绕轮毂旋紧。108.215 秒右侧冲压板从 Y 向 F 依次扣紧，左侧保留点阵 RAINBOW。预览起点为 `?t=88.82` 和 `?t=107.63`。

205.732 秒从晶圆切到[芯片封装](../src/compute/package.ts)，对齐裸片尺寸、俯拍角度和视场角。在[装配镜头](../src/compute/index.ts)里，镜头沿同一台[服务器](../src/compute/tray.ts)后移，209.205 秒锁紧横梁。两束光纤从前排接口汇入中央分配器，光脉冲沿四条支路跑向芯片。装配台让开下层托盘，212.258 秒中央托盘沿导轨入柜。[机房](../src/compute/hall.ts)中间的机柜带着托盘旋转入列。镜头沿[机房地面导线](../src/compute/works.ts)退出 72 秒[黑色神庙](../src/sugar/acropolis.ts)的主殿正门，再经[反向扫描与穿云](../src/scenes/coda.ts)进入 [Claudsdale 片尾画面](../src/scenes/workspace.ts)。

网页预览在 227.39 秒后暂停或播完时，点击 **Claudsdale Bolt 5.5 high** 可以看到 Dew、Bolt、Surge、Halo 四档彩蛋。播放与导出时菜单始终收起。

画幅固定 16:9，浏览器按单次采样预览。离线导出对追逐段使用五次帧内采样，端点星星单独合成。锻造车间的快速移镜采用七次帧内采样。

[开场拨弦](../src/scenes/strings.ts)接到[立体书](../src/popUp.ts)，书页上的[神庙](../src/scenes/temple.ts)与后续飞掠镜头共用模型。两侧的[彩虹瀑布](../src/effects/spillCloud.ts)从云朵边缘落下。[气象城](../src/scenes/cloudsdale.ts) 的七层剪纸共用于立体书、[绕城镜头](../src/paperCity.ts) 和舞台布景。绕城时额外展开两面侧廊，提线末端跟随主殿屋脊星标的三维投影。[逐色丢失与回填](../src/colourLoss.ts) 在镜头合成后按色相处理，`off` 和 `on` 以红、橙、黄、绿、蓝、紫为索引，最后一根红弦在这道处理之后绘制。

片头：[空间轨迹、惯性细线与彩虹着色](../src/starFlight.ts) · [抽弦成环](../src/scenes/flightCoils.ts) · [分层星尘与相对速度拖影](../src/effects/starfield.ts) · [片名字效与转场](../src/overture.ts) · [FACTORY 机械模型](../src/machineType.ts)

核心文件：[时间轴](../src/scenes/scenes.ts) · [合成](../src/frame.ts) · [运镜与转场](../src/core/motion.ts) · [印刷机](../src/pressLine.ts) · [样张](../src/core/registration.ts) · [质检与冲孔](../src/return/inspection.ts) · [穿孔镜头](../src/return/path.ts) · [卷轴与色轨](../src/return/reels.ts) · [图形与分色](../src/spectrum.ts) · [童话](../src/scenes/storybook.ts) · [舞台](../src/understage.ts) · [工厂](../src/scenes/scenes3.ts) · [动态排版](../src/core/kinetic.ts) · [尾声](../src/scenes/coda.ts)
