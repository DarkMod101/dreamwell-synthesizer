/* DreamWalker 13.8.4 — crystal dials are a view of existing controls.
   Pointer drags preview locally and commit once on release, retaining Undo semantics.
   No polling, animation loop, worklet or audio nodes. */
(()=>{
 'use strict';
 const dials=[...document.querySelectorAll('.dw-crystal-dial')];
 const records=[];
 for(const dial of dials){
  const input=document.getElementById(dial.dataset.crystalFor);if(!input)continue;
  const values=input.tagName==='SELECT'?[...input.options].map(o=>Number(o.value)):Array.from({length:Math.round((Number(input.max)-Number(input.min))/Number(input.step))+1},(_,i)=>Number(input.min)+i*Number(input.step));
  const closest=v=>values.reduce((best,n,i)=>Math.abs(n-v)<Math.abs(values[best]-v)?i:best,0);
  const current=()=>closest(Number(input.value));
  const readout=dial.querySelector('.dw-crystal-readout');let drag=null;
  const describe=(v,preview=false)=>input.id==='dwArtGate'&&v===0?'Global':input.id==='dbWalkerPitch'?( !preview&&document.getElementById('dbWalkerPitchValue')?.textContent==='REST'?'REST':`${v>0?'+':''}${v} st`):`${v}%`;
  const paint=(index=current(),preview=false)=>{const value=values[index],fraction=index/(values.length-1||1);dial.style.setProperty('--dw-turn',`${-135+270*fraction}deg`);dial.style.setProperty('--dw-fill',`${270*fraction}deg`);const label=describe(value,preview);readout.textContent=label;dial.setAttribute('aria-valuemin',String(values[0]));dial.setAttribute('aria-valuemax',String(values.at(-1)));dial.setAttribute('aria-valuenow',String(value));dial.setAttribute('aria-valuetext',label);};
  const refresh=()=>{if(!drag)paint();};
  const commit=index=>{const value=values[Math.max(0,Math.min(values.length-1,index))];if(Number(input.value)!==value){input.value=String(value);if(input.tagName==='INPUT')input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}refresh();};
  dial.addEventListener('pointerdown',e=>{if(drag||e.button!==0)return;e.preventDefault();dial.focus({preventScroll:true});drag={id:e.pointerId,y:e.clientY,start:current(),next:current()};dial.setPointerCapture(e.pointerId);});
  dial.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const delta=drag.y-e.clientY;if(Math.abs(delta)<2)return;drag.next=Math.max(0,Math.min(values.length-1,drag.start+Math.round(delta*(values.length-1)/140)));paint(drag.next,true);});
  dial.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.id)return;const next=drag.next;drag=null;commit(next);});
  for(const event of ['pointercancel','lostpointercapture'])dial.addEventListener(event,e=>{if(drag&&e.pointerId===drag.id){drag=null;refresh();}});
  dial.addEventListener('keydown',e=>{const i=current();let next;if(['ArrowUp','ArrowRight','+'].includes(e.key))next=i+1;else if(['ArrowDown','ArrowLeft','-'].includes(e.key))next=i-1;else if(e.key==='Home')next=0;else if(e.key==='End')next=values.length-1;else return;e.preventDefault();commit(next);});
  const fine=document.createElement('div');fine.className='dw-crystal-fine';
  for(const [symbol,delta] of [['−',-1],['+',1]]){const b=document.createElement('button');b.type='button';b.textContent=symbol;b.setAttribute('aria-label',`${dial.dataset.crystalName} ${delta<0?'decrease':'increase'}`);b.addEventListener('click',()=>commit(current()+delta));fine.append(b);}dial.parentElement.append(fine);
  input.addEventListener('input',refresh);input.addEventListener('change',refresh);records.push(refresh);refresh();
 }
 window.dbCrystalRefresh=()=>records.forEach(refresh=>refresh());
 if(records.length===8)document.querySelector('.dw-crystal-tablet')?.classList.add('dw-crystal-enhanced');
})();
