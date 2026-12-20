/* Dream Binder 15.8.0/1 — shared stereo insert, Vintage Verb. */
(()=>{'use strict';
const definitions=new Map(), state={}; let rack=null,guitarRack=null, stompMemory=null, pumpMemory=null, realmMemory=null, realmVisual=null, vintageMemory=null, gateMemory=null, gateVisual=null, dreadMemory=null, shimmerMemory=null, echoMemory=null, plateMemory=null, warmMemory=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smooth(p,v,c){const t=c.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(v,t,.022);}
function normalize(d,p){const s={enabled:p?.enabled===true};for(const [k,a] of Object.entries(d.params)){const n=p?.[k]==null?NaN:Number(p[k]);s[k]=clamp(Number.isFinite(n)?n:a[2],a[0],a[1]);}return s;}
function register(id,d){if(rack||definitions.has(id))throw Error('FX registration closed');definitions.set(id,d);state[id]=normalize(d);}
function snapshot(){return Object.fromEntries([...definitions].map(([id])=>[id,{...state[id]}]));}
function retire(stage){if(stage.timer!==null){clearTimeout(stage.timer);stage.timer=null;}if(!stage.fx)return;try{stage.input.disconnect(stage.fx.in);}catch(_){}try{stage.fx.out.disconnect(stage.wet);}catch(_){}stage.fx.dispose();stage.fx=null;}
function syncStage(id,target){const stage=target?.stages.get(id),d=definitions.get(id),s=state[id];if(!stage)return;const c=target.ctx,active=s.enabled&&s.mix>0;
 if(active){if(stage.timer!==null){clearTimeout(stage.timer);stage.timer=null;}if(!stage.fx){let fx;try{fx=d.build(c);stage.input.connect(fx.in);fx.out.connect(stage.wet);stage.fx=fx;}catch(e){if(fx){try{stage.input.disconnect(fx.in);fx.dispose();}catch(_){}}stage.error=true;if(target===rack)s.enabled=false;smooth(stage.dry.gain,1,c);smooth(stage.wet.gain,0,c);console.warn('Advanced FX bypassed',e);return;}}stage.error=false;stage.fx.update(s);smooth(stage.dry.gain,1-s.mix,c);smooth(stage.wet.gain,s.mix,c);
 }else{smooth(stage.dry.gain,1,c);smooth(stage.wet.gain,0,c);if(stage.fx&&stage.timer===null)stage.timer=setTimeout(()=>{stage.timer=null;if(!state[id].enabled||state[id].mix===0)retire(stage);},180);}}
function sync(id){syncStage(id,rack);syncStage(id,guitarRack);}
function connect(ctx,out){if(rack){if(rack.ctx===ctx)return rack.input;for(const stage of rack.stages.values())retire(stage);if(guitarRack){for(const stage of guitarRack.stages.values())retire(stage);guitarRack=null;}}const input=ctx.createGain(),stages=new Map();let previous=input;for(const id of definitions.keys()){const i=ctx.createGain(),o=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();dry.gain.value=1;wet.gain.value=0;previous.connect(i);i.connect(dry);dry.connect(o);wet.connect(o);stages.set(id,{input:i,out:o,dry,wet,fx:null,timer:null,error:false});previous=o;}previous.connect(out);rack={ctx,input,stages};for(const id of definitions.keys()){sync(id);paint(id);}return input;}
// 17.0: independent string prefix, shared post-Pump rack. No guitar signal enters Pump.
function connectGuitar(ctx){if(!rack||rack.ctx!==ctx)return null;if(guitarRack)return guitarRack.input;
 const input=ctx.createGain(),stages=new Map();let previous=input;
 for(const id of definitions.keys()){if(id===pumpId)break;const i=ctx.createGain(),o=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain();dry.gain.value=1;wet.gain.value=0;previous.connect(i);i.connect(dry);dry.connect(o);wet.connect(o);stages.set(id,{input:i,out:o,dry,wet,fx:null,timer:null,error:false});previous=o;}
 previous.connect(rack.stages.get(pumpId).out);guitarRack={ctx,input,stages};for(const id of stages.keys())syncStage(id,guitarRack);return input;
}
function load(raw){for(const [id,d] of definitions){state[id]=normalize(d,raw?.[id]);sync(id);paint(id);}stompMemory?.externalLoad();pumpUI?.externalLoad();pumpMemory?.externalLoad();realmMemory?.externalLoad();vintageMemory?.externalLoad();gateMemory?.externalLoad();dreadMemory?.externalLoad();shimmerMemory?.externalLoad();echoMemory?.externalLoad();plateMemory?.externalLoad();warmMemory?.externalLoad();}
function set(id,key,value){const d=definitions.get(id);if(!d||!(key==='enabled'||Object.hasOwn(d.params,key)))return;state[id]=normalize(d,{...state[id],[key]:value});sync(id);paint(id);}
function paint(id){const el=document.querySelector('[data-afx="'+id+'"]');if(!el)return;const s=state[id],d=definitions.get(id);el.dataset.enabled=String(s.enabled);el.dataset.wet=String(s.enabled&&s.mix>0);const toggle=el.querySelector('[data-afx-enable]');if(toggle){toggle.checked=s.enabled;}const status=el.querySelector('[data-afx-status]');if(status)status.textContent=rack?.stages.get(id)?.error?'UNAVAILABLE · BYPASSED':!s.enabled?'BYPASSED':s.mix===0?'ARMED · DRY':rack?'PROCESSOR ENABLED':'ARMED · PLAY TO INITIALIZE';for(const [k,a] of Object.entries(d.params)){const input=el.querySelector('[data-param="'+k+'"]');if(!input)continue;if(Number(input.value)!==s[k])input.value=s[k];const parent=input.closest('.afx-knob');parent.style.setProperty('--angle',(-135+270*(s[k]-a[0])/(a[1]-a[0]))+'deg');parent.querySelector('output').textContent=d.format(k,s[k]);}if(id==='warmReverb')warmMemory?.paint();if(id==='vintageVerb')plateMemory?.paint();if(id==='spaceEcho')echoMemory?.paint();if(id==='darkNShimmer')shimmerMemory?.paint();if(id==='dreadSpace')dreadMemory?.paint();if(id==='gatekeeper'){paintGate();gateMemory?.paint();}if(id==='vintageBox'){paintVintageBox();vintageMemory?.paint();}if(id==='realmCode'){realmVisual?.paint();realmMemory?.paint();}if(id==='ultraMetalStomp')stompMemory?.paint();if(id==='transcendentalPump'){pumpUI?.paint();pumpMemory?.paint();}}
function init(){for(const [id] of definitions){const el=document.querySelector('[data-afx="'+id+'"]');if(!el)continue;el.querySelector('[data-afx-enable]')?.addEventListener('change',e=>set(id,'enabled',e.target.checked));for(const input of el.querySelectorAll('[data-param]'))input.addEventListener('input',()=>set(id,input.dataset.param,Number(input.value)));el.querySelector('[data-afx-reset]')?.addEventListener('click',()=>{state[id]=normalize(definitions.get(id));sync(id);paint(id);});paint(id);}}
window.dbAdvancedFx={register,connect,connectGuitar,snapshot,load,set};
// 15.8.10c — Vintage Verb: finite stereo plate-inspired reverberation, no feedback.
register('vintageVerb',{
 params:{decay:[.4,5.5,2.4],predelay:[0,100,22],diffusion:[0,1,.65],color:[0,1,.55],modulation:[0,1,.22],mix:[0,1,.28]},
 format:(k,v)=>k==='decay'?v.toFixed(1)+' s':k==='predelay'?Math.round(v)+' ms':Math.round(v*100)+'%',
 build(c){
 const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},filter=(type,f)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=-3.2;return n;};
 const input=gain(1),hp=filter('highpass',95),pre=delay(.12,.022),tone=filter('lowpass',6200),early=gain(.3),late=gain(.7),sum=gain(1),guard=make('createWaveShaper'),out=gain(1);
 // Linear at low levels; bounded and zero at zero, with no oversampling overshoot.
 const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.23?a:.23+.17*Math.tanh((a-.23)/.17));}guard.curve=curve;guard.oversample='none';
 input.connect(hp);hp.connect(pre);pre.connect(tone);early.connect(sum);late.connect(sum);sum.connect(guard);guard.connect(out);
 // Finite early reflections: diffusion changes tap weights, modulation moves delay heads gently.
 const taps=[.0091,.0167,.0263,.0419,.0577,.0721].map((t,i)=>{const d=delay(.095,t),a=gain(0),pan=make('createStereoPanner'),lfo=make('createOscillator'),m=gain(0);pan.pan.value=[-.84,.81,-.43,.37,-.65,.64][i];lfo.frequency.value=[.17,.23,.31,.39,.47,.59][i];tone.connect(d);d.connect(a);a.connect(pan);pan.connect(early);lfo.connect(m);m.connect(d.delayTime);lfo.start();sources.push(lfo);return{a,m};});
 // Three prebuilt, deterministic finite stereo impulse responses. Decay interpolates
 // adjacent duration anchors in log-time; no buffer replacement or tail reset on knob movement.
 const anchors=[.4,1.8,5.5],bank=[];
 for(const rt of anchors){const cv=make('createConvolver'),a=gain(0),len=Math.ceil(c.sampleRate*rt),ir=c.createBuffer(2,len,c.sampleRate);cv.normalize=false;
  for(let ch=0;ch<2;ch++){const v=ir.getChannelData(ch);let seed=(0x6b84d12e+ch*0x15e61a2b)>>>0,slow=0,energy=0;const coeff=1-Math.exp(-2*Math.PI*3800/c.sampleRate);for(let j=0;j<len;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/4294967296*2-1;slow+=coeff*(white-slow);const t=j/c.sampleRate,attack=Math.min(1,t/.014),fade=Math.min(1,(len-1-j)/(c.sampleRate*.015));v[j]=(.32*white+.68*slow)*attack*fade*Math.exp(-Math.log(1000)*t/rt);energy+=v[j]*v[j];}const norm=.39/Math.sqrt(Math.max(energy,1e-12));for(let j=0;j<len;j++)v[j]*=norm;}
  cv.buffer=ir;tone.connect(cv);cv.connect(a);a.connect(late);bank.push(a);
 }
 // A short, nonrecirculating modulated stereo layer adds movement to the late plate tail.
 const lateDirect=gain(.78),lateMotion=gain(.22),lateBus=gain(1),motionDelay=delay(.06,.017),motionLfo=make('createOscillator'),motionDepth=gain(0);late.disconnect(sum);late.connect(lateDirect);lateDirect.connect(lateBus);late.connect(motionDelay);motionDelay.connect(lateMotion);lateMotion.connect(lateBus);lateBus.connect(sum);motionLfo.frequency.value=.28;motionLfo.connect(motionDepth);motionDepth.connect(motionDelay.delayTime);motionLfo.start();sources.push(motionLfo);
 let first=true;return{in:input,out,update(s){const p=(a,v)=>{if(first)a.value=v;else smooth(a,v,c);};p(pre.delayTime,s.predelay/1000);p(tone.frequency,1600+9000*s.color);p(early.gain,.42-.22*s.diffusion);p(late.gain,.57+.35*s.diffusion);for(const [i,x] of taps.entries()){p(x.a.gain,[.32,.25,.17,.12,.08,.06][i]*(1-.38*s.diffusion)+(s.diffusion*.38/6));p(x.m.gain,(i%2?-.0008:.0008)*s.modulation);}
 const i=s.decay<=anchors[1]?0:1,w=clamp(Math.log(s.decay/anchors[i])/Math.log(anchors[i+1]/anchors[i]),0,1);for(let j=0;j<bank.length;j++)p(bank[j].gain,j===i?1-w:j===i+1?w:0);p(lateDirect.gain,1-.35*s.modulation);p(lateMotion.gain,.35*s.modulation);p(motionDepth.gain,.0024*s.modulation);first=false;
 },dispose(){for(const n of sources)try{n.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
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
// 15.8.10d — finite-memory dark and pitch-shifted reverb, without audio recirculation.
register('darkNShimmer',{
 params:{darkness:[0,1,.65],shimmer:[0,1,.48],ascension:[0,3,1],abyss:[.5,8,3.8],motion:[0,1,.28],bloom:[0,1,.45],feedback:[0,1,.32],mix:[0,1,.35]},
 format:(k,v)=>k==='abyss'?v.toFixed(1)+' s':k==='ascension'?('+'+[7,12,19,24][Math.round(v)]+' st'):Math.round(v*100)+'%',
 build(c){
 const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},filter=(type,f)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=-3;return n;};
 const input=gain(1),hp=filter('highpass',90),dark=filter('lowpass',2500),pitchInput=filter('lowpass',4300),pitched=gain(1),bright=filter('lowpass',4800),darkSend=gain(.7),shineSend=gain(.3),send=gain(1),sum=gain(1),guard=make('createWaveShaper'),out=gain(1);
 const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++){const x=i/2048-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.18?a:.18+.22*Math.tanh((a-.18)/.22));}guard.curve=curve;guard.oversample='none';sum.connect(guard);guard.connect(out);
 input.connect(hp);hp.connect(dark);hp.connect(pitchInput);dark.connect(darkSend);darkSend.connect(send);
 const heads=[],window=.085,N=4096;
 for(let i=0;i<2;i++){const d=delay(.12,.008),a=gain(0),ramp=c.createBuffer(1,N,c.sampleRate),env=c.createBuffer(1,N,c.sampleRate);const rv=ramp.getChannelData(0),ev=env.getChannelData(0);for(let j=0;j<N;j++){const phase=(j/N+i*.5)%1;rv[j]=window*(1-phase);ev[j]=.5-.5*Math.cos(2*Math.PI*phase);}const rs=make('createBufferSource'),es=make('createBufferSource');rs.buffer=ramp;es.buffer=env;rs.loop=es.loop=true;rs.playbackRate.value=es.playbackRate.value=N/(window*c.sampleRate);rs.connect(d.delayTime);es.connect(a.gain);pitchInput.connect(d);d.connect(a);a.connect(pitched);heads.push({rs,es});sources.push(rs,es);}
 pitched.connect(bright);bright.connect(shineSend);shineSend.connect(send);
 // Two channels of finite, decaying diffuse impulse responses; interpolate between length anchors.
 const anchors=[.5,2.5,8],bank=[];for(const rt of anchors){const cv=make('createConvolver'),a=gain(0),len=Math.ceil(c.sampleRate*rt),ir=c.createBuffer(2,len,c.sampleRate);cv.normalize=false;for(let ch=0;ch<2;ch++){const v=ir.getChannelData(ch);let seed=(0x8cab7421+ch*0x17a925)>>>0,slow=0,energy=0;const coeff=1-Math.exp(-2*Math.PI*3200/c.sampleRate);for(let j=0;j<len;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/4294967296*2-1;slow+=coeff*(white-slow);const t=j/c.sampleRate;v[j]=(.42*white+.58*slow)*Math.min(1,t/.045)*Math.min(1,(len-1-j)/(c.sampleRate*.02))*Math.exp(-6.9078*t/rt);energy+=v[j]*v[j];}const norm=.42/Math.sqrt(Math.max(energy,1e-12));for(let j=0;j<len;j++)v[j]*=norm;}cv.buffer=ir;send.connect(cv);cv.connect(a);a.connect(sum);bank.push(a);}
 // Independent feed-forward reflections; Ember Regen (legacy feedback key) changes their persistence.
 const taps=[],lfo=make('createOscillator');lfo.frequency.value=.2;sources.push(lfo);for(let i=0;i<6;i++){const d=delay(2.1,.04+i*.13),a=gain(0),pan=make('createStereoPanner'),m=gain(0);pan.pan.value=[-.85,.8,-.5,.53,-.92,.9][i];(i%2?bright:dark).connect(d);d.connect(a);a.connect(pan);pan.connect(sum);lfo.connect(m);m.connect(d.delayTime);taps.push({d,a,m});}
 const onset=delay(.3,.04),halo=gain(.18);bright.connect(onset);onset.connect(halo);halo.connect(sum);for(const src of sources)src.start(c.currentTime);
 let first=true;return{in:input,out,update(s){const p=(a,v)=>{if(first)a.value=v;else smooth(a,v,c);};p(dark.frequency,650+6400*Math.pow(1-s.darkness,1.5));p(pitchInput.frequency,Math.min(5000,Math.max(850,(c.sampleRate*.43)/Math.pow(2,[7,12,19,24][Math.round(s.ascension)]/12))));p(bright.frequency,2100+4800*s.bloom);p(darkSend.gain,.95-.48*s.shimmer);p(shineSend.gain,.85*s.shimmer);p(halo.gain,.30*s.shimmer*(1-.65*s.bloom));p(onset.delayTime,.02+.18*s.bloom);const interval=[7,12,19,24][Math.round(s.ascension)],rate=(Math.pow(2,interval/12)-1)*N/(window*c.sampleRate);for(const x of heads){p(x.rs.playbackRate,rate);p(x.es.playbackRate,rate);}const i=s.abyss<=anchors[1]?0:1,w=clamp(Math.log(s.abyss/anchors[i])/Math.log(anchors[i+1]/anchors[i]),0,1);for(let j=0;j<3;j++)p(bank[j].gain,(j===i?1-w:j===i+1?w:0)*(.48+.60*s.bloom));p(lfo.frequency,.08+.85*s.motion);for(const [k,x] of taps.entries()){const t=[.031,.057,.14,.28,.52,.85][k]*(.55+1.3*s.abyss/8);p(x.d.delayTime,t);p(x.m.gain,(k%2?-1:1)*.0035*s.motion);p(x.a.gain,(k%2?s.shimmer:1-.4*s.shimmer)*(.10+.14*s.feedback)*Math.exp(-t*(1.4-.95*s.feedback)));}first=false;},dispose(){for(const src of sources)try{src.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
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
// 15.8.10b — DreadSpace: finite-memory haunted atmosphere. No audio feedback edges.
register('dreadSpace',{
 params:{presence:[0,1,.64],dread:[0,1,.70],drift:[0,1,.35],spread:[0,1,.8],smear:[0,1,.6],pulse:[0,1,.28],abyss:[0,1,.65],decay:[.5,10,5.5],instability:[0,1,.4],mix:[0,1,.36]},
 format:(k,v)=>k==='decay'?v.toFixed(1)+' s':Math.round(v*100)+'%',
 build(c){
 const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},delay=(max,t)=>{const n=make('createDelay',max);n.delayTime.value=t;return n;},filter=(type,f)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=-4;return n;};
 const input=gain(1),hp=filter('highpass',55),dark=filter('lowpass',2800),shadow=gain(.5),wash=gain(.5),sum=gain(1),pressure=gain(.8),ceiling=filter('lowpass',4700),guard=make('createWaveShaper'),out=gain(1);
 const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.40*Math.tanh(x*1.8);}
 guard.curve=curve;input.connect(hp);hp.connect(dark);shadow.connect(sum);wash.connect(sum);sum.connect(pressure);pressure.connect(ceiling);ceiling.connect(guard);guard.connect(out);
 const wander=Array.from({length:4},(_,i)=>{const t=[.024,.039,.056,.078][i],d=delay(.18,t),amp=gain(.23),pan=make('createStereoPanner'),lfo=make('createOscillator'),mod=gain(0),lfo2=make('createOscillator'),mod2=gain(0),f=filter('lowpass',3300);lfo.frequency.value=[.071,.113,.163,.239][i];lfo2.frequency.value=[.39,.57,.83,1.07][i];dark.connect(d);d.connect(f);f.connect(amp);amp.connect(pan);pan.connect(shadow);lfo.connect(mod);mod.connect(d.delayTime);lfo2.connect(mod2);mod2.connect(d.delayTime);lfo.start();lfo2.start();sources.push(lfo,lfo2);return{d,t,amp,pan,mod,mod2,lfo,lfo2,f,side:[-.94,.88,-.36,.42][i]};});
 // Fixed finite impulse response, with no recursive paths. Deterministic stereo dark diffusion.
 const send=gain(.6),tailFilter=filter('lowpass',1700),conv=make('createConvolver'),diffuse=gain(.45);dark.connect(send);shadow.connect(send);send.connect(tailFilter);tailFilter.connect(conv);conv.connect(diffuse);diffuse.connect(wash);
 const len=Math.ceil(c.sampleRate*1.65),ir=c.createBuffer(2,len,c.sampleRate);let seed=859313;
 for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);let prev=0;for(let j=0;j<len;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;prev=.82*prev+.18*(seed/4294967296*2-1);const t=j/c.sampleRate;a[j]=prev*Math.min(1,t/.025)*Math.exp(-4.7*t);}}
 conv.normalize=true;conv.buffer=ir;
 // One strictly feed-forward chain of staggered, damped echoes. Each segment has a finite delay.
 let last=tailFilter;const lines=[.11,.19,.31,.47,.68,.94].map((t,i)=>{const d=delay(1.5,t),f=filter('lowpass',1800),tap=gain(.16),pan=make('createStereoPanner');last.connect(d);d.connect(f);f.connect(tap);tap.connect(pan);pan.connect(wash);last=d;return{d,t,f,tap,pan,side:[-.85,.79,-.43,.48,-.68,.72][i]};});
 const breath=make('createOscillator'),breathDepth=gain(0);breath.frequency.value=.115;breath.connect(breathDepth);breathDepth.connect(pressure.gain);breath.start();sources.push(breath);
 let first=true;return{in:input,out,update(s){const p=(a,v)=>{if(first)a.value=v;else smooth(a,v,c);};p(hp.frequency,45+35*s.dread);p(dark.frequency,600+6500*Math.pow(1-s.dread,1.5));p(shadow.gain,.12+.80*s.presence);p(wash.gain,.10+.80*s.smear);p(pressure.gain,.87-.30*s.pulse);p(breathDepth.gain,.27*s.pulse);p(breath.frequency,.045+.45*s.pulse);p(ceiling.frequency,2600+2500*(1-s.dread));
 for(const [i,x] of wander.entries()){p(x.d.delayTime,x.t*(.85+.48*s.abyss));p(x.mod.gain,(.0003+.011*s.drift)*(1+i*.10));p(x.mod2.gain,.003*s.instability);p(x.lfo.frequency,[.071,.113,.163,.239][i]*(.75+.75*s.instability));p(x.lfo2.frequency,[.39,.57,.83,1.07][i]*(.65+.9*s.instability));p(x.pan.pan,x.side*s.spread);p(x.f.frequency,850+4700*(1-s.dread));}
 p(send.gain,.25+.55*s.smear);p(tailFilter.frequency,380+3100*(1-s.abyss));p(diffuse.gain,.17+.55*s.smear);let elapsed=0;
 for(const [i,x] of lines.entries()){const t=x.t*(.45+.85*s.decay/10+.20*s.abyss);elapsed+=t;p(x.d.delayTime,t);p(x.tap.gain,(.17+.07*s.abyss)*Math.exp(-3*elapsed/Math.max(.5,s.decay)));p(x.f.frequency,Math.max(280,(850+3400*(1-s.dread))/(1+i*.23)));p(x.pan.pan,x.side*s.spread);}
 first=false;},dispose(){for(const src of sources)try{src.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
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

// 15.8.7 — Transcendental Pump: bounded rhythmic gain shaping, stereo phase and live control-signal visualization.
const pumpId='transcendentalPump',pumpModes=['CYCLE','GATE','DUCK','BREATHE'];
const pumpWaveNames=['Auto','Sine','Triangle','Square','Rise','Fall','Pulse'];
const pumpDestNames=['AMP','FILTER','HARMONIC','FUSION'];
// 16.11 — independent transport ownership: Phraser takes priority while active.
let pumpClock=null,arpPumpClock=null,stringPumpClock=null,lastFretPump=null;
function refreshPumpClock(){pumpClock=stringPumpClock||arpPumpClock;currentPumpFx()?.clockChanged();pumpUI?.paint();}
const pumpActive=()=>state[pumpId].enabled&&state[pumpId].mix>0;
const currentPumpFx=()=>rack?.stages.get(pumpId)?.fx;
Object.assign(window.dbAdvancedFx,{
 pumpClockStart(ctx,at){arpPumpClock={ctx,at};refreshPumpClock();},
 pumpClockStop(){if(arpPumpClock){arpPumpClock=null;refreshPumpClock();}},
 pumpNote(ctx,at){const fx=currentPumpFx();if(fx&&(!ctx||ctx===rack.ctx))fx.note(at);},
 pumpStringClockStart(ctx,at,bpm,owner){if(!ctx||!Number.isFinite(at)||!owner)return;stringPumpClock={ctx,at,bpm:clamp(Number(bpm)||120,40,220),owner};lastFretPump=null;refreshPumpClock();},
 pumpStringClockTempo(owner,bpm){if(stringPumpClock?.owner!==owner)return;const next=clamp(Number(bpm)||120,40,220);if(next!==stringPumpClock.bpm){stringPumpClock.bpm=next;refreshPumpClock();}},
 pumpStringClockStop(owner){if(!stringPumpClock||stringPumpClock.owner!==owner)return;stringPumpClock=null;lastFretPump=null;refreshPumpClock();},
 pumpStringNote(ctx,at,source='fret'){if(!pumpActive()||ctx!==rack?.ctx||!Number.isFinite(at))return false;
  // Chord fingers within 22 ms form one excitation; legato does not call this hook.
  if(source==='fret'){if(lastFretPump?.ctx===ctx&&Math.abs(at-lastFretPump.at)<.022)return false;lastFretPump={ctx,at};}
  currentPumpFx()?.note(at);return true;},
 pumpStringClockInfo(){return {source:stringPumpClock?'phraser':arpPumpClock?'arp':'free',bpm:pumpTempo(),anchor:pumpClock?.at??null};}
});
const pumpDivs=[['1/1',.25],['1/2',.5],['1/4',1],['1/8',2],['1/8T',3],['1/16',4],['1/32',8]];
const pumpTempo=()=>stringPumpClock?.bpm??clamp(Number(document.getElementById('arpTempo')?.value)||100,40,220);
const pumpDivision=s=>pumpDivs[Math.round(s.speed*(pumpDivs.length-1))];
const pumpRate=s=>s.sync>=.5?pumpTempo()/60*pumpDivision(s)[1]:.25*Math.pow(32,s.speed);
function pumpShape(phase,s){
 const p=((phase%1)+1)%1,mode=Math.round(s.mode),duty=.12+.70*s.pulse,release=.12+.85*s.release,shape=.45+2.8*s.wave;
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 let atten;
 if(mode===1){ // gated: sustain the low interval, smooth both edges
  const edge=.018+.065*s.release;atten=ease(p/edge)*(1-ease((p-duty)/Math.max(edge,.015)));
 }else if(mode===2){ // rhythmic duck, fast attack and shaped recovery
  const attack=.012+.035*(1-s.pulse), recovery=Math.min(.98-attack,(.15+.78*s.release)*(.65+.35*s.pulse));
  atten=p<attack?ease(p/attack):Math.pow(1-ease((p-attack)/recovery),shape);
 }else if(mode===3){ // breath: slow asymmetric inhale / exhale
  const rise=.22+.45*s.pulse;atten=p<rise?Math.pow(ease(p/rise),shape*.75):Math.pow(1-ease((p-rise)/(1-rise)),.55+1.8*(1-s.release));
 }else{ // cycle: rounded repeated pulse, variable crest and recovery
  const rise=.10+.27*s.pulse, fall=Math.min(1-rise,.20+.72*release);
  atten=p<rise?ease(p/rise):1-ease((p-rise)/fall);atten=Math.pow(clamp(atten,0,1),shape);
 }
 // Explicit waveform is the foundation; retain a smaller mode-specific envelope contribution.
 const selected=Math.round(s.shapeType||0);
 if(selected){
  const crest=.15+.70*s.pulse, edge=.012+.095*s.release;
  const q=p<crest?.5*p/crest:.5+.5*(p-crest)/(1-crest);
  let base;
  switch(selected){
   case 1: base=Math.sin(Math.PI*q)**2;break;
   case 2: base=1-Math.abs(2*q-1);break;
   case 3: {const e=Math.min(edge, duty*.45,(1-duty)*.45);base=ease(p/e)*(1-ease((p-duty+e)/e));break;}
   case 4: base=p<edge?ease(p/edge):1-(p-edge)/(1-edge);break; // gain rises after reset
   case 5: base=p>1-edge?1-ease((p-1+edge)/edge):p/(1-edge);break; // gain falls then resets
   case 6: {const width=.055+.48*s.pulse,e=Math.min(edge,width*.45);base=ease(p/e)*(1-ease((p-width+e)/e));break;}
   default: base=atten;
  }
  base=Math.pow(clamp(base,0,1),shape);
  // Release controls recovery curvature for the continuous waves too.
  if(selected===1||selected===2||selected===4||selected===5)base=Math.pow(base,p>=crest?.65+1.35*(1-s.release):1);
  atten=.82*base+.18*atten;
 }
 // Resonance adds a decaying train of ripples, not resonant EQ or extra output gain.
 const ripple=s.resonance*.24*Math.pow(Math.sin(Math.PI*p),2)*Math.pow(Math.sin(Math.PI*p*(3+Math.round(s.wave*4))),2)*(1-p);
 atten=clamp(Math.pow(clamp(atten,0,1),1.65-1.15*s.intensity)+ripple*(1-atten),0,1);
 // Repeat adds evenly spaced secondary impulses without changing the primary clock.
 const repeat=Math.round(s.repeat||0);
 if(repeat>0){const q=(p*(repeat+1))%1;const hit=ease(q/.07)*(1-ease((q-.12-.20*s.pulse)/(.10+.24*s.release)));atten=1-(1-atten)*(1-(.30+.48*s.intensity)*hit);}
 return clamp(1-s.depth*atten,0,1);
}
register(pumpId,{
 params:{depth:[0,1,.72],speed:[0,1,.55],pulse:[0,1,.46],wave:[0,1,.50],resonance:[0,1,.25],release:[0,1,.55],intensity:[0,1,.65],mix:[0,1,.80],mode:[0,3,0],sync:[0,1,0],link:[0,1,1],shapeType:[0,6,0],destination:[0,3,0],repeat:[0,3,0],phaseLock:[0,1,0],noteTrigger:[0,1,0]},
 format:(k,v)=>k==='speed'?(state[pumpId].sync>=.5?pumpDivision(state[pumpId])[0]:pumpRate(state[pumpId]).toFixed(2)+' Hz'):Math.round(v*100)+'%',
 build(c){
  const nodes=[],make=(t,...a)=>{const n=c[t](...a);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;};
  const input=gain(1);input.channelCount=2;input.channelCountMode='explicit';input.channelInterpretation='speakers';
  const split=make('createChannelSplitter',2),merge=make('createChannelMerger',2),out=gain(1);
  input.connect(split);merge.connect(out);
  const shape=make('createWaveShaper'),lp=make('createBiquadFilter');lp.type='lowpass';lp.frequency.value=80;lp.Q.value=-3;
  const lag=make('createDelay',2),direct=gain(1),offset=gain(0),rightControl=gain(1),analyser=make('createAnalyser');analyser.fftSize=256;analyser.smoothingTimeConstant=0;
  shape.connect(lp);lp.connect(direct);lp.connect(lag);lag.connect(offset);direct.connect(rightControl);offset.connect(rightControl);lp.connect(analyser);
  const controlBus=make('createGain');controlBus.connect(shape);
  const channels=[];
  // Unity branches preserve the original amplitude path when the new destinations are off.
  const maxHz=Math.min(18000,c.sampleRate*.42),range=1200*Math.log2(maxHz/180);
  const curve=new Float32Array(2049);for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=Math.tanh(3.2*x)/Math.tanh(3.2);}
  for(let i=0;i<2;i++){
   const ctl=i?rightControl:lp,fd=gain(1),fw=gain(0),f=make('createBiquadFilter'),fm=gain(0),fs=gain(1),hd=gain(1),hw=gain(0),hs=gain(1),sh=make('createWaveShaper'),hm=gain(0),hm2=gain(0),amp=gain(1),am=gain(0);
   f.type='lowpass';f.frequency.value=180;f.Q.value=-3;f.detune.value=range;sh.curve=curve;sh.oversample='2x';
   split.connect(fd,i);split.connect(f,i);fd.connect(fs);f.connect(fw);fw.connect(fs);ctl.connect(fm);fm.connect(f.detune);
   fs.connect(hd);hd.connect(hs);fs.connect(sh);sh.connect(hw);hw.connect(hs);ctl.connect(hm);hm.connect(hd.gain);ctl.connect(hm2);hm2.connect(hw.gain);
   hs.connect(amp);ctl.connect(am);am.connect(amp.gain);amp.connect(merge,0,i);
   channels.push({fd,fw,f,fm,hd,hw,hm,hm2,amp,am});
  }
  let last='',settings=null,rate=-1,timer=null,source=null,sourceGain=null,ramp=null,kind='',lastAnchor=null;const offline=typeof OfflineAudioContext!=='undefined'&&c instanceof OfflineAudioContext;
  function anchor(){return settings?.sync>=.5&&settings?.phaseLock>=.5&&pumpClock?.ctx===c?pumpClock:null;}
  function makeRamp(){if(ramp)return ramp;ramp=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=ramp.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=2*i/d.length-1;return ramp;}
  function restart(at,phase,useRamp){const now=c.currentTime,t=Math.max(now,at),old=source,oldGain=sourceGain,n=useRamp?c.createBufferSource():c.createOscillator(),g=c.createGain();
   if(useRamp){n.buffer=makeRamp();n.loop=true;n.playbackRate.value=rate;}else{n.type='sawtooth';n.frequency.value=rate;}
   n.connect(g);g.connect(controlBus);g.gain.value=old?0:1;
   if(old){if(oldGain.gain.cancelAndHoldAtTime)oldGain.gain.cancelAndHoldAtTime(t);else oldGain.gain.cancelScheduledValues(t);oldGain.gain.linearRampToValueAtTime(0,t+.008);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.008);try{old.stop(t+.01);}catch(_){}old.onended=()=>{try{old.disconnect();oldGain.disconnect();}catch(_){}};}
   if(useRamp)n.start(t,((phase%1)+1)%1);else n.start(t);source=n;sourceGain=g;kind=useRamp?'ramp':'osc';
  }
  function resetAt(at){const t=Math.max(c.currentTime,Number.isFinite(at)?at:c.currentTime);restart(t,Math.max(0,t-(Number.isFinite(at)?at:t))*rate,true);}
  function tempo(force=false){if(!settings)return;const hz=pumpRate(settings),a=anchor(),wantRamp=!!a||settings.noteTrigger>=.5;
   const initial=!source,changed=Math.abs(rate-hz)>1e-6;rate=hz;
   if(!source||force||a!==lastAnchor||(wantRamp&&kind!=='ramp')||(!wantRamp&&kind!=='osc')){
    const t=a?Math.max(c.currentTime,a.at):c.currentTime,phase=a?(t-a.at)*hz:0;restart(t,phase,wantRamp);
   }else if(changed){if(a){const t=Math.max(c.currentTime,a.at);restart(t,(t-a.at)*hz,true);}else smooth(kind==='ramp'?source.playbackRate:source.frequency,hz,c);}
   lastAnchor=a;if(changed){if(offline||initial)lag.delayTime.value=Math.min(1.95,.25/hz);else smooth(lag.delayTime,Math.min(1.95,.25/hz),c);}
  }
  function update(s){const first=!settings;settings={...s};const key=['depth','pulse','wave','resonance','release','intensity','mode','shapeType','repeat'].map(k=>s[k]).join('|');if(last!==key){last=key;const a=new Float32Array(2049);for(let i=0;i<a.length;i++)a[i]=pumpShape(i/(a.length-1),s);shape.curve=a;}
   const dest=Math.round(s.destination),a=dest===0||dest===3,f=dest===1||dest===3,h=dest===2||dest===3,filterOn=f&&s.depth>0,amount=h?(.35+.55*s.intensity):0;
   const setParam=(param,v)=>{if(first)param.value=v;else smooth(param,v,c);};
   for(const x of channels){setParam(x.fd.gain,filterOn?0:1);setParam(x.fw.gain,filterOn?1:0);setParam(x.f.detune,filterOn?0:range);setParam(x.fm.gain,filterOn?range:0);
    setParam(x.hd.gain,1-amount);setParam(x.hm.gain,amount);setParam(x.hw.gain,amount);setParam(x.hm2.gain,-amount);setParam(x.amp.gain,a?0:1);setParam(x.am.gain,a?1:0);}
   setParam(direct.gain,s.link>=.5?1:0);setParam(offset.gain,s.link>=.5?0:1);tempo();
   if(!offline&&s.sync>=.5&&timer===null)timer=setInterval(tempo,180);if(s.sync<.5&&timer!==null){clearInterval(timer);timer=null;}
  }
  return {in:input,out,analyser,update,clockChanged(){tempo();},note(at){if(settings?.noteTrigger>=.5&&!anchor())resetAt(at);},dispose(){if(timer!==null)clearInterval(timer);try{source?.stop();source?.disconnect();sourceGain?.disconnect();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
let pumpUI=null;
function mountPump(){
 const el=document.querySelector('[data-afx="'+pumpId+'"]');if(!el||pumpUI)return;const cv=el.querySelector('.pump-display'),g=cv.getContext('2d');let slot=0,slots=[null,null];
 const waveButtons=[...el.querySelectorAll('[data-pump-shape]')],destButtons=[...el.querySelectorAll('[data-pump-dest]')],repeatButtons=[...el.querySelectorAll('[data-pump-repeat]')];
 const buttons=[...el.querySelectorAll('[data-pump-mode]')],toggles=[...el.querySelectorAll('[data-pump-toggle]')],ab=el.querySelector('[data-pump-ab]');
 const clock=el.querySelector('[data-pump-clock]'),slotText=el.querySelector('[data-pump-slot]');
 const clone=()=>({...state[pumpId]});
 function paintPump(){const s=state[pumpId];for(const b of destButtons)b.setAttribute('aria-pressed',String(+b.dataset.pumpDest===Math.round(s.destination)));for(const b of repeatButtons)b.setAttribute('aria-pressed',String(+b.dataset.pumpRepeat===Math.round(s.repeat)));for(const b of waveButtons)b.setAttribute('aria-pressed',String(+b.dataset.pumpShape===Math.round(s.shapeType)));for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.pumpMode===Math.round(s.mode)));for(const b of toggles)b.setAttribute('aria-pressed',String(s[b.dataset.pumpToggle]>=.5));ab.setAttribute('aria-pressed',String(slot===1));slotText.textContent=slot?'B':'A';clock.textContent=s.sync>=.5?`SYNC · ${stringPumpClock?'PHRASER · ':''}${pumpTempo()} BPM · ${pumpDivision(s)[0]}`:`FREE · ${pumpRate(s).toFixed(2)} Hz`;}
 function resetAB(){slot=0;slots=[clone(),null];paintPump();}
 for(const b of waveButtons)b.addEventListener('click',()=>set(pumpId,'shapeType',+b.dataset.pumpShape));for(const b of destButtons)b.addEventListener('click',()=>set(pumpId,'destination',+b.dataset.pumpDest));for(const b of repeatButtons)b.addEventListener('click',()=>set(pumpId,'repeat',+b.dataset.pumpRepeat));
 for(const b of buttons)b.addEventListener('click',()=>set(pumpId,'mode',+b.dataset.pumpMode));for(const b of toggles)b.addEventListener('click',()=>{const k=b.dataset.pumpToggle;set(pumpId,k,state[pumpId][k]>=.5?0:1);});
 ab.addEventListener('click',()=>{const now=clone();pumpMemory?.beforeSlot(slot);slots[slot]=now;slot=1-slot;const next=slots[slot]||now;state[pumpId]=normalize(definitions.get(pumpId),{...next,enabled:now.enabled});sync(pumpId);paint(pumpId);pumpMemory?.afterSlot(slot);});
 el.querySelector('[data-afx-reset]').addEventListener('click',()=>{resetAB();pumpMemory?.externalLoad();});
 for(const event of ['input','change'])document.getElementById('arpTempo')?.addEventListener(event,()=>{if(state[pumpId].sync>=.5){sync(pumpId);paint(pumpId);}});
 pumpUI={paint:paintPump,externalLoad:resetAB};resetAB();
 if(!g)return;
 // The animation follows the actual gain-control signal when active. No audio graph for visuals alone.
 let raf=0,visible=false,last=0,clockTime=0,previous=0;const samples=new Float32Array(256);const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function active(){return el.open&&visible&&!document.hidden&&cv.getClientRects().length>0;}
 function draw(ts){raf=0;if(!active()){previous=0;return;}const eco=document.getElementById('dbVisualQuality')?.value==='eco'||document.getElementById('dbInstrumentShell')?.dataset.livingQuality==='eco';const still=reduced.matches;const period=eco?100:33;
  if(previous)clockTime+=Math.min(.1,(ts-previous)/1000);previous=ts;
  if(ts-last>=period||still){last=ts;const b=cv.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,eco?1:1.5),w=Math.max(1,Math.round(b.width*scale)),h=Math.max(1,Math.round(b.height*scale));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
   const s=state[pumpId],fx=rack?.stages.get(pumpId)?.fx,wet=s.enabled&&s.mix>0&&!!fx;let val=1;
   if(wet&&fx.analyser){fx.analyser.getFloatTimeDomainData(samples);val=clamp(samples[samples.length-1],0,1);}const power=wet?(1-val)*s.mix:0;
   g.clearRect(0,0,w,h);const cx=w*.5,cy=h*.5;g.save();g.globalCompositeOperation='screen';
   const count=eco?5:9;for(let i=0;i<count;i++){const q=wet?((i/count+clockTime*(.17+.25*pumpRate(s)))%1):i/count;const r=(.04+.47*q)*w;g.strokeStyle=i%2?`rgba(119,232,255,${(.09+power*.68)*(1-q)})`:`rgba(220,153,255,${(.10+power*.65)*(1-q)})`;g.lineWidth=Math.max(1,w*.0025);g.beginPath();g.ellipse(cx,cy,r,Math.min(h*.48,r*.33),0,0,Math.PI*2);g.stroke();}
   const glow=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,h*.37));glow.addColorStop(0,`rgba(230,250,255,${.08+power*.55})`);glow.addColorStop(1,'rgba(130,100,255,0)');g.fillStyle=glow;g.fillRect(0,0,w,h);g.restore();
   // A tiny moving envelope trace shows the configured shape without replacing the chamber artwork.
   g.beginPath();for(let i=0;i<=100;i++){const x=w*(.18+.64*i/100),y=h*(.86-.17*pumpShape(i/100,s));i?g.lineTo(x,y):g.moveTo(x,y);}g.strokeStyle=wet?'rgba(167,255,255,.9)':'rgba(206,220,242,.35)';g.lineWidth=Math.max(1,w*.0018);g.stroke();
  }
  if(!still)raf=requestAnimationFrame(draw);
 }
 function wake(){if(!raf&&active())raf=requestAnimationFrame(draw);}function sleep(){if(raf)cancelAnimationFrame(raf);raf=0;previous=0;}
 el.addEventListener('toggle',()=>el.open?wake():sleep());document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());window.addEventListener('resize',wake,{passive:true});reduced.addEventListener?.('change',()=>{sleep();wake();});el.addEventListener('input',wake);el.addEventListener('click',wake);
 if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;visible?wake():sleep();}).observe(cv);else{visible=true;wake();}
}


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
// 15.8.8 — RealmCode: independently bounded, phase-modulated parallel paths.
const realmId='realmCode',realmModes=['Symmetry','Asymmetry','Recursion','Dimensional','Reality Shift'];
const realmKeys=['symmetry','asymmetry','phase','temporal','dimension','recursion','coherence','illusion','evolution','mix'];
register(realmId,{
 params:{symmetry:[0,1,.78],asymmetry:[0,1,.22],phase:[0,1,.42],temporal:[0,1,.30],dimension:[2,6,4],recursion:[0,1,.24],coherence:[0,1,.74],illusion:[0,1,.55],evolution:[0,1,.32],mix:[0,1,.35],mode:[0,4,0]},
 format:(k,v)=>k==='dimension'?String(Math.round(v))+' paths':k==='mode'?realmModes[Math.round(v)]:Math.round(v*100)+'%',
 build(c){
  const nodes=[],sources=[],make=(kind,...args)=>{const n=c[kind](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},filt=(type,f,q=.55)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=q;return n;},osc=f=>{const n=make('createOscillator');n.type='sine';n.frequency.value=f;sources.push(n);return n;};
  const input=gain(1),hp=filt('highpass',38),out=gain(.83),direct=gain(.12),shared=osc(.18);input.connect(hp);hp.connect(direct);direct.connect(out);
  const lines=Array.from({length:6},(_,i)=>{const inject=gain(0),d=make('createDelay',.5),ap=filt('allpass',600),lp=filt('lowpass',5400,.12),fb=gain(0),tap=gain(0),pan=make('createStereoPanner'),local=osc(.17+i*.035),gShared=gain(0),gLocal=gain(0),phaseMod=gain(0);d.delayTime.value=.025+i*.012;
   hp.connect(inject);inject.connect(d);d.connect(ap);ap.connect(lp);lp.connect(fb);fb.connect(d);ap.connect(tap);tap.connect(pan);pan.connect(out);shared.connect(gShared);gShared.connect(d.delayTime);local.connect(gLocal);gLocal.connect(d.delayTime);local.connect(phaseMod);phaseMod.connect(ap.frequency);return {i,inject,d,ap,lp,fb,tap,pan,local,gShared,gLocal,phaseMod};});
  for(const o of sources)o.start();
  return {in:input,out,update(s){const mode=Math.round(s.mode),count=Math.round(s.dimension),sym=s.symmetry,asym=s.asymmetry,ph=s.phase,shift=s.temporal,coh=s.coherence,ill=s.illusion,evo=s.evolution,rec=s.recursion;
   const modeTilt=[0,.42,.14,.22,.38][mode], disorder=clamp(asym*.64+modeTilt+(1-sym)*.25,0,1), mirror=clamp(sym*(1-modeTilt*.65),0,1), coherence=clamp(coh*(1-modeTilt*.55),0,1), recursionWeight=[.42,.50,1,.65,.88][mode], movement=.065+evo*.83;
   smooth(shared.frequency,movement,c);smooth(direct.gain,.14*(1-ill),c);
   for(const x of lines){const i=x.i,j=Math.floor(i/2),sign=i%2?1:-1,on=i<count,pair=(j+1)/3,skew=[.19,.78,.37,.91,.55,.08][i]-.5;
    const base=.009+shift*(.024+pair*.115)+pair*.009+disorder*skew*.025+((mode===3||mode===4)?pair*.018:0);
    const mod=Math.min(base*.46,(.0008+.011*shift)*ill*(.45+.55*evo));
    const phaseFreq=240+ph*2700+pair*370+disorder*skew*500;
    smooth(x.d.delayTime,Math.max(.009,base),c);smooth(x.ap.frequency,phaseFreq,c);smooth(x.ap.Q,.35+ph*2.1,c);smooth(x.phaseMod.gain,Math.min(phaseFreq*.32,ph*ill*(120+evo*350)),c);
    smooth(x.local.frequency,movement*(1+(1-coherence)*(.23+i*.17+disorder*skew)),c);
    smooth(x.gShared.gain,mod*coherence*(mirror*sign+(1-mirror)*.5),c);smooth(x.gLocal.gain,mod*(1-coherence)*(.65+disorder*.35),c);
    smooth(x.lp.frequency,2700+5500*(1-ill*.55)+pair*300,c);smooth(x.fb.gain,on?Math.min(.73,rec*recursionWeight*.73*(.70+ill*.30)):0,c);
    smooth(x.inject.gain,on?.65:0,c);smooth(x.tap.gain,on?(1.02/count)*(.74+.26*ill):0,c);smooth(x.pan.pan,clamp(sign*(.28+.58*ill)*( .6+.4*pair)+disorder*skew*.35,-.95,.95),c);
   }
  },dispose(){for(const o of sources)try{o.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});

// 15.8.9 — 1980s Vintage Box. Stereo ensemble, analog saturation and amplitude quantization.
const vboxId='vintageBox', vboxModes=['Analog','Early Digital','VHS','Arcade'];
const vboxEffective=s=>{const m=Math.round(s.mode);return {bits:Math.min(Math.round(s.resolution),[16,12,14,8][m]),band:Math.min(s.bandwidth,[16000,12500,6500,9000][m])};};
register(vboxId,{
 params:{warmth:[0,1,.38],ensemble:[0,1,.42],drift:[0,1,.18],resolution:[4,16,14],bandwidth:[2000,16000,12500],tone:[0,1,.55],spread:[0,1,.75],mix:[0,1,.4],mode:[0,3,0]},
 format:(k,v)=>k==='resolution'?Math.round(v)+' bit':k==='bandwidth'?(v/1000).toFixed(1)+' kHz':k==='mode'?vboxModes[Math.round(v)]:Math.round(v*100)+'%',
 build(c){const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},filter=(type,f,q=.5)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=q;return n;},osc=f=>{const n=make('createOscillator');n.frequency.value=f;sources.push(n);return n;};
 const input=gain(1),hp=filter('highpass',25),shelf=filter('lowshelf',230),drive=gain(1),sat=make('createWaveShaper'),trim=gain(1),direct=gain(1),sum=gain(1),tone=filter('highshelf',2300),lp=filter('lowpass',12500),preQ=gain(.72),quant=make('createWaveShaper'),post=filter('lowpass',12500),guard=make('createWaveShaper'),out=gain(.82),analyser=make('createAnalyser');analyser.fftSize=256;
 const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=Math.tanh(x*1.65)/Math.tanh(1.65);}sat.curve=curve;sat.oversample='2x';const limitCurve=new Float32Array(4097);for(let i=0;i<limitCurve.length;i++){const x=2*i/(limitCurve.length-1)-1,a=Math.abs(x);limitCurve[i]=Math.sign(x)*(a<=.72?a:.72+.24*Math.tanh((a-.72)/.24));}guard.curve=limitCurve;
 input.connect(hp);hp.connect(shelf);shelf.connect(drive);drive.connect(sat);sat.connect(trim);trim.connect(direct);direct.connect(sum);
 const taps=[0,1].map(i=>{const d=make('createDelay',.08),a=gain(0),p=make('createStereoPanner'),slow=osc(.25+i*.09),fast=osc(4.1+i*.8),sm=gain(0),fm=gain(0);d.delayTime.value=.018+i*.008;trim.connect(d);d.connect(a);a.connect(p);p.connect(sum);slow.connect(sm);sm.connect(d.delayTime);fast.connect(fm);fm.connect(d.delayTime);return {d,a,p,slow,fast,sm,fm,i};});
 sum.connect(tone);tone.connect(lp);lp.connect(preQ);preQ.connect(quant);quant.connect(post);post.connect(guard);guard.connect(out);out.connect(analyser);for(const o of sources)o.start();let lastBits=-1;
 return {in:input,out,analyser,update(s){const m=Math.round(s.mode),{bits,band}=vboxEffective(s),w=s.warmth,e=s.ensemble,d=s.drift;const warmth=clamp(w*[1,.60,.88,.7][m]+[0,.04,.15,.25][m],0,1);const dg=1+2.3*warmth;
 smooth(drive.gain,dg,c);smooth(trim.gain,1/(1+.75*warmth),c);smooth(shelf.gain,3.4*warmth,c);smooth(tone.gain,(s.tone-.5)*10+[0,1,-2,3][m],c);smooth(lp.frequency,Math.min(c.sampleRate*.44,band),c);smooth(post.frequency,Math.min(c.sampleRate*.44,band),c);smooth(direct.gain,1-.55*e,c);
 for(const x of taps){smooth(x.a.gain,.275*e,c);smooth(x.p.pan,(x.i?1:-1)*s.spread*.9,c);smooth(x.d.delayTime,.012+x.i*.010+[.005,.002,.008,0][m],c);smooth(x.slow.frequency,[.22,.37,.48,.7][m]+x.i*.11,c);smooth(x.sm.gain,.00025*e+(.0012*e+.0032*d)*[1,.6,1.6,.7][m],c);smooth(x.fm.gain,.0007*d*[.5,.3,1.8,.8][m],c);}
 if(bits!==lastBits){lastBits=bits;const q=new Float32Array(65537),steps=2**(bits-1)-1;for(let i=0;i<q.length;i++){const x=2*i/(q.length-1)-1;q[i]=Math.round(x*steps)/steps;}quant.curve=q;}
 },dispose(){for(const o of sources)try{o.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
 }
});
function paintVintageBox(){const el=document.querySelector('[data-afx="vintageBox"]');if(!el)return;const s=state[vboxId],{bits,band}=vboxEffective(s);for(const b of el.querySelectorAll('[data-vbox-mode]'))b.setAttribute('aria-pressed',String(+b.dataset.vboxMode===Math.round(s.mode)));el.querySelector('[data-vbox-display]').textContent=vboxModes[Math.round(s.mode)].toUpperCase();el.querySelector('[data-vbox-info]').textContent=bits+' BIT · '+(band/1000).toFixed(1)+' kHz';}
function mountVintageBox(){const el=document.querySelector('[data-afx="vintageBox"]');if(!el)return;for(const b of el.querySelectorAll('[data-vbox-mode]'))b.addEventListener('click',()=>set(vboxId,'mode',Number(b.dataset.vboxMode)));const meter=el.querySelector('.vbox-meter'),bars=[...meter.querySelectorAll('i')],samples=new Float32Array(256);let frame=0,visible=false,last=0,level=0;function loop(t){frame=0;if(!el.open||!visible||document.hidden)return;if(t-last>80){const a=rack?.stages.get(vboxId)?.fx?.analyser;let peak=0;if(a&&state[vboxId].enabled&&state[vboxId].mix>0){a.getFloatTimeDomainData(samples);for(const x of samples)peak=Math.max(peak,Math.abs(x));}level=Math.max(peak,level*.68);const n=level>.001?Math.max(1,Math.ceil(16*clamp((20*Math.log10(level)+48)/48,0,1))):0;bars.forEach((b,i)=>b.classList.toggle('lit',i<n));last=t;}frame=requestAnimationFrame(loop);}function start(){if(frame)cancelAnimationFrame(frame);frame=0;if(el.open&&visible&&!document.hidden)frame=requestAnimationFrame(loop);}const ob=new IntersectionObserver(e=>{visible=e.some(x=>x.isIntersecting);start();});ob.observe(meter);el.addEventListener('toggle',start);document.addEventListener('visibilitychange',start);paintVintageBox();}

// 15.8.10a — Gatekeeper: finite-memory spectral transformation, no feedback paths.
const gateId='gatekeeper',gateModes=['Emergence','Dissolution','Passage','Suspension','Awakening'];
const gateParams={threshold:[0,1,.46],sensitivity:[0,1,.55],crossing:[0,1,.55],veil:[0,1,.65],essence:[0,1,.48],ascension:[0,1,.45],suspension:[0,1,.45],return:[0,1,.55],judgment:[0,1,.42],mix:[0,1,.42],mode:[0,4,0]};
const gateDb=v=>-60+54*v;
register(gateId,{params:gateParams,format:(k,v)=>k==='threshold'?Math.round(gateDb(v))+' dB':k==='mode'?gateModes[Math.round(v)]:Math.round(v*100)+'%',build(c){
 const nodes=[],sources=[],make=(type,...args)=>{const n=c[type](...args);nodes.push(n);return n;},gain=v=>{const n=make('createGain');n.gain.value=v;return n;},filter=(type,f,q=-3.1)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=f;n.Q.value=q;return n;},shape=fn=>{const n=make('createWaveShaper');n.curve=Float32Array.from({length:4097},(_,i)=>fn(i/2048-1));return n;},set=(p,v)=>smooth(p,v,c);
 const input=gain(1),out=gain(.82),det=gain(1),split=make('createChannelSplitter',2),detStereo=gain(1);detStereo.channelCount=2;detStereo.channelCountMode='explicit';input.connect(detStereo);detStereo.connect(split);
 for(let i=0;i<2;i++){const rect=shape(x=>Math.abs(x)),half=gain(.5);split.connect(rect,i);rect.connect(half);half.connect(det);}
 // Monotonic, non-resonant envelope. All detector connections are feed-forward.
 const fast=filter('lowpass',15,-6),slow=filter('lowpass',1.5,-6),fg=gain(.65),sg=gain(.35),env=gain(1),scale=gain(1),gate=shape(x=>0),gateSmooth=filter('lowpass',10,-6),analyser=make('createAnalyser');analyser.fftSize=256;
 det.connect(fast);fast.connect(fg);fast.connect(slow);slow.connect(sg);fg.connect(env);sg.connect(env);env.connect(scale);scale.connect(gate);gate.connect(gateSmooth);gateSmooth.connect(analyser);
 const source=filter('highpass',32),dark=filter('lowpass',700),clear=filter('lowpass',11000),air=filter('highpass',1500),airLP=filter('lowpass',8000),body=filter('bandpass',700,.65),sum=gain(1);
 input.connect(source);source.connect(dark);source.connect(clear);source.connect(air);air.connect(airLP);source.connect(body);
 // Dynamic gain lanes. Audio-rate control is limited to a convex interpolation of nonnegative weights.
 const lane=(src,dest)=>{const n=gain(0),a=gain(0);src.connect(n);n.connect(dest);gateSmooth.connect(a);a.connect(n.gain);return {n,a};};
 const darkLane=lane(dark,sum),clearLane=lane(clear,sum),airLane=lane(airLP,sum),bodyLane=lane(body,sum);
 // Two opposite moving, short delay paths: genuine time-varying spectral comb coloration and stereo dispersion.
 const motionBus=gain(1),motionLane=lane(motionBus,sum),osc=make('createOscillator');osc.frequency.value=.25;sources.push(osc);
 const motion=[-1,1].map((sign,i)=>{const d=make('createDelay',.09),mod=gain(0),p=make('createStereoPanner'),g=gain(.5);d.delayTime.value=.018+i*.012;p.pan.value=sign*.8;source.connect(d);d.connect(g);g.connect(p);p.connect(motionBus);osc.connect(mod);mod.connect(d.delayTime);return {d,mod,sign};});osc.start();
 // Finite impulse response with a broad, aperiodic cloud of reflections. No recirculation, no tuned ringing.
 const tailSend=gain(1),tailIn=lane(source,tailSend),tailFilter=filter('lowpass',4800),tailHP=filter('highpass',95),conv=make('createConvolver'),tailOut=gain(0);tailSend.connect(tailHP);tailHP.connect(tailFilter);tailFilter.connect(conv);conv.connect(tailOut);tailOut.connect(sum);
 const dur=4.5,rate=c.sampleRate,len=Math.ceil(dur*rate),ir=c.createBuffer(2,len,rate);let seed=87193;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);let low=0;for(let i=Math.floor(rate*.018);i<len;i++){let t=i/rate;low=.53*low+.47*(rnd()*2-1);a[i]=low*Math.min(1,t/.055)*Math.exp(-1.9*t)*Math.max(0,Math.min(1,(dur-t)/.35));}for(let j=0;j<16;j++){const t=.023+j*.027+rnd()*.014;let n=Math.floor(t*rate);a[n]+=(rnd()>.5?1:-1)*.45*Math.exp(-3*t);}}
 conv.normalize=true;conv.buffer=ir;
 // Independent finite, irregular echoes. Every tap receives only the input; no path returns to itself.
 const echoBus=gain(1),echoLane=lane(echoBus,sum),taps=[.115,.241,.389,.613].map((t,i)=>{const d=make('createDelay',1.6),f=filter('lowpass',3600),g=gain(.12),p=make('createStereoPanner');d.delayTime.value=t;p.pan.value=[-.82,.78,-.42,.43][i];source.connect(d);d.connect(f);f.connect(g);g.connect(p);p.connect(echoBus);return {d,f,g,t,i};});
 // Bound wet output independent of detector or input amplitude. No gain is applied after the bound except attenuation.
 const protectHP=filter('highpass',32),protectLP=filter('lowpass',Math.min(11500,c.sampleRate*.40)),guard=shape(x=>.68*Math.tanh(1.35*x)/Math.tanh(1.35));sum.connect(protectHP);protectHP.connect(protectLP);protectLP.connect(guard);guard.connect(out);
 let lastCurve='';
 return {in:input,out,analyser,update(s){const m=Math.round(s.mode),cross=s.crossing,ret=s.return,veil=s.veil,e=s.essence,a=s.ascension,susp=s.suspension;
 set(fast.frequency,3+65*cross*cross);set(slow.frequency,.25+8*(1-ret)**2);set(fg.gain,.30+.63*(1-ret));set(sg.gain,.70-.63*(1-ret));set(gateSmooth.frequency,3+35*cross);set(scale.gain,.4+1.6*s.sensitivity);
 const key=s.threshold+'|'+s.judgment;if(key!==lastCurve){lastCurve=key;const threshold=gateDb(s.threshold),width=3+25*(1-s.judgment);gate.curve=Float32Array.from({length:4097},(_,i)=>{const x=Math.max(0,i/2048-1),db=20*Math.log10(Math.max(1e-8,x));const t=clamp((db-threshold+width/2)/width,0,1);return t*t*(3-2*t);});}
 set(dark.frequency,180+3600*(1-veil)**2);set(clear.frequency,Math.min(c.sampleRate*.4,4800+6800*a));set(air.frequency,650+2350*(1-a));set(airLP.frequency,Math.min(c.sampleRate*.38,3300+5700*a));set(body.frequency,[520,340,900,660,1200][m]*(.7+.6*a));
 // Each row: dark, clear, air, body, moving stereo, tail excitation, discrete echo; each pair is closed/open.
 const weights=[
 [[.76,.07],[.04,.48],[0,.36],[.10,.06],[.03,.48],[.03,.48],[.01,.14]], // Emergence: opening blooms into a displaced bright layer.
 [[.40,.08],[.03,.76],[.02,.04],[.12,.04],[.35,.05],[.65,.40],[.50,.03]], // Dissolution: clear attack, dark scattered memory on release.
 [[.70,.06],[.03,.27],[.02,.36],[.20,.08],[.10,.65],[.17,.30],[.23,.24]], // Passage: dark centered versus bright mobile stereo.
 [[.08,.03],[.02,.22],[.03,.08],[.04,.08],[.10,.24],[.15,.92],[.17,.45]], // Suspension: finite diffuse afterimage dominates.
 [[.83,.015],[.01,.92],[0,.19],[.04,.025],[.02,.18],[.04,.16],[.03,.025]] // Awakening: pronounced opening of clarity, minimal lingering tail.
 ][m];
 const lanes=[darkLane,clearLane,airLane,bodyLane,motionLane,tailIn,echoLane];for(let i=0;i<lanes.length;i++){let [lo,hi]=weights[i];const factor=i===2?.2+.8*a:i===5||i===6?.25+.75*susp:1-.45*e;lo*=factor;hi*=factor;if(i===1){lo+=.42*e;hi+=.42*e;}set(lanes[i].n.gain,lo);set(lanes[i].a.gain,hi-lo);}
 set(osc.frequency,[.20,.13,.42,.09,.24][m]*(.4+2.6*cross));for(const x of motion){set(x.d.delayTime,(x.sign===-1?.012:.026)+.013*veil);set(x.mod.gain,x.sign*(.0007+.006*veil)*(m===2?1.35:1));}
 set(tailFilter.frequency,Math.min(c.sampleRate*.38,950+6400*a*(1-.45*veil)));set(tailOut.gain,(.14+.64*susp)*[.65,1.0,.7,1.25,.42][m]);for(const x of taps){set(x.d.delayTime,x.t*(.6+1.65*susp));set(x.f.frequency,900+5300*a*(1-.45*veil));set(x.g.gain,[.24,.19,.14,.09][x.i]*(.35+.65*susp));}
 },dispose(){for(const n of sources)try{n.stop();}catch(_){}for(const n of nodes)try{n.disconnect();}catch(_){}}};
}});
function paintGate(){const el=document.querySelector('[data-afx="gatekeeper"]');if(!el)return;for(const b of el.querySelectorAll('[data-gate-mode]'))b.setAttribute('aria-pressed',String(+b.dataset.gateMode===Math.round(state[gateId].mode)));gateVisual?.paint();}
function mountGate(){const el=document.querySelector('[data-afx="gatekeeper"]');if(!el)return;for(const b of el.querySelectorAll('[data-gate-mode]'))b.addEventListener('click',()=>set(gateId,'mode',+b.dataset.gateMode));const canvas=el.querySelector('.gate-portal'),g=canvas.getContext('2d'),status=el.querySelector('.gate-state'),samples=new Float32Array(256),reduced=matchMedia('(prefers-reduced-motion: reduce)');let frame=0,visible=false,last=0,opening=0,burst=-1e6,was=false;
 function draw(t){const s=state[gateId],active=s.enabled&&s.mix>0,a=rack?.stages.get(gateId)?.fx?.analyser;let level=0;if(active&&a){a.getFloatTimeDomainData(samples);for(let i=0;i<samples.length;i++)level+=samples[i];level=clamp(level/samples.length,0,1);}opening+=(level-opening)*(reduced.matches?1:.38);const crossed=opening>.5;if(crossed&&!was)burst=t;was=crossed;
 const rect=canvas.getBoundingClientRect(),d=Math.min(1.5,devicePixelRatio||1),w=Math.max(1,Math.round(rect.width*d)),h=Math.max(1,Math.round(rect.height*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}g.clearRect(0,0,w,h);g.save();g.scale(w/1672,h/475);const o=opening,tm=reduced.matches?0:t/1000;
 // Portal opening follows the audio-rate detector; the artwork itself remains static.
 g.save();g.beginPath();g.moveTo(700,458);g.lineTo(700,282);g.bezierCurveTo(700,207,758,150,835,146);g.bezierCurveTo(910,151,970,207,970,282);g.lineTo(970,458);g.closePath();g.clip();
 const glow=g.createRadialGradient(835,315,0,835,315,185);glow.addColorStop(0,`rgba(255,255,243,${.08+.86*o})`);glow.addColorStop(.32,`rgba(215,207,255,${.05+.57*o})`);glow.addColorStop(.7,`rgba(145,153,208,${.015+.27*o})`);glow.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=glow;g.fillRect(680,130,310,335);
 const rx=2+o*121;g.strokeStyle=`rgba(255,247,220,${.16+.78*o})`;g.lineWidth=1.5+o*3;g.beginPath();g.ellipse(835,310,rx,140,0,0,Math.PI*2);g.stroke();for(let i=0;i<4;i++){g.strokeStyle=`rgba(222,224,255,${o*(.28-i*.045)})`;g.lineWidth=1.2;g.beginPath();g.ellipse(835,310,rx*(.35+i*.20),80+i*16,Math.sin(tm*.4+i)*.1,0,Math.PI*2);g.stroke();}
 const q=document.querySelector('#dbInstrumentShell')?.dataset.livingQuality||'balanced',count=q==='eco'?8:q==='cinematic'?48:22;for(let i=0;i<count;i++){const f=(i*.618033+tm*(.12+.06*s.crossing))%1,ang=i*2.39996;g.fillStyle=`rgba(255,250,226,${o*(1-f)*.72})`;g.beginPath();g.arc(835+Math.cos(ang+tm*.12)*rx*f,310+Math.sin(ang+tm*.12)*143*f,1.1+i%3*.65,0,Math.PI*2);g.fill();}g.restore();
 // Trace light along the existing engraved arch and side glyphs on a crossing event.
 const age=(t-burst)/1000,flash=age<1.45?Math.max(0,1-age/1.45):0;if(active&&(o>.02||flash>0)){const n=q==='eco'?1:q==='cinematic'?5:3;for(let i=0;i<n;i++){const p=reduced.matches?.5:(age*.85+i*.16)%1;if(p<0)continue;const theta=Math.PI+p*Math.PI;const x=835+170*Math.cos(theta),y=285+171*Math.sin(theta);g.shadowColor='#fff6d7';g.shadowBlur=10;g.fillStyle=`rgba(255,251,230,${Math.max(flash,o*.32)})`;g.strokeStyle=g.fillStyle;g.lineWidth=2.8;g.beginPath();g.ellipse(835,285,170,171,0,Math.max(Math.PI,theta-.15),theta);g.stroke();g.beginPath();g.arc(x,y,3.2,0,Math.PI*2);g.fill();for(const sx of [670,1000]){const yy=285+165*(reduced.matches?.5:p);g.beginPath();g.moveTo(sx,Math.max(285,yy-19));g.lineTo(sx,yy);g.stroke();g.beginPath();g.arc(sx,yy,3,0,Math.PI*2);g.fill();}}g.shadowBlur=0;for(const x of [437,1233]){g.fillStyle=`rgba(255,248,219,${flash*.15})`;g.beginPath();g.ellipse(x,362,31,31,0,0,Math.PI*2);g.fill();}}
 g.restore();const txt=!active?'SEALED · BYPASSED':crossed?'THRESHOLD CROSSED':opening>.03?'PASSAGE OPENING':'THRESHOLD SEALED';if(status.textContent!==txt)status.textContent=txt;
 }
 function loop(t){frame=0;if(!visible||!el.open||document.hidden)return;const q=document.querySelector('#dbInstrumentShell')?.dataset.livingQuality;if(t-last>(reduced.matches?200:q==='eco'?125:q==='cinematic'?33:60)){draw(t);last=t;}frame=requestAnimationFrame(loop);}
 function start(){if(frame)cancelAnimationFrame(frame);frame=0;if(visible&&el.open&&!document.hidden)frame=requestAnimationFrame(loop);}
 const ob=new IntersectionObserver(e=>{visible=e.some(x=>x.isIntersecting);start();});ob.observe(canvas);el.addEventListener('toggle',start);document.addEventListener('visibilitychange',start);gateVisual={paint(){if(visible&&el.open)draw(performance.now());}};paintGate();}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',dreadMount,{once:true});else dreadMount();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();

// 15.8.6a — Stomp Memory. Isolated, event-driven factory and user library.
function mountStompMemory(){
 const id='ultraMetalStomp', el=document.querySelector('[data-afx="'+id+'"] .stomp-memory');if(!el||stompMemory)return;
 const dialog=document.getElementById('dbStompNavigator');if(!dialog)return;
 const q=k=>el.querySelector('[data-stomp="'+k+'"]')||dialog.querySelector('[data-stomp="'+k+'"]'), keys=['drive','tight','crush','character','tone','cabinet','output','mix'], families=['Tight','Industrial','Doom','Grind','Blackened','Lead'], storageKey='db.stompMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[
 ['Mechanical Djent',[.82,.95,.35,0,.62,.85,-5,1]],['Precision Hammer',[.68,1,.20,0,.72,.91,-4,.96]],['Razor Chug',[.91,.87,.56,0,.82,.70,-7,.96]],
 ['Industrial War Machine',[.78,.65,.40,1,.48,.85,-4,1]],['Factory Collapse',[.92,.48,.76,1,.34,.62,-7,.95]],['Steel March',[.66,.82,.28,1,.58,.94,-3,.92]],
 ['Doom Monolith',[.90,.15,.50,2,.25,.90,-6,.90]],['Abyss Weight',[.78,.06,.30,2,.15,.98,-5,1]],['Cathedral Crush',[.97,.28,.69,2,.38,.82,-8,.95]],
 ['Grinder Core',[.95,.80,.90,3,.80,.55,-8,.85]],['Shred Furnace',[.83,.65,.74,3,.63,.78,-6,1]],['Machine Teeth',[.76,.98,.98,3,.90,.38,-9,.82]],
 ['Frozen Blade',[.85,.90,.65,4,.88,.70,-6,.95]],['Ashen Ritual',[.79,.70,.48,4,.65,.91,-5,1]],['Void Razor',[.96,.98,.88,4,.98,.51,-9,.90]],
 ['Lead Inferno',[.72,.45,.20,5,.65,.75,-3,.80]],['Burning Halo',[.61,.25,.10,5,.52,.94,-2,.88]],['Molten Scream',[.88,.60,.40,5,.82,.63,-6,.96]]
 ];
 const factory=specs.map(([name,a],i)=>({id:'f'+i,name,params:fromArray(a),user:false}));
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='character'?1:k==='output'?.5:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Stomp',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / 18`;q('family').textContent=families[Math.round(state[id].character)]||'Tight';q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||String(p.params.character)===filter)&&(!term||(p.name+' '+families[p.params.character]).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='stomp-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='stomp-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='stomp-nav-row-meta';meta.textContent=families[p.params.character]+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='stomp-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Stomps yet. Use Save Stomp to create your first.':'No matching Stomps. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'STOMP':'STOMPS'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${families[p.params.character]} | Drive ${Math.round(p.params.drive*100)}% · Tight ${Math.round(p.params.tight*100)}% · Crush ${Math.round(p.params.crush*100)}% · Tone ${Math.round(p.params.tone*100)}% · Cabinet ${Math.round(p.params.cabinet*100)}% · Output ${p.params.output} dB · Mix ${Math.round(p.params.mix*100)}%`:'Select a Stomp to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER STOMP · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Stomp name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Stomp restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Stomps).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Stomp saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Stomp updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Stomp loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Stomp renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Stomp',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Stomp'};browse();paintMemory();message('User Stomp deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 stompMemory={paint:paintMemory,externalLoad};externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountStompMemory,{once:true});else mountStompMemory();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountPump,{once:true});else mountPump();
function mountPumpMemory(){
 const id='transcendentalPump', el=document.querySelector('[data-afx="'+id+'"] .pump-memory');if(!el||pumpMemory)return;
 const dialog=document.getElementById('dbPumpNavigator');if(!dialog)return;
 const q=k=>el.querySelector('[data-pump="'+k+'"]')||dialog.querySelector('[data-pump="'+k+'"]'), keys=['depth','speed','pulse','wave','resonance','release','intensity','mix','mode','sync','link','shapeType','destination','repeat','phaseLock','noteTrigger'], families=['Cycle','Gate','Duck','Breathe'], storageKey='db.pumpMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]??definitions.get(id).params[k][2]]));
 const specs=[["Transcendental Trance",[0.8,0.33,0.46,0.42,0.3,0.68,0.8,1.0,0,1,1,1]],["Bullet Time",[0.9,0.28,0.32,0.55,0.95,0.76,0.7,0.85,0,0,0,2]],["Resonant Flight",[0.65,0.5,0.55,0.38,0.6,0.65,0.55,0.9,0,1,1,4]],["Neon Orbit",[0.48,0.33,0.43,0.58,0.75,0.8,0.36,0.65,0,1,0,1]],["Industrial Pulse",[1.0,0.75,0.38,0.42,0.2,0.12,0.95,1.0,1,1,1,3]],["Machine Gate",[0.96,0.83,0.48,0.35,0.15,0.08,0.9,1.0,1,1,1,3]],["Fractured Time",[0.85,0.67,0.23,0.52,0.8,0.24,0.75,0.9,1,1,0,6]],["Stutter Portal",[0.75,1.0,0.13,0.32,0.45,0.1,0.85,0.85,1,1,1,6]],["Celestial Sidechain",[0.9,0.33,0.4,0.48,0.15,0.74,0.85,1.0,2,1,1,4]],["Four on the Floor",[1.0,0.33,0.45,0.45,0.05,0.72,0.9,1.0,2,1,1,4]],["Deep Recovery",[0.85,0.33,0.7,0.62,0.2,0.95,0.6,1.0,2,1,1,4]],["Afterglow Duck",[0.62,0.5,0.38,0.32,0.48,0.79,0.5,0.85,2,1,0,5]],["Breathing Dimensions",[0.65,0.12,0.65,0.3,0.55,0.88,0.4,0.7,3,0,0,1]],["Astral Inhale",[0.48,0.05,0.73,0.24,0.32,0.94,0.2,0.75,3,0,1,2]],["Luminous Tide",[0.8,0.17,0.55,0.4,0.55,0.82,0.45,0.85,3,0,1,5]],["Floating Sanctuary",[0.35,0.0,0.8,0.18,0.25,0.92,0.15,0.65,3,0,0,1]]];
 specs.push(...[["Anthem Ascension",[0.85,0.33,0.45,0.42,0.25,0.7,0.8,1,2,1,1,4,0,0,1,0]],["Resonant Wobble",[0.9,0.5,0.5,0.44,0.4,0.48,0.8,1,0,1,1,1,1,0,1,0]],["Neon Repeater",[0.8,0.33,0.28,0.43,0.1,0.22,0.86,1,1,1,1,6,0,3,1,0]],["Dimensional Hoover",[0.88,0.5,0.55,0.58,0.36,0.45,0.85,0.9,0,1,0,2,3,1,1,0]],["Fractal Bass",[0.92,0.67,0.45,0.55,0.43,0.38,0.95,1,0,1,1,3,2,1,1,0]],["Industrial Heartbeat",[0.94,0.33,0.32,0.58,0.36,0.24,0.95,0.95,1,1,1,6,3,1,1,0]],["Hyperspace Motion",[0.75,0.5,0.54,0.32,0.65,0.7,0.65,0.85,0,1,0,2,1,2,1,0]],["Transcendence",[0.82,0.18,0.67,0.36,0.55,0.85,0.68,0.85,3,0,0,1,3,0,0,1]]]);
 const factory=specs.map(([name,a],i)=>({id:'f'+i,name,params:fromArray(a),user:false}));
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>(['shapeType','destination','repeat','phaseLock','noteTrigger'].includes(k)&&raw[k]==null)||(typeof raw[k]==='number'&&Number.isFinite(raw[k]))))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=['mode','sync','link','shapeType','destination','repeat','phaseLock','noteTrigger'].includes(k)?1:.01;const v=clamp(raw[k]??0,lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Pump',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=(families[Math.round(state[id].mode)]||'Cycle')+' · '+pumpWaveNames[Math.round(state[id].shapeType)]+' · '+pumpDestNames[Math.round(state[id].destination)];q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||String(p.params.mode)===filter)&&(!term||(p.name+' '+families[p.params.mode]+' '+pumpWaveNames[p.params.shapeType]+' '+pumpDestNames[p.params.destination]).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='pump-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='pump-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='pump-nav-row-meta';meta.textContent=families[p.params.mode]+' · '+pumpWaveNames[p.params.shapeType]+' · '+pumpDestNames[p.params.destination]+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='pump-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Pumps yet. Use Save Pump to create your first.':'No matching Pumps. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'PUMP':'PUMPS'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${families[p.params.mode]} | Depth ${Math.round(p.params.depth*100)}% · Speed ${p.params.sync?pumpDivision(p.params)[0]:pumpRate(p.params).toFixed(2)+' Hz'} · Pulse ${Math.round(p.params.pulse*100)}% · Shape ${pumpWaveNames[p.params.shapeType]} · Curve ${Math.round(p.params.wave*100)}% · Resonance ${Math.round(p.params.resonance*100)}% · Release ${Math.round(p.params.release*100)}% · Intensity ${Math.round(p.params.intensity*100)}% · Mix ${Math.round(p.params.mix*100)}% · Sync ${p.params.sync?'ON':'OFF'} · Link ${p.params.link?'ON':'OFF'} · Destination ${pumpDestNames[p.params.destination]} · Repeat ${p.params.repeat?`${p.params.repeat+1}×`:'OFF'} · Phase Lock ${p.params.phaseLock?'ON':'OFF'} · Note Trigger ${p.params.noteTrigger?'ON':'OFF'}`:'Select a Pump to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER PUMP · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Pump name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Pump restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Pumps).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Pump saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Pump updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Pump loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Pump renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Pump',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Pump'};browse();paintMemory();message('User Pump deleted. Sound unchanged.');});
 let slotMemory=[null,null];
 function alignLive(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Manual Pump',params:live()};previous=null;paintMemory();}
 function externalLoad(){slotMemory=[null,null];alignLive();}
 function beforeSlot(slot){slotMemory[slot]={active:clone(active),previous};}
 function afterSlot(slot){const saved=slotMemory[slot];if(saved){active=clone(saved.active);previous=saved.previous;const current=get(active.id);if(current)active.name=current.name;const prior=get(previous?.base.id);if(prior)previous.base.name=prior.name;if(active.id&&!get(active.id))active={id:null,name:'Manual Pump',params:live()};if(previous?.base.id&&!get(previous.base.id))previous.base={...previous.base,id:null,name:'Manual Pump'};paintMemory();}else alignLive();}
 pumpMemory={paint:paintMemory,externalLoad,beforeSlot,afterSlot};externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountPumpMemory,{once:true});else mountPumpMemory();
function mountRealmMemory(){
 const id='realmCode', el=document.querySelector('[data-afx="'+id+'"] .realm-memory');if(!el||realmMemory)return;
 const dialog=document.getElementById('dbRealmNavigator');if(!dialog)return;
 const q=k=>el.querySelector('[data-realm="'+k+'"]')||dialog.querySelector('[data-realm="'+k+'"]'), keys=[...realmKeys,'mode'], families=realmModes, storageKey='db.realmMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Source Code", [0.94, 0.06, 0.32, 0.15, 4, 0.12, 0.96, 0.42, 0.18, 0.35, 0]], ["Dream Algorithm", [0.85, 0.18, 0.65, 0.37, 6, 0.23, 0.83, 0.7, 0.36, 0.46, 0]], ["Reality Fragment", [0.28, 0.9, 0.73, 0.52, 4, 0.2, 0.3, 0.85, 0.65, 0.48, 1]], ["Symmetry Collapse", [0.12, 1, 0.9, 0.74, 6, 0.42, 0.17, 0.94, 0.72, 0.56, 1]], ["Recursive Universe", [0.7, 0.31, 0.48, 0.66, 6, 0.88, 0.69, 0.72, 0.3, 0.48, 2]], ["Infinite Architecture", [0.9, 0.16, 0.6, 0.85, 4, 0.96, 0.89, 0.64, 0.18, 0.5, 2]], ["The Unwritten Dimension", [0.65, 0.45, 0.7, 0.78, 6, 0.38, 0.4, 0.79, 0.48, 0.48, 3]], ["Quantum Mirage", [0.55, 0.62, 0.95, 0.39, 5, 0.28, 0.49, 0.92, 0.72, 0.52, 3]], ["Beyond the Simulation", [0.42, 0.78, 0.82, 0.72, 6, 0.67, 0.26, 0.91, 0.81, 0.52, 4]], ["The Code of Creation", [0.88, 0.35, 0.75, 0.59, 6, 0.58, 0.74, 0.86, 0.46, 0.54, 4]]];
 const factory=specs.map(([name,a],i)=>({id:'f'+i,name,params:fromArray(a),user:false}));
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=['mode','dimension'].includes(k)?1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Realm',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=families[Math.round(state[id].mode)]||'Symmetry';q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||String(p.params.mode)===filter)&&(!term||(p.name+' '+families[p.params.mode]).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='realm-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='realm-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='realm-nav-row-meta';meta.textContent=families[p.params.mode]+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='realm-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Realms yet. Use Save Realm to create your first.':'No matching Realms. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'REALM':'REALMS'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${families[p.params.mode]} | `+realmKeys.map(k=>k[0].toUpperCase()+k.slice(1)+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Realm to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER REALM · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Realm name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Realm restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Realms).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Realm saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Realm updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Realm loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Realm renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Realm',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Realm'};browse();paintMemory();message('User Realm deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 realmMemory={paint:paintMemory,externalLoad};externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

function mountVintageMemory(){
 const id='vintageBox', el=document.querySelector('[data-afx="'+id+'"] .vintage-memory');if(!el||vintageMemory)return;
 const dialog=document.getElementById('dbVintageNavigator');if(!dialog)return;
 const vboxKeys=['warmth','ensemble','drift','resolution','bandwidth','tone','spread','mix'];
 const q=k=>el.querySelector('[data-vintage="'+k+'"]')||dialog.querySelector('[data-vintage="'+k+'"]'), keys=[...vboxKeys,'mode'], families=vboxModes, storageKey='db.vintageBoxMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Memories of 1986", [0.45, 0.65, 0.22, 16, 14000, 0.55, 0.9, 0.65, 0]], ["Midnight Cityscape", [0.35, 0.85, 0.25, 16, 12000, 0.65, 1, 0.55, 0]], ["Golden Receiver", [0.72, 0.2, 0.08, 16, 15000, 0.48, 0.35, 0.75, 0]], ["Analog Afterglow", [0.55, 0.92, 0.38, 16, 10000, 0.42, 0.95, 0.7, 0]], ["Digital Memories", [0.25, 0.35, 0.15, 12, 9500, 0.7, 0.65, 0.7, 1]], ["Neon Computer", [0.15, 0.22, 0.05, 10, 11500, 0.88, 0.45, 0.82, 1]], ["1984 Digital Choir", [0.32, 0.78, 0.12, 12, 8500, 0.52, 0.95, 0.67, 1]], ["Crystal Cartridge", [0.2, 0.42, 0.09, 8, 11000, 0.82, 0.55, 0.73, 1]], ["Lost VHS Recording", [0.6, 0.48, 0.85, 12, 4500, 0.3, 0.75, 0.8, 2]], ["Forgotten Television", [0.4, 0.55, 0.75, 10, 2800, 0.2, 0.8, 0.9, 2]], ["Late Night Broadcast", [0.48, 0.3, 0.45, 14, 6100, 0.45, 0.5, 0.72, 2]], ["Tape Worn Dreams", [0.68, 0.88, 0.95, 11, 3800, 0.28, 1, 0.84, 2]], ["Arcade Dimensions", [0.55, 0.2, 0.12, 6, 8000, 0.85, 0.45, 0.85, 3]], ["Insert Coin", [0.18, 0.06, 0.03, 4, 9000, 0.95, 0.15, 0.95, 3]], ["Pixel Highway", [0.38, 0.45, 0.14, 8, 8500, 0.78, 0.8, 0.72, 3]], ["Final Boss", [0.85, 0.25, 0.35, 5, 5700, 0.62, 0.6, 0.9, 3]]];
 const factory=specs.map(([name,a],i)=>({id:'f'+i,name,params:fromArray(a),user:false}));
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='bandwidth'?100:['mode','resolution'].includes(k)?1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=families[Math.round(state[id].mode)]||'Analog';q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||String(p.params.mode)===filter)&&(!term||(p.name+' '+families[p.params.mode]).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='vintage-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='vintage-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='vintage-nav-row-meta';meta.textContent=families[p.params.mode]+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='vintage-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${families[p.params.mode]} | `+vboxKeys.map(k=>k[0].toUpperCase()+k.slice(1)+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 vintageMemory={paint:paintMemory,externalLoad};externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}


// The graph is an artistic projection of a four-dimensional cube, driven by live RealmCode settings.
function mountRealmVisual(){
 const el=document.querySelector('[data-afx="realmCode"]');if(!el)return;const canvas=el.querySelector('.realm-display'),ctx=canvas?.getContext('2d');if(!ctx)return;
 let frame=0,last=0,visible=false;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function quality(){const q=document.querySelector('#dbInstrumentShell')?.dataset.livingQuality||document.querySelector('#dbInstrumentShell')?.dataset.visualQuality;return q==='eco'?'eco':q==='cinematic'?'cinematic':'balanced';}
 function draw(t){const rect=canvas.getBoundingClientRect(),density=Math.min(2,devicePixelRatio||1),ww=Math.max(1,Math.round(rect.width*density)),hh=Math.max(1,Math.round(rect.height*density));if(canvas.width!==ww||canvas.height!==hh){canvas.width=ww;canvas.height=hh;}const s=state[realmId],w=canvas.width,h=canvas.height,m=Math.round(s.mode),n=Math.round(s.dimension),a=(reduced.matches?0:t/1000)*(.12+.65*s.evolution),active=s.enabled&&s.mix>0;ctx.clearRect(0,0,w,h);
 const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.55);bg.addColorStop(0,active?'#15372c':'#151e29');bg.addColorStop(1,'#03070b');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#376155';ctx.globalAlpha=.22;ctx.lineWidth=.6*density;for(let x=w/2;x<w;x+=w/12){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();ctx.beginPath();ctx.moveTo(w-x,0);ctx.lineTo(w-x,h);ctx.stroke();}for(let y=h/6;y<h;y+=h/6){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}ctx.globalAlpha=1;
 const points=[];for(let i=0;i<16;i++){let x=(i&1)?1:-1,y=(i&2)?1:-1,z=(i&4)?1:-1,v=(i&8)?1:-1;const turn=a*(.6+s.coherence*.4)+s.phase*1.5,skew=(1-s.symmetry)*s.asymmetry;const xx=x*Math.cos(turn)-z*Math.sin(turn),zz=x*Math.sin(turn)+z*Math.cos(turn),yy=y*Math.cos(turn*.7)-v*Math.sin(turn*.7),vv=y*Math.sin(turn*.7)+v*Math.cos(turn*.7);const jitter=Math.sin(a*(1+i*.06)+i*2.1)*skew*(m===1||m===4?.7:.28);const scale=Math.min(w*.19,h*.28)*(1+.16*zz+.10*vv);points.push([w/2+(xx+.27*vv+jitter)*scale*1.3,h/2+(yy+.20*zz+jitter*.5)*scale,zz]);}
 const colors=['#80f4d0','#b897ff','#77bfff','#f7e8ad'];const eco=quality()==='eco';ctx.lineWidth=eco?0.9*density:1.25*density;
 for(let i=0;i<16;i++)for(let bit=0;bit<4;bit++){const j=i^(1<<bit);if(j<i)continue;const p=points[i],q=points[j];ctx.globalAlpha=active?.58+.32*s.illusion:.35;ctx.strokeStyle=colors[bit];ctx.setLineDash(m===1&&((i+bit)%4===0)?[5,4]:[]);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();ctx.setLineDash([]);if(active&&!reduced.matches&&!eco&&((i+bit)%6<n)){const v=(a*(.8+bit*.18)+i*.137)%1;ctx.globalAlpha=.9;ctx.fillStyle=colors[bit];ctx.beginPath();ctx.arc(p[0]+(q[0]-p[0])*v,p[1]+(q[1]-p[1])*v,1.65*density,0,Math.PI*2);ctx.fill();}}
 ctx.globalAlpha=1;for(let i=0;i<points.length;i++){const p=points[i];ctx.fillStyle=(i.toString(2).replace(/0/g,'').length%2)?'#b79cff':'#d7fff3';ctx.beginPath();ctx.arc(p[0],p[1],eco?1.4*density:2*density,0,Math.PI*2);ctx.fill();}
 if(active&&(m===2||m===4)){ctx.strokeStyle='#a586ed';for(let k=0;k<3;k++){ctx.globalAlpha=.15+s.recursion*.15;ctx.beginPath();ctx.ellipse(w/2,h/2,(.24+k*.06)*w,(.18+k*.09)*h,0,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;}
 }
 function loop(t){frame=0;if(!el.open||!visible||document.hidden)return;if(t-last>(quality()==='eco'?125:quality()==='cinematic'?28:50)){draw(t);last=t;}if(!reduced.matches)frame=requestAnimationFrame(loop);}
 function start(){if(frame)cancelAnimationFrame(frame);frame=0;if(el.open&&visible&&!document.hidden){if(reduced.matches)draw(0);else frame=requestAnimationFrame(loop);}}
 const ob=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);start();});ob.observe(canvas);el.addEventListener('toggle',start);document.addEventListener('visibilitychange',start);reduced.addEventListener?.('change',start);
 for(const b of el.querySelectorAll('[data-realm-mode]'))b.addEventListener('click',()=>set(realmId,'mode',Number(b.dataset.realmMode)));
 realmVisual={paint(){const s=state[realmId];for(const b of el.querySelectorAll('[data-realm-mode]'))b.setAttribute('aria-pressed',String(Number(b.dataset.realmMode)===Math.round(s.mode)));el.querySelector('.realm-graph-label').textContent=realmModes[Math.round(s.mode)].toUpperCase()+' · '+Math.round(s.dimension)+' PATHS';if(reduced.matches&&el.open&&visible)draw(0);}};realmVisual.paint();draw(0);
}

if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',mountRealmVisual,{once:true});document.addEventListener('DOMContentLoaded',mountRealmMemory,{once:true});}else{mountRealmVisual();mountRealmMemory();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{mountVintageBox();mountVintageMemory();},{once:true});else{mountVintageBox();mountVintageMemory();}
function mountGateMemory(){
 const id='gatekeeper', el=document.querySelector('[data-afx="'+id+'"] .gate-memory');if(!el||gateMemory)return;
 const dialog=document.getElementById('dbGateNavigator');if(!dialog)return;
 const gateKeys=["threshold", "sensitivity", "crossing", "veil", "essence", "ascension", "suspension", "return", "judgment", "mix"];
 const q=k=>el.querySelector('[data-gate="'+k+'"]')||dialog.querySelector('[data-gate="'+k+'"]'), keys=[...gateKeys,'mode'], families=gateModes, storageKey='db.gatekeeperMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Beyond the Veil",[0.61,0.45,0.43,0.91,0.12,0.64,0.35,0.56,0.65,0.88,0]],["First Light",[0.67,0.53,0.88,0.88,0.25,0.85,0.2,0.22,0.75,0.83,0]],["Hidden Essence",[0.66,0.4,0.25,0.96,0.04,0.44,0.48,0.8,0.42,0.95,0]],["Forgotten Existence",[0.62,0.55,0.47,0.94,0.1,0.25,0.78,0.79,0.6,0.9,1]],["Fading Into Eternity",[0.6,0.56,0.22,0.86,0.08,0.5,0.98,0.9,0.36,0.94,1]],["The Last Echo",[0.69,0.55,0.81,0.78,0.2,0.36,0.79,0.45,0.83,0.88,1]],["Lucid Crossing",[0.63,0.6,0.58,0.88,0.13,0.61,0.48,0.5,0.6,0.92,2]],["Neither Here Nor There",[0.67,0.47,0.32,0.98,0.04,0.45,0.66,0.69,0.3,0.96,2]],["Parallel Existence",[0.6,0.62,0.91,0.74,0.1,0.8,0.41,0.33,0.82,0.92,2]],["Eternity in a Moment",[0.56,0.7,0.7,0.65,0.05,0.5,1,0.85,0.5,1,3]],["Suspended Soul",[0.61,0.58,0.43,0.88,0.04,0.33,0.95,0.95,0.38,0.96,3]],["Timeless Sanctuary",[0.49,0.64,0.26,0.6,0.18,0.75,0.88,0.92,0.25,0.88,3]],["Return to Consciousness",[0.66,0.5,0.4,0.95,0.07,0.52,0.18,0.45,0.55,0.94,4]],["Divine Resonance",[0.6,0.6,0.48,0.85,0.18,0.85,0.35,0.6,0.34,0.88,4]],["The Final Doorway",[0.71,0.6,0.92,0.99,0.03,0.9,0.22,0.27,0.92,1,4]]];
 const factory=specs.map(([name,a],i)=>({id:'f'+i,name,params:fromArray(a),user:false}));
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='mode'?1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=families[Math.round(state[id].mode)]||'Emergence';q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||String(p.params.mode)===filter)&&(!term||(p.name+' '+families[p.params.mode]).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='gate-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='gate-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='gate-nav-row-meta';meta.textContent=families[p.params.mode]+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='gate-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${families[p.params.mode]} | `+gateKeys.map(k=>k[0].toUpperCase()+k.slice(1)+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 gateMemory={paint:paintMemory,externalLoad};externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}



if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{mountGate();mountGateMemory();},{once:true});else{mountGate();mountGateMemory();}
function mountDreadMemory(){
 const id='dreadSpace', el=document.querySelector('[data-afx="'+id+'"] .dread-memory');if(!el||dreadMemory)return;
 const dialog=document.getElementById('dbDreadNavigator');if(!dialog)return;
 const dreadKeys=["presence", "dread", "drift", "spread", "smear", "pulse", "abyss", "decay", "instability", "mix"];
 const q=k=>el.querySelector('[data-dread="'+k+'"]')||dialog.querySelector('[data-dread="'+k+'"]'), keys=dreadKeys, storageKey='db.dreadSpaceMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Something Is Watching", "Haunting", [0.82, 0.66, 0.42, 0.85, 0.65, 0.19, 0.66, 5.5, 0.48, 0.64]], ["The Empty House", "Haunting", [0.58, 0.74, 0.25, 0.67, 0.78, 0.12, 0.76, 7.4, 0.25, 0.78]], ["Behind the Walls", "Haunting", [0.74, 0.49, 0.62, 0.91, 0.56, 0.31, 0.54, 4.3, 0.72, 0.72]], ["The Breath Behind You", "Haunting", [0.92, 0.68, 0.75, 0.78, 0.46, 0.62, 0.52, 3.1, 0.62, 0.73]], ["Bottomless Well", "Abyss", [0.48, 0.89, 0.23, 0.84, 0.92, 0.08, 0.99, 10, 0.25, 0.88]], ["The Lightless Sea", "Abyss", [0.56, 0.77, 0.55, 1, 0.96, 0.12, 0.9, 8.8, 0.42, 0.9]], ["Buried Cathedral", "Abyss", [0.46, 0.66, 0.18, 0.78, 0.95, 0.05, 0.84, 9.6, 0.16, 0.84]], ["No Way Back", "Abyss", [0.71, 0.92, 0.38, 0.94, 0.83, 0.52, 0.96, 7.8, 0.66, 0.82]], ["Eyes in the Fog", "Unrest", [0.84, 0.54, 0.89, 1, 0.72, 0.32, 0.62, 5.9, 0.89, 0.81]], ["The Unseen Pursuer", "Unrest", [0.95, 0.41, 0.97, 0.98, 0.4, 0.78, 0.48, 3.7, 0.98, 0.83]], ["Night Terror", "Unrest", [0.88, 0.7, 0.92, 0.96, 0.67, 0.94, 0.77, 5.2, 1, 0.86]], ["The Cursed Machine", "Unrest", [0.93, 0.36, 0.78, 0.65, 0.32, 0.91, 0.39, 2.4, 0.83, 0.8]], ["Forgotten Voices", "Apparitions", [0.8, 0.56, 0.41, 0.92, 0.88, 0.11, 0.72, 8.2, 0.32, 0.78]], ["The Pale Figure", "Apparitions", [0.91, 0.61, 0.59, 0.79, 0.57, 0.08, 0.54, 4.8, 0.2, 0.72]], ["A Whisper in the Void", "Apparitions", [0.55, 0.82, 0.3, 1, 0.94, 0.23, 0.94, 9.2, 0.51, 0.88]], ["The Last Witness", "Apparitions", [0.77, 0.47, 0.66, 0.89, 0.81, 0.38, 0.76, 7.1, 0.68, 0.84]]];
 const factory=specs.map(([name,family,a],i)=>({id:'f'+i,name,family,params:fromArray(a),user:false}));
 const familyOf=p=>p?.family||(p?.user?'Custom':'Live');
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='decay'?.1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true,family:'Custom'});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,family:familyOf(p),params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=familyOf(active);q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||familyOf(p)===filter)&&(!term||(p.name+' '+familyOf(p)).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='dread-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='dread-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='dread-nav-row-meta';meta.textContent=familyOf(p)+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='dread-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${familyOf(p)} | `+dreadKeys.map(k=>k[0].toUpperCase()+k.slice(1)+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true,family:'Custom'};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 dreadMemory={paint:paintMemory,externalLoad};document.querySelector('[data-afx="dreadSpace"] [data-afx-reset]')?.addEventListener('click',externalLoad);externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountDreadMemory,{once:true});else mountDreadMemory();
function mountShimmerMemory(){
 const id='darkNShimmer', el=document.querySelector('[data-afx="'+id+'"] .shimmer-memory');if(!el||shimmerMemory)return;
 const dialog=document.getElementById('dbShimmerNavigator');if(!dialog)return;
 const shimmerKeys=["darkness", "shimmer", "ascension", "abyss", "motion", "bloom", "feedback", "mix"];
 const q=k=>el.querySelector('[data-shimmer="'+k+'"]')||dialog.querySelector('[data-shimmer="'+k+'"]'), keys=shimmerKeys, storageKey='db.darkNShimmerMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["DarkNShimmer Eternal", "Abyssal", [0.82, 0.42, 1, 7.8, 0.24, 0.81, 0.68, 0.66]], ["Shimmering Depths", "Abyssal", [0.91, 0.27, 0, 6.5, 0.12, 0.58, 0.48, 0.7]], ["Void Bloom", "Abyssal", [0.98, 0.18, 0, 8, 0.36, 0.94, 0.73, 0.8]], ["Obsidian Halo", "Abyssal", [0.7, 0.55, 1, 4.8, 0.16, 0.46, 0.38, 0.55]], ["Abyssal Cathedral", "Cathedral", [0.58, 0.45, 1, 7.6, 0.12, 0.92, 0.55, 0.7]], ["Midnight Sanctum", "Cathedral", [0.76, 0.3, 0, 5.8, 0.08, 0.8, 0.42, 0.65]], ["Ancient Blue Altar", "Cathedral", [0.46, 0.61, 2, 6.7, 0.26, 0.83, 0.48, 0.66]], ["The Sunken Temple", "Cathedral", [0.9, 0.14, 0, 7.2, 0.2, 0.69, 0.58, 0.72]], ["Dragon Breath", "Dragonfire", [0.78, 0.48, 0, 3.5, 0.92, 0.38, 0.68, 0.63]], ["Black Flame", "Dragonfire", [0.97, 0.33, 0, 4.2, 0.85, 0.5, 0.8, 0.72]], ["Azure Inferno", "Dragonfire", [0.4, 0.77, 2, 4.8, 0.82, 0.77, 0.65, 0.7]], ["Wings of the Abyss", "Dragonfire", [0.65, 0.63, 1, 6.2, 0.96, 0.7, 0.78, 0.73]], ["Celestial Dragon", "Celestial", [0.38, 0.7, 1, 6.8, 0.35, 0.9, 0.6, 0.65]], ["Moonlit Ascension", "Celestial", [0.29, 0.74, 2, 5.4, 0.24, 0.76, 0.46, 0.56]], ["Astral Embers", "Celestial", [0.55, 0.65, 3, 3.8, 0.58, 0.68, 0.52, 0.5]], ["Dream Beyond the Fire", "Celestial", [0.52, 0.57, 1, 8, 0.43, 1, 0.84, 0.72]]];
 const factory=specs.map(([name,family,a],i)=>({id:'f'+i,name,family,params:fromArray(a),user:false}));
 const familyOf=p=>p?.family||(p?.user?'Custom':'Live');
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='ascension'?1:k==='abyss'?.1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true,family:'Custom'});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,family:familyOf(p),params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=familyOf(active);q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||familyOf(p)===filter)&&(!term||(p.name+' '+familyOf(p)).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='shimmer-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='shimmer-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='shimmer-nav-row-meta';meta.textContent=familyOf(p)+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='shimmer-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${familyOf(p)} | `+shimmerKeys.map(k=>(k==='feedback'?'Ember Regen':k[0].toUpperCase()+k.slice(1))+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true,family:'Custom'};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 shimmerMemory={paint:paintMemory,externalLoad};document.querySelector('[data-afx="darkNShimmer"] [data-afx-reset]')?.addEventListener('click',externalLoad);externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountShimmerMemory,{once:true});else mountShimmerMemory();
function mountEchoMemory(){
 const id='spaceEcho', el=document.querySelector('[data-afx="'+id+'"] .echo-memory');if(!el||echoMemory)return;
 const dialog=document.getElementById('dbEchoNavigator');if(!dialog)return;
 const echoKeys=["echoTime","feedback","age","wow","flutter","saturation","spread","mix"];
 const q=k=>el.querySelector('[data-echo="'+k+'"]')||dialog.querySelector('[data-echo="'+k+'"]'), keys=echoKeys, storageKey='db.spaceEchoMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Silken Tape", "Vintage", [320, 0.38, 0.35, 0.22, 0.15, 0.32, 0.55, 0.3]], ["Golden Reels", "Vintage", [260, 0.31, 0.22, 0.14, 0.08, 0.46, 0.3, 0.34]], ["Midnight Broadcast", "Vintage", [410, 0.42, 0.48, 0.35, 0.19, 0.38, 0.44, 0.38]], ["Velvet Slapback", "Vintage", [95, 0.1, 0.18, 0.1, 0.06, 0.3, 0.22, 0.28]], ["Distant Stars", "Cosmic", [720, 0.48, 0.28, 0.16, 0.08, 0.18, 0.93, 0.4]], ["Across the Void", "Cosmic", [890, 0.52, 0.44, 0.32, 0.13, 0.22, 1, 0.43]], ["Emerald Orbit", "Cosmic", [550, 0.43, 0.19, 0.25, 0.17, 0.25, 0.85, 0.37]], ["Light Years Away", "Cosmic", [830, 0.46, 0.6, 0.13, 0.07, 0.16, 0.72, 0.39]], ["Neon Reflections", "Rhythmic", [375, 0.35, 0.12, 0.08, 0.05, 0.2, 0.6, 0.31]], ["Quarter Note Flight", "Rhythmic", [500, 0.3, 0.2, 0.05, 0.05, 0.14, 0.35, 0.3]], ["Dotted Dream", "Rhythmic", [375, 0.39, 0.27, 0.1, 0.08, 0.23, 0.78, 0.36]], ["Pulse Transmission", "Rhythmic", [125, 0.28, 0.3, 0.08, 0.12, 0.45, 0.48, 0.33]], ["Forgotten Cassette", "Weathered", [340, 0.32, 0.8, 0.75, 0.52, 0.48, 0.55, 0.34]], ["Warped Memories", "Weathered", [470, 0.36, 0.65, 0.9, 0.68, 0.41, 0.74, 0.38]], ["Signal From 1986", "Weathered", [230, 0.26, 0.56, 0.48, 0.42, 0.6, 0.38, 0.32]], ["The Last Transmission", "Weathered", [680, 0.4, 0.91, 0.4, 0.28, 0.38, 0.83, 0.42]]];
 const factory=specs.map(([name,family,a],i)=>({id:'f'+i,name,family,params:fromArray(a),user:false}));
 const familyOf=p=>p?.family||(p?.user?'Custom':'Live');
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='echoTime'?1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true,family:'Custom'});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,family:familyOf(p),params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=familyOf(active);q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||familyOf(p)===filter)&&(!term||(p.name+' '+familyOf(p)).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='echo-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='echo-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='echo-nav-row-meta';meta.textContent=familyOf(p)+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='echo-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${familyOf(p)} | `+echoKeys.map(k=>({echoTime:'Echo Time',feedback:'Feedback',age:'Tape Age',wow:'Wow',flutter:'Flutter',saturation:'Saturation',spread:'Stereo Spread',mix:'Mix'}[k])+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true,family:'Custom'};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 echoMemory={paint:paintMemory,externalLoad};document.querySelector('[data-afx="spaceEcho"] [data-afx-reset]')?.addEventListener('click',externalLoad);externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountEchoMemory,{once:true});else mountEchoMemory();

function mountPlateMemory(){
 const id='vintageVerb', el=document.querySelector('[data-afx="'+id+'"] .plate-memory');if(!el||plateMemory)return;
 const dialog=document.getElementById('dbPlateNavigator');if(!dialog)return;
 const plateKeys=["decay","predelay","diffusion","color","modulation","mix"];
 const q=k=>el.querySelector('[data-plate="'+k+'"]')||dialog.querySelector('[data-plate="'+k+'"]'), keys=plateKeys, storageKey='db.vintageVerbMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Original Plate", "Classic", [2.4, 22, 0.65, 0.55, 0.22, 0.28]], ["Golden Studio", "Classic", [1.5, 18, 0.72, 0.64, 0.1, 0.26]], ["Velvet Plate", "Classic", [2.8, 32, 0.82, 0.33, 0.16, 0.36]], ["Silver Reflections", "Classic", [1.9, 12, 0.62, 0.88, 0.12, 0.32]], ["Close Encounter", "Intimate", [0.4, 0, 0.3, 0.62, 0.03, 0.18]], ["Small Hours", "Intimate", [0.7, 8, 0.54, 0.35, 0.08, 0.24]], ["Copper Chamber", "Intimate", [1.1, 14, 0.4, 0.48, 0.14, 0.3]], ["Vintage Vocal Booth", "Intimate", [0.5, 28, 0.66, 0.72, 0.04, 0.22]], ["Cathedral of Bronze", "Expansive", [5.5, 55, 0.94, 0.44, 0.2, 0.43]], ["Endless Ballroom", "Expansive", [4.8, 75, 0.85, 0.65, 0.3, 0.42]], ["Distant Sanctuary", "Expansive", [5.2, 95, 0.92, 0.17, 0.11, 0.46]], ["Celestial Plate", "Expansive", [4.2, 45, 0.96, 0.85, 0.35, 0.44]], ["Liquid Gold", "Dreaming", [3.6, 35, 0.89, 0.57, 0.72, 0.39]], ["Memories in Amber", "Dreaming", [3.2, 65, 0.76, 0.24, 0.52, 0.37]], ["Floating Reflections", "Dreaming", [4.6, 12, 0.97, 0.69, 0.88, 0.45]], ["The Last Resonance", "Dreaming", [5.5, 100, 0.99, 0.3, 0.64, 0.48]]];
 const factory=specs.map(([name,family,a],i)=>({id:'f'+i,name,family,params:fromArray(a),user:false}));
 const familyOf=p=>p?.family||(p?.user?'Custom':'Live');
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='decay'?.1:k==='predelay'?1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true,family:'Custom'});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,family:familyOf(p),params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=familyOf(active);q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||familyOf(p)===filter)&&(!term||(p.name+' '+familyOf(p)).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='plate-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='plate-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='plate-nav-row-meta';meta.textContent=familyOf(p)+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='plate-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${familyOf(p)} | `+plateKeys.map(k=>({decay:'Decay',predelay:'Pre-Delay',diffusion:'Diffusion',color:'Color',modulation:'Modulation',mix:'Mix'}[k])+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true,family:'Custom'};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 plateMemory={paint:paintMemory,externalLoad};document.querySelector('[data-afx="vintageVerb"] [data-afx-reset]')?.addEventListener('click',externalLoad);externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountPlateMemory,{once:true});else mountPlateMemory();

function mountWarmMemory(){
 const id='warmReverb', el=document.querySelector('[data-afx="'+id+'"] .warm-memory');if(!el||warmMemory)return;
 const dialog=document.getElementById('dbWarmNavigator');if(!dialog)return;
 const warmKeys=["room","warmth","decay","damping","bloom","mix"];
 const q=k=>el.querySelector('[data-warm="'+k+'"]')||dialog.querySelector('[data-warm="'+k+'"]'), keys=warmKeys, storageKey='db.warmReverbMemory.v1';
 const fromArray=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
 const specs=[["Original Warmth", "Intimate", [0.52, 0.65, 2, 0.55, 0.48, 0.3]], ["A Quiet Embrace", "Intimate", [0.23, 0.78, 0.8, 0.72, 0.28, 0.25]], ["Letters by Candlelight", "Intimate", [0.34, 0.85, 1.3, 0.83, 0.38, 0.3]], ["A Memory of You", "Intimate", [0.44, 0.68, 1.8, 0.65, 0.62, 0.34]], ["Champagne Salon", "Luxury", [0.43, 0.57, 1.5, 0.38, 0.42, 0.28]], ["Velvet & Ivory", "Luxury", [0.59, 0.88, 2.6, 0.76, 0.65, 0.36]], ["Honey Amber Hall", "Luxury", [0.72, 0.82, 3.2, 0.63, 0.72, 0.38]], ["The Gilded Ballroom", "Luxury", [0.85, 0.56, 3.5, 0.45, 0.55, 0.36]], ["A Thousand Sunsets", "Cinematic", [0.76, 0.72, 3.8, 0.48, 0.8, 0.39]], ["Palace of Light", "Cinematic", [0.92, 0.42, 4.2, 0.3, 0.76, 0.35]], ["The Last Golden Hour", "Cinematic", [0.8, 0.9, 4.5, 0.8, 0.68, 0.4]], ["Home Beyond the Horizon", "Cinematic", [0.96, 0.67, 5.0, 0.65, 0.86, 0.42]], ["Where Dreams Remain", "Dreaming", [0.65, 0.77, 3.4, 0.82, 0.9, 0.38]], ["Floating Through Memories", "Dreaming", [0.81, 0.62, 4.0, 0.61, 0.96, 0.4]], ["The Warmth of Eternity", "Dreaming", [0.98, 0.9, 5.5, 0.85, 0.95, 0.43]], ["Until We Dream Again", "Dreaming", [0.91, 0.74, 4.8, 0.93, 0.99, 0.39]]];
 const factory=specs.map(([name,family,a],i)=>({id:'f'+i,name,family,params:fromArray(a),user:false}));
 const familyOf=p=>p?.family||(p?.user?'Custom':'Live');
 const cleanName=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,36);
 const cleanParams=raw=>{if(!raw||!keys.every(k=>typeof raw[k]==='number'&&Number.isFinite(raw[k])))return null;const out={};for(const k of keys){const [lo,hi]=definitions.get(id).params[k];const step=k==='decay'?.1:.01;const v=clamp(raw[k],lo,hi);out[k]=Number((Math.round(v/step)*step).toFixed(2));}return out;};
 const equal=(a,b)=>keys.every(k=>Math.abs(a[k]-b[k])<1e-6), live=()=>Object.fromEntries(keys.map(k=>[k,state[id][k]]));
 let users=[], active={id:null,name:'Manual Settings',params:live()}, previous=null, nextId=0, mode='', pendingDelete=null, bank='all';
 let available=true;try{const raw=localStorage.getItem(storageKey);if(raw){const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('invalid library');const seen=new Set();for(const u of data.slice(0,128)){const name=cleanName(u?.name),params=cleanParams(u?.params);if(name&&params&&typeof u.id==='string'&&/^u[\w-]+$/.test(u.id)&&!seen.has(u.id)){seen.add(u.id);users.push({id:u.id,name,params,user:true,family:'Custom'});}}}}catch(e){available=false;}
 const library=()=>[...factory,...users], get=x=>library().find(p=>p.id===x), clone=p=>({id:p.id,name:p.name,family:familyOf(p),params:{...p.params}});
 function message(s=''){q('message').textContent=s;q('dialogMessage').textContent=s;}
 function persist(next){try{localStorage.setItem(storageKey,JSON.stringify(next));users=next;available=true;return true;}catch(e){available=false;message('Storage unavailable. No library changes were saved.');return false;}}
 function paintMemory(){const list=library(), i=list.findIndex(p=>p.id===active.id), changed=!equal(live(),active.params);q('name').textContent=active.name;q('bank').textContent=i<0?'LIVE SETTINGS':list[i].user?'USER BANK':'FACTORY BANK';q('number').textContent=i<0?'--':list[i].user?`${String(i-factory.length+1).padStart(2,'0')} / ${users.length}`:`${String(i+1).padStart(2,'0')} / ${factory.length}`;q('family').textContent=familyOf(active);q('edited').textContent=changed?'● EDITED':'READY';el.dataset.edited=String(changed);q('previous').disabled=!previous;q('current').disabled=!changed;q('update').disabled=!get(active.id)?.user;}
 function apply(params){state[id]=normalize(definitions.get(id),{...params,enabled:state[id].enabled});sync(id);paint(id);}
 function entry(){return {base:clone(active),values:live()};}
 function selectPreset(p){if(!p)return;if(active.id!==p.id||!equal(live(),p.params))previous=entry();active=clone(p);apply(active.params);message();}
 function step(n){const list=library(),i=list.findIndex(p=>p.id===active.id);selectPreset(list[i<0?(n>0?0:list.length-1):(i+n+list.length)%list.length]);}
 function renderResults(){
  const term=q('search').value.trim().toLowerCase(), filter=q('filter').value;
  const list=library().filter(p=>(bank==='all'||(bank==='user')===p.user)&&(filter==='all'||familyOf(p)===filter)&&(!term||(p.name+' '+familyOf(p)).toLowerCase().includes(term)));
  const select=q('browse'), before=select.value;select.replaceChildren();
  for(const p of list){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.name;select.append(opt);}
  select.value=list.some(p=>p.id===before)?before:list.some(p=>p.id===active.id)?active.id:'';
  const target=q('results');target.replaceChildren();
  for(const p of list){const btn=document.createElement('button');btn.type='button';btn.className='warm-nav-row';btn.dataset.presetId=p.id;btn.setAttribute('aria-pressed',String(p.id===select.value));
   const title=document.createElement('span');title.className='warm-nav-row-name';title.textContent=p.name;
   const meta=document.createElement('span');meta.className='warm-nav-row-meta';meta.textContent=familyOf(p)+' · '+(p.user?'USER':'FACTORY')+(p.id===active.id?' · CURRENT':'');btn.append(title,meta);
   btn.addEventListener('click',()=>{select.value=p.id;manage();});target.append(btn);}
  if(!list.length){const empty=document.createElement('p');empty.className='warm-nav-empty';empty.textContent=bank==='user'&&!users.length?'No custom Memories yet. Use Save Memory to create your first.':'No matching Memories. Try another search or filter.';target.append(empty);}
  q('count').textContent=`${list.length} ${list.length===1?'MEMORY':'MEMORIES'} · ${users.length}/128 USER SLOTS`;
  for(const btn of dialog.querySelectorAll('[data-bank]'))btn.setAttribute('aria-pressed',String(btn.dataset.bank===bank));manage();
 }
 function browse(){renderResults();}
 function manage(){const p=get(q('browse').value),user=!!p?.user;q('recall').disabled=!p;q('rename').disabled=q('delete').disabled=!user;q('renamePanel').hidden=q('deletePanel').hidden=true;pendingDelete=null;
  for(const btn of q('results').querySelectorAll('[data-preset-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.presetId===p?.id));
  q('selected').textContent=p?`${p.name} · ${familyOf(p)} | `+warmKeys.map(k=>({room:'Room',warmth:'Warmth',decay:'Decay',damping:'Damping',bloom:'Bloom',mix:'Mix'}[k])+' '+definitions.get(id).format(k,p.params[k])).join(' · '):'Select a Memory to preview its settings.';
 }
 function resetDialog(){mode='';q('save').setAttribute('aria-expanded','false');q('load').setAttribute('aria-expanded','false');}
 function close(){resetDialog();if(dialog.open)dialog.close();}
 function show(which){mode=which;q('savePanel').hidden=which!=='save';q('loadPanel').hidden=which!=='load';q('editorTitle').textContent=which==='save'?'SAVE USER MEMORY · INDEPENDENT FX MEMORY':'FACTORY / USER LIBRARY · SOUND PRESERVED';q('save').setAttribute('aria-expanded',String(which==='save'));q('load').setAttribute('aria-expanded',String(which==='load'));message();
  if(which==='save')q('saveName').value=get(active.id)?.user?active.name:'';else{bank=users.length?'user':'factory';q('search').value='';q('filter').value='all';q('browse').replaceChildren();browse();}
  paintMemory();if(!dialog.open)dialog.showModal();(which==='save'?q('saveName'):q('close')).focus({preventScroll:true});
 }
 dialog.addEventListener('close',resetDialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
 // Prevent typing/navigation inside the modal from reaching instrument keyboard shortcuts.
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation());
 q('search').addEventListener('input',renderResults);q('filter').addEventListener('change',renderResults);
 for(const btn of dialog.querySelectorAll('[data-bank]'))btn.addEventListener('click',()=>{bank=btn.dataset.bank;renderResults();});
 function validName(input,except){const name=cleanName(input);if(!name){message('Enter a Memory name.');return null;}if(library().some(p=>p.id!==except&&p.name.toLowerCase()===name.toLowerCase())){message('That name already exists. Choose another.');return null;}return name;}
 const click=(k,f)=>q(k).addEventListener('click',f);
 click('left',()=>step(-1));click('right',()=>step(1));click('previous',()=>{if(!previous)return;const p=previous;previous=entry();active=clone(p.base);apply(p.values);message('Previous sound recalled.');});click('current',()=>{apply(active.params);message('Current Memory restored.');});
 click('save',()=>show('save'));click('load',()=>show('load'));click('close',close);q('browse').addEventListener('change',manage);
 click('saveConfirm',()=>{const name=validName(q('saveName').value);if(!name)return;if(users.length>=128){message('User bank is full (128 Memories).');return;}let uid;do{uid='u'+Date.now().toString(36)+'-'+(++nextId).toString(36);}while(get(uid));const p={id:uid,name,params:cleanParams(live()),user:true,family:'Custom'};if(!persist([...users,p]))return;previous=entry();active=clone(p);paintMemory();close();message('User Memory saved.');});
 click('update',()=>{const p=get(active.id);if(!p?.user)return;const updated={...p,params:cleanParams(live())};if(!persist(users.map(x=>x.id===p.id?updated:x)))return;previous=entry();active=clone(updated);paintMemory();close();message('User Memory updated.');});
 click('recall',()=>{const p=get(q('browse').value);if(p){selectPreset(p);close();message('Memory loaded.');}});
 click('rename',()=>{const p=get(q('browse').value);if(!p?.user)return;q('deletePanel').hidden=true;q('renamePanel').hidden=false;q('renameName').value=p.name;});
 click('renameConfirm',()=>{const p=get(q('browse').value);if(!p?.user)return;const name=validName(q('renameName').value,p.id);if(!name)return;if(!persist(users.map(x=>x.id===p.id?{...x,name}:x)))return;if(active.id===p.id)active.name=name;if(previous?.base.id===p.id)previous.base.name=name;browse();paintMemory();message('User Memory renamed.');});
 click('delete',()=>{const p=get(q('browse').value);if(!p?.user)return;pendingDelete=p.id;q('renamePanel').hidden=true;q('deleteQuestion').textContent='Delete '+p.name+'?';q('deletePanel').hidden=false;});click('deleteCancel',manage);
 click('deleteConfirm',()=>{const p=get(pendingDelete);if(!p?.user)return;if(!persist(users.filter(x=>x.id!==p.id)))return;if(active.id===p.id)active={id:null,name:'Manual Settings',params:live()};if(previous?.base.id===p.id)previous.base={...previous.base,id:null,name:'Manual Settings'};browse();paintMemory();message('User Memory deleted. Sound unchanged.');});
 function externalLoad(){const match=library().find(p=>equal(p.params,live()));active=match?clone(match):{id:null,name:'Instrument Settings',params:live()};previous=null;paintMemory();}
 warmMemory={paint:paintMemory,externalLoad};document.querySelector('[data-afx="warmReverb"] [data-afx-reset]')?.addEventListener('click',externalLoad);externalLoad();if(!available)message('User storage could not be read. Factory bank is available.');
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountWarmMemory,{once:true});else mountWarmMemory();

/* 15.8.10e: living basalt emissive highlights. No audio processing here. */
function mountShimmerCavern(){
 const el=document.querySelector('[data-afx="darkNShimmer"]'),field=el?.querySelector('.shimmer-field');if(!field)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),shell=document.querySelector('#dbInstrumentShell');let visible=false;
 function refresh(){
  const active=visible&&el.open&&!document.hidden&&!reduced.matches;
  field.dataset.cavernActive=String(active);
  field.dataset.cavernQuality=shell?.dataset.livingQuality||'balanced';
 }
 const observer=new IntersectionObserver(entries=>{visible=entries.some(x=>x.isIntersecting);refresh();});observer.observe(field);
 el.addEventListener('toggle',refresh);document.addEventListener('visibilitychange',refresh);reduced.addEventListener?.('change',refresh);
 if(shell)new MutationObserver(refresh).observe(shell,{attributes:true,attributeFilter:['data-living-quality']});
 refresh();
}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountShimmerCavern,{once:true});else mountShimmerCavern();
})();

/* 15.8.10f — Space Echo visual lifecycle only. Existing DSP is unchanged. */
(function(){
 function mountSpaceEchoStars(){
  const el=document.querySelector('[data-afx="spaceEcho"]'),field=el?.querySelector('.space-echo-stars');if(!field)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),shell=document.querySelector('#dbInstrumentShell');let visible=false;
  function refresh(){field.dataset.starsActive=String(visible&&el.open&&!document.hidden&&!reduced.matches);field.dataset.starsQuality=shell?.dataset.livingQuality||'balanced';}
  if(typeof IntersectionObserver==='function'){const observer=new IntersectionObserver(entries=>{visible=entries.some(x=>x.isIntersecting);refresh();});observer.observe(field);}
  el.addEventListener('toggle',refresh);document.addEventListener('visibilitychange',refresh);reduced.addEventListener?.('change',refresh);
  if(shell)new MutationObserver(refresh).observe(shell,{attributes:true,attributeFilter:['data-living-quality']});refresh();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountSpaceEchoStars,{once:true});else mountSpaceEchoStars();
})();
