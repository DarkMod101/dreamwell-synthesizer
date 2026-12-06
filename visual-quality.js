/* Dream Binder 10.5.4 — shared, UI-only visual quality policy. */
(() => {
 'use strict';
 const KEY='db.visualQuality.v1', EVENT='dbVisualQualityChange';
 const freeze=o=>Object.freeze(o);
 // All chamber rendering budgets are UI-only and shared by both displays.
 const chamber=freeze({
  eco:freeze({mainRows:1,topRows:1,segments:48,mainSparks:0,topSparks:0,trail:0,glow:0,crossStep:0}),
  balanced:freeze({mainRows:11,topRows:6,segments:80,mainSparks:12,topSparks:0,trail:5,glow:1,crossStep:8}),
  cinematic:freeze({mainRows:22,topRows:12,segments:104,mainSparks:24,topSparks:8,trail:10,glow:2,crossStep:4})
 });
 // Separate display budgets: never substitute these for spectralQuality (audio).
 const spectral=freeze({
  eco:freeze({fps:12,geometryFps:10,slices:1,samples:192,work:10000,grid:2,glow:0,markers:1,dpr:1}),
  balanced:freeze({fps:20,geometryFps:18,slices:7,samples:384,work:65000,grid:4,glow:1,markers:3,dpr:1.25}),
  cinematic:freeze({fps:30,geometryFps:24,slices:14,samples:640,work:150000,grid:6,glow:2,markers:8,dpr:1.5})
 });
 const matrix=freeze({
  eco:freeze({fps:12,steps:80,grid:2,trail:0,sparks:0,glow:0,dpr:1}),
  balanced:freeze({fps:20,steps:160,grid:4,trail:8,sparks:0,glow:1,dpr:1.25}),
  cinematic:freeze({fps:30,steps:280,grid:5,trail:20,sparks:10,glow:2,dpr:1.5})
 });
 // Purely visual budgets for workstation, rack, analyser and flipbook.
 const detail=freeze({
  eco:freeze({curve:48,ring:64,grid:4,ringLights:0,glow:0,echoes:4,spectrumPoints:48,texturePoints:64,textureGrid:4,transmissionFps:6,fuzzBlock:12}),
  balanced:freeze({curve:100,ring:144,grid:8,ringLights:5,glow:1,echoes:8,spectrumPoints:96,texturePoints:128,textureGrid:8,transmissionFps:12,fuzzBlock:6}),
  cinematic:freeze({curve:150,ring:240,grid:10,ringLights:9,glow:2,echoes:12,spectrumPoints:135,texturePoints:256,textureGrid:10,transmissionFps:24,fuzzBlock:3})
 });
 const make=(id,sfFps,workstationIdleFps,workstationActiveFps,rackParticles,spectrumActiveMs,textureMs,presetIdleGlitch)=>freeze({
  id,sfFps,workstationIdleFps,workstationActiveFps,rackParticles,spectrumActiveMs,textureMs,presetIdleGlitch,
  sfChamber:chamber[id],spectralVisual:spectral[id],matrixVisual:matrix[id],detailVisual:detail[id],rackCanvases:true,spectrumIdleMs:250});
 const profiles=freeze({eco:make('eco',12,7,7,0,125,200,false),balanced:make('balanced',20,15,22,11,65,100,true),cinematic:make('cinematic',30,24,24,20,43,67,true)});
 const valid=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(profiles,id);
 const media=window.matchMedia('(prefers-reduced-motion: reduce)');
 let mode='balanced',selector=null;
 try{const stored=localStorage.getItem(KEY);if(valid(stored))mode=stored;}catch(_){}
 const effective=()=>media.matches?'eco':mode;
 const profile=()=>profiles[effective()];
 function publish(reason){
  document.documentElement.dataset.dbVisualMode=mode;
  document.documentElement.dataset.dbVisualEffective=effective();
  document.documentElement.dataset.dbReducedMotion=String(media.matches);
  if(selector){selector.value=mode;selector.title=media.matches?'Visualization quality · reduced motion active':'Visualization quality · audio settings unchanged';}
  document.dispatchEvent(new CustomEvent(EVENT,{detail:freeze({mode,effective:effective(),reducedMotion:media.matches,profile:profile(),reason})}));
 }
 function setMode(next){if(!valid(next))return false;if(next===mode)return true;mode=next;try{localStorage.setItem(KEY,mode);}catch(_){}publish('selection');return true;}
 function mount(el){if(!el||selector===el)return;selector=el;publish('mount');}
 document.addEventListener('change',e=>{if(e.target.id==='dbVisualQuality'){mountIfNeeded(e.target);setMode(e.target.value);}});
 // The selector normally mounts explicitly from nexus-ui. The fallback also
 // supports a selector created by an earlier Nexus UI version.
 function mountIfNeeded(el){if(selector!==el){const next=el.value;mount(el);if(valid(next))setMode(next);}}
 function fallbackMount(){const el=document.getElementById('dbVisualQuality');if(el)mount(el);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fallbackMount,{once:true});else fallbackMount();
 media.addEventListener?.('change',()=>publish('reduced-motion'));
 if(!media.addEventListener)media.addListener?.(()=>publish('reduced-motion'));
 // No layout reads on the normal IntersectionObserver path. On older engines,
 // the fallback updates on viewport and DOM visibility changes, not an idle loop.
 function observeVisible(el,callback){
  if(!el){callback(false);return ()=>{};}
  let visible=null;
  const report=v=>{if(v!==visible){visible=v;callback(v);}};
  if(typeof IntersectionObserver==='function'){
   const observer=new IntersectionObserver(entries=>{const e=entries[entries.length-1];report(!!e?.isIntersecting&&e.intersectionRatio>0);},{threshold:0});observer.observe(el);
   return ()=>observer.disconnect();
  }
  const check=()=>{const r=el.getBoundingClientRect();report(!!el.getClientRects().length&&r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth);};
  const observer=new MutationObserver(check);observer.observe(document.body,{attributes:true,subtree:true,attributeFilter:['hidden','class','style']});
  window.addEventListener('resize',check);document.addEventListener('scroll',check,true);check();
  return ()=>{observer.disconnect();window.removeEventListener('resize',check);document.removeEventListener('scroll',check,true);};
 }
 // Schedule just before a visual deadline, then paint on the next display frame.
 // One timeout OR one RAF may be pending per gate. Never use for audio clocks.
 function createFrameGate(callback){
  let timer=null,raf=null;
  const pending=()=>timer!==null||raf!==null;
  function cancel(){if(timer!==null)clearTimeout(timer);if(raf!==null)cancelAnimationFrame(raf);timer=raf=null;}
  function requestAt(due=0){
   if(pending())return;
   const queue=()=>{timer=null;raf=requestAnimationFrame(ts=>{raf=null;callback(ts);});};
   const delay=due-performance.now()-4;
   if(delay>1)timer=setTimeout(queue,delay);else queue();
  }
  return freeze({pending,cancel,requestAt});
 }
 window.dbVisualQuality=freeze({profiles,event:EVENT,mount,setMode,getMode:()=>mode,getEffectiveMode:effective,getProfile:profile,isReducedMotion:()=>media.matches,observeVisible,createFrameGate});
 publish('init');
})();
