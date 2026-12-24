import { W, H } from '../util';

const takes = [
  {shot:'forge',start:107,end:112.2},
  {shot:'reactor',start:127,end:135},
  {shot:'compute',start:206,end:215},
] as const;
type Take = typeof takes[number];
type Camera = {world:number[][]; fov:number; clip:number[]};
export type Plate = {take:Take; time:number; camera:Camera; z:Uint16Array; image:ImageBitmap};

async function load(path:string){
  const res=await fetch(path,{cache:'no-store'});
  if(!res.ok || res.headers.get('Content-Type')?.includes('text/html'))
    throw Error('Missing Match asset '+path);
  return res;
}

// Playback uses a small sliding window. The offline compositor always waits
// for the exact Blender PNG and its matching depth pass, including after seeks.
export function matchReader(offline:boolean){
  const cameras=new Map<string,Promise<Camera[]>>();
  const ready=new Map<string,Plate>(),pending=new Map<string,Promise<Plate>>();
  const key=(s:Take,n:number)=>s.shot+n;
  async function decode(take:Take,n:number){
    const root='/out/match/w19/'+take.shot, id=String(n+1).padStart(4,'0');
    if(!cameras.has(root)) cameras.set(root,load(root+'/web/cameras.json').then(r=>r.json()));
    const url=offline?root+'/frame_'+id+'.png':root+'/web/'+id+'.jpg';
    const [poses,z,bytes]=await Promise.all([cameras.get(root)!,load(root+'/web/'+id+'.bin').then(r=>r.arrayBuffer()),load(url).then(r=>r.arrayBuffer())]);
    if(!poses[n]||z.byteLength!==480*270*2)throw Error('Incomplete Match frame '+url);
    const image=await createImageBitmap(new Blob([bytes],{type:offline?'image/png':'image/jpeg'}));
    if(image.width!==W||image.height!==H)throw Error('Invalid plate size '+url);
    return {take,time:take.start+n/30,camera:poses[n],z:new Uint16Array(z),image};
  }
  function request(take:Take,n:number){
    const id=key(take,n),cached=ready.get(id);
    if(cached)return Promise.resolve(cached);
    if(!pending.has(id)){
      pending.set(id,decode(take,n).then(plate=>{
        ready.set(id,plate);
        while(ready.size>(offline?3:18)){
          const oldest=ready.keys().next().value!;
          ready.get(oldest)!.image.close();ready.delete(oldest);
        }
        return plate;
      }).finally(()=>pending.delete(id)));
    }
    return pending.get(id)!;
  }
  let failed=false;
  function fallback(err:unknown){
    if(!failed)console.warn('Match preview unavailable, using live 3D',err);
    failed=true;
  }
  return {
    async frame(t:number){
      const take=takes.find(s=>t>=s.start&&t<s.end);
      if(!take)return;
      const n=Math.min(Math.round((take.end-take.start)*30)-1,Math.floor((t-take.start)*30+1e-6));
      try{return await request(take,n);}
      catch(err){
        if(!(err instanceof TypeError))throw err;
        return request(take,n);
      }
    },
    preview(t:number){
      if(failed)return;
      const take=takes.find(s=>t>=s.start-.35&&t<s.end);
      if(!take)return;
      const count=Math.round((take.end-take.start)*30);
      const n=Math.min(count-1,Math.floor((t-take.start)*30+1e-6));
      for(let i=Math.max(n,0);i<Math.min(count,Math.max(n,0)+9);i++){
        if(!ready.has(key(take,i))&&!pending.has(key(take,i))&&pending.size<5)void request(take,i).catch(fallback);
      }
      if(n<0)return;
      // Hold the last completed image while the next one is decoding.
      return ready.get(key(take,n))??null;
    },
  };
}
