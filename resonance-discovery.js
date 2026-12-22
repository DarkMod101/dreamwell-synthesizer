/* Dream Binder 13.5.3 — Resonance Discovery. Pure generator + UI adapter.
   Group-wise recombination of authored factory voicings, not a DSP engine. */
(function(root){'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
const groups=[
 ['core','Core oscillators & tuning','waveform waveformB origin subWaveform subLevel oscBLevel oscAOctave oscASemitone oscAFine oscBOctave oscBSemitone oscBDetune voiceSpread genesisMode genesisWidth glideEnabled glideTime'],
 ['advanced','Advanced oscillator modulation','hsEnabled hsRatio pmEnabled pmDepth xfmEnabled xfmAB xfmBA'],
 ['analog','Analog Genesis','agEnabled agDrift agVariation agPulseWidth agPwmDepth agPwmRate agFilter agSaturation'],
 ['wavetable','Sonic Foundations','sfEnabled sfTable sfPosition sfTravel sfRate sfBlend sfBrightness sfEdge sfEnvPosition sfEnvBrightness sfEnvEdge'],
 ['spectral','Spectral Synthesis','spectralEnabled spectralQuality spectralLevel spectralMorph spectralDensity spectralTilt spectralStretch spectralBlur spectralFreeze spectralShift spectralDispersion spectralMotion spectralChaos spectralFocus spectralStereo'],
 ['filter','Resonant filters','filterType cutoff resonance rfModel rfDrive rfCharacter rfFeedback rfMix filterKeyTrack'],
 ['fusion','Wave Fusion & Morph','waveFusion waveFusionCurve dreamMorphMotion'],
 ['fm','FM & Polynomial Rings','fmAmount fmRatio fmAttack fmDecay fmSustain fmRelease polynomialRingEnabled polynomialRingAmount polynomialRingDegree polynomialRingCharacter krullDimension'],
 ['fields','Coherence & Decoherence','coherence decoherence beatTrackingMode beatRate beatTempo beatDivision'],
 ['textures','Living Textures','noiseType noiseAmount dbTextureMode dbTextureDepth dbTextureSmooth'],
 ['presence','Presence & Deep Dream Orbit','presence drift stereoWidth deepDreamOrbit'],
 ['industrial','Industrial DSP','dbPitchEnvEnabled dbPitchEnvAmount dbPitchEnvAttack dbPitchEnvDecay dbPitchEnvCurve dbRingEnabled dbRingFrequency dbRingDepth dbRingMode dbDriveEnabled dbDriveAmount dbDriveMix dbDriveTone dbDriveCharacter dbSHEnabled dbSHRate dbSHDepth dbSHDestination dbGateEnabled dbGateBpm dbGateDivision dbGateDepth dbGateDuty'],
 ['envelopes','Envelopes & LFOs','attack decay sustain release filterEnvAmount filterEnvAttack filterEnvDecay filterEnvSustain filterEnvRelease lfoRate lfoAmount lfoDestination gLfo1Wave gLfo1Sync gLfo2Wave gLfo2Sync gLfo2Rate gLfo2Amount gLfo2Dest'],
 ['arp','Arpeggiator (Single only)','arpEnabled arpRate arpMode arpGate arpTempo dreamWalkerPattern',true],
 ['hd','Harmonic Destruction (Single only)','harmonicDestruction',true],
 ['fx','Atmospheric / global FX (Single only)','reverbMix reverbDecay delayMix delayFeedback genesisModFx genesisFx',true]
].map(([id,label,keys,single=false])=>({id,label,keys:keys.split(' '),single}));
const fields=new Set(groups.flatMap(g=>g.keys));
const deps={hsRatio:'advanced',pmDepth:'advanced',xfmAB:'advanced',xfmBA:'advanced',rfDrive:'filter',rfCharacter:'filter',rfFeedback:'filter',rfMix:'filter',subPitch:'core',oscPitchB:'core',sfPosition:'wavetable',sfTravel:'wavetable',sfRate:'wavetable',sfBrightness:'wavetable',sfEdge:'wavetable',spectralLevel:'spectral',spectralPan:'spectral',ringPitch:'industrial',driveTone:'industrial'};
const flags={advanced:['hsEnabled','pmEnabled','xfmEnabled'],analog:['agEnabled'],wavetable:['sfEnabled'],spectral:['spectralEnabled'],industrial:['dbPitchEnvEnabled','dbRingEnabled','dbDriveEnabled','dbSHEnabled','dbGateEnabled'],fm:['polynomialRingEnabled']};
const active=(s,g)=>flags[g]?.some(k=>s[k]===true)||(g==='fm'&&s.fmAmount>0);
function compatible(s,d){if(d==='hsRatio')return s.hsEnabled===true;if(d==='pmDepth')return s.pmEnabled===true;if(d==='xfmAB'||d==='xfmBA')return s.xfmEnabled===true;if(d.startsWith('rf'))return s.rfModel!=='legacy'&&!!s.rfModel;if(d.startsWith('sf'))return s.sfEnabled===true&&s.sfBlend>0;if(d.startsWith('spectral'))return s.spectralEnabled===true&&s.spectralLevel>0;if(d==='ringPitch')return s.dbRingEnabled===true&&s.dbRingDepth>0;if(d==='driveTone')return s.dbDriveEnabled===true&&s.dbDriveMix>0&&s.dbDriveAmount>0;if(d==='subPitch')return s.subLevel>0;if(d==='oscPitchB')return s.oscBLevel>0;return true;}
function protect(s,locks,routeLocks,api){return new Set([...locks,...api.normalize(s.nexusRoutes).flatMap((r,i)=>routeLocks.includes(i)&&r.enabled&&deps[r.destination]?[deps[r.destination]]:[])]);}
const configs={musical:{depth:35,groups:4},evolving:{depth:60,groups:7},experimental:{depth:100,groups:15}};
// Route density is independent of modulation character and resource profile.
// Missing / invalid settings use full utilization; Random samples per leaf.
function routeCount(value,count,rng){
 if(value==='random')return Math.max(1,Math.min(count,1+Math.floor(rng()*count)));
 const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=count?n:count;
}
const caps={light:1,balanced:2,wide:4};
// Relative resource heuristic, not a measured CPU budget. Count expensive families.
const costly=['advanced','analog','wavetable','spectral','industrial','fm'];
const cost=s=>costly.reduce((n,g)=>n+(active(s,g)?1:0),0);
function pick(a,rng){return a[Math.min(a.length-1,Math.floor(rng()*a.length))];}
function shuffle(a,rng){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function assign(out,from,g){for(const k of g.keys)if(Object.hasOwn(from,k)&&from[k]!==undefined)out[k]=copy(from[k]);}
function generation(base,donors,opts,api,rng=Math.random){const out=copy(base), cfg=configs[opts.character]||configs.musical, limit=caps[opts.profile]??2;const locked=protect(base,opts.locks,opts.routeLocks,api);const allowed=new Set(opts.allowed);const engines=opts.scope!=='routes',routes=opts.scope!=='engines';
 if(engines){const candidates=shuffle(groups.filter(g=>allowed.has(g.id)&&!locked.has(g.id)&&(!g.single||opts.single)),rng);const chosen=candidates.slice(0,cfg.groups);
  // Release budget in selected optional families before choosing new combinations.
  for(const g of chosen){if(!costly.includes(g.id))continue;for(const k of flags[g.id]||[])out[k]=false;if(g.id==='fm')out.fmAmount=0;}
  for(const g of chosen){if(g.id==='hd'){const old=base.harmonicDestruction||{};out.harmonicDestruction={...old,enabled:true,mode:pick(['saturate','asymmetric','fold','hybrid'],rng),drive:Math.round(20+rng()*45),destruction:Math.round(20+rng()*50),asymmetry:Math.round(rng()*55),dynamics:Math.round(40+rng()*50),protect:Math.round((100+rng()*200)/10)*10,tone:Math.round((3500+rng()*6500)/100)*100,mix:Math.round(25+rng()*45),output:Math.min(0,Number(old.output)||0)};continue;}let pool=donors.filter(d=>g.keys.every(k=>d[k]!==undefined));if(!pool.length)continue;
   if(costly.includes(g.id)){const on=cost(out)<limit&&rng()<.8;const preferred=pool.filter(d=>!!active(d,g.id)===on);if(preferred.length)pool=preferred;else if(!on)continue;}
   const donor=pick(pool,rng),trial=copy(out);assign(trial,donor,g);
   if(g.id==='spectral')trial.spectralQuality='eco';
   if(g.id==='core'&&opts.profile!=='wide')trial.voiceSpread=Math.min(25,trial.voiceSpread);
   if(g.id==='filter'&&opts.character==='musical')trial.resonance=Math.min(5,trial.resonance);
   if(g.id==='fx'){trial.delayFeedback=Math.min(.45,trial.delayFeedback);trial.reverbDecay=Math.min(5,trial.reverbDecay);}
   if(cost(trial)<=Math.max(limit,cost(out)))assign(out,trial,g);
  }
 }
 if(routes){const old=api.normalize(base.nexusRoutes),dest=Object.keys(api.destinations).filter(d=>d!=='delayTime'&&compatible(out,d)&&!((opts.character==='musical')&&['ringPitch','driveTone','xfmAB','xfmBA'].includes(d)));const sources=Object.keys(api.sources).filter(s=>opts.character!=='musical'||!s.startsWith('matrix'));let left=Math.max(0,routeCount(opts.routeCount,old.length,rng)-old.filter((r,i)=>opts.routeLocks.includes(i)&&r.enabled).length);const used=new Set(old.filter((r,i)=>opts.routeLocks.includes(i)&&r.enabled).map(r=>r.source+'|'+r.destination));out.nexusRoutes=old.map((r,i)=>{if(opts.routeLocks.includes(i))return r;if(!left||!dest.length)return {...r,enabled:false};let pairs=dest.flatMap(d=>sources.map(s=>[s,d])).filter(([s,d])=>!used.has(s+'|'+d));if(!pairs.length)return {...r,enabled:false};const [source,destination]=pick(pairs,rng);used.add(source+'|'+destination);left--;return {enabled:true,source,destination,depth:(rng()<.35?-1:1)*(8+Math.floor(rng()*(cfg.depth-7)))};});}
 return out;
}
function recall(base,snapshot,opts,api){const out=copy(base),locked=protect(base,opts.locks,opts.routeLocks,api);if(snapshot.scope!=='routes'){for(const g of groups)if(opts.allowed.includes(g.id)&&!locked.has(g.id)&&(!g.single||opts.single))assign(out,snapshot.settings,g);const limit=Math.max(caps[opts.profile]??2,cost(base),cost(snapshot.settings));for(const g of groups.slice().reverse())if(cost(out)>limit&&costly.includes(g.id)&&!locked.has(g.id)&&!active(base,g.id)&&active(out,g.id))assign(out,base,g);}if(snapshot.scope!=='engines'){const old=api.normalize(base.nexusRoutes),past=api.normalize(snapshot.settings.nexusRoutes);out.nexusRoutes=old.map((r,i)=>opts.routeLocks.includes(i)?r:(past[i].enabled&&compatible(snapshot.settings,past[i].destination)&&!compatible(out,past[i].destination)?{...past[i],enabled:false}:past[i]));}return out;}
function overrides(s){const out={};for(const k of fields)if(s&&Object.hasOwn(s,k)&&s[k]!==undefined)out[k]=copy(s[k]);return out;}
const api={groups,fields,compatible,cost,generation,recall,overrides,copy};root.dbDiscoveryCore=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);

// UI adapter runs after the original app script. No new continuous timers.
(function(){'use strict';
const core=globalThis.dbDiscoveryCore, api=globalThis.dbNexusRoutes;
const $=id=>document.getElementById(id);
const state=new WeakMap();let singleKey={},internal=false,initialized=false;
const fresh=()=>({locks:[],routeLocks:[],previous:null,current:null});
function record(key,index){let map=state.get(key);if(!map){map=new Map();state.set(key,map);}if(!map.has(index))map.set(index,fresh());return map.get(index);}
function targets(){if(!dbBindingReady||dbGetMode()==='off')return currentResonanceSource==='synth'?[{single:true,record:record(singleKey,0),settings:getCurrentPresetSettings()}]:[];
 return dbNexusTargets().map(l=>({...l,single:false,record:record(dbNexusSideBank(l.side),l.index),settings:dbReleaseCompletePatch(dbNexusLeafPatch(dbBindingEditablePatch(l.patch,l.side),l.side,l.index).settings,'synth')}));}
function resetSingle(){if(!internal)singleKey={};}
function paint(){const panel=$('dbDiscovery');if(!panel||!initialized)return;const ts=targets(),first=ts[0],rs=first?.record;const scope=$('dbDiscoveryScope').value;
 $('dbDiscoveryRouteCount').disabled=!first||scope==='engines';
 for(const el of panel.querySelectorAll('[data-discovery-group]')){const g=core.groups.find(x=>x.id===el.dataset.discoveryGroup);const button=el.querySelector('button');const input=el.querySelector('input');const all=g.id==='hd'?!!globalThis.dbHarmonicDestruction?.isLocked():ts.length>0&&ts.every(t=>t.record.locks.includes(g.id));const some=g.id==='hd'?all:ts.some(t=>t.record.locks.includes(g.id));button.textContent=all?'LOCKED':some?'MIXED':'LOCK';button.setAttribute('aria-pressed',String(all));button.disabled=!first||(!first.single&&g.single);input.disabled=!first||(!first.single&&g.single)||scope==='routes';}
 for(const el of document.querySelectorAll('[data-discovery-route-lock]')){const i=Number(el.dataset.discoveryRouteLock),all=ts.length>0&&ts.every(t=>t.record.routeLocks.includes(i)),some=ts.some(t=>t.record.routeLocks.includes(i));el.textContent=all?'🔒':some?'◐':'🔓';el.title=all?'Unlock route':some?'Mixed locks — lock all selected':'Lock route';el.setAttribute('aria-label',`Route ${i+1}: ${el.title}`);el.setAttribute('aria-pressed',String(all));el.disabled=!first;}
 $('dbDiscoveryRandom').disabled=!first;$('dbDiscoveryPrevious').disabled=!first||!ts.some(t=>t.record.previous);$('dbDiscoveryCurrent').disabled=!first||!ts.some(t=>t.record.current);
 $('dbDiscoveryTarget').textContent=first?(first.single?'SINGLE SYNTH':`${ts.length} SYNTH LEAF${ts.length===1?'':'S'} · Nexus target selector`):'NO SYNTH TARGET · Piano / Choir unchanged';
}
function status(text){$('dbDiscoveryStatus').textContent=text;}
function options(t,scope){return {scope,character:$('dbDiscoveryCharacter').value,profile:$('dbDiscoveryProfile').value,routeCount:$('dbDiscoveryRouteCount').value,allowed:[...document.querySelectorAll('[data-discovery-allow]:checked')].map(e=>e.value),single:t.single,locks:[...t.record.locks,...(globalThis.dbHarmonicDestruction?.isLocked()?['hd']:[])],routeLocks:t.record.routeLocks};}
function donors(){const out=[];for(const bank of Object.values(presetBanks))for(const p of Object.values(bank)){if(p?.settings&&(p.engine||p.settings.engine||'synth')==='synth')out.push({...dbReleaseCompletePatch(p.settings,'synth'),dreamWalkerPattern:dbWalkerNormalize(p.settings.dreamWalkerPattern)});}return out;}
function isHeld(){return dbGetMode()==='off'?activeNotes.size>0||arpHeldNotes.size>0:dbHeldLayers.size>0;}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function act(op){try{const ts=targets(),scope=$('dbDiscoveryScope').value;if(!ts.length)return;const pool=op==='random'&&scope!=='routes'?donors():[];
 const plans=[];for(const t of ts){const r=t.record,snap=r[op];if(op!=='random'&&!snap)continue;const useScope=op==='random'?scope:snap.scope;const opts=options(t,useScope);const before=t.settings;const next=op==='random'?core.generation(before,pool,opts,api):core.recall(before,snap,opts,api);const patch=Object.fromEntries(Object.entries(core.overrides(next)).filter(([k,v])=>!same(v,before[k])));const routeChanged=!same(api.normalize(before.nexusRoutes),api.normalize(next.nexusRoutes));plans.push({t,before,next,patch,routeChanged,scope:useScope});}
 if(!plans.length)return;const structural=plans.some(p=>Object.keys(p.patch).length);if(structural&&isHeld()){status('Release all held / latched notes before changing engines. Routes Only works live.');return;}
 // Calculate every leaf before committing any, and never mutate a factory snapshot.
 for(const p of plans){const {t,before,next,patch,routeChanged}=p;if(t.single){if(Object.keys(patch).length){internal=true;try{applyPresetSettings({...before,...patch,nexusRoutes:api.normalize(next.nexusRoutes),engine:'synth'});selectedUserPresetName=null;dbLoadedSound('Resonance Discovery','Generated Synth','Save as a named preset');}finally{internal=false;}}else if(routeChanged){dbNexusRouteState=api.normalize(next.nexusRoutes);dbNexusApplyHeld();}}else{const bank=dbNexusSideBank(t.side);bank.discovery||(bank.discovery={});bank.discovery[t.index]={...(bank.discovery[t.index]||{}),...patch};if(routeChanged)bank.leaves[t.index]=api.normalize(next.nexusRoutes);}}
 if(!ts[0].single){if(!structural)dbNexusApplyHeld(ts);else dbBindingEditorLoad();dbStoreBinding();dbRefreshLoadedSound();}
 if(op==='random'){const actual=new Map(targets().map(t=>[t.record,t.settings]));for(const p of plans){p.t.record.previous={scope:p.scope,settings:core.copy(p.before)};p.t.record.current={scope:p.scope,settings:core.copy(actual.get(p.t.record)||p.next)};}}
 dbNexusPaint();paint();
 const counts=plans.map(p=>api.normalize(p.next.nexusRoutes).filter(r=>r.enabled&&r.depth!==0).length);
 const lo=Math.min(...counts),hi=Math.max(...counts),density=lo===hi?`${lo} / ${api.COUNT}`:`${lo}–${hi} / ${api.COUNT}`;
 status(`${op==='random'?'GENERATED':op==='previous'?'PREVIOUS RECALLED':'CURRENT RECALLED'} · ${plans.length} target${plans.length===1?'':'s'} · ${density} configured routes per target · locks preserved${structural?' · play fresh notes':''}. Save the sound to keep it.`);
 }catch(e){console.error('Resonance Discovery',e);status('Could not complete generation. Check the console.');}}
function init(){const el=$('dbDiscovery');if(!el)return;const wrap=$('dbDiscoveryGroups');for(const g of core.groups){const row=document.createElement('div');row.dataset.discoveryGroup=g.id;const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=g.id!=='hd';check.value=g.id;check.dataset.discoveryAllow='';label.append(check,document.createTextNode(g.label));const b=document.createElement('button');b.type='button';b.textContent='LOCK';b.addEventListener('click',()=>{if(g.id==='hd'&&globalThis.dbHarmonicDestruction){globalThis.dbHarmonicDestruction.setLock(!globalThis.dbHarmonicDestruction.isLocked());paint();return;}const ts=targets(),all=ts.length&&ts.every(t=>t.record.locks.includes(g.id));for(const t of ts)t.record.locks=all?t.record.locks.filter(x=>x!==g.id):[...new Set([...t.record.locks,g.id])];paint();});row.append(label,b);wrap.append(row);}
 for(const row of document.querySelectorAll('[data-nexus-route]')){const i=Number(row.dataset.nexusRoute),b=document.createElement('button');b.type='button';b.dataset.discoveryRouteLock=String(i);b.addEventListener('click',()=>{const ts=targets(),all=ts.length&&ts.every(t=>t.record.routeLocks.includes(i));for(const t of ts)t.record.routeLocks=all?t.record.routeLocks.filter(x=>x!==i):[...new Set([...t.record.routeLocks,i])];paint();});row.querySelector('header').append(b);}
 for(const [id,op] of [['dbDiscoveryRandom','random'],['dbDiscoveryPrevious','previous'],['dbDiscoveryCurrent','current']])$(id).addEventListener('click',()=>act(op));
 $('dbDiscoveryScope').addEventListener('change',paint);$('dbDiscoveryLockAll').addEventListener('click',()=>{const ts=targets(),all=ts.length&&ts.every(t=>t.record.routeLocks.length===api.COUNT);for(const t of ts)t.record.routeLocks=all?[]:Array.from({length:api.COUNT},(_,i)=>i);paint();});el.addEventListener('toggle',paint);initialized=true;paint();}
 globalThis.dbDiscoveryUI={paint,resetSingle};document.addEventListener('DOMContentLoaded',init);
})();
