(()=>{'use strict';
const $=id=>document.getElementById(id),modal=$('dm-modal'),canvas=$('dm-geometry'),pad=$('dm-pad');
if(!modal||!canvas||!pad||!$('dm-launch'))return;
const sfMappings=[['sfPosition','Wave Position'],['sfTravel','Travel Depth'],['sfRate','Travel Speed'],['sfBlend','Wavetable Blend'],['sfBrightness','Brightness'],['sfEdge','Harmonic Edge']];
const sfMappingIds=new Set(sfMappings.map(([id])=>id));
const rfMappings=[['rfDrive','Filter Drive'],['rfCharacter','Filter Character'],['rfFeedback','Filter Feedback'],['rfMix','Filter Mix']];
const rfMappingIds=new Set(rfMappings.map(([id])=>id));
const hsMappings=[['hsRatio','Sync Ratio'],['pmDepth','Phase Depth'],['xfmAB','Cross-FM A → B'],['xfmBA','Cross-FM B → A']];
const hsMappingIds=new Set(hsMappings.map(([id])=>id));
const hsSwitch={hsRatio:'hsEnabled',pmDepth:'pmEnabled',xfmAB:'xfmEnabled',xfmBA:'xfmEnabled'};
const forceMappingIds=new Set([...sfMappingIds,...rfMappingIds,...hsMappingIds]);
const scapeMappings=typeof window.dbResonantStringscapes?.setMatrixRoutes==='function'?['rs','bow'].flatMap(prefix=>['Distance','Resonance','Atmosphere'].map(field=>[prefix+'Scape'+field,(prefix==='rs'?'Guitar':'Bowed')+' Stringscapes · '+field+' (live)'])):[];
const scapeIds=new Set(scapeMappings.map(([id])=>id));
const available=[['waveFusion', 'Wave Fusion'],['coherence', 'Coherence'],['decoherence', 'Decoherence'],['presence', 'Presence'],['deepDreamOrbit', 'Deep Dream Orbit'],['stereoWidth', 'Stereo Width'],['noiseAmount', 'Noise Amount'],['polynomialRingAmount', 'Polynomial Ring Amount'],['fmAmount', 'FM Amount'],['filterEnvAmount','Genesis · Filter Envelope Amount'],['filterEnvSustain','Genesis · Filter Envelope Sustain'],['filterKeyTrack','Genesis · Filter Key Tracking'],['dbDriveMix','Industrial · Distortion Mix'],['dbDriveTone','Industrial · Distortion Tone'],['oscAFine','Genesis · A Fine'],['oscBDetune','Genesis · B Fine'],['cutoff','Physics · Filter Cutoff'],['resonance','Physics · Filter Resonance'],['reverbMix','Effects Rack · Reverb Mix'],['delayMix','Effects Rack · Delay Mix'],['delayFeedback','Effects Rack · Delay Feedback'],['spectralLevel','Spectral · Spectral Level'],['spectralMorph','Spectral · Spectral Morph'],['spectralDensity','Spectral · Harmonic Density'],['spectralTilt','Spectral · Spectral Tilt'],['spectralStretch','Spectral · Spectral Stretch'],['spectralBlur','Spectral · Spectral Blur'],['spectralShift','Spectral · Spectral Shift'],['spectralDispersion','Spectral · Harmonic Dispersion'],['spectralMotion','Spectral · Spectral Motion'],['spectralChaos','Spectral · Spectral Chaos'],['spectralFocus','Spectral · Spectral Focus'],['spectralStereo','Spectral · Spectral Stereo'],...sfMappings,...rfMappings,...hsMappings,['hdParam_drive','Harmonic Destruction · Drive'],['hdParam_tone','Harmonic Destruction · Tone'],['hdParam_mix','Harmonic Destruction · Mix'],...scapeMappings].filter(([id])=>{const e=$(id);return scapeIds.has(id)||(e&&e.type==='range'&&Number(e.max)>Number(e.min))});
const axes=[$('dm-x'),$('dm-y'),$('dm-z')];if(!available.length){$('dm-launch').disabled=true;$('dm-launch').title='No compatible synthesizer parameters';return}
for(const sel of axes){
 const group=document.createElement('optgroup');group.label='Sonic Foundations';
 const rfGroup=document.createElement('optgroup');rfGroup.label='Resonant Filter';
 const hsGroup=document.createElement('optgroup');hsGroup.label='Advanced Oscillator Modulation';const scapeGroup=document.createElement('optgroup');scapeGroup.label='Stringscapes · live (Single mode)';
 for(const [id,label] of available){const o=document.createElement('option');o.value=id;o.textContent=label;(scapeIds.has(id)?scapeGroup:sfMappingIds.has(id)?group:rfMappingIds.has(id)?rfGroup:hsMappingIds.has(id)?hsGroup:sel).append(o)}
 if(group.children.length)sel.append(group);if(rfGroup.children.length)sel.append(rfGroup);if(hsGroup.children.length)sel.append(hsGroup);if(scapeGroup.children.length)sel.append(scapeGroup);
}
axes.forEach((s,i)=>s.value=available.find(v=>v[0]===(['cutoff','reverbMix','delayMix'][i]))?.[0]||available[Math.min(i,available.length-1)][0]);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));let v=[.5,.5,.5],angleX=.3,angleY=-.4,run=false,phase=0,raf=0,last=0,lastAudio=0,lastVisual=0,drag=null,priorFocus=null;
const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)return;
function apply(id,p,force=false){const e=$(id);if(!e||e.type!=='range')return;const min=Number(e.min),max=Number(e.max),step=Number(e.step);let val=min+(max-min)*clamp(p);if(Number.isFinite(step)&&step>0)val=min+Math.round((val-min)/step)*step;val=clamp(val,min,max);writeValue(id,val,force)}
let hdRandomRecall=false;
function writeValue(id,val,force=false){if(scapeIds.has(id))return;if(hdRandomRecall&&id.startsWith("hdParam_")&&window.dbHarmonicDestruction?.isLocked())return;const e=$(id);if(!e||e.type!=='range'||!Number.isFinite(val))return;val=clamp(val,Number(e.min),Number(e.max));if(!force&&Math.abs(Number(e.value)-val)<1e-8)return;e.value=String(val);const ev=new Event('input',{bubbles:true});ev.dbDreamMatrix=true;e.dispatchEvent(ev)}
function syncScapeMatrix(){let prefix=null;try{if(!modal.hidden&&!document.hidden&&dbGetMode()==='off')prefix=currentResonanceSource==='guitar'?'rs':currentResonanceSource==='bowed'?'bow':null;}catch(_){}const values={};if(prefix)axes.forEach((axis,i)=>{const id=axis.value;if(scapeIds.has(id)&&id.startsWith(prefix)){const field=id.slice((prefix+'Scape').length);if(!Object.hasOwn(values,field))values[field]=v[i]*100;}});window.dbResonantStringscapes?.setMatrixRoutes?.(prefix,values,v);}
function update(n,send=true,forceId=null){v=n.map(q=>clamp(q));syncScapeMatrix();window.dbNexusRoutes?.setMatrix(v);window.dbHarmonicDestruction?.setMatrix(v);$('dm-values').textContent=v.map((q,i)=>'XYZ'[i]+' '+Math.round(q*100)+'%').join(' · ');$('dm-z-depth').value=Math.round(v[2]*100);$('dm-z-value').textContent=Math.round(v[2]*100)+'%';$('dm-orb').style.left=$('dm-trace').style.left=v[0]*100+'%';$('dm-orb').style.top=$('dm-trace').style.top=(1-v[1])*100+'%';pad.setAttribute('aria-valuenow',Math.round(v[0]*100));if(send){const used=new Set();axes.forEach((s,i)=>{if(!used.has(s.value)){apply(s.value,v[i],(forceId instanceof Set?forceId.has(s.value):s.value===forceId));used.add(s.value)}})}}
function path(t,type){const a=t*2*Math.PI;let x=0,y=0,z=0;switch(type){case 'orbit':x=Math.cos(a);y=Math.sin(a);z=Math.sin(a);break;case 'ellipse':x=Math.cos(a);y=.55*Math.sin(a);z=Math.sin(a+.8);break;case 'eight':x=Math.sin(a);y=Math.sin(2*a)/2;z=Math.cos(a);break;case 'spiral':{let r=.15+.85*(.5+.5*Math.sin(a/3));x=r*Math.cos(a);y=r*Math.sin(a);z=Math.sin(a/2);break}case 'helix':x=Math.cos(a);y=Math.sin(a);z=(2*((t%1+1)%1)-1);break;case 'trefoil':x=(Math.sin(a)+2*Math.sin(2*a))/3;y=(Math.cos(a)-2*Math.cos(2*a))/3;z=-Math.sin(3*a);break;case 'lorenz':{const f=lorenz[Math.floor(((t%1+1)%1)*(lorenz.length-1))];return f}default:x=Math.sin(3*a+.2);y=Math.sin(2*a);z=Math.sin(5*a+.5)}return [x,y,z]}
// Precomputed, bounded Lorenz trajectory; normalized independently to [-1,1].
const lorenz=[];{let x=.1,y=0,z=0;for(let i=0;i<3400;i++){const dt=.006,dx=10*(y-x),dy=x*(28-z)-y,dz=x*y-(8/3)*z;x+=dt*dx;y+=dt*dy;z+=dt*dz;if(i>400&&i%2===0)lorenz.push([x/25,y/30,(z-25)/27].map(q=>clamp(q,-1,1)))}}
function trajectory(t){const p=path(t,$('dm-path').value),scale=Number($('dm-scale').value)/100;return p.map(q=>clamp(.5+q*.49*scale))}
// 10.5.2 — drawing cadence and geometry budgets are independent of modulation.
const quality=()=>window.dbVisualQuality.getProfile().matrixVisual;
let visible=false,dirty=true,cache=null,history=[];
function projector(w,h){const cy=Math.cos(angleY),sy=Math.sin(angleY),cx=Math.cos(angleX),sx=Math.sin(angleX),r=Math.min(w,h)*.31;return p=>{let [x,y,z]=p;const X=x*cy-z*sy,Z=x*sy+z*cy,Y=y*cx-Z*sx,depth=y*sx+Z*cx,k=2.8/(2.8+depth*.38);return [w/2+X*r*k,h/2-Y*r*k]}}
function paint(){const w=canvas.clientWidth,h=canvas.clientHeight;if(w<1||h<1)return;const q=quality(),dpr=Math.min(window.devicePixelRatio||1,q.dpr),pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}ctx.setTransform(pw/w,0,0,ph/h,0,0);ctx.fillStyle='#080d18';ctx.fillRect(0,0,w,h);
const project=projector(w,h),scale=Number($('dm-scale').value)/100,type=$('dm-path').value;
if(q.glow===2){const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.6);bg.addColorStop(0,'#192740');bg.addColorStop(1,'#080d18');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}
ctx.lineWidth=1;ctx.strokeStyle='#56617e26';ctx.beginPath();for(let k=-q.grid;k<=q.grid;k++){for(let axis=0;axis<2;axis++){const a=axis===0?[k/q.grid,-1,-1]:[-1,k/q.grid,-1],b=axis===0?[k/q.grid,1,-1]:[1,k/q.grid,-1];ctx.moveTo(...project(a));ctx.lineTo(...project(b))}}ctx.stroke();
for(let axis=0;axis<3;axis++){const a=[0,0,0],b=[0,0,0];a[axis]=-1.25;b[axis]=1.25;const p=project(a),r=project(b);ctx.strokeStyle=ctx.fillStyle=['#b8a1ff','#8fe4df','#efc58c'][axis];ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...r);ctx.stroke();ctx.font='bold 12px sans-serif';ctx.fillText('XYZ'[axis],r[0]+5,r[1]-4)}
const key=[w,h,angleX,angleY,type,scale,q.steps].join('|');if(cache?.key!==key){const points=[];for(let i=0;i<=q.steps;i++)points.push(project(path(i/q.steps,type).map(n=>n*scale)));cache={key,points}}
ctx.beginPath();cache.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.lineJoin='round';ctx.lineCap='round';if(q.glow===2){ctx.strokeStyle='#687fea19';ctx.lineWidth=8;ctx.stroke()}if(q.glow){ctx.strokeStyle='#758bf835';ctx.lineWidth=4;ctx.stroke()}ctx.strokeStyle='#9bb8f6';ctx.lineWidth=1.5;ctx.stroke();
// Decorative samples remain on the actual path; the trail records real XYZ positions.
for(let i=0;i<q.sparks;i++){const p=cache.points[Math.floor((i+.5)/q.sparks*q.steps)];ctx.beginPath();ctx.arc(...p,3,0,Math.PI*2);ctx.fillStyle='#8bbdff25';ctx.fill();ctx.beginPath();ctx.arc(...p,1,0,Math.PI*2);ctx.fillStyle='#b6cfff';ctx.fill()}
if(run&&q.trail){history.push([...v]);if(history.length>q.trail)history.shift()}else history=[];
for(let i=1;i<history.length;i++){const a=project(history[i-1].map(n=>(n-.5)*2)),b=project(history[i].map(n=>(n-.5)*2));ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=`rgba(171,157,255,${.15+.65*i/history.length})`;ctx.lineWidth=q.glow===2?2.8:1.8;ctx.stroke()}
const marker=project(v.map(n=>(n-.5)*2));if(q.glow){for(const r of (q.glow===2?[13,8]:[7])){ctx.beginPath();ctx.arc(...marker,r,0,Math.PI*2);ctx.fillStyle='#8acaff26';ctx.fill()}}ctx.beginPath();ctx.arc(...marker,4,0,Math.PI*2);ctx.fillStyle='#e9f4ff';ctx.fill();
}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;lastAudio=0;lastVisual=0;history=[];dirty=true}
function tick(now){raf=0;if(modal.hidden||document.hidden){stop();return}if(!last)last=now;let dt=Math.min(.06,(now-last)/1000);last=now;if(run){phase+=dt*Number($('dm-speed').value);if(now-lastAudio>30){update(trajectory(phase));lastAudio=now;dirty=true}}if(visible&&dirty&&now-lastVisual>=1000/quality().fps-.5){paint();lastVisual=now;dirty=false}if(run||(visible&&dirty))raf=requestAnimationFrame(tick);else last=0}
function ensure(){if(!raf&&!modal.hidden&&!document.hidden&&(run||(visible&&dirty)))raf=requestAnimationFrame(tick)}
function requestPaint(){dirty=true;history=[];ensure()}
function setRunning(b){run=b;requestPaint();$('dm-run').textContent=b?'Ⅱ PAUSE PATH':'▶ START PATH';$('dm-run').setAttribute('aria-pressed',String(b));ensure()}
function open(){priorFocus=document.activeElement;modal.hidden=false;modal.setAttribute('aria-hidden','false');syncScapeMatrix();$('dm-close').focus();requestPaint()}
function close(){stop();modal.hidden=true;syncScapeMatrix();modal.setAttribute('aria-hidden','true');priorFocus?.focus?.()}
function xy(e,el){let r=el.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width),clamp(1-(e.clientY-r.top)/r.height)]}
function down(e,kind){if(drag)return;drag={id:e.pointerId,kind,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);if(kind==='pad'||$('dm-interaction').value==='perform'){setRunning(false);let p=xy(e,e.currentTarget);update([p[0],p[1],v[2]]);requestPaint()}}
function moving(e){if(!drag||e.pointerId!==drag.id)return;if(drag.kind==='geometry'&&$('dm-interaction').value==='rotate'){angleY+=(e.clientX-drag.x)*.009;angleX+=(e.clientY-drag.y)*.009;angleX=clamp(angleX,-1.5,1.5);requestPaint()}else{let p=xy(e,e.currentTarget);update([p[0],p[1],v[2]]);requestPaint()}drag.x=e.clientX;drag.y=e.clientY}
function up(e){if(!drag||e.pointerId!==drag.id)return;drag=null;if(!run&&!$('dm-hold').checked){update([.5,.5,.5]);requestPaint()}}
for(const [el,kind] of [[pad,'pad'],[canvas,'geometry']]){el.addEventListener('pointerdown',e=>down(e,kind));el.addEventListener('pointermove',moving);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
$('dm-launch').addEventListener('click',open);$('dm-close').addEventListener('click',close);modal.addEventListener('pointerdown',e=>{if(e.target===modal)close()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)close()});
pad.addEventListener('keydown',e=>{let delta=e.shiftKey?.1:.025,n=[...v];if(e.key==='ArrowRight')n[0]+=delta;else if(e.key==='ArrowLeft')n[0]-=delta;else if(e.key==='ArrowUp')n[1]+=delta;else if(e.key==='ArrowDown')n[1]-=delta;else return;e.preventDefault();setRunning(false);update(n);requestPaint()});
$('dm-z-depth').addEventListener('input',e=>{setRunning(false);update([v[0],v[1],Number(e.target.value)/100]);requestPaint()});
$('dm-run').addEventListener('click',()=>setRunning(!run));$('dm-center').addEventListener('click',()=>{setRunning(false);update([.5,.5,.5]);requestPaint()});
$('dm-path').addEventListener('change',()=>{$('dm-shape-label').textContent=$('dm-path').selectedOptions[0].textContent.toUpperCase();phase=0;requestPaint()});
$('dm-speed').addEventListener('input',()=>{$('dm-speed-value').textContent=Number($('dm-speed').value).toFixed(2)+' Hz'});
$('dm-scale').addEventListener('input',()=>{$('dm-scale-value').textContent=$('dm-scale').value+'%';requestPaint()});
// Release 10.2.1b: two-slot XYZ recall. Keep only the affected range controls.
const randomizeButton=$('dm-randomize'),previousButton=$('dm-previous'),currentButton=$('dm-current');
let recall=null;
const readAxes=()=>axes.map(s=>s.value);
const contextKey=()=>JSON.stringify([
 typeof dbPresetReadout!=='undefined'?dbPresetReadout.id:null,
 typeof dbPresetReadout!=='undefined'?dbPresetReadout.name:$('dbLoadedPresetName')?.textContent,
 typeof currentResonanceSource!=='undefined'?currentResonanceSource:null,
 ...['dbPerformanceMode','dbLayerA','dbLayerB','dbBindingEditTarget'].map(id=>$(id)?.value??null)
]);
function snapshot(ids){return {axes:readAxes(),coords:[...v],values:Object.fromEntries(ids.map(id=>[id,Number($(id)?.value??0)]))}}
function refreshRecall(){
 if(!previousButton||!currentButton)return;
 previousButton.disabled=!recall||recall.active==='previous';
 currentButton.disabled=!recall||recall.active==='current';
 previousButton.setAttribute('aria-pressed',String(recall?.active==='previous'));
 currentButton.setAttribute('aria-pressed',String(recall?.active==='current'));
}
function clearRecall(){recall=null;refreshRecall()}
function checkRecallContext(){if(recall&&recall.context!==contextKey())clearRecall()}
function recallSlot(slot){
 checkRecallContext();if(!recall||recall.active===slot)return;
 // Capture the departing side, so manual XY movement while auditioning is retained.
 recall[recall.active]=snapshot(recall.ids);
 const target=recall[slot],mapped=new Set(target.axes);hdRandomRecall=true;
 axes.forEach((s,i)=>{s.value=target.axes[i]});
 // Restore controls that the other combination left behind. When paused,
 // restore exact saved control values and coordinates, including pre-randomize values.
 // When running, preserve phase and let the active trajectory drive the recalled axes.
 for(const id of recall.ids)if(!run||!mapped.has(id))writeValue(id,target.values[id],forceMappingIds.has(id));
 if(run)update(v,true,new Set(target.axes.filter(id=>forceMappingIds.has(id))));
 else update(target.coords,false);
 hdRandomRecall=false;recall.active=slot;refreshRecall();requestPaint();
}
if(randomizeButton){
 randomizeButton.disabled=available.length<axes.length;
 randomizeButton.addEventListener('click',()=>{
  if(available.length<axes.length)return;
  checkRecallContext();
  const previous=readAxes(),oldSet=new Set(previous),pool=available.map(([id])=>id).filter(id=>!scapeIds.has(id)&&(!id.startsWith('hdParam_')||!window.dbHarmonicDestruction?.isLocked())&&(!rfMappingIds.has(id)||!$(id).disabled)&&(!hsMappingIds.has(id)||!!$(hsSwitch[id])?.checked));
  if(pool.length<axes.length)return;
  for(let i=0;i<axes.length;i++){const k=i+Math.floor(Math.random()*(pool.length-i));[pool[i],pool[k]]=[pool[k],pool[i]]}
  const next=pool.slice(0,axes.length);
  if(next.every(id=>oldSet.has(id))){
   if(pool.length>axes.length)next[Math.floor(Math.random()*axes.length)]=pool[axes.length];
   else if(next.every((id,i)=>id===previous[i]))next.push(next.shift());
  }
  const ids=[...new Set([...previous,...next])];
  const before=snapshot(ids),context=contextKey();
  axes.forEach((s,i)=>{s.value=next[i]});
  hdRandomRecall=true;update(v,true,new Set(next.filter(id=>forceMappingIds.has(id))));hdRandomRecall=false;
  recall={ids,context,previous:before,current:snapshot(ids),active:'current'};
  refreshRecall();requestPaint();
 });
}
previousButton?.addEventListener('click',()=>recallSlot('previous'));
currentButton?.addEventListener('click',()=>recallSlot('current'));
// Manual destination changes start a new comparison; no stale sound/source recall.
for(const s of axes)s.addEventListener('change',()=>{clearRecall();update(v,true,forceMappingIds.has(s.value)?s.value:null)});
for(const id of ['dbPerformanceMode','dbLayerA','dbLayerB','dbBindingEditTarget'])$(id)?.addEventListener('change',()=>{clearRecall();syncScapeMatrix();});document.addEventListener('click',e=>{if(e.target.closest?.('[data-db-nav],#dbBindingToggle,[data-library-load]'))queueMicrotask(syncScapeMatrix);});
for(const id of ['dbInitializeSound','openPresetBrowser','dbAtlasHero'])$(id)?.addEventListener('click',clearRecall);
$('dm-launch').addEventListener('click',checkRecallContext);
refreshRecall();
window.dbVisualQuality.observeVisible(canvas,v=>{visible=v;requestPaint()});
 document.addEventListener(window.dbVisualQuality.event,()=>{cache=null;requestPaint()});
 if(typeof ResizeObserver==='function')new ResizeObserver(requestPaint).observe(canvas);
 document.addEventListener('visibilitychange',()=>{syncScapeMatrix();if(document.hidden)stop();else requestPaint()});window.addEventListener('resize',()=>{if(!modal.hidden)requestPaint()});
})();