/* Dream Binder Dream Transmissions 11 — true WebP flipbook, no parallax or scanlines. */
(()=>{'use strict';
const $=id=>document.getElementById('dt-'+id);
const canvas=$('scene');if(!canvas||!$('crt')||!$('launch')||!$('modal')||!window.dbVisualQuality)return;
const g=canvas.getContext('2d',{alpha:false});
const noise=$('crt'),nctx=noise.getContext('2d',{alpha:true});
const W=960,H=540,FPS=12,COUNT=120;
// Insertions are complete WebP frames played BETWEEN existing numbered frames.
// Add future inserts here; never rename or replace the original 000–119 images.
// Reuse the SAME twelve uploaded WebPs at four points in the bedroom loop.
// Each is a full-scene frame, not a composited layer. No extra uploads needed.
const CLASH_FRAMES=Array.from({length:12},(_,i)=>`020${String.fromCharCode(97+i)}.webp`);
const CLASH_AFTER=[20,45,70,95];
const INSERTS=Object.fromEntries(CLASH_AFTER.map(anchor=>[anchor,CLASH_FRAMES]));
const sequence=[];
for(let i=0;i<COUNT;i++){
 sequence.push({name:String(i).padStart(3,'0')+'.webp',duration:1000/FPS});
 for(const name of (INSERTS[i]||[])) sequence.push({name,duration:(name==='020f.webp'||name==='020g.webp')?105:65});
}
// Keep the entire cycle at exactly 10 seconds at 100% playback speed.
const rawDuration=sequence.reduce((sum,entry)=>sum+entry.duration,0);
const totalDuration=10000;
const durationScale=totalDuration/rawDuration;
for(const entry of sequence)entry.duration*=durationScale;
function frameAt(ms){let t=((ms%totalDuration)+totalDuration)%totalDuration;for(let i=0;i<sequence.length;i++){t-=sequence[i].duration;if(t<0)return i;}return 0;}
const names=['HOUSE OF MEMORIES','INFINITE CAR RIDE','CELESTIAL DOORWAY','NEVER ENDING FIELDS'];
const memories=['childhood-bedroom'];
let channel=0,memory=0,playing=false,raf=0,last=0,lastDraw=-Infinity,elapsed=0,noiseEnd=0,noiseStart=0,noiseDuration=520;
// Repeated inserts share the same Image; defer requests until the module opens.
const frames=memories.map(()=>new Map());
function imageAt(index){const name=sequence[index].name,map=frames[memory];if(!map.has(name)){const img=new Image();img.decoding='async';img.addEventListener('load',()=>{if(!$('modal').hidden&&(!playing||policy.isReducedMotion())&&sequence[frameAt(elapsed*1000)].name===name)draw(performance.now());},{once:true});img.src=`assets/transmissions/house-of-memories/${memories[memory]}/${name}`;map.set(name,img);}return map.get(name);}
const fuzzCanvas=document.createElement('canvas'),fuzzCtx=fuzzCanvas.getContext('2d');let pixels=null;
const policy=window.dbVisualQuality;
function ready(img){return img&&img.complete&&img.naturalWidth>0}
function label(){ $('channelTag').textContent=`CH ${String(channel+1).padStart(2,'0')} · ${names[channel]}`;}
function startNoise(duration=520){noiseStart=performance.now();noiseDuration=duration;noiseEnd=noiseStart+duration;$('tuning').classList.add('on');setTimeout(()=>$('tuning').classList.remove('on'),Math.min(duration,350));}
function drawNoise(now){const fuzz=Number($('fuzz').value)/100,active=now<noiseEnd;
 const w=noise.width,h=noise.height;
 nctx.clearRect(0,0,w,h);if(policy.isReducedMotion()||(!active&&fuzz===0))return;
 const block=policy.getProfile().detailVisual.fuzzBlock,cols=Math.ceil(w/block),rows=Math.ceil(h/block);
 if(!pixels||pixels.width!==cols||pixels.height!==rows){fuzzCanvas.width=cols;fuzzCanvas.height=rows;pixels=fuzzCtx.createImageData(cols,rows);}
 const alpha=active?240:Math.round(255*Math.min(.25,fuzz*.24));
 const data=pixels.data;for(let i=0;i<data.length;i+=4){const v=(Math.random()*255)|0;data[i]=data[i+1]=data[i+2]=v;data[i+3]=active||Math.random()<=fuzz*.15?alpha:0;}
 fuzzCtx.putImageData(pixels,0,0);nctx.imageSmoothingEnabled=false;nctx.drawImage(fuzzCanvas,0,0,w,h);
}
function draw(now){g.fillStyle='#11101b';g.fillRect(0,0,W,H);
 if(channel===0){
  const index=frameAt(elapsed*1000),img=imageAt(index);
  if(playing&&!policy.isReducedMotion())for(let i=1;i<=4;i++)imageAt((index+i)%sequence.length);
  if(ready(img))g.drawImage(img,0,0,W,H);
  else {g.fillStyle='#ded0bf';g.font='24px sans-serif';g.textAlign='center';g.fillText('Loading childhood bedroom memory…',W/2,H/2);}
 }else{
  g.fillStyle='#b6a3c9';g.font='28px sans-serif';g.textAlign='center';g.fillText('DREAM TRANSMISSION NOT YET RECORDED',W/2,H/2);
  g.font='17px sans-serif';g.fillText('This channel is awaiting its flipbook images.',W/2,H/2+36);
 }
 drawNoise(now);
}
function schedule(){if(!raf&&!document.hidden&&!$('modal').hidden&&(playing||performance.now()<noiseEnd))raf=requestAnimationFrame(frame);}
function frame(now){raf=0;if(document.hidden||$('modal').hidden)return;
 const speed=Number($('motion').value)/100,reduced=policy.isReducedMotion();
 if(!last)last=now;const delta=Math.min(.25,(now-last)/1000);last=now;
 if(playing&&channel===0&&!reduced){elapsed=(elapsed+delta*(.5+speed*1.5))%(totalDuration/1000);}
 const fps=policy.getProfile().detailVisual.transmissionFps;
 if(now-lastDraw>=1000/fps-1||(!playing&&now>=noiseEnd)){lastDraw=now;draw(now);}
 if(reduced&&playing){return;}schedule();
}
function play(){if(playing)return;playing=true;last=0;lastDraw=-Infinity;$('play').textContent='❚❚ Pause';draw(performance.now());schedule()}
function pause(){playing=false;cancelAnimationFrame(raf);raf=0;last=0;$('play').textContent='▶ Play';schedule()}
function setChannel(n){channel=(n+names.length)%names.length;$('channel').value=channel;memory=0;elapsed=0;label();startNoise();draw(performance.now());schedule()}
function open(){ $('modal').hidden=false;$('modal').setAttribute('aria-hidden','false');document.body.classList.add('dt-open');$('close').focus();play()}
function close(){$('modal').hidden=true;pause();$('modal').setAttribute('aria-hidden','true');document.body.classList.remove('dt-open');$('launch').focus()}
$('launch').addEventListener('click',open);$('close').addEventListener('click',close);
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').hidden)close()});
$('prev').addEventListener('click',()=>setChannel(channel-1));$('next').addEventListener('click',()=>setChannel(channel+1));
$('channel').addEventListener('change',e=>setChannel(Number(e.target.value)));
$('play').addEventListener('click',()=>playing?pause():play());
$('mode').addEventListener('click',()=>{if(channel!==0)return;memory=0;elapsed=0;startNoise(350);draw(performance.now());schedule()});
$('fuzz').addEventListener('input',()=>{if(!playing)draw(performance.now())});
$('motion').addEventListener('input',()=>{if(!playing)draw(performance.now())});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;last=0}else if(!$('modal').hidden){lastDraw=-Infinity;draw(performance.now());schedule()}});
document.addEventListener(policy.event,()=>{if($('modal').hidden)return;last=0;lastDraw=-Infinity;draw(performance.now());schedule()});
window.addEventListener('pagehide',()=>{pause();cancelAnimationFrame(raf);raf=0;});
window.DreamTransmissions={open,close,setChannel,setAudioLevel(){/* animation deliberately independent of audio */}};
label();if(!$('modal').hidden)draw(performance.now());
})();
