import {shots,summarize,fps} from '../match/ranges.js';
const $=id=>document.getElementById(id);
const root='/out/cycles/';
// Discover only the filenames. Fetch the running log afresh, without loading it as a module.
const runs=Object.keys(import.meta.glob('/out/cycles/storm/logs/*-render.log'))
  .sort().map(path=>path.slice(root.length));
const hasPickup=Object.keys(import.meta.glob('/out/cycles/storm/logs/discharge-check.json')).length>0;
const hasRods=Object.keys(import.meta.glob('/out/cycles/storm/logs/ignition-check.json')).length>0;
const current=runs.length>0&&!new URLSearchParams(location.search).has('previous');
const names={
  title:'片头机械字 FACTORY',tower:'长滚轴、放电与机械光圈',forge:'锻造车间 · 机械字入场',
  inspection:'印刷机与明信片质检',reactor:'反应堆与六罐供能',arena:'仿星器 · 第二次俯冲',
  optics:'晶圆与反射',compute:'芯片、机房与神庙',storm:'烟雾漩涡',
  discharge:'补帧 · 六罐电弧与主彩虹',ignition:'补帧 · 燃料棒螺旋升起'
};
if(runs.length){
  $('switch').hidden=false;
  $('switch').textContent=current?'上一版进度':'本轮队列';
  $('switch').href=current?'./progress.html?previous':'./progress.html';
  $('heading').textContent=current?'本轮渲染队列':'上一版底图';
}
const logNames=['title','hi','feed','tr','forge2','vortex','arena2','optics2','compute2'];
const queue={arena:'外场线缆',optics:'照明调整',compute:'水冷模组'};
const pretty=f=>String(f).padStart(5,'0');
const cached=new Map();
const previewFolder='storm/previews/';
const previewLogs=Object.keys(import.meta.glob('/out/cycles/storm/logs/compose-*.stdout'))
  .map(path=>path.slice(root.length));
async function previewProgress(){
  const logs=(await Promise.all(previewLogs.map(p=>read(p,'text')))).filter(Boolean);
  const log=logs.sort((a,b)=>b.date-a.date)[0];
  if(!log||elapsed(log.date)>120000)return;
  const latest=[...log.value.matchAll(/^(COMPOSITE|WROTE|PUBLISHED) (.*)$/gm)].at(-1);
  if(latest?.[1]!=='COMPOSITE')return;
  const [start,last,f]=latest[2].split(' ').map(Number);
  return {start,last,f};
}
const movieUrl=c=>root+previewFolder+encodeURIComponent(c.file)+'?v='+encodeURIComponent(c.version);
function linkFor(clip,label,frame=0){
  const link=document.createElement('a');
  link.href=movieUrl(clip)+(frame?'#t='+(frame/fps).toFixed(3):'');
  link.target='_blank';
  link.rel='noopener';
  link.textContent=label+' ↗';
  return link;
}
function showClips(clips){
  $('gradeProof').hidden=!clips.some(c=>c.graded);
  $('movieFolder').textContent='storm/previews/';
  $('previews').hidden=!clips.length;
  $('links').replaceChildren(...[...clips].sort((a,b)=>a.first-b.first).map(c=>{
    const link=linkFor(c,c.title);
    const range=document.createElement('small');
    range.textContent=(c.first/fps).toFixed(2)+' – '+((c.last+1)/fps).toFixed(2)+' s';
    link.append(range);
    return link;
  }));
}
const elapsed=date=>Date.now()-date;
async function read(part,type){
  const headers={};
  const prev=cached.get(part);
  if(prev?.etag)headers['If-None-Match']=prev.etag;
  const r=await fetch(root+part,{cache:'no-store',headers});
  if(r.status===304)return prev;
  if(!r.ok||(type!=='text'&&!r.headers.get('content-type')?.includes(type)))return null;
  const data={etag:r.headers.get('etag'),date:Date.parse(r.headers.get('last-modified')),part,
    value:type==='json'?await r.json():await r.text()};
  cached.set(part,data);
  return data;
}
async function previousQueue(){
  const cuts=shots.filter(s=>s.id!=='city');
  const [report,index,...logs]=await Promise.all([read('qc/report.json','json'),read('qc/review.json','json'),
    ...logNames.map(x=>read('render_'+x+'.log','text/plain'))]);
  const data=Object.fromEntries(cuts.map(x=>[x.id,new Map()]));
  let latest;
  for(const log of logs.filter(Boolean).sort((a,b)=>a.date-b.date)){
    for(const m of log.value.matchAll(/^PLATE (\w+) (\d+) [\d.]+ ([\d.]+)s \d+/gm)){
      const [,id,f,seconds]=m;
      if(!data[id])continue;
      if(id==='reactor'&&log.part.endsWith('_tr.log')&&Number(f)>=4033)continue;
      latest={id,f:+f,seconds:+seconds,log};
      data[id].set(+f,latest);
    }
  }
  const recent=latest&&elapsed(latest.log.date)<120000;
  return {cuts,report,index,data,latest,active:recent?latest.id:null};
}

async function stormQueue(){
  const [index,composing]=await Promise.all([read(previewFolder+'clips.json','json'),previewProgress()]);
  const logs=await Promise.all(runs.map(path=>read(path,'text/plain')));
  const log=logs.at(-1);
  const base=Object.keys(names).filter(id=>id!=='discharge'&&id!=='ignition');
  const order=logs.map(x=>x.value.match(/^QUEUE (.+)$/m)?.[1].split(' -> '))
    .reverse().find(ids=>ids&&base.every(id=>ids.includes(id)))??base;
  if(hasPickup&&!order.includes('discharge'))order.push('discharge');
  if(hasRods&&!order.includes('ignition'))order.push('ignition');
  const cuts=await Promise.all(order.map(async id=>{
    const {first,last,frames}= (await read('storm/logs/'+id+'-check.json','json')).value;
    return {id,name:names[id],first,last,count:frames};
  }));
  const data=Object.fromEntries(cuts.map(c=>[c.id,new Map()]));
  const pass={};
  let latest;
  for(const run of logs){
    // A pickup can withdraw previously completed frames while retaining the rest.
    for(const [,id,f] of run.value.matchAll(/^REQUEUE (\w+) (\d+)$/gm)){
      data[id]?.delete(+f);
      pass[id]=run.part;
    }
    // DONE is printed only after the validated PNG has replaced the temporary file.
    for(const [,id,f,seconds] of run.value.matchAll(/^DONE (\w+) (\d+) ([\d.]+)$/gm)){
      if(!data[id])continue;
      latest={id,f:+f,seconds:+seconds,log:run,pass:pass[id]};
      data[id].set(+f,latest);
    }
  }
  const event=[...log.value.matchAll(/^(CHECK|START|FINISHED) (\w+)/gm)].at(-1);
  const checking=event?.[1]==='CHECK';
  const id=checking&&event[2]==='VDB'?'storm':event?.[2];
  const failed=/^Traceback |^Error: Python:/m.test(log.value);
  const active=!failed&&event?.[1]!=='FINISHED'&&elapsed(log.date)<(id==='storm'?900000:120000)?id:null;
  $('log').href=root+log.part;
  return {cuts,data,latest,active,checking,failed,index,composing};
}

let shown='';
async function update(){
  if(document.hidden)return;
  const {cuts,report,index,data,latest,active,checking,failed,composing}=await (current?stormQueue():previousQueue());
  const goal=summarize(cuts);
  const count=cut=>report?.value.sets?.[cut.id]?.count??data[cut.id].size;
  const total=cuts.reduce((n,c)=>n+count(c),0);
  if(current){
    const clips=index?.value.clips??[];
    showClips(clips);
    const pickup=cuts.find(c=>c.id==='discharge')?.count??0,rods=cuts.find(c=>c.id==='ignition')?.count??0;
    $('notes').textContent='覆盖 '+goal.seconds.toFixed(2)+' 秒。印刷机与反应堆重叠 '+(goal.extra-pickup-rods)+' 帧，两层分别计数。'+
      (pickup?'六罐电弧补渲 '+pickup+' 帧。':'')+(rods?'燃料棒补渲 '+rods+' 帧。':'');
    $('status').textContent=failed?'渲染出错，请查看日志。':'每 10 秒刷新一次。上图为单帧底图，合成片段通过音画校验后可播放。';
    if(composing)$('status').textContent+=' 正在合成 '+(composing.f/fps).toFixed(2)+' 秒处的画面。';
  }
  $('total').textContent=total.toLocaleString()+' / '+goal.plates.toLocaleString();
  $('percent').textContent=(total/goal.plates*100).toFixed(1)+'%';
  $('updated').textContent='刷新于 '+new Date().toLocaleTimeString('zh-CN',{hour12:false});
  $('table').replaceChildren(...cuts.map(c=>{
    const n=count(c);
    const ratio=Math.min(100,n/c.count*100);
    const clip=index?.value.clips.find(x=>(c.id!=='ignition'||x.ignition)&&x.first<=c.first&&x.last>=(current?c.last:Math.round(c.still*fps)));
    const live=active===c.id&&n<c.count;
    const stale=clip?.file==='arena'||clip?.file==='workshop'||clip?.file==='reactor-entry';
    const entry=c.id==='reactor'&&n<c.count&&clip;
    const ready=clip&&!stale&&n===c.count;
    const underway=composing&&composing.start<=c.last&&composing.last>=c.first;
    const status=ready&&current?'':ready?'<a href="./index.html?t='+c.still+'">播放 ↗</a>':
      underway?'<em>合成中</em>':
      entry&&!live?'<a href="./index.html?t=122.133" title="后半段配色调整中">看前半段 ↗</a>':
      '<em>'+(live?(checking?'预检中':'渲染中'):n===c.count?'待合成':n?'部分完成':current?'排队中':queue[c.id]||'排队中')+'</em>';
    const line=document.createElement('div');
    line.className='row '+(live?'live':n===c.count&&!ready?'work':'');
    line.innerHTML='<div>'+c.name+'<small>'+((c.first/fps).toFixed(1))+' s</small>'+
      '<span class="gauge"><i style="width:'+ratio+'%"></i></span></div><span class="count">'+n+' / '+c.count+'</span>'+status;
    if(ready&&current)line.append(linkFor(clip,'播放',clip.graded?c.first:0));
    return line;
  }));
  if(!latest)return;
  const c=cuts.find(x=>x.id===latest.id);
  const n=count(c);
  const folder=current?'storm/frames/'+latest.id:
    ['forge','reactor'].includes(latest.id)&&n<c.count?'revised/'+latest.id:'plates/'+latest.id;
  const path=folder+'/'+pretty(latest.f)+'.png';
  $('now').textContent=c.name;
  $('at').textContent='F '+pretty(latest.f)+'　'+(latest.f/fps).toFixed(3)+' s　'+latest.seconds.toFixed(2)+' 秒 / 帧';
  if(!current)$('log').href=root+latest.log.part;
  $('folder').textContent='out/cycles/'+folder;
  if(shown!==path){
    const picture=new Image();
    picture.src=root+path;
    picture.onload=()=>{
      shown=path;
      $('image').src=picture.src;
      $('latest').href=picture.src;
      $('caption').textContent='查看 F '+pretty(latest.f)+' 的原始 PNG ↗';
    };
  }
  // Retained plates still count, but their render times predate the new settings.
  const samples=[...data[c.id].values()].filter(s=>s.pass===latest.pass).slice(-24);
  const speed=samples.reduce((a,s)=>a+s.seconds,0)/samples.length;
  $('pulses').textContent=report?'整片校验通过':total===goal.plates?'底图已出齐':!active?'暂无新进度':
    checking?'正在预检 · '+names[active]:active!==c.id?'正在渲染 · '+names[active]:'最近 '+samples.length+' 帧平均 '+speed.toFixed(2)+' 秒 / 帧';
  $('timing').textContent=!checking&&active===c.id&&n<c.count?'按近期速度，本段约余 '+Math.ceil((c.count-n)*speed/60)+' 分钟':'';
  if(report){
    $('status').textContent='成片共 '+report.value.movie.frames.toLocaleString()+' 帧，已完成音画校验。点击各段的播放链接即可查看。';
    clearInterval(timer);
  }else if(!current){
    $('status').textContent='每 10 秒刷新一次，仅统计本轮采用的底图。光刻机、仿星器和服务器依次更新，歌词和部分特效在合成后可见。';
  }
}
let busy=false;
async function refresh(){
  if(busy)return;
  busy=true;
  try{await update()}catch(e){$('status').textContent='读取本地记录失败，将在下次刷新时重试。';console.error(e)}
  finally{busy=false}
}
const timer=setInterval(refresh,10000);
document.addEventListener('visibilitychange',refresh);
refresh();
