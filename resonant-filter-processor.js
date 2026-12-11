/* Dream Binder 11.1.0 — optional stereo nonlinear voice filters.
 * Circuit-inspired DSP, not component-level hardware emulations.
 * One worklet per opted-in synth voice; no UI messages in the render loop.
 */
const RF_MODELS=['ladder','stateVariable','diode','comb','formant','dual'];
const RF_CLAMP=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const RF_SOFT=x=>x/(1+Math.abs(x));
// Shared lookup: trapezoidal integrator coefficient and bounded one-pole step.
const RF_N=4096, RF_MAX=.40*sampleRate;
const RF_G=new Float32Array(RF_N+1), RF_A=new Float32Array(RF_N+1);
for(let i=0;i<=RF_N;i++){
 const f=RF_MAX*i/RF_N; RF_G[i]=Math.tan(Math.PI*f/sampleRate);
 RF_A[i]=1-Math.exp(-2*Math.PI*f/sampleRate);
}
function rfLookup(table,f){const p=RF_CLAMP(f,20,RF_MAX)*RF_N/RF_MAX,i=Math.floor(p);return table[i]+(table[Math.min(RF_N,i+1)]-table[i])*(p-i);}
function rfChannel(model){return {z1:0,z2:0,z3:0,z4:0,a1:0,a2:0,b1:0,b2:0,dcX:0,dcY:0,write:0,delay:model==='comb'?new Float32Array(Math.ceil(sampleRate/40)+4):null};}
// Stable topology-preserving two-integrator SVF. State is separate per channel.
function rfSV(s,x,g,k,second,response){
 const i1=second?s.b1:s.a1,i2=second?s.b2:s.a2;
 const a=1/(1+g*(g+k)),v1=a*(i1+g*(x-i2)),v2=i2+g*v1;
 if(second){s.b1=2*v1-i1;s.b2=2*v2-i2;}else{s.a1=2*v1-i1;s.a2=2*v2-i2;}
 const hi=x-k*v1-v2;
 switch(response){case 1:return hi;case 2:return v1;case 3:return hi+v2;case 4:return hi+v2-k*v1;default:return v2;}
}
class DreamBinderResonantFilter extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [
  {name:'frequency',defaultValue:4000,minValue:-48000,maxValue:96000,automationRate:'a-rate'},
  {name:'detune',defaultValue:0,minValue:-12000,maxValue:12000,automationRate:'a-rate'},
  {name:'Q',defaultValue:1,minValue:0,maxValue:32,automationRate:'a-rate'},
  {name:'response',defaultValue:0,minValue:0,maxValue:4,automationRate:'k-rate'},
  {name:'drive',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
  {name:'character',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
  {name:'feedback',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
  {name:'mix',defaultValue:1,minValue:0,maxValue:1,automationRate:'k-rate'}
 ];}
 constructor(options){super();const model=options?.processorOptions?.model;this.model=RF_MODELS.includes(model)?model:'ladder';this.channels=[rfChannel(this.model),rfChannel(this.model)];this.stopped=false;this.port.onmessage=e=>{if(e.data?.type==='dispose')this.stopped=true;};}
 process(inputs,outputs,p){
  const out=outputs[0],input=inputs[0];if(this.stopped)return false;if(!out?.length)return true;
  const model=this.model,fs=sampleRate,dcCoef=1-2*Math.PI*12/fs,response=Math.round(p.response[0]);
  const freq=p.frequency,det=p.detune,q=p.Q;
  const drv=RF_CLAMP(p.drive?.[0]??0,0,1),character=RF_CLAMP(p.character?.[0]??0,-1,1),feedback=RF_CLAMP(p.feedback?.[0]??0,-1,1),mix=RF_CLAMP(p.mix?.[0]??1,0,1);
  const inputGain=1+3*drv,stageColor=1.5+.35*character,asym=.72-.20*character;
  const previousMix=this.lastMix??mix;this.lastMix=mix;
  // Most static blocks use a single parameter value, so no coefficient work per sample.
  let lastF=NaN,lastD=NaN,lastQ=NaN,g=0,g2=0,a=0,k=0,k2=0,fb=0,delay=1,drive=1;
  let detScale=1;const characterComb=model==='comb'?Math.pow(2,character*.5):1,characterBands=(model==='formant'||model==='dual')?Math.pow(2,character*.55):1;
  for(let i=0;i<out[0].length;i++){
   const f0=freq.length===1?freq[0]:freq[i],d0=det.length===1?det[0]:det[i],q0=q.length===1?q[0]:q[i];
   if(f0!==lastF||d0!==lastD||q0!==lastQ){
    if(d0!==lastD)detScale=Math.pow(2,(Number.isFinite(d0)?d0:0)/1200);
    lastF=f0;lastD=d0;lastQ=q0;
    const f=RF_CLAMP((Number.isFinite(f0)?f0:4000)*detScale,20,RF_MAX);
    const r=RF_CLAMP((Number.isFinite(q0)?q0:1)/20,0,1);
    if(model==='ladder'||model==='diode'){
     a=rfLookup(RF_A,f);fb=(model==='diode'?3.1:3.5)*RF_CLAMP(r+.38*feedback,0,1)*(1-.65*a);drive=model==='diode'?2.6:1.8;
    }else if(model==='comb'){delay=RF_CLAMP(fs/Math.max(40,f*characterComb),2.5,fs/40);fb=RF_CLAMP(.12+.78*r+.32*feedback,-.75,.90);}
    else{
     g=rfLookup(RF_G,f);const rr=RF_CLAMP(r+.35*feedback,0,1);k=1/(.707+6*rr);
     if(model==='formant'){g2=rfLookup(RF_G,f*2.45*characterBands);k=1/(2.5+6*rr);k2=1/(3.5+5*rr);}
     if(model==='dual'){g2=rfLookup(RF_G,f*1.72*characterBands);k=1/(.8+3.8*rr);k2=1/(1.1+4.5*rr);}
    }
   }
   for(let ch=0;ch<out.length;ch++){
    const s=this.channels[Math.min(ch,1)],raw=input?.[ch]?.[i]??input?.[0]?.[i]??0,x=RF_CLAMP(Number.isFinite(raw)?raw:0,-8,8);let y=0;
    if(model==='ladder'||model==='diode'){
     const v=drive*(x*inputGain-fb*s.z4);let u;
     if(model==='diode')u=v>=0?RF_SOFT(v):asym*RF_SOFT(v/asym);
     else u=RF_SOFT(v);
     s.z1+=a*(u-s.z1);s.z2+=a*(RF_SOFT(stageColor*s.z1)-s.z2);s.z3+=a*(RF_SOFT(stageColor*s.z2)-s.z3);s.z4+=a*(RF_SOFT(stageColor*s.z3)-s.z4);
     y=s.z4*(model==='diode'?2.0:2.2);
     if(model==='diode'){const h=y-s.dcX+dcCoef*s.dcY;s.dcX=y;s.dcY=h;y=h;}
    }else if(model==='comb'){
     const b=s.delay,n=b.length;let pos=s.write-delay;if(pos<0)pos+=n;
     const j=Math.floor(pos),frac=pos-j,tap=b[j]+(b[(j+1)%n]-b[j])*frac;
     b[s.write]=RF_SOFT(x*inputGain+fb*tap);s.write=(s.write+1)%n;y=.55*x+.85*tap;
    }else{
     const u=RF_SOFT(x*inputGain*(model==='stateVariable'?stageColor:1.5));
     if(model==='stateVariable')y=rfSV(s,u,g,k,false,response)*1.25;
     else if(model==='formant')y=(.68*k*rfSV(s,u,g,k,false,2)+.48*k2*rfSV(s,u,g2,k2,true,2))*2.1;
     else y=.8*rfSV(s,u,g,k,false,0)+.65*k2*rfSV(s,u,g2,k2,true,2);
    }
    // Soft ceiling is local to the new models. No changes to the master limiter.
    const ay=Math.abs(y),wet=!Number.isFinite(y)?0:ay<=.85?y:Math.sign(y)*(.85+.35*RF_SOFT((ay-.85)/.35));
    const m=previousMix+(mix-previousMix)*(i+1)/out[0].length;out[ch][i]=m===1?wet:m===0?x:(1-m)*x+m*wet;
   }
  }
  return true;
 }
}
registerProcessor('dream-binder-resonant-filter-v11',DreamBinderResonantFilter);
