// Each clip contains a synchronised left/right pair, carried by one video clock.
const root='/out/cycles/houdini/';
const $=id=>document.getElementById(id);
const source=$('video'),canvas=$('image'),ctx=canvas.getContext('2d',{alpha:false});
const rail=$('timeline'),handle=$('handle'),status=$('status');
const params=new URLSearchParams(location.search),fps=30;
const names={vortex:'彩虹旋涡',factory:'FACTORY',lens:'透镜激波'};
const cues={vortex:'137 s',factory:'176 s',lens:'187.83 s'};
const file=f=>root+'frames/'+String(f).padStart(5,'0')+'.png';
const pad=x=>String(x).padStart(2,'0');
const time=f=>[Math.floor(f/1800),Math.floor(f/30)%60,f%30].map(pad).join(':');
const display=t=>{status.textContent=t;status.hidden=!t};
const settings=await fetch(root+'review/clips.json',{cache:'no-store'}).then(r=>r.json())
  .catch(()=>{display('试片索引未就绪');return {shots:{}}});
const shots=settings.shots;
let shot,mode='b',frame=0,loading=false,requested=null,token=0,loopHandle;
function clock(f){
  frame=Math.max(shot.lo,Math.min(shot.hi,f));
  rail.value=frame;
  rail.style.setProperty('--at',100*(frame-shot.lo)/(shot.hi-shot.lo)+'%');
  $('clock').innerHTML='<strong>'+(frame/fps).toFixed(3)+' s</strong><span>　F'+frame+'</span>';
  $('clock').title=time(frame);
  const active=frame>=shot.first&&frame<=shot.last;
  if(active)$('png').href=file(frame);
  else $('png').removeAttribute('href');
  $('png').setAttribute('aria-disabled',String(!active));
}
function paint(){
  if(!shot||source.readyState<2||source.seeking||loading)return;
  const w=mode==='a'?1920:mode==='b'?0:Math.round(handle.value*19.2);
  if(w)ctx.drawImage(source,0,0,w,1080,0,0,w,1080);
  if(w<1920)ctx.drawImage(source,1920+w,0,1920-w,1080,w,0,1920-w,1080);
  display('');
}
function view(value){
  mode=['a','ab','b'].includes(value)?value:'b';
  $('divider').hidden=mode!=='ab';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  paint();
}
function seek(f){
  if(!shot)return;
  clock(f);
  requested=frame;
  source.currentTime=(frame-shot.lo+.25)/fps;
}
function step(n){
  if(loading)return;
  source.pause();
  seek(frame+n);
}
function transport(){
  $('play').setAttribute('aria-label',source.paused?'播放':'暂停');
  $('play').querySelector('path').setAttribute('d',source.paused?'M6 3v18l15-9z':'M6 4h4v16H6zM14 4h4v16h-4z');
}
async function run(){
  try{await source.play()}catch(e){if(e.name!=='AbortError')display('请点击播放')}
}
function toggle(){if(!loading)source.paused?run():source.pause()}
function update(_,info){
  if(!source.seeking&&!loading&&requested===null){
    clock(shot.lo+Math.round(info.mediaTime*fps));
    paint();
  }
  loopHandle=source.requestVideoFrameCallback(update);
}
function select(id,at=null){
  const resume=!source.paused;
  source.pause();
  const revision=++token;
  if(loopHandle!==undefined)source.cancelVideoFrameCallback(loopHandle);
  shot=shots[id];
  document.querySelectorAll('[data-id]').forEach(el=>el.setAttribute('aria-current',String(el.dataset.id===id)));
  display('正在载入 '+names[id]);
  loading=true;
  requested=null;
  rail.min=shot.lo;rail.max=shot.hi;
  ctx.clearRect(0,0,1920,1080);
  const start=at??(resume?shot.lo:shot.hero);
  clock(start);
  source.onloadedmetadata=()=>{
    if(revision!==token)return;
    if(source.videoWidth!==3840||source.videoHeight!==1080){display('对比视频的尺寸不匹配');return}
    source.playbackRate=Number($('rate').value);
    loading=false;
    seek(start);
    loopHandle=source.requestVideoFrameCallback(update);
    if(resume)run();
  };
  source.src=root+'review/'+id+'.mp4?v='+shot.v;
  source.load();
  $('file').href=root+'review/'+id+'-preview.mp4?v='+shot.v;
  $('file').download='RF-'+id+'-preview.mp4';
  const q=new URLSearchParams(location.search);
  q.set('shot',id);
  if(at===null)q.delete('t');
  history.replaceState({},'',location.pathname+'?'+q);
}
source.addEventListener('seeked',()=>{
  if(loading||source.seeking)return;
  clock(requested??(shot.lo+Math.floor(source.currentTime*fps+.0001)));
  requested=null;
  paint();
});
source.addEventListener('error',()=>display('试片读取失败，请用支持 H.264 的浏览器打开'));
source.addEventListener('play',transport);
source.addEventListener('pause',transport);
source.loop=true;
for(const [id,data] of Object.entries(shots)){
  const el=document.createElement('button');
  el.className='card';el.dataset.id=id;
  el.innerHTML='<img alt="" src="'+file(data.hero)+'"><div><strong>'+names[id]+'</strong><small>'+cues[id]+'</small></div>';
  el.onclick=()=>select(id);
  $('shots').append(el);
}
$('restart').onclick=()=>{if(!loading){seek(shot.lo);run()}};
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
$('play').onclick=canvas.onclick=toggle;
$('rate').onchange=()=>source.playbackRate=Number($('rate').value);
$('repeat').onclick=()=>{source.loop=!source.loop;$('repeat').setAttribute('aria-pressed',String(source.loop))};
$('sound').onclick=()=>{
  source.muted=!source.muted;
  $('sound').classList.toggle('muted',source.muted);
  $('sound').setAttribute('aria-label',source.muted?'打开声音':'静音');
};
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('player').requestFullscreen();
handle.oninput=()=>{$('stage').style.setProperty('--split',handle.value+'%');paint()};
rail.oninput=()=>{if(!loading){source.pause();seek(Number(rail.value))}};
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>view(btn.dataset.mode));
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.target.tagName==='SELECT')return;
  const cmd={Space:toggle,ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),
    KeyC:()=>view(mode==='ab'?'b':'ab'),KeyA:()=>view('a'),KeyB:()=>view('b'),
    KeyF:()=>$('fullscreen').click(),KeyM:()=>$('sound').click()};
  if(cmd[e.code]){e.preventDefault();if(!e.repeat||e.code.startsWith('Arrow'))cmd[e.code]()}
});
if(Object.keys(shots).length){
  const f=params.has('t')?Math.round(Number(params.get('t'))*fps):-1;
  const found=Object.keys(shots).find(k=>shots[k].lo<=f&&f<=shots[k].hi);
  const id=found??(Object.hasOwn(shots,params.get('shot'))?params.get('shot'):'vortex');
  view(params.get('mode')??'b');
  select(id,found?f:null);
}
