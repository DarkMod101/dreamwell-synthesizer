/* Dream Binder 18.3d — modal acoustic body and bow texture; orchestral nonlinear two-segment bowed-string digital waveguide. */
class DBBowDelay {
 constructor(n){this.data=new Float32Array(n);this.i=0;}
 read(delay){let p=this.i-delay;while(p<0)p+=this.data.length;let j=Math.floor(p),a=p-j;return this.data[j]*(1-a)+this.data[(j+1)%this.data.length]*a;}
 // Copy the previous traveling wave into the new string length, preserving phase
 // near the bow. Only the history needed by the new segment is copied.
 retimeFrom(source,oldLength,newLength){const n=Math.min(this.data.length-2,Math.ceil(newLength)+3);for(let k=1;k<=n;k++){const delay=Math.max(1,Math.min(source.data.length-2,k*oldLength/newLength));this.data[(this.i-k+this.data.length)%this.data.length]=source.read(delay);}}
 write(v){this.data[this.i]=v;this.i=(this.i+1)%this.data.length;}
}
const DBBowProfiles=Object.freeze([[.985,.76,5.35,26,1],[.986,.70,5,24,.94],[.988,.64,4.7,22,.88],[.990,.58,4.3,19,.81]]);
// Approximate acoustic radiation modes: frequency Hz, Q, relative signed amplitude.
// The profiles are designed approximations, not measured instrument impulses.
const DBWoodModes=Object.freeze([
 [[275,5.5,.80],[440,7,.55],[535,8,.82],[690,5,-.27],[930,4,.29],[1450,3.2,.34],[2450,2.6,.58],[3400,3,.30],[4650,3,-.16]],
 [[225,5,.82],[340,6,.52],[420,7,.80],[570,5,-.28],[760,4,.36],[1120,3.4,.32],[1950,2.8,.48],[2750,3,.22],[3900,3,-.14]],
 [[105,5,.88],[175,6,.53],[225,7,.80],[320,5,-.22],[470,4,.40],[735,3.5,.33],[1390,2.8,.48],[2050,3,.20],[3150,3,-.15]],
 [[65,5,.82],[102,6,.55],[150,7,.78],[218,5,-.25],[310,4,.40],[520,3.4,.35],[970,2.8,.43],[1550,3,.22],[2350,3,-.15]]
]);
const DBOpenStrings=[[196,293.665,440,659.255],[130.813,196,293.665,440],[65.406,98,146.832,220],[41.203,55,73.416,97.999]];
class DBBodyMode {
 constructor(f,q,w){const omega=2*Math.PI*f/sampleRate,alpha=Math.sin(omega)/(2*q),a0=1+alpha;this.b=alpha/a0;this.a1=-2*Math.cos(omega)/a0;this.a2=(1-alpha)/a0;this.w=w;this.z1=0;this.z2=0;}
 tick(x){const y=this.b*x+this.z1;this.z1=this.z2-this.a1*y;this.z2=-this.b*x-this.a2*y;return y*this.w;}
}
class DBWoodBody {
 constructor(family){this.family=family;this.modes=DBWoodModes[family].map(m=>new DBBodyMode(...m));this.sym=DBOpenStrings[family].map(f=>new DBBodyMode(f,Math.max(10,f*.18),.035));this.wood=0;this.texture=0;}
 tick(x,hair,contact,pressure,speed,position,amount,slip,transient){
  // Contact-pressure dependent spectral damping and radiated friction texture.
  // Bow noise follows the slip cycle; it is not an independent continuous hiss.
  const brightness=.09+.30*pressure+.12*speed+.16*(.28-position)/.21;
  this.wood+=brightness*(x-this.wood);
  this.texture+=.16*(hair-this.texture);
  const rough=(hair-.62*this.texture)*contact*(.002+.010*pressure*pressure+.007*transient)*(.25+.75*slip)*(.30+.70*speed);
  const drive=.62*x+.38*this.wood+rough;
  let modes=0,sym=0;for(let j=0;j<this.modes.length;j++)modes+=this.modes[j].tick(drive);
  for(let j=0;j<this.sym.length;j++)sym+=this.sym[j].tick(drive);
  const tone=(.74-.24*amount)*drive+(.30+.65*amount)*modes+(.20+.80*amount)*sym;
  // Soft ceiling only on unusually large peaks, not a permanent saturation effect.
  const v=tone*.83,abs=Math.abs(v);return abs<=.64?v:Math.sign(v)*(.64+.20*Math.tanh((abs-.64)/.20));
 }
}
class DBBowedString extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [
 {name:'frequency',defaultValue:440,minValue:30,maxValue:2700,automationRate:'k-rate'},
 {name:'pressure',defaultValue:.48,minValue:.05,maxValue:1,automationRate:'k-rate'},
 {name:'speed',defaultValue:.52,minValue:.05,maxValue:1,automationRate:'k-rate'},
 {name:'position',defaultValue:.13,minValue:.07,maxValue:.28,automationRate:'k-rate'},
 {name:'gate',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
 {name:'vibrato',defaultValue:.15,minValue:0,maxValue:1,automationRate:'k-rate'},
 {name:'articulation',defaultValue:0,minValue:0,maxValue:4,automationRate:'k-rate'},
 {name:'body',defaultValue:.55,minValue:0,maxValue:1,automationRate:'k-rate'},
 {name:'family',defaultValue:0,minValue:0,maxValue:3,automationRate:'k-rate'},
 {name:'continuous',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
 {name:'trigger',defaultValue:0,minValue:0,maxValue:1000000,automationRate:'k-rate'}];}
 constructor(options){super();this.voiceSeed=(options?.processorOptions?.voiceSeed??0)>>>0;this.strokeCount=0;this.attackVariation=1;this.vibOffset=0;this.humanPhase=0;let n=Math.ceil(sampleRate/25)+8;this.bridge=new DBBowDelay(n);this.nut=new DBBowDelay(n);this.oldBridge=new DBBowDelay(n);this.oldNut=new DBBowDelay(n);this.oldLow=0;this.oldPitch=0;this.oldPos=.13;this.fade=0;this.fadeLength=Math.round(sampleRate*.015);this.low=0;this.dc=0;this.env=0;this.phase=0;this.pos=.13;this.pressure=.48;this.speed=.52;this.alive=true;this.pitch=0;this.noiseSeed=193721;this.body=null;this.bodyAmount=.55;this.noiseLow=0;this.hair=0;this.prevGate=0;this.trigger=-1;this.attackAge=1e9;this.tremPhase=0;this.pluckAge=1e9;this.pluckLength=1;this.pluckStrength=.5;this.port.onmessage=e=>{if(e.data==='dispose')this.alive=false;};}
 process(inputs,outputs,p){if(!this.alive)return false;let out=outputs[0][0];if(!out)return true;const f=p.frequency[0],gate=p.gate[0],vib=p.vibrato[0],family=Math.max(0,Math.min(3,Math.round(p.family?.[0]??0)));const profile=DBBowProfiles[family],loss=profile[0],bridgeColor=profile[1],vibRate=profile[2],vibDepth=profile[3],bowMass=profile[4];if(!this.body||this.body.family!==family){this.body=new DBWoodBody(family);this.noiseSeed=(193721+Math.round(f*101)+family*4577+Math.imul(this.voiceSeed,2654435761))>>>0;this.vibOffset=this.voiceSeed?((this.noiseSeed>>>8)%1001/1000-.5)*.035:0;}const bodyAmount=p.body?.[0]??.55;const art=Math.round(p.articulation?.[0]??0),trigger=p.trigger?.[0]??0;
 if(gate>.01&&(this.prevGate<=.01||trigger!==this.trigger)){this.attackAge=0;this.strokeCount++;const variation=(Math.imul(this.voiceSeed+this.strokeCount,1597334677)>>>0)/4294967295;this.attackVariation=.94+.12*variation;if(art===3){this.pluckAge=0;this.pluckLength=Math.max(5,Math.round(sampleRate/f*.65));this.pluckStrength=.13+.20*p.speed[0];}}this.trigger=trigger;this.prevGate=gate;
 if(!this.pitch)this.pitch=f;const smooth=1-Math.exp(-1/(sampleRate*.025)),pitchSmooth=1-Math.exp(-1/(sampleRate*.007)),continuous=p.continuous?.[0]>.5,on=1-Math.exp(-1/(sampleRate*.027)),off=1-Math.exp(-1/(sampleRate*.055));
 for(let i=0;i<out.length;i++){
  this.bodyAmount+=(bodyAmount-this.bodyAmount)*smooth;this.env+=(gate-this.env)*(gate>this.env?on:off);this.pos+=(p.position[0]-this.pos)*smooth;this.pressure+=(p.pressure[0]-this.pressure)*smooth;this.speed+=(p.speed[0]-this.speed)*smooth;
  this.humanPhase=(this.humanPhase+2*Math.PI*.43/sampleRate)%(2*Math.PI);this.phase=(this.phase+2*Math.PI*vibRate*(1+this.vibOffset+.012*Math.sin(this.humanPhase))/sampleRate)%(2*Math.PI);
  // A stopped-note change shortens the vibrating length, rather than sweeping
  // a delay through all intermediate pitches. Crossfade two fixed-length rails.
  if(!continuous&&art!==3&&this.fade===0&&Math.abs(12*Math.log2(f/this.pitch))>.48){
   const corr=family===0?.30:(1-bridgeColor)/bridgeColor;
   const op=Math.max(9,sampleRate/this.pitch-corr),np=Math.max(9,sampleRate/f-corr);
   const oa=Math.max(1.1,op*this.pos),na=Math.max(1.1,np*this.pos);
   const ob=Math.max(1.1,op-oa),nb=Math.max(1.1,np-na);
   let temp=this.oldBridge;this.oldBridge=this.bridge;this.bridge=temp;
   temp=this.oldNut;this.oldNut=this.nut;this.nut=temp;
   this.bridge.retimeFrom(this.oldBridge,oa,na);this.nut.retimeFrom(this.oldNut,ob,nb);
   this.oldPitch=this.pitch;this.oldPos=this.pos;this.oldLow=this.low;this.pitch=f;this.fade=this.fadeLength;
  }else if(continuous||this.fade===0){this.pitch+=(f-this.pitch)*pitchSmooth;}
  const pitch=this.pitch*Math.pow(2,Math.sin(this.phase)*vib*vibDepth/1200),period=Math.max(9,sampleRate/pitch-(family===0?.30:(1-bridgeColor)/bridgeColor)),a=Math.max(1.1,period*this.pos),b=Math.max(1.1,period-a);
  const br=this.bridge.read(a),nu=this.nut.read(b);this.low=bridgeColor*br+(1-bridgeColor)*this.low;
  const freeLoss=gate<.01&&art!==3?Math.max(.8,1-(1-this.env)*period/(sampleRate*.10)):1;
  const fromBridge=-this.low*(art===3?Math.max(.80,1-2.5/pitch):loss)*freeLoss,fromNut=-nu*(art===3?1-2.5/pitch:.997);
  // Speed is the absolute bow velocity; reversing direction does not reset the waveguide.
  // Tiny deterministic band-limited bow-hair fluctuations, not a sampled noise loop.
  this.noiseSeed=(Math.imul(this.noiseSeed,1664525)+1013904223)>>>0;
  const white=this.noiseSeed/2147483648-1;
  this.noiseLow+=.07*(white-this.noiseLow);this.hair+=.33*((white-this.noiseLow)-this.hair);
  this.attackAge++;this.tremPhase=(this.tremPhase+8.2/sampleRate)%1;
 const age=this.attackAge/sampleRate,transient=Math.exp(-age/(.026*this.attackVariation));
 const shape=art===1?Math.min(1,age/.008)*Math.exp(-age/.090):art===2?.30+.70*Math.pow(.5+.5*Math.cos(this.tremPhase*2*Math.PI),2):art===4?.58+.42*Math.exp(-age/.045):1;
 const contact=art===3?0:this.env*shape;
 const bow=contact*(.08+.24*this.speed)*bowMass*(1+.12*transient*this.attackVariation),diff=bow-fromBridge-fromNut;
  // Stick/slip bow table: high friction around sticking, rapidly falling as relative velocity rises.
  const slope=2.4+5.8*(1-this.pressure),friction=Math.min(.96,Math.pow(.75+Math.abs(diff)*slope,-4));
  let excite=diff*friction*contact;
 if(art===3&&this.pluckAge<this.pluckLength){const t=this.pluckAge++/this.pluckLength;excite=this.pluckStrength*Math.sin(Math.PI*t)*(.78+.22*white);}
  this.bridge.write(Math.max(-2,Math.min(2,fromNut+excite)));
  this.nut.write(Math.max(-2,Math.min(2,fromBridge+excite)));
  let signal=br-fromBridge;
  if(this.fade>0){
   const op=Math.max(9,sampleRate/this.oldPitch-(family===0?.30:(1-bridgeColor)/bridgeColor)),oa=Math.max(1.1,op*this.oldPos),ob=Math.max(1.1,op-oa);
   const obr=this.oldBridge.read(oa),onu=this.oldNut.read(ob);this.oldLow=bridgeColor*obr+(1-bridgeColor)*this.oldLow;
   const ofb=-this.oldLow*loss*freeLoss,ofn=-onu*.997,od=bow-ofb-ofn,oe=od*Math.min(.96,Math.pow(.75+Math.abs(od)*slope,-4))*contact;
   this.oldBridge.write(Math.max(-2,Math.min(2,ofn+oe)));this.oldNut.write(Math.max(-2,Math.min(2,ofb+oe)));
   const x=1-this.fade/this.fadeLength,w=x*x*(3-2*x);signal=(obr-ofb)*(1-w)+signal*w;this.fade--;
  }
  this.dc+=.0008*(signal-this.dc);const slip=Math.min(1,Math.abs(diff)*3);out[i]=this.body.tick(signal-this.dc,this.hair,contact,this.pressure,this.speed,this.pos,this.bodyAmount,slip,transient);
 }
 return true;}
}
registerProcessor('db-bowed-string-183e',DBBowedString);
