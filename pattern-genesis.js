/* Dream Binder 15.5.2 — Genre Architecture. Pure generator + deliberate editor integration. */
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
['Witch House',75,3,55,'chromatic',[0,0,3,0,1,7,6,3],'1001010010011010',85,5],
['Industrial Rock',120,3,80,'chromatic',[0,0,3,0,5,6,0,7],'1110110111101101',50,0],
['Industrial Metal',145,3,80,'chromatic',[0,0,1,0,0,6,3,0],'1011101110111011',35,0],
['Experimental',110,3,65,'chromatic',[0,11,1,6,14,3,10,2],'1010011101001011',60,15],
['Goth Electronic',115,3,80,'harmonic',[0,3,7,3,0,8,7,11],'1101111011011110',65,0],
['Darkwave',115,3,85,'minor',[0,7,3,7,8,3,7,0],'1110111111101110',55,0],
['Synthwave',100,3,95,'minor',[0,12,7,12,3,12,7,10],'1111111111111111',65,0],
['Hip Hop',90,3,60,'pentatonic',[0,3,7,0,10,7,3,0],'1001101001011010',65,15],
['Cinematic',80,2,50,'harmonic',[0,7,12,15,14,7,3,12],'1000101010001010',95,0]
].map(([name,bpm,rate,density,scale,motif,rhythm,gate,swing])=>({name,bpm,rate,density,scale,motif,rhythm,gate,swing}));
// Original, authored 16-step musical phrases. Rests are explicit, not derived by shuffling notes.
const phraseBank={"Techno":[{"name":"Rolling root","steps":[null,0,0,0,null,0,0,0,null,0,0,7,null,0,0,0]},{"name":"Acid turn","steps":[0,null,0,12,0,null,3,0,null,0,7,null,0,0,10,0]},{"name":"Three-step cell","steps":[0,null,7,0,null,7,0,null,7,0,null,7,0,null,3,0]},{"name":"Low machine","steps":[0,0,null,0,0,0,null,0,-12,0,null,0,0,0,7,null]},{"name":"Offbeat stab","steps":[null,null,0,null,null,null,0,7,null,null,0,null,null,null,3,0]},{"name":"Hypnotic fifth","steps":[0,0,7,null,0,0,7,null,0,0,5,null,0,0,7,0]}],"Drum & Bass":[{"name":"Broken sub","steps":[0,null,null,0,null,null,7,null,null,0,null,null,3,null,0,null]},{"name":"Reese answer","steps":[0,0,null,null,null,3,null,5,0,null,null,null,10,null,7,null]},{"name":"Jump-up riff","steps":[0,null,12,0,null,3,null,null,0,null,7,10,null,0,null,3]},{"name":"Rolling bass","steps":[0,null,0,0,null,7,0,null,0,0,null,3,null,10,7,null]},{"name":"Neuro stab","steps":[0,null,null,3,0,null,10,null,7,null,null,0,null,2,3,null]},{"name":"Liquid phrase","steps":[0,null,null,7,null,10,null,null,12,null,null,15,null,14,null,7]}],"Trance":[{"name":"Minor arpeggio","steps":[0,7,12,15,12,7,3,7,0,7,12,17,15,12,7,3]},{"name":"Rolling fifths","steps":[null,0,0,7,null,0,0,7,null,3,3,10,null,5,5,12]},{"name":"Uplifting hook","steps":[12,14,15,19,17,15,14,12,10,12,14,17,15,14,12,7]},{"name":"Ascending shimmer","steps":[0,3,7,12,3,7,12,15,5,8,12,17,7,10,14,19]},{"name":"Anthem response","steps":[7,null,12,14,15,null,14,12,10,null,15,17,19,null,17,15]},{"name":"Broken pluck","steps":[0,7,null,12,15,null,7,12,3,10,null,15,19,null,10,15]}],"Electronic":[{"name":"Geometric","steps":[0,7,3,null,9,5,12,null,0,10,3,7,null,14,9,null]},{"name":"Modular pulse","steps":[0,null,5,0,10,null,3,12,null,7,9,null,2,5,0,null]},{"name":"Digital hook","steps":[12,9,7,null,14,10,null,5,7,3,null,12,9,2,0,null]},{"name":"Interlock","steps":[0,3,null,7,0,null,9,5,2,null,10,7,null,12,5,null]},{"name":"Angular lead","steps":[0,14,null,3,17,null,7,9,12,null,2,15,null,5,10,0]},{"name":"Minimal loop","steps":[0,null,3,null,0,7,null,3,2,null,5,null,2,9,null,5]}],"Industrial":[{"name":"Piston","steps":[0,0,1,null,0,0,6,null,0,0,3,null,0,1,0,6]},{"name":"Grinding","steps":[0,-1,0,6,null,0,-2,null,0,0,1,0,null,6,3,null]},{"name":"Factory stomp","steps":[0,null,0,0,1,null,0,null,6,null,0,0,-1,null,0,3]},{"name":"Alarm","steps":[0,6,0,null,1,7,1,null,0,6,0,null,-1,5,-1,null]},{"name":"Broken machine","steps":[0,0,null,3,null,0,1,0,null,6,0,null,-2,0,1,null]},{"name":"Descending steel","steps":[0,0,0,-1,null,0,0,-3,0,0,0,-6,null,0,-1,0]}],"EBM":[{"name":"March octave","steps":[0,0,0,12,0,0,0,7,0,0,0,12,0,0,3,7]},{"name":"Body pulse","steps":[0,0,12,0,0,7,0,0,3,3,15,3,0,7,0,0]},{"name":"Command","steps":[0,0,0,null,7,0,0,12,0,0,0,null,10,7,3,0]},{"name":"Octave relay","steps":[0,12,0,0,0,12,0,7,5,17,5,5,3,15,3,7]},{"name":"Motor bass","steps":[0,0,7,0,0,0,12,0,0,0,5,0,0,0,3,7]},{"name":"Stomp","steps":[0,null,0,12,0,0,7,null,0,null,0,12,3,3,7,null]}],"Pop":[{"name":"Bright hook","steps":[0,null,4,7,9,null,7,4,2,null,5,9,7,null,4,null]},{"name":"Answer","steps":[7,9,null,12,null,9,7,null,4,5,null,7,null,4,2,null]},{"name":"Verse","steps":[0,null,null,2,4,null,7,null,5,null,null,4,2,null,0,null]},{"name":"Chorus","steps":[12,null,11,9,7,null,9,12,14,null,12,9,7,null,4,null]},{"name":"Bounce","steps":[0,4,null,7,4,null,2,4,5,9,null,12,9,null,7,4]},{"name":"Lift","steps":[4,null,5,7,null,9,7,null,2,null,4,5,null,7,12,null]}],"Dance":[{"name":"Offbeat bass","steps":[null,null,0,null,null,null,12,null,null,null,7,null,null,null,10,null]},{"name":"Disco bounce","steps":[0,null,12,null,7,null,12,null,3,null,15,null,10,null,7,null]},{"name":"Club syncopation","steps":[null,0,0,null,null,7,12,null,null,3,3,null,null,10,7,null]},{"name":"Pumping root","steps":[0,null,null,0,null,null,7,null,3,null,null,3,null,null,10,null]},{"name":"House hook","steps":[null,null,7,12,null,null,7,null,null,null,10,15,null,null,10,null]},{"name":"Funky bass","steps":[0,null,7,0,null,12,null,7,3,null,10,3,null,15,null,10]}],"EDM":[{"name":"Drop hook","steps":[0,0,null,12,null,7,0,null,3,3,null,15,null,10,3,null]},{"name":"Festival lift","steps":[0,null,7,null,12,14,15,null,17,null,15,null,14,12,7,null]},{"name":"Big room stab","steps":[0,null,null,null,0,null,7,null,3,null,null,null,10,null,7,null]},{"name":"Pluck answer","steps":[12,null,15,12,null,7,null,10,15,null,19,17,null,14,null,12]},{"name":"Build riff","steps":[0,0,0,7,0,0,3,7,5,5,5,12,7,7,10,14]},{"name":"Future hook","steps":[0,null,12,10,null,7,null,3,5,null,17,15,null,12,null,10]}],"New Wave":[{"name":"Elastic bass","steps":[0,0,7,null,4,4,9,null,5,5,12,null,7,7,11,null]},{"name":"Jangle line","steps":[0,null,4,7,0,null,9,7,2,null,5,9,2,null,11,9]},{"name":"Angular pop","steps":[0,7,null,2,4,9,null,4,5,12,null,7,9,14,null,11]},{"name":"Running bass","steps":[0,2,4,7,9,7,4,null,5,7,9,12,11,9,7,null]},{"name":"Post-punk bounce","steps":[0,null,0,7,2,null,2,9,4,null,4,11,5,null,7,9]},{"name":"Bright response","steps":[12,null,7,9,null,4,7,null,11,null,5,7,null,2,5,null]}],"Italo Dance":[{"name":"Euro octave","steps":[0,12,7,12,0,12,7,12,8,20,15,20,10,22,17,22]},{"name":"Minor chorus","steps":[12,15,19,15,14,17,22,17,15,19,24,19,14,17,22,17]},{"name":"Pumping bass","steps":[0,null,12,12,7,null,12,7,3,null,15,15,10,null,15,10]},{"name":"Euro riff","steps":[0,7,12,7,3,10,15,10,8,12,20,12,10,14,22,14]},{"name":"Disco answer","steps":[0,null,12,7,0,null,12,7,5,null,17,12,7,null,19,14]},{"name":"Sunrise lead","steps":[12,14,15,19,17,15,14,null,10,12,14,17,15,14,12,null]}],"80s Synth Pop":[{"name":"Analog arpeggio","steps":[0,4,7,12,7,4,0,4,5,9,12,17,12,9,5,9]},{"name":"Sequenced pop","steps":[0,0,7,12,0,0,7,12,9,9,16,21,5,5,12,17]},{"name":"Bright triads","steps":[0,7,12,16,7,12,16,19,5,12,17,21,12,17,21,24]},{"name":"Retro bass","steps":[0,null,7,0,12,null,7,0,4,null,11,4,16,null,11,4]},{"name":"Octave hook","steps":[12,7,9,7,4,7,12,null,14,9,11,9,5,9,14,null]},{"name":"Clockwork","steps":[0,4,7,4,0,4,12,7,2,5,9,5,2,5,14,9]}],"Dream Pop":[{"name":"Floating ninths","steps":[0,null,null,7,null,null,11,null,14,null,null,12,null,null,9,null]},{"name":"Airy answer","steps":[12,null,null,null,16,null,19,null,21,null,null,null,19,null,14,null]},{"name":"Soft descent","steps":[19,null,null,16,null,14,null,null,12,null,null,9,null,7,null,null]},{"name":"Luminous phrase","steps":[0,null,7,null,null,14,null,null,4,null,11,null,null,16,null,null]},{"name":"Slow shimmer","steps":[7,null,null,null,12,null,null,16,14,null,null,null,11,null,null,9]},{"name":"Dream motif","steps":[0,null,null,4,7,null,null,null,9,null,null,12,14,null,null,null]}],"Witch House":[{"name":"Haunted pulse","steps":[0,null,null,1,null,null,-5,null,0,null,3,null,null,-1,null,null]},{"name":"Cursed descent","steps":[0,null,null,null,-1,null,-4,null,-5,null,null,null,-9,null,-12,null]},{"name":"Half-time omen","steps":[0,null,0,null,null,6,null,null,3,null,null,1,null,null,-5,null]},{"name":"Ghost bell","steps":[12,null,null,13,null,null,18,null,15,null,null,10,null,null,7,null]},{"name":"Dark chant","steps":[0,null,null,3,null,1,null,null,0,null,null,-2,null,-5,null,null]},{"name":"Ritual","steps":[0,null,null,null,6,null,null,1,0,null,null,null,-6,null,null,-1]}],"Industrial Rock":[{"name":"Power riff","steps":[0,0,7,null,0,0,3,null,0,0,5,6,7,null,3,null]},{"name":"Stomp riff","steps":[0,null,0,0,3,null,5,0,0,null,0,0,7,null,6,5]},{"name":"Machine guitar","steps":[0,0,0,3,null,0,5,null,0,0,0,6,null,0,7,null]},{"name":"Octave hit","steps":[0,12,null,0,3,15,null,3,5,17,null,5,7,19,null,7]},{"name":"Riff answer","steps":[0,0,3,5,0,null,0,null,7,6,5,3,0,null,0,null]},{"name":"Heavy break","steps":[0,null,null,0,0,3,null,0,5,null,null,5,6,7,null,3]}],"Industrial Metal":[{"name":"Gallop chug","steps":[0,null,0,0,0,null,0,1,0,null,0,0,6,null,3,0]},{"name":"Chromatic chug","steps":[0,0,1,0,0,0,-1,0,0,0,6,0,0,0,3,0]},{"name":"Tritone march","steps":[0,null,0,6,0,null,0,6,1,null,1,7,0,null,0,3]},{"name":"Breakdown","steps":[0,null,null,0,0,null,1,null,0,null,null,0,-1,null,6,null]},{"name":"Descending riff","steps":[0,0,0,1,0,0,0,-1,0,0,0,-3,0,0,0,-6]},{"name":"Double pulse","steps":[0,0,null,0,0,null,3,0,0,0,null,0,0,null,1,6]}],"Experimental":[{"name":"Odd cell","steps":[0,11,null,-5,6,14,null,3,-2,null,17,1,null,-9,10,null]},{"name":"Fracture","steps":[0,null,13,-7,null,2,18,null,null,-4,11,1,null,6,null,-12]},{"name":"Mirror","steps":[-12,null,-7,-1,3,null,9,14,12,null,7,1,-3,null,-9,-14]},{"name":"Asymmetric","steps":[0,1,8,null,13,2,-6,null,0,1,8,null,-11,6,19,null]},{"name":"Wide leaps","steps":[0,null,19,null,-13,4,null,23,-8,null,7,null,-17,2,null,11]},{"name":"Mechanical oddity","steps":[0,0,5,null,0,0,5,null,0,0,5,null,1,11,-2,null]}],"Goth Electronic":[{"name":"Cathedral bass","steps":[0,0,3,7,null,0,8,7,0,0,3,7,null,11,8,7]},{"name":"Shadow lead","steps":[12,null,15,19,20,null,19,15,11,null,14,17,20,null,17,14]},{"name":"Dark procession","steps":[0,null,0,7,8,null,8,15,5,null,5,12,7,null,11,14]},{"name":"Dramatic descent","steps":[19,17,15,null,14,12,11,null,8,7,5,null,3,2,0,null]},{"name":"Goth pulse","steps":[0,7,null,3,0,8,null,7,5,12,null,8,7,14,null,11]},{"name":"Midnight bell","steps":[12,null,null,19,15,null,20,null,17,null,null,14,11,null,12,null]}],"Darkwave":[{"name":"Melancholy bass","steps":[0,0,7,0,8,8,15,8,3,3,10,3,10,10,17,10]},{"name":"Cold wave","steps":[0,null,3,7,0,null,3,7,8,null,7,5,3,null,2,0]},{"name":"Driving descent","steps":[12,12,7,12,10,10,5,10,8,8,3,8,7,7,2,7]},{"name":"Night line","steps":[0,7,3,null,0,7,3,null,5,8,12,null,7,10,14,null]},{"name":"Post-punk minor","steps":[0,0,null,3,7,7,null,5,8,8,null,7,3,3,null,2]},{"name":"Cold melody","steps":[12,null,10,8,7,null,5,3,8,null,7,5,3,null,2,0]}],"Synthwave":[{"name":"Outrun bass","steps":[0,12,0,12,0,12,7,12,8,20,8,20,10,22,17,22]},{"name":"Neon drive","steps":[0,0,7,12,0,0,7,12,5,5,12,17,8,8,15,20]},{"name":"Retro arpeggio","steps":[0,3,7,12,7,3,12,7,8,12,15,20,15,12,20,15]},{"name":"Night highway","steps":[0,null,12,0,7,null,12,7,3,null,15,3,10,null,15,10]},{"name":"VHS hook","steps":[12,15,19,null,17,15,12,null,10,14,17,null,15,14,10,null]},{"name":"Cruise pulse","steps":[0,0,0,12,0,0,0,12,3,3,3,15,5,5,5,17]}],"Hip Hop":[{"name":"Pocket bass","steps":[0,null,null,0,null,3,null,null,7,null,null,3,null,0,null,null]},{"name":"Boom bap","steps":[0,null,7,null,null,3,0,null,null,10,null,null,7,null,3,null]},{"name":"Pentatonic hook","steps":[0,null,3,null,7,null,null,10,7,null,3,null,null,0,null,null]},{"name":"Low bounce","steps":[0,null,null,-5,null,null,0,null,3,null,null,-2,null,0,null,null]},{"name":"Off-grid feel","steps":[null,0,null,3,null,null,7,null,0,null,null,10,null,null,7,3]},{"name":"Lazy answer","steps":[7,null,null,10,null,7,null,null,3,null,null,0,null,null,-5,null]}],"Cinematic":[{"name":"Ostinato","steps":[0,7,null,12,15,null,12,7,0,7,null,12,20,null,15,7]},{"name":"Suspense","steps":[0,null,null,11,null,12,null,null,8,null,null,7,null,3,null,null]},{"name":"Heroic lift","steps":[0,null,7,null,12,15,null,19,17,null,15,null,14,12,null,7]},{"name":"Minimal score","steps":[0,null,null,null,7,null,null,12,3,null,null,null,8,null,null,11]},{"name":"Descending tension","steps":[19,null,20,null,17,null,15,null,14,null,12,null,11,null,8,null]},{"name":"Celestial","steps":[0,null,7,12,null,15,null,19,8,null,12,15,null,20,null,24]}]};
const rhythms={genre:null,steady:'1111111111111111',offbeat:'0010001000100010',syncopated:'1001101001011010',gallop:'1011101110111011',broken:'1100101001101001',sparse:'1000100001001000'};
const melodies=['genre','pulse','octave','ascending','descending','pendulum','ostinato','callResponse'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const integer=(v,f,a,b)=>Number.isFinite(Number(v))&&v!==''&&v!=null?clamp(Math.round(Number(v)),a,b):f;
function generate(options={},source={}){
 const g=profiles.find(p=>p.name===options.genre)||profiles[2];
 const seed=integer(options.seed,1,1,2147483647);let state=(seed^Math.imul(profiles.indexOf(g)+1,0x9e3779b9))>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const sourceLength=source.length===32?32:16;
 const lockRhythm=!!options.lockRhythm,lockMelody=!!options.lockMelody;
 const length=lockRhythm?sourceLength:options.length===32?32:16;
 const complexity=integer(options.complexity,35,0,100);
 const scale=scales[options.scale]||scales[g.scale];
 const range=options.range==='compact'?[0,12]:options.range==='upper'?[0,24]:options.range==='lower'?[-12,0]:[-24,24];
 const allowed=Array.from({length:range[1]-range[0]+1},(_,i)=>i+range[0]).filter(n=>scale.includes((n%12+12)%12));
 const quant=n=>{while(n>range[1]&&n-12>=range[0])n-=12;while(n<range[0]&&n+12<=range[1])n+=12;return allowed.reduce((best,v)=>Math.abs(v-n)<Math.abs(best-n)?v:best,allowed[0]);};
 const existing=Array.from({length:sourceLength},(_,i)=>Number.isFinite(source.steps?.[i])?clamp(Math.round(source.steps[i]),-24,24):null);
 const pitches=existing.filter(n=>n!==null);
 if((lockRhythm||lockMelody)&&!pitches.length)throw new Error('The current pattern is empty. Unlock rhythm and melody or enter a note first.');
 const family=phraseBank[g.name];
 const familyIndex=options.family!==undefined&&options.family!==''&&options.family!=='auto'&&Number.isInteger(Number(options.family))&&Number(options.family)>=0&&Number(options.family)<family.length?Number(options.family):(seed-1)%family.length;
 const first=family[familyIndex];
 // A second authored phrase answers the first in 32-step mode; no repeated eight-note loop.
 const second=family[(familyIndex+1+Math.floor((seed-1)/family.length)%(family.length-1))%family.length];
 const phrase=length===32?[...first.steps,...second.steps]:[...first.steps];
 const motif=phrase.filter(n=>n!==null);
 const rhythm=Object.hasOwn(rhythms,options.rhythm)?options.rhythm:'genre';
 const mask=rhythms[rhythm];
 const preferred=phrase.map((n,i)=>rhythm==='genre'?n!==null:mask[i%16]==='1');
 const active=new Set();
 if(lockRhythm)existing.forEach((n,i)=>{if(n!==null)active.add(i);});
 else if(options.density==null||options.density==='genre'||options.density==='auto'||options.density==='')preferred.forEach((yes,i)=>{if(yes)active.add(i);});
 else {
   const density=integer(options.density,g.density,5,100);
   const ranked=Array.from({length},(_,i)=>({i,score:(preferred[i]?4:0)+(phrase[i]!==null?.55:0)+(i%4===0?.2:0)+random()*.8})).sort((a,b)=>b.score-a.score||a.i-b.i);
   ranked.slice(0,clamp(Math.round(length*density/100),1,length)).forEach(s=>active.add(s.i));
 }
 const style=melodies.includes(options.melody)?options.melody:'genre';
 const steps=Array(32).fill(null),articulation=Array.from({length:32},()=>({velocity:100,accent:false,gate:0,tie:false,probability:100}));
 // Restrict variation to the genre's actual pitch vocabulary. Change phrase endings, not arbitrary notes.
 const vocabulary=[...new Set(family.flatMap(p=>p.steps.filter(n=>n!==null)))];
 const anchor=motif[0], unique=[...new Set(motif)];
 let note=0;
 for(let i=0;i<length;i++){
   if(!active.has(i))continue;
   let n=rhythm==='genre'&&phrase[i]!==null?phrase[i]:motif[note%motif.length];
   switch(style){case 'pulse':n=note%4===3?unique[1+Math.floor(note/4)%Math.max(1,unique.length-1)]??anchor:anchor;break;case 'octave':{const root=motif[Math.floor(note/4)*4%motif.length];n=root+(note%2?12:0);break;}case 'ascending':n=allowed[note%allowed.length];break;case 'descending':n=allowed[allowed.length-1-note%allowed.length];break;case 'pendulum':{const period=Math.max(1,2*(allowed.length-1)),j=note%period;n=allowed[Math.min(j,period-j)];break;}case 'ostinato':n=motif[note%Math.min(4,motif.length)];break;case 'callResponse':n=motif[(note%4+(Math.floor(note/4)%2?Math.min(4,motif.length-1):0))%motif.length];break;}
   if(style==='genre'&&!lockMelody&&complexity>0&&i%8>=6&&random()<complexity/180){const neighbors=vocabulary.filter(v=>v!==n&&Math.abs(v-n)<= (complexity>=70?12:5));if(neighbors.length)n=neighbors[Math.floor(random()*neighbors.length)];}
   n=quant(n);
   if(lockMelody)n=lockRhythm?existing[i]:pitches[note%pitches.length];
   steps[i]=n;
   const heavy=['Industrial','Industrial Metal','Industrial Rock','EBM'].includes(g.name);
   const airy=['Dream Pop','Cinematic','Witch House'].includes(g.name);
   const broken=['Drum & Bass','Hip Hop','Experimental'].includes(g.name);
   const accent=broken?i%8===0||i%8===5:rhythm==='offbeat'?i%4===2:heavy?i%4===0||i%4===3: i%4===0||note===0;
   const gateBase=airy?g.gate:(heavy&&n===anchor?g.gate-10:g.gate);
   articulation[i]={velocity:clamp(Math.round((accent?94:heavy?83:airy?70:77)+(random()-.5)*(10+complexity/5)),1,100),accent,gate:clamp(Math.round((gateBase+(random()-.5)*complexity/5)/5)*5,10,100),tie:false,probability:100};
   note++;
 }
 return {pattern:{length,steps,articulation,physics:{swing:g.swing,density:100,evolution:0,humanize:0,seed}},tempo:integer(options.tempo,g.bpm,40,220),rate:integer(options.rate,g.rate,1,4),genre:g.name,scale:scales[options.scale]?options.scale:g.scale,seed,family:first.name+(length===32?' / '+second.name:'')};
}
const api={profiles,scales,rhythms,melodies,phraseBank,generate};
if(typeof module==='object'&&module.exports)module.exports=api;
root.dbPatternGenesis=api;
if(typeof document==='undefined')return;
const el=id=>document.getElementById(id),dialog=el('dbPgDialog');if(!dialog)return;
const select=(id,items)=>{const s=el(id);s.replaceChildren(...items.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;}));};
select('dbPgGenre',profiles.map(g=>[g.name,g.name]));
select('dbPgScale',[['genre','Genre default'],['minor','Natural minor'],['harmonic','Harmonic minor'],['major','Major'],['phrygian','Phrygian'],['dorian','Dorian'],['pentatonic','Minor pentatonic'],['chromatic','Chromatic']]);
select('dbPgRhythm',Object.keys(rhythms).map(k=>[k,({genre:'Genre default',steady:'Steady pulse',offbeat:'Offbeat',syncopated:'Syncopated',gallop:'Gallop',broken:'Broken rhythm',sparse:'Atmospheric'})[k]]));
select('dbPgMelody',melodies.map(k=>[k,({genre:'Genre motif',pulse:'Pedal pulse',octave:'Octave jump',ascending:'Ascending',descending:'Descending',pendulum:'Pendulum',ostinato:'Ostinato',callResponse:'Call & response'})[k]]));
for(const id of ['dbPgDensity','dbPgComplexity'])select(id,[...(id==='dbPgDensity'?[['genre','Style default']]:[]),...Array.from({length:21},(_,i)=>[String(i*5),i*5+'%']).filter(([v])=>id!=='dbPgDensity'||v!=='0')]);
let draft=null,previous=null,base='',dirty=false;
const status=message=>{el('dbPgStatus').textContent=message;};
const signature=()=>JSON.stringify([dbWalkerSnapshot(),arpTempo,arpRate,arpMode,currentEngine,dbGetMode()]);
const source=()=>dbWalkerSnapshot();
function current(){const p=source();draft={pattern:p,tempo:arpTempo,rate:arpRate,genre:'Current pattern',scale:'Unspecified',seed:p.physics.seed,gate:Math.round(arpGate*100)};previous=null;base=signature();dirty=false;el('dbPgSeed').value=draft.seed;paint();}
function rhythmDensity(){el('dbPgDensity').value='genre';}
function genreDefaults(){const g=profiles.find(p=>p.name===el('dbPgGenre').value);el('dbPgTempo').value=g.bpm;el('dbPgRate').value=g.rate;el('dbPgScale').value='genre';el('dbPgRange').value='genre';el('dbPgRhythm').value='genre';el('dbPgMelody').value='genre';select('dbPgFamily',[['auto','Auto · cycle through 6 phrases'],...phraseBank[g.name].map((p,i)=>[String(i),p.name])]);rhythmDensity();status('Genre defaults restored. Generate a new draft; deliberate locks remain active.');}
function paint(){
 const box=el('dbPgPreview');box.replaceChildren();if(!draft)return;
 const {pattern:p,genre,seed,tempo,rate}=draft;
 el('dbPgPreviewTitle').textContent=`${genre}${draft.family?" · "+draft.family:""} · ${p.length} steps · ${tempo} BPM · ${['','1/4','1/8','1/16','1/32'][rate]}`;
 el('dbPgPreviewInfo').textContent=`${p.steps.slice(0,p.length).filter(n=>n!==null).length} notes · seed ${seed} · relative to played root`;
 // Compact, non-interactive step cells: readable at narrow widths, no canvas or animation.
 for(let i=0;i<p.length;i++){const n=p.steps[i],a=p.articulation[i],cell=document.createElement('div');cell.className='db-pg-step'+(n===null?' rest':a.accent?' accent':'');const index=document.createElement('small'),pitch=document.createElement('strong'),velocity=document.createElement('small');index.textContent=String(i+1).padStart(2,'0');pitch.textContent=n===null?'—':(n>0?'+':'')+n;velocity.textContent=n===null?'REST':a.velocity+'%';cell.append(index,pitch,velocity);box.append(cell);}
 el('dbPgPrevious').disabled=!previous;el('dbPgApply').disabled=!dirty;
}
function open(){if(typeof dbWalkerSnapshot!=='function'){status('DreamWalker is unavailable.');return;}current();el('dbPgLength').value=String(draft.pattern.length);el('dbPgSeed').value=String(draft.seed);el('dbPgLockRhythm').checked=false;el('dbPgLockMelody').checked=false;el('dbPgTiming').checked=true;el('dbPgLength').disabled=false;status('Generate a draft. Nothing changes in the instrument until you apply it.');dialog.showModal();}
el('dbPgOpen').addEventListener('click',open);el('dbPgClose').addEventListener('click',()=>dialog.close());
el('dbPgGenre').addEventListener('change',genreDefaults);el('dbPgDefaults').addEventListener('click',genreDefaults);el('dbPgRhythm').addEventListener('change',rhythmDensity);el('dbPgGenre').value='Trance';genreDefaults();el('dbPgComplexity').value='35';
el('dbPgLockRhythm').addEventListener('change',()=>{const locked=el('dbPgLockRhythm').checked;el('dbPgLength').disabled=locked;if(locked)el('dbPgLength').value=String(source().length);});
function make(advance){try{let seed=integer(el('dbPgSeed').value,1,1,2147483647);if(advance)seed=seed%2147483647+1;el('dbPgSeed').value=seed;
 const next=generate({genre:el('dbPgGenre').value,family:el('dbPgFamily').value,scale:el('dbPgScale').value,rhythm:el('dbPgRhythm').value,melody:el('dbPgMelody').value,length:Number(el('dbPgLength').value),rate:el('dbPgRate').value,tempo:el('dbPgTempo').value,density:el('dbPgDensity').value,complexity:el('dbPgComplexity').value,range:el('dbPgRange').value,seed,lockRhythm:el('dbPgLockRhythm').checked,lockMelody:el('dbPgLockMelody').checked},source());
 const sig=signature();previous=base===sig?{draft,dirty}:null;draft={...next,gate:Math.round(arpGate*100)};base=sig;dirty=true;paint();status('Draft ready. Generate advances the seed; Repeat seed reproduces it. Locks refer to the current installed pattern.');
}catch(e){status(e.message);}}
el('dbPgSaveDraft').addEventListener('click',()=>{if(draft)window.dbPatternLibraryOpen(draft);});
el('dbPgGenerate').addEventListener('click',()=>make(true));el('dbPgRepeat').addEventListener('click',()=>make(false));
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
