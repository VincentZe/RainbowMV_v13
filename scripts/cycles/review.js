import {fps,shots} from '../match/ranges.js';

const $=id=>document.getElementById(id);
const video=$('film'),seek=$('seek'),clock=$('time'),compare=$('compare');
const output='/out/cycles/',pad=f=>String(f).padStart(5,'0');
const passes=shots.filter(s=>s.id!=='city');
const params=new URLSearchParams(location.search);
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const includes=(cut,f)=>cut.first<=f&&f<=cut.last;
let clip,clips,cards,activeCard,frame=0,comparison=false,webPlayer,revision=0;
let switchTo,lastDraw=-1;

function display(f){
  if(!clip)return;
  frame=clamp(f,clip.first,clip.last);
  const seconds=(frame/fps).toFixed(3);
  if(document.activeElement!==clock)clock.value=seconds;
  $('frame').textContent='F '+pad(frame);
  seek.value=frame;
  $('track').style.setProperty('--progress',100*(frame-clip.first)/(clip.last-clip.first)+'%');
  const layers=passes.filter(s=>includes(s,frame));
  $('label').textContent=layers.length?layers.map(s=>s.name).join(' + '):'网页原画';
  const current=!['arena','workshop'].includes(clip.file);
  $('plates').replaceChildren(...(current?layers:[]).map(s=>{
    const link=document.createElement('a');
    const revised = s.id==='reactor' && clip.file==='Rainbow_Factory_Final_1080p30';
    const folder = revised && frame>=4050 && frame<=4268 ? 'delivery/reactor'
      : revised && frame>=3946 && frame<=4004 ? 'revised/reactor_siphon' : 'plates/'+s.id;
    link.href=output+folder+'/'+pad(frame)+'.png';
    link.target='_blank';
    link.rel='noopener';
    link.textContent=layers.length>1?s.id+' PNG ↗':'16 位底图 ↗';
    return link;
  }));
  const pick=cards.reduce((a,b)=>Math.abs(a.frame-frame)<=Math.abs(b.frame-frame)?a:b);
  if(activeCard!==pick){
    activeCard?.button.classList.remove('active');
    pick.button.classList.add('active');
    pick.button.scrollIntoView({block:'nearest',inline:'nearest'});
    activeCard=pick;
  }
}
function showPlayback(){
  $('playState').setAttribute('d',video.paused?'M5 3v14l12-7z':'M5 4h3v12H5zM12 4h3v12h-3z');
  $('play').ariaLabel=video.paused?'播放':'暂停';
}
function movieFrame(mediaTime){
  if(!clip)return;
  const at=clip.first+Math.floor(mediaTime*fps+0.0001);
  if(at!==frame)display(at);
}
function onPicture(_,data){
  if(!video.paused&&!video.seeking)movieFrame(data.mediaTime);
  video.requestVideoFrameCallback(onPicture);
}
if('requestVideoFrameCallback' in video)video.requestVideoFrameCallback(onPicture);
else video.ontimeupdate=()=>{if(!video.paused)movieFrame(video.currentTime)};
function makeOriginal(){
  // Run the same full-resolution render entry point used by scripts/render.mjs.
  const node=document.createElement('iframe');
  node.hidden=true;
  node.setAttribute('title','原版离屏渲染');
  node.src='/?render=1';
  document.body.append(node);
  const deadline=performance.now()+45000;
  return new Promise((resolve,reject)=>{
    function wait(){
      if(node.contentWindow?.__mv?.ready){resolve(node.contentWindow);return}
      if(performance.now()>deadline){
        node.remove();webPlayer=null;
        reject(Error('原版载入超时，可以再次点击对比'));
        return;
      }
      setTimeout(wait,45);
    }
    wait();
  });
}
async function reveal(){
  if(!comparison||video.seeking||video.readyState<2)return;
  const key=++revision;
  const at=frame;
  try{
    $('notice').textContent=webPlayer?'':'正在加载网页原版';
    const original=await (webPlayer??=makeOriginal());
    if(key!==revision)return;
    if(lastDraw!==at){
      await original.__mv.draw(at/fps);
      if(key!==revision)return;
      $('web').getContext('2d',{alpha:false}).drawImage(original.document.getElementById('c'),0,0);
      lastDraw=at;
    }
    $('web').dataset.frame=at;
    $('notice').textContent='';
    $('before').hidden=false;
  }catch(err){
    enableComparison(false);
    $('notice').textContent=err.message;
  }
}
function enableComparison(on){
  comparison=on;
  revision++;
  compare.setAttribute('aria-pressed',String(on));
  $('before').hidden=true;
  $('notice').textContent='';
  if(on){
    video.pause();
    jump(frame);
  }
}
function jump(f){
  if(!clip)return;
  const dest=clamp(Math.round(f),clip.first,clip.last);
  revision++;
  $('before').hidden=true;
  video.pause();
  display(dest);
  if(!video.readyState){switchTo=dest;return}
  // A mid-frame seek avoids an adjacent frame when 1/30 is rounded in the media clock.
  const pos=(dest-clip.first+0.45)/fps;
  if(Math.abs(video.currentTime-pos)<.00001&&!video.seeking)reveal();
  else video.currentTime=pos;
}
function choose(next,target){
  clip=next;
  const {first,last}=clip;
  cards=allCards.filter(c=>includes(clip,c.frame)).map(c=>({...c}));
  activeCard=null;
  $('clip').value=clip.file;
  $('cards').replaceChildren(...cards.map(card=>{
    const item=document.createElement('button');
    item.className='card';
    item.title='跳至 '+(card.frame/fps).toFixed(3)+' 秒';
    const thumb=document.createElement('img');
    thumb.src=output+'qc/thumbnails/'+pad(card.frame)+'.jpg';
    thumb.alt='';
    const name=document.createElement('div');
    name.textContent=card.name;
    const time=document.createElement('span');
    time.textContent=(card.frame/fps).toFixed(3)+' s';
    name.append(time);
    item.append(thumb,name);
    item.onclick=()=>jump(card.frame);
    card.button=item;
    return item;
  }));
  seek.min=first;seek.max=last;
  $('zones').replaceChildren(...passes.filter(p=>p.last>=first&&p.first<=last).map(p=>{
    const seg=document.createElement('i');
    seg.style.left=(Math.max(p.first,first)-first)/(last-first+1)*100+'%';
    seg.style.width=(Math.min(p.last,last)-Math.max(p.first,first)+1)/(last-first+1)*100+'%';
    return seg;
  }));
  $('before').hidden=true;
  revision++;
  switchTo=target??cards[0].frame;
  display(switchTo);
  $('notice').textContent='正在读取影片';
  $('file').href=output+clip.file+'.mp4';
  video.src=$('file').href;
}
function toggle(){
  if(!clip)return;
  if(video.paused){
    enableComparison(false);
    if(frame===clip.last)video.currentTime=0;
    video.play().catch(e=>{if(e.name!=='AbortError')$('notice').textContent=e.message});
  }else video.pause();
}
video.onloadedmetadata=()=>{
  video.playbackRate=Number($('speed').value);
  jump(switchTo);
};
video.onseeked=()=>{
  if(video.seeking)return;
  $('notice').textContent='';
  movieFrame(video.currentTime);
  reveal();
};
video.onpause=()=>{
  showPlayback();
  if(!video.seeking&&!comparison&&video.readyState)movieFrame(video.currentTime);
};
video.onplay=showPlayback;
video.onended=()=>display(clip.last);
video.onerror=()=>{$('notice').textContent='播放失败，请下载 MP4 或使用 Edge 打开审片页'};
video.onclick=toggle;
$('play').onclick=toggle;
$('back').onclick=()=>jump(frame-1);
$('next').onclick=()=>jump(frame+1);
$('speed').onchange=e=>video.playbackRate=Number(e.target.value);
$('clip').onchange=e=>choose(clips.find(c=>c.file===e.target.value));
$('split').oninput=e=>$('stage').style.setProperty('--pos',e.target.value+'%');
$('mute').onclick=()=>{
  video.muted=!video.muted;
  $('sound').setAttribute('d',video.muted?'M14 8l4 4m0-4-4 4':'M14 7q3 3 0 6m2-9q6 6 0 12');
  $('mute').ariaLabel=video.muted?'取消静音':'静音';
};
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('screen').requestFullscreen();
compare.onclick=()=>enableComparison(!comparison);
seek.oninput=()=>jump(Number(seek.value));
clock.onfocus=()=>clock.select();
clock.onblur=()=>{clock.value=(frame/fps).toFixed(3)};
clock.onkeydown=e=>{
  if(e.key==='Escape'){clock.blur();return}
  if(e.key!=='Enter'||!clip)return;
  const f=Math.round(Number(clock.value)*fps);
  clock.blur();
  if(Number.isFinite(f)){
    const other=clips.find(c=>includes(c,f));
    if(!includes(clip,f)&&other)choose(other,f);
    else jump(f);
  }
};
window.addEventListener('keydown',e=>{
  if(!clip||e.target===clock||e.target.tagName==='SELECT'||e.ctrlKey||e.metaKey||e.altKey)return;
  switch(e.code){
    case 'Space':toggle();break;
    case 'KeyC':compare.click();break;
    case 'KeyM':$('mute').click();break;
    case 'KeyF':$('full').click();break;
    case 'ArrowLeft':case 'Comma':jump(frame-(e.shiftKey?fps:1));break;
    case 'ArrowRight':case 'Period':jump(frame+(e.shiftKey?fps:1));break;
    case 'Home':jump(clip.first);break;
    case 'End':jump(clip.last);break;
    default:return;
  }
  e.preventDefault();
});
let allCards;
try{
  ({clips,cards:allCards}=await (await fetch(output+'qc/review.json',{cache:'no-store'})).json());
  if(!clips.length)throw Error('No completed movies');
  $('clip').replaceChildren(...clips.map(c=>new Option(c.title,c.file)));
  $('clip').disabled=clips.length===1;
  const t=Number(params.get('t')??'108.433');
  const dest=Math.round(t*fps);
  const match=clips.find(c=>includes(c,dest));
  choose(match??clips[0],match?dest:undefined);
  if(params.has('compare'))enableComparison(true);
}catch(e){
  $('notice').textContent='未找到审片文件，请先运行 scripts/cycles/preview.py';
  console.error(e);
}
