/* Dream Binder 15.7.2 — Living Interface III. Read-only state observer. */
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
