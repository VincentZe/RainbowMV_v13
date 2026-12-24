// Planning only. The full edit samples from zero. Never round the duration
// of a cut independently or restart the frame clock at its decimal cue.
export const fps = 30, end = 233.25;
export const frameAt = t => Math.ceil(t*fps - 1e-7);
export const frames = Math.round(end*fps);
export const groups = {base:'原三场景', add:'建议新增', option:'可选', test:'Match 测试'};
const cut = (id, group, source, name, start, stop, still, note='') => ({
  id, group, source, name, start, stop, still, note,
  first:frameAt(start), last:frameAt(stop)-1, count:frameAt(stop)-frameAt(start)
});
// Source names are the modules that issue the WebGL calls. Some scenes
// enter through another set's matte before their own named edit starts.
export const shots = [
  cut('title','option','machineType.ts','片头机械字 FACTORY',15.479,17.7941,16.6,'仅机械字。彩色标题、残影与轴承内的弹弦由网页合成。'),
  cut('tower','add','sugar/towerLens.ts','长滚轴、放电与机械光圈',46.36,64.38,52.4,'先从轴承内露出。保留闪电、糖粉和纸雕云城的遮罩。'),
  cut('city','option','understage.ts','浮空城、地下工厂与仓门',71.931,87.7475,79.8,'可保留现有线框。若加入，开门时需要叠在仓库内景上。'),
  cut('hall','base','reactor/index.ts','反应堆前厅与歌词舱门',86.172,94.467,89.6,'门缝开始露出内景，包含第一组 RAINBOW FACTORY 机械字。'),
  cut('forge','base','forge/index.ts','锻造车间与变形字',94.467,112.244,108.4333,'从六色弦入场到徽章反光，含双牌碰撞和第二组机械字。'),
  cut('feed','add','pressLine.ts','印刷机进料与分色',112.244,115.428,113.5,'随后切到二维活塞，暂停出图至 116.182 秒。'),
  cut('inspection','add','pressLine.ts','印刷与质检平台',116.182,122.9,120.3,'纸面冲孔后保留前景，后方露出回收线。'),
  cut('reactor','base','reactor/index.ts','回收线、反应堆与旋涡',122.12,149.25,132.3333,'从纸面开孔到色块收成弦。含换料、下潜、开盖和旋涡。'),
  cut('arena','add','arena/index.ts','竞技场与仿星器',151.24,175.53,158.4,'从弦开始对位起预留。151.63 秒开始揭开，174.63 秒起与网页光束叠化。'),
  cut('optics','add','lithography/light.ts','光刻机、晶圆与裸片',186.44,205.732,191.5,'含冲向透镜的飞行、折返光路和晶圆扫描。'),
  cut('compute','base','compute/index.ts','芯片、服务器、机房与黑色神庙',205.732,221.36,213.5,'含穿出神庙和转白时的深色底图。白色城景与界面保留网页效果。')
];
export const tests = [
  cut('forge','test','forge/index.ts','锻造局部',107,112.2,108.4333),
  cut('reactor','test','reactor/index.ts','反应堆局部',127,135,132.3333),
  cut('compute','test','compute/index.ts','服务器局部',206,215,213.5)
];
export const plans = {
  test:tests, base:shots.filter(s=>s.group==='base'),
  industry:shots.filter(s=>s.group!=='option'), all:shots
};

export function summarize(selection) {
  const layers=new Uint8Array(frames);
  for(const {first,last} of selection)
    for(let f=first; f<=last; f++) layers[f]++;
  const unique=layers.reduce((n,k)=>n+Number(k>0),0);
  const plates=selection.reduce((n,s)=>n+s.count,0);
  const overlaps=[];
  for(let f=0;f<frames;f++){
    if(layers[f]<2) continue;
    const ids=selection.filter(s=>s.first<=f&&f<=s.last).map(s=>s.id);
    const prev=overlaps.at(-1);
    if(prev && prev.last===f-1 && prev.ids.join()===ids.join()) prev.last=f;
    else overlaps.push({ids,first:f,last:f});
  }
  return {unique,seconds:unique/fps,plates,extra:plates-unique,overlaps};
}

export function csv(selection){
  const rows=[['范围','场景','标识','源模块','入点秒','出点秒（不含）','首帧（从0计）','末帧（含）','底图帧数','帧率','备注'],
    ...selection.map(s=>[groups[s.group],s.name,s.id,s.source,s.start,s.stop,s.first,s.last,s.count,fps,s.note])];
  return '\ufeff'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
}
