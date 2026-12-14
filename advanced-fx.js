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
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
