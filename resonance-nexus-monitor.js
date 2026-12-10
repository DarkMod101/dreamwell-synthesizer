/* Dream Binder 13.4 — read-only, visibility-gated Nexus telemetry.
 * One analyser per visible, connected route of ONE reference synth voice.
 * The analyser has no outgoing connections. No audio/preset logic is changed.
 */
(() => {
 'use strict';
 const budgets=Object.freeze({eco:12,balanced:20,cinematic:30});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const sourceFor=(b,id)=>id==='lfo1'?b.lfo:id==='lfo2'?b.second:b.nexusSources?.[id];
 function referenceVoice(){
  if(typeof dbGetMode!=='function'||typeof audioContext==='undefined'||!audioContext||audioContext.state!=='running')return {kind:'idle',voice:null};
  const binding=dbGetMode()!=='off',target=binding?dbNexusMonitorTarget:null;
  if(binding&&!target)return {kind:'unavailable',voice:null};
  const matches=v=>v?.lfoNodes&&(binding?v.dbNexusBindingRef?.side===target.side&&v.dbNexusBindingRef?.index===target.index&&v.dbNexusBindingRef?.selection===dbUI[target.side]?.value:!v.dbNexusBindingRef);
  const tag=binding?`SOURCE ${target.side} · LEAF ${target.index+1}`:'SYNTH';
  let voice=null;
  if(binding){for(const entry of dbHeldLayers.values())for(const layer of entry.layers)if(matches(layer.voice))voice=layer.voice;}
  else for(const v of activeNotes.values())if(matches(v))voice=v;
  if(voice)return {kind:'held',voice,tag};
  if(typeof dbSynthReleaseTails!=='undefined')for(const v of dbSynthReleaseTails)if(matches(v))voice=v;
  return {kind:voice?'tail':'idle',voice,tag};
 }
 function matchingSlot(voice,route,i){
  const b=voice?.lfoNodes;if(!b)return {status:'WAITING FOR NOTE'};
  const params=dbNexusRoutes.targetParams(b,route.destination);
  if(!params.length)return {status:'TARGET INACTIVE'};
  const slot=voice.dbNexusSlots?.[i];
  if(!slot||slot.gain===0||slot.source!==sourceFor(b,route.source)||slot.params.length!==params.length||slot.params.some((p,j)=>p!==params[j]))return {status:'NOT CONNECTED'};
  return {slot};
 }
 function mount(){
  const panel=document.getElementById('dbNexusRoutesPanel'), caption=document.getElementById('dbNexusMonitorStatus');
  const quality=window.dbVisualQuality;if(!panel||!caption||!quality)return;
  const rows=Array.from(panel.querySelectorAll('[data-nexus-monitor]')).map(el=>({el,i:Number(el.dataset.nexusMonitor),readout:el.querySelector('.db-nexus-signal-value'),visible:false,tap:null,last:''}));
  let pageActive=true;
  const label=(s)=>{if(caption.textContent!==s)caption.textContent=s;};
  function detach(row){const t=row.tap;if(!t)return;try{if(t.analyser)t.node.disconnect(t.analyser);}catch(_){}try{t.analyser?.disconnect();}catch(_){}row.tap=null;}
  function paint(row,status,value=0){
   const live=status==='LIVE'||status==='TAIL', rounded=Math.round(value*100), key=status+':'+rounded;
   if(row.last===key)return;row.last=key;
   row.el.dataset.signal=live?'live':status==='OFF'?'off':'idle';
   row.el.dataset.polarity=rounded<0?'negative':'positive';
   row.el.style.setProperty('--nexus-signal-pct',String(clamp(rounded,-100,100)));
   row.el.style.setProperty('--nexus-link-strength',String(.23+.77*clamp(Math.abs(rounded)/100,0,1)));
   row.readout.textContent=live?`${status} ${rounded>0?'+':''}${rounded}%`:status;
  }
  function pause(row,status='PAUSED'){detach(row);paint(row,status);}
  const visible=()=>pageActive&&!document.hidden&&panel.open&&rows.some(r=>r.visible);
  function ensureTap(row,slot){
   if(row.tap?.node===slot.node)return row.tap;
   detach(row);const node=slot.node;
   try{
    const analyser=node.context.createAnalyser();analyser.fftSize=32;analyser.smoothingTimeConstant=0;
    try{node.connect(analyser);}catch(err){try{analyser.disconnect();}catch(_){}throw err;}
    return row.tap={node,analyser,buffer:new Float32Array(analyser.fftSize)};
   }catch(_){return row.tap={node,analyser:null};}
  }
  const gate=quality.createFrameGate(frame);
  function stop(){gate.cancel();for(const row of rows)pause(row);label('MONITOR PAUSED · OUT OF VIEW');}
  function wake(){if(visible())gate.requestAt();else stop();}
  function frame(ts){
   if(!visible()){stop();return;}
   const ref=referenceVoice(), routes=dbNexusMonitorRoutes, reduced=quality.isReducedMotion(), mode=quality.getEffectiveMode();
   const fps=reduced?4:(budgets[mode]||20);
   label(ref.kind==='unavailable'?'MONITOR · NO SYNTH LEAF':ref.kind==='held'?`LIVE · ${ref.tag} · LAST HELD NOTE · ${fps} FPS CAP`:ref.kind==='tail'?`LIVE · ${ref.tag} · RELEASE TAIL · ${fps} FPS CAP`:`SIGNAL MONITOR · ${ref.tag||'SYNTH'} · PLAY A NOTE`);
   let sampling=false;
   const tailPlan=ref.kind==='tail'?dbNexusRoutes.plan(ref.voice.lfoNodes,routes):null;
   for(const row of rows){
    if(!row.visible){pause(row);continue;}
    const r=routes[row.i];
    if(ref.kind==='unavailable'){pause(row,'NO SYNTH LEAF');continue;}
    if(!r?.enabled){pause(row,'OFF');continue;}
    if(!r.depth){pause(row,'ZERO DEPTH');continue;}
    const match=matchingSlot(ref.voice,r,row.i);
    if(!match.slot){pause(row,match.status);continue;}
    // A tail preserves the routes of its original note. Do not claim it matches
    // the current editor's depth if the patch was changed after key release.
    if(ref.kind==='tail'){
     const expected=tailPlan[row.i];
     if(JSON.stringify(ref.voice.dbNexusVoiceRoutes?.[row.i])!==JSON.stringify(r)||!expected?.eligible||Math.abs(expected.gain-match.slot.gain)>1e-7){pause(row,'TAIL ROUTE DIFFERS');continue;}
    }
    const tap=ensureTap(row,match.slot);if(!tap.analyser){paint(row,'MONITOR UNAVAILABLE');continue;}
    try{
     tap.analyser.getFloatTimeDomainData(tap.buffer);
     // Most recent four samples, in native destination units (including cents).
     const n=tap.buffer.length, sample=(tap.buffer[n-1]+tap.buffer[n-2]+tap.buffer[n-3]+tap.buffer[n-4])*.25;
     if(!Number.isFinite(sample)){paint(row,'SIGNAL UNAVAILABLE');continue;}
     paint(row,ref.kind==='tail'?'TAIL':'LIVE',sample/dbNexusRoutes.scales[r.destination]);sampling=true;
    }catch(_){paint(row,'SIGNAL UNAVAILABLE');}
   }
   // Low-cost idle discovery of new notes; no analyser or timer off-screen.
   gate.requestAt(ts+1000/(sampling?fps:Math.min(4,fps)));
  }
  for(const row of rows)quality.observeVisible(row.el,v=>{row.visible=v;if(!v)pause(row);wake();});
  panel.addEventListener('toggle',wake);
  panel.addEventListener('input',wake);panel.addEventListener('change',wake);panel.addEventListener('click',wake);
  document.addEventListener('visibilitychange',wake);
  document.addEventListener(quality.event,()=>{gate.cancel();wake();});
  window.addEventListener('pagehide',()=>{pageActive=false;stop();});
  window.addEventListener('pageshow',()=>{pageActive=true;wake();});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
