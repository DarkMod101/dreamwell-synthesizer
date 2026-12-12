/* DreamWalker Living Crystal — visual only. Receives existing playhead events.
   No audio reads, DSP, continuous RAF, interval, or independent music clock. */
(()=>{
 'use strict';
 const tablet=document.querySelector('.dw-crystal-tablet'),status=document.getElementById('dbWalkerStatus'),cap=tablet?.querySelector('.db-walker-art');
 if(!tablet||!status||!cap)return;
 const strip=document.createElement('div');strip.className='dw-living-strip';strip.setAttribute('aria-hidden','true');
 strip.innerHTML='<div class="dw-living-flow"></div><div class="dw-living-particles"></div><svg viewBox="0 0 320 30" preserveAspectRatio="xMidYMid meet" aria-hidden="true"></svg><div class="dw-living-caption">LIVING CRYSTAL · STANDBY</div>';
 const svg=strip.querySelector('svg'),NS='http://www.w3.org/2000/svg';
 // Original abstract glyphs, not borrowed scripts. One symbol per rhythmic position.
 const shapes=['M0 -10 L6 0 L0 10 L-6 0 Z M0 -13 V13 M-9 0 H9','M-8 -7 L0 1 L8 -7 M-8 7 L0 -1 L8 7 M0 -11 V11','M-9 0 L-4 -8 H4 L9 0 L4 8 H-4 Z M-4 0 H4 M0 -11 V11','M-7 -10 V4 L0 10 L7 4 V-10 M-10 -3 H10 M0 -11 V0','M0 -11 L9 4 H-9 Z M0 -5 V11 M-6 8 H6','M-9 -8 H2 L9 0 L2 8 H-9 M-5 -4 L1 0 L-5 4','M-9 0 Q0 -14 9 0 Q0 14 -9 0 Z M0 -12 V12','M-8 -9 L8 9 M8 -9 L-8 9 M-10 0 H10 M0 -12 V12'];
 const glyphs=shapes.map((d,i)=>{const g=document.createElementNS(NS,'g');g.setAttribute('class','dw-living-glyph');g.setAttribute('transform',`translate(${20+40*i} 15)`);const p=document.createElementNS(NS,'path');p.setAttribute('d',d);g.append(p);svg.append(g);return g;});
 const flow=strip.querySelector('.dw-living-flow'),particles=strip.querySelector('.dw-living-particles'),caption=strip.querySelector('.dw-living-caption');
 const aura=document.createElement('span');aura.className='dw-living-aura';aura.setAttribute('aria-hidden','true');cap.append(aura);status.after(strip);
 // Small subsurface highlights stay behind the editable controls.
 const surfaces=[...tablet.querySelectorAll('.dw-roll,.dw-crystal-knobs')].map(host=>{host.classList.add('dw-living-surface');const el=document.createElement('span');el.className='dw-living-refraction';el.setAttribute('aria-hidden','true');host.prepend(el);return {el,host,visible:false};});
 const policy=window.dbVisualQuality;
 const mode=()=>policy?.getEffectiveMode?.()||'eco';
 const reduced=()=>policy?.isReducedMotion?.()||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let stripVisible=false,capVisible=false,latest={index:-1,status:'',accent:false,latch:false,length:16},lastPaint=-Infinity,lastGlyph=-1,cycle=false;
 const animations=new Map();
 const visible=()=>stripVisible||capVisible||surfaces.some(s=>s.visible);
 const effects=[flow,particles,aura,...surfaces.map(s=>s.el)];
 function cancel(el){animations.get(el)?.cancel();animations.delete(el);}
 function pulse(el,frames,duration){cancel(el);if(!el.animate)return;try{const a=el.animate(frames,{duration,easing:'ease-out'});animations.set(el,a);a.onfinish=()=>{if(animations.get(el)===a)animations.delete(el);};}catch(_){/* visual fallback is static */}}
 function clear(){gate.cancel();for(const el of effects)cancel(el);if(lastGlyph>=0)glyphs[lastGlyph].classList.remove('lit');lastGlyph=-1;strip.dataset.energy='idle';strip.dataset.cycle='false';strip.dataset.latch='false';caption.textContent='LIVING CRYSTAL · STANDBY';lastPaint=-Infinity;}
 function paint(now){
  if(document.hidden||!visible()){clear();return;}
  const quality=mode(),s=latest;strip.dataset.quality=quality;
  if(s.index<0){clear();return;}
  lastPaint=now;
  const silent=s.status==='REST'||s.status==='SKIP',tie=s.status==='TIE',variation=s.status==='OCTAVE VARIATION';
  const energy=silent?'rest':tie?'tie':s.accent?'accent':variation?'variation':'note';
  if(stripVisible){
   if(lastGlyph>=0)glyphs[lastGlyph].classList.remove('lit');lastGlyph=s.index%8;if(!silent)glyphs[lastGlyph].classList.add('lit');
   strip.dataset.energy=energy;strip.dataset.latch=String(s.latch);strip.dataset.cycle=String(cycle&&quality!=='eco'&&!reduced());
   caption.textContent=`LIVING CRYSTAL · ${silent?'REST / SILENCE':tie?'SUSTAIN':s.accent?'ACCENT':variation?'OCTAVE VARIATION':'RESONATING'}`;
  }
  const animate=quality!=='eco'&&!reduced(),rich=quality==='cinematic';
  if(!animate||silent){for(const el of effects)cancel(el);}
  else{
   const power=s.accent&&!tie?1:variation?.85:tie?.4:.62;
   if(stripVisible){const pos=-65+130*(s.index/Math.max(1,s.length-1));pulse(flow,[{opacity:power*(rich?.85:.55),transform:`translateX(${pos-12}%)`},{opacity:0,transform:`translateX(${pos+20}%)`}],tie?320:240);if(rich)pulse(particles,[{opacity:power*.8,transform:'translateY(2px)'},{opacity:0,transform:'translateY(-5px)'}],300);else cancel(particles);}
   if(capVisible)pulse(aura,[{opacity:power*(rich?1:.5)},{opacity:(tie||s.latch)?.12:0},{opacity:0}],tie?400:320);
   for(const surface of surfaces)if(surface.visible)pulse(surface.el,[{opacity:power*(rich?.68:.35),transform:`translateX(${s.index%2?3:-3}%)`},{opacity:0,transform:`translateX(${s.index%2?-3:3}%)`}],tie?340:260);
  }
  cycle=false;
 }
 const gate=policy?.createFrameGate?.(paint)||(()=>{let id=null;return{cancel(){if(id!==null)cancelAnimationFrame(id);id=null;},requestAt(){if(id===null)id=requestAnimationFrame(t=>{id=null;paint(t);});}};})();
 function schedule(){if(document.hidden||!visible())return;if(latest.index<0){clear();return;}const fps=mode()==='cinematic'?30:mode()==='balanced'?24:12;gate.requestAt(lastPaint+1000/fps);}
 function observe(el,cb){if(typeof IntersectionObserver!=='function'){cb(false);return;}const io=new IntersectionObserver(entries=>cb(entries.at(-1)?.isIntersecting===true),{threshold:0});io.observe(el);}
 observe(strip,v=>{stripVisible=v;if(!v){cancel(flow);cancel(particles);}if(!visible())clear();else schedule();});
 observe(cap,v=>{capVisible=v;if(!v)cancel(aura);if(!visible())clear();else schedule();});
 for(const surface of surfaces)observe(surface.host,v=>{surface.visible=v;if(!v)cancel(surface.el);if(!visible())clear();else schedule();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else schedule();});
 document.addEventListener(policy?.event||'dbVisualQualityChange',()=>{clear();strip.dataset.quality=mode();schedule();});
 // Existing playhead callback; coalesces high-speed steps into the visual budget.
 window.dbLivingCrystalStep=(index,state='',accent=false,latch=false,length=16)=>{try{cycle=index<0?false:cycle||(index===0&&latest.index!==0);latest={index,status:state,accent,latch,length};if(index<0)clear();else schedule();}catch(_){/* UI failures must not affect playback */}};
 strip.dataset.quality=mode();
})();
