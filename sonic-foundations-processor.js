/* Dream Binder Release 10.0 — Sonic Foundations audio-rate wavetable source.
   One AudioWorkletProcessor per enabled Synth voice. This is an additive
   pre-rendered, octave-bandlimited wavetable bank, NOT simple waveform switching.
   No timers, DOM, network access, sample playback or real-time allocations in process(). */
'use strict';
const SF_N = 512;
const SF_FRAMES = 7;
const SF_BANDS = [1, 6, 12, 24, 48];
const SF_FAMILIES = ['analog','glass','vocal','metal','hollow','circuit','celestial','shadow'];
const sfClamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
function sfCoeff(f, n, t) {
  // Real harmonic amplitude and phase, both evolve through the seven frames.
  const u = t / (SF_FRAMES - 1), odd = n % 2 === 1;
  let a = 0, phase = 0;
  switch (f) {
    case 0: // Warm analog saw -> hollow pulse -> rounded string
      a = (1-u) / n + u * (odd ? 1 : .13) / Math.pow(n, 1.10);
      a *= (.72 + .28 * Math.cos(n * (.13 + u*.28)));
      break;
    case 1: // Glass: resonant, crystalline overtone migration
      a = (Math.exp(-Math.pow((n-(3+u*16))/ (2.8+u*4),2)) * 1.9 + (n===1?.25:0)) / Math.sqrt(n);
      phase = n*n*.16;
      break;
    case 2: { // Vocal: two moving formant regions
      const f1 = 3+u*7, f2 = 12-u*5;
      a = ((.24*Math.exp(-n*.11)) + 2.2*Math.exp(-Math.pow((n-f1)/2.5,2)) + 1.1*Math.exp(-Math.pow((n-f2)/3.5,2))) / Math.pow(n,.45);
      phase = n*.11;
      break;
    }
    case 3: // Metal: odd and clustered harmonic sheen
      a = ((n % 3 === 0 ? 1.5 : .22) + u * (n % 5 === 0 ? 2.4 : .1)) / Math.pow(n,.76);
      phase = n*n*.18;
      break;
    case 4: // Hollow: cancelled frequency bands and comb-like air
      a = Math.abs(Math.sin(n*(.44+u*.48)))*(.5+.5*u)/Math.pow(n,.87);
      if(n===1)a+=.42;
      phase=n*.21;
      break;
    case 5: // Circuit: pulse edge with harmonics shifting to upper register
      a = (Math.sin(Math.PI*n*(.17+u*.55))/n) * (1+.8*Math.sin(u*8+n*.13));
      phase=n*.13;
      break;
    case 6: // Celestial: harmonically clustered shimmer, gentle fundamental
      a = (n===1?.55:0)+ (Math.exp(-Math.pow((n-(5+u*14))/4,2))*(1+u) + .25*Math.exp(-n*.08)) / Math.pow(n,.58);
      phase=n*.075;
      break;
    case 7: // Shadow: dark asymmetry with moving harmonic holes
      a = (odd ? 1.3 : (.20+u*.42)) / Math.pow(n,1.3) * (0.5+0.5*Math.cos(n*.24+u*5));
      phase=n*.29;
      break;
  }
  return [a, phase];
}
function sfBuildBanks() {
  const bank = new Array(SF_FAMILIES.length);
  for (let f=0; f<bank.length; ++f) {
    bank[f] = new Array(SF_BANDS.length);
    for(let b=0;b<SF_BANDS.length;++b) {
      bank[f][b]=new Array(SF_FRAMES);
      for(let j=0;j<SF_FRAMES;++j){
        const data=new Float32Array(SF_N+1);
        const limit=SF_BANDS[b], coeffs=new Array(limit);
        for(let h=1;h<=limit;h++)coeffs[h-1]=sfCoeff(f,h,j);
        let peak=1e-9;
        for(let k=0;k<SF_N;k++){
          const phi=k*2*Math.PI/SF_N;let s=0;
          for(let h=1;h<=limit;h++){const c=coeffs[h-1];s+=c[0]*Math.sin(h*phi+c[1]);}
          data[k]=s;peak=Math.max(peak,Math.abs(s));
        }
        const gain=.78/peak;
        for(let k=0;k<SF_N;k++)data[k]*=gain;
        data[SF_N]=data[0];
        bank[f][b][j]=data;
      }
    }
  }
  return bank;
}
// Construct once when the worklet module loads, never inside the render callback.
const SF_BANKS = sfBuildBanks();
// Directional headroom: positive depth travels toward 1, negative toward 0.
// Inputs include the existing native LFO; Matrix still edits the base.
function sfEnvelopeMod(base,depth,level){
  if(depth===0||level===0)return base;
  return sfClamp(base+level*depth*(depth>0?1-base:base),0,1);
}
class SonicFoundationsProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors(){return [
    {name:'frequency',defaultValue:220,minValue:8,maxValue:16000,automationRate:'k-rate'},
    {name:'position',defaultValue:.35,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'travel',defaultValue:.30,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'speed',defaultValue:.25,minValue:.01,maxValue:8,automationRate:'k-rate'},
    {name:'brightness',defaultValue:.8,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'edge',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'envelope',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'envPosition',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'envBrightness',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'envEdge',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'}
  ];}
  constructor(options){
    super();
    const f=SF_FAMILIES.indexOf(options?.processorOptions?.family);
    this.family=Math.max(0,f);this.prior=this.family;this.cross=1;
    this.phase=0;this.scanPhase=0;this.position=.35;this.travel=.3;
    this.filter=0;this.filterCut=.8;this.stopping=-1;
    this.port.onmessage=e=>{
      const m=e.data||{};
      if(m.type==='family'){
        const next=SF_FAMILIES.indexOf(m.value);
        if(next>=0 && next!==this.family){this.prior=this.family;this.family=next;this.cross=0;}
      } else if(m.type==='stop')this.stopping=Math.max(0,Math.round(sfClamp(Number(m.seconds)||0,.002,15)*sampleRate));
    };
  }
  read(family,band,position,phase){
    const f=sfClamp(position,0,1)*(SF_FRAMES-1);
    const j=Math.min(SF_FRAMES-2,Math.floor(f)),mix=f-j;
    const x=phase*SF_N,xi=Math.floor(x),frac=x-xi;
    const a=SF_BANKS[family][band][j],b=SF_BANKS[family][band][j+1];
    const av=a[xi]+(a[xi+1]-a[xi])*frac;
    const bv=b[xi]+(b[xi+1]-b[xi])*frac;
    return av+(bv-av)*mix;
  }
  process(inputs,outputs,params){
    const out=outputs[0];if(!out||!out[0])return false;
    const left=out[0],right=out[1];
    const hz=sfClamp(params.frequency[0],8,sampleRate*.47);
    // Conservative static octave band limiting. At extreme pitches choose
    // fundamental-only fallback to avoid harmonics above Nyquist.
    let band=0;
    for(let i=SF_BANDS.length-1;i>=0;i--)if(SF_BANDS[i]*hz<sampleRate*.43){band=i;break;}
    const env=sfClamp(params.envelope[0],0,1);
    const p=sfEnvelopeMod(sfClamp(params.position[0],0,1),params.envPosition[0],env),travel=sfClamp(params.travel[0],0,1);
    const speed=sfClamp(params.speed[0],.01,8),bright=sfEnvelopeMod(sfClamp(params.brightness[0],0,1),params.envBrightness[0],env);
    const edge=sfEnvelopeMod(sfClamp(params.edge[0],0,1),params.envEdge[0],env);
    const lowpass=sfClamp(2*Math.PI*(180+bright*bright*18500)/sampleRate,.0001,1);
    const positionCoef=1-Math.exp(-1/(.027*sampleRate));
    const step=hz/sampleRate,scanStep=2*Math.PI*speed/sampleRate;
    for(let i=0;i<left.length;i++){
      this.position+=(p-this.position)*positionCoef;
      this.travel+=(travel-this.travel)*positionCoef;
      const moving=sfClamp(this.position+Math.sin(this.scanPhase)*this.travel*.48,0,1);
      let s=this.read(this.family,band,moving,this.phase);
      if(this.cross<1){
        const old=this.read(this.prior,band,moving,this.phase);
        const t=this.cross; s=old*Math.cos(t*Math.PI*.5)+s*Math.sin(t*Math.PI*.5);
        this.cross=Math.min(1,t+1/(sampleRate*.065));
      }
      this.filter+=(s-this.filter)*lowpass;
      s=this.filter;
      if(edge>.001){const k=edge*2.4;s=s*(1+k)/(1+k*s*s);}
      const val=sfClamp(s*.75,-1,1);
      left[i]=val;if(right)right[i]=val;
      this.phase+=step;if(this.phase>=1)this.phase-=Math.floor(this.phase);
      this.scanPhase+=scanStep;if(this.scanPhase>Math.PI*2)this.scanPhase-=Math.PI*2;
      if(this.stopping>=0 && --this.stopping<=0){
        left.fill(0,i+1);if(right)right.fill(0,i+1);return false;
      }
    }
    return true;
  }
}
registerProcessor('dream-binder-sonic-foundations-v10',SonicFoundationsProcessor);
