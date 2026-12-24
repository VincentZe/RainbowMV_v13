import { model, modelName } from './workspace';

// A disclosure over the painted pill, only in the paused web player.
// The menu is a read-only Easter egg and never enters the film canvas.
export function modelPreview(canvas:HTMLCanvasElement){
  const trigger=document.createElement('button'),list=document.createElement('ul');
  trigger.hidden=true;
  trigger.setAttribute('aria-label',`${modelName} ${model.effort}`);
  trigger.style.cssText=`position:fixed;background:transparent;border:0;padding:0;border-radius:99px;
    width:${model.width}px;height:${model.height}px;transform-origin:top left;`;
  list.popover='auto';trigger.popoverTargetElement=list;
  list.style.cssText=`position:fixed;inset:auto;margin:0;padding:10px;width:276px;
    background:#fff;color:#40506a;box-shadow:0 10px 45px #344e8033;border:1px solid #dae3f3;
    border-radius:24px;transform-origin:bottom left;font:600 23px 'Segoe UI',sans-serif;`;
  model.tiers.forEach((tier,i)=>{
    const item=document.createElement('li'),symbol=document.createElement('span');
    item.style.cssText='display:flex;gap:16px;align-items:center;padding:10px 20px;border-radius:14px;';
    symbol.style.cssText=`text-align:center;width:24px;color:${['#2fbab4','#626dee','#fa9356','#ac6bee'][i]}`;
    symbol.textContent=['◦','ϟ','≋','◎'][i];item.append(symbol,tier);
    if(tier===model.active){
      item.setAttribute('aria-current','true');item.style.background='#f1f4ff';
      const check=document.createElement('span');check.style.cssText='margin-left:auto;color:#626dee';
      check.textContent='✓';item.append(check);
    }
    list.append(item);
  });
  document.body.append(trigger,list);
  function position(){
    if(trigger.hidden)return;
    const bounds=canvas.getBoundingClientRect(),scale=bounds.width/canvas.width;
    const left=bounds.left+model.x*scale,top=bounds.top+model.y*scale;
    trigger.style.left=list.style.left=left+'px';trigger.style.top=top+'px';
    list.style.bottom=(innerHeight-top+12*scale)+'px';
    trigger.style.transform=list.style.transform=`scale(${scale})`;
  }
  const observer=new ResizeObserver(position);
  observer.observe(canvas.parentElement!);
  return (enabled:boolean)=>{
    if(trigger.hidden === !enabled)return;
    trigger.hidden=!enabled;
    if(enabled)position();
    else if(list.matches(':popover-open'))list.hidePopover();
  };
}
