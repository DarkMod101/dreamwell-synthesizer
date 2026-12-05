/* Dream Binder 10.5.1 — shared, UI-only visual quality policy. */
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
 const make=(id,sfFps,workstationIdleFps,workstationActiveFps,rackParticles,spectrumActiveMs,textureMs,presetIdleGlitch)=>freeze({
  id,sfFps,workstationIdleFps,workstationActiveFps,rackParticles,spectrumActiveMs,textureMs,presetIdleGlitch,
  sfChamber:chamber[id],rackCanvases:id!=='eco',spectrumIdleMs:250});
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
 window.dbVisualQuality=freeze({profiles,event:EVENT,mount,setMode,getMode:()=>mode,getEffectiveMode:effective,getProfile:profile,isReducedMotion:()=>media.matches,observeVisible});
 publish('init');
})();
