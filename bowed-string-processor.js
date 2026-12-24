/* Dream Binder 18.3a — orchestral nonlinear two-segment bowed-string digital waveguide. */
class DBBowDelay {
 constructor(n){this.data=new Float32Array(n);this.i=0;}
 read(delay){let p=this.i-delay;while(p<0)p+=this.data.length;let j=Math.floor(p),a=p-j;return this.data[j]*(1-a)+this.data[(j+1)%this.data.length]*a;}
 write(v){this.data[this.i]=v;this.i=(this.i+1)%this.data.length;}
}
const DBBowProfiles=Object.freeze([[.985,.76,5.35,26,1],[.986,.70,5,24,.94],[.988,.64,4.7,22,.88],[.990,.58,4.3,19,.81]]);
class DBBowedString extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [
 {name:'frequency',defaultValue:440,minValue:30,maxValue:2700,automationRate:'k-rate'},
 {name:'pressure',defaultValue:.48,minValue:.05,maxValue:1,automationRate:'k-rate'},
 {name:'speed',defaultValue:.52,minValue:.05,maxValue:1,automationRate:'k-rate'},
 {name:'position',defaultValue:.13,minValue:.07,maxValue:.28,automationRate:'k-rate'},
 {name:'gate',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},
 {name:'vibrato',defaultValue:.15,minValue:0,maxValue:1,automationRate:'k-rate'},
 {name:'articulation',defaultValue:0,minValue:0,maxValue:4,automationRate:'k-rate'},
 {name:'family',defaultValue:0,minValue:0,maxValue:3,automationRate:'k-rate'},
 {name:'trigger',defaultValue:0,minValue:0,maxValue:1000000,automationRate:'k-rate'}];}
 constructor(){super();let n=Math.ceil(sampleRate/25)+8;this.bridge=new DBBowDelay(n);this.nut=new DBBowDelay(n);this.low=0;this.dc=0;this.env=0;this.phase=0;this.pos=.13;this.pressure=.48;this.speed=.52;this.alive=true;this.pitch=0;this.noiseSeed=193721;this.noiseLow=0;this.hair=0;this.prevGate=0;this.trigger=-1;this.attackAge=1e9;this.tremPhase=0;this.pluckAge=1e9;this.pluckLength=1;this.pluckStrength=.5;this.port.onmessage=e=>{if(e.data==='dispose')this.alive=false;};}
 process(inputs,outputs,p){if(!this.alive)return false;let out=outputs[0][0];if(!out)return true;const f=p.frequency[0],gate=p.gate[0],vib=p.vibrato[0],family=Math.max(0,Math.min(3,Math.round(p.family?.[0]??0)));const profile=DBBowProfiles[family],loss=profile[0],bridgeColor=profile[1],vibRate=profile[2],vibDepth=profile[3],bowMass=profile[4];const art=Math.round(p.articulation?.[0]??0),trigger=p.trigger?.[0]??0;
 if(gate>.01&&(this.prevGate<=.01||trigger!==this.trigger)){this.attackAge=0;if(art===3){this.pluckAge=0;this.pluckLength=Math.max(5,Math.round(sampleRate/f*.65));this.pluckStrength=.13+.20*p.speed[0];}}this.trigger=trigger;this.prevGate=gate;
 if(!this.pitch)this.pitch=f;const smooth=1-Math.exp(-1/(sampleRate*.025)),on=1-Math.exp(-1/(sampleRate*.027)),off=1-Math.exp(-1/(sampleRate*.055));
 for(let i=0;i<out.length;i++){
  this.env+=(gate-this.env)*(gate>this.env?on:off);this.pos+=(p.position[0]-this.pos)*smooth;this.pressure+=(p.pressure[0]-this.pressure)*smooth;this.speed+=(p.speed[0]-this.speed)*smooth;
  this.phase=(this.phase+2*Math.PI*vibRate/sampleRate)%(2*Math.PI);
  this.pitch+=(f-this.pitch)*smooth;
  const pitch=this.pitch*Math.pow(2,Math.sin(this.phase)*vib*vibDepth/1200),period=Math.max(9,sampleRate/pitch-(family===0?.30:(1-bridgeColor)/bridgeColor)),a=Math.max(1.1,period*this.pos),b=Math.max(1.1,period-a);
  const br=this.bridge.read(a),nu=this.nut.read(b);this.low=bridgeColor*br+(1-bridgeColor)*this.low;
  const fromBridge=-this.low*(art===3?Math.max(.80,1-2.5/pitch):loss),fromNut=-nu*(art===3?1-2.5/pitch:.997);
  // Speed is the absolute bow velocity; reversing direction does not reset the waveguide.
  // Tiny deterministic band-limited bow-hair fluctuations, not a sampled noise loop.
  this.noiseSeed=(Math.imul(this.noiseSeed,1664525)+1013904223)>>>0;
  const white=this.noiseSeed/2147483648-1;
  this.noiseLow+=.07*(white-this.noiseLow);this.hair+=.33*((white-this.noiseLow)-this.hair);
  this.attackAge++;this.tremPhase=(this.tremPhase+8.2/sampleRate)%1;
 const age=this.attackAge/sampleRate,transient=Math.exp(-age/.026);
 const shape=art===1?Math.min(1,age/.008)*Math.exp(-age/.090):art===2?.30+.70*Math.pow(.5+.5*Math.cos(this.tremPhase*2*Math.PI),2):art===4?.58+.42*Math.exp(-age/.045):1;
 const contact=art===3?0:this.env*shape;
 const bow=contact*(.08+.24*this.speed)*bowMass*(1+.12*transient),diff=bow-fromBridge-fromNut;
  // Stick/slip bow table: high friction around sticking, rapidly falling as relative velocity rises.
  const slope=2.4+5.8*(1-this.pressure),friction=Math.min(.96,Math.pow(.75+Math.abs(diff)*slope,-4));
  let excite=diff*friction*contact;
 if(art===3&&this.pluckAge<this.pluckLength){const t=this.pluckAge++/this.pluckLength;excite=this.pluckStrength*Math.sin(Math.PI*t)*(.78+.22*white);}
  this.bridge.write(Math.max(-2,Math.min(2,fromNut+excite)));
  this.nut.write(Math.max(-2,Math.min(2,fromBridge+excite)));
  const signal=br-fromBridge;this.dc+=.003*(signal-this.dc);out[i]=Math.tanh((signal-this.dc)*1.8+this.hair*contact*(.002+.020*this.pressure*this.pressure+.010*transient)*(.35+.65*this.speed))*.7;
 }
 return true;}
}
registerProcessor('db-bowed-string-183a',DBBowedString);
