/* Dream Binder 15.2 — Performance Architecture. Proxy controls use the existing engine event paths. */
(()=>{'use strict';
const $=id=>document.getElementById(id), host=$('dbPerformanceQuick');if(!host)return;
const panel=$('dbPerfPanel'),controls=$('dbPerfControls'),toggle=$('dbPerfToggle'),target=$('dbPerfTarget');
const banks={
 tone:[['cutoff','Cutoff','hz'],['resonance','Resonance','q'],['rfDrive','Filter drive','percent','filter'],['rfMix','Filter mix','percent','filter']],
 wave:[['sfPosition','Wave position','percent','wave'],['sfTravel','Travel depth','percent','wave'],['sfBrightness','Brightness','percent','wave'],['sfBlend','Wavetable blend','percent','wave']],
 space:[['reverbMix','Reverb mix','ratio'],['delayMix','Delay mix','ratio'],['delayFeedback','Delay feedback','ratio'],['masterVolume','Master volume','ratio']],
 rhythm:[['arpTempo','Tempo','bpm','clock'],['arpRate','Division','division','clock'],['arpGate','Gate','percent'],['dbBlend','A ↔ B balance','balance']]
};
let bank='tone',frame=0,activeGesture=null,rows=[];const tracked=new Set(Object.values(banks).flat().map(d=>d[0]));
function mode(){return dbGetMode();}
function selected(){return $('dbBindingEditTarget')?.value||'A';}
function synthBank(){return bank==='tone'||bank==='wave';}
function fingerprint(){return [mode(),selected(),$('dbLayerA')?.value,$('dbLayerB')?.value,currentResonanceSource,dbPresetReadout.name,dbPresetReadout.id].join('|');}
function bindingPatches(){if(mode()==='off')return [];return (selected()==='both'?['A','B']:[selected()]).flatMap(side=>dbNexusLeaves(side).map(l=>dbReleaseCompletePatch(dbNexusLeafPatch(dbBindingEditablePatch(l.patch,side),side,l.index).settings,'synth')));}
function display(v,u){const n=Number(v);return u==='hz'?Math.round(n)+' Hz':u==='q'?'Q '+n.toFixed(1):u==='ratio'?Math.round(n*100)+'%':u==='bpm'?Math.round(n)+' BPM':u==='division'?'1/'+[4,8,16,32][n-1]:u==='balance'?`${100-n} / ${n}`:Math.round(n)+'%';}
function state(row,patches){const [id,,unit,requirement]=row.def,src=$(id);if(!src)return {disabled:true,value:0,text:'Unavailable'};const synth=synthBank(),binding=mode()!=='off';let disabled=src.disabled,values=[Number(src.value)];if(synth){if(binding){disabled||=!patches.length;if(patches.length)values=patches.map(p=>Number(p[id]??src.value));}else disabled||=currentResonanceSource!=='synth';if(requirement==='wave')disabled||=binding?!patches.some(p=>p.sfEnabled):!$('sfEnabled')?.checked;if(requirement==='filter')disabled||=binding?!patches.some(p=>p.rfModel!=='legacy'): $('rfModel')?.value==='legacy';}if(id==='dbBlend')disabled||=mode()!=='layer';if(bank==='rhythm'&&id!=='dbBlend')disabled||=binding&&!(dwBindingEnabled&&dwBindingSupported());const mixed=values.some(v=>v!==values[0]);return {disabled,value:values[0],text:mixed?'Mixed':display(values[0],unit),mixed};}
function sync(){frame=0;const latch=$('arpLatch'),arp=$('dreamArpEnabled');$('dbPerfLatch').textContent=latch.checked?'LATCH ON':'LATCH OFF';$('dbPerfLatch').setAttribute('aria-pressed',String(latch.checked));if(panel.hidden)return;const m=mode(),binding=m!=='off',synth=synthBank();const patches=synth&&binding?bindingPatches():[];
 $('dbPerfContext').textContent=binding?(m==='split'?'SPLIT':'BINDING')+' · '+(synth?(selected()==='both'?'A + B':selected()):'SHARED'):currentResonanceSource.toUpperCase();$('dbPerfTargetRow').hidden=!binding||!synth;target.value=selected();$('dbPerfTargetHint').textContent=patches.length?`${patches.length} Synth ${patches.length===1?'leaf':'leaves'} · Mixed values are marked; moving a control applies the new value to all selected Synth leaves.`:'No Synth leaf in the selected source.';
 for(const row of rows){const st=state(row,patches);row.input.disabled=st.disabled; if(activeGesture?.row===row){if(activeGesture.key!==fingerprint()){activeGesture.cancelled=true;}else continue;}row.input.value=st.value;row.output.textContent=st.text;row.input.setAttribute('aria-valuetext',st.text);}
 $('dbPerfRhythmActions').hidden=bank!=='rhythm';const arpAllowed=!binding||(dwBindingEnabled&&dwBindingSupported());$('dbPerfArp').disabled=!arpAllowed;$('dbPerfArp').textContent=arp.checked?'ARP ON':'ARP OFF';$('dbPerfArp').setAttribute('aria-pressed',String(arp.checked));$('dbPerfPhase').disabled=!arpAllowed||!arp.checked;$('dbPerfSeqStop').disabled=!arpAllowed||!arp.checked;
 $('dbPerfHint').textContent=bank==='tone'?'Live filter edits. Drive and Mix require an enabled advanced filter model.':bank==='wave'?'Live table edits; Sonic Foundations must already be enabled.':bank==='space'?'Shared output effects and volume. Delay timing is never changed.':'Tempo and Division apply on release and restart the running clock. Balance is available in Layer mode.';
}
function request(){if(frame)return;frame=requestAnimationFrame(sync);}
function apply(row){const src=$(row.def[0]);if(!src||row.input.disabled||!activeGesture||activeGesture.cancelled||activeGesture.key!==fingerprint())return false;src.value=row.input.value;src.dispatchEvent(new Event('input',{bubbles:true}));return true;}
function build(){activeGesture=null;controls.replaceChildren();rows=[];for(const def of banks[bank]){const src=$(def[0]);if(!src)continue;const label=document.createElement('label');label.className='db-perf-control';const caption=document.createElement('span');caption.className='db-perf-caption';const name=document.createElement('span');name.textContent=def[1];const output=document.createElement('output');caption.append(name,output);const input=document.createElement('input');input.type='range';input.min=src.min;input.max=src.max;input.step=src.step||'1';input.dataset.perfProxy=def[0];input.setAttribute('aria-label',def[1]);label.append(caption,input);controls.append(label);const row={def,input,output};rows.push(row);const deferred=def[3]==='clock';let committed=false;
 const begin=()=>{if(!activeGesture||activeGesture.row!==row){activeGesture={row,key:fingerprint()};committed=false;}};
 input.addEventListener('pointerdown',begin);input.addEventListener('keydown',begin);
 input.addEventListener('input',()=>{begin();if(activeGesture.cancelled||activeGesture.key!==fingerprint()){activeGesture.cancelled=true;request();return;}output.textContent=display(input.value,def[2]);input.setAttribute('aria-valuetext',output.textContent);if(!deferred)committed=apply(row)||committed;});
 input.addEventListener('change',()=>{begin();if(deferred&&!committed)apply(row);activeGesture=null;request();});
 input.addEventListener('pointerup',()=>{const g=activeGesture;setTimeout(()=>{if(activeGesture===g&&g?.row===row){activeGesture=null;request();}},0);});
 input.addEventListener('pointercancel',()=>{activeGesture=null;request();});input.addEventListener('blur',()=>{if(activeGesture?.row===row){activeGesture=null;request();}});
 }for(const b of host.querySelectorAll('[data-perf-bank]'))b.setAttribute('aria-pressed',String(b.dataset.perfBank===bank));sync();}
 toggle.addEventListener('click',()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));toggle.textContent=panel.hidden?'LIVE CONTROLS ▾':'LIVE CONTROLS ▴';if(!panel.hidden)build();else activeGesture=null;});
 for(const b of host.querySelectorAll('[data-perf-bank]'))b.addEventListener('click',()=>{bank=b.dataset.perfBank;build();});
 target.addEventListener('change',()=>{activeGesture=null;const e=$('dbBindingEditTarget');if(e&&mode()!=='off'){e.value=target.value;e.dispatchEvent(new Event('change',{bubbles:true}));}sync();});
 $('dbPerfLatch').addEventListener('click',()=>{$('arpLatch').click();sync();});$('dbPerfPanic').addEventListener('click',()=>{midiPanic();sync();});
 $('dbPerfArp').addEventListener('click',()=>{$('dreamArpEnabled').click();sync();});$('dbPerfPhase').addEventListener('click',()=>$('dbWalkerReset').click());$('dbPerfSeqStop').addEventListener('click',()=>$('dbWalkerStop').click());$('dbPerfMatrix').addEventListener('click',()=>$('dm-launch').click());$('dbPerfNavigator').addEventListener('click',()=>$('dbNavLauncher').click());
 const relevant=new Set([...tracked,'arpLatch','dreamArpEnabled','dbPerformanceMode','dbLayerA','dbLayerB','dbBindingEditTarget','sfEnabled','rfModel','dwBindingEnable']);
 for(const name of ['input','change'])document.addEventListener(name,e=>{if(relevant.has(e.target?.id)&&(!panel.hidden||e.target.id==='arpLatch'))request();},true);
 const observer=new MutationObserver(()=>request());for(const id of ['dbLoadedPresetName','dbLoadedPresetMeta','dbEngineDisplay','dbBindingStatus']){const el=$(id);if(el)observer.observe(el,{childList:true,characterData:true,subtree:true});}
 // Native preset application is silent; displayed preset changes above trigger a refresh. No polling.
 sync();
})();
