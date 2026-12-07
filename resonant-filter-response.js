/* Dream Binder 11.2.0 — UI-only small-signal response of the 11.1.0 filter core.
 * No AudioContext creation, worklet, audio connection or voice mutation. */
(() => {
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const C=(r,i=0)=>[r,i], add=(a,b)=>[a[0]+b[0],a[1]+b[1]], scale=(a,k)=>[a[0]*k,a[1]*k],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],div=(a,b)=>{const d=Math.max(1e-24,b[0]*b[0]+b[1]*b[1]);return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];};
const one=C(1), models=['legacy','ladder','stateVariable','diode','comb','formant','dual'],responses=['lowpass','highpass','bandpass','notch','allpass'];
const budgets={eco:{points:96,comb:768,fps:12,dpr:1,glow:0},balanced:{points:192,comb:1536,fps:20,dpr:1.25,glow:1},cinematic:{points:320,comb:3072,fps:30,dpr:1.5,glow:2}};
const n=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
function normalize(p={}){return {model:models.includes(p.model)?p.model:'legacy',response:responses.includes(p.response)?p.response:'lowpass',frequency:clamp(n(p.frequency,4000),80,12000),Q:clamp(n(p.Q,1),0,20),drive:clamp(n(p.drive,0),0,1),character:clamp(n(p.character,0),-1,1),feedback:clamp(n(p.feedback,0),-1,1),mix:clamp(n(p.mix,1),0,1),fs:clamp(n(p.fs,48000),8000,192000)};}
// Match the worklet's 4096-entry Float32 coefficient table interpolation.
function lookup(f,fs,isG){const max=.4*fs,p=clamp(f,20,max)*4096/max,i=Math.floor(p),fn=j=>Math.fround(isG?Math.tan(Math.PI*(max*j/4096)/fs):1-Math.exp(-2*Math.PI*(max*j/4096)/fs));return fn(i)+(fn(Math.min(i+1,4096))-fn(i))*(p-i);}
function native(s,w,z){const f=clamp(s.frequency,0,s.fs/2-1e-6),a=2*Math.PI*f/s.fs,co=Math.cos(a),si=Math.sin(a),q=s.response==='lowpass'||s.response==='highpass'?Math.pow(10,s.Q/20):Math.max(1e-6,s.Q),al=si/(2*q);let b;
 switch(s.response){case 'highpass':b=[(1+co)/2,-(1+co),(1+co)/2];break;case 'bandpass':b=[al,0,-al];break;case 'notch':b=[1,-2*co,1];break;case 'allpass':b=[1-al,-2*co,1+al];break;default:b=[(1-co)/2,1-co,(1-co)/2];}
 const z2=mul(z,z);return div(add(add(C(b[0]),scale(z,b[1])),scale(z2,b[2])),add(add(C(1+al),scale(z,-2*co)),scale(z2,1-al)));}
function sv(g,k,w,type){const t=Math.tan(w/2),d=C(g*g-t*t,k*g*t),lp=div(C(g*g),d),bp=div(C(0,g*t),d),hp=div(C(-t*t),d);switch(type){case 'highpass':return hp;case 'bandpass':return bp;case 'notch':return add(hp,lp);case 'allpass':return add(add(hp,lp),scale(bp,-k));default:return lp;}}
function transfer(s,hz){const w=2*Math.PI*clamp(hz,.001,s.fs*.499999)/s.fs,z=C(Math.cos(w),-Math.sin(w)),f=clamp(s.frequency,20,.4*s.fs),r=clamp(s.Q/20,0,1),ig=1+3*s.drive,c=1.5+.35*s.character;let h;
 if(s.model==='legacy')return native(s,w,z);
 if(s.mix===0)return one;
 if(s.model==='ladder'||s.model==='diode'){
  const diode=s.model==='diode',a=lookup(f,s.fs,false),fb=(diode?3.1:3.5)*clamp(r+.38*s.feedback,0,1)*(1-.65*a),drive=diode?2.6:1.8;
  const p=div(C(a),add(one,scale(z,-(1-a)))),p2=mul(p,p),forward=scale(mul(p2,p2),drive*c*c*c);
  h=scale(div(forward,add(one,scale(mul(forward,z),fb))),ig*(diode?2:2.2));
  if(diode)h=mul(h,div(add(one,scale(z,-1)),add(one,scale(z,-(1-2*Math.PI*12/s.fs)))));
 }else if(s.model==='comb'){
  const d=clamp(s.fs/Math.max(40,f*Math.pow(2,s.character*.5)),2.5,s.fs/40),l=Math.floor(d),frac=d-l,fb=clamp(.12+.78*r+.32*s.feedback,-.75,.90);
  const tap=mul(C(Math.cos(w*l),-Math.sin(w*l)),add(C(1-frac),scale(z,frac)));
  h=add(C(.55),scale(div(tap,add(one,scale(tap,-fb))),.85*ig));
 }else{
  const rr=clamp(r+.35*s.feedback,0,1),g=lookup(f,s.fs,true);
  if(s.model==='stateVariable')h=scale(sv(g,1/(.707+6*rr),w,s.response),1.25*ig*c);
  else if(s.model==='formant'){const k=1/(2.5+6*rr),k2=1/(3.5+5*rr),g2=lookup(f*2.45*Math.pow(2,s.character*.55),s.fs,true);h=scale(add(scale(sv(g,k,w,'bandpass'),.68*k),scale(sv(g2,k2,w,'bandpass'),.48*k2)),2.1*ig*1.5);}
  else {const k=1/(.8+3.8*rr),k2=1/(1.1+4.5*rr),g2=lookup(f*1.72*Math.pow(2,s.character*.55),s.fs,true);h=scale(add(scale(sv(g,k,w,'lowpass'),.8),scale(sv(g2,k2,w,'bandpass'),.65*k2)),ig*1.5);}
 }
 return add(C(1-s.mix),scale(h,s.mix));
}
function responseDb(s,f){const h=transfer(s,f);return 20*Math.log10(Math.max(1e-12,Math.hypot(h[0],h[1])));}
// Public read-only math helpers for diagnostics/tests, not an audio interface.
window.dbFilterResponse=Object.freeze({normalize,responseDb,budgets:Object.freeze(Object.fromEntries(Object.entries(budgets).map(([k,v])=>[k,Object.freeze(v)])))});
function mount(){
 const panel=document.getElementById('rfPanel'),canvas=document.getElementById('rfResponseCanvas'),caption=document.getElementById('rfResponseCaption');if(!panel||!canvas||!caption||canvas.dataset.mounted)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;canvas.dataset.mounted='1';
 const ids=['rfModel','filterType','cutoff','resonance','rfDrive','rfCharacter','rfFeedback','rfMix'];
 const inputs=ids.map(id=>document.getElementById(id));if(inputs.some(v=>!v))return;
 const quality=window.dbVisualQuality;let visible=false,timer=null,raf=null,lastKey='',lastDraw=-Infinity;
 function read(){let fs=48000;try{if(typeof audioContext!=='undefined'&&audioContext?.sampleRate)fs=audioContext.sampleRate;}catch(_){}const v=inputs.map(x=>x.value);return normalize({model:v[0],response:v[1],frequency:v[2],Q:v[3],drive:v[4]/100,character:v[5]/100,feedback:v[6]/100,mix:v[7]/100,fs});}
 const mode=()=>quality?.getEffectiveMode?.()||'balanced';
 function active(){return visible&&!document.hidden&&panel.open;}
 function stop(){if(timer!==null)clearTimeout(timer);if(raf!==null)cancelAnimationFrame(raf);timer=raf=null;}
 function request(){if(!active()||raf!==null)return;const q=budgets[mode()]||budgets.balanced;if(performance.now()-lastDraw<1000/q.fps){if(timer!==null)clearTimeout(timer);timer=setTimeout(()=>{timer=null;request();},Math.max(1,1000/q.fps-(performance.now()-lastDraw)));return;}if(timer!==null)clearTimeout(timer);timer=null;raf=requestAnimationFrame(()=>{raf=null;if(!active())return;paint();timer=setTimeout(()=>{timer=null;request();},250);});}
 function paint(){
  const s=read(),m=mode(),q=budgets[m]||budgets.balanced,rect=canvas.getBoundingClientRect();if(rect.width<20||rect.height<20)return;
  const ratio=Math.min(q.dpr,window.devicePixelRatio||1),w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio),key=JSON.stringify([s,m,w,h]);if(key===lastKey)return;lastKey=key;lastDraw=performance.now();
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;ctx.setTransform(ratio,0,0,ratio,0,0);
  const W=w/ratio,H=h/ratio,compact=H<90,L=W<125?22:29,R=W-5,T=5,B=H-14,lo=-48,hi=24,minF=20,maxF=Math.min(20000,s.fs*.49),span=Math.log(maxF/minF),x=f=>L+(R-L)*Math.log(f/minF)/span,y=db=>T+(B-T)*(hi-clamp(db,lo,hi))/(hi-lo);
  ctx.clearRect(0,0,W,H);ctx.font='8px system-ui';ctx.textBaseline='middle';ctx.lineWidth=.6;
  const gridDb=compact?[-48,-24,0,24]:[-48,-36,-24,-12,0,12,24];for(const db of gridDb){const yy=y(db);ctx.strokeStyle=db===0?'#8bb5bf65':'#7394a32b';ctx.beginPath();ctx.moveTo(L,yy);ctx.lineTo(R,yy);ctx.stroke();if(compact&&db===24)continue;ctx.fillStyle='#a5bdc7';ctx.textAlign='right';ctx.fillText(db>0?'+'+db:String(db),L-3,yy);}
  const freqTicks=W<170?[20,200,2000,20000]:W<300?[20,100,1000,20000]:[20,100,1000,10000,20000];for(const f of freqTicks){if(f>maxF+.1)continue;const xx=x(f);ctx.strokeStyle='#7394a32b';ctx.beginPath();ctx.moveTo(xx,T);ctx.lineTo(xx,B);ctx.stroke();ctx.fillStyle='#a5bdc7';ctx.textAlign=f===20?'left':f===20000?'right':'center';ctx.fillText(f>=1000?f/1000+'k':String(f),xx,B+8);}
  const cutoff=clamp(s.frequency,minF,maxF);ctx.save();ctx.beginPath();ctx.rect(L,T,R-L,B-T);ctx.clip();ctx.strokeStyle='#e4bc7a80';ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(x(cutoff),T);ctx.lineTo(x(cutoff),B);ctx.stroke();ctx.setLineDash([]);
  const points=s.model==='comb'?q.comb:q.points;ctx.beginPath();for(let i=0;i<=points;i++){const u=i/points,f=minF*Math.exp(span*u),xx=L+(R-L)*u,yy=y(responseDb(s,f));if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}
  if(q.glow){ctx.strokeStyle=q.glow===2?'#65cfe82b':'#65cfe81e';ctx.lineWidth=q.glow===2?5:3;ctx.stroke();}ctx.strokeStyle='#91e5ed';ctx.lineWidth=q.glow===2?1.6:1.2;ctx.stroke();ctx.restore();
  caption.textContent='MODEL dB · '+Math.round(s.frequency).toLocaleString('en-US')+' Hz · '+(s.model==='legacy'?'Q '+s.Q.toFixed(1):'R '+s.Q.toFixed(1));
  canvas.setAttribute('aria-label',`${s.model} ${s.response} modeled response, cutoff ${s.frequency} Hz, resonance ${s.Q}, ${s.model==='legacy'?'original digital filter':Math.round(s.mix*100)+' percent wet'}. Frequency in Hz, gain in dB.`);
 }
 function sync(v){if(typeof v==='boolean')visible=v;if(active()){lastKey='';request();}else stop();}
 for(const el of inputs){el.addEventListener('input',request);el.addEventListener('change',request);}
 document.addEventListener('dbVisualQualityChange',()=>{lastKey='';request();});document.addEventListener('visibilitychange',()=>sync());panel.addEventListener('toggle',()=>sync());
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{lastKey='';request();}).observe(canvas);
 if(quality?.observeVisible)quality.observeVisible(canvas,sync);else if(typeof IntersectionObserver==='function')new IntersectionObserver(es=>sync(es.at(-1).isIntersecting)).observe(canvas);else{visible=true;sync();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
