/* Dream Binder 15.6.2 — visual-only, two traces per opening. */
(()=>{
"use strict";
const shapes={"source":[["path",{"d":"M5 24h6l5-11 8 22 8-22 5 11h6"}],["path",{"d":"M24 4l19 20-19 20L5 24Z"}]],"shape":[["path",{"d":"M5 36L18 12l12 24 13-24M5 30h38"}],["path",{"d":"M24 4l20 20-20 20L4 24Z"}]],"resonance":[["ellipse",{"cx":"24","cy":"24","rx":"19","ry":"10","transform":"rotate(45 24 24)"}],["ellipse",{"cx":"24","cy":"24","rx":"19","ry":"10","transform":"rotate(-45 24 24)"}],["circle",{"cx":"24","cy":"24","r":"4"}]],"motion":[["ellipse",{"cx":"24","cy":"24","rx":"20","ry":"10","transform":"rotate(-35 24 24)"}],["path",{"d":"M12 7a21 21 0 0 1 29 22M36 27l5 2 2-5M36 41A21 21 0 0 1 7 19M12 21l-5-2-2 5"}],["circle",{"cx":"24","cy":"24","r":"3"}]],"fx":[["path",{"d":"M24 3l5 15 15 6-15 5-5 16-5-16-15-5 15-6Z"}],["path",{"d":"M8 8l8 8m16 16 8 8M40 8l-8 8M16 32l-8 8"}]],"master":[["path",{"d":"M24 3l21 21-21 21L3 24Z"}],["circle",{"cx":"24","cy":"24","r":"13"}],["path",{"d":"M24 11v26M11 24h26"}],["circle",{"cx":"24","cy":"24","r":"4"}]]};
const NS='http://www.w3.org/2000/svg', IDLE=4500, states=[];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let timer=0,lastActivity=performance.now();
const quality=()=>{
 const value=document.getElementById('dbVisualQuality')?.value;
 return ['eco','balanced','cinematic'].includes(value)?value:'balanced';
};
function svgNode(tag,attrs={}){
 const n=document.createElementNS(NS,tag);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
 return n;
}
function group(spec,cls,laser=false){
 const g=svgNode('g',{class:cls});
 spec.forEach(([tag,attrs],i)=>{
  const n=svgNode(tag,{...attrs,pathLength:100});
  if(laser){n.setAttribute('class','db-glyph-laser '+laser);n.style.setProperty('--db-glyph-delay',`${i*.12}s`);}
  g.append(n);
 });return g;
}
function mount(panel){
 const kind=Object.keys(shapes).find(k=>panel.classList.contains('db-renaissance-'+k));
 if(!kind)return;
 const spec=shapes[kind],svg=svgNode('svg',{class:'db-resonant-glyph',viewBox:'0 0 48 48','aria-hidden':'true',focusable:'false'});
 svg.append(group(spec,'db-glyph-engraving'));
 const light=svgNode('g',{class:'db-glyph-light'});
 light.append(group(spec,'db-glyph-halo'),group(spec,'db-glyph-glow'));svg.append(light);
 svg.append(group(spec,'db-glyph-laser-layer','db-glyph-laser-halo'),group(spec,'db-glyph-laser-layer','db-glyph-laser-core'));
 panel.append(svg);panel.classList.add('db-glyph-mounted');
 const s={panel,svg,session:false,visible:false,first:false,second:false,opened:0};states.push(s);
 panel.addEventListener('toggle',sync);
}
function isOpen(s){return s.panel.open&&!s.panel.closest('[hidden]')&&s.panel.getClientRects().length>0;}
function allowed(s){return s.session&&s.visible&&!document.hidden&&!reduced.matches;}
function stop(s){s.svg.classList.remove('db-glyph-tracing','db-glyph-breathe');}
function trace(s){
 s.svg.classList.remove('db-glyph-tracing');
 // Restart only for a real opening or the single idle retrace, never on edits.
 void s.svg.getBoundingClientRect();
 s.svg.classList.add('db-glyph-tracing');
}
function schedule(){
 clearTimeout(timer);timer=0;
 const now=performance.now();let next=Infinity;
 for(const s of states){
  if(!allowed(s)||!s.first||s.second)continue;
  const due=Math.max(s.opened,lastActivity)+IDLE;
  if(due<=now){s.second=true;trace(s);}else next=Math.min(next,due);
 }
 if(Number.isFinite(next))timer=setTimeout(schedule,Math.max(1,next-now));
}
function sync(){
 const q=quality();
 for(const s of states){
  const open=isOpen(s);s.svg.dataset.quality=q;
  if(open!==s.session){
   stop(s);s.session=open;s.first=false;s.second=false;s.opened=performance.now();
  }
  if(!allowed(s)){stop(s);continue;}
  s.svg.classList.toggle('db-glyph-breathe',q!=='eco');
  if(!s.first){s.first=true;s.opened=performance.now();trace(s);}
 }
 schedule();
}
// Real interaction delays the one pending retrace. It never starts a new trace.
function activity(){lastActivity=performance.now();}
for(const type of ['pointerdown','pointerup','keydown','input','change','wheel','scroll'])
 document.addEventListener(type,activity,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{activity();sync();});
reduced.addEventListener?.('change',sync);
const event=window.dbVisualQuality?.event;if(event)document.addEventListener(event,sync);
document.addEventListener('change',e=>{if(e.target?.id==='dbVisualQuality')sync();});
for(const panel of document.querySelectorAll('.db-edit-console .db-pane-modules > details.db-renaissance'))mount(panel);
// Observe the glyph itself (rather than a tall panel) to avoid offscreen painting.
const io=new IntersectionObserver(entries=>{
 for(const e of entries){const s=states.find(x=>x.svg===e.target);if(s)s.visible=e.isIntersecting&&e.intersectionRatio>0;}
 sync();
},{threshold:0});
for(const s of states)io.observe(s.svg);
const paneObserver=new MutationObserver(sync);
for(const pane of document.querySelectorAll('.db-edit-pane'))paneObserver.observe(pane,{attributes:true,attributeFilter:['hidden']});
sync();
})();
