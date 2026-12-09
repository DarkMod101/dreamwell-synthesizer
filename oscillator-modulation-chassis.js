/* Dream Binder 12.3 — artwork registration and parameter-driven oscillator model.
 * No audio graph connections or worklet changes. Preview is idealized, not a scope. */
(() => {
 'use strict';
 const TAU=2*Math.PI, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), frac=p=>p-Math.floor(p);
 const ids=['hsEnabled','pmEnabled','xfmEnabled','hsRatio','pmDepth','xfmAB','xfmBA','waveform','waveformB','oscAOctave','oscASemitone','oscAFine','oscBOctave','oscBSemitone','oscBDetune'];
 const profiles={eco:{fps:12,points:96,grid:4,glow:0,dpr:1},balanced:{fps:20,points:192,grid:6,glow:1,dpr:1.25},cinematic:{fps:30,points:320,grid:8,glow:2,dpr:1.5}};
 function wave(type,p){p=frac(p);switch(type){case 'triangle':return 1-4*Math.abs(p-.5);case 'sawtooth':return 2*p-1;case 'square':return p<.5?1:-1;case 'trapezoid':{const t=TAU*p;return (Math.cos(t)+.35*Math.cos(3*t)+.18*Math.cos(5*t)+.08*Math.cos(7*t))/1.61;}default:return Math.sin(TAU*p);}}
 // Reference C4, nominal tuning. Same coupled-phase recurrence as 12.2,
 // without its BLEP, FIR, envelopes, drift or other voice-specific modulation.
 function model(s,outA,outB,n){
  const rate=96000, fA=261.625565*Math.pow(2,s.octA+s.semiA/12+s.fineA/1200), fB=261.625565*Math.pow(2,s.octB+s.semiB/12+s.fineB/1200)*(s.sync?s.ratio:1);
  const steps=Math.max(n-1,Math.min(4800,Math.round(rate*2.5/fA))), da=clamp(fA/rate,0,.225),db=clamp(fB/rate,0,.225),pm=s.pm?s.depth/TAU:0,ab=s.fm?s.ab/100:0,ba=s.fm?s.ba/100:0;
  let a=0,b=0,k=0;
  for(let i=0;i<n;i++){
   const target=Math.round(i*steps/(n-1));
   for(;k<target;k++){
    const dA=clamp(da*(1+ba*Math.sin(TAU*b)),0,.225), dB=clamp(db*(1+ab*Math.sin(TAU*a)),0,.225);
    const nextA=a+dA;
    b=s.sync&&nextA>=1?frac(dB*(1-(1-a)/dA)):frac(b+dB);a=frac(nextA);
   }
   outA[i]=wave(s.waveA,a);outB[i]=wave(s.waveB,b+pm*Math.sin(TAU*a));
  }
 }
 function mount(){
  const root=document.getElementById('hsCore'),metal=root?.querySelector('.om-metal'),canvas=document.getElementById('omCanvas');if(!metal||!canvas||metal.dataset.omMounted)return;
  metal.dataset.omMounted='true';const ctx=canvas.getContext('2d');if(!ctx)return;
  const controls=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)])),api=window.dbVisualQuality,media=matchMedia('(orientation: landscape)'),assets='assets/ui/oscillator-modulation/';
  const num=(id,fallback=0)=>{const v=Number(controls[id]?.value);return Number.isFinite(v)?v:fallback;};
  function state(){return {sync:!!controls.hsEnabled?.checked,pm:!!controls.pmEnabled?.checked,fm:!!controls.xfmEnabled?.checked,ratio:clamp(num('hsRatio',2.5),1,8),depth:clamp(num('pmDepth',2),0,6.28),ab:clamp(num('xfmAB'),0,100),ba:clamp(num('xfmBA'),0,100),waveA:controls.waveform?.value||'sine',waveB:controls.waveformB?.value||'sawtooth',octA:clamp(num('oscAOctave'),-2,2),semiA:clamp(num('oscASemitone'),-12,12),fineA:clamp(num('oscAFine'),-50,50),octB:clamp(num('oscBOctave'),-2,2),semiB:clamp(num('oscBSemitone'),-12,12),fineB:clamp(num('oscBDetune'),-50,50)};}
  const a=new Float32Array(320),b=new Float32Array(320);let visible=false,desired='',poll=null,signature='',last=-Infinity,dirty=true;
  const art=new Map();
  function load(mode){if(!art.has(mode)){const files=['oscillator-'+mode+'-4k.webp','vent-mask-'+mode+'.webp'];art.set(mode,Promise.all(files.map(f=>new Promise((res,rej)=>{const img=new Image();img.onload=res;img.onerror=rej;img.src=assets+f;}))).then(()=>true,()=>false));}return art.get(mode);}
  const mode=()=>api?.getEffectiveMode?.()||document.documentElement.dataset.dbVisualEffective||'balanced';
  const quality=()=>profiles[mode()]||profiles.balanced;
  const active=()=>visible&&!document.hidden;
  const gate=api?.createFrameGate?.(paint)||(()=>{let id=null;return {requestAt(){if(id===null)id=requestAnimationFrame(t=>{id=null;paint(t);});},cancel(){if(id!==null)cancelAnimationFrame(id);id=null;}};})();
  function invalidate(){dirty=true;if(active())gate.requestAt(Math.max(performance.now(),last+1000/quality().fps));}
  function syncLayout(){const w=metal.getBoundingClientRect().width;if(!w)return;const next=media.matches&&w>=480?'landscape':'portrait';if(next===desired)return;desired=next;load(next).then(ok=>{if(desired!==next)return;if(ok)metal.dataset.omArt=next;else{delete metal.dataset.omArt;console.warn('Oscillator chamber artwork unavailable; using fallback layout.');}syncLive();invalidate();});}
  function syncLive(){const live=active();metal.dataset.omLive=String(live&&!!metal.dataset.omArt);if(live){syncLayout();invalidate();if(poll===null)poll=setInterval(()=>{const sig=JSON.stringify(state());if(sig!==signature)invalidate();},240);}else{gate.cancel();if(poll!==null)clearInterval(poll);poll=null;}}
  function paint(ts){if(!active()||!dirty)return;dirty=false;last=ts;const s=state(),p=quality(),r=canvas.getBoundingClientRect();if(r.width<4||r.height<4)return;signature=JSON.stringify(s);
   const dpr=Math.min(p.dpr,window.devicePixelRatio||1),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
   ctx.setTransform(w/r.width,0,0,h/r.height,0,0);const W=r.width,H=r.height;ctx.clearRect(0,0,W,H);
   // All paths clipped to glass bounds, including glow passes.
   ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
   const small=H<110, font=clamp(H*.078,7,12), pad=clamp(W*.035,5,12), top=font+4, foot=font+5, mid=(H-foot+top)/2, bTop=mid+font+3,baseA=(top+mid-2)/2,baseB=(bTop+H-foot)/2,ampA=Math.max(2,(mid-2-top)*.42),ampB=Math.max(2,(H-foot-bTop)*.42);
   ctx.fillStyle='#080d16a8';ctx.fillRect(0,0,W,H);ctx.lineWidth=.6;ctx.strokeStyle='#46596a55';ctx.beginPath();for(let i=0;i<=p.grid;i++){const x=pad+(W-2*pad)*i/p.grid;ctx.moveTo(x,top);ctx.lineTo(x,H-foot);}for(const y of [top,baseA,mid,baseB,H-foot]){ctx.moveTo(pad,y);ctx.lineTo(W-pad,y);}ctx.stroke();
   const n=p.points;model(s,a,b,n);
   function trace(data,center,amp,color){ctx.beginPath();for(let i=0;i<n;i++){const x=pad+(W-2*pad)*i/(n-1),y=center-clamp(data[i],-1,1)*amp;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.lineJoin='round';if(p.glow){ctx.strokeStyle=color+(p.glow===2?'28':'18');ctx.lineWidth=p.glow===2?5:3;ctx.stroke();}ctx.strokeStyle=color;ctx.lineWidth=1.15;ctx.stroke();}
   trace(a,baseA,ampA,'#83dce9');trace(b,baseB,ampB,'#c09afa');
   ctx.font=`600 ${font}px system-ui,sans-serif`;ctx.textBaseline='top';ctx.textAlign='left';ctx.fillStyle='#9edce6';ctx.fillText('OSC A',pad,2);ctx.fillStyle='#cba9f5';ctx.fillText('OSC B',pad,mid+1);
   ctx.textAlign='right';ctx.fillStyle='#a3a9b7';ctx.fillText(small?'MODEL':'C4 · PHASE MODEL',W-pad,2);
   ctx.textBaseline='bottom';ctx.textAlign='left';ctx.fillStyle='#d5b58d';const label=[s.sync?'SYNC':'',s.pm?'PM':'',s.fm?'FM':''].filter(Boolean).join(' + ')||'BYPASS';ctx.fillText(label,pad,H-2);
   ctx.textAlign='right';ctx.fillStyle='#b6a8df';ctx.fillText(s.fm?`A→B ${Math.round(s.ab)}%  B→A ${Math.round(s.ba)}%`:s.sync?`A→B RESET · ${s.ratio.toFixed(2)}×`:s.pm?`A→B · ${s.depth.toFixed(2)} rad`:'A / B INDEPENDENT',W-pad,H-2);ctx.restore();
  }
  document.addEventListener('input',e=>{if(ids.includes(e.target.id))invalidate();});document.addEventListener('change',e=>{if(ids.includes(e.target.id))invalidate();});document.addEventListener('dbVisualQualityChange',invalidate);document.addEventListener('visibilitychange',syncLive);
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{syncLayout();invalidate();}).observe(metal);
  window.addEventListener('resize',()=>{syncLayout();invalidate();},{passive:true});media.addEventListener?.('change',syncLayout);
  root.closest('details')?.addEventListener('toggle',()=>{syncLayout();invalidate();});
  if(api?.observeVisible)api.observeVisible(metal,v=>{visible=v;syncLive();});else if(typeof IntersectionObserver==='function')new IntersectionObserver(e=>{visible=e[e.length-1].isIntersecting;syncLive();}).observe(metal);
  syncLayout();syncLive();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
