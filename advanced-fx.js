/* Dream Binder 15.8.0/1 — shared stereo insert, Vintage Verb. */
(()=>{'use strict';
const definitions=new Map(), state={}; let rack=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smooth(p,v,c){const t=c.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(v,t,.022);}
function normalize(d,p){const s={enabled:p?.enabled===true};for(const [k,a] of Object.entries(d.params)){const n=p?.[k]==null?NaN:Number(p[k]);s[k]=clamp(Number.isFinite(n)?n:a[2],a[0],a[1]);}return s;}
function register(id,d){if(rack||definitions.has(id))throw Error('FX registration closed');definitions.set(id,d);state[id]=normalize(d);}
function snapshot(){return Object.fromEntries([...definitions].map(([id])=>[id,{...state[id]}]));}
function retire(stage){if(stage.timer!==null){clearTimeout(stage.timer);stage.timer=null;}if(!stage.fx)return;try{stage.input.disconnect(stage.fx.in);}catch(_){}try{stage.fx.out.disconnect(stage.wet);}catch(_){}stage.fx.dispose();stage.fx=null;}
function sync(id){const stage=rack?.stages.get(id),d=definitions.get(id),s=state[id];if(!stage)return;const c=rack.ctx,active=s.enabled&&s.mix>0;
 if(active){if(stage.timer!==null){clearTimeout(stage.timer);stage.timer=null;}if(!stage.fx){let fx;try{fx=d.build(c);stage.input.connect(fx.in);fx.out.connect(stage.wet);stage.fx=fx;}catch(e){if(fx){try{stage.input.disconnect(fx.in);fx.dispose();}catch(_){}}stage.error=true;s.enabled=false;smooth(stage.dry.gain,1,c);smooth(stage.wet.gain,0,c);console.warn('Advanced FX bypassed',e);return;}}stage.error=false;stage.fx.update(s);smooth(stage.dry.gain,1-s.mix,c);smooth(stage.wet.gain,s.mix,c);
 }else{smooth(stage.dry.gain,1,c);smooth(stage.wet.gain,0,c);if(stage.fx&&stage.timer===null)stage.timer=setTimeout(()=>{stage.timer=null;if(!state[id].enabled||state[id].mix===0)retire(stage);},180);}}
function connect(ctx,out){if(rack){if(rack.ctx===ctx)return rack.input;for(const stage of rack.stages.values())retire(stage);}const input=ctx.createGain(),stages=new Map();let previous=input;for(const id of definitions.keys()){const i=ctx.createGain(),o=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();dry.gain.value=1;wet.gain.value=0;previous.connect(i);i.connect(dry);dry.connect(o);wet.connect(o);stages.set(id,{input:i,out:o,dry,wet,fx:null,timer:null,error:false});previous=o;}previous.connect(out);rack={ctx,input,stages};for(const id of definitions.keys()){sync(id);paint(id);}return input;}
function load(raw){for(const [id,d] of definitions){state[id]=normalize(d,raw?.[id]);sync(id);paint(id);}}
function set(id,key,value){const d=definitions.get(id);if(!d||!(key==='enabled'||Object.hasOwn(d.params,key)))return;state[id]=normalize(d,{...state[id],[key]:value});sync(id);paint(id);}
function paint(id){const el=document.querySelector('[data-afx="'+id+'"]');if(!el)return;const s=state[id],d=definitions.get(id);el.dataset.enabled=String(s.enabled);el.dataset.wet=String(s.enabled&&s.mix>0);const toggle=el.querySelector('[data-afx-enable]');if(toggle){toggle.checked=s.enabled;}const status=el.querySelector('[data-afx-status]');if(status)status.textContent=rack?.stages.get(id)?.error?'UNAVAILABLE · BYPASSED':!s.enabled?'BYPASSED':s.mix===0?'ARMED · DRY':rack?'PROCESSOR ENABLED':'ARMED · PLAY TO INITIALIZE';for(const [k,a] of Object.entries(d.params)){const input=el.querySelector('[data-param="'+k+'"]');if(!input)continue;if(Number(input.value)!==s[k])input.value=s[k];const parent=input.closest('.afx-knob');parent.style.setProperty('--angle',(-135+270*(s[k]-a[0])/(a[1]-a[0]))+'deg');parent.querySelector('output').textContent=d.format(k,s[k]);}}
function init(){for(const [id] of definitions){const el=document.querySelector('[data-afx="'+id+'"]');if(!el)continue;el.querySelector('[data-afx-enable]')?.addEventListener('change',e=>set(id,'enabled',e.target.checked));for(const input of el.querySelectorAll('[data-param]'))input.addEventListener('input',()=>set(id,input.dataset.param,Number(input.value)));el.querySelector('[data-afx-reset]')?.addEventListener('click',()=>{state[id]=normalize(definitions.get(id));sync(id);paint(id);});paint(id);}}
window.dbAdvancedFx={register,connect,snapshot,load,set};
register('vintageVerb',{
 params:{decay:[.4,5.5,2.4],predelay:[0,100,22],diffusion:[0,1,.65],color:[0,1,.55],modulation:[0,1,.22],mix:[0,1,.28]},
 format:(k,v)=>k==='decay'?v.toFixed(1)+' s':k==='predelay'?Math.round(v)+' ms':Math.round(v*100)+'%',
 build(c){const nodes=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},lp=f=>{const n=make('createBiquadFilter');n.type='lowpass';n.frequency.value=f;n.Q.value=.15;return n;};
 const input=gain(1),pre=delay(.12,.022),out=gain(.74),tone=lp(6000),high=make('createBiquadFilter');high.type='highpass';high.frequency.value=110;high.Q.value=.2;input.connect(high);high.connect(pre);pre.connect(tone);
 // Two true Schroeder all-pass diffusers with bounded feedback.
 let last=tone;const diffusion=[];for(const t of [.0067,.0113]){const d=delay(.025,t),sum=gain(1),ff=gain(-.45),fb=gain(.45);last.connect(d);last.connect(ff);ff.connect(sum);d.connect(sum);sum.connect(fb);fb.connect(d);diffusion.push({ff,fb});last=sum;}
 const combs=[],osc=make('createOscillator');osc.frequency.value=.27;const times=[.0297,.0371,.0411,.0533];for(let j=0;j<times.length;j++){const time=times[j],d=delay(.08,time),f=lp(3900),fb=gain(.75),tap=gain(.23),p=make('createStereoPanner'),mod=gain(0);p.pan.value=[-.84,.76,-.34,.42][j];last.connect(d);d.connect(f);f.connect(fb);fb.connect(d);d.connect(tap);tap.connect(p);p.connect(out);osc.connect(mod);mod.connect(d.delayTime);combs.push({time,fb,f,mod,sign:j%2?-1:1});}osc.start();
 return {in:input,out,update(s){smooth(pre.delayTime,Math.max(.001,s.predelay/1000),c);smooth(tone.frequency,1800+10000*s.color,c);const a=.14+.50*s.diffusion;for(const x of diffusion){smooth(x.ff.gain,-a,c);smooth(x.fb.gain,a,c);}for(const x of combs){smooth(x.fb.gain,Math.min(.94,Math.pow(10,-3*x.time/s.decay)),c);smooth(x.f.frequency,1300+6200*s.color,c);smooth(x.mod.gain,x.sign*.00065*s.modulation,c);}},dispose(){try{osc.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};}
});
// 15.8.2 — Warm Reverb: independent early room reflections and damped late diffusion.
register('warmReverb',{
 params:{room:[0,1,.52],warmth:[0,1,.65],decay:[.3,6,2],damping:[0,1,.55],bloom:[0,1,.48],mix:[0,1,.30]},
 format:(k,v)=>k==='decay'?v.toFixed(1)+' s':Math.round(v*100)+'%',
 build(c){
  const nodes=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},filter=(type,f)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=-4;return n;};
  const input=gain(1),hp=filter('highpass',95),shelf=filter('lowshelf',430),early=gain(.38),late=gain(.56),out=gain(.85),color=filter('lowpass',7200);
  input.connect(hp);hp.connect(shelf);shelf.connect(color);early.connect(out);late.connect(out);
  const taps=[.011,.019,.031,.043].map((t,i)=>{const d=delay(.14,t),a=gain([.37,.28,.23,.17][i]),p=make('createStereoPanner');p.pan.value=[-.76,.68,-.41,.5][i];color.connect(d);d.connect(a);a.connect(p);p.connect(early);return {d,t};});
  // Feed-forward late diffusion; independent delay loops avoid inter-cycle gain summation.
  let diffuse=color;for(const t of [.0049,.0083]){const d=delay(.025,t),sum=gain(1),direct=gain(.58),echo=gain(.42);diffuse.connect(direct);direct.connect(sum);diffuse.connect(d);d.connect(echo);echo.connect(sum);diffuse=sum;}
  const lines=[.0313,.0397,.0479,.0611].map((t,i)=>{const d=delay(.18,t),f=filter('lowpass',3800),feedback=gain(.65),inject=gain(.31),tap=gain(.29),p=make('createStereoPanner');p.pan.value=[-.83,.77,-.36,.43][i];diffuse.connect(inject);inject.connect(d);d.connect(f);f.connect(feedback);d.connect(tap);tap.connect(p);p.connect(late);return {d,f,feedback,t};});
  lines.forEach(x=>x.feedback.connect(x.d));
  return {in:input,out,update(s){const scale=.55+1.3*s.room; smooth(shelf.gain,-1+5*s.warmth,c);smooth(color.frequency,11500-6500*s.warmth,c);for(const x of taps)smooth(x.d.delayTime,x.t*scale,c);for(const x of lines){const t=x.t*scale;smooth(x.d.delayTime,t,c);smooth(x.f.frequency,1100+8500*Math.pow(1-s.damping,1.4),c);smooth(x.feedback.gain,Math.min(.94,Math.pow(10,-3*t/s.decay)),c);}smooth(early.gain,.60-.38*s.bloom,c);smooth(late.gain,.32+.55*s.bloom,c);},dispose(){for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
// 15.8.3 — DarkNShimmer: dark resonance plus dual-head pitch-shifted harmonic atmosphere.
register('darkNShimmer',{
 params:{darkness:[0,1,.65],shimmer:[0,1,.48],ascension:[0,3,1],abyss:[.5,8,3.8],motion:[0,1,.28],bloom:[0,1,.45],feedback:[0,1,.32],mix:[0,1,.35]},
 format:(k,v)=>k==='abyss'?v.toFixed(1)+' s':k==='ascension'?('+'+[7,12,19,24][Math.round(v)]+' st'):Math.round(v*100)+'%',
 build(c){
 const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},filter=(type,f)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=-3;return n;};
 const input=gain(1),hp=filter('highpass',100),dark=filter('lowpass',2500),darkOut=gain(.72),shimmerOut=gain(.4),out=gain(.48);input.connect(hp);hp.connect(dark);darkOut.connect(out);shimmerOut.connect(out);
 // Independent damped late reflection loops, no matrix feedback summation.
 const lines=[.0473,.0617,.0739,.0893].map((t,i)=>{const d=delay(.15,t),f=filter('lowpass',2300),fb=gain(.65),send=gain(.23),tap=gain(.27),pan=make('createStereoPanner');pan.pan.value=[-.86,.81,-.34,.45][i];dark.connect(send);send.connect(d);d.connect(f);f.connect(fb);fb.connect(d);d.connect(tap);tap.connect(pan);pan.connect(darkOut);return {t,f,fb};});
 // A dual moving-delay pitch shifter, with complementary Hann crossfades at the delay resets.
 // Both channels stay stereo; no recording, worklet or granular voice allocation.
 const pitchInput=filter('lowpass',6500),pitched=gain(.85),heads=[],window=.085,N=4096;
 hp.connect(pitchInput);
 for(let i=0;i<2;i++){
  const d=delay(.12,.008),a=gain(0),ramp=c.createBuffer(1,N,c.sampleRate),env=c.createBuffer(1,N,c.sampleRate);
  const rv=ramp.getChannelData(0),ev=env.getChannelData(0);
  for(let j=0;j<N;j++){const phase=(j/N+i*.5)%1;rv[j]=window*(1-phase);ev[j]=.5-.5*Math.cos(2*Math.PI*phase);}
  const rs=make('createBufferSource'),es=make('createBufferSource');rs.buffer=ramp;es.buffer=env;rs.loop=es.loop=true;
  const rate=(Math.pow(2,12/12)-1)*N/(window*c.sampleRate);rs.playbackRate.value=es.playbackRate.value=rate;
  rs.connect(d.delayTime);es.connect(a.gain);pitchInput.connect(d);d.connect(a);a.connect(pitched);heads.push({rs,es});sources.push(rs,es);
 }
 const now=c.currentTime;for(const src of sources)src.start(now);
 const bright=filter('lowpass',6500),shHP=filter('highpass',180),bloomDirect=gain(.5),bloomLate=gain(.5);pitched.connect(shHP);shHP.connect(bright);
 // Recirculation is after pitch shift: repeats pitched material without runaway octave stacking.
 const shLines=[.083,.117,.149].map((t,i)=>{const d=delay(.32,t),f=filter('lowpass',5200),fb=gain(.45),send=gain(.26),pan=make('createStereoPanner');pan.pan.value=[-.72,.74,.05][i];bright.connect(send);send.connect(d);d.connect(f);f.connect(fb);fb.connect(d);d.connect(pan);pan.connect(bloomLate);return {d,f,fb,t};});
 const onset=delay(.25,.035);bright.connect(onset);onset.connect(bloomDirect);bloomDirect.connect(shimmerOut);bloomLate.connect(shimmerOut);
 const lfo=make('createOscillator');lfo.frequency.value=.18;const mods=shLines.map((x,i)=>{const g=gain(0);lfo.connect(g);g.connect(x.d.delayTime);return {g,sign:i%2?-1:1};});lfo.start(now);sources.push(lfo);
 let lastInterval=12;
 return {in:input,out,update(s){
  smooth(dark.frequency,950+5500*Math.pow(1-s.darkness,1.7),c);smooth(darkOut.gain,.80-.22*s.shimmer,c);
  for(const x of lines){smooth(x.f.frequency,850+5200*Math.pow(1-s.darkness,1.6),c);smooth(x.fb.gain,Math.min(.94,Math.pow(10,-3*x.t/s.abyss)),c);}
  const interval=[7,12,19,24][Math.round(s.ascension)];if(interval!==lastInterval){lastInterval=interval;const rate=(Math.pow(2,interval/12)-1)*N/(window*c.sampleRate);for(const x of heads){smooth(x.rs.playbackRate,rate,c);smooth(x.es.playbackRate,rate,c);}}
  smooth(shimmerOut.gain,s.shimmer*.85,c);smooth(bright.frequency,2500+6500*s.bloom,c);smooth(onset.delayTime,.012+.13*s.bloom,c);smooth(bloomDirect.gain,.68-.48*s.bloom,c);smooth(bloomLate.gain,.25+.60*s.bloom,c);
  for(const x of shLines){smooth(x.fb.gain,Math.min(.84,(.20+.64*s.feedback)*Math.pow(10,-1.2*x.t/s.abyss)),c);smooth(x.f.frequency,3000+4300*s.bloom,c);}
  smooth(lfo.frequency,.12+.48*s.motion,c);for(const x of mods)smooth(x.g.gain,x.sign*.0018*s.motion,c);
 },dispose(){for(const src of sources)try{src.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
// 15.8.4 — Space Echo: stereo magnetic tape-inspired delay, bounded feedback.
register('spaceEcho',{
 params:{echoTime:[60,900,320],feedback:[0,1,.38],age:[0,1,.35],wow:[0,1,.22],flutter:[0,1,.15],saturation:[0,1,.32],spread:[0,1,.55],mix:[0,1,.30]},
 format:(k,v)=>k==='echoTime'?Math.round(v)+' ms':Math.round(v*100)+'%',
 build(c){
  const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},filter=(type,f)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=-6;return n;};
  const input=gain(1),split=make('createChannelSplitter',2),merge=make('createChannelMerger',2),out=gain(.84);
  input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers';input.connect(split);merge.connect(out);
  const wow=make('createOscillator'),flutter=make('createOscillator');wow.frequency.value=.32;flutter.frequency.value=5.9;
  // Passive saturation curve: derivative never exceeds one, even at maximum drive.
  const N=2049,curve=new Float32Array(N);for(let i=0;i<N;i++){const x=i/(N-1)*2-1;curve[i]=Math.tanh(2.4*x)/2.4;}
  const guardCurve=new Float32Array(N);for(let i=0;i<N;i++){const x=i/(N-1)*2-1,a=Math.abs(x);guardCurve[i]=Math.sign(x)*(a<=.65?a:.65+.30*Math.tanh((a-.65)/.30));}
  const lines=[];
  for(let i=0;i<2;i++){
   const d=make('createDelay',1.2);d.delayTime.value=.32;const hp=filter('highpass',80),lp=filter('lowpass',6500),fb=gain(0),send=gain(.85),clean=gain(.8),colored=gain(.2),shaper=make('createWaveShaper'),guard=make('createWaveShaper'),sum=gain(1),wg=gain(0),fg=gain(0);
   guard.curve=guardCurve;guard.oversample='2x';shaper.curve=curve;shaper.oversample='2x';split.connect(send,i);send.connect(d);d.connect(hp);hp.connect(lp);lp.connect(clean);lp.connect(shaper);shaper.connect(colored);clean.connect(sum);colored.connect(sum);sum.connect(guard);guard.connect(fb);fb.connect(d);guard.connect(merge,0,i);wow.connect(wg);wg.connect(d.delayTime);flutter.connect(fg);fg.connect(d.delayTime);lines.push({d,hp,lp,fb,clean,colored,wg,fg,sign:i===0?-1:1});
  }
  wow.start();flutter.start();sources.push(wow,flutter);
  return {in:input,out,update(s){
   const t=s.echoTime/1000;
   for(const x of lines){smooth(x.d.delayTime,t*(1+x.sign*.105*s.spread),c);smooth(x.fb.gain,.88*s.feedback,c);smooth(x.hp.frequency,45+245*s.age,c);smooth(x.lp.frequency,1200+11800*Math.pow(1-s.age,1.65),c);smooth(x.clean.gain,1-s.saturation*.86,c);smooth(x.colored.gain,s.saturation*.86,c);smooth(x.wg.gain,x.sign*.0038*s.wow,c);smooth(x.fg.gain,x.sign*.00065*s.flutter,c);}
  },dispose(){for(const src of sources)try{src.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
// 15.8.5 — VisionSpark Chorus. One event model for the audio and procedural display.
const visionLive={ctx:null,events:[],active:false,raf:0};
function visionEvent(s,t,random=Math.random){
 const n=Math.round(s.voices),period=1/s.rate,duration=period*(.40+.54*s.ember),attack=Math.min(duration*.26,.009+.13*(1-s.ignition));
 const vary=(base,amount)=>base+(random()*2-1)*amount*s.variation;
 const voices=Array.from({length:n},(_,i)=>{
  const side=n===1?0:(2*i/(n-1)-1),direction=clamp(vary(side,.42),-1,1);
  return {direction,pan:direction*s.spread,travel:clamp(vary(.75,.28),.4,1.1),rise:clamp(vary(.76,.23),.4,1),phase: vary(i*2.399963,Math.PI),speed:clamp(vary(1,.45),.5,1.5),hue:[190,278,44,310,207,158,260,22][i],strength:clamp(vary(1,.35),.6,1.35)};
 });
 return {t,period,duration,attack,voices,depth:s.depth,expansion:s.expansion,flutter:s.flutter,spread:s.spread,ember:s.ember,variation:s.variation};
}
function visionShape(e,v,elapsed){
 const u=clamp(elapsed/e.duration,0,1),rise=Math.min(1,elapsed/e.attack),fade=Math.pow(Math.max(0,1-u),.65+1.8*(1-e.ember));
 const flutter=1-.40*e.flutter*(.5+.5*Math.sin(2*Math.PI*(7+5*v.speed)*elapsed+v.phase))*Math.pow(u,.65);
 const fizz=1-.30*e.flutter*Math.pow(u,2)*Math.pow(.5+.5*Math.sin(2*Math.PI*(19+v.speed*9)*elapsed+v.phase+1.4*Math.sin(2*Math.PI*11*elapsed)),3);
 const envelope=Math.max(0,rise)*fade*flutter*fizz;
 const outward=1-Math.exp(-u*(5+7*e.expansion));
 const drift=Math.sin(v.phase+2*Math.PI*(.55+v.speed*.45)*elapsed)*(.001+.006*e.depth)*e.depth;
 const delay=.014+(.003+.024*e.expansion)*v.travel*outward+(v.direction*.008*e.depth)*outward+drift+.0016*e.flutter*Math.sin(2*Math.PI*(6+v.speed*4)*elapsed+v.phase);
 return {u,envelope,outward,delay:clamp(delay,.004,.085)};
}
function visionDraw(){
 if(visionLive.raf)return;
 const el=document.querySelector('[data-afx="visionSpark"]'),canvas=el?.querySelector('.vision-display');if(!el||!canvas)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;let last=0;
 function frame(ms){visionLive.raf=0;if(!visionLive.active||!visionLive.ctx||document.hidden||!el.open||!el.getClientRects().length)return;
  const rect=canvas.getBoundingClientRect();if(rect.width<2||rect.height<2||rect.bottom<0||rect.top>innerHeight)return;
  const eco=document.getElementById('dbVisualQuality')?.value==='eco'||document.getElementById('dbInstrumentShell')?.dataset.livingQuality==='eco'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(ms-last>=(eco?65:33)){
   last=ms;const scale=Math.min(devicePixelRatio||1,eco?1:1.5),w=Math.round(rect.width*scale),h=Math.round(rect.height*scale);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   ctx.fillStyle='#070911';ctx.fillRect(0,0,w,h);const t=visionLive.ctx.currentTime;
   // No decorative sparks: every visible trajectory comes from an audio burst.
   for(const e of visionLive.events){const dt=t-e.t;if(dt<0||dt>=e.duration)continue;
    for(const v of e.voices){const sh=visionShape(e,v,dt),originX=w*.5,originY=h*.84;
     function position(at){const z=visionShape(e,v,Math.max(0,at)),x=originX+v.direction*w*(.16+.29*e.spread)*z.outward*(.4+.6*e.expansion),y=originY-h*(.48+.26*v.rise)*z.outward*v.travel+h*.43*z.u*z.u;return [x,y];}
     const [x,y]=position(dt),tail=Math.min(dt,Math.min(.70,e.duration*.82)),segments=eco?4:12;
     for(let j=segments;j>0;j--){const a=dt-tail*j/segments,b=dt-tail*(j-1)/segments,[ax,ay]=position(a),[bx,by]=position(b),fade=(1-(j-1)/segments)*Math.pow(Math.max(0,1-sh.u),.7),power=Math.min(1,fade*(.75+1.1*sh.envelope));ctx.strokeStyle=`hsla(${v.hue},100%,65%,${power*.55})`;ctx.lineWidth=(eco?1:4.2*scale)*(.4+.6*fade);ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();if(!eco){ctx.strokeStyle=`hsla(${v.hue},100%,85%,${Math.min(1,power*1.1)})`;ctx.lineWidth=Math.max(.7,scale*.8);ctx.stroke();}}
     ctx.fillStyle=`hsla(${v.hue},100%,80%,${Math.min(1,sh.envelope*1.9)})`;ctx.beginPath();ctx.arc(x,y,Math.max(1,3*scale*Math.sqrt(sh.envelope)),0,Math.PI*2);ctx.fill();
     if(!eco){for(let j=1;j<=7;j++){const at=dt-j*.032;if(at<0)continue;const [tx,ty]=position(at);ctx.fillStyle=`hsla(${v.hue+j*7},95%,67%,${sh.envelope*(1-j*.11)})`;ctx.fillRect(tx+(Math.sin(v.phase+j*3+dt*15)*j*e.flutter*2),ty+j*j*.55,1.5*scale,1.5*scale);if(j%2===0){ctx.beginPath();ctx.arc(tx+Math.cos(v.phase+j*2.4)*j*2.4,ty+j*j*.33,Math.max(.5,scale*(1-j*.09)),0,Math.PI*2);ctx.fill();}}}
    }
    if(dt<e.attack*1.6){const glow=Math.max(0,1-dt/(e.attack*1.6));ctx.fillStyle=`rgba(225,210,255,${glow*.7})`;ctx.beginPath();ctx.arc(w*.5,h*.84,Math.max(1,glow*8*scale),0,Math.PI*2);ctx.fill();}
   }
  }
  if(visionLive.events.some(e=>e.t+e.duration>visionLive.ctx.currentTime))visionLive.raf=requestAnimationFrame(frame);
 }
 visionLive.raf=requestAnimationFrame(frame);
}
function visionWakeDisplay(){const el=document.querySelector('[data-afx="visionSpark"]');if(!el)return;const canvas=el.querySelector('.vision-display');if(!canvas)return;const clear=()=>{const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#070911';ctx.fillRect(0,0,canvas.width,canvas.height);}};el.addEventListener('toggle',()=>{if(el.open)visionDraw();else clear();});document.addEventListener('visibilitychange',()=>{if(!document.hidden)visionDraw();});if('IntersectionObserver' in window){new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))visionDraw();}).observe(canvas);}else window.addEventListener('scroll',visionDraw,{passive:true,capture:true});}
register('visionSpark',{
 params:{rate:[.2,3,1],depth:[0,1,.55],spread:[0,1,.8],mix:[0,1,.35],voices:[2,8,5],ignition:[0,1,.8],expansion:[0,1,.7],flutter:[0,1,.35],ember:[0,1,.7],variation:[0,1,.55]},
 format:(k,v)=>k==='rate'?v.toFixed(1)+' Hz':k==='voices'?String(Math.round(v)):Math.round(v*100)+'%',
 build(c){
  const nodes=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;};
  const input=gain(1),sum=gain(1.18),out=gain(.9),an=make('createAnalyser');an.fftSize=256;input.connect(an);const sample=new Float32Array(an.fftSize);
  const lines=Array.from({length:8},()=>{const delay=make('createDelay',.12),amp=gain(0),pan=make('createStereoPanner');delay.delayTime.value=.018;input.connect(delay);delay.connect(amp);amp.connect(pan);pan.connect(sum);return {delay,amp,pan};});
  const guard=make('createWaveShaper'),curve=new Float32Array(2049);for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<.7?a:.7+.23*Math.tanh((a-.7)/.23));}guard.curve=curve;sum.connect(guard);guard.connect(out);
  let s=null,next=0,disposed=false,timer=null;const offline=typeof c.startRendering==='function';
  function schedule(e){const n=e.voices.length,N=Math.max(96,Math.ceil(e.duration*180));for(let i=0;i<8;i++){const x=lines[i],v=e.voices[i];if(!v){x.amp.gain.setValueAtTime(0,e.t);continue;}const a=new Float32Array(N),d=new Float32Array(N),p=new Float32Array(N);for(let j=0;j<N;j++){const elapsed=e.duration*j/(N-1),sh=visionShape(e,v,elapsed);a[j]=sh.envelope*v.strength/(Math.sqrt(n)*1.55);d[j]=sh.delay;p[j]=v.pan*sh.outward;}a[0]=a[N-1]=0;x.amp.gain.setValueCurveAtTime(a,e.t,e.duration);x.delay.delayTime.setValueCurveAtTime(d,e.t,e.duration);x.pan.pan.setValueCurveAtTime(p,e.t,e.duration);}if(!offline){visionLive.events.push(e);visionDraw();}}
  function tick(){if(disposed||!s||c.state!=='running')return;const now=c.currentTime;visionLive.events=visionLive.events.filter(e=>e.t+e.duration>now-.15);an.getFloatTimeDomainData(sample);let peak=0;for(let i=0;i<sample.length;i++)peak=Math.max(peak,Math.abs(sample[i]));if(peak<.0007){if(next<now)next=now+.025;return;}if(next<now+.015)next=now+.025;if(next<=now+.085){const e=visionEvent(s,next);schedule(e);next=e.t+e.period;}}
  if(!offline){visionLive.ctx=c;visionLive.active=true;visionLive.events=[];timer=setInterval(tick,30);}
  let offlineScheduled=false;
  return {in:input,out,update(p){s={...p,voices:Math.round(p.voices)};if(offline&&!offlineScheduled){offlineScheduled=true;for(let t=.025;t<c.length/c.sampleRate;t+=1/s.rate)schedule(visionEvent(s,t));}else if(!offline)tick();},dispose(){disposed=true;if(timer!==null)clearInterval(timer);if(!offline&&visionLive.ctx===c){visionLive.active=false;visionLive.events=[];if(visionLive.raf)cancelAnimationFrame(visionLive.raf);visionLive.raf=0;const cv=document.querySelector('.vision-display'),g=cv?.getContext('2d');if(g){g.fillStyle='#070911';g.fillRect(0,0,cv.width,cv.height);}}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',visionWakeDisplay,{once:true});else visionWakeDisplay();

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
