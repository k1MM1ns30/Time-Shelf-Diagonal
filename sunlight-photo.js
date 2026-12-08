// Replace the old sunlight script tag with this file. Load after index.js.
(() => {
  const IDLE = 10;
  const FADE = 7;
  const RETURN = 2;
  const STRENGTH = 0.94;

  function init(){
    if(document.getElementById('photo-daylight-style')) return;
    const root=document.documentElement;
    const style=document.createElement('style');
    style.id='photo-daylight-style';
    style.textContent=`
      .idle-print {
        position:absolute !important;
        inset:0 auto auto 0 !important;
        margin:0 !important;
        pointer-events:none !important;
        filter:url("#shelf-sun-fade");
        opacity:0;
      }
      .book > .idle-print, .photo-flight .idle-print {
        width:100% !important; height:100% !important;
      }
      .book > .idle-print { object-fit:cover; }
      .photo-flight .idle-print { object-fit:contain; }
    `;
    document.head.append(style);

    // Reuse the archive's existing blue print treatment, one photo at a time.
    // No viewport-sized element, root filter, moving mask or camera changes.
    const copies=new Map();
    function refresh(limit=Infinity){
      const visible=new Set();
      for(const img of document.querySelectorAll('.book > img:first-child, #thumb, .photo-flight > div > img:first-child')){
        if(!img.getAttribute('src')||img.closest('[hidden]')||getComputedStyle(img).visibility==='hidden')continue;
        visible.add(img);
        let copy=copies.get(img);
        if(!copy){
          if(limit--<=0)continue;
          copy=img.cloneNode(false);
          copy.removeAttribute('id');
          copy.className='idle-print';
          copy.alt='';
          copy.setAttribute('aria-hidden','true');
          copy.draggable=false;
          img.parentElement.append(copy);
          copies.set(img,copy);
          if(state)animateCopy(copy);
        }
        if(copy.src!==img.src)copy.src=img.src;
        if(img.id==='thumb'){
          copy.style.width=img.offsetWidth+'px';
          copy.style.height=img.offsetHeight+'px';
        }
      }
      for(const [img,copy] of copies){
        if(!visible.has(img)){copy.remove();copies.delete(img)}
      }
    }
    let last=Date.now(), state=null, timer, warm, grace=0, pointer;
    const blocked=()=>!!document.querySelector('dialog[open]');
    const strength=Math.max(0,Math.min(1,STRENGTH));
    const paper='rgb('+Math.round(255-28*strength)+','+Math.round(255-13*strength)+',255)';
    const ink='rgb('+Math.round(45*strength)+','+Math.round(110*strength)+','+Math.round(193*strength)+')';

    // Prepare a few invisible copies at a time before the fade begins.
    function prepare(){
      if(state||document.hidden||blocked())return;
      const count=copies.size;
      refresh(10);
      if(copies.size>count)warm=requestAnimationFrame(prepare);
    }
    function cancel(){
      if(state)for(const a of state.animations)a.cancel();
      state=null;
    }
    function clear(){
      cancel();
      for(const copy of copies.values())copy.remove();
      copies.clear();
    }
    function animate(el,frames){
      const a=el.animate(frames,{
        duration:state.duration,fill:'both',
        easing:state.back?'cubic-bezier(.32,0,.22,1)':'cubic-bezier(.42,0,.58,1)'
      });
      a.currentTime=Math.min(state.duration,Math.max(0,Date.now()-state.start));
      state.animations.push(a);
    }
    function animateCopy(copy){
      animate(copy,[{opacity:state.back?state.opacity:0},{opacity:state.back?0:strength}]);
    }
    function transition(back,start){
      // Read the actual displayed values once, including a partially finished fade.
      const first=copies.values().next().value;
      const opacity=back&&first?Number(getComputedStyle(first).opacity):0;
      const elements=[root,document.body,...document.querySelectorAll(
        '#archive-actions button, #shelf-caption, figure figcaption'
      )];
      const colors=elements.map(el=>{
        const bg=el===root||el===document.body;
        const key=bg?'backgroundColor':'color';
        const source=el===root&&!back?document.body:el;
        return {el,key,from:getComputedStyle(source)[key],to:bg?paper:ink};
      });
      cancel();
      state={back,start,opacity,duration:Math.max(1,1000*(back?RETURN:FADE)),animations:[]};
      for(const copy of copies.values())animateCopy(copy);
      for(const {el,key,from,to} of colors){
        const target=back?getComputedStyle(el===root?document.body:el)[key]:to;
        animate(el,[{[key]:from},{[key]:target}]);
      }
    }
    function sync(){
      clearTimeout(timer);
      cancelAnimationFrame(warm);
      if(blocked()){clear();return}
      if(document.hidden)return;
      const now=Date.now();
      if(state){
        const elapsed=Math.max(0,now-state.start);
        for(const a of state.animations)a.currentTime=Math.min(state.duration,elapsed);
        if(!state.back)return;
        if(elapsed<state.duration){
          timer=setTimeout(sync,state.duration-elapsed);
          return;
        }
        clear();
      }
      const start=last+IDLE*1000, wait=start-now;
      if(wait>0){
        if(wait<=1200)prepare();
        timer=setTimeout(sync,wait>1200?wait-1200:wait);
        return;
      }
      refresh();
      transition(false,start);
    }
    function activity(e){
      if(!e.isTrusted||document.hidden||!document.hasFocus()||blocked())return;
      const now=Date.now();
      if(e.type==='pointermove'){
        const same=pointer&&pointer.x===e.clientX&&pointer.y===e.clientY;
        pointer={x:e.clientX,y:e.clientY};
        if(same||now<grace)return;
      }
      if(e.type==='pointerdown'&&e.pointerType==='mouse'&&now<grace)return;
      if(e.type==='keydown'&&(e.metaKey||e.altKey||['Meta','Alt','Shift','Control','Tab'].includes(e.key)))return;
      last=now;
      if(state?.back)return;
      if(state)transition(true,now);
      else if(copies.size)clear();
      sync();
    }
    function resume(){
      grace=Date.now()+500;
      sync();
      if(state)refresh();
    }
    for(const type of ['pointermove','pointerdown','wheel','touchmove','keydown']){
      window.addEventListener(type,activity,{capture:true,passive:true});
    }
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pageshow',resume);
    window.addEventListener('resize',()=>{if(state)refresh()});
    let paused=blocked();
    new MutationObserver(changes=>{
      const next=blocked();
      if(next!==paused){paused=next;last=Date.now();sync()}
      else if(state&&changes.some(c=>{
        if(c.target.classList?.contains('idle-print'))return false;
        if(c.type==='attributes')return true;
        return [...c.addedNodes,...c.removedNodes].some(n=>
          n.nodeType===1&&!n.classList.contains('idle-print')&&
          (n.matches('img,.photo-flight,.slot')||n.querySelector('img')));
      }))refresh();
    }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','src','hidden']});
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
