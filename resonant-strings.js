/* Dream Binder 16.2 · Resonant Strings · nylon and steel finite digital waveguides */
(function(root){'use strict';
const defaults=Object.freeze({rsPluck:34,rsHardness:36,rsWarmth:68,rsBody:55,rsDecay:62,rsDamping:44,rsDetail:0,rsRelease:50,rsMaterial:0});
const ids=Object.keys(defaults),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function normalize(s={}){return Object.fromEntries(ids.map(id=>{const n=Number(s[id]??defaults[id]);return [id,id==='rsMaterial'?(Number.isFinite(n)&&n>=50?100:0):Number.isFinite(n)?Math.round(clamp(n,0,100)):defaults[id]];}));}
const presets=[
 ['nylon','The First String','Balanced nylon fingerstyle',[34,36,68,55,62,44]],
 ['candle','Candlelit Memories','Soft, warm fingerstyle',[45,13,88,76,48,68]],
 ['silk','Silken Moonlight','Rounded, slowly fading tones',[39,23,80,65,86,39]],
 ['glass','Silver Fingerprints','Bright bridge articulation',[14,67,29,35,61,30]],
 ['wood','Whispers in Rosewood','Short, woody and intimate',[30,32,75,92,28,73]],
 ['astral','A Distant Summer','Open, sustained cinematic pluck',[26,43,49,63,94,19]],
 ['ivory','Ivory Fingers','Gentle finger detail and a rounded wooden body',[42,20,79,69,67,46,25,62]],
 ['amber','Amber Reverie','Rich resonance and a soft lingering release',[38,26,83,83,82,35,18,79]],
 ['spanish','Midnight Courtyard','Defined bridge pluck and crisp string attack',[12,73,38,54,54,46,39,45]],
 ['muted','Quiet Footsteps','Short muted nylon articulation',[28,42,64,48,17,90,31,12]],
 ['crystal','The Crystal Veil','Bright harmonics and delicate finger detail',[17,46,26,41,85,24,32,70]],
 ['home','The Road Back Home','Warm cinematic fingerstyle with extended release',[48,17,89,77,90,23,21,85]],
 ["steel-first", "First Light", "Balanced steel acoustic with clear pick attack", [27, 52, 32, 61, 70, 34, 20, 50, 100]],
 ["steel-gold", "Golden Timber", "Warm spruce and rounded steel strings", [39, 35, 58, 78, 67, 44, 19, 64, 100]],
 ["steel-silver", "Silver Horizons", "Bright open-string harmonics", [15, 70, 18, 48, 82, 20, 25, 60, 100]],
 ["steel-road", "The Open Road", "Defined flatpick and woody body", [25, 65, 32, 82, 57, 43, 35, 48, 100]],
 ["steel-rain", "Rain on the Window", "Soft fingerpicked steel resonance", [44, 18, 65, 71, 74, 38, 23, 72, 100]],
 ["steel-dusk", "Dusk in December", "Dark and intimate acoustic tone", [42, 26, 77, 82, 52, 62, 16, 57, 100]],
 ["steel-sun", "Sunlit Courtyard", "Crisp and lively picking", [19, 78, 24, 63, 56, 33, 37, 45, 100]],
 ["steel-mute", "Quiet Railway", "Short palm-muted-inspired acoustic plucks", [24, 57, 55, 44, 15, 94, 28, 12, 100]],
 ["steel-stars", "Strings of Starlight", "Extended bright celestial harmonics", [18, 48, 21, 43, 95, 12, 15, 86, 100]],
 ["steel-mountain", "Mountain Echoes", "Full open acoustic body and long decay", [33, 51, 42, 89, 91, 18, 22, 78, 100]],
 ["steel-glass", "Glass & Timber", "Focused bridge tone and sharp definition", [10, 83, 15, 35, 63, 40, 45, 42, 100]],
 ["steel-home", "The Long Way Home", "Soft cinematic acoustic fingerstyle", [46, 22, 60, 84, 88, 25, 26, 87, 100]]
].map(([id,name,description,values])=>({id,name,description,family:values[8]===100?'Steel Acoustic':'Classical Nylon',settings:normalize(Object.fromEntries(ids.map((k,i)=>[k,values[i]??defaults[k]])))}));
let settings={...defaults};
function read(){return {...settings};}
function paint(){if(typeof document==='undefined')return;for(const id of ids){const el=document.getElementById(id),out=document.getElementById(id+'Value');if(el)el.value=settings[id];if(out)out.textContent=settings[id]+'%';const dial=el?.closest('.rs16-dial');if(dial){dial.style.setProperty('--angle',(-135+settings[id]*2.7)+'deg');dial.style.setProperty('--amount',settings[id]*2.7+'deg');}}const p=presets.find(p=>ids.every(k=>p.settings[k]===settings[k]));const sel=document.getElementById('rsPreset');if(sel)sel.value=p?.id||'';const panel=document.getElementById('rsPanel'),steel=settings.rsMaterial===100;if(panel){panel.dataset.material=steel?'steel':'nylon';panel.setAttribute('aria-label','Resonant Strings '+(steel?'steel acoustic':'classical nylon'));}const sub=document.getElementById('rsFamilyTitle'),note=document.getElementById('rsModelNote');if(sub)sub.textContent=(steel?'STEEL ACOUSTIC':'CLASSICAL NYLON')+' · EVERY STRING CARRIES A MEMORY';if(note)note.textContent='MODEL / '+(steel?'STEEL · DISPERSIVE WAVEGUIDE':'NYLON')+' · 8 held voices · Finite string decay · Touch or MIDI keys. Drag knobs vertically or horizontally; double click to reset. Timbre shaping applies to the next note. The shared FX rack remains available.';for(const b of document.querySelectorAll('[data-rs-family]'))b.setAttribute('aria-pressed',String((b.dataset.rsFamily==='steel')===steel));if(canvas&&visible)draw();}
function load(s){settings=normalize(s);paint();}
function seedRng(seed){let x=(seed|0)||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return ((x>>>0)/4294967296)*2-1;};}
// Finite, bounded fractional-delay string simulation. Render the vibrating string,
// then a parallel damped body model. No live recirculating WebAudio graph.
function renderNylon(sampleRate,frequency,raw,variant=0,velocityBand=1){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000||!Number.isFinite(frequency)||frequency<32||frequency>2100||frequency>sampleRate/8)return null;
 const s=normalize(raw),p=.08+.42*s.rsPluck/100,h=s.rsHardness/100,w=s.rsWarmth/100,b=s.rsBody/100,d=s.rsDamping/100;
 const t60=.48+3.25*s.rsDecay/100, duration=Math.min(4.2,t60+.35),N=Math.ceil(duration*sampleRate);
 const out=new Float32Array(N),period=sampleRate/frequency;
 // Single-pole loss filter in loop. Approximate group delay compensation at fundamental.
 const pole=.08+.54*w+.13*d,omega=2*Math.PI/period;
 const phase=Math.atan2(pole*Math.sin(omega),1-pole*Math.cos(omega));
 const delay=Math.max(3,period-phase/omega),len=Math.ceil(delay)+4,ring=new Float32Array(len);
 const rng=seedRng(Math.round(frequency*1000)+variant*123457+velocityBand*687);
 const loss=Math.exp(-Math.log(1000)/(frequency*t60));
 // Excite with a pluck-position-dependent triangular displacement and subtle pick noise.
 // Initialize one string period, not a periodic oscillator or a recorded instrument.
 for(let i=0;i<len;i++){const x=((i-len+delay)%delay+delay)%delay/delay;
   const shape=x<p?x/p:1-(x-p)/(1-p);ring[i]=(shape-.5)*1.1+(rng()*.13*(.15+h)*(.5+.25*velocityBand));}
 // Three parallel, stable bandpass body resonances (RBJ biquads).
 const modes=[[105,3.2,.47],[208,4.2,.30],[365,5.0,.23],[720,3.1,.12]].map(([f,Q,g])=>{
   const a=2*Math.PI*Math.min(f,sampleRate*.35)/sampleRate,alpha=Math.sin(a)/(2*Q),a0=1+alpha;
   return {b0:alpha/a0,b2:-alpha/a0,a1:-2*Math.cos(a)/a0,a2:(1-alpha)/a0,z1:0,z2:0,g};});
 // Optional finite fingertip contact texture; zero preserves the approved nylon waveform exactly.
 const detail=s.rsDetail/100,detailRng=detail?seedRng(Math.round(frequency*1777)+variant*91+velocityBand*17):null;let contactLP=0,priorNoise=0;
 let ix=0,lp=0,dc=0,prev=0,peak=0;const dcA=1-Math.exp(-2*Math.PI*19/sampleRate),attack=Math.max(1,Math.round(sampleRate*.0035)),tail=Math.round(sampleRate*.10);
 for(let i=0;i<N;i++){
   let r=ix-delay;while(r<0)r+=len;const k=Math.floor(r),frac=r-k,read=ring[k]*(1-frac)+ring[(k+1)%len]*frac;
   lp=(1-pole)*read+pole*lp;ring[ix]=lp*loss;ix=(ix+1)%len;
   dc+=dcA*(read-dc);const direct=read-dc, transient=(direct-prev)*(.16+h*.55);prev=direct;
   let resonant=0;for(const m of modes){const y=m.b0*direct+m.z1;m.z1=m.z2-m.a1*y;m.z2=m.b2*direct-m.a2*y;resonant+=m.g*y;}
   const attackEnv=Math.min(1,i/attack),tailEnv=Math.min(1,(N-1-i)/tail);
   let y=(direct*(.78-.28*b)+resonant*(.22+1.05*b)+transient)*attackEnv*tailEnv;
   if(detail&&i<sampleRate*.055){const noise=detailRng();contactLP+=.22*(noise-contactLP);const brush=contactLP-priorNoise;priorNoise=contactLP;const t=i/sampleRate;const e=Math.sin(Math.PI*Math.min(1,t/.055))*Math.exp(-t*85);y+=brush*e*detail*(.11+.08*h)*(.6+.2*velocityBand)*attackEnv;}
   if(!Number.isFinite(y))y=0;out[i]=y;peak=Math.max(peak,Math.abs(y));
 }
 const scale=Math.min(2.5,.72/Math.max(.001,peak));for(let i=0;i<N;i++)out[i]*=scale;
 return out;
}
// Steel: finite dispersive waveguide and six spruce-body modes.
function renderSteel(sampleRate,frequency,raw,variant=0,velocityBand=1){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000||!Number.isFinite(frequency)||frequency<32||frequency>2100||frequency>sampleRate/8)return null;
 const s=normalize(raw),p=.08+.42*s.rsPluck/100,h=s.rsHardness/100,w=s.rsWarmth/100,b=s.rsBody/100,d=s.rsDamping/100;
 const t60=.34+3.65*s.rsDecay/100, duration=Math.min(4.35,t60+.35),N=Math.ceil(duration*sampleRate);
 const out=new Float32Array(N),period=sampleRate/frequency;
 // Single-pole loss filter in loop. Approximate group delay compensation at fundamental.
 const pole=.035+.35*w+.24*d,omega=2*Math.PI/period;
 const ap=-.32+.20*w, apPhase=Math.atan2(Math.sin(omega),ap+Math.cos(omega))-Math.atan2(ap*Math.sin(omega),1+ap*Math.cos(omega));
 const phase=Math.atan2(pole*Math.sin(omega),1-pole*Math.cos(omega));
 const delay=Math.max(3,period-(phase+apPhase)/omega),len=Math.ceil(delay)+4,ring=new Float32Array(len);
 const rng=seedRng(Math.round(frequency*1000)+variant*123457+velocityBand*687);
 const loss=Math.exp(-Math.log(1000)/(frequency*t60));
 // Excite with a pluck-position-dependent triangular displacement and subtle pick noise.
 // Initialize one string period, not a periodic oscillator or a recorded instrument.
 for(let i=0;i<len;i++){const x=((i-len+delay)%delay+delay)%delay/delay;
   const shape=x<p?x/p:1-(x-p)/(1-p);ring[i]=(shape-.5)*1.04+(rng()*.23*(.12+h)*(.5+.25*velocityBand));}
 // Three parallel, stable bandpass body resonances (RBJ biquads).
 const modes=[[98,4.5,.42],[188,5.1,.34],[278,5.8,.27],[410,5.0,.19],[760,4.2,.14],[1260,3.5,.07]].map(([f,Q,g])=>{
   const a=2*Math.PI*Math.min(f,sampleRate*.35)/sampleRate,alpha=Math.sin(a)/(2*Q),a0=1+alpha;
   return {b0:alpha/a0,b2:-alpha/a0,a1:-2*Math.cos(a)/a0,a2:(1-alpha)/a0,z1:0,z2:0,g};});
 // Optional finite fingertip contact texture; zero preserves the approved nylon waveform exactly.
 const detail=s.rsDetail/100,detailRng=detail?seedRng(Math.round(frequency*1777)+variant*91+velocityBand*17):null;let contactLP=0,priorNoise=0;
 let ix=0,lp=0,dc=0,prev=0,peak=0,apIn=0,apOut=0;const dcA=1-Math.exp(-2*Math.PI*19/sampleRate),attack=Math.max(1,Math.round(sampleRate*.0018)),tail=Math.round(sampleRate*.10);
 for(let i=0;i<N;i++){
   let r=ix-delay;while(r<0)r+=len;const k=Math.floor(r),frac=r-k,read=ring[k]*(1-frac)+ring[(k+1)%len]*frac;
   lp=(1-pole)*read+pole*lp;const dispersed=ap*lp+apIn-ap*apOut;apIn=lp;apOut=dispersed;ring[ix]=dispersed*loss;ix=(ix+1)%len;
   dc+=dcA*(read-dc);const direct=read-dc, transient=(direct-prev)*(.26+h*.88);prev=direct;
   let resonant=0;for(const m of modes){const y=m.b0*direct+m.z1;m.z1=m.z2-m.a1*y;m.z2=m.b2*direct-m.a2*y;resonant+=m.g*y;}
   const attackEnv=Math.min(1,i/attack),tailEnv=Math.min(1,(N-1-i)/tail);
   let y=(direct*(.84-.29*b)+resonant*(.24+1.18*b)+transient)*attackEnv*tailEnv;
   if(detail&&i<sampleRate*.055){const noise=detailRng();contactLP+=.22*(noise-contactLP);const brush=contactLP-priorNoise;priorNoise=contactLP;const t=i/sampleRate;const e=Math.sin(Math.PI*Math.min(1,t/.055))*Math.exp(-t*85);y+=brush*e*detail*(.16+.13*h)*(.6+.2*velocityBand)*attackEnv;}
   if(!Number.isFinite(y))y=0;out[i]=y;peak=Math.max(peak,Math.abs(y));
 }
 const scale=Math.min(2.5,.72/Math.max(.001,peak));for(let i=0;i<N;i++)out[i]*=scale;
 return out;
}
function render(sampleRate,frequency,raw,variant=0,velocityBand=1){return normalize(raw).rsMaterial===100?renderSteel(sampleRate,frequency,raw,variant,velocityBand):renderNylon(sampleRate,frequency,raw,variant,velocityBand);}

const caches=new WeakMap(),voices=new Set();let sequence=0;
const CAP=8,HARD_CAP=12,CACHE_BYTES=5*1024*1024;
function buffer(ctx,f,s,variant,band){let c=caches.get(ctx);if(!c){c={map:new Map(),bytes:0};caches.set(ctx,c);}const key=[f.toFixed(4),...ids.map(k=>s[k]),variant,band].join('|');
 if(c.map.has(key)){const e=c.map.get(key);c.map.delete(key);c.map.set(key,e);return e.buffer;}
 const a=render(ctx.sampleRate,f,s,variant,band);if(!a)return null;const buf=ctx.createBuffer(1,a.length,ctx.sampleRate);buf.copyToChannel(a,0);
 while(c.bytes+a.byteLength>CACHE_BYTES&&c.map.size){const k=c.map.keys().next().value;c.bytes-=c.map.get(k).bytes;c.map.delete(k);}
 if(a.byteLength<=CACHE_BYTES){c.map.set(key,{buffer:buf,bytes:a.byteLength});c.bytes+=a.byteLength;}return buf;
}
function create(ctx,frequency,raw,velocity=1,when=null,outputs=[],weight=1){
 if(!Number.isFinite(frequency)||frequency<32||frequency>2100)return null;
 const s=normalize(raw),now=ctx.currentTime;velocity=clamp(Number(velocity)||1,.03,1);weight=clamp(Number(weight)||0,0,1);
 const playing=[...voices].filter(v=>v.ctx===ctx&&!v.releasing);if(playing.length>=CAP)playing[0].steal();
 if([...voices].filter(v=>v.ctx===ctx).length>=HARD_CAP)return null;
 const band=velocity<.4?0:velocity<.75?1:2,variant=(sequence++)%2;
 const buf=buffer(ctx,frequency,s,variant,band);if(!buf)return null;
 const src=ctx.createBufferSource(),amp=ctx.createGain(),mix=ctx.createGain();src.buffer=buf;
 const start=Math.max(ctx.currentTime+.003,Number.isFinite(when)?when:0),level=.19*Math.pow(velocity,.7);
 amp.gain.value=level;mix.gain.value=weight;src.connect(amp);amp.connect(mix);for(const output of new Set(outputs.filter(Boolean)))mix.connect(output);
 const voice={ctx,frequency,src,amp,gain:mix,start,level,releasing:false,ended:false,stopAt:start+buf.duration,release,steal:()=>release(null,.024)};
 function cleanup(){if(voice.ended)return;voice.ended=true;voices.delete(voice);for(const n of [src,amp,mix])try{n.disconnect();}catch(_){}src.onended=null;voice.onDone?.();}
 function release(at=null,seconds=(s.rsRelease<=50?.025+.075*s.rsRelease/50:.10+.15*(s.rsRelease-50)/50)){if(voice.ended)return;const t=Math.max(ctx.currentTime,Number.isFinite(at)?at:0),end=t+seconds;if(end>=voice.stopAt)return;
   if(voice.releasing&&voice.releaseStart<=t){if(end>=voice.stopAt)return;}
   const g=amp.gain;let held=level;if(voice.releasing&&t>voice.releaseStart)held=level*clamp((voice.stopAt-.008-t)/Math.max(.001,voice.stopAt-.008-voice.releaseStart),0,1);
   g.cancelScheduledValues(t);g.setValueAtTime(t<start?0:held,t);g.linearRampToValueAtTime(0,end);voice.releasing=true;voice.releaseStart=t;voice.stopAt=end+.008;try{src.stop(voice.stopAt);}catch(_){} }
 voices.add(voice);src.onended=cleanup;try{src.start(start);}catch(e){cleanup();throw e;}kick();return voice;
}
function panic(ctx){for(const v of [...voices])if(!ctx||v.ctx===ctx)v.steal();}
let canvas=null,visible=false,frame=0,last=0,resizeObserver=null,intersection=null;
function draw(ms=0){if(!canvas)return;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);const list=[...voices].filter(v=>!v.ended&&v.ctx.currentTime>=v.start);const opens=[82.41,110,146.83,196,246.94,329.63];
 for(let i=0;i<6;i++){let strength=0;for(const v of list){let k=0;for(let j=0;j<6;j++)if(v.frequency>=opens[j])k=j;if(k!==i)continue;const age=v.ctx.currentTime-v.start;strength=Math.max(strength,Math.exp(-age*2)*(v.releasing?.25:1));}
 const y=h*(.14+i*.145),x0=w*.08,x1=w*.92;c.beginPath();for(let j=0;j<=64;j++){const u=j/64,x=x0+u*(x1-x0),dy=Math.sin(Math.PI*u)*Math.sin(u*10+ms*.016+i*1.6)*strength*h*.033;j?c.lineTo(x,y+dy):c.moveTo(x,y+dy);}c.lineWidth=(1.5-i*.13)*w/600;c.strokeStyle=strength>.025?`rgba(174,226,255,${.52+strength*.43})`:(settings.rsMaterial===100?'#b5c4ce':'#a89476');c.shadowColor='#77caff';c.shadowBlur=strength*7;c.stroke();c.shadowBlur=0;}
}
function quality(){const q=globalThis.dbVisualQuality?.getProfile?.();return q?.fpsCap||q?.fps||15;}
function tick(ms){frame=0;if(!visible||document.hidden)return;if(ms-last>=1000/Math.min(24,Math.max(8,quality()))){draw(ms);last=ms;}if(voices.size&&!matchMedia('(prefers-reduced-motion: reduce)').matches)frame=requestAnimationFrame(tick);}
function kick(){if(canvas&&visible&&!document.hidden){if(matchMedia('(prefers-reduced-motion: reduce)').matches)draw();else if(!frame)frame=requestAnimationFrame(tick);}}
function init(){canvas=document.getElementById('rsStrings');if(!canvas)return;for(const id of ids)document.getElementById(id)?.addEventListener('input',e=>{settings=normalize({...settings,[id]:Number(e.target.value)});paint();});
 // Rotary controls retain their native range input and input events for presets and keyboard access.
 for(const id of ids){const el=document.getElementById(id),dial=el?.closest('.rs16-dial');if(!dial)continue;let drag=null;
  dial.addEventListener('pointerdown',e=>{if(drag||e.button!==0)return;e.preventDefault();el.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,v:Number(el.value)};dial.setPointerCapture(e.pointerId);});
  dial.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const n=clamp(Math.round(drag.v+(drag.y-e.clientY)*.7+(e.clientX-drag.x)*.35),0,100);if(n!==Number(el.value)){el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));}});
  const finish=e=>{if(drag?.id===e.pointerId){drag=null;el.dispatchEvent(new Event('change',{bubbles:true}));}};dial.addEventListener('pointerup',finish);dial.addEventListener('pointercancel',finish);dial.addEventListener('lostpointercapture',finish);
  dial.addEventListener('dblclick',e=>{e.preventDefault();el.value=defaults[id];el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
 }
 const sel=document.getElementById('rsPreset');for(const b of document.querySelectorAll('[data-rs-family]'))b.addEventListener('click',()=>{if(!sel)return;const target=b.dataset.rsFamily==='steel'?100:0;if(settings.rsMaterial===target)return;sel.value=target===100?'steel-first':'nylon';sel.dispatchEvent(new Event('change',{bubbles:true}));});for(const [id,dir] of [['rsPrev',-1],['rsNext',1]])document.getElementById(id)?.addEventListener('click',()=>{if(!sel)return;const bank=presets.filter(p=>p.settings.rsMaterial===settings.rsMaterial),i=bank.findIndex(p=>p.id===sel.value);sel.value=bank[i<0?(dir>0?0:bank.length-1):(i+dir+bank.length)%bank.length].id;sel.dispatchEvent(new Event('change',{bubbles:true}));});
 const size=()=>{const r=canvas.getBoundingClientRect();if(r.width&&r.height){canvas.width=Math.min(1000,Math.round(r.width*1.4));canvas.height=Math.min(260,Math.round(r.height*1.4));draw();}};
 if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(size);resizeObserver.observe(canvas);}else addEventListener('resize',size);
 if(typeof IntersectionObserver!=='undefined'){intersection=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(!visible&&frame){cancelAnimationFrame(frame);frame=0;}else{size();kick();}});intersection.observe(canvas);}else visible=true;
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}else kick();});paint();size();}
root.dbResonantStrings={defaults,ids,presets,normalize,read,load,render,create,panic,diagnostics:()=>({voices:voices.size,held:[...voices].filter(v=>!v.releasing).length,cap:CAP,hardCap:HARD_CAP})};
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();}
})(globalThis);
