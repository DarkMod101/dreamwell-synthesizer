/* Dream Atlas Polyhedron Navigator — 17.3e. Visual-only extension. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),mean=a=>mul(a.reduce(add,[0,0,0]),1/a.length);
const qmul=(a,b)=>[a[0]*b[0]-dot(a.slice(1),b.slice(1)),...add(add(mul(b.slice(1),a[0]),mul(a.slice(1),b[0])),cross(a.slice(1),b.slice(1)))];
const axis=(a,t)=>[Math.cos(t/2),...mul(a,Math.sin(t/2))];
const rotate=(p,q)=>{const u=q.slice(1), t=mul(cross(u,p),2);return add(p,add(mul(t,q[0]),cross(u,t)));};
// Truncated octahedron: permutations of (0, ±1, ±2). Six squares + eight hexagons.
const vertices=[];for(let z=0;z<3;z++)for(const swap of [false,true])for(const a of [-1,1])for(const b of [-1,1]){const v=[0,0,0];v[(z+1)%3]=a*(swap?2:1);v[(z+2)%3]=b*(swap?1:2);vertices.push(v);}
const planes=[];for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])planes.push([[a,b,c],3]);for(let i=0;i<3;i++)for(const s of [-1,1]){const n=[0,0,0];n[i]=s;planes.push([n,2]);}
const mesh=planes.map(([n,d])=>{const v=vertices.filter(p=>dot(n,p)===d),c=mean(v),normal=unit(n),up= Math.abs(normal[1])>.95?[0,0,-1]:[0,1,0],u=unit(cross(up,normal)),w=cross(normal,u);v.sort((a,b)=>Math.atan2(dot(sub(a,c),w),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),w),dot(sub(b,c),u)));return {v,c,normal,u,w};});
const edges=new Set();for(const f of mesh)for(let i=0;i<f.v.length;i++)edges.add([f.v[i].join(','),f.v[(i+1)%f.v.length].join(',')].sort().join('|'));
if(mesh.length!==14||vertices.length!==24||edges.size!==36)return;
const paths={lucidDreaming:'lucid-dreaming.webp',cityscape:'Cityscape.webp',houseOfMemories:'the-house-of-memories.webp',neverEndingFields:'never-ending-fields.webp',ancientWorlds:'ancient-worlds.webp',celestialDreams:'celestial-dreams.webp',secretSparkleCaverns:'secret-sparkle-caverns.webp',shadowEncounters:'shadow-encounters.webp',forgottenRealms:'forgotten-realms.webp',infiniteCarRide:'infinite-car-ride.webp',dreamDistortions:'dream-distortions.webp',theVoid:'the-void.webp',sensualExperience:'sensual-experience.webp',forgottenRooms:'hollowverse.webp'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const style=document.createElement('style');style.textContent=`
#dbRealmGallery.db-poly-ready{display:block!important;min-width:0;max-width:100%;height:auto!important;max-height:none!important;overflow:visible!important}
#dbRealmGallery.db-poly-ready>.db-realm-card{display:none!important}
#dbRealmGallery.db-poly-ready.db-poly-list>.db-realm-card{display:inline-flex!important;width:48%;margin:1%;vertical-align:top}
#dbRealmGallery.db-poly-ready.db-poly-list>.db-poly-nav{display:none!important}
.db-poly-nav{position:relative;min-width:0;box-sizing:border-box;border:1px solid #66616f;border-radius:12px;background:#000;box-shadow:inset 0 0 0 3px #11141b,inset 0 0 22px #000;overflow:hidden;color:#eae6f3}
.db-poly-head{padding:10px 12px 3px;text-align:center;font-size:10px;letter-spacing:.20em;color:#bdb6ca}
.db-poly-stage{position:relative;isolation:isolate;width:100%;height:clamp(230px,65vw,380px);overflow:hidden;background:#000}
.db-poly-canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab;-webkit-touch-callout:none;overscroll-behavior:contain;outline-offset:-3px;user-select:none;-webkit-user-select:none}.db-poly-canvas:active{cursor:grabbing}
.db-poly-readout{padding:5px 10px 11px;text-align:center;display:grid;gap:3px;min-height:50px;box-sizing:border-box}.db-poly-readout strong{font-size:14px;letter-spacing:.05em;color:#e6e0f6}.db-poly-readout small{font-size:10px;color:#b6a9ce;letter-spacing:.1em;text-transform:uppercase}
.db-poly-actions{display:flex;gap:6px;align-items:center;justify-content:center;padding:0 9px 10px}.db-poly-actions button, .db-poly-toggle{margin:5px auto 8px;display:block;font-size:11px!important}
.db-poly-reveal{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important;padding:0!important;z-index:2!important;isolation:isolate;overflow:hidden;touch-action:none;overscroll-behavior:contain;background:transparent;opacity:1;color:#fff;box-sizing:border-box}
.db-poly-reveal[hidden]{display:none!important}.db-poly-flight-bg,.db-poly-flight-canvas,.db-poly-reveal-frame{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.db-poly-flight-bg{background:#000;opacity:0}.db-poly-flight-canvas{display:block}.db-poly-reveal-frame{overflow:hidden;opacity:0;background:#000;display:grid;place-items:center}.db-poly-reveal-frame img{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0}.db-poly-reveal-title{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:8px;color:white;font-size:14px;letter-spacing:.1em;pointer-events:none}.db-poly-reveal-title[hidden]{display:none!important}.db-poly-reveal-close{position:absolute;right:8px;top:8px;z-index:4;width:36px;height:36px;border:1px solid #ffffff45;border-radius:50%;background:#101010b3;color:#eee;font:22px/1 sans-serif;cursor:pointer;opacity:.7}

@media(orientation:landscape) and (max-height:550px){.db-poly-stage{height:clamp(190px,65vh,290px)}}
`;document.head.append(style);
function init(){
 const gallery=$('dbRealmGallery'),select=$('dreamAtlasRealm'),overlay=$('presetBrowserOverlay'),filters=$('dreamAtlasFilters');if(!gallery||!select||!overlay||!filters||gallery.classList.contains('db-poly-ready'))return;
 const options=Array.from(select.options).filter(o=>o.value!=='all');if(options.length!==14)return;
 const originalCards=new Map([...gallery.querySelectorAll('.db-realm-card')].map(c=>[c.dataset.realm,c]));
 const realms=options.map((o,i)=>({id:o.value,title:o.textContent.trim(),face:mesh[i],url:originalCards.get(o.value)?.querySelector('img')?.getAttribute('src')||'assets/realms/'+paths[o.value],image:null}));if(realms.some(r=>!r.url||r.url.endsWith('undefined')))return;
 const shell=document.createElement('section');shell.className='db-poly-nav';shell.innerHTML='<div class="db-poly-head">DREAM ATLAS · 14 REALMS</div><div class="db-poly-stage"><canvas class="db-poly-canvas" tabindex="0" aria-label="Rotatable fourteen-faced Dream Atlas. Drag with one finger, or twist and move with two fingers to rotate. Arrow keys rotate; Enter opens the front realm."></canvas><div class="db-poly-reveal" hidden role="group" aria-label="Dream realm reveal"><div class="db-poly-flight-bg"></div><canvas class="db-poly-flight-canvas" aria-hidden="true"></canvas><div class="db-poly-reveal-frame"><img alt=""><div class="db-poly-reveal-title" hidden></div></div><button type="button" class="db-poly-reveal-close" aria-label="Cancel dream entry">×</button></div></div><div class="db-poly-readout"><small>FRONT-FACING DREAM</small><strong></strong></div><div class="db-poly-actions"><button type="button" class="db-poly-prev" aria-label="Previous dream">‹</button><button type="button" class="db-poly-enter">ENTER DREAM</button><button type="button" class="db-poly-next" aria-label="Next dream">›</button></div>';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='db-poly-toggle';toggle.textContent='Realm list';toggle.setAttribute('aria-expanded','false');
 const canvas=shell.querySelector('canvas'),ctx=canvas.getContext('2d');if(!ctx)return;
 const stage=shell.querySelector('.db-poly-stage'),title=shell.querySelector('strong'),reveal=shell.querySelector('.db-poly-reveal'),hero=reveal.querySelector('img'),flightCanvas=reveal.querySelector('.db-poly-flight-canvas'),flightBg=reveal.querySelector('.db-poly-flight-bg'),frame=reveal.querySelector('.db-poly-reveal-frame'),fallback=reveal.querySelector('.db-poly-reveal-title');
 const flightCtx=flightCanvas.getContext('2d');if(!flightCtx)return; // Keep the entire reveal inside the original stage.
 // Reuse approved artwork. Never rewrite or duplicate installed realm images.
 const metal=new Image();let metalTile=null;metal.onload=()=>{metalTile=document.createElement('canvas');metalTile.width=metalTile.height=256;metalTile.getContext('2d').drawImage(metal,0,0,256,256);draw();};metal.src='assets/interface/dream-atlas/metal.webp';
 const noise=document.createElement('canvas');noise.width=noise.height=128;const nc=noise.getContext('2d'),pixels=nc.createImageData(128,128);let seed=1234567;for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=seed>>>24;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=Math.round(v*.75);}nc.putImageData(pixels,0,0);shell.style.setProperty('--db-noise',`url(${noise.toDataURL()})`);
 let q=qmul(axis([1,0,0],-.23),axis([0,1,0],.30)),width=0,height=0,dpr=1,visibleFaces=[],front=0,drag=null,vx=0,vy=0,vz=0,raf=0,last=0,visible=false,loading=false,entering=false,token=0,animations=[],noiseStep=0,approach=0,flightFrame=0,flightResolve=null,entryQ=null,committing=false;
 const pointers=new Map();let gesture=null;
 // Static, deterministic star field, rasterized only on resize. No particle loop.
 function starField(){
  const bg=document.createElement('canvas');bg.width=canvas.width;bg.height=canvas.height;
  const g=bg.getContext('2d');g.scale(dpr,dpr);
  // A true black void: fine neutral-white stars only, no fog or halos.
  g.fillStyle='#000';g.fillRect(0,0,width,height);
  let seed=192837;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const count=Math.max(260,Math.min(1300,Math.round(width*height/118)));
  for(let i=0;i<count;i++){const x=rand()*width,y=rand()*height,b=rand(),r=.29+Math.pow(rand(),4)*.57;g.fillStyle=`rgba(244,246,255,${.28+Math.pow(b,1.9)*.70})`;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
  stage.style.backgroundImage=`url(${bg.toDataURL('image/png')})`;stage.style.backgroundSize='100% 100%';
 }
 function isOpen(){return visible&&!document.hidden&&!overlay.classList.contains('hidden')&&!filters.hidden&&!gallery.classList.contains('db-poly-list')&&shell.isConnected;}
 async function load(){if(loading)return;loading=true;for(const r of realms){try{const img=new Image();img.decoding='async';img.src=r.url;await img.decode();const k=Math.min(1,640/Math.max(img.naturalWidth,img.naturalHeight));const thumb=document.createElement('canvas');thumb.width=Math.max(1,Math.round(img.naturalWidth*k));thumb.height=Math.max(1,Math.round(img.naturalHeight*k));thumb.getContext('2d').drawImage(img,0,0,thumb.width,thumb.height);r.image=thumb;img.removeAttribute('src');draw();}catch(_){/* keep a readable empty facet if artwork is missing */}}}
 function size(){const rect=stage.getBoundingClientRect();if(rect.width<2||rect.height<2)return;const w=rect.width,h=rect.height,d=Math.min(devicePixelRatio||1,1.7,850/w,850/h);if(w===width&&h===height&&d===dpr)return;if(entering&&!committing)cancelReveal();width=w;height=h;dpr=d;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);starField();draw();}
 function poly(ctx,points){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();}
 function inside(p,ps){let sign=0;for(let i=0;i<ps.length;i++){const a=ps[i],b=ps[(i+1)%ps.length],c=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(Math.abs(c)<.01)continue;if(sign&&Math.sign(c)!==sign)return false;sign=Math.sign(c);}return true;}
 function triangle(ctx,img,s,t){const [a,b,c]=s,[p,r,u]=t,det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(det)<.0001)return;const A=((r[0]-p[0])*(c[1]-a[1])-(u[0]-p[0])*(b[1]-a[1]))/det,B=((r[1]-p[1])*(c[1]-a[1])-(u[1]-p[1])*(b[1]-a[1]))/det,C=((u[0]-p[0])*(b[0]-a[0])-(r[0]-p[0])*(c[0]-a[0]))/det,D=((u[1]-p[1])*(b[0]-a[0])-(r[1]-p[1])*(c[0]-a[0]))/det;ctx.save();poly(ctx,t);ctx.clip();ctx.transform(A,B,C,D,p[0]-A*a[0]-C*a[1],p[1]-B*a[0]-D*a[1]);ctx.drawImage(img,0,0);ctx.restore();}
 function draw(view=null){if(!width||!height||(!view&&(!isOpen()||entering)))return;const g=view?.ctx||ctx,w=view?.width||width,h=view?.height||height,d=view?.dpr||dpr;render(g,w,h,d,view);}
 function render(ctx,width,height,dpr,view){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);const cam=8.2,scale=view?.scale??Math.min(width,height)*.163,origin=view?.origin??[width/2,height*.49],proj=p=>{const f=cam/(cam-p[2]);return [origin[0]+p[0]*scale*f,origin[1]-p[1]*scale*f];};const faces=[];
 for(let i=0;i<realms.length;i++){const r=realms[i],f=r.face,normal=rotate(f.normal,q),c=rotate(f.c,q);if(dot(normal,sub([0,0,cam],c))<=0)continue;const points=f.v.map(p=>proj(rotate(p,q))),center=proj(c);faces.push({i,r,f,normal,c,points,center});}faces.sort((a,b)=>a.c[2]-b.c[2]);if(!view)visibleFaces=faces;let best=-Infinity;for(const face of faces){const {i,r,f,normal,c,points,center}=face;const score=normal[2];if(score>best){best=score;if(!view)front=i;}
 const inner=points.map(p=>[center[0]+(p[0]-center[0])*.91,center[1]+(p[1]-center[1])*.91]);poly(ctx,points);ctx.fillStyle='#36343e';ctx.fill();ctx.save();poly(ctx,points);ctx.clip();if(metalTile){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);ctx.drawImage(metalTile,x,y,Math.max(...xs)-x,Math.max(...ys)-y);}ctx.restore();poly(ctx,inner);ctx.fillStyle='#10121c';ctx.fill();
 if(r.image){const img=r.image,uv=f.v.map(p=>[dot(sub(p,f.c),f.u),dot(sub(p,f.c),f.w)]),mx=Math.max(...uv.map(p=>Math.abs(p[0]))),my=Math.max(...uv.map(p=>Math.abs(p[1]))),s=Math.min(img.width/(2*mx),img.height/(2*my))*.98;const src=uv.map(p=>[img.width/2+p[0]*s,img.height/2-p[1]*s]),sc=[img.width/2,img.height/2];for(let j=0;j<src.length;j++){const k=(j+1)%src.length;triangle(ctx,img,[sc,src[j],src[k]],[center,inner[j],inner[k]]);}}
 ctx.save();poly(ctx,inner);ctx.clip();ctx.fillStyle=`rgba(0,0,10,${.10+(1-clamp(normal[2],0,1))*.31})`;ctx.fill();ctx.globalAlpha=.19*(1-(view?.clear??0));ctx.globalCompositeOperation='screen';const pat=ctx.createPattern(noise,'repeat');if(pat){ctx.fillStyle=pat;ctx.translate(noiseStep%11,noiseStep%7);ctx.fillRect(-20,-20,width+40,height+40);}ctx.restore();
 poly(ctx,points);ctx.lineJoin='round';ctx.strokeStyle='#0a0b10';ctx.lineWidth=3.2;ctx.stroke();const g=ctx.createLinearGradient(center[0]-40,center[1]-50,center[0]+55,center[1]+45);g.addColorStop(0,'#e0dbe5');g.addColorStop(.35,'#626172');g.addColorStop(.65,'#22232d');g.addColorStop(1,'#a89fb7');ctx.strokeStyle=g;ctx.lineWidth=1.6;ctx.stroke();poly(ctx,inner);ctx.strokeStyle='#0b0c13';ctx.lineWidth=1.25;ctx.stroke();if(!r.image&&normal[2]>.5){ctx.save();poly(ctx,inner);ctx.clip();ctx.fillStyle='#c8bfdc';ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillText(r.title,center[0],center[1],Math.max(20,Math.max(...inner.map(p=>p[0]))-Math.min(...inner.map(p=>p[0]))-12));ctx.restore();}
 }
 const active=realms[front];if(!view&&active&&title.textContent!==active.title)title.textContent=active.title;
 }
 function turn(dx,dy,dz=0){q=qmul(axis([0,0,1],dz),qmul(axis([0,1,0],dx),qmul(axis([1,0,0],dy),q)));const l=Math.hypot(...q);q=q.map(v=>v/l);}
 function tick(now){raf=0;if(!isOpen()||entering)return;const dt=Math.min(32,now-(last||now));last=now;if(!pointers.size&&!reduced.matches){turn(vx*dt,vy*dt,vz*dt);const decay=Math.pow(.90,dt/16.67);vx*=decay;vy*=decay;vz*=decay;}draw();if(Math.abs(vx)+Math.abs(vy)+Math.abs(vz)>.00016&&!pointers.size&&!reduced.matches)raf=requestAnimationFrame(tick);else{vx=vy=vz=0;last=0;}}
 function schedule(){if(!raf&&isOpen())raf=requestAnimationFrame(tick);}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;vx=vy=vz=0;drag=null;gesture=null;const ids=[...pointers.keys()];pointers.clear();for(const id of ids){try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}catch(_){}}}
 function point(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
 function pair(){const [a,b]=[...pointers.values()];return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,angle:Math.atan2(b[1]-a[1],b[0]-a[0]),distance:Math.hypot(b[0]-a[0],b[1]-a[1]),time:performance.now()};}
 canvas.addEventListener('pointerdown',e=>{if(entering||!isOpen()||e.button!==0||pointers.size>=2||pointers.has(e.pointerId))return;if(!pointers.size)stop();const p=point(e);pointers.set(e.pointerId,p);if(pointers.size===1)drag={id:e.pointerId,start:p,last:p,time:performance.now(),moved:false};else{drag=null;gesture=pair();vx=vy=vz=0;}try{canvas.setPointerCapture(e.pointerId);}catch(_){};e.preventDefault();});
 canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const p=point(e);pointers.set(e.pointerId,p);if(pointers.size===2){const n=pair(),o=gesture;gesture=n;if(!o)return;const dt=Math.max(8,n.time-o.time),dx=(n.x-o.x)*.012,dy=(n.y-o.y)*.012;let da=0;if(Math.min(n.distance,o.distance)>12)da=Math.atan2(Math.sin(n.angle-o.angle),Math.cos(n.angle-o.angle));turn(dx,dy,-da);vx=clamp(dx/dt,-.006,.006);vy=clamp(dy/dt,-.006,.006);vz=clamp(-da/dt,-.006,.006);noiseStep++;draw();}else if(drag&&drag.id===e.pointerId){const dx=p[0]-drag.last[0],dy=p[1]-drag.last[1],t=performance.now(),dt=Math.max(8,t-drag.time);if(Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])>7)drag.moved=true;if(drag.moved){const s=.012;turn(dx*s,dy*s);vx=clamp(dx*s/dt,-.006,.006);vy=clamp(dy*s/dt,-.006,.006);vz=0;noiseStep++;draw();}drag.last=p;drag.time=t;}e.preventDefault();});
 canvas.addEventListener('pointerup',e=>{if(!pointers.has(e.pointerId))return;const wasPair=pointers.size===2,d=drag,p=point(e),t=performance.now();pointers.delete(e.pointerId);if(wasPair){gesture=null;const [id,pos]=pointers.entries().next().value;drag={id,start:pos,last:pos,time:t,moved:true,noTap:true};vx=vy=vz=0;return;}drag=null;gesture=null;if(d&&!d.noTap&&!d.moved&&Math.hypot(p[0]-d.start[0],p[1]-d.start[1])<9){const f=visibleFaces.slice().reverse().find(f=>inside(p,f.points));if(f)enter(f.i,f.points);}else if(d&&t-d.time<120&&!reduced.matches)schedule();else stop();});
 canvas.addEventListener('pointercancel',e=>{if(pointers.has(e.pointerId))stop();});canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))stop();});
 function faceFront(i){if(entering)return;stop();const n=mesh[i].normal,d=dot(n,[0,0,1]);q=d<-.999?axis([0,1,0],Math.PI):d>.999?[1,0,0,0]:axis(unit(cross(n,[0,0,1])),Math.acos(clamp(d,-1,1)));draw();}
 canvas.addEventListener('keydown',e=>{if(entering)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key)){e.preventDefault();if(e.key==='Enter'||e.key===' ')enter(front,visibleFaces.find(f=>f.i===front)?.points);else{stop();turn(e.key==='ArrowLeft'?-.25:e.key==='ArrowRight'?.25:0,e.key==='ArrowUp'?-.25:e.key==='ArrowDown'?.25:0);draw();}}});
 shell.querySelector('.db-poly-prev').onclick=()=>faceFront((front+13)%14);shell.querySelector('.db-poly-next').onclick=()=>faceFront((front+1)%14);shell.querySelector('.db-poly-enter').onclick=()=>enter(front,visibleFaces.find(f=>f.i===front)?.points);
 // A short, finite flight. Rotate the tapped facet toward the viewer while
 // moving the entire solid closer; the starfield is a separate static layer.
 function slerp(a,b,t){let d=dot(a,b);if(d<0){b=mul(b,-1);d=-d;}if(d>.9995)return unit(add(mul(a,1-t),mul(b,t)));const angle=Math.acos(clamp(d,-1,1));return add(mul(a,Math.sin((1-t)*angle)/Math.sin(angle)),mul(b,Math.sin(t*angle)/Math.sin(angle)));}
 function orientTo(i){const n=rotate(mesh[i].normal,q),d=clamp(n[2],-1,1),delta=d<-.999?axis([0,1,0],Math.PI):d>.999999?[1,0,0,0]:axis(unit(cross(n,[0,0,1])),Math.acos(d));return unit(qmul(delta,q));}
 // The camera move is clipped to the existing starfield enclosure.
 // Rotate the facet toward the viewer, then zoom until its projected face
 // covers the enclosure (including all four corners), not the phone screen.
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 function flight(i,ms,t){
  const from=q.slice(),to=orientTo(i),w=width,h=height,d=dpr,base=Math.min(w,h)*.163;
  flightCanvas.width=canvas.width;flightCanvas.height=canvas.height;
  const f=mesh[i],points=f.v.map(p=>{const v=rotate(p,to),k=8.2/(8.2-v[2]);return [v[0]*k,-v[1]*k];});
  // The selected face is a convex polygon centered on the optical axis.
  // For each edge, project the rectangle's corners onto its outward normal.
  // Use the largest required scale so the zoom really fills the enclosure.
  let cover=0;
  for(let j=0;j<points.length;j++){
   const a=points[j],b=points[(j+1)%points.length],n=unit([b[1]-a[1],a[0]-b[0]]),dist=Math.abs(dot(n,a));
   if(dist>.0001)cover=Math.max(cover,(Math.abs(n[0])*w/2+Math.abs(n[1])*h/2)/dist);
  }
  const goal=Math.max(base,cover*1.035),start=performance.now();
  return new Promise(resolve=>{flightResolve=resolve;const step=now=>{flightFrame=0;if(t!==token||!isOpen()){flightResolve=null;resolve(false);return;}
   const p=ms?clamp((now-start)/ms,0,1):1,e=smooth(p),turn=smooth(p/.70),z=base*Math.pow(goal/base,e);
   q=slerp(from,to,turn);
   draw({ctx:flightCtx,width:w,height:h,dpr:d,scale:z,origin:[w/2,h*(.49+.01*e)],clear:smooth((p-.6)/.4)});
   if(p<1)flightFrame=requestAnimationFrame(step);else{flightResolve=null;resolve(true);}
  };step(start);});
 }
 function cancelReveal(){token++;if(flightFrame)cancelAnimationFrame(flightFrame);flightFrame=0;if(flightResolve){const done=flightResolve;flightResolve=null;done(false);}animations.forEach(a=>a.cancel());animations=[];entering=false;committing=false;approach=0;if(entryQ){q=entryQ;entryQ=null;}reveal.hidden=true;canvas.style.visibility='';reveal.style.opacity='1';flightBg.style.opacity='0';flightCanvas.style.opacity='1';frame.style.opacity='0';hero.removeAttribute('src');flightCanvas.width=flightCanvas.height=1;shell.removeAttribute('aria-busy');draw();}
 reveal.querySelector('.db-poly-reveal-close').onclick=()=>cancelReveal();
 document.addEventListener('keydown',e=>{if(entering&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancelReveal();}},{capture:true});
 function runAnimation(el,frames,opts){const a=el.animate(frames,opts);animations.push(a);return a.finished;}
 function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
 async function enter(i){if(entering||!isOpen())return;const r=realms[i];if(!r)return;stop();entering=true;entryQ=q.slice();const t=++token,ms=reduced.matches?0:1;const valid=()=>t===token&&isOpen();shell.setAttribute('aria-busy','true');hero.src=r.url;hero.alt=r.title;fallback.textContent=r.title;fallback.hidden=true;hero.style.visibility='';reveal.hidden=true;frame.style.opacity='0';flightBg.style.opacity='0';
 try{
  // Decode the artwork while flying forward. It stays invisible until
  // the solid completely fills the stage. Never reparent to document.body.
  const decoded=Promise.race([hero.decode().then(()=>true,()=>false),wait(1700).then(()=>false)]);
  reveal.hidden=false;canvas.style.visibility='hidden';flightCanvas.style.opacity='1';title.textContent=r.title;
  if(!await flight(i,1250*ms,t)||!valid()){if(t===token)cancelReveal();return;}
  let ready=await decoded;
  if(!valid()){if(t===token)cancelReveal();return;}
  if(!ready&&r.image){hero.src=r.image.toDataURL();ready=await hero.decode().then(()=>true,()=>false);}
  if(!valid()){if(t===token)cancelReveal();return;}
  if(!ready){hero.removeAttribute('src');hero.style.visibility='hidden';fallback.hidden=false;}
  // Only now blend from the fully enlarged face into the clean, uncropped
  // realm image. Both layers occupy exactly the original stage rectangle.
  await runAnimation(frame,[{opacity:0},{opacity:1}],{duration:420*ms,easing:'ease-in-out',fill:'forwards'});
  if(!valid()){if(t===token)cancelReveal();return;}
  frame.style.opacity='1';flightCanvas.style.opacity='0';flightBg.style.opacity='1';
  await wait(2000);if(!valid()){if(t===token)cancelReveal();return;}
  // Fade to black in the enclosure, then let the native realm handler
  // navigate the list. Keep black in place while its scroll is in motion.
  animations.forEach(a=>a.cancel());animations=[];
  await runAnimation(frame,[{opacity:1},{opacity:0}],{duration:300*ms,easing:'ease-in-out',fill:'forwards'});
  if(!valid()){if(t===token)cancelReveal();return;}
  committing=true;const card=originalCards.get(r.id);if(card?.isConnected){card.click();}else if(typeof dbEnterDreamRealm==='function'){dbEnterDreamRealm(r.id,r.title,null);}else{select.value=r.id;select.dispatchEvent(new Event('change',{bubbles:true}));}
  await wait(550*ms);if(t!==token)return;
 }catch(_){if(t===token)cancelReveal();return;}
 cancelReveal();
 }
 gallery.prepend(shell,toggle);gallery.classList.add('db-poly-ready');toggle.onclick=()=>{const list=gallery.classList.toggle('db-poly-list');toggle.textContent=list?'3D navigator':'Realm list';toggle.setAttribute('aria-expanded',String(list));stop();cancelReveal();if(!list){size();draw();}};
 function refresh(){if(isOpen()){load();size();draw();}else{stop();if(entering&&(!committing||document.hidden||overlay.classList.contains('hidden')||filters.hidden))cancelReveal();}}
 new ResizeObserver(()=>{size();refresh();}).observe(stage);new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;refresh();},{root:$('dbLibraryScroll')||null,threshold:0}).observe(shell);const observer=new MutationObserver(refresh);observer.observe(overlay,{attributes:true,attributeFilter:['class','aria-hidden']});observer.observe(filters,{attributes:true,attributeFilter:['hidden']});window.addEventListener('resize',()=>{if(entering&&!committing)cancelReveal();});document.addEventListener('visibilitychange',refresh);window.addEventListener('pagehide',()=>{stop();cancelReveal();});window.addEventListener('pageshow',refresh);select.addEventListener('change',()=>{const i=realms.findIndex(r=>r.id===select.value);if(i>=0)faceFront(i);});
 // Static transmission flicker is intentionally low-rate and only runs when visible.
 setInterval(()=>{if(isOpen()&&!entering&&!pointers.size&&!raf&&!reduced.matches){noiseStep++;draw();}},180);
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
