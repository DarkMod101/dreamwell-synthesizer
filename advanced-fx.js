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
// 15.8.5a — DreadSpace: shadow detuning, slow pressure and independent damped reflections.
register('dreadSpace',{
 params:{presence:[0,1,.64],dread:[0,1,.70],drift:[0,1,.35],spread:[0,1,.8],smear:[0,1,.6],pulse:[0,1,.28],abyss:[0,1,.65],decay:[.5,10,5.5],instability:[0,1,.4],mix:[0,1,.36]},
 format:(k,v)=>k==='decay'?v.toFixed(1)+' s':Math.round(v*100)+'%',
 build(c){
 const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},filter=(type,f,q=.4)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=q;return n;};
 const input=gain(1),hp=filter('highpass',55),dark=filter('lowpass',2800),shadow=gain(.5),wash=gain(.5),sum=gain(1),out=gain(.82),pressure=gain(.8),guard=make('createWaveShaper');
 const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.83*Math.tanh(x*1.25);};guard.curve=curve;input.connect(hp);hp.connect(dark);shadow.connect(sum);wash.connect(sum);sum.connect(pressure);pressure.connect(guard);guard.connect(out);
 // The material is the instrument itself, not a noise generator or rhythmic eruption.
 const wander=Array.from({length:4},(_,i)=>{const t=[.024,.039,.056,.078][i],d=delay(.16,t),amp=gain(.23),pan=make('createStereoPanner'),lfo=make('createOscillator'),mod=gain(0),lfo2=make('createOscillator'),mod2=gain(0),f=filter('lowpass',3300);lfo.type='sine';lfo.frequency.value=[.071,.113,.163,.239][i];lfo2.type='sine';lfo2.frequency.value=[.39,.57,.83,1.07][i];dark.connect(d);d.connect(f);f.connect(amp);amp.connect(pan);pan.connect(shadow);lfo.connect(mod);mod.connect(d.delayTime);lfo2.connect(mod2);mod2.connect(d.delayTime);lfo.start();lfo2.start();sources.push(lfo,lfo2);return{d,t,amp,pan,mod,mod2,lfo,lfo2,f,side:[-.94,.88,-.36,.42][i]};});
 // Independent bounded loops prevent matrix feedback summation.
 const lines=[.071,.097,.137,.183].map((t,i)=>{const d=delay(.40,t),send=gain(.18),f=filter('lowpass',1900),fb=gain(.5),tap=gain(.24),pan=make('createStereoPanner');dark.connect(send);shadow.connect(send);send.connect(d);d.connect(f);f.connect(fb);fb.connect(d);d.connect(tap);tap.connect(pan);pan.connect(wash);return{d,t,send,f,fb,tap,pan,side:[-.85,.79,-.43,.48][i]};});
 const breath=make('createOscillator'),breathDepth=gain(0);breath.type='sine';breath.frequency.value=.115;breath.connect(breathDepth);breathDepth.connect(pressure.gain);breath.start();sources.push(breath);
 return{in:input,out,update(s){smooth(hp.frequency,45+35*s.dread,c);smooth(dark.frequency,650+7400*Math.pow(1-s.dread,1.5),c);smooth(shadow.gain,.12+.68*s.presence,c);smooth(wash.gain,.15+.66*s.smear,c);smooth(pressure.gain,.83-.20*s.pulse,c);smooth(breathDepth.gain,.14*s.pulse,c);smooth(breath.frequency,.07+.20*s.pulse,c);for(const [i,x] of wander.entries()){smooth(x.d.delayTime,x.t*(.8+.45*s.abyss),c);smooth(x.mod.gain,(.0004+.012*s.drift)*(1+i*.10),c);smooth(x.mod2.gain,.0035*s.instability,c);smooth(x.lfo.frequency,[.071,.113,.163,.239][i]*(.75+.75*s.instability),c);smooth(x.lfo2.frequency,[.39,.57,.83,1.07][i]*(.65+.9*s.instability),c);smooth(x.pan.pan,x.side*s.spread,c);smooth(x.f.frequency,950+5500*(1-s.dread),c);}for(const x of lines){const t=x.t*(.68+.95*s.abyss);smooth(x.d.delayTime,t,c);smooth(x.fb.gain,Math.min(.88,Math.pow(10,-3*t/s.decay)),c);smooth(x.f.frequency,650+4600*(1-s.dread),c);smooth(x.send.gain,.09+.13*s.smear,c);smooth(x.pan.pan,x.side*s.spread,c);}},dispose(){for(const src of sources)try{src.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
// 15.8.6 — Ultra Metal Stomp. Independent pre-EQ, dual nonlinear paths, post-EQ and cabinet filtering.
register('ultraMetalStomp',{
 params:{drive:[0,1,.62],tight:[0,1,.78],crush:[0,1,.20],character:[0,5,0],tone:[0,1,.55],cabinet:[0,1,.72],output:[-18,6,-3],mix:[0,1,.8]},
 format:(k,v)=>k==='character'?['TIGHT','INDUSTRIAL','DOOM','GRIND','BLACKENED','LEAD'][Math.round(v)]:k==='output'?`${v>0?'+':''}${Number(v.toFixed(1))} dB`:Math.round(v*100)+'%',
 build(c){
  const nodes=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;};
  const gain=v=>{const n=make('createGain');n.gain.value=v;return n;};
  const filter=(type,f,q=.707,db=0)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=q;n.gain.value=db;return n;};
  const shaper=(fn,oversample='2x')=>{const n=make('createWaveShaper');const a=new Float32Array(4097);for(let i=0;i<a.length;i++)a[i]=fn(i/(a.length-1)*2-1);n.curve=a;n.oversample=oversample;return n;};
  const input=gain(1),hp=filter('highpass',95),preLow=filter('lowshelf',190,.7,-4),bite=filter('peaking',1050,.85,3),preGain=gain(8);
  // Odd, compressed high-gain path and asymmetric industrial tube-like path. Both are static; voicing changes crossfade smoothly.
  const modern=shaper(x=>Math.tanh(x*2.3)/Math.tanh(2.3)),industrial=shaper(x=>{const b=.17;return (Math.tanh(2.8*(x+b))-Math.tanh(2.8*b))*.72;}),modernMix=gain(.85),industrialMix=gain(.15),merge=gain(1),stageGain=gain(1.25),hard=shaper(x=>Math.max(-.82,Math.min(.82,1.75*x))),soft=shaper(x=>Math.tanh(1.4*x)),hardMix=gain(.18),softMix=gain(.82),post=gain(1);
  const dc=filter('highpass',32),body=filter('lowshelf',180,.7,1),mid=filter('peaking',760,.9,-2),presence=filter('peaking',2500,.9,2),air=filter('highshelf',3700,.7,-2);
  const cabinetHP=filter('highpass',80),cabinetBump=filter('peaking',135,1.1,2),cabinetNotch=filter('peaking',430,1,-3),cabinetLP=filter('lowpass',4700,.707),cabinetLP2=filter('lowpass',5500,.707),cabMix=gain(.72),directMix=gain(.28),sum=gain(1),level=gain(.7),guard=shaper(x=>.96*Math.tanh(1.2*x),'none'),out=gain(1);
  input.connect(hp);hp.connect(preLow);preLow.connect(bite);bite.connect(preGain);preGain.connect(modern);preGain.connect(industrial);modern.connect(modernMix);industrial.connect(industrialMix);modernMix.connect(merge);industrialMix.connect(merge);merge.connect(stageGain);stageGain.connect(hard);stageGain.connect(soft);hard.connect(hardMix);soft.connect(softMix);hardMix.connect(post);softMix.connect(post);post.connect(dc);dc.connect(body);body.connect(mid);mid.connect(presence);presence.connect(air);air.connect(directMix);directMix.connect(sum);air.connect(cabinetHP);cabinetHP.connect(cabinetBump);cabinetBump.connect(cabinetNotch);cabinetNotch.connect(cabinetLP);cabinetLP.connect(cabinetLP2);cabinetLP2.connect(cabMix);cabMix.connect(sum);sum.connect(level);level.connect(guard);guard.connect(out);
  // Original genre-inspired voicings, not models of particular equipment or recordings.
  const modes=[
   {hp:78,low:-6,bite:5,biteHz:1250,asym:.08,drive:1.15,hard:.28,body:1,mid:-2,midHz:680,pres:3,cab:4700},
   {hp:55,low:-2,bite:3,biteHz:850,asym:.73,drive:1.03,hard:.18,body:3,mid:2,midHz:1050,pres:1,cab:3950},
   {hp:29,low:3,bite:-1,biteHz:650,asym:.54,drive:1.12,hard:.25,body:5,mid:1,midHz:410,pres:-2,cab:2700},
   {hp:105,low:-3,bite:6,biteHz:1700,asym:.55,drive:1.22,hard:.63,body:0,mid:3,midHz:1400,pres:4,cab:5300},
   {hp:88,low:-5,bite:4,biteHz:1900,asym:.25,drive:1.1,hard:.48,body:-2,mid:-4,midHz:720,pres:5,cab:6100},
   {hp:45,low:-1,bite:3,biteHz:950,asym:.40,drive:.83,hard:.08,body:1,mid:4,midHz:1200,pres:2,cab:4400}
  ];
  return {in:input,out,update(s){const m=modes[Math.round(s.character)]||modes[0];smooth(hp.frequency,m.hp+125*s.tight,c);smooth(preLow.gain,m.low-7*s.tight,c);smooth(bite.frequency,m.biteHz,c);smooth(bite.gain,m.bite+2*s.tight,c);smooth(preGain.gain,m.drive*(1.1+15*Math.pow(s.drive,1.7)),c);smooth(modernMix.gain,1-m.asym,c);smooth(industrialMix.gain,m.asym,c);smooth(stageGain.gain,1+1.5*s.crush,c);const h=Math.min(.94,m.hard+.62*s.crush);smooth(hardMix.gain,h,c);smooth(softMix.gain,1-h,c);smooth(body.gain,m.body,c);smooth(mid.frequency,m.midHz,c);smooth(mid.gain,m.mid,c);smooth(presence.gain,m.pres+4*(s.tone-.5),c);smooth(air.gain,-9+15*s.tone,c);smooth(cabinetHP.frequency,48+50*s.tight,c);smooth(cabinetBump.gain,1+2*s.cabinet,c);smooth(cabinetLP.frequency,m.cab*(.7+.65*s.tone),c);smooth(cabinetLP2.frequency,m.cab*(.9+.5*s.tone),c);smooth(cabMix.gain,s.cabinet,c);smooth(directMix.gain,1-s.cabinet,c);smooth(level.gain,.68*Math.pow(10,s.output/20),c);},dispose(){for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});

// Separate living-eye layer. No audio nodes or polling needed for the animation.
function dreadMount(){
 const el=document.querySelector('[data-afx="dreadSpace"]'),cv=el?.querySelector('.dread-display'),g=cv?.getContext('2d');if(!g)return;
 let raf=0,last=0,visible=false,clock=0,previous=0;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const makeEye=(x,y,w,h,seed,ornament=false)=>({x,y,w,h,seed,ornament,next:1+seed*.79,blink:-10,gx:0,gy:0,tx:0,ty:0,target:seed*.41});
 // Positions are relative to the original top artwork; each eye has its own motion and blink clock.
 const eyes=[makeEye(.079,.162,.065,.11,1,true),makeEye(.921,.162,.065,.11,2,true),makeEye(.5,.4,.035,.055,3,true),makeEye(.24,.58,.052,.087,4),makeEye(.50,.575,.084,.14,5),makeEye(.683,.555,.045,.077,6),makeEye(.826,.712,.066,.12,7),makeEye(.682,.826,.047,.080,8),makeEye(.356,.76,.035,.059,9),makeEye(.20,.46,.022,.04,10),makeEye(.382,.44,.024,.042,11),makeEye(.76,.51,.019,.034,12),makeEye(.575,.68,.018,.035,13),makeEye(.29,.84,.017,.031,14)];
 const random=(e,t)=>{const n=Math.sin(e.seed*127.1+t*311.7)*43758.5453;return n-Math.floor(n);};
 function eye(e,x,y,w,h,t,wet,still){
  if(!still){if(t>=e.target){e.target=t+1.3+random(e,t)*4.9;e.tx=(random(e,t+1)-.5)*.78;e.ty=(random(e,t+2)-.5)*.36;}e.gx+=(e.tx-e.gx)*.11;e.gy+=(e.ty-e.gy)*.11;if(t>e.next){e.blink=t;e.next=t+2.3+random(e,t+4)*7;}}
  const blink=still?1:(t-e.blink<.28?Math.max(.035,Math.abs((t-e.blink)/.14-1)):1),r=h*blink/2;
  const opacity=e.ornament?.96:(wet?.87:.62)*(.72+.28*Math.sin(t*.53+e.seed));
  g.save();g.translate(x,y);g.globalAlpha=opacity;g.beginPath();g.moveTo(-w/2,0);g.quadraticCurveTo(0,-r*1.85,w/2,0);g.quadraticCurveTo(0,r*1.85,-w/2,0);g.closePath();g.clip();
  let bg=g.createRadialGradient(0,0,0,0,0,w*.55);bg.addColorStop(0,'#a8b9a1');bg.addColorStop(.35,'#596957');bg.addColorStop(1,'#07080b');g.fillStyle=bg;g.fillRect(-w/2,-h,w,h*2);
  const px=e.gx*w*.32,py=e.gy*h*.4,ir=h*.58;let iris=g.createRadialGradient(px,py,ir*.13,px,py,ir);iris.addColorStop(0,'#111712');iris.addColorStop(.36,'#c6d6b6');iris.addColorStop(.7,'#7d967a');iris.addColorStop(1,'#18221d');g.fillStyle=iris;g.beginPath();g.arc(px,py,ir,0,Math.PI*2);g.fill();
  // Fine deterministic radial fibres; pupils and irises translate together within the lid.
  for(let i=0;i<24;i++){const a=i*Math.PI/12+e.seed,rad=ir*(.39+.16*Math.sin(i*9+e.seed));g.strokeStyle=i%2?'#e1e8c85c':'#242a22a3';g.lineWidth=Math.max(.35,w*.012);g.beginPath();g.moveTo(px+Math.cos(a)*rad,py+Math.sin(a)*rad);g.lineTo(px+Math.cos(a+.06)*ir*.94,py+Math.sin(a+.06)*ir*.94);g.stroke();}
  g.fillStyle='#080a0a';g.beginPath();g.ellipse(px,py,ir*.18,ir*.91,0,0,Math.PI*2);g.fill();g.fillStyle='#e7efd4b0';g.beginPath();g.ellipse(px-ir*.22,py-ir*.35,ir*.11,ir*.15,-.4,0,Math.PI*2);g.fill();g.restore();
 }
 function active(){return el.open&&visible&&!document.hidden&&el.getClientRects().length>0;}
 function render(ts){raf=0;if(!active()){previous=0;return;}const eco=document.getElementById('dbVisualQuality')?.value==='eco'||document.getElementById('dbInstrumentShell')?.dataset.livingQuality==='eco';if(previous)clock+=Math.min(.10,(ts-previous)/1000);previous=ts;const still=reduce.matches;const interval=eco?100:50;
 if(ts-last>=interval||still){last=ts;const r=cv.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,eco?1:1.35),w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}g.clearRect(0,0,w,h);const portrait=getComputedStyle(el.querySelector('.afx-face-narrow')).display!=='none',topH=h*(portrait?560/3400:420/1450),wet=el.dataset.wet==='true',t=still?0:clock;
  for(const e of eyes)eye(e,e.x*w,e.y*topH,e.w*w,e.h*topH,t,wet,still);
  // Slow translucent fog veils only the viewing chamber; no flashing or sudden jumps.
  g.save();g.beginPath();g.rect(w*.13,topH*.40,w*.74,topH*.55);g.clip();for(let i=0;i<(eco?2:4);i++){const x=w*(.19+.62*(.5+.5*Math.sin(t*.11+i*2.2))),y=topH*(.68+.12*Math.sin(t*.09+i)),rad=w*(.14+i*.018),fog=g.createRadialGradient(x,y,0,x,y,rad);fog.addColorStop(0,wet?'rgba(147,170,162,.13)':'rgba(113,133,127,.08)');fog.addColorStop(1,'rgba(90,108,100,0)');g.fillStyle=fog;g.fillRect(x-rad,y-rad,rad*2,rad*2);}g.restore();
  // Embedded rail ornaments gain independent moving pupils, too.
  // Measured apertures on each native faceplate, independent of the knob grid.
  const sockets=portrait?[[86,1931,56,34],[1114,1931,56,34],[600,3334,72,39]]:[[120,874,88,48],[1552,874,88,48],[836,1369,116,52]];
  const nativeW=portrait?1200:1672,nativeH=portrait?3400:1450;
  for(const [j,[x,y,ew,eh]] of sockets.entries())eye(railEyes[j],x*w/nativeW,y*h/nativeH,ew*w/nativeW,eh*h/nativeH,t,wet,still);
 }
 if(!still)raf=requestAnimationFrame(render);
 }
 const railEyes=[makeEye(0,0,0,0,15,true),makeEye(0,0,0,0,16,true),makeEye(0,0,0,0,17,true)];
 function wake(){if(!raf&&active())raf=requestAnimationFrame(render);}
 function sleep(){if(raf)cancelAnimationFrame(raf);raf=0;previous=0;}
 el.addEventListener('toggle',()=>{if(el.open)wake();else sleep();});document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());window.addEventListener('resize',wake,{passive:true});reduce.addEventListener?.('change',()=>{sleep();wake();});
 if('IntersectionObserver'in window){new IntersectionObserver(e=>{visible=e[0].isIntersecting;visible?wake():sleep();}).observe(cv);}else{visible=true;wake();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',dreadMount,{once:true});else dreadMount();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
