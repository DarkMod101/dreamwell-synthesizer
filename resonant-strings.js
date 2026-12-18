/* Dream Binder 16.5 · Resonant Strings · Resonant Bass */
(function(root){'use strict';
const defaults=Object.freeze({rsPluck:34,rsHardness:36,rsWarmth:68,rsBody:55,rsDecay:62,rsDamping:44,rsDetail:0,rsRelease:50,rsMaterial:0,rsStringCount:6,rsPickup:50,rsTuning:0,rsTension:52,rsDrive:35,rsAmpEnabled:0,rsAmpModel:50,rsCabModel:75,rsAmpGain:60,rsAmpBass:50,rsAmpMid:50,rsAmpTreble:50,rsAmpPresence:50,rsAmpResonance:50,rsAmpGate:0,rsAmpLevel:65,rsBassArticulation:0});
const ids=Object.keys(defaults),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function normalize(s={}){return Object.fromEntries(ids.map(id=>{const n=Number(s[id]??defaults[id]);return [id,id==='rsMaterial'?(n>=250?300:n>=150?200:n>=50?100:0):id==='rsStringCount'?(Number(s.rsMaterial)>=250?(n>=5.5?6:n>=4.5?5:4):(n>=7.5?8:n>=6.5?7:6)):id==='rsBassArticulation'?(n>=75?100:n>=25?50:0):id==='rsPickup'?(n>=75?100:n>=25?50:0):(id==='rsTuning'||id==='rsAmpEnabled')?(n>=50?100:0):(id==='rsAmpModel'||id==='rsCabModel')?(Number.isFinite(n)?Math.round(clamp(n,0,100)/25)*25:defaults[id]):Number.isFinite(n)?Math.round(clamp(n,0,100)):defaults[id]];}));}
const presets=[
 ['nylon','The First String','Balanced nylon fingerstyle',[34,36,68,55,62,44]],
 ['candle','Candlelit Memories','Soft, warm fingerstyle',[45,13,88,76,48,68]],
 ['silk','Silken Moonlight','Rounded, slowly fading tones',[39,23,80,65,86,39]],
 ['glass','Silver Fingerprints','Bright bridge articulation',[14,67,29,35,61,30]],
 ['wood','Whispers in Rosewood','Short, woody and intimate',[30,32,75,92,28,73]],
 ['astral','A Distant Summer','Open, sustained cinematic pluck',[26,43,49,63,94,19]],
 ['ivory','Ivory Fingers','Gentle finger detail and a rounded wooden body',[42,20,79,69,67,46,25,62]],
 ['amber','Amber Reverie','Rich resonance and a soft lingering release',[38,26,83,83,82,35,18,79]],
 ['spanish','Midnight Courtyard','Defined bridge pluck and crisp string attack',[12,73,38,54,54,46,39,45]],
 ['muted','Quiet Footsteps','Short muted nylon articulation',[28,42,64,48,17,90,31,12]],
 ['crystal','The Crystal Veil','Bright harmonics and delicate finger detail',[17,46,26,41,85,24,32,70]],
 ['home','The Road Back Home','Warm cinematic fingerstyle with extended release',[48,17,89,77,90,23,21,85]],
 ["steel-first", "First Light", "Balanced steel acoustic with clear pick attack", [27, 52, 32, 61, 70, 34, 20, 50, 100]],
 ["steel-gold", "Golden Timber", "Warm spruce and rounded steel strings", [39, 35, 58, 78, 67, 44, 19, 64, 100]],
 ["steel-silver", "Silver Horizons", "Bright open-string harmonics", [15, 70, 18, 48, 82, 20, 25, 60, 100]],
 ["steel-road", "The Open Road", "Defined flatpick and woody body", [25, 65, 32, 82, 57, 43, 35, 48, 100]],
 ["steel-rain", "Rain on the Window", "Soft fingerpicked steel resonance", [44, 18, 65, 71, 74, 38, 23, 72, 100]],
 ["steel-dusk", "Dusk in December", "Dark and intimate acoustic tone", [42, 26, 77, 82, 52, 62, 16, 57, 100]],
 ["steel-sun", "Sunlit Courtyard", "Crisp and lively picking", [19, 78, 24, 63, 56, 33, 37, 45, 100]],
 ["steel-mute", "Quiet Railway", "Short palm-muted-inspired acoustic plucks", [24, 57, 55, 44, 15, 94, 28, 12, 100]],
 ["steel-stars", "Strings of Starlight", "Extended bright celestial harmonics", [18, 48, 21, 43, 95, 12, 15, 86, 100]],
 ["steel-mountain", "Mountain Echoes", "Full open acoustic body and long decay", [33, 51, 42, 89, 91, 18, 22, 78, 100]],
 ["steel-glass", "Glass & Timber", "Focused bridge tone and sharp definition", [10, 83, 15, 35, 63, 40, 45, 42, 100]],
 ["steel-home", "The Long Way Home", "Soft cinematic acoustic fingerstyle", [46, 22, 60, 84, 88, 25, 26, 87, 100]]
].map(([id,name,description,values])=>({id,name,description,family:values[8]===100?'Steel Acoustic':'Classical Nylon',settings:normalize(Object.fromEntries(ids.map((k,i)=>[k,values[i]??defaults[k]])))}));
presets.push(...[{"id": "metal-riff", "name": "Obsidian Riff", "genre": "Metal", "role": "Rhythm", "description": "Metal · Rhythm · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 18, "rsHardness": 82, "rsWarmth": 28, "rsBody": 58, "rsDecay": 56, "rsDamping": 60, "rsDetail": 35, "rsRelease": 35, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 0, "rsTension": 68, "rsDrive": 72}}, {"id": "metal-lead", "name": "Blade of Starlight", "genre": "Metal", "role": "Lead", "description": "Metal · Lead · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 29, "rsHardness": 64, "rsWarmth": 42, "rsBody": 68, "rsDecay": 94, "rsDamping": 12, "rsDetail": 19, "rsRelease": 84, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 0, "rsTension": 53, "rsDrive": 70}}, {"id": "djent-riff", "name": "Djent Machine", "genre": "Djent", "role": "Rhythm", "description": "Djent · Rhythm · 8-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 12, "rsHardness": 91, "rsWarmth": 24, "rsBody": 54, "rsDecay": 49, "rsDamping": 82, "rsDetail": 43, "rsRelease": 25, "rsMaterial": 200, "rsStringCount": 8, "rsPickup": 100, "rsTuning": 0, "rsTension": 76, "rsDrive": 76}}, {"id": "djent-lead", "name": "Fractured Geometry", "genre": "Djent", "role": "Lead", "description": "Djent · Lead · 7-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 22, "rsHardness": 75, "rsWarmth": 31, "rsBody": 65, "rsDecay": 90, "rsDamping": 18, "rsDetail": 22, "rsRelease": 79, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 50, "rsTuning": 0, "rsTension": 64, "rsDrive": 65}}, {"id": "industrial-riff", "name": "Industrial Forge", "genre": "Industrial Metal", "role": "Rhythm", "description": "Industrial Metal · Rhythm · 7-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 15, "rsHardness": 85, "rsWarmth": 36, "rsBody": 76, "rsDecay": 55, "rsDamping": 67, "rsDetail": 41, "rsRelease": 36, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 100, "rsTuning": 100, "rsTension": 67, "rsDrive": 80}}, {"id": "industrial-lead", "name": "Chrome Ascension", "genre": "Industrial Metal", "role": "Lead", "description": "Industrial Metal · Lead · 7-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 20, "rsHardness": 76, "rsWarmth": 30, "rsBody": 69, "rsDecay": 91, "rsDamping": 15, "rsDetail": 29, "rsRelease": 81, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 100, "rsTuning": 0, "rsTension": 60, "rsDrive": 77}}, {"id": "doom-riff", "name": "Doom Cathedral", "genre": "Doom Metal", "role": "Rhythm", "description": "Doom Metal · Rhythm · 8-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 35, "rsHardness": 65, "rsWarmth": 65, "rsBody": 89, "rsDecay": 94, "rsDamping": 24, "rsDetail": 24, "rsRelease": 72, "rsMaterial": 200, "rsStringCount": 8, "rsPickup": 50, "rsTuning": 100, "rsTension": 29, "rsDrive": 73}}, {"id": "doom-lead", "name": "Ashes of Eternity", "genre": "Doom Metal", "role": "Lead", "description": "Doom Metal · Lead · 7-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 41, "rsHardness": 48, "rsWarmth": 72, "rsBody": 91, "rsDecay": 100, "rsDamping": 7, "rsDetail": 18, "rsRelease": 94, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 0, "rsTuning": 100, "rsTension": 25, "rsDrive": 68}}, {"id": "indrock-riff", "name": "Mechanical Heart", "genre": "Industrial Rock", "role": "Rhythm", "description": "Industrial Rock · Rhythm · 6-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 19, "rsHardness": 78, "rsWarmth": 39, "rsBody": 70, "rsDecay": 65, "rsDamping": 49, "rsDetail": 40, "rsRelease": 48, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 100, "rsTension": 60, "rsDrive": 59}}, {"id": "indrock-lead", "name": "Signal Through Rust", "genre": "Industrial Rock", "role": "Lead", "description": "Industrial Rock · Lead · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 25, "rsHardness": 67, "rsWarmth": 46, "rsBody": 69, "rsDecay": 91, "rsDamping": 16, "rsDetail": 23, "rsRelease": 83, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 0, "rsTension": 50, "rsDrive": 60}}, {"id": "dark-riff", "name": "Cold Steel Covenant", "genre": "Dark Rock", "role": "Rhythm", "description": "Dark Rock · Rhythm · 6-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 30, "rsHardness": 58, "rsWarmth": 57, "rsBody": 76, "rsDecay": 79, "rsDamping": 30, "rsDetail": 22, "rsRelease": 62, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 100, "rsTension": 45, "rsDrive": 49}}, {"id": "dark-lead", "name": "Velvet Lead", "genre": "Dark Rock", "role": "Lead", "description": "Dark Rock · Lead · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 40, "rsHardness": 46, "rsWarmth": 71, "rsBody": 76, "rsDecay": 98, "rsDamping": 8, "rsDetail": 15, "rsRelease": 93, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 0, "rsTuning": 0, "rsTension": 37, "rsDrive": 46}}, {"id": "gothic-riff", "name": "Black Rose Cathedral", "genre": "Gothic Metal", "role": "Rhythm", "description": "Gothic Metal · Rhythm · 7-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 32, "rsHardness": 61, "rsWarmth": 60, "rsBody": 85, "rsDecay": 84, "rsDamping": 32, "rsDetail": 21, "rsRelease": 69, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 50, "rsTuning": 100, "rsTension": 38, "rsDrive": 61}}, {"id": "gothic-lead", "name": "Cinematic Sorrow", "genre": "Gothic Metal", "role": "Lead", "description": "Gothic Metal · Lead · 7-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 42, "rsHardness": 47, "rsWarmth": 69, "rsBody": 90, "rsDecay": 100, "rsDamping": 5, "rsDetail": 15, "rsRelease": 96, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 0, "rsTuning": 0, "rsTension": 35, "rsDrive": 53}}, {"id": "clean-neck", "name": "Moonlit Glass", "genre": "Clean / Ambient", "role": "Lead", "description": "Clean / Ambient · Lead · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 43, "rsHardness": 31, "rsWarmth": 57, "rsBody": 65, "rsDecay": 91, "rsDamping": 8, "rsDetail": 13, "rsRelease": 81, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 0, "rsTuning": 0, "rsTension": 46, "rsDrive": 0}}, {"id": "clean-bridge", "name": "Silver Circuit", "genre": "Clean / Ambient", "role": "Rhythm", "description": "Clean / Ambient · Rhythm · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 16, "rsHardness": 54, "rsWarmth": 28, "rsBody": 50, "rsDecay": 71, "rsDamping": 25, "rsDetail": 24, "rsRelease": 55, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 0, "rsTension": 60, "rsDrive": 0}}, {"id": "8-open", "name": "Crushing Eight", "genre": "Djent", "role": "Rhythm", "description": "Djent · Rhythm · 8-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 16, "rsHardness": 83, "rsWarmth": 32, "rsBody": 78, "rsDecay": 76, "rsDamping": 61, "rsDetail": 32, "rsRelease": 43, "rsMaterial": 200, "rsStringCount": 8, "rsPickup": 100, "rsTuning": 100, "rsTension": 48, "rsDrive": 83}}, {"id": "7-open", "name": "Seventh Resonance", "genre": "Metal", "role": "Rhythm", "description": "Metal · Rhythm · 7-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 27, "rsHardness": 69, "rsWarmth": 42, "rsBody": 82, "rsDecay": 86, "rsDamping": 32, "rsDetail": 24, "rsRelease": 64, "rsMaterial": 200, "rsStringCount": 7, "rsPickup": 50, "rsTuning": 0, "rsTension": 44, "rsDrive": 66}}, {"id": "6-lead", "name": "The Last Ember", "genre": "Dark Rock", "role": "Lead", "description": "Dark Rock · Lead · 6-string standard tuning", "family": "Electric Metal", "settings": {"rsPluck": 35, "rsHardness": 54, "rsWarmth": 56, "rsBody": 82, "rsDecay": 100, "rsDamping": 5, "rsDetail": 17, "rsRelease": 98, "rsMaterial": 200, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 0, "rsTension": 40, "rsDrive": 55}}, {"id": "8-lead", "name": "Infinite Descent", "genre": "Doom Metal", "role": "Lead", "description": "Doom Metal · Lead · 8-string drop tuning", "family": "Electric Metal", "settings": {"rsPluck": 38, "rsHardness": 54, "rsWarmth": 66, "rsBody": 94, "rsDecay": 100, "rsDamping": 8, "rsDetail": 20, "rsRelease": 95, "rsMaterial": 200, "rsStringCount": 8, "rsPickup": 0, "rsTuning": 100, "rsTension": 31, "rsDrive": 63}}].map(p=>({...p,settings:normalize(p.settings)})));
// Amp bank is additive: legacy presets remain in direct/preview mode.
const ampBank=[["metal-riff", "Iron Dominion", 50, 75, [69, 55, 51, 59, 58, 51, 25, 66]], ["metal-lead", "Crown of Embers", 50, 50, [65, 50, 68, 53, 55, 53, 0, 68]], ["djent-riff", "Obsidian Geometry", 50, 75, [65, 41, 57, 64, 64, 35, 38, 67]], ["djent-lead", "Prismatic Fracture", 50, 75, [61, 43, 66, 59, 62, 42, 5, 68]], ["industrial-riff", "Factory of Shadows", 75, 75, [72, 53, 60, 66, 66, 46, 32, 66]], ["industrial-lead", "Electric Ascension", 75, 50, [66, 47, 68, 56, 62, 47, 5, 68]], ["doom-riff", "Weight of Eternity", 100, 100, [73, 68, 62, 33, 33, 75, 0, 64]], ["doom-lead", "Cathedral of Ash", 100, 100, [65, 64, 76, 37, 42, 70, 0, 67]], ["indrock-riff", "Machines at Midnight", 25, 75, [69, 57, 61, 62, 61, 47, 19, 68]], ["indrock-lead", "Through the Static", 75, 50, [58, 50, 72, 56, 59, 48, 0, 69]], ["dark-riff", "Black Velvet Horizon", 25, 50, [54, 59, 58, 43, 43, 65, 0, 69]], ["dark-lead", "A Rose in the Void", 25, 50, [57, 52, 73, 42, 49, 64, 0, 70]], ["gothic-riff", "Cathedral of Night", 100, 100, [65, 61, 58, 40, 38, 69, 0, 65]], ["gothic-lead", "The Mourning Star", 50, 50, [61, 53, 74, 44, 48, 62, 0, 69]], ["clean-neck", "Moonlit Sanctuary", 0, 25, [24, 54, 55, 47, 42, 51, 0, 72]], ["clean-bridge", "Glass Transmission", 0, 50, [32, 48, 52, 62, 62, 45, 0, 72]]];
const ampKnobs=['rsAmpGain','rsAmpBass','rsAmpMid','rsAmpTreble','rsAmpPresence','rsAmpResonance','rsAmpGate','rsAmpLevel'];
for(const [base,name,amp,cab,knobs] of ampBank){const p=presets.find(x=>x.id===base);presets.push({...p,id:'amp-'+base,name,description:p.description+' · Amp + cabinet',settings:normalize({...p.settings,rsAmpEnabled:100,rsAmpModel:amp,rsCabModel:cab,...Object.fromEntries(ampKnobs.map((k,i)=>[k,knobs[i]]))})});}

presets.push(...[{"id": "bass-first", "name": "The Deep Foundation", "genre": "Fingerstyle", "role": "Rhythm", "description": "4-string · warm fingerstyle", "family": "Resonant Bass", "settings": {"rsPluck": 40, "rsHardness": 25, "rsWarmth": 67, "rsBody": 64, "rsDecay": 83, "rsDamping": 23, "rsDetail": 15, "rsRelease": 70, "rsTension": 47, "rsDrive": 0, "rsAmpGain": 32, "rsAmpBass": 58, "rsAmpMid": 53, "rsAmpTreble": 44, "rsAmpPresence": 42, "rsAmpResonance": 61, "rsAmpGate": 0, "rsAmpLevel": 70, "rsMaterial": 300, "rsStringCount": 4, "rsPickup": 0, "rsTuning": 0, "rsBassArticulation": 0, "rsAmpEnabled": 0, "rsAmpModel": 0, "rsCabModel": 0}}, {"id": "bass-velvet", "name": "Velvet Undertow", "genre": "Dark Rock", "role": "Rhythm", "description": "4-string · round neck pickup", "family": "Resonant Bass", "settings": {"rsPluck": 47, "rsHardness": 20, "rsWarmth": 81, "rsBody": 82, "rsDecay": 92, "rsDamping": 14, "rsDetail": 12, "rsRelease": 80, "rsTension": 38, "rsDrive": 0, "rsAmpGain": 30, "rsAmpBass": 64, "rsAmpMid": 55, "rsAmpTreble": 38, "rsAmpPresence": 36, "rsAmpResonance": 65, "rsAmpGate": 0, "rsAmpLevel": 70, "rsMaterial": 300, "rsStringCount": 4, "rsPickup": 0, "rsTuning": 0, "rsBassArticulation": 0, "rsAmpEnabled": 0, "rsAmpModel": 0, "rsCabModel": 0}}, {"id": "bass-iron", "name": "Iron Foundation", "genre": "Metal", "role": "Rhythm", "description": "5-string · aggressive pick", "family": "Resonant Bass", "settings": {"rsPluck": 18, "rsHardness": 80, "rsWarmth": 35, "rsBody": 58, "rsDecay": 72, "rsDamping": 53, "rsDetail": 38, "rsRelease": 38, "rsTension": 65, "rsDrive": 48, "rsAmpGain": 56, "rsAmpBass": 56, "rsAmpMid": 68, "rsAmpTreble": 57, "rsAmpPresence": 54, "rsAmpResonance": 52, "rsAmpGate": 18, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 5, "rsPickup": 100, "rsTuning": 0, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 50, "rsCabModel": 50}}, {"id": "bass-djent", "name": "Obsidian Pulse", "genre": "Djent", "role": "Rhythm", "description": "5-string · drop A · tight pick", "family": "Resonant Bass", "settings": {"rsPluck": 14, "rsHardness": 91, "rsWarmth": 28, "rsBody": 49, "rsDecay": 55, "rsDamping": 79, "rsDetail": 44, "rsRelease": 24, "rsTension": 72, "rsDrive": 48, "rsAmpGain": 56, "rsAmpBass": 49, "rsAmpMid": 71, "rsAmpTreble": 60, "rsAmpPresence": 56, "rsAmpResonance": 45, "rsAmpGate": 28, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 5, "rsPickup": 100, "rsTuning": 100, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 50, "rsCabModel": 50}}, {"id": "bass-forge", "name": "Subterranean Forge", "genre": "Industrial Metal", "role": "Rhythm", "description": "5-string · metallic growl", "family": "Resonant Bass", "settings": {"rsPluck": 23, "rsHardness": 80, "rsWarmth": 43, "rsBody": 68, "rsDecay": 70, "rsDamping": 54, "rsDetail": 45, "rsRelease": 45, "rsTension": 62, "rsDrive": 50, "rsAmpGain": 57, "rsAmpBass": 58, "rsAmpMid": 72, "rsAmpTreble": 53, "rsAmpPresence": 56, "rsAmpResonance": 55, "rsAmpGate": 18, "rsAmpLevel": 65, "rsMaterial": 300, "rsStringCount": 5, "rsPickup": 100, "rsTuning": 100, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 75, "rsCabModel": 50}}, {"id": "bass-doom", "name": "Gravity of Ash", "genre": "Doom Metal", "role": "Rhythm", "description": "5-string · drop A · sustained", "family": "Resonant Bass", "settings": {"rsPluck": 42, "rsHardness": 48, "rsWarmth": 76, "rsBody": 90, "rsDecay": 100, "rsDamping": 12, "rsDetail": 16, "rsRelease": 94, "rsTension": 28, "rsDrive": 44, "rsAmpGain": 53, "rsAmpBass": 66, "rsAmpMid": 58, "rsAmpTreble": 37, "rsAmpPresence": 37, "rsAmpResonance": 76, "rsAmpGate": 0, "rsAmpLevel": 67, "rsMaterial": 300, "rsStringCount": 5, "rsPickup": 50, "rsTuning": 100, "rsBassArticulation": 0, "rsAmpEnabled": 100, "rsAmpModel": 100, "rsCabModel": 100}}, {"id": "bass-rust", "name": "Rust Transmission", "genre": "Industrial Rock", "role": "Rhythm", "description": "4-string · pick rhythm", "family": "Resonant Bass", "settings": {"rsPluck": 26, "rsHardness": 74, "rsWarmth": 48, "rsBody": 68, "rsDecay": 73, "rsDamping": 46, "rsDetail": 33, "rsRelease": 47, "rsTension": 57, "rsDrive": 45, "rsAmpGain": 52, "rsAmpBass": 58, "rsAmpMid": 66, "rsAmpTreble": 54, "rsAmpPresence": 52, "rsAmpResonance": 54, "rsAmpGate": 10, "rsAmpLevel": 70, "rsMaterial": 300, "rsStringCount": 4, "rsPickup": 100, "rsTuning": 0, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 25, "rsCabModel": 50}}, {"id": "bass-rose", "name": "Rose Beneath the Earth", "genre": "Gothic Metal", "role": "Rhythm", "description": "5-string · open resonance", "family": "Resonant Bass", "settings": {"rsPluck": 36, "rsHardness": 42, "rsWarmth": 69, "rsBody": 84, "rsDecay": 94, "rsDamping": 17, "rsDetail": 17, "rsRelease": 85, "rsTension": 37, "rsDrive": 28, "rsAmpGain": 42, "rsAmpBass": 63, "rsAmpMid": 58, "rsAmpTreble": 40, "rsAmpPresence": 42, "rsAmpResonance": 66, "rsAmpGate": 0, "rsAmpLevel": 69, "rsMaterial": 300, "rsStringCount": 5, "rsPickup": 0, "rsTuning": 0, "rsBassArticulation": 0, "rsAmpEnabled": 100, "rsAmpModel": 100, "rsCabModel": 100}}, {"id": "bass-slap", "name": "Chrome Thunder", "genre": "Slap", "role": "Rhythm", "description": "4-string · slap and pop", "family": "Resonant Bass", "settings": {"rsPluck": 26, "rsHardness": 72, "rsWarmth": 25, "rsBody": 57, "rsDecay": 65, "rsDamping": 34, "rsDetail": 53, "rsRelease": 45, "rsTension": 58, "rsDrive": 0, "rsAmpGain": 30, "rsAmpBass": 53, "rsAmpMid": 48, "rsAmpTreble": 68, "rsAmpPresence": 64, "rsAmpResonance": 52, "rsAmpGate": 0, "rsAmpLevel": 67, "rsMaterial": 300, "rsStringCount": 4, "rsPickup": 50, "rsTuning": 0, "rsBassArticulation": 100, "rsAmpEnabled": 0, "rsAmpModel": 0, "rsCabModel": 0}}, {"id": "bass-slap6", "name": "Fractal Funk", "genre": "Slap", "role": "Rhythm", "description": "6-string · bright slap", "family": "Resonant Bass", "settings": {"rsPluck": 22, "rsHardness": 78, "rsWarmth": 29, "rsBody": 62, "rsDecay": 69, "rsDamping": 29, "rsDetail": 47, "rsRelease": 48, "rsTension": 59, "rsDrive": 0, "rsAmpGain": 30, "rsAmpBass": 56, "rsAmpMid": 52, "rsAmpTreble": 63, "rsAmpPresence": 63, "rsAmpResonance": 54, "rsAmpGate": 0, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 0, "rsBassArticulation": 100, "rsAmpEnabled": 0, "rsAmpModel": 0, "rsCabModel": 0}}, {"id": "bass-lead", "name": "Silver Undertow", "genre": "Lead", "role": "Lead", "description": "6-string · melodic bridge", "family": "Resonant Bass", "settings": {"rsPluck": 24, "rsHardness": 42, "rsWarmth": 43, "rsBody": 72, "rsDecay": 95, "rsDamping": 13, "rsDetail": 18, "rsRelease": 86, "rsTension": 49, "rsDrive": 22, "rsAmpGain": 41, "rsAmpBass": 51, "rsAmpMid": 72, "rsAmpTreble": 58, "rsAmpPresence": 56, "rsAmpResonance": 52, "rsAmpGate": 0, "rsAmpLevel": 69, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 0, "rsBassArticulation": 0, "rsAmpEnabled": 100, "rsAmpModel": 25, "rsCabModel": 50}}, {"id": "bass-lead-dark", "name": "Nocturnal Voice", "genre": "Lead", "role": "Lead", "description": "6-string · dark sustained lead", "family": "Resonant Bass", "settings": {"rsPluck": 42, "rsHardness": 32, "rsWarmth": 74, "rsBody": 86, "rsDecay": 100, "rsDamping": 8, "rsDetail": 14, "rsRelease": 96, "rsTension": 35, "rsDrive": 22, "rsAmpGain": 36, "rsAmpBass": 57, "rsAmpMid": 68, "rsAmpTreble": 40, "rsAmpPresence": 41, "rsAmpResonance": 63, "rsAmpGate": 0, "rsAmpLevel": 69, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 0, "rsTuning": 0, "rsBassArticulation": 0, "rsAmpEnabled": 100, "rsAmpModel": 100, "rsCabModel": 100}}, {"id": "bass-metal-lead", "name": "Veins of Iron", "genre": "Metal", "role": "Lead", "description": "6-string · distorted lead", "family": "Resonant Bass", "settings": {"rsPluck": 22, "rsHardness": 70, "rsWarmth": 37, "rsBody": 69, "rsDecay": 94, "rsDamping": 18, "rsDetail": 28, "rsRelease": 83, "rsTension": 61, "rsDrive": 45, "rsAmpGain": 55, "rsAmpBass": 50, "rsAmpMid": 72, "rsAmpTreble": 58, "rsAmpPresence": 54, "rsAmpResonance": 52, "rsAmpGate": 0, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 0, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 50, "rsCabModel": 50}}, {"id": "bass-djent-lead", "name": "Shattered Meridian", "genre": "Djent", "role": "Lead", "description": "6-string · defined lead", "family": "Resonant Bass", "settings": {"rsPluck": 17, "rsHardness": 75, "rsWarmth": 34, "rsBody": 64, "rsDecay": 91, "rsDamping": 25, "rsDetail": 30, "rsRelease": 75, "rsTension": 69, "rsDrive": 42, "rsAmpGain": 53, "rsAmpBass": 46, "rsAmpMid": 74, "rsAmpTreble": 61, "rsAmpPresence": 58, "rsAmpResonance": 45, "rsAmpGate": 6, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 0, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 50, "rsCabModel": 50}}, {"id": "bass-industrial-lead", "name": "Neon Excavation", "genre": "Industrial Metal", "role": "Lead", "description": "6-string · mechanical lead", "family": "Resonant Bass", "settings": {"rsPluck": 22, "rsHardness": 70, "rsWarmth": 43, "rsBody": 70, "rsDecay": 92, "rsDamping": 24, "rsDetail": 38, "rsRelease": 79, "rsTension": 60, "rsDrive": 44, "rsAmpGain": 53, "rsAmpBass": 52, "rsAmpMid": 73, "rsAmpTreble": 58, "rsAmpPresence": 59, "rsAmpResonance": 55, "rsAmpGate": 0, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 100, "rsTuning": 0, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 75, "rsCabModel": 50}}, {"id": "bass-doom-lead", "name": "Cathedral Below", "genre": "Doom Metal", "role": "Lead", "description": "6-string · resonant lead", "family": "Resonant Bass", "settings": {"rsPluck": 44, "rsHardness": 39, "rsWarmth": 72, "rsBody": 88, "rsDecay": 100, "rsDamping": 8, "rsDetail": 16, "rsRelease": 94, "rsTension": 28, "rsDrive": 34, "rsAmpGain": 46, "rsAmpBass": 64, "rsAmpMid": 69, "rsAmpTreble": 40, "rsAmpPresence": 40, "rsAmpResonance": 72, "rsAmpGate": 0, "rsAmpLevel": 68, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 0, "rsTuning": 100, "rsBassArticulation": 0, "rsAmpEnabled": 100, "rsAmpModel": 100, "rsCabModel": 100}}, {"id": "bass-rock-lead", "name": "Signal Below", "genre": "Industrial Rock", "role": "Lead", "description": "6-string · expressive lead", "family": "Resonant Bass", "settings": {"rsPluck": 28, "rsHardness": 60, "rsWarmth": 48, "rsBody": 70, "rsDecay": 92, "rsDamping": 17, "rsDetail": 25, "rsRelease": 81, "rsTension": 52, "rsDrive": 37, "rsAmpGain": 46, "rsAmpBass": 53, "rsAmpMid": 70, "rsAmpTreble": 55, "rsAmpPresence": 53, "rsAmpResonance": 56, "rsAmpGate": 0, "rsAmpLevel": 69, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 0, "rsBassArticulation": 50, "rsAmpEnabled": 100, "rsAmpModel": 25, "rsCabModel": 50}}, {"id": "bass-dark-lead", "name": "The Hollow Rose", "genre": "Dark Rock", "role": "Lead", "description": "6-string · singing lead", "family": "Resonant Bass", "settings": {"rsPluck": 38, "rsHardness": 35, "rsWarmth": 67, "rsBody": 80, "rsDecay": 100, "rsDamping": 10, "rsDetail": 15, "rsRelease": 93, "rsTension": 38, "rsDrive": 22, "rsAmpGain": 38, "rsAmpBass": 58, "rsAmpMid": 68, "rsAmpTreble": 43, "rsAmpPresence": 46, "rsAmpResonance": 61, "rsAmpGate": 0, "rsAmpLevel": 69, "rsMaterial": 300, "rsStringCount": 6, "rsPickup": 50, "rsTuning": 0, "rsBassArticulation": 0, "rsAmpEnabled": 100, "rsAmpModel": 25, "rsCabModel": 50}}].map(p=>({...p,settings:normalize(p.settings)})));
let settings={...defaults};
function read(){return {...settings};}
function paint(){if(typeof document==='undefined')return;for(const id of ids){const el=document.getElementById(id),out=document.getElementById(id+'Value');if(el)el.value=settings[id];if(out)out.textContent=settings[id]+'%';const dial=el?.closest('.rs16-dial');if(dial){dial.style.setProperty('--angle',(-135+settings[id]*2.7)+'deg');dial.style.setProperty('--amount',settings[id]*2.7+'deg');}}const p=presets.find(p=>ids.every(k=>p.settings[k]===settings[k]));const sel=document.getElementById('rsPreset');if(sel){for(const group of sel.querySelectorAll('optgroup'))group.hidden=group.label!==(settings.rsMaterial===300?'Resonant Bass':settings.rsMaterial===200?'Electric Metal':settings.rsMaterial===100?'Steel Acoustic':'Classical Nylon');sel.value=p?.id||'';}const panel=document.getElementById('rsPanel'),steel=settings.rsMaterial===100,bass=settings.rsMaterial===300,electric=settings.rsMaterial>=200;if(panel){panel.dataset.material=bass?'bass':electric?'electric':steel?'steel':'nylon';panel.setAttribute('aria-label','Resonant Strings '+(bass?'resonant bass':electric?'electric metal':steel?'steel acoustic':'classical nylon'));}const sub=document.getElementById('rsFamilyTitle'),note=document.getElementById('rsModelNote');if(sub)sub.textContent=(bass?'RESONANT BASS':electric?'ELECTRIC METAL ENGINE':steel?'STEEL ACOUSTIC':'CLASSICAL NYLON')+' · EVERY STRING CARRIES A MEMORY';if(note)note.textContent=bass?'MODEL / WOUND STRING MODES · FINGERSTYLE / PICK / SLAP · Bass amp voicings preserve low fundamentals. Changes apply to new notes. Play within the selected tuning range.':electric?'MODEL / DAMPED STRING MODES · DUAL HUMBUCKER · Amp/cab is optional; when enabled, it replaces per-voice preview drive. Changes apply to new notes. Play within the selected tuning range.':'MODEL / '+(steel?'STEEL · DISPERSIVE WAVEGUIDE':'NYLON')+' · 8 held voices · Finite string decay · Touch or MIDI keys. Drag knobs vertically or horizontally; double click to reset. Timbre shaping applies to the next note. The shared FX rack remains available.';for(const b of document.querySelectorAll('[data-rs-family]'))b.setAttribute('aria-pressed',String(({nylon:0,steel:100,electric:200,bass:300})[b.dataset.rsFamily]===settings.rsMaterial));for(const b of document.querySelectorAll('[data-rs-choice]'))b.setAttribute('aria-pressed',String(settings[b.dataset.rsChoice]===Number(b.dataset.rsValue)));const tuning=document.getElementById('rsTuningReadout');if(tuning)tuning.textContent=electric?openNotes(settings).map(n=>n[0]).join(' · '):'';
for(const el of document.querySelectorAll('[data-rs-electric]'))el.hidden=!electric;
for(const el of document.querySelectorAll('[data-rs-bass]'))el.hidden=!bass;
for(const el of document.querySelectorAll('[data-rs-guitar-only]'))el.hidden=bass;
const hero=document.getElementById('rsElectricHero');if(hero){const file=bass?`bass-matte-${settings.rsStringCount}.webp?v=16.5a`:'electric-metal-chassis.webp?v=16.3';if(!hero.getAttribute('src')?.endsWith(file))hero.src='assets/interface/resonant-strings/'+file;hero.alt=bass?'Matte black bass with fixed bridge on left, two soapbar pickups and fretboard on right':'Obsidian metal guitar with dual humbuckers';}
// Move the original live string canvas to the real bass hardware; keep its original home for other instruments.
if(canvas){const target=bass?document.getElementById('rsHeroWrap'):document.querySelector('#rsPanel .rs16-stringbed');if(target&&canvas.parentElement!==target){target.prepend(canvas);if(bass)target.append(canvas);const r=canvas.getBoundingClientRect();if(r.width&&r.height){canvas.width=Math.max(1,Math.min(1400,Math.round(r.width*1.6)));canvas.height=Math.max(1,Math.round(canvas.width*r.height/r.width));}draw();}}
const pickupTitle=document.getElementById('rsPickupTitle');if(pickupTitle)pickupTitle.textContent=bass?'BASS SOAPBAR PICKUPS':'DUAL HUMBUCKER';
const rackTitle=document.getElementById('rsAmpFamily');if(rackTitle)rackTitle.textContent=bass?'BASS-VOICED AMPLIFICATION':'ELECTRIC METAL';
for(const el of document.querySelectorAll('#rsAmpModel option'))el.textContent=(bass?['Deep Clean','Warm Tube Bass','Modern Bass Drive','Industrial Bass Forge','Doom Bass Resonance']:livingAmpNames)[Number(el.value)/25];
for(const el of document.querySelectorAll('#rsCabModel option'))el.textContent=(bass?bassCabNames:livingCabNames)[Number(el.value)/25];
for(const el of document.querySelectorAll('[data-rs-acoustic-label]')){const name=electric?el.dataset.rsElectricLabel:el.dataset.rsAcousticLabel;el.textContent=name;const inp=el.closest('label')?.querySelector('input');if(inp&&el.tagName==='SPAN')inp.setAttribute('aria-label',name);}
const ampStatus=document.getElementById('rsAmpStatus');if(ampStatus)ampStatus.textContent=settings.rsAmpEnabled?(bass?'BASS AMP ACTIVE · shared string processing':'AMP ACTIVE · shared chord processing'):(bass?'AMP BYPASSED · direct bass tone':'AMP BYPASSED · original electric tone');const preview=document.getElementById('rsDrive');if(preview){preview.disabled=electric&&settings.rsAmpEnabled===100;preview.closest('label')?.classList.toggle('rs164-disabled',preview.disabled);}if(canvas&&visible)draw();livingSync();}
function load(s){settings=normalize(s);paint();}
function seedRng(seed){let x=(seed|0)||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return ((x>>>0)/4294967296)*2-1;};}
// Finite, bounded fractional-delay string simulation. Render the vibrating string,
// then a parallel damped body model. No live recirculating WebAudio graph.
function renderNylon(sampleRate,frequency,raw,variant=0,velocityBand=1){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000||!Number.isFinite(frequency)||frequency<32||frequency>2100||frequency>sampleRate/8)return null;
 const s=normalize(raw),p=.08+.42*s.rsPluck/100,h=s.rsHardness/100,w=s.rsWarmth/100,b=s.rsBody/100,d=s.rsDamping/100;
 const t60=.48+3.25*s.rsDecay/100, duration=Math.min(4.2,t60+.35),N=Math.ceil(duration*sampleRate);
 const out=new Float32Array(N),period=sampleRate/frequency;
 // Single-pole loss filter in loop. Approximate group delay compensation at fundamental.
 const pole=.08+.54*w+.13*d,omega=2*Math.PI/period;
 const phase=Math.atan2(pole*Math.sin(omega),1-pole*Math.cos(omega));
 const delay=Math.max(3,period-phase/omega),len=Math.ceil(delay)+4,ring=new Float32Array(len);
 const rng=seedRng(Math.round(frequency*1000)+variant*123457+velocityBand*687);
 const loss=Math.exp(-Math.log(1000)/(frequency*t60));
 // Excite with a pluck-position-dependent triangular displacement and subtle pick noise.
 // Initialize one string period, not a periodic oscillator or a recorded instrument.
 for(let i=0;i<len;i++){const x=((i-len+delay)%delay+delay)%delay/delay;
   const shape=x<p?x/p:1-(x-p)/(1-p);ring[i]=(shape-.5)*1.1+(rng()*.13*(.15+h)*(.5+.25*velocityBand));}
 // Three parallel, stable bandpass body resonances (RBJ biquads).
 const modes=[[105,3.2,.47],[208,4.2,.30],[365,5.0,.23],[720,3.1,.12]].map(([f,Q,g])=>{
   const a=2*Math.PI*Math.min(f,sampleRate*.35)/sampleRate,alpha=Math.sin(a)/(2*Q),a0=1+alpha;
   return {b0:alpha/a0,b2:-alpha/a0,a1:-2*Math.cos(a)/a0,a2:(1-alpha)/a0,z1:0,z2:0,g};});
 // Optional finite fingertip contact texture; zero preserves the approved nylon waveform exactly.
 const detail=s.rsDetail/100,detailRng=detail?seedRng(Math.round(frequency*1777)+variant*91+velocityBand*17):null;let contactLP=0,priorNoise=0;
 let ix=0,lp=0,dc=0,prev=0,peak=0;const dcA=1-Math.exp(-2*Math.PI*19/sampleRate),attack=Math.max(1,Math.round(sampleRate*.0035)),tail=Math.round(sampleRate*.10);
 for(let i=0;i<N;i++){
   let r=ix-delay;while(r<0)r+=len;const k=Math.floor(r),frac=r-k,read=ring[k]*(1-frac)+ring[(k+1)%len]*frac;
   lp=(1-pole)*read+pole*lp;ring[ix]=lp*loss;ix=(ix+1)%len;
   dc+=dcA*(read-dc);const direct=read-dc, transient=(direct-prev)*(.16+h*.55);prev=direct;
   let resonant=0;for(const m of modes){const y=m.b0*direct+m.z1;m.z1=m.z2-m.a1*y;m.z2=m.b2*direct-m.a2*y;resonant+=m.g*y;}
   const attackEnv=Math.min(1,i/attack),tailEnv=Math.min(1,(N-1-i)/tail);
   let y=(direct*(.78-.28*b)+resonant*(.22+1.05*b)+transient)*attackEnv*tailEnv;
   if(detail&&i<sampleRate*.055){const noise=detailRng();contactLP+=.22*(noise-contactLP);const brush=contactLP-priorNoise;priorNoise=contactLP;const t=i/sampleRate;const e=Math.sin(Math.PI*Math.min(1,t/.055))*Math.exp(-t*85);y+=brush*e*detail*(.11+.08*h)*(.6+.2*velocityBand)*attackEnv;}
   if(!Number.isFinite(y))y=0;out[i]=y;peak=Math.max(peak,Math.abs(y));
 }
 const scale=Math.min(2.5,.72/Math.max(.001,peak));for(let i=0;i<N;i++)out[i]*=scale;
 return out;
}
// Steel: finite dispersive waveguide and six spruce-body modes.
function renderSteel(sampleRate,frequency,raw,variant=0,velocityBand=1){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000||!Number.isFinite(frequency)||frequency<32||frequency>2100||frequency>sampleRate/8)return null;
 const s=normalize(raw),p=.08+.42*s.rsPluck/100,h=s.rsHardness/100,w=s.rsWarmth/100,b=s.rsBody/100,d=s.rsDamping/100;
 const t60=.34+3.65*s.rsDecay/100, duration=Math.min(4.35,t60+.35),N=Math.ceil(duration*sampleRate);
 const out=new Float32Array(N),period=sampleRate/frequency;
 // Single-pole loss filter in loop. Approximate group delay compensation at fundamental.
 const pole=.035+.35*w+.24*d,omega=2*Math.PI/period;
 const ap=-.32+.20*w, apPhase=Math.atan2(Math.sin(omega),ap+Math.cos(omega))-Math.atan2(ap*Math.sin(omega),1+ap*Math.cos(omega));
 const phase=Math.atan2(pole*Math.sin(omega),1-pole*Math.cos(omega));
 const delay=Math.max(3,period-(phase+apPhase)/omega),len=Math.ceil(delay)+4,ring=new Float32Array(len);
 const rng=seedRng(Math.round(frequency*1000)+variant*123457+velocityBand*687);
 const loss=Math.exp(-Math.log(1000)/(frequency*t60));
 // Excite with a pluck-position-dependent triangular displacement and subtle pick noise.
 // Initialize one string period, not a periodic oscillator or a recorded instrument.
 for(let i=0;i<len;i++){const x=((i-len+delay)%delay+delay)%delay/delay;
   const shape=x<p?x/p:1-(x-p)/(1-p);ring[i]=(shape-.5)*1.04+(rng()*.23*(.12+h)*(.5+.25*velocityBand));}
 // Three parallel, stable bandpass body resonances (RBJ biquads).
 const modes=[[98,4.5,.42],[188,5.1,.34],[278,5.8,.27],[410,5.0,.19],[760,4.2,.14],[1260,3.5,.07]].map(([f,Q,g])=>{
   const a=2*Math.PI*Math.min(f,sampleRate*.35)/sampleRate,alpha=Math.sin(a)/(2*Q),a0=1+alpha;
   return {b0:alpha/a0,b2:-alpha/a0,a1:-2*Math.cos(a)/a0,a2:(1-alpha)/a0,z1:0,z2:0,g};});
 // Optional finite fingertip contact texture; zero preserves the approved nylon waveform exactly.
 const detail=s.rsDetail/100,detailRng=detail?seedRng(Math.round(frequency*1777)+variant*91+velocityBand*17):null;let contactLP=0,priorNoise=0;
 let ix=0,lp=0,dc=0,prev=0,peak=0,apIn=0,apOut=0;const dcA=1-Math.exp(-2*Math.PI*19/sampleRate),attack=Math.max(1,Math.round(sampleRate*.0018)),tail=Math.round(sampleRate*.10);
 for(let i=0;i<N;i++){
   let r=ix-delay;while(r<0)r+=len;const k=Math.floor(r),frac=r-k,read=ring[k]*(1-frac)+ring[(k+1)%len]*frac;
   lp=(1-pole)*read+pole*lp;const dispersed=ap*lp+apIn-ap*apOut;apIn=lp;apOut=dispersed;ring[ix]=dispersed*loss;ix=(ix+1)%len;
   dc+=dcA*(read-dc);const direct=read-dc, transient=(direct-prev)*(.26+h*.88);prev=direct;
   let resonant=0;for(const m of modes){const y=m.b0*direct+m.z1;m.z1=m.z2-m.a1*y;m.z2=m.b2*direct-m.a2*y;resonant+=m.g*y;}
   const attackEnv=Math.min(1,i/attack),tailEnv=Math.min(1,(N-1-i)/tail);
   let y=(direct*(.84-.29*b)+resonant*(.24+1.18*b)+transient)*attackEnv*tailEnv;
   if(detail&&i<sampleRate*.055){const noise=detailRng();contactLP+=.22*(noise-contactLP);const brush=contactLP-priorNoise;priorNoise=contactLP;const t=i/sampleRate;const e=Math.sin(Math.PI*Math.min(1,t/.055))*Math.exp(-t*85);y+=brush*e*detail*(.16+.13*h)*(.6+.2*velocityBand)*attackEnv;}
   if(!Number.isFinite(y))y=0;out[i]=y;peak=Math.max(peak,Math.abs(y));
 }
 const scale=Math.min(2.5,.72/Math.max(.001,peak));for(let i=0;i<N;i++)out[i]*=scale;
 return out;
}
// Finite modal string model: spatial pluck and dual humbucker sensing, independent tension / damping.
function openNotes(s){if(s.rsMaterial===300){const ns=[['E1',28],['A1',33],['D2',38],['G2',43]];if(s.rsStringCount>=5)ns.unshift(['B0',23]);if(s.rsStringCount===6)ns.push(['C3',48]);if(s.rsTuning===100)ns[0]=s.rsStringCount>=5?['A0',21]:['D1',26];return ns;}const notes=[['E2',40],['A2',45],['D3',50],['G3',55],['B3',59],['E4',64]];if(s.rsStringCount>=7)notes.unshift(['B1',35]);if(s.rsStringCount===8)notes.unshift(['F#1',30]);if(s.rsTuning===100){const n=notes[0][1]-2;notes[0]=[({28:'E1',33:'A1',38:'D2'})[n],n];}return notes;}
function stringIndex(f,s){const midi=69+12*Math.log2(f/440),ns=openNotes(s);let idx=-1;for(let i=0;i<ns.length;i++)if(midi>=ns[i][1]-.08)idx=i;return idx;}
function renderElectric(sr,f,raw,variant=0,band=1){
 if(!Number.isFinite(sr)||sr<8000||sr>192000||!Number.isFinite(f)||f<32||f>2100||f>sr/8)return null;
 const s=normalize(raw),idx=stringIndex(f,s);if(idx<0)return null;
 const t=s.rsTension/100,mu=s.rsDamping/100,h=s.rsHardness/100,w=s.rsWarmth/100,b=s.rsBody/100,d=s.rsDecay/100,drive=s.rsDrive/100,detail=s.rsDetail/100;
 const low=(s.rsStringCount-1-idx)/(s.rsStringCount-1),p=.08+.34*s.rsPluck/100, open=440*2**((openNotes(s)[idx][1]-69)/12), fret=Math.max(1,f/open), stiffness=(.000012+.000065*t)*(1+.7*low)*fret*fret;
 // Tension changes stiffness, loss and pick response, not the target note's pitch. Muting reduces tail independently.
 const t60=(.42+4.65*d)*(1.12-.22*t)*(1+.15*low)/(1+9*mu*mu*mu), duration=Math.min(5.25,t60+.22),N=Math.ceil(sr*duration),out=new Float32Array(N);
 const modes=Math.min(40,Math.floor(sr*.39/f)),rng=seedRng(Math.round(f*1000)+variant*54119+band*191), attack=Math.max(1,Math.round(sr*(.0012+.0024*(1-h)))),tail=Math.max(1,Math.round(sr*.065));
 const state=[];for(let n=1;n<=modes;n++){
  const fn=f*n*Math.sqrt((1+stiffness*n*n)/(1+stiffness));if(fn>sr*.40)break;
  const neck=Math.sin(Math.PI*n*.225/fret)*Math.cos(Math.PI*n*.018/fret),bridge=Math.sin(Math.PI*n*.075/fret)*Math.cos(Math.PI*n*.013/fret);
  const pick=s.rsPickup===0?neck:s.rsPickup===100?bridge:(neck+bridge)*.58;
  const amp=Math.sin(Math.PI*n*p)*pick/Math.pow(n,1.04+w*.50-h*.20)*(1+(.09*rng()));
  const loss=Math.exp(-Math.log(1000)*(1+(.035+.12*w+.2*mu)*Math.pow(n-1,1.2))/(t60*sr));
  const theta=2*Math.PI*fn/sr,phase=.025*rng();state.push({x:amp*Math.sin(phase),y:amp*Math.cos(phase),c:Math.cos(theta)*loss,q:Math.sin(theta)*loss});
 }
 // Stable parallel body / pickup color, no recursive graph or unbounded feedback.
 const lpA=1-Math.exp(-2*Math.PI*Math.min(sr*.38,2400+3300*(1-w)+1200*h)/sr),bodyA=1-Math.exp(-2*Math.PI*(95+80*t)/sr),dcA=1-Math.exp(-2*Math.PI*22/sr),cabA=1-Math.exp(-2*Math.PI*Math.min(sr*.35,3200+1600*h)/sr);
 let lp=0,body=0,dc=0,cab=0,noiseLP=0,peak=0;const driveGain=1+drive*12;
 for(let i=0;i<N;i++){let x=0;for(const m of state){let a=m.x*m.c+m.y*m.q;m.y=m.y*m.c-m.x*m.q;m.x=a;x+=a;}
  if(i<sr*.035){const v=rng();noiseLP+=.28*(v-noiseLP);x+=(v-noiseLP)*Math.exp(-i/(sr*.0065))*(.008+.045*h+.018*detail)*(.65+.2*band);}
  body+=bodyA*(x-body);lp+=lpA*(x-lp);let y=lp*(.88+.12*h)+body*b*(.3+.3*low);dc+=dcA*(y-dc);y-=dc;
  // Optional per-voice drive preview; shared amp/cab modeling will come in 16.4.
  if(drive>0){const z=y*driveGain;const shaped=z/(1+Math.abs(z));cab+=cabA*(shaped-cab);y=y*(1-drive*.78)+cab*drive*.78;}
  y*=Math.min(1,i/attack)*Math.min(1,(N-1-i)/tail);if(!Number.isFinite(y))y=0;out[i]=y;peak=Math.max(peak,Math.abs(y));
 }
 const scale=Math.min(3,.66/Math.max(.001,peak));for(let i=0;i<N;i++)out[i]*=scale;return out;
}
// Bass-specific wound-string modal model. All modes decay; no live feedback.
function renderBass(sr,f,raw,variant=0,band=1){
 if(!Number.isFinite(sr)||sr<8000||sr>192000||!Number.isFinite(f)||f<27||f>1300||f>sr/8)return null;
 const s=normalize(raw),idx=stringIndex(f,s);if(idx<0)return null;
 const t=s.rsTension/100,m=s.rsDamping/100,h=s.rsHardness/100,w=s.rsWarmth/100,b=s.rsBody/100,d=s.rsDecay/100,detail=s.rsDetail/100,drive=s.rsDrive/100,art=s.rsBassArticulation;
 const low=(s.rsStringCount-1-idx)/(s.rsStringCount-1),open=440*2**((openNotes(s)[idx][1]-69)/12),fret=Math.max(1,f/open),p=.09+.38*s.rsPluck/100,stiff=(.000007+.000038*t)*(1+.65*low)*fret*fret;
 const t60=(.65+5.0*d)*(1.13-.22*t)*(1+.22*low)/(1+8*m*m*m),N=Math.ceil(sr*Math.min(6,t60+.22)),out=new Float32Array(N),rng=seedRng(Math.round(f*1733)+variant*73129+band*113);
 const pick=art===50,slap=art===100,attack=Math.max(1,Math.round(sr*(slap?.0011:pick?.0018:.0045)*(1.2-.4*h))),tail=Math.max(1,Math.round(sr*.065));
 const state=[];for(let n=1;n<=Math.min(36,Math.floor(sr*.38/f));n++){
  const fn=f*n*Math.sqrt((1+stiff*n*n)/(1+stiff));if(fn>sr*.39)break;
  const neck=Math.sin(Math.PI*n*.24/fret)*Math.cos(Math.PI*n*.021/fret),bridge=Math.sin(Math.PI*n*.095/fret)*Math.cos(Math.PI*n*.015/fret),sensor=s.rsPickup===0?neck:s.rsPickup===100?bridge:(neck+bridge)*.62;
  const boost=slap?(n===1?1.0:1.30+Math.min(n,8)*.05):pick?(n===1?1:1.20):1;
  const amplitude=(n===1?.48+.28*(1-w):Math.sin(Math.PI*n*p)*sensor*boost/Math.pow(n,1.02+w*.66-(pick?.12:slap?.26:0)))*(1+.04*rng());
  const loss=Math.exp(-Math.log(1000)*(1+(.025+.12*w+.23*m+(slap?.035:0))*Math.pow(n-1,1.12))/(t60*sr));
  const a=2*Math.PI*fn/sr,phase=.02*rng();state.push({x:amplitude*Math.sin(phase),y:amplitude*Math.cos(phase),c:Math.cos(a)*loss,q:Math.sin(a)*loss});
 }
 const lpA=1-Math.exp(-2*Math.PI*Math.min(sr*.38,2200+3700*(1-w)+(slap?1600:0))/sr),bodyA=1-Math.exp(-2*Math.PI*(105+60*t)/sr),dcA=1-Math.exp(-2*Math.PI*13/sr),cabA=1-Math.exp(-2*Math.PI*Math.min(sr*.35,2200+1600*h)/sr);
 let lp=0,body=0,dc=0,cab=0,noiseLP=0,peak=0;
 for(let i=0;i<N;i++){let x=0;for(const v of state){const a=v.x*v.c+v.y*v.q;v.y=v.y*v.c-v.x*v.q;v.x=a;x+=a;}
  if(i<sr*.045){const z=rng();noiseLP+=.24*(z-noiseLP);const tt=i/sr;const click=(slap?.16:pick?.075:.018)*(.35+.65*h)+detail*.035;x+=(z-noiseLP)*Math.exp(-tt/(slap?.008:pick?.005:.004))*click*(.7+.18*band);if(slap)x+=Math.sin(2*Math.PI*1250*tt)*Math.exp(-tt/.006)*.055*h;}
  body+=bodyA*(x-body);lp+=lpA*(x-lp);let y=lp+body*b*(.18+.28*low);dc+=dcA*(y-dc);y-=dc;
  if(drive>0){const z=y*(1+drive*6);cab+=cabA*(Math.tanh(z)-cab);y=y*(1-drive*.52)+cab*drive*.52;}
  y*=Math.min(1,i/attack)*Math.min(1,(N-1-i)/tail);if(!Number.isFinite(y))y=0;out[i]=y;peak=Math.max(peak,Math.abs(y));
 }const scale=Math.min(2,.66/Math.max(.001,peak));for(let i=0;i<N;i++)out[i]*=scale;return out;
}
function render(sampleRate,frequency,raw,variant=0,velocityBand=1){const m=normalize(raw).rsMaterial;return m===300?renderBass(sampleRate,frequency,raw,variant,velocityBand):m===200?renderElectric(sampleRate,frequency,raw,variant,velocityBand):m===100?renderSteel(sampleRate,frequency,raw,variant,velocityBand):renderNylon(sampleRate,frequency,raw,variant,velocityBand);}


// Shared, feed-forward electric amp stage. No audio graph feedback connections.
// The speaker models are synthetic frequency responses, not captured commercial IRs.
const ampProfiles=[
 {gain:2.2,post:1.3,bias:.035,cut:44,mid:850,midDb:1,top:7800,sag:.08}, // clean
 {gain:7,post:2,bias:.10,cut:64,mid:950,midDb:1.5,top:6200,sag:.16}, // crunch
 {gain:13,post:2.5,bias:.045,cut:91,mid:1150,midDb:-1,top:6700,sag:.09}, // modern
 {gain:11,post:2.8,bias:.13,cut:79,mid:1350,midDb:2.5,top:5900,sag:.12}, // industrial
 {gain:10,post:2.1,bias:.17,cut:43,mid:570,midDb:2.5,top:4500,sag:.25} // doom
];
const cabinetProfiles=[null,
 {hp:65,lp:5700,low:115,lowDb:1.2,mid:840,midDb:1.8,peak:2350,peakDb:1.8,notch:4100,notchDb:-2.4,reflection:.09,delay:.0016},
 {hp:57,lp:5200,low:105,lowDb:2,mid:690,midDb:1,peak:2100,peakDb:2.2,notch:3700,notchDb:-3,reflection:.12,delay:.0019},
 {hp:72,lp:5500,low:105,lowDb:2.5,mid:510,midDb:-2,peak:2550,peakDb:2.8,notch:4050,notchDb:-4,reflection:.13,delay:.0023},
 {hp:46,lp:4200,low:83,lowDb:3,mid:470,midDb:2,peak:1750,peakDb:1,notch:3150,notchDb:-3.5,reflection:.16,delay:.0027}];
const bassAmpProfiles=[
 {gain:1.5,post:1.1,bias:.018,cut:22,mid:520,midDb:1,top:7500,sag:.05},
 {gain:3.7,post:1.6,bias:.07,cut:25,mid:620,midDb:1.5,top:5900,sag:.12},
 {gain:6.2,post:1.9,bias:.04,cut:30,mid:790,midDb:1.0,top:6500,sag:.07},
 {gain:6.8,post:2.0,bias:.09,cut:29,mid:1050,midDb:2,top:5800,sag:.11},
 {gain:5.6,post:1.6,bias:.12,cut:20,mid:390,midDb:1.8,top:4200,sag:.20}];
// 16.5b: original bass speaker voicings, preserving the existing preset slot values.
// Synthetic, feed-forward frequency responses; not measurements of branded cabinets.
const bassCabinetProfiles=[null,
 {hp:24,lp:3900,low:65,lowDb:2.8,mid:300,midDb:0.6,peak:1350,peakDb:0.5,notch:2700,notchDb:-2.0,reflection:.07,delay:.0018}, // 1x15 deep
 {hp:30,lp:5700,low:85,lowDb:1.1,mid:620,midDb:1.6,peak:2400,peakDb:1.7,notch:3900,notchDb:-2.5,reflection:.08,delay:.0014}, // 2x10 punch
 {hp:26,lp:5100,low:75,lowDb:1.8,mid:530,midDb:0.4,peak:2050,peakDb:2.0,notch:3500,notchDb:-2.8,reflection:.10,delay:.0018}, // 4x10 modern
 {hp:23,lp:4200,low:62,lowDb:2.4,mid:420,midDb:1.8,peak:1650,peakDb:1.2,notch:3200,notchDb:-3.0,reflection:.12,delay:.0024}]; // 8x10 wall
const ampBuses=new WeakMap();
const ampIds=ids.filter(k=>k.startsWith('rsAmp')||k==='rsCabModel');
function createAmpGraph(ctx,raw,outputs=[]){
 const s=normalize(raw),bass=s.rsMaterial===300,p=(bass?bassAmpProfiles:ampProfiles)[s.rsAmpModel/25],cab=(bass?bassCabinetProfiles:cabinetProfiles)[s.rsCabModel/25],nodes=[];
 const own=n=>(nodes.push(n),n),gain=v=>{let n=own(ctx.createGain());n.gain.value=v;return n;};
 const freq=f=>Math.max(20,Math.min(ctx.sampleRate*.43,f));
 const filter=(type,f,Q=.707,db=0)=>{let n=own(ctx.createBiquadFilter());n.type=type;n.frequency.value=freq(f);n.Q.value=Q;n.gain.value=db;return n;};
 const shape=(fn,over='none')=>{const n=own(ctx.createWaveShaper()),a=new Float32Array(2049);for(let i=0;i<a.length;i++){const x=2*i/(a.length-1)-1;a[i]=fn(x);}n.curve=a;n.oversample=over;return n;};
 const input=gain(1),u=k=>s[k]/100,eq=k=>(s[k]-50)*.14;let last=input;
 const append=n=>{last.connect(n);last=n;return n;};
 append(filter('highpass',p.cut,.707));
 // Continuous downwards expansion (not a hard mute or envelope detector).
 if(s.rsAmpGate>0){const th=.0008+.017*u('rsAmpGate')**2;append(shape(x=>x*(.12+.88*(1-Math.exp(-((Math.abs(x)/th)**2))))));}
 append(filter('lowshelf',bass?80:165,.707,-3+u('rsAmpResonance')*3));
 append(gain(p.gain*(.18+u('rsAmpGain')*1.35)));
 append(shape(x=>{const z=x*2.0;return (Math.tanh(z+p.bias)-Math.tanh(p.bias))/(1+Math.abs(Math.tanh(p.bias)));},'2x'));
 append(filter('highpass',bass?19:38,.707));append(filter('lowpass',p.top,.707));
 append(gain(p.post*(.55+.60*u('rsAmpGain'))));
 append(shape(x=>{const y=x*(1.25-p.sag*Math.abs(x));return Math.tanh(y);},'2x'));
 append(filter('highpass',bass?15:26,.707));
 append(filter('lowshelf',bass?85:145,.707,eq('rsAmpBass')));append(filter('peaking',p.mid,.82,p.midDb+eq('rsAmpMid')));
 append(filter('highshelf',2200,.707,eq('rsAmpTreble')));append(filter('highshelf',3900,.707,eq('rsAmpPresence')*.75));
 append(filter('peaking',bass?65:105,1.05,eq('rsAmpResonance')*.78));
 if(cab){append(filter('highpass',cab.hp,.707));append(filter('lowshelf',cab.low,.707,cab.lowDb));append(filter('peaking',cab.mid,1.0,cab.midDb));append(filter('peaking',cab.peak,1.1,cab.peakDb));append(filter('peaking',cab.notch,1.45,cab.notchDb));append(filter('lowpass',cab.lp,.707));append(filter('lowpass',cab.lp*1.18,.707));
  const source=last,sum=gain(1),direct=gain(1-cab.reflection),tap=own(ctx.createDelay(.012)),tapGain=gain(cab.reflection);tap.delayTime.value=cab.delay;source.connect(direct);direct.connect(sum);source.connect(tap);tap.connect(tapGain);tapGain.connect(sum);last=sum;
 }else{append(filter('lowpass',10500,.707));} // direct still has anti-fizz filtering
 // Smooth bounded output before the existing atmospheric FX; not acoustic SPL protection.
 append(gain(.72*u('rsAmpLevel')));append(shape(x=>.34*Math.tanh(x/.34)));const output=last;
 for(const target of new Set(outputs.filter(Boolean)))output.connect(target);
 return {input,output,nodes,dispose(){for(const n of nodes)try{n.disconnect();}catch(_){}},refs:0};
}
// One additional shared ceiling for simultaneous amp profiles feeding the same targets.
function acquireAmp(ctx,s,targets){let hubs=ampBuses.get(ctx);if(!hubs){hubs=new Set();ampBuses.set(ctx,hubs);}let hub=[...hubs].find(x=>x.targets.length===targets.length&&targets.every(t=>x.targets.includes(t)));
 if(!hub){const input=ctx.createGain(),guard=ctx.createWaveShaper(),curve=new Float32Array(2049);for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.25?a:.25+.23*Math.tanh((a-.25)/.23));}guard.curve=curve;input.connect(guard);for(const target of targets)guard.connect(target);hub={input,guard,targets,buses:new Set(),owner:hubs};hubs.add(hub);}
 const key=(s.rsMaterial===300?'bass|':'')+ampIds.map(k=>s[k]).join('|');let b=[...hub.buses].find(x=>x.key===key);
 if(!b){b=createAmpGraph(ctx,s,[hub.input]);b.key=key;b.hub=hub;hub.buses.add(b);}b.refs++;return b;}
function releaseAmp(b){if(--b.refs<=0){const h=b.hub;h.buses.delete(b);b.dispose();if(!h.buses.size){h.owner.delete(h);try{h.input.disconnect();h.guard.disconnect();}catch(_){}}}}
const stringIds=ids.filter(k=>!k.startsWith('rsAmp')&&k!=='rsCabModel');
const caches=new WeakMap(),voices=new Set();let sequence=0;
const CAP=8,HARD_CAP=12,CACHE_BYTES=5*1024*1024;
function buffer(ctx,f,s,variant,band){let c=caches.get(ctx);if(!c){c={map:new Map(),bytes:0};caches.set(ctx,c);}const key=[f.toFixed(4),...stringIds.map(k=>s[k]),variant,band].join('|');
 if(c.map.has(key)){const e=c.map.get(key);c.map.delete(key);c.map.set(key,e);return e.buffer;}
 const a=render(ctx.sampleRate,f,s,variant,band);if(!a)return null;const buf=ctx.createBuffer(1,a.length,ctx.sampleRate);buf.copyToChannel(a,0);
 while(c.bytes+a.byteLength>CACHE_BYTES&&c.map.size){const k=c.map.keys().next().value;c.bytes-=c.map.get(k).bytes;c.map.delete(k);}
 if(a.byteLength<=CACHE_BYTES){c.map.set(key,{buffer:buf,bytes:a.byteLength});c.bytes+=a.byteLength;}return buf;
}
function create(ctx,frequency,raw,velocity=1,when=null,outputs=[],weight=1){
 const s=normalize(raw),now=ctx.currentTime;if(!Number.isFinite(frequency)||frequency<(s.rsMaterial===300?27:32)||frequency>(s.rsMaterial===300?1300:2100))return null;
 if(s.rsMaterial>=200&&stringIndex(frequency,s)<0)return null;velocity=clamp(Number(velocity)||1,.03,1);weight=clamp(Number(weight)||0,0,1);
 const playing=[...voices].filter(v=>v.ctx===ctx&&!v.releasing);if(playing.length>=CAP)playing[0].steal();
 if([...voices].filter(v=>v.ctx===ctx).length>=HARD_CAP)return null;
 const band=velocity<.4?0:velocity<.75?1:2,variant=(sequence++)%2;
 const amplified=s.rsMaterial>=200&&s.rsAmpEnabled===100;
 const buf=buffer(ctx,frequency,amplified?{...s,rsDrive:0}:s,variant,band);if(!buf)return null;
 const src=ctx.createBufferSource(),amp=ctx.createGain(),mix=ctx.createGain();src.buffer=buf;
 const start=Math.max(ctx.currentTime+.003,Number.isFinite(when)?when:0),level=.19*Math.pow(velocity,.7);
 amp.gain.value=level;mix.gain.value=weight;src.connect(amp);amp.connect(mix);
 const targets=[...new Set(outputs.filter(Boolean))],bus=amplified?acquireAmp(ctx,s,targets):null;
 if(bus)mix.connect(bus.input);else for(const output of targets)mix.connect(output);
 const voice={ctx,frequency,visualBus:bus,visualAmpModel:s.rsAmpModel,visualCabModel:s.rsCabModel,stringMaterial:s.rsMaterial,stringCount:s.rsStringCount,stringIndex:s.rsMaterial>=200?stringIndex(frequency,s):-1,src,amp,gain:mix,start,level,releasing:false,ended:false,stopAt:start+buf.duration,release,steal:()=>release(null,.024)};
 function cleanup(){if(voice.ended)return;voice.ended=true;voices.delete(voice);for(const n of [src,amp,mix])try{n.disconnect();}catch(_){}src.onended=null;if(bus)releaseAmp(bus);voice.onDone?.();}
 function release(at=null,seconds=(s.rsRelease<=50?.025+.075*s.rsRelease/50:.10+.15*(s.rsRelease-50)/50)){if(voice.ended)return;const t=Math.max(ctx.currentTime,Number.isFinite(at)?at:0),end=t+seconds;if(end>=voice.stopAt)return;
   if(voice.releasing&&voice.releaseStart<=t){if(end>=voice.stopAt)return;}
   const g=amp.gain;let held=level;if(voice.releasing&&t>voice.releaseStart)held=level*clamp((voice.stopAt-.008-t)/Math.max(.001,voice.stopAt-.008-voice.releaseStart),0,1);
   g.cancelScheduledValues(t);g.setValueAtTime(t<start?0:held,t);g.linearRampToValueAtTime(0,end);voice.releasing=true;voice.releaseStart=t;voice.stopAt=end+.008;try{src.stop(voice.stopAt);}catch(_){} }
 voices.add(voice);src.onended=cleanup;try{src.start(start);}catch(e){cleanup();throw e;}kick();livingKick();return voice;
}
function panic(ctx){for(const v of [...voices])if(!ctx||v.ctx===ctx)v.steal();}
let canvas=null,visible=false,frame=0,last=0,resizeObserver=null,intersection=null;
function draw(ms=0){if(!canvas)return;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);const list=[...voices].filter(v=>!v.ended&&v.ctx.currentTime>=v.start);const electric=settings.rsMaterial>=200, count=electric?settings.rsStringCount:6,opens=electric?openNotes(settings).map(n=>440*2**((n[1]-69)/12)):[82.41,110,146.83,196,246.94,329.63];
 for(let i=0;i<count;i++){let strength=0;for(const v of list){if(settings.rsMaterial===300&&(v.stringMaterial!==300||v.stringCount!==count))continue;let k=0;for(let j=0;j<count;j++)if(v.frequency>=opens[j]*.995)k=j;if(electric&&v.stringMaterial===settings.rsMaterial&&v.stringCount===count)k=v.stringIndex;if(k!==i)continue;const age=v.ctx.currentTime-v.start;strength=Math.max(strength,Math.exp(-age*2)*(v.releasing?.25:1));}
 if(settings.rsMaterial===300){
 // Exact saddle exits from each WebP variant. Preserve the narrowing string spacing toward the neck.
 const starts={4:[96.56,155.65,214.79,274.04],5:[91.05,139.52,185.72,232.98,280.43],6:[89,132,171.5,210.5,248,285.5]}[count];
 const ends={4:[111,162,213,264],5:[103,145,187,229,271],6:[99,136.5,171.5,205.5,240,278.5]}[count];
 const x0=w*500/2172,x1=w,y0=h*starts[i]/362,y1=h*ends[i]/362,th=(3.8-2.45*i/(count-1))*w/1086;
 const path=()=>{c.beginPath();for(let j=0;j<=80;j++){const u=j/80,x=x0+u*(x1-x0),dy=Math.sin(Math.PI*u)*Math.sin(u*13+ms*.020+i*1.7)*strength*h*.016;j?c.lineTo(x,y0+(y1-y0)*u+dy):c.moveTo(x,y0+(y1-y0)*u+dy);}};
 c.save();c.lineCap='round';path();c.lineWidth=Math.max(1,th+1.4*w/1086);c.strokeStyle='#07070b';c.stroke();path();c.lineWidth=Math.max(.7,th);c.strokeStyle=strength>.025?'#c4ddf8':'#a4a2a2';c.stroke();c.translate(0,-Math.max(.2,th*.22));path();c.lineWidth=Math.max(.35,th*.29);c.strokeStyle=strength>.025?'#f4faff':'#f0e9df';c.stroke();c.restore();continue;
 }
 const y=h*(.14+i*.72/(count-1)),x0=w*.08,x1=w*.92;c.beginPath();for(let j=0;j<=64;j++){const u=j/64,x=x0+u*(x1-x0),dy=Math.sin(Math.PI*u)*Math.sin(u*10+ms*.016+i*1.6)*strength*h*.033;j?c.lineTo(x,y+dy):c.moveTo(x,y+dy);}c.lineWidth=(1.6-i*.9/(count-1))*w/600;c.strokeStyle=strength>.025?`rgba(174,226,255,${.52+strength*.43})`:(electric?'#b6adc9':settings.rsMaterial===100?'#b5c4ce':'#a89476');c.shadowColor='#77caff';c.shadowBlur=strength*7;c.stroke();c.shadowBlur=0;}
}
function quality(){const q=globalThis.dbVisualQuality?.getProfile?.();return q?.fpsCap||q?.fps||15;}
function tick(ms){frame=0;if(!visible||document.hidden)return;if(ms-last>=1000/Math.min(24,Math.max(8,quality()))){draw(ms);last=ms;}if(voices.size&&!matchMedia('(prefers-reduced-motion: reduce)').matches)frame=requestAnimationFrame(tick);}
function kick(){if(canvas&&visible&&!document.hidden){if(matchMedia('(prefers-reduced-motion: reduce)').matches)draw();else if(!frame)frame=requestAnimationFrame(tick);}}
function init(){canvas=document.getElementById('rsStrings');if(!canvas)return;for(const id of ids)document.getElementById(id)?.addEventListener('input',e=>{settings=normalize({...settings,[id]:Number(e.target.value)});paint();});
 // Rotary controls retain their native range input and input events for presets and keyboard access.
 for(const id of ids){const el=document.getElementById(id),dial=el?.closest('.rs16-dial');if(!dial)continue;let drag=null;
  dial.addEventListener('pointerdown',e=>{if(drag||e.button!==0||el.disabled)return;e.preventDefault();el.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,v:Number(el.value)};dial.setPointerCapture(e.pointerId);});
  dial.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const n=clamp(Math.round(drag.v+(drag.y-e.clientY)*.7+(e.clientX-drag.x)*.35),0,100);if(n!==Number(el.value)){el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));}});
  const finish=e=>{if(drag?.id===e.pointerId){drag=null;el.dispatchEvent(new Event('change',{bubbles:true}));}};dial.addEventListener('pointerup',finish);dial.addEventListener('pointercancel',finish);dial.addEventListener('lostpointercapture',finish);
  dial.addEventListener('dblclick',e=>{if(el.disabled)return;e.preventDefault();el.value=defaults[id];el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
 }
 for(const b of document.querySelectorAll('[data-rs-choice]'))b.addEventListener('click',()=>{const el=document.getElementById(b.dataset.rsChoice);if(el){el.value=b.dataset.rsValue;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}});
 const sel=document.getElementById('rsPreset');for(const b of document.querySelectorAll('[data-rs-family]'))b.addEventListener('click',()=>{if(!sel)return;const target=({nylon:0,steel:100,electric:200,bass:300})[b.dataset.rsFamily];if(settings.rsMaterial===target)return;sel.value=target===300?'bass-first':target===200?'metal-riff':target===100?'steel-first':'nylon';sel.dispatchEvent(new Event('change',{bubbles:true}));});for(const [id,dir] of [['rsPrev',-1],['rsNext',1]])document.getElementById(id)?.addEventListener('click',()=>{if(!sel)return;const bank=presets.filter(p=>p.settings.rsMaterial===settings.rsMaterial),i=bank.findIndex(p=>p.id===sel.value);sel.value=bank[i<0?(dir>0?0:bank.length-1):(i+dir+bank.length)%bank.length].id;sel.dispatchEvent(new Event('change',{bubbles:true}));});
 const size=()=>{const r=canvas.getBoundingClientRect();if(r.width&&r.height){const bass=settings.rsMaterial===300;canvas.width=Math.max(1,Math.min(bass?1400:1000,Math.round(r.width*(bass?1.6:1.4))));canvas.height=bass?Math.max(1,Math.round(canvas.width*r.height/r.width)):Math.min(260,Math.round(r.height*1.4));draw();}};
 if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(size);resizeObserver.observe(canvas);}else addEventListener('resize',size);
 if(typeof IntersectionObserver!=='undefined'){intersection=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(!visible&&frame){cancelAnimationFrame(frame);frame=0;}else{size();kick();}});intersection.observe(canvas);}else visible=true;
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}else kick();});livingInit();paint();size();}

// 16.4a · Living Hardware. Read-only, disconnected analyser taps; no audible output.
const livingArt=[{"file":"amp-crystal-clean.webp","points":[[0.3251,0.48963],[0.44444,0.48963],[0.56996,0.48963],[0.68519,0.48963]]},{"file":"amp-vintage-crunch.webp","points":[[0.30642,0.49583],[0.43478,0.49583],[0.56522,0.49583],[0.69565,0.49583]]},{"file":"amp-modern-high-gain.webp","points":[[0.32505,0.49167],[0.44306,0.49167],[0.56936,0.49167],[0.68323,0.49167]]},{"file":"amp-industrial-forge.webp","points":[[0.33881,0.5],[0.44764,0.5],[0.56468,0.5],[0.67556,0.5]]},{"file":"amp-doom-resonance.webp","points":[[0.32365,0.52263],[0.44398,0.52263],[0.56432,0.52263],[0.68257,0.52263]]},{"file":"cab-open-back.webp","points":[[0.49631,0.50763,0.21622]]},{"file":"cab-studio.webp","points":[[0.27216,0.46541,0.17732],[0.72577,0.46541,0.17732]]},{"file":"cab-modern.webp","points":[[0.30549,0.28947,0.15513],[0.69451,0.28947,0.15513],[0.30549,0.67368,0.15513],[0.69451,0.67368,0.15513]]},{"file":"cab-dark.webp","points":[[0.31364,0.28684,0.14773],[0.67955,0.28684,0.14773],[0.31364,0.67632,0.14773],[0.67955,0.67632,0.14773]]}];
const livingAmpNames=['Crystal Clean','Vintage Crunch','Modern High Gain','Industrial Forge','Doom Resonance'];
const livingCabNames=['Direct / No Cabinet','1×12 Open Back','2×12 Studio','4×12 Modern','4×12 Dark'];
const bassCabNames=['Direct / No Cabinet','1×15 Deep Foundation','2×10 Studio Punch','4×10 Modern Precision','8×10 Titan Wall'];
const bassCabArt=[null,{"file":"bass-cab-115.webp","points":[[0.50196,0.48712,0.34118]]},{"file":"bass-cab-210.webp","points":[[0.30099,0.48387,0.17763],[0.70888,0.48387,0.17763]]},{"file":"bass-cab-410.webp","points":[[0.31261,0.28829,0.17002],[0.6947,0.28829,0.17002],[0.31261,0.65225,0.17002],[0.6947,0.65225,0.17002]]},{"file":"bass-cab-810.webp","points":[[0.31144,0.18196,0.13625],[0.6837,0.18196,0.13625],[0.31144,0.38325,0.13625],[0.6837,0.38325,0.13625],[0.31144,0.58454,0.13625],[0.6837,0.58454,0.13625],[0.31144,0.78744,0.13625],[0.6837,0.78744,0.13625]]}];
const bassCabDescriptions=['Direct signal · cabinet bypass','Deep, rounded low end','Fast attack · defined upper mids','Balanced low end · metal articulation','Dense low mids · sustained weight'];
function selectedCabArt(b,bass){return bass?bassCabArt[b]:livingArt[4+b];}
const livingColors=['#76ceff','#ffad4b','#488dff','#ff4737','#c379ff'];
let living=null,livingVisible=false,livingFrame=0,livingLast=0,livingEnergy=0,livingBass=0,livingAmp=-1,livingCab=-1,livingCabBass=null;
const livingTaps=new Map();
function livingUntap(bus){const tap=livingTaps.get(bus);if(!tap)return;try{bus.output.disconnect(tap.node);}catch(_){}try{tap.node.disconnect();}catch(_){}livingTaps.delete(bus);}
function livingDetach(){for(const bus of [...livingTaps.keys()])livingUntap(bus);}
function livingCanRun(){return !!(living&&livingVisible&&!document.hidden&&settings.rsMaterial>=200&&settings.rsAmpEnabled===100&&!living.motion.matches);}
function livingStop(){if(livingFrame)cancelAnimationFrame(livingFrame);livingFrame=0;livingLast=0;livingEnergy=0;livingBass=0;livingDetach();if(living)livingDraw(0);}
function livingResize(){if(!living)return;const r=living.cabArt.getBoundingClientRect();if(r.width&&r.height&&!living.cabImage.hidden){const w=Math.max(1,Math.min(720,Math.round(r.width*1.4))),h=Math.max(1,Math.round(w*r.height/r.width));if(living.cones.width!==w||living.cones.height!==h){living.cones.width=w;living.cones.height=h;}livingDraw(0);}}
function livingSync(){if(!living)return;const a=settings.rsAmpModel/25,b=settings.rsCabModel/25,bass=settings.rsMaterial===300;
 if(a!==livingAmp){livingAmp=a;living.root.style.setProperty('--tube',livingColors[a]);living.ampImage.src='assets/interface/resonant-strings/'+livingArt[a].file;living.ampImage.alt=livingAmpNames[a]+' amplifier';living.ampName.textContent=livingAmpNames[a].toUpperCase();living.tubes.replaceChildren(...livingArt[a].points.map(([x,y])=>{const n=document.createElement('i');n.style.left=x*100+'%';n.style.top=y*100+'%';return n;}));}
 const names=bass?bassCabNames:livingCabNames;
 if(b!==livingCab||bass!==livingCabBass){livingCab=b;livingCabBass=bass;living.direct.hidden=b!==0;living.cabImage.hidden=b===0;living.cones.hidden=b===0;living.cabArt.dataset.tall=String(bass&&b===4);if(b){living.cabImage.src='assets/interface/resonant-strings/'+selectedCabArt(b,bass).file;living.cabImage.alt=names[b]+' speaker cabinet';}else living.cabImage.removeAttribute('src');livingResize();}
 living.ampName.textContent=(bass?['Deep Clean','Warm Tube Bass','Modern Bass Drive','Industrial Bass Forge','Doom Bass Resonance']:livingAmpNames)[a].toUpperCase();living.cabName.textContent=names[b].toUpperCase();const desc=document.getElementById('rsBassCabCharacter');if(desc){desc.hidden=!bass;desc.textContent=bass?bassCabDescriptions[b]:'';}living.root.dataset.powered=String(settings.rsAmpEnabled===100);living.status.textContent=settings.rsAmpEnabled===100?'READY':'STANDBY';if(!livingCanRun())livingStop();else livingKick();}
function livingInit(){const $=id=>document.getElementById(id),r=$('rsLivingHardware');if(!r)return;living={root:r,ampImage:$('rsLivingAmpImage'),ampName:$('rsLivingAmpName'),tubes:$('rsLivingTubeLayer'),cabImage:$('rsLivingCabImage'),cabArt:$('rsLivingCabArt'),cabName:$('rsLivingCabName'),direct:$('rsLivingDirect'),cones:$('rsLivingCones'),meter:$('rsLivingMeter'),status:$('rsLivingStatus'),motion:matchMedia('(prefers-reduced-motion: reduce)')};
 living.cabImage.addEventListener('load',livingResize);if(typeof ResizeObserver!=='undefined')new ResizeObserver(livingResize).observe(living.cabArt);else addEventListener('resize',livingResize);
 if(typeof IntersectionObserver!=='undefined'){new IntersectionObserver(es=>{livingVisible=es[0].isIntersecting;if(livingCanRun())livingKick();else livingStop();}).observe(r);}else livingVisible=true;
 document.addEventListener('visibilitychange',()=>{if(livingCanRun())livingKick();else livingStop();});living.motion.addEventListener?.('change',()=>{if(livingCanRun())livingKick();else livingStop();});}
function livingDraw(ms){if(!living)return;for(const [i,t] of [...living.tubes.children].entries())t.style.opacity=String(livingEnergy*(.48+.12*Math.sin(ms*.007+i*1.7)));living.meter.style.transform=`scaleX(${livingEnergy.toFixed(3)})`;living.status.textContent=settings.rsAmpEnabled!==100?'STANDBY':livingEnergy>.015?'SIGNAL':'READY';
 const c=living.cones.getContext('2d'),w=living.cones.width,h=living.cones.height;c.clearRect(0,0,w,h);if(!livingCab||livingBass<.008||!living.cabImage.complete||!living.cabImage.naturalWidth)return;
 const art=selectedCabArt(livingCab,livingCabBass),img=living.cabImage;for(const [i,[nx,ny,nr]] of art.points.entries()){const x=nx*w,y=ny*h,r=nr*w,scale=1+livingBass*.035*Math.sin(ms*.021+i*.24);c.save();c.beginPath();c.arc(x,y,r*.91,0,Math.PI*2);c.clip();c.translate(x,y);c.scale(scale,scale);c.translate(-x,-y);c.drawImage(img,0,0,w,h);c.restore();}}
function livingTick(ms){livingFrame=0;if(!livingCanRun()){livingStop();return;}const fps=Math.min(24,Math.max(8,quality()));if(ms-livingLast>=1000/fps){livingLast=ms;const active=new Set([...voices].filter(v=>v.visualBus&&!v.ended&&v.ctx.state==='running'&&v.ctx.currentTime>=v.start&&v.stringMaterial===settings.rsMaterial&&v.visualAmpModel===settings.rsAmpModel&&v.visualCabModel===settings.rsCabModel).map(v=>v.visualBus));for(const bus of [...livingTaps.keys()])if(!active.has(bus))livingUntap(bus);
 let energy=0,bass=0;for(const bus of active){let tap=livingTaps.get(bus);if(!tap){try{const n=bus.output.context.createAnalyser();n.fftSize=512;bus.output.connect(n);tap={node:n,data:new Float32Array(n.fftSize)};livingTaps.set(bus,tap);}catch(_){continue;}}tap.node.getFloatTimeDomainData(tap.data);let sum=0,lo=0,lp=0;const a=1-Math.exp(-2*Math.PI*180/tap.node.context.sampleRate);for(const v of tap.data){const x=Number.isFinite(v)?v:0;sum+=x*x;lp+=a*(x-lp);lo+=lp*lp;}energy=Math.max(energy,Math.sqrt(sum/tap.data.length));bass=Math.max(bass,Math.sqrt(lo/tap.data.length));}
 livingEnergy+=((Math.min(1,energy*6))-livingEnergy)*(energy*6>livingEnergy?.65:.3);livingBass+=((Math.min(1,bass*8))-livingBass)*.5;livingDraw(ms);if(!active.size&&livingEnergy<.005&&livingBass<.005&&![...voices].some(v=>v.visualBus&&!v.ended&&v.stringMaterial===settings.rsMaterial&&v.visualAmpModel===settings.rsAmpModel&&v.visualCabModel===settings.rsCabModel)){livingStop();return;}}
 if([...voices].some(v=>v.visualBus&&!v.ended&&v.stringMaterial===settings.rsMaterial&&v.visualAmpModel===settings.rsAmpModel&&v.visualCabModel===settings.rsCabModel)||livingEnergy>.005||livingBass>.005)livingFrame=requestAnimationFrame(livingTick);else livingStop();}
function livingKick(){if(livingCanRun()&&!livingFrame)livingFrame=requestAnimationFrame(livingTick);}

root.dbResonantStrings={defaults,ids,presets,normalize,read,load,render,create,panic,createAmpGraph,diagnostics:()=>({voices:voices.size,held:[...voices].filter(v=>!v.releasing).length,cap:CAP,hardCap:HARD_CAP})};
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();}
})(globalThis);
