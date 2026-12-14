/* Dream Binder 15.8.1d — dedicated pointer gestures for premium FX knobs. */
(()=>{'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function mount(){
  for(const dial of document.querySelectorAll('#dbAdvancedFxRack [data-afx] .afx-dial')){
   const input=dial.querySelector('input[type=range][data-param]');
   if(!input||dial.dataset.afxTouch==='ready')continue;
   dial.dataset.afxTouch='ready';
   let drag=null;
   function finish(e){
    if(!drag||(e&&e.pointerId!==drag.id))return;
    const {id,changed}=drag;drag=null;
    dial.classList.remove('afx-dragging');
    if(dial.hasPointerCapture(id))dial.releasePointerCapture(id);
    if(changed)input.dispatchEvent(new Event('change',{bubbles:true}));
   }
   dial.addEventListener('pointerdown',e=>{
    if(drag||e.button!==0||input.disabled)return;
    e.preventDefault();
    const min=Number(input.min),max=Number(input.max),step=Number(input.step)||.01;
    if(!Number.isFinite(min)||!Number.isFinite(max)||max<=min)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:Number(input.value),min,max,step,axis:null,changed:false};
    try{dial.setPointerCapture(e.pointerId);}catch(_){drag=null;return;}
    dial.classList.add('afx-dragging');
    input.focus({preventScroll:true});
   },{passive:false});
   dial.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    e.preventDefault();
    const dx=e.clientX-drag.x,dy=drag.y-e.clientY;
    if(!drag.axis){if(Math.max(Math.abs(dx),Math.abs(dy))<3)return;drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';}
    // Lock the initial dominant axis; diagonal drift cannot change sensitivity.
    const dist=drag.axis==='x'?dx:dy;
    const raw=drag.start+dist*(drag.max-drag.min)/180;
    const next=Number(clamp(drag.min+Math.round((raw-drag.min)/drag.step)*drag.step,drag.min,drag.max).toFixed(8));
    if(next===Number(input.value))return;
    input.value=String(next);drag.changed=true;
    input.dispatchEvent(new Event('input',{bubbles:true}));
   },{passive:false});
   for(const type of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(type,finish);
   // Prevent label activation/native range click from jumping the value after release.
   dial.addEventListener('click',e=>e.preventDefault());
   dial.addEventListener('dragstart',e=>e.preventDefault());
   dial.addEventListener('contextmenu',e=>e.preventDefault());
   window.addEventListener('blur',()=>finish());
   document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();});
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
