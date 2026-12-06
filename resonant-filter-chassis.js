/* Dream Binder 11.1.1 — orientation + visibility management only. */
(() => {
  'use strict';
  function mount(){
    const panel=document.getElementById('rfPanel');
    const metal=panel?.querySelector('.rf-metal');
    if(!metal||metal.dataset.rfMounted)return;
    metal.dataset.rfMounted='true';
    const api=window.dbVisualQuality;
    const media=window.matchMedia('(orientation: landscape)');
    const assets='assets/ui/resonant-filter/';
    const art=new Map();
    let desired=null, visible=false;
    function load(mode){
      if(art.has(mode))return art.get(mode);
      const path=assets+'filter-'+mode+'-4k.webp';
      const mask=assets+'vent-mask-'+mode+'.webp';
      const promise=Promise.all([path,mask].map(src=>new Promise((resolve,reject)=>{
        const img=new Image();img.onload=()=>resolve(true);img.onerror=()=>reject(new Error(src));img.src=src;
      }))).then(()=>true,err=>{console.warn('Filter chamber artwork unavailable; retaining usable layout:',err);art.delete(mode);return false;});
      art.set(mode,promise);return promise;
    }
    function syncLive(){
      metal.dataset.rfLive=String(!!metal.dataset.rfArt&&visible&&!document.hidden&&panel.open);
    }
    function syncLayout(){
      const width=metal.getBoundingClientRect().width;
      if(!width)return;
      // Narrow split-screen landscapes retain the larger portrait hit areas.
      const next=media.matches&&width>=480?'landscape':'portrait';
      if(next===desired)return;
      desired=next;
      load(next).then(ok=>{
        if(next!==desired)return;
        if(ok)metal.dataset.rfArt=next;
        else{delete metal.dataset.rfArt;desired=null;}
        syncLive();
      });
    }
    const size=typeof ResizeObserver==='function'?new ResizeObserver(syncLayout):null;
    size?.observe(metal);
    window.addEventListener('resize',syncLayout,{passive:true});
    if(media.addEventListener)media.addEventListener('change',syncLayout);else media.addListener?.(syncLayout);
    panel.addEventListener('toggle',()=>{syncLayout();syncLive();});
    document.addEventListener('visibilitychange',syncLive);
    if(api?.observeVisible)api.observeVisible(metal,v=>{visible=v;if(v)syncLayout();syncLive();});
    else if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;syncLive();}).observe(metal);
    // On browsers without visibility support, do not animate decorative effects.
    syncLayout();syncLive();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
