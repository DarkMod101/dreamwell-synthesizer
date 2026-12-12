/* Dream Binder 15.5.1 — Pattern Genesis. Pure generator + deliberate editor integration. */
(function(root){
'use strict';
const scales={minor:[0,2,3,5,7,8,10],harmonic:[0,2,3,5,7,8,11],major:[0,2,4,5,7,9,11],phrygian:[0,1,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],pentatonic:[0,3,5,7,10],chromatic:[0,1,2,3,4,5,6,7,8,9,10,11]};
// name, BPM, rate (1/4..1/32), target density, scale, motif, rhythmic preference, gate, swing
const profiles=[
['Techno',135,3,85,'minor',[0,0,7,0,0,12,0,3],'1111111011111110',45,5],
['Drum & Bass',174,3,65,'minor',[0,0,7,3,0,10,12,7],'1001101010010110',45,0],
['Trance',138,3,95,'minor',[0,7,12,7,3,7,15,7],'1111111111111111',65,0],
['Electronic',120,3,80,'dorian',[0,3,7,10,12,10,7,3],'1101101110110110',65,5],
['Industrial',130,3,85,'chromatic',[0,0,1,0,6,0,3,0],'1110111011101111',40,0],
['EBM',125,3,95,'minor',[0,0,12,0,0,7,0,3],'1111111111111111',45,0],
['Pop',112,2,70,'major',[0,4,7,4,9,7,4,2],'1011101010111010',80,5],
['Dance',128,3,75,'minor',[0,7,0,12,0,7,10,7],'0011001100110011',55,5],
['EDM',128,3,80,'minor',[0,0,7,12,3,3,10,15],'1110101111101011',55,0],
['New Wave',125,3,85,'major',[0,4,7,0,9,4,7,2],'1110111111101110',55,5],
['Italo Dance',138,3,90,'minor',[0,12,7,12,3,15,7,12],'1111111011111110',65,0],
['80s Synth Pop',115,3,95,'major',[0,7,12,7,4,7,14,7],'1111111111111111',65,0],
['Dream Pop',95,2,50,'major',[0,7,11,14,7,4,9,12],'1000101001001000',95,0],
['Witch House',75,3,55,'phrygian',[0,0,3,0,1,7,6,3],'1001010010011010',85,5],
['Industrial Rock',120,3,80,'minor',[0,0,3,0,5,6,0,7],'1110110111101101',50,0],
['Industrial Metal',145,3,80,'phrygian',[0,0,1,0,0,6,3,0],'1011101110111011',35,0],
['Experimental',110,3,65,'chromatic',[0,11,1,6,14,3,10,2],'1010011101001011',60,15],
['Goth Electronic',115,3,80,'harmonic',[0,3,7,3,0,8,7,11],'1101111011011110',65,0],
['Darkwave',115,3,85,'minor',[0,7,3,7,8,3,7,0],'1110111111101110',55,0],
['Synthwave',100,3,95,'minor',[0,12,7,12,3,12,7,10],'1111111111111111',65,0],
['Hip Hop',90,3,60,'pentatonic',[0,3,7,0,10,7,3,0],'1001101001011010',65,15],
['Cinematic',80,2,50,'harmonic',[0,7,12,15,14,7,3,12],'1000101010001010',95,0]
].map(([name,bpm,rate,density,scale,motif,rhythm,gate,swing])=>({name,bpm,rate,density,scale,motif,rhythm,gate,swing}));
const rhythms={genre:null,steady:'1111111111111111',offbeat:'0010001000100010',syncopated:'1001101001011010',gallop:'1011101110111011',broken:'1100101001101001',sparse:'1000100001001000'};
const melodies=['genre','pulse','octave','ascending','descending','pendulum','ostinato','callResponse'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const integer=(v,f,a,b)=>Number.isFinite(Number(v))&&v!==''&&v!=null?clamp(Math.round(Number(v)),a,b):f;
function generate(options={},source={}){
 const g=profiles.find(p=>p.name===options.genre)||profiles[2];
 const seed=integer(options.seed,1,1,2147483647);let state=seed>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const sourceLength=source.length===32?32:16;
 const lockRhythm=!!options.lockRhythm,lockMelody=!!options.lockMelody;
 const length=lockRhythm?sourceLength:options.length===32?32:16;
 const density=integer(options.density,g.density,5,100),complexity=integer(options.complexity,35,0,100);
 const scale=scales[options.scale]||scales[g.scale];
 const range=options.range==='wide'?[-24,24]:options.range==='upper'?[0,24]:options.range==='lower'?[-12,0]:[0,12];
 const allowed=Array.from({length:range[1]-range[0]+1},(_,i)=>i+range[0]).filter(n=>scale.includes((n%12+12)%12));
 const quant=n=>allowed.reduce((best,v)=>Math.abs(v-n)<Math.abs(best-n)?v:best,allowed[0]);
 const existing=Array.from({length:sourceLength},(_,i)=>Number.isFinite(source.steps?.[i])?clamp(Math.round(source.steps[i]),-24,24):null);
 const pitches=existing.filter(n=>n!==null);
 if((lockRhythm||lockMelody)&&!pitches.length)throw new Error('The current pattern is empty. Unlock rhythm and melody or enter a note first.');
 const rhythm=Object.hasOwn(rhythms,options.rhythm)?options.rhythm:'genre',mask=rhythms[rhythm]||g.rhythm;
 const active=new Set();
 if(lockRhythm)existing.forEach((n,i)=>{if(n!==null)active.add(i);});
 else {
   // Density is an exact note-count target; genre/style preferences rank slots first.
   const ranked=Array.from({length},(_,i)=>({i,score:(mask[i%16]==='1'?3:0)+(i%4===0&&rhythm==='genre'?.3:0)+random()*(.3+complexity/100)})).sort((a,b)=>b.score-a.score||a.i-b.i);
   const count=clamp(Math.round(length*density/100),1,length);ranked.slice(0,count).forEach(s=>active.add(s.i));
 }
 const style=melodies.includes(options.melody)?options.melody:'genre';
 const steps=Array(32).fill(null),articulation=Array.from({length:32},()=>({velocity:100,accent:false,gate:0,tie:false,probability:100}));
 let note=0;
 for(let i=0;i<length;i++){
   if(!active.has(i))continue;
   let n=g.motif[note%g.motif.length];
   switch(style){case 'pulse':n=note%8===7?7:0;break;case 'octave':n=note%2?12:0;break;case 'ascending':n=allowed[note%allowed.length];break;case 'descending':n=allowed[allowed.length-1-note%allowed.length];break;case 'pendulum':{const period=Math.max(1,2*(allowed.length-1)),j=note%period;n=allowed[Math.min(j,period-j)];break;}case 'ostinato':n=g.motif[note%4];break;case 'callResponse':n=g.motif[note%4]+(Math.floor(note/4)%2?5:0);break;}
   if(range[1]===0&&style==='octave')n=note%2?0:-12;
   else if(range[1]===0&&n>0)n-=12*Math.ceil(n/12);
   if(!['ascending','descending','pendulum'].includes(style)&&note>0&&random()<complexity/180){n+=Math.round(random()*10)-5;if(range[1]===24&&random()<complexity/300)n+=12*(random()<.5?-1:1);}
   n=quant(n);
   if(lockMelody)n=lockRhythm?existing[i]:pitches[note%pitches.length];
   steps[i]=n;
   const accent=i%4===0||(rhythm==='offbeat'&&i%4===2)||(g.name==='Drum & Bass'&&i%8===6);
   articulation[i]={velocity:clamp(Math.round((accent?94:77)+(random()-.5)*(12+complexity/4)),1,100),accent,gate:clamp(Math.round((g.gate+(random()-.5)*complexity/4)/5)*5,10,100),tie:false,probability:100};
   note++;
 }
 return {pattern:{length,steps,articulation,physics:{swing:g.swing,density:100,evolution:0,humanize:0,seed}},tempo:integer(options.tempo,g.bpm,40,220),rate:integer(options.rate,g.rate,1,4),genre:g.name,seed};
}
const api={profiles,scales,rhythms,melodies,generate};
if(typeof module==='object'&&module.exports)module.exports=api;
root.dbPatternGenesis=api;
if(typeof document==='undefined')return;
const el=id=>document.getElementById(id),dialog=el('dbPgDialog');if(!dialog)return;
const select=(id,items)=>{const s=el(id);s.replaceChildren(...items.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;}));};
select('dbPgGenre',profiles.map(g=>[g.name,g.name]));
select('dbPgScale',[['genre','Genre default'],['minor','Natural minor'],['harmonic','Harmonic minor'],['major','Major'],['phrygian','Phrygian'],['dorian','Dorian'],['pentatonic','Minor pentatonic'],['chromatic','Chromatic']]);
select('dbPgRhythm',Object.keys(rhythms).map(k=>[k,({genre:'Genre default',steady:'Steady pulse',offbeat:'Offbeat',syncopated:'Syncopated',gallop:'Gallop',broken:'Broken rhythm',sparse:'Atmospheric'})[k]]));
select('dbPgMelody',melodies.map(k=>[k,({genre:'Genre motif',pulse:'Pedal pulse',octave:'Octave jump',ascending:'Ascending',descending:'Descending',pendulum:'Pendulum',ostinato:'Ostinato',callResponse:'Call & response'})[k]]));
for(const id of ['dbPgDensity','dbPgComplexity'])select(id,Array.from({length:21},(_,i)=>[String(i*5),i*5+'%']).filter(([v])=>id!=='dbPgDensity'||v!=='0'));
let draft=null,previous=null,base='',dirty=false;
const status=message=>{el('dbPgStatus').textContent=message;};
const signature=()=>JSON.stringify([dbWalkerSnapshot(),arpTempo,arpRate,arpMode,currentEngine,dbGetMode()]);
const source=()=>dbWalkerSnapshot();
function current(){const p=source();draft={pattern:p,tempo:arpTempo,rate:arpRate,genre:'Current pattern',seed:p.physics.seed};previous=null;base=signature();dirty=false;el('dbPgSeed').value=draft.seed;paint();}
function rhythmDensity(){const g=profiles.find(p=>p.name===el('dbPgGenre').value);el('dbPgDensity').value=String(({steady:100,offbeat:25,syncopated:50,gallop:75,broken:50,sparse:25})[el('dbPgRhythm').value]??g.density);}
function genreDefaults(){const g=profiles.find(p=>p.name===el('dbPgGenre').value);el('dbPgTempo').value=g.bpm;el('dbPgRate').value=g.rate;rhythmDensity();}
function paint(){
 const box=el('dbPgPreview');box.replaceChildren();if(!draft)return;
 const {pattern:p,genre,seed,tempo,rate}=draft;
 el('dbPgPreviewTitle').textContent=`${genre} · ${p.length} steps · ${tempo} BPM · ${['','1/4','1/8','1/16','1/32'][rate]}`;
 el('dbPgPreviewInfo').textContent=`${p.steps.slice(0,p.length).filter(n=>n!==null).length} notes · seed ${seed} · relative to played root`;
 // Compact, non-interactive step cells: readable at narrow widths, no canvas or animation.
 for(let i=0;i<p.length;i++){const n=p.steps[i],a=p.articulation[i],cell=document.createElement('div');cell.className='db-pg-step'+(n===null?' rest':a.accent?' accent':'');const index=document.createElement('small'),pitch=document.createElement('strong'),velocity=document.createElement('small');index.textContent=String(i+1).padStart(2,'0');pitch.textContent=n===null?'—':(n>0?'+':'')+n;velocity.textContent=n===null?'REST':a.velocity+'%';cell.append(index,pitch,velocity);box.append(cell);}
 el('dbPgPrevious').disabled=!previous;el('dbPgApply').disabled=!dirty;
}
function open(){if(typeof dbWalkerSnapshot!=='function'){status('DreamWalker is unavailable.');return;}current();el('dbPgLength').value=String(draft.pattern.length);el('dbPgSeed').value=String(draft.seed);el('dbPgLockRhythm').checked=false;el('dbPgLockMelody').checked=false;el('dbPgTiming').checked=false;el('dbPgLength').disabled=false;status('Generate a draft. Nothing changes in the instrument until you apply it.');dialog.showModal();}
el('dbPgOpen').addEventListener('click',open);el('dbPgClose').addEventListener('click',()=>dialog.close());
el('dbPgGenre').addEventListener('change',genreDefaults);el('dbPgRhythm').addEventListener('change',rhythmDensity);el('dbPgGenre').value='Trance';genreDefaults();el('dbPgComplexity').value='35';
el('dbPgLockRhythm').addEventListener('change',()=>{const locked=el('dbPgLockRhythm').checked;el('dbPgLength').disabled=locked;if(locked)el('dbPgLength').value=String(source().length);});
function make(advance){try{let seed=integer(el('dbPgSeed').value,1,1,2147483647);if(advance)seed=seed%2147483647+1;el('dbPgSeed').value=seed;
 const next=generate({genre:el('dbPgGenre').value,scale:el('dbPgScale').value,rhythm:el('dbPgRhythm').value,melody:el('dbPgMelody').value,length:Number(el('dbPgLength').value),rate:el('dbPgRate').value,tempo:el('dbPgTempo').value,density:el('dbPgDensity').value,complexity:el('dbPgComplexity').value,range:el('dbPgRange').value,seed,lockRhythm:el('dbPgLockRhythm').checked,lockMelody:el('dbPgLockMelody').checked},source());
 const sig=signature();previous=base===sig?{draft,dirty}:null;draft=next;base=sig;dirty=true;paint();status('Draft ready. Locks refer to the current installed pattern, not the previous draft.');
}catch(e){status(e.message);}}
el('dbPgGenerate').addEventListener('click',()=>make(dirty));el('dbPgRepeat').addEventListener('click',()=>make(false));
el('dbPgPrevious').addEventListener('click',()=>{if(!previous)return;const old={draft,dirty};({draft,dirty}=previous);previous=old;el('dbPgSeed').value=draft.seed;paint();status('Previous preview restored. Instrument unchanged.');});
el('dbPgCurrent').addEventListener('click',()=>{current();status('Current installed pattern restored to preview.');});
el('dbPgApply').addEventListener('click',()=>{
 if(!draft||!dirty)return;
 if(signature()!==base){status('The instrument or pattern changed. Generate a fresh draft before applying.');return;}
 if(dbGetMode()!=='off'||currentEngine!=='synth'){status('Initial Pattern Genesis supports Single Synth only. Binding integration is a later stage.');return;}
 if(arpTimer||arpHeldNotes.size){status('Stop the sequence and release its held notes before applying.');return;}
 const normalized=dbWalkerNormalize(draft.pattern);
 dwSliderGesture=false;dwCommit(p=>Object.assign(p,normalized));
 if(arpMode!=='pattern'){el('arpMode').value='pattern';el('arpMode').dispatchEvent(new Event('change',{bubbles:true}));}
 if(el('dbPgTiming').checked){for(const [id,value] of [['arpTempo',draft.tempo],['arpRate',draft.rate]]){el(id).value=value;el(id).dispatchEvent(new Event('input',{bubbles:true}));}}
 base=signature();dirty=false;previous=null;paint();status('Applied. Use DreamWalker Undo to recover the previous pattern; tempo, subdivision and mode are separate controls.');dialog.close();
 el('dbPgNotice').textContent='Pattern applied · '+draft.genre+' · '+draft.pattern.length+' steps'+(el('dbPgTiming').checked?' · timing applied':' · existing timing retained')+'. Enable Dream Arpeggiator and play a key when ready.';
});
})(typeof window!=='undefined'?window:globalThis);
