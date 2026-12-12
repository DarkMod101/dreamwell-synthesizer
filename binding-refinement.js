/* Dream Binder 15.3 — Binding workflow. All audio changes use existing handlers. */
(()=>{'use strict';
const $=id=>document.getElementById(id), panel=$('dbBindingCompare'), picker=$('dbBrefPicker');if(!panel||!picker)return;
const mode=()=>dbGetMode(), sideKey=()=>[mode(),dbUI.A.value,dbUI.B.value].join('|');
let saved=null, expectedMix=null, applying=false, frame=0, side='A', entries=[], limit=40, opener=null;
const mixButtons=[...panel.querySelectorAll('[data-bref-mix]')], edits=[...panel.querySelectorAll('[data-bref-edit]')];
function describe(p){if(!p)return 'Not captured / unavailable';if(p.engine==='evolution'){const leaves=p.evolution?.leaves||[];return `EVOLUTION · G${p.evolution?.depth??'?'} · ${leaves.length} layers`;}return String(p.engine||'synth').toUpperCase();}
function sync(){frame=0;if(saved&&(saved.key!==sideKey()||expectedMix!==Number(dbUI.balance.value)))saved=null;const m=mode(),n=Number(dbUI.balance.value),target=$('dbBindingEditTarget')?.value||'A';
 for(const k of ['A','B']){const p=dbSettingsForLayer(dbUI[k].value),el=$('dbBrefInfo'+k),txt=describe(p);if(el.textContent!==txt)el.textContent=txt;}
 $('dbBrefMix').textContent=m==='layer'?`A ${100-n} · B ${n}`:m==='split'?'SPLIT MODE':'SINGLE MODE';
 for(const b of mixButtons){b.disabled=m!=='layer';b.setAttribute('aria-pressed',String(m==='layer'&&Number(b.dataset.brefMix)===n));}
 $('dbBrefRestore').disabled=m!=='layer'||!saved;$('dbBrefTarget').textContent=m==='off'?'Enable Binding':target==='both'?'A + B':target;
 for(const b of edits){b.disabled=m==='off'||!$('dbBindingEditTarget');b.setAttribute('aria-pressed',String(m!=='off'&&b.dataset.brefEdit===target));}
 $('dbBrefHint').textContent=m==='layer'?'Audition changes the actual balance; Restore Mix recalls the blend before comparison. Shared effect tails may remain audible. A previously silent layer may start a new voice.':m==='split'?'Comparison is available in Layer mode. Edit targets remain independent.':'Choose sources, then enable Binding to compare them.';
}
function request(){if(!frame)frame=requestAnimationFrame(sync);}
function setMix(n){if(mode()!=='layer')return;expectedMix=n;applying=true;try{dbUI.balance.value=String(n);dbUI.balance.dispatchEvent(new Event('input',{bubbles:true}));dbUI.balance.dispatchEvent(new Event('change',{bubbles:true}));}finally{applying=false;}sync();}
for(const b of mixButtons)b.addEventListener('click',()=>{if(mode()!=='layer')return;const n=Number(b.dataset.brefMix);if(n===Number(dbUI.balance.value))return;if(!saved||saved.key!==sideKey())saved={key:sideKey(),mix:Number(dbUI.balance.value)};setMix(n);});
$('dbBrefRestore').addEventListener('click',()=>{if(!saved||saved.key!==sideKey()||mode()!=='layer')return;const n=saved.mix;saved=null;setMix(n);});
for(const b of edits)b.addEventListener('click',()=>{const el=$('dbBindingEditTarget');if(mode()==='off'||!el)return;el.value=b.dataset.brefEdit;el.dispatchEvent(new Event('change',{bubbles:true}));sync();});
for(const type of ['input','change'])document.addEventListener(type,e=>{const id=e.target?.id;if(id==='dbBlend'&&!applying)saved=null;if(['dbPerformanceMode','dbLayerA','dbLayerB','dbBindingEditTarget','dbBlend'].includes(id))request();});
// Use the original source selectors as the authoritative catalog. Only resolve patches once per opening.
function render(){const terms=$('dbBrefSearch').value.toLowerCase().trim().split(/\s+/).filter(Boolean),kind=$('dbBrefType').value;
 const list=entries.filter(e=>(kind==='all'||e.engine===kind)&&terms.every(t=>e.search.includes(t)));const host=$('dbBrefResults');host.replaceChildren();
 for(const e of list.slice(0,limit)){const b=document.createElement('button');b.type='button';b.className='db-bref-result';b.dataset.brefValue=e.value;const name=document.createElement('strong');name.textContent=e.label;const meta=document.createElement('small');meta.textContent=e.group+' · '+e.info+(e.value===dbUI[side].value?' · SELECTED':'');b.append(name,meta);b.setAttribute('aria-pressed',String(e.value===dbUI[side].value));b.addEventListener('click',()=>{const sel=dbUI[side];if([...sel.options].some(o=>o.value===e.value)&&sel.value!==e.value){saved=null;sel.value=e.value;sel.dispatchEvent(new Event('change',{bubbles:true}));}picker.close();sync();});host.append(b);}
 $('dbBrefCount').textContent=`${list.length} matching sounds · showing ${Math.min(limit,list.length)}`;$('dbBrefMore').hidden=list.length<=limit;
}
for(const b of document.querySelectorAll('[data-bref-find]'))b.addEventListener('click',()=>{side=b.dataset.brefFind;opener=b;entries=[...dbUI[side].options].filter(o=>!o.disabled&&o.value).map(o=>{const p=dbSettingsForLayer(o.value);if(!p)return null;const group=o.parentElement.label||'',info=describe(p);return {value:o.value,label:o.textContent,group,info,engine:p.engine||'synth',search:[o.textContent,group,info].join(' ').toLowerCase()};}).filter(Boolean);limit=40;$('dbBrefTitle').textContent='FIND SOUND · SOURCE '+side;$('dbBrefSearch').value='';$('dbBrefType').value='all';render();if(!picker.open)picker.showModal();});
for(const id of ['dbBrefSearch','dbBrefType'])$(id).addEventListener(id==='dbBrefSearch'?'input':'change',()=>{limit=40;render();$('dbBrefResults').scrollTop=0;});
$('dbBrefMore').addEventListener('click',()=>{limit+=40;render();});$('dbBrefClose').addEventListener('click',()=>picker.close());picker.addEventListener('close',()=>{opener?.focus({preventScroll:true});opener=null;});
const observer=new MutationObserver(request);
for(const id of ['dbBindingStatus','dbLoadedPresetName','dbLoadedPresetMeta']){const e=$(id);if(e)observer.observe(e,{subtree:true,childList:true,characterData:true});}
// Replace the redundant visible target dropdown only after the new controls initialize.
$('dbBindingEditTarget')?.closest('.db-binding-edit-target')?.classList.add('db-bref-native-target');
sync();
})();
