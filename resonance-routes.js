/* Dream Binder 13.0.0 — Resonance Nexus routing core.
 * Native AudioParam summing; no oscillator, timer or worklet allocation.
 * All amplitudes are signed percentages of a per-destination excursion budget.
 */
(function(root){
'use strict';
const COUNT=8;
const sources=Object.freeze({lfo1:'Dream Wave LFO 1',lfo2:'Genesis LFO 2'});
const destinations=Object.freeze({cutoff:'Filter Cutoff (octaves)',hsRatio:'Sync Ratio',pmDepth:'Phase Depth',xfmAB:'Cross-FM A → B',xfmBA:'Cross-FM B → A',rfDrive:'Filter Drive',rfCharacter:'Filter Character',rfFeedback:'Filter Feedback',rfMix:'Filter Mix'});
const scales=Object.freeze({cutoff:1200,hsRatio:3.5,pmDepth:3.14,xfmAB:50,xfmBA:50,rfDrive:.5,rfCharacter:1,rfFeedback:1,rfMix:.5});
const pairTargets=Object.freeze({hsRatio:['syncEnabled','ratio'],pmDepth:['pmEnabled','phaseDepth'],xfmAB:['xfmEnabled','xfmAB'],xfmBA:['xfmEnabled','xfmBA']});
const filterTargets=Object.freeze({rfDrive:'drive',rfCharacter:'character',rfFeedback:'feedback',rfMix:'mix'});
const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
function normalize(raw){return Array.from({length:COUNT},(_,i)=>{const r=Array.isArray(raw)&&raw[i]&&typeof raw[i]==='object'?raw[i]:{};const n=typeof r.depth==='number'&&Number.isFinite(r.depth)?r.depth:0;return {enabled:r.enabled===true&&own(sources,r.source)&&own(destinations,r.destination),source:own(sources,r.source)?r.source:'lfo1',destination:own(destinations,r.destination)?r.destination:'cutoff',depth:Math.round(Math.max(-100,Math.min(100,n)))};});}
function target(bundle,id){if(!bundle)return null;if(id==='cutoff')return bundle.filter?.detune||null;if(own(pairTargets,id)){const [flag,param]=pairTargets[id];return bundle.hsPair?.[flag]?bundle.hsPair[param]||null:null;}if(own(filterTargets,id)&&bundle.filter?.rfModel)return bundle.filter.parameters?.get(filterTargets[id])||null;return null;}
function plan(bundle,raw){const totals=Object.create(null);const rows=normalize(raw).map((r,i)=>{const src=r.source==='lfo1'?bundle?.lfo:bundle?.second;const param=target(bundle,r.destination);const eligible=r.enabled&&r.depth!==0&&src&&param; if(eligible)totals[r.destination]=(totals[r.destination]||0)+Math.abs(r.depth);return {i,source:src,param,route:r,eligible:!!eligible};});return rows.map(row=>({...row,gain:row.eligible?scales[row.route.destination]*row.route.depth/Math.max(100,totals[row.route.destination]):0}));}
function detach(slot){if(!slot)return;try{slot.source.disconnect(slot.node);}catch(_){}try{slot.node.disconnect();}catch(_){} }
function apply(voice,raw,ctx,startSource){if(!voice?.lfoNodes||!ctx)return;if(!voice.dbNexusSlots&&(!Array.isArray(raw)||!raw.slice(0,COUNT).some(r=>r?.enabled===true&&r.depth!==0)))return;const rows=plan(voice.lfoNodes,raw);if(!voice.dbNexusSlots&&!rows.some(r=>r.eligible))return;const slots=voice.dbNexusSlots||(voice.dbNexusSlots=Array(COUNT).fill(null));const now=ctx.currentTime;for(const row of rows){let slot=slots[row.i];if(!row.eligible){if(slot&&slot.gain!==0){slot.node.gain.setTargetAtTime(0,now,.015);slot.gain=0;}continue;}
 if(slot&&(slot.source!==row.source||slot.param!==row.param)){detach(slot);slots[row.i]=slot=null;}
 if(!slot){let node;try{node=ctx.createGain();node.gain.value=0;row.source.connect(node);node.connect(row.param);startSource(row.source);slot=slots[row.i]={node,source:row.source,param:row.param,gain:0};}catch(err){if(node){try{row.source.disconnect(node);}catch(_){}try{node.disconnect();}catch(_){}}console.warn('Resonance Nexus route unavailable',err);continue;}}
 if(slot.gain!==row.gain){slot.node.gain.setTargetAtTime(row.gain,now,.015);slot.gain=row.gain;}
 }}
function dispose(voice){for(const slot of voice?.dbNexusSlots||[])detach(slot);if(voice)delete voice.dbNexusSlots;}
const api=Object.freeze({COUNT,sources,destinations,scales,normalize,target,plan,apply,dispose});root.dbNexusRoutes=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
