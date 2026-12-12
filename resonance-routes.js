/* Dream Binder 13.2.0 — Resonance Nexus routing core.
 * Native AudioParam summing; no additional oscillator, timer or worklet allocation.
 * All amplitudes are signed percentages of a per-destination excursion budget.
 */
(function(root){
'use strict';
const COUNT=8;
const sources=Object.freeze({lfo1:'Dream Wave LFO 1',lfo2:'Genesis LFO 2',ampEnv:'Amp Envelope (0–1)',filterEnv:'Filter Envelope (0–1)',matrixX:'Dream Matrix X (±1)',matrixY:'Dream Matrix Y (±1)',matrixZ:'Dream Matrix Z (±1)'});
const destinations=Object.freeze({cutoff:'Filter Cutoff (octaves)',hsRatio:'Sync Ratio',pmDepth:'Phase Depth',xfmAB:'Cross-FM A → B',xfmBA:'Cross-FM B → A',rfDrive:'Filter Drive',rfCharacter:'Filter Character',rfFeedback:'Filter Feedback',rfMix:'Filter Mix',oscPitchA:"Oscillator A Pitch (cents)",oscPitchB:"Oscillator B Pitch (cents)",subPitch:"Sub Oscillator Pitch (cents)",sfPosition:"Wavetable Position",sfTravel:"Wavetable Travel Depth",sfRate:"Wavetable Travel Speed (Hz)",sfBrightness:"Wavetable Brightness",sfEdge:"Wavetable Harmonic Edge",spectralLevel:"Spectral Level (relative)",spectralPan:"Spectral Pan",filterQ:"Filter Resonance (Q)",voicePan:"Voice Pan",ringPitch:"Ring Modulator Pitch (octaves)",driveTone:"Drive Tone (octaves)"});
const scales=Object.freeze({cutoff:1200,hsRatio:3.5,pmDepth:3.14,xfmAB:50,xfmBA:50,rfDrive:.5,rfCharacter:1,rfFeedback:1,rfMix:.5,oscPitchA:100,oscPitchB:100,subPitch:100,sfPosition:0.5,sfTravel:0.5,sfRate:1,sfBrightness:0.5,sfEdge:0.5,spectralLevel:0.5,spectralPan:0.5,filterQ:2,voicePan:0.5,ringPitch:1200,driveTone:1200});
const pairTargets=Object.freeze({hsRatio:['syncEnabled','ratio'],pmDepth:['pmEnabled','phaseDepth'],xfmAB:['xfmEnabled','xfmAB'],xfmBA:['xfmEnabled','xfmBA']});
const filterTargets=Object.freeze({rfDrive:'drive',rfCharacter:'character',rfFeedback:'feedback',rfMix:'mix'});
const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
function normalize(raw){return Array.from({length:COUNT},(_,i)=>{const r=Array.isArray(raw)&&raw[i]&&typeof raw[i]==='object'?raw[i]:{};const n=typeof r.depth==='number'&&Number.isFinite(r.depth)?r.depth:0;return {enabled:r.enabled===true&&own(sources,r.source)&&own(destinations,r.destination),source:own(sources,r.source)?r.source:'lfo1',destination:own(destinations,r.destination)?r.destination:'cutoff',depth:Math.round(Math.max(-100,Math.min(100,n)))};});}
const sfTargets=Object.freeze({sfPosition:'position',sfTravel:'travel',sfRate:'speed',sfBrightness:'brightness',sfEdge:'edge'});
// Native targets are owned by the sounding voice, not by the editor. Multi-target
// connections share one route gain, so spectral pan moves both panners together.
function targetParams(bundle,id){
 if(!bundle)return [];
 let p;
 if(id==='cutoff')p=bundle.filter?.detune;
 else if(own(pairTargets,id)){const [flag,param]=pairTargets[id];if(bundle.hsPair?.[flag])p=bundle.hsPair[param];}
 else if(own(filterTargets,id)&&bundle.filter?.rfModel)p=bundle.filter.parameters?.get(filterTargets[id]);
 else if(own(sfTargets,id))p=bundle.sfVoice?.node?.parameters?.get(sfTargets[id]);
 else switch(id){
 case 'oscPitchA':p=bundle.oscillatorA?.detune;break;
 case 'oscPitchB':p=bundle.oscillatorB?.detune;break;
 case 'subPitch':p=bundle.nexusTargets?.subPitch;break;
 case 'filterQ':p=bundle.filter?.Q;break;
 case 'voicePan':p=bundle.nexusTargets?.voicePan;break;
 case 'spectralLevel':p=bundle.nexusTargets?.spectralLevel;break;
 case 'spectralPan':return (bundle.nexusTargets?.spectralPan||[]).filter(Boolean);
 case 'ringPitch':p=bundle.nexusTargets?.ringPitch;break;
 case 'driveTone':p=bundle.nexusTargets?.driveTone;break;
 }
 return p?[p]:[];
}
function target(bundle,id){return targetParams(bundle,id)[0]||null;}
function prepareTargets(voice,raw){
 const b=voice.lfoNodes, spectral=voice.spectralVoice;
 if(!spectral||spectral.releasing||b.nexusTargets?.spectralLevel)return;
 if(!normalize(raw).some(r=>r.enabled&&r.depth!==0&&r.destination==='spectralLevel'))return;
 try{const p=spectral.nexusLevelParam?.();if(p)(b.nexusTargets||(b.nexusTargets=Object.create(null))).spectralLevel=p;}
 catch(err){console.warn('Nexus spectral level unavailable',err);}
}
function plan(bundle,raw){const totals=Object.create(null);const rows=normalize(raw).map((r,i)=>{const src=r.source==='lfo1'?bundle?.lfo:r.source==='lfo2'?bundle?.second:bundle?.nexusSources?.[r.source];const params=targetParams(bundle,r.destination),param=params[0];const eligible=r.enabled&&r.depth!==0&&src&&params.length; if(eligible)totals[r.destination]=(totals[r.destination]||0)+Math.abs(r.depth);return {i,source:src,param,params,route:r,eligible:!!eligible};});return rows.map(row=>({...row,gain:row.eligible?scales[row.route.destination]*row.route.depth/Math.max(100,totals[row.route.destination]):0}));}
// 13.1: lazily allocated native constant signals. XYZ is global performance state;
// each allocated voice source is registered only until that voice is disposed.
const axisNames=['matrixX','matrixY','matrixZ'];
const coords=[0,0,0], axisSubscribers=axisNames.map(()=>new Set());
const axisPools=new WeakMap();
function acquireAxis(ctx,i){let pool=axisPools.get(ctx);if(!pool){pool=Array(3).fill(null);axisPools.set(ctx,pool);}let slot=pool[i];if(slot){slot.refs++;return slot.node;}const node=ctx.createConstantSource();node.offset.value=coords[i];try{node.start();}catch(err){try{node.disconnect();}catch(_){}throw err;}pool[i]={node,refs:1};axisSubscribers[i].add(node);return node;}
function releaseAxis(node,i){const pool=axisPools.get(node.context),slot=pool?.[i];if(!slot||slot.node!==node)return;if(--slot.refs>0)return;pool[i]=null;axisSubscribers[i].delete(node);try{node.stop();}catch(_){}try{node.disconnect();}catch(_){}}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function setMatrix(values){if(!Array.isArray(values)||values.length!==3)return;for(let i=0;i<3;i++){if(!Number.isFinite(values[i]))continue;const x=clamp(values[i],0,1)*2-1;if(x===coords[i])continue;coords[i]=x;for(const node of axisSubscribers[i]){try{node.offset.setTargetAtTime(x,node.context.currentTime,.015);}catch(_){}}}}
function envelopeShape(voice,id){if(id==='ampEnv'){const e=voice.dbAmpEnvelope;if(!e||!(e.peak>0))return null;return {onset:e.onset,start:e.start,attack:e.attack,decay:e.decay,initial:e.initial/e.peak,sustain:clamp(e.sustain/e.peak,0,1),exponential:true};}const e=voice.genesisFilterEnv;if(!e?.settings||!Number.isFinite(e.start))return null;const s=e.settings;return {onset:e.start,start:e.start,attack:Math.max(.0001,s.filterEnvAttack),decay:Math.max(.0001,s.filterEnvDecay),initial:0,sustain:clamp(s.filterEnvSustain,0,1),exponential:false,release:s.filterEnvRelease};}
function envelopeAt(e,t){if(t<e.start)return e.initial*clamp((t-e.onset)/Math.max(.000001,e.start-e.onset),0,1);const x=t-e.start;if(x<e.attack)return e.exponential?e.initial*Math.pow(1/e.initial,x/e.attack):e.initial+(1-e.initial)*x/e.attack;if(x<e.attack+e.decay)return 1+(e.sustain-1)*(x-e.attack)/e.decay;return e.sustain;}
function scheduleEnvelope(p,e,now){p.value=0;p.setValueAtTime(envelopeAt(e,now),now);if(now<e.onset)p.setValueAtTime(0,e.onset);if(now<e.start)p.linearRampToValueAtTime(e.initial,e.start);const peak=e.start+e.attack,end=peak+e.decay;if(now<peak){if(e.exponential)p.exponentialRampToValueAtTime(1,peak);else p.linearRampToValueAtTime(1,peak);}if(now<end)p.linearRampToValueAtTime(e.sustain,end);}
function ensureSources(voice,raw,ctx){const bundle=voice.lfoNodes;for(const r of normalize(raw)){if(!r.enabled||!r.depth||!target(bundle,r.destination)||r.source==='lfo1'||r.source==='lfo2'||bundle.nexusSources?.[r.source])continue;const axis=axisNames.indexOf(r.source),shape=axis<0?envelopeShape(voice,r.source):null;if(axis<0&&!shape)continue;let node;try{if(axis>=0)node=acquireAxis(ctx,axis);else{node=ctx.createConstantSource();scheduleEnvelope(node.offset,shape,ctx.currentTime);node.dbNexusEnvelope=shape;node.start();}(bundle.nexusSources||(bundle.nexusSources=Object.create(null)))[r.source]=node;}catch(err){if(node){if(axis>=0)releaseAxis(node,axis);else{try{node.stop();}catch(_){}try{node.disconnect();}catch(_){}}}console.warn('Nexus source unavailable',err);}}}
function releaseValue(r,t){if(t<=r.start)return r.held;if(t>=r.end)return 0;const x=(t-r.start)/(r.end-r.start);return r.held*(1-x);}
function release(voice,now,seconds,shorten=false){for(const [id,node] of Object.entries(voice?.lfoNodes?.nexusSources||{})){const shape=node.dbNexusEnvelope;if(!shape)continue;const held=clamp(node.dbNexusRelease&&now>=node.dbNexusRelease.start?releaseValue(node.dbNexusRelease,now):envelopeAt(shape,now),0,1);const duration=Math.max(.001,shorten?seconds:id==='filterEnv'?Math.min(seconds,Math.max(.001,shape.release)):seconds);const p=node.offset;let anchored=false;if(typeof p.cancelAndHoldAtTime==='function'){try{p.cancelAndHoldAtTime(now);p.setValueAtTime(held,now);anchored=true;}catch(_){}}if(!anchored){p.cancelScheduledValues(now);if(node.dbNexusRelease&&now>node.dbNexusRelease.start&&now<=node.dbNexusRelease.end)p.linearRampToValueAtTime(held,now);else if(now>shape.onset&&now<=shape.start)p.linearRampToValueAtTime(held,now);else if(now>shape.start&&now<=shape.start+shape.attack&&shape.exponential&&held>0)p.exponentialRampToValueAtTime(held,now);else if(now>shape.start&&now<=shape.start+shape.attack+shape.decay)p.linearRampToValueAtTime(held,now);else p.setValueAtTime(held,now);}p.linearRampToValueAtTime(0,now+duration);node.dbNexusRelease={start:now,end:now+duration,held};}}
function detach(slot){if(!slot)return;try{slot.source.disconnect(slot.node);}catch(_){}try{slot.node.disconnect();}catch(_){} }
function apply(voice,raw,ctx,startSource){if(!voice?.lfoNodes||!ctx)return;if(!voice.dbNexusSlots&&(!Array.isArray(raw)||!raw.slice(0,COUNT).some(r=>r?.enabled===true&&r.depth!==0)))return;prepareTargets(voice,raw);ensureSources(voice,raw,ctx);const rows=plan(voice.lfoNodes,raw);if(!voice.dbNexusSlots&&!rows.some(r=>r.eligible))return;const slots=voice.dbNexusSlots||(voice.dbNexusSlots=Array(COUNT).fill(null));const now=ctx.currentTime;for(const row of rows){let slot=slots[row.i];if(!row.eligible){if(slot&&slot.gain!==0){slot.node.gain.setTargetAtTime(0,now,.015);slot.gain=0;}continue;}
 if(slot&&(slot.source!==row.source||slot.params.length!==row.params.length||slot.params.some((p,i)=>p!==row.params[i]))){detach(slot);slots[row.i]=slot=null;}
 if(!slot){let node;try{node=ctx.createGain();node.gain.value=0;row.source.connect(node);for(const param of row.params)node.connect(param);if(row.route.source==='lfo1'||row.route.source==='lfo2')startSource(row.source);slot=slots[row.i]={node,source:row.source,param:row.param,params:row.params,gain:0};}catch(err){if(node){try{row.source.disconnect(node);}catch(_){}try{node.disconnect();}catch(_){}}console.warn('Resonance Nexus route unavailable',err);continue;}}
 if(slot.gain!==row.gain){slot.node.gain.setTargetAtTime(row.gain,now,.015);slot.gain=row.gain;}
 }}
function dispose(voice){for(const slot of voice?.dbNexusSlots||[])detach(slot);if(voice){delete voice.dbNexusSlots;for(const [id,node] of Object.entries(voice.lfoNodes?.nexusSources||{})){const i=axisNames.indexOf(id);if(i>=0)releaseAxis(node,i);else{try{node.stop();}catch(_){}try{node.disconnect();}catch(_){}}}if(voice.lfoNodes)delete voice.lfoNodes.nexusSources;}}
const api=Object.freeze({COUNT,sources,destinations,scales,normalize,target,targetParams,plan,apply,dispose,setMatrix,release,envelopeShape,envelopeAt});root.dbNexusRoutes=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
