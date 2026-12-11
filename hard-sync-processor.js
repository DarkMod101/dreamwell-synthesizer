/* Dream Binder 12.2 — paired oscillator core with Sync, PM and bidirectional Cross-FM. A wraps reset B at the
 * fractional crossing time. Two-times oversampling, polynomial step correction
 * and a 31-tap half-band decimator reduce (not eliminate) aliasing. */
const HS_TAU=2*Math.PI;
const HS_WAVES=['sine','triangle','sawtooth','square','trapezoid'];
const HS_TAPS=31, HS_CENTER=15;
const HS_COEFF=new Float64Array(HS_TAPS);
for(let i=0;i<HS_TAPS;i++){
 const k=i-HS_CENTER;
 const w=.42-.5*Math.cos(HS_TAU*i/(HS_TAPS-1))+.08*Math.cos(2*HS_TAU*i/(HS_TAPS-1));
 HS_COEFF[i]=k===0?.5:k%2===0?0:Math.sin(Math.PI*k/2)/(Math.PI*k)*w;
}
const hsSum=HS_COEFF.reduce((a,b)=>a+b,0);for(let i=0;i<HS_TAPS;i++)HS_COEFF[i]/=hsSum;
function hsWave(type,p){
 switch(type){case 1:return 1-4*Math.abs(p-.5);case 2:return 2*p-1;case 3:return p<.5?1:-1;case 4:{const t=HS_TAU*p;return (Math.cos(t)+.35*Math.cos(3*t)+.18*Math.cos(5*t)+.08*Math.cos(7*t))/1.61;}default:return Math.sin(HS_TAU*p);}
}
function hsParam(name,defaultValue,minValue,maxValue,automationRate='a-rate'){return {name,defaultValue,minValue,maxValue,automationRate};}
class DreamBinderHardSync extends AudioWorkletProcessor{
 static get parameterDescriptors(){return [hsParam('frequencyA',440,-192000,192000),hsParam('frequencyB',440,-192000,192000),hsParam('detuneA',0,-14400,14400),hsParam('detuneB',0,-14400,14400),hsParam('ratio',2.5,1,8),hsParam('phaseDepth',2,0,6.28),hsParam('xfmAB',0,0,100),hsParam('xfmBA',0,0,100),hsParam('running',0,0,1)];}
 constructor(options={}){
  super();this.syncEnabled=options.processorOptions?.syncEnabled!==false;this.pmEnabled=options.processorOptions?.pmEnabled===true;this.xfmEnabled=options.processorOptions?.xfmEnabled===true;this.a=0;this.b=0;this.carryA=0;this.carryB=0;this.currentA=0;this.currentB=0;
  this.hA=new Float64Array(HS_TAPS);this.hB=new Float64Array(HS_TAPS);this.head=0;
  this.waveA=Math.max(0,HS_WAVES.indexOf(options.processorOptions?.waveA||'sine'));const bi=HS_WAVES.indexOf(options.processorOptions?.waveB||'sawtooth');this.waveB=bi<0?2:bi;this.started=false;this.ended=false;
  this.port.onmessage=({data})=>{if(data?.type==='wave'){const t=HS_WAVES.indexOf(data.wave);if(t>=0){if(data.side==='A')this.waveA=t;else if(data.side==='B')this.waveB=t;}}};
 }
 // A step at fractional time u between two samples contributes to both.
 step(side,delta,u){u=Math.max(0,Math.min(1,u));const pre=.5*delta*(1-u)*(1-u),post=-.5*delta*u*u;
  if(side===0){this.currentA+=pre;this.carryA+=post;}else{this.currentB+=pre;this.carryB+=post;}}
 // Advance a segment no longer than one oversampled tick, correcting native
 // saw/square discontinuities. A segment may end at the forced reset point.
 advance(side,p,inc,start,end,type){
  const q=p+inc*(end-start);
  if(inc>0){
   if(type===3&&p<.5&&q>=.5)this.step(side,-2,start+(.5-p)/inc);
   if(q>=1){if(type===2)this.step(side,-2,start+(1-p)/inc);else if(type===3)this.step(side,2,start+(1-p)/inc);}
  }
  return q>=1?q-1:q;
 }
 // Phase modulation bends the carrier's lookup phase, not its base frequency.
 // Correct saw and square crossings in either direction, including phase reversal.
 // Linear interpolation within one oversampled tick approximates crossing time.
 pmSegment(p,inc,start,end,pa,qa,depth,type){
  const q=p+inc*(end-start),x=p+depth*Math.sin(HS_TAU*pa),y=q+depth*Math.sin(HS_TAU*qa);
  if(type===2||type===3){
   const scale=type===3?2:1,lo=x*scale,hi=y*scale;
   if(hi>lo){for(let k=Math.floor(lo)+1;k<=hi;k++)this.step(1,type===2||Math.abs(k%2)===1?-2:2,start+(end-start)*(k-lo)/(hi-lo));}
   else if(hi<lo){for(let k=Math.floor(lo);k>hi;k--)this.step(1,type===2||Math.abs(k%2)===1?2:-2,start+(end-start)*(k-lo)/(hi-lo));}
  }
  return q>=1?q-1:q;
 }
 sub(da,db,depth=0){
  const wa=this.waveA,wb=this.waveB;
  this.currentA=hsWave(wa,this.a)+this.carryA;
  const phase=depth?this.b+depth*Math.sin(HS_TAU*this.a):this.b;
  this.currentB=hsWave(wb,depth?phase-Math.floor(phase):phase)+this.carryB;
  this.carryA=0;this.carryB=0;
  const wrap=this.syncEnabled&&this.a+da>=1;
  if(depth){
   if(wrap){
    const u=(1-this.a)/da;
    const bBefore=this.pmSegment(this.b,db,0,u,this.a,1,depth,wb);
    this.step(1,hsWave(wb,0)-hsWave(wb,bBefore),u);
    this.b=this.pmSegment(0,db,u,1,0,this.a+da-1,depth,wb);
   }else this.b=this.pmSegment(this.b,db,0,1,this.a,this.a+da,depth,wb);
  }else if(wrap){
   const u=(1-this.a)/da;
   const bBefore=this.advance(1,this.b,db,0,u,wb);
   this.step(1,hsWave(wb,0)-hsWave(wb,bBefore),u);
   this.b=this.advance(1,0,db,u,1,wb);
  }else this.b=this.advance(1,this.b,db,0,1,wb);
  this.a=this.advance(0,this.a,da,0,1,wa);
  this.hA[this.head]=this.currentA;this.hB[this.head]=this.currentB;
  this.head=(this.head+1)%HS_TAPS;
 }
 // Both modulation signals are read from the same pre-step phase state.
 // Relative deviation is bounded to +/- the unmodulated frequency; no through-zero FM.
 // Clamp instantaneous increments to the existing anti-aliasing frequency ceiling.
 crossSub(da,db,depth,ab,ba){
  const a=this.a,b=this.b;
  const ma=ba?Math.sin(HS_TAU*b)*ba:0;
  const mb=ab?Math.sin(HS_TAU*a)*ab:0;
  this.sub(Math.max(0,Math.min(.225,da*(1+ma))),Math.max(0,Math.min(.225,db*(1+mb))),depth);
 }
 process(inputs,outputs,params){
  const a=outputs[0]?.[0],b=outputs[1]?.[0];if(!a||!b)return !this.ended;
  const fA=params.frequencyA,fB=params.frequencyB,dA=params.detuneA,dB=params.detuneB,r=params.ratio,g=params.running,m=params.phaseDepth,ab=params.xfmAB,ba=params.xfmBA;
  const val=(p,i)=>p.length===1?p[0]:p[i];
  let lastFA=NaN,lastFB=NaN,lastDA=NaN,lastDB=NaN,lastR=NaN,scaleA=0,scaleB=0,da=0,db=0;
  for(let i=0;i<a.length;i++){
   if(val(g,i)<.5){a[i]=b[i]=0;if(this.started){this.ended=true;a.fill(0,i);b.fill(0,i);this.port.postMessage({type:'ended'});return false;}continue;}
   this.started=true;
   const fa=val(fA,i),fb=val(fB,i),deta=val(dA,i),detb=val(dB,i),ratio=this.syncEnabled?val(r,i):1;
   if(fa!==lastFA||deta!==lastDA){if(deta!==lastDA)scaleA=Math.pow(2,deta/1200);lastFA=fa;lastDA=deta;da=Math.max(0,Math.min(.225,fa*scaleA/(2*sampleRate)));}
   if(fb!==lastFB||detb!==lastDB||ratio!==lastR){if(detb!==lastDB)scaleB=Math.pow(2,detb/1200);lastFB=fb;lastDB=detb;lastR=ratio;db=Math.max(0,Math.min(.225,fb*scaleB*ratio/(2*sampleRate)));}
   const depth=this.pmEnabled?val(m,i)/HS_TAU:0;
   const abDepth=this.xfmEnabled?Math.max(0,Math.min(1,val(ab,i)/100)):0;
   const baDepth=this.xfmEnabled?Math.max(0,Math.min(1,val(ba,i)/100)):0;
   if(abDepth||baDepth){this.crossSub(da,db,depth,abDepth,baDepth);this.crossSub(da,db,depth,abDepth,baDepth);}
   else{this.sub(da,db,depth);this.sub(da,db,depth);}
   let aa=0,bb=0;const head=this.head;
   // Symmetric FIR; alternate coefficients are zero except the center.
   const c=(head+HS_CENTER)%HS_TAPS;aa=this.hA[c]*HS_COEFF[HS_CENTER];bb=this.hB[c]*HS_COEFF[HS_CENTER];
   for(let j=0;j<HS_CENTER;j+=2){const l=(head+j)%HS_TAPS,h=(head+HS_TAPS-1-j)%HS_TAPS,k=HS_COEFF[j];aa+=k*(this.hA[l]+this.hA[h]);bb+=k*(this.hB[l]+this.hB[h]);}
   a[i]=Number.isFinite(aa)?aa:0;b[i]=Number.isFinite(bb)?bb:0;
  }
  return true;
 }
}
registerProcessor('dream-binder-hard-sync-v12',DreamBinderHardSync);
