/* Dream Binder Release 10.3.0 — Sonic Foundations curated source families.
   One AudioWorkletProcessor per enabled Synth voice. This is an additive
   pre-rendered, octave-bandlimited wavetable bank, NOT simple waveform switching.
   No timers, DOM, network access, sample playback or real-time allocations in process(). */
'use strict';
const SF_N = 512;
const SF_FRAMES = 7;
const SF_BANDS = [1, 6, 12, 24, 48];
const SF_FAMILIES = ['analog','glass','vocal','metal','hollow','circuit','celestial','shadow','pure','choir','analogDrift','portal','industrial','dust'];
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
    // 10.3: the original eight bank indices and coefficients remain unchanged.
    case 8: // Pure: sine -> gentle odd-harmonic triangle, with a small even tint.
      a=n===1?1:(odd?u*u/Math.pow(n,1.8):.14*u*u/Math.pow(n,2));
      phase=odd&&n%4===3?Math.PI:0;
      break;
    case 9: { // Choir: synthetic open-vowel to rounded-vowel formant sweep.
      const low=3.1+2.2*u,high=11.8-4.7*u,air=19+3*u;
      a=(.27*Math.exp(-n*.14)+1.55*Math.exp(-Math.pow((n-low)/2.25,2))+
         .85*Math.exp(-Math.pow((n-high)/3.1,2))+.15*Math.exp(-Math.pow((n-air)/4,2)))/Math.pow(n,.55);
      if(n===1)a+=.5;
      phase=.12*n+.22*Math.sin(n*.85+u*1.5);
      break;
    }
    case 10: { // Analog Drift: softened saw -> asymmetric pulse, evolving phase.
      const duty=.46-.23*u;
      const saw=1/Math.pow(n,1.22),pulse=Math.sin(Math.PI*n*duty)/Math.pow(n,1.05);
      a=((1-u)*saw+u*pulse)*(.83+.17*Math.cos(n*.31+u*3.3));
      if(n===1)a+=.18;
      phase=.20*n+u*.45*Math.sin(n*.71);
      break;
    }
    case 11: { // Portal: migrating harmonic resonances and spectral interference.
      const center=3+u*17,returnCenter=15-u*10;
      a=(.22/Math.pow(n,1.15)+1.4*Math.exp(-Math.pow((n-center)/2.15,2))/Math.pow(n,.5)+
         .95*Math.exp(-Math.pow((n-returnCenter)/2.7,2))/Math.pow(n,.6))*(.65+.35*Math.cos(n*.83-u*5));
      if(n===1)a+=.38;
      phase=n*n*.071+u*.8*Math.sin(n*.63);
      break;
    }
    case 12: { // Industrial: solid low harmonics, toothed metallic upper bands.
      const teeth=n%4===0?1.8:n%4===1?.9:.16;
      a=(.55/Math.pow(n,.9)+teeth*(.3+.7*u)/Math.pow(n,.62))*(.78+.22*Math.cos(n*.49-u*4));
      if(n===1)a+=.9;
      if(n===2)a+=.35*(1-u);
      phase=.31*n+.095*n*n+u*.35*Math.sin(n*1.1);
      break;
    }
    case 13: { // Dust: deterministic pitched spectral flecks, not random noise.
      const fleck=.18+.82*Math.pow(.5+.5*Math.sin(n*12.9898+.8),3);
      const window=.25+.75*Math.pow(.5+.5*Math.cos(n*.48-u*5.2),2);
      a=fleck*window*(.28+.72*u)/Math.pow(n,.62);
      if(n===1)a+=.72;
      phase=n*2.39996323+.5*u*Math.sin(n*1.73);
      break;
    }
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
const SF_SCAN_MODES=['sine','triangle','rise','fall','pulse','hold'];
const SF_HOLD_STEPS=[-.72,.86,-.18,.48,-.95,.16,.67,-.39];
function sfScanShape(mode,phase){
 if(mode===0)return Math.sin(phase);
 const u=phase/(2*Math.PI), t=u-Math.floor(u);
 switch(mode){
  case 1:return 1-4*Math.abs(t-.5);
  case 2:return 2*t-1;
  case 3:return 1-2*t;
  case 4:return t<.5?1:-1;
  case 5:return SF_HOLD_STEPS[Math.min(7,Math.floor(t*8))];
  default:return Math.sin(phase);
 }
}
// Modulation about the base with directional headroom, no hard overshoot.
function sfMotionMod(base,depth,motion){
 const v=depth*motion;return base+v*(v>=0?1-base:base);
}
class SonicFoundationsProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors(){return [
    {name:'frequency',defaultValue:220,minValue:8,maxValue:16000,automationRate:'k-rate'},
    {name:'detune',defaultValue:0,minValue:-4800,maxValue:4800,automationRate:'k-rate'},
    {name:'position',defaultValue:.35,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'travel',defaultValue:.30,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'speed',defaultValue:.25,minValue:.01,maxValue:8,automationRate:'k-rate'},
    {name:'brightness',defaultValue:.8,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'edge',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'envelope',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'envPosition',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'envBrightness',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'envEdge',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'scanMode',defaultValue:0,minValue:0,maxValue:5,automationRate:'k-rate'},
    {name:'motionLag',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
    {name:'motionBrightness',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'},
    {name:'motionEdge',defaultValue:0,minValue:-1,maxValue:1,automationRate:'k-rate'}
  ];}
  constructor(options){
    super();
    const f=SF_FAMILIES.indexOf(options?.processorOptions?.family);
    this.family=options?.processorOptions?.family||'analog';
    this.bank=f>=0?SF_BANKS[f]:(options?.processorOptions?.bank||SF_BANKS[0]);this.priorBank=this.bank;this.cross=1;
    this.phase=0;this.scanPhase=0;this.position=.35;this.travel=.3;
    this.motion=0;this.motionAdvanced=false;this.motionReturn=0;
    this.filter=0;this.filterCut=.8;this.stopping=-1;
    this.port.onmessage=e=>{
      const m=e.data||{};
      if(m.type==='family'){
        const next=SF_FAMILIES.indexOf(m.value);
        const bank=next>=0?SF_BANKS[next]:m.bank;if(bank&&m.value!==this.family){this.priorBank=this.bank;this.family=m.value;this.bank=bank;this.cross=0;}
      } else if(m.type==='stop')this.stopping=Math.max(0,Math.round(sfClamp(Number(m.seconds)||0,.002,15)*sampleRate));
    };
  }
  read(bank,band,position,phase){
    const f=sfClamp(position,0,1)*(SF_FRAMES-1);
    const j=Math.min(SF_FRAMES-2,Math.floor(f)),mix=f-j;
    const x=phase*SF_N,xi=Math.floor(x),frac=x-xi;
    const a=bank[band][j],b=bank[band][j+1];
    const av=a[xi]+(a[xi+1]-a[xi])*frac;
    const bv=b[xi]+(b[xi+1]-b[xi])*frac;
    return av+(bv-av)*mix;
  }
  process(inputs,outputs,params){
    const out=outputs[0];if(!out||!out[0])return false;
    const left=out[0],right=out[1];
    const detune=params.detune?.[0]||0;const hz=sfClamp(detune===0?params.frequency[0]:params.frequency[0]*Math.pow(2,detune/1200),8,sampleRate*.47);
    // Conservative static octave band limiting. At extreme pitches choose
    // fundamental-only fallback to avoid harmonics above Nyquist.
    let band=0;
    for(let i=SF_BANDS.length-1;i>=0;i--)if(SF_BANDS[i]*hz<sampleRate*.43){band=i;break;}
    const env=sfClamp(params.envelope[0],0,1);
    const p=sfEnvelopeMod(sfClamp(params.position[0],0,1),params.envPosition[0],env),travel=sfClamp(params.travel[0],0,1);
    const speed=sfClamp(params.speed[0],.01,8),bright=sfEnvelopeMod(sfClamp(params.brightness[0],0,1),params.envBrightness[0],env);
    const edge=sfEnvelopeMod(sfClamp(params.edge[0],0,1),params.envEdge[0],env);
    const lowpass=sfClamp(2*Math.PI*(180+bright*bright*18500)/sampleRate,.0001,1);
    const mode=Math.round(params.scanMode?.[0]||0),lag=sfClamp(params.motionLag?.[0]||0,0,1);
    const brightDepth=sfClamp(params.motionBrightness?.[0]||0,-1,1),edgeDepth=sfClamp(params.motionEdge?.[0]||0,-1,1);
    const advanced=mode!==0||lag>0;
    // Smooth jumps in ramps, pulse and stepped motion, and live shape changes.
    // After returning to the neutral scan, cross over to the exact legacy path.
    if(advanced)this.motionReturn=0;
    else if(this.motionAdvanced)this.motionReturn=Math.ceil(sampleRate*.065);
    this.motionAdvanced=advanced;
    const motionCoef=1-Math.exp(-1/((.006+lag*lag*.12)*sampleRate));
    const motionScale=2*Math.PI/sampleRate;
    const positionCoef=1-Math.exp(-1/(.027*sampleRate));
    const step=hz/sampleRate,scanStep=2*Math.PI*speed/sampleRate;
    for(let i=0;i<left.length;i++){
      this.position+=(p-this.position)*positionCoef;
      this.travel+=(travel-this.travel)*positionCoef;
      const legacy=Math.sin(this.scanPhase);
      let motion=legacy;
      if(advanced||this.motionReturn>0){
        const target=mode===0?legacy:sfScanShape(mode,this.scanPhase);
        this.motion+=(target-this.motion)*motionCoef;
        if(advanced)motion=this.motion;
        else {const f=this.motionReturn/(sampleRate*.065+1);motion=legacy+(this.motion-legacy)*f;this.motionReturn--;}
      }else this.motion=legacy;
      const moving=sfClamp(this.position+motion*this.travel*.48,0,1);
      let s=this.read(this.bank,band,moving,this.phase);
      if(this.cross<1){
        const old=this.read(this.priorBank,band,moving,this.phase);
        const t=this.cross; s=old*Math.cos(t*Math.PI*.5)+s*Math.sin(t*Math.PI*.5);
        this.cross=Math.min(1,t+1/(sampleRate*.065));if(this.cross===1)this.priorBank=this.bank;
      }
      let cutoff=lowpass,effectiveEdge=edge;
      if(brightDepth!==0){const b=sfMotionMod(bright,brightDepth,motion);cutoff=sfClamp(motionScale*(180+b*b*18500),.0001,1);}
      if(edgeDepth!==0)effectiveEdge=sfMotionMod(edge,edgeDepth,motion);
      this.filter+=(s-this.filter)*cutoff;
      s=this.filter;
      if(effectiveEdge>.001){const k=effectiveEdge*2.4;s=s*(1+k)/(1+k*s*s);}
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
