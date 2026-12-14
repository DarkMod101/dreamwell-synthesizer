/* Dream Binder 15.7.3 — Living Interface IV. Read-only state observer. */
(()=>{
'use strict';
const shell=document.getElementById('dbInstrumentShell');
const label=shell?.querySelector('.db-live-status');
const dot=shell?.querySelector('.db-live-dot');
if(!shell||!label||!dot)return;
// Each of these switches controls one explicitly named module. Do not infer
// bypass for composite modules, knobs at zero, or individual Binding leaves.
const switchIds=['agEnabled','spectralEnabled','dbPitchEnvEnabled','dbDriveEnabled','polynomialRingEnabled','dbRingEnabled','dbGateEnabled','dbSHEnabled'];
const modules=switchIds.flatMap(id=>{
 const input=document.getElementById(id),panel=input?.closest('details.db-renaissance'),summary=panel?.querySelector('summary');
 if(!input||!panel||!summary)return [];
 const indicator=document.createElement('span');indicator.className='db-living-module-led';indicator.setAttribute('aria-hidden','true');
 summary.append(indicator);panel.classList.add('db-living-switchable');
 return [{input,panel,indicator}];
});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let timer=0,pageLive=true,previous='',failed=false;
function quality(){const q=document.getElementById('dbVisualQuality')?.value;return ['eco','balanced','cinematic'].includes(q)?q:'balanced';}
function read(){
 // Same voice accounting as the existing spectrum, no new analysis taps.
 const running=typeof audioContext!=='undefined'&&audioContext?.state==='running';
 const mode=typeof dbGetMode==='function'?dbGetMode():'off';
 const arp=typeof dreamArpEnabled!=='undefined'&&dreamArpEnabled;
 const clock=typeof arpTimer!=='undefined'&&Boolean(arpTimer);
 const armed=arp&&(mode==='off'||(typeof dwBindingInput==='function'&&dwBindingInput()));
 const voices=running&&Boolean((typeof activeNotes!=='undefined'&&activeNotes.size)||(typeof activePianoNodes!=='undefined'&&activePianoNodes.length)||(typeof activeChoirNodes!=='undefined'&&activeChoirNodes.length)||(typeof dbHeldLayers!=='undefined'&&dbHeldLayers.size));
 const state=running&&clock?'sequence':voices?'playing':armed?'armed':'ready';
 const prefix=mode==='layer'?'BIND':mode==='split'?'SPLIT':'STUDIO';
 return {state,caption:`${prefix} / ${{sequence:'SEQ',playing:'PLAY',armed:'ARMED',ready:'READY'}[state]}`};
}
// 15.7.1 — state-driven accents on existing performance controls.
const get=id=>document.getElementById(id);
const liveControls=Object.fromEntries(['dbPerfLatch','dbPerfArp','dbOpenMIDI','dbBindingToggle','dbPerfToggle','dbWalkerStatus'].map(id=>[id,get(id)]));
const sourceCards=['A','B'].map(side=>[side,get('dbLayer'+side)?.closest('.db-binding-layer')]);
function mark(el,state,description){
 if(!el)return;
 if(el.dataset.livingSignal!==state)el.dataset.livingSignal=state;
 if(description&&el.title!==description)el.title=description;
}
function performancePaint(){
 const mode=typeof dbGetMode==='function'?dbGetMode():'off';
 const binding=mode==='layer'||mode==='split';
 const latch=typeof arpLatchEnabled!=='undefined'&&arpLatchEnabled;
 const arp=typeof dreamArpEnabled!=='undefined'&&dreamArpEnabled;
 const eligible=!binding||(typeof dwBindingInput==='function'&&dwBindingInput());
 const clock=typeof arpTimer!=='undefined'&&Boolean(arpTimer)&&eligible;
 const rhythm=clock?'sequence':arp?(eligible?'armed':'blocked'):'off';
 const m=typeof midiState!=='undefined'?midiState:null;
 const midiReady=Boolean(m?.enabled&&!m.closing);
 const midiConnected=midiReady&&Boolean(m?.ports?.size);
 const midi=midiConnected?(m.pressed?.size||m.deferred?.size||m.sustain?.size?'playing':'connected'):midiReady?'waiting':'off';
 mark(liveControls.dbPerfLatch,latch?'latch':'off');
 mark(liveControls.dbPerfArp,rhythm);
 mark(liveControls.dbPerfToggle,rhythm==='sequence'?'sequence':rhythm==='armed'?'armed':'off');
 mark(liveControls.dbWalkerStatus,rhythm);
 mark(liveControls.dbBindingToggle,binding?'binding':'off');
 mark(liveControls.dbOpenMIDI,midi,({off:'MIDI disabled',waiting:'MIDI enabled — no selected connected input',connected:'MIDI input connected',playing:'MIDI input held or sustain active'})[midi]);
 const edit=get('dbBindingEditTarget');
 const target=binding&&edit?edit.value:null;
 for(const [side,card] of sourceCards){
  if(!card)continue;
  const next=target==='both'||target===side?'selected':'off';
  if(card.dataset.livingEdit!==next)card.dataset.livingEdit=next;
 }
}
// 15.7.2 — Nexus route configuration feedback. Read the existing editor,
// not the audio monitor. Mixed leaves remain mixed, never inferred from one leaf.
const nexusPanel=get('dbNexusRoutesPanel');
const nexusFields=get('dbNexusRouteFields');
const nexusRows=[...(nexusFields?.querySelectorAll('[data-nexus-route]')||[])].map(row=>{
 const enabled=row.querySelector('[data-nexus-field="enabled"]');
 const depth=row.querySelector('[data-nexus-field="depth"]');
 const mixed=row.querySelector('[data-nexus-mixed]');
 const header=row.querySelector('header');
 if(!enabled||!depth||!mixed||!header)return null;
 const signal=document.createElement('div');signal.className='db-living-route-caption';
 header.after(signal);
 return {row,enabled,depth,mixed,signal};
}).filter(Boolean);
let nexusOverview=null;
if(nexusFields&&nexusRows.length){
 nexusOverview=document.createElement('div');nexusOverview.className='db-living-nexus-overview';
 const heading=document.createElement('strong');heading.textContent='ROUTE CONFIGURATION';
 const count=document.createElement('span');count.className='db-living-nexus-count';
 const note=document.createElement('small');note.textContent='Depth polarity, not live signal direction. MIXED means selected Synth leaves differ.';
 nexusOverview.append(heading,count,note);nexusFields.before(nexusOverview);
}
function nexusPaint(){
 if(!nexusPanel?.open||!nexusOverview)return;
 const mode=typeof dbGetMode==='function'?dbGetMode():'off';
 const unavailable=nexusFields.disabled||(mode==='off'&&typeof currentEngine!=='undefined'&&currentEngine!=='synth');
 const counts={positive:0,negative:0,zero:0,bypassed:0,mixed:0,unavailable:0};
 for(const {row,enabled,depth,mixed,signal} of nexusRows){
  const value=Number(depth.value);
  const state=unavailable?'unavailable':!mixed.hidden?'mixed':!enabled.checked?'bypassed':value>0?'positive':value<0?'negative':'zero';
  counts[state]++;
  if(row.dataset.livingRoute!==state)row.dataset.livingRoute=state;
  const caption=({positive:'POSITIVE DEPTH',negative:'INVERTED DEPTH',zero:'ARMED · ZERO DEPTH',bypassed:'BYPASSED',mixed:'MIXED · MULTIPLE SETTINGS',unavailable:'NO SYNTH TARGET'})[state];
  if(signal.textContent!==caption)signal.textContent=caption;
 }
 const summary=unavailable?'SYNTH TARGET REQUIRED':`${counts.positive+counts.negative} CONFIGURED · ${counts.zero} ZERO · ${counts.bypassed} BYPASSED · ${counts.mixed} MIXED`;
 const count=nexusOverview.querySelector('.db-living-nexus-count');
 if(count.textContent!==summary)count.textContent=summary;
}
// 15.7.3 — Binding readiness. Metadata only; never flatten, clone, save,
// recall or change a source. Cache library lookups between user actions.
const bindingStudio=get('dbBindingStudio');
const bindingLimit=get('dbEvolutionLimit');
const readinessRows=['A','B'].map(side=>{
 const select=get('dbLayer'+side),anchor=get('dbBrefInfo'+side)?.parentElement;
 if(!select||!anchor)return null;
 const info=document.createElement('small');info.className='db-living-source-meta';
 anchor.after(info);return {side,select,info};
}).filter(Boolean);
let readiness=null,readinessDirty=true,readinessKey='',readinessCache=null,readinessSignature='';
if(bindingStudio&&bindingLimit&&readinessRows.length===2){
 readiness=document.createElement('div');readiness.className='db-living-binding-ready';
 const heading=document.createElement('strong');heading.textContent='EVOLUTION READINESS';
 for(const name of ['budget','sequence','save']){const line=document.createElement('small');line.dataset.readinessLine=name;readiness.append(line);}
 readiness.prepend(heading);bindingLimit.after(readiness);
}
function sourceMeta(patch){
 if(!patch)return null;
 const evo=patch.engine==='evolution',leaves=evo?patch.evolution?.leaves:null;
 if(evo&&(!Array.isArray(leaves)||!leaves.length))return null;
 const engines=evo?leaves.map(l=>l?.patch?.engine):[patch.engine];
 if(engines.some(e=>!e))return null;
 const raw=evo?patch.evolution?.dreamWalkerSequence:patch.settings;
 const pattern=raw?.arpMode==='pattern'&&raw.dreamWalkerPattern;
 return {count:engines.length,depth:evo?(Number(patch.evolution.depth)||1):0,
  synthOnly:engines.every(e=>e==='synth'),engines:[...new Set(engines)].map(e=>String(e).toUpperCase()).join(' + '),
  pattern:pattern?{length:Number(raw.dreamWalkerPattern.length)===32?32:16,tempo:Math.max(40,Math.min(220,Number(raw.arpTempo)||100))}:null};
}
function readinessLine(name,text,state){
 const el=readiness.querySelector(`[data-readiness-line="${name}"]`);
 if(el.textContent!==text)el.textContent=text;
 if(el.dataset.readinessState!==state)el.dataset.readinessState=state;
}
function bindingReadinessPaint(){
 if(!readiness||bindingStudio.closest('[hidden]')||typeof dbSettingsForLayer!=='function'||typeof dbGetMode!=='function'||typeof dbEvolutionMaxLeaves==='undefined'||typeof dbEvolutionMaxDepth==='undefined')return;
 const mode=dbGetMode(),key=JSON.stringify(readinessRows.map(r=>[r.select.value,r.select.selectedOptions[0]?.textContent]));
 if(readinessDirty||key!==readinessKey||!readinessCache){
  readinessCache=readinessRows.map(r=>sourceMeta(dbSettingsForLayer(r.select.value)));
  readinessKey=key;readinessDirty=false;readinessSignature='';
  readinessRows.forEach(({info},i)=>{
   const m=readinessCache[i];
   const text=m?`${m.depth?'G'+m.depth+' · ':''}${m.count} ${m.count===1?'LAYER':'LAYERS'} · ${m.engines} · ${m.pattern?'SAVED PATTERN '+m.pattern.length+' STEPS / '+m.pattern.tempo+' BPM':'NO SAVED PATTERN'}`:'SOURCE UNAVAILABLE';
   if(info.textContent!==text)info.textContent=text;
   info.dataset.readinessState=m?.pattern?'pattern':m?'neutral':'warning';
  });
 }
 const [a,b]=readinessCache,shared=typeof dwBindingEnabled!=='undefined'&&dwBindingEnabled,patternMode=typeof arpMode!=='undefined'&&arpMode==='pattern',armed=typeof dreamArpEnabled!=='undefined'&&dreamArpEnabled;
 const sig=JSON.stringify([mode,shared,patternMode,armed,dbEvolutionMaxLeaves,dbEvolutionMaxDepth]);
 if(sig===readinessSignature)return;readinessSignature=sig;
 if(!a||!b){readinessLine('budget','SELECT TWO VALID SOURCES','warning');readinessLine('sequence','SHARED SEQUENCE · UNAVAILABLE','warning');readinessLine('save','EVOLUTION SAVE · SOURCE REQUIRED','warning');return;}
 const count=a.count+b.count,depth=Math.max(a.depth,b.depth)+1;
 const within=count<=dbEvolutionMaxLeaves&&depth<=dbEvolutionMaxDepth;
 const eligible=mode!=='off'&&a.synthOnly&&b.synthOnly&&(mode==='split'?Math.max(a.count,b.count):count)<=dbEvolutionMaxLeaves;
 readinessLine('budget',`NEXT EVOLUTION · G${depth}/${dbEvolutionMaxDepth} · ${count}/${dbEvolutionMaxLeaves} STORED LAYERS`,within?'neutral':'warning');
 const sequence=mode==='off'?'BINDING OFF':!eligible?'SYNTH-ONLY / LAYER BUDGET REQUIRED':!shared?'SHARED SEQUENCER OFF':!patternMode?'SELECT DREAMWALKER PATTERN MODE':armed?'PATTERN ARMED':'PATTERN READY · ARP OFF';
 readinessLine('sequence','SHARED SEQUENCE · '+sequence,eligible&&shared&&patternMode?'pattern':!eligible&&mode!=='off'?'warning':'neutral');
 if(mode!=='layer')readinessLine('save','EVOLUTION SAVE · SELECT BIND MODE','neutral');
 else if(!within)readinessLine('save','EVOLUTION SAVE · LIMIT EXCEEDED','warning');
 else if(eligible&&shared&&patternMode)readinessLine('save','ON SAVE · SOUND + CURRENT SHARED PATTERN','pattern');
 else readinessLine('save','ON SAVE · SOUND ONLY','neutral');
}
// Invalidate on completed interaction, not on every knob movement. A selection
// key check in the existing observer also detects programmatic source switches.
for(const type of ['click','change','storage','pageshow'])window.addEventListener(type,()=>{readinessDirty=true;},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)readinessDirty=true;});

function paint(){
 const q=quality(),s=read(),signature=[s.state,s.caption,q,reduce.matches].join('|');
 if(signature!==previous){
  shell.dataset.livingState=s.state;shell.dataset.livingQuality=q;shell.dataset.livingReduced=String(reduce.matches);
  label.textContent=s.caption;dot.title=s.caption;previous=signature;
 }
 for(const {input,panel,indicator} of modules){
  const next=input.checked?'enabled':'bypassed';
  if(panel.dataset.livingSwitch!==next){panel.dataset.livingSwitch=next;indicator.title=input.checked?'Module enabled in current controls':'Module bypassed in current controls';}
 }
 performancePaint();
 nexusPaint();
 bindingReadinessPaint();
 return s.state;
}
function stop(){clearTimeout(timer);timer=0;}
function tick(){
 stop();if(!pageLive||document.hidden||failed)return;
 try{const s=paint(),q=quality();timer=setTimeout(tick,s==='ready'||s==='armed'?350:q==='eco'?250:q==='cinematic'?100:150);}
 catch(error){failed=true;console.warn('Living Interface disabled:',error);}
}
// One low-rate timer, independent of the audio clock. Input immediately refreshes
// indicators; polling also catches MIDI, preset recall, and programmatic edits.
function refresh(){if(!pageLive||document.hidden||failed)return;try{paint();}catch(error){failed=true;stop();console.warn('Living Interface disabled:',error);}}
for(const type of ['input','change'])document.addEventListener(type,refresh,{passive:true});
nexusPanel?.addEventListener('toggle',refresh);
const event=window.dbVisualQuality?.event;if(event)document.addEventListener(event,refresh);
reduce.addEventListener?.('change',refresh);
document.addEventListener('visibilitychange',()=>document.hidden?stop():tick());
window.addEventListener('pagehide',()=>{pageLive=false;stop();});
window.addEventListener('pageshow',()=>{pageLive=true;tick();});
tick();
})();
