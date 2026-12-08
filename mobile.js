// Load after index.js. Uses the same shelf data, upload form and filters.
(() => {
  if(document.getElementById('phone-archive'))return;
  const MOVE_MS = 620; // 사진과 날짜 이동 시간 (ms)
  // rows = 가로 묶음, columns = 세로 묶음
  const LAYOUT = 'rows';
  const style=document.createElement('style');
  style.textContent=`/* Phone layout only. The desktop archive keeps its own camera. */
#phone-archive { display:none; }
@media (max-width:760px) {
  #shelf, #shelf *, body > figure, body > #shelf-caption, body > .photo-flight {
    visibility:hidden !important;
    pointer-events:none !important;
  }
  #phone-archive {
    --side: max(16px, 4vw);
    --seam: 2px;
    --open-ratio: 1.5;
    position:fixed;
    inset:max(10px,env(safe-area-inset-top)) var(--side) calc(60px + env(safe-area-inset-bottom));
    display:grid;
    grid-template-rows:auto minmax(0,1fr) auto;
    font:400 14px/1.25 var(--body-font,"DM Sans",sans-serif);
    color:inherit;
    background:transparent;
  }
  #phone-archive button {
    font:inherit; color:inherit; border:0; padding:0; background:none;
    cursor:pointer; -webkit-tap-highlight-color:transparent;
  }
  #phone-archive .places {
    display:grid; grid-template-columns:44px 1fr 44px;
    align-items:center; min-height:52px; text-align:center;
  }
  #phone-archive .places button { min-height:44px; font-size:21px; }
  #phone-archive .places button:first-child { text-align:left; }
  #phone-archive .places button:last-child { text-align:right; }
  #phone-archive .places button:disabled { visibility:hidden; }
  .phone-scroll {
    position:relative; overflow:auto; overscroll-behavior:contain;
    touch-action:pan-y pinch-zoom; scroll-snap-type:y mandatory;
    scrollbar-width:none; overflow-anchor:none;
  }
  .phone-scroll::-webkit-scrollbar { display:none; }
  .phone-track { position:relative; }
  .phone-stop { position:absolute; left:0; width:1px; pointer-events:none; scroll-snap-align:start; }
  .phone-window { position:sticky; top:0; overflow:hidden; }
  #phone-archive .sheet {
    display:block; position:absolute; inset:0 0 auto; width:100%;
    overflow:hidden; touch-action:pan-y pinch-zoom;
  }
  #phone-archive .sheet .book {
    position:absolute; left:0; top:50%; transform:translateY(-50%);
    height:var(--full-height); width:100%; transition:none; pointer-events:none;
  }
  #phone-archive .book img { display:block; width:100%; height:100%; object-fit:cover; }
  #phone-archive .shelf-fade { position:absolute; inset:0; pointer-events:none; }
  #phone-archive .shelf-fade img { filter:url("#shelf-sun-fade"); }
  #phone-archive .phone-meta {
    display:flex; justify-content:space-between; align-items:baseline; gap:12px;
    padding-top:12px; font-size:13px; min-height:34px;
  }
  .phone-count { white-space:nowrap; font-variant-numeric:tabular-nums; }
  #phone-archive .original { overflow:auto; overscroll-behavior:contain; touch-action:pan-y pinch-zoom; }
  #phone-archive .original button { display:block; width:100%; }
  #phone-archive .original .book { position:relative; height:min(47dvh,85vw); }
  #phone-archive .original .book img { object-fit:contain; }
  #phone-archive .original:not([hidden]) + .phone-meta > :first-child { visibility:hidden; }
  .detail-credit {
    --caption-gap: 7px;
    position:relative;
    margin:calc(var(--caption-gap) - var(--blank-y,0px)) var(--blank-x,0px) 0;
    font-size:13px; line-height:1.25; overflow-wrap:anywhere;
  }
  .phone-note { margin:20px 0; white-space:pre-wrap; overflow-wrap:anywhere; }
  #phone-archive [hidden] { display:none !important; }
  #archive-actions {
    position:fixed; left:max(16px,4vw); right:max(16px,4vw);
    bottom:calc(8px + env(safe-area-inset-bottom));
  }
  #archive-actions button { min-height:44px; }
  .archive-panel { bottom:calc(56px + env(safe-area-inset-bottom)); }
}
#phone-archive .shelf-fade::after {
  content:""; position:absolute; inset:0;
  background:var(--phone-grain,none) repeat 0 0 / 96px 96px;
  opacity:var(--shelf-grain,.25); mix-blend-mode:soft-light;
}
@media(max-width:760px){
 #phone-archive .atlas{position:absolute;inset:0;grid-row:1/-1;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;scroll-snap-type:y proximity;overflow-anchor:none;touch-action:pan-y pinch-zoom}
 #phone-archive.home > :not(.atlas){display:none!important}
 #phone-archive:not(.home) .atlas{display:none}
 #phone-archive.home{
   --side:5vw;
   --vh:1vh;
   --photo:min(35vw,calc(29 * var(--vh)));
   --gap:max(4.4vw,1.4em);
   top:max(env(safe-area-inset-top),calc(2.5 * var(--vh)));
   bottom:calc(max(60px,8 * var(--vh)) + env(safe-area-inset-bottom));
 }
 @supports(height:1svh){#phone-archive.home{--vh:1svh}}
 #phone-archive .atlas{scroll-snap-type:none;overflow-x:hidden;overflow-y:auto}
 #phone-archive .pile{
   display:block;position:relative;text-align:left;
   width:calc(var(--photo) + var(--run));
   margin-left:calc((100% - var(--photo) - var(--run)) * var(--start));
   height:calc(var(--photo) / 1.5 + var(--gap));
 }
 #phone-archive .pile .book{
   position:absolute;display:block;top:0;left:0;
   width:var(--photo);height:calc(var(--photo) / 1.5);
   transform:translateX(calc(var(--run) * var(--part) * var(--spread,1)));
   transition:transform .24s ease-out;pointer-events:none;overflow:hidden;
 }
 #phone-archive .pile-label{
   display:none !important;
   position:absolute;top:calc(100% - var(--gap));left:0;right:0;
   height:var(--gap);display:flex;align-items:center;gap:1.5vw;
   font-size:clamp(11px,2.9vw,14px);opacity:0;transition:opacity .2s;
 }
 #phone-archive .pile-label small{font:inherit;color:#555;white-space:nowrap}
 #phone-archive .pile-label span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #phone-archive.columns.home{--side:4vw;--photo:20.75vw}
 #phone-archive.columns.home .atlas{
   display:grid;grid-template-columns:repeat(4,var(--photo));column-gap:3vw;
   row-gap:4vh;align-content:start;align-items:start;padding-top:4vh;
 }
 #phone-archive.columns .pile{
   width:var(--photo);margin-left:0;margin-top:var(--shift);
   height:calc(var(--photo) / 1.5 + var(--run) + 4em);
 }
 #phone-archive.columns .pile .book{
   transform:translateY(calc(var(--run) * var(--part) * var(--spread,1)));
 }
 #phone-archive.columns .pile-label{
   top:calc(var(--photo) / 1.5 + var(--run) + .5em);
   display:block;height:auto;line-height:1.25;
 }
 #phone-archive.columns .pile-label span{display:block;white-space:normal;overflow-wrap:anywhere}
 @media(prefers-reduced-motion:reduce){
   #phone-archive .pile .book,#phone-archive .pile-label{transition:none}
 }
 #phone-archive .places span{overflow-wrap:anywhere}
 #phone-archive .sheet{background:white}
}
`;
  document.head.append(style);
  const phone=matchMedia('(max-width:760px)');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const el=document.createElement('main');
  el.id='phone-archive';el.classList.add(LAYOUT);
  if(typeof shelfGrain==='string')el.style.setProperty('--phone-grain','url('+shelfGrain+')');
  el.setAttribute('aria-label','Photo archive');
  el.innerHTML=`
    <div class="atlas" aria-label="Places"></div>
    <nav class="places" aria-label="Places">
      <button aria-label="Previous place">←</button><span></span>
      <button aria-label="Next place">→</button>
    </nav>
    <div class="phone-scroll" tabindex="0" aria-label="Scroll through photographs">
      <div class="phone-track"><div class="phone-window"></div></div>
    </div>
    <section class="original" hidden>
      <button aria-label="Return to photographs"><span class="book"><img alt=""></span></button>
      <p class="detail-credit"><span class="date"></span><span class="author"></span></p>
      <p class="phone-note"></p>
    </section>
    <div class="phone-meta"><span></span><span class="phone-count"></span></div>`;
  document.body.append(el);
  const find=s=>el.querySelector(s);
  const nav=find('nav'),prev=nav.firstElementChild,next=nav.lastElementChild;
  const scroll=find('.phone-scroll'),track=find('.phone-track'),stage=find('.phone-window');
  const detail=find('.original'),meta=find('.phone-meta'),note=find('.phone-note');
  const desktop=document.getElementById('shelf');
  let lane=0,index=0,items=[],opened=false,step=60,big=220,h=0,frame=0;
  let gesture=null,suppress=0;
  const positions=new Map(),cards=new Map();
  const clamp=(x,l,r)=>Math.max(l,Math.min(r,x));
  const key=()=>items[0]?.src;
  const instant=()=>reduced.matches?'instant':'smooth';
  const credit=find('.detail-credit'), original=find('.original img');
  function alignCredit(){
    const w=original.clientWidth,h=original.clientHeight;
    if(!w||!h||!original.naturalWidth||!original.naturalHeight)return;
    // Match the actual photo edges inside the centered object-fit:contain box.
    const scale=Math.min(w/original.naturalWidth,h/original.naturalHeight);
    credit.style.setProperty('--blank-x',Math.max(0,(w-original.naturalWidth*scale)/2)+'px');
    credit.style.setProperty('--blank-y',Math.max(0,(h-original.naturalHeight*scale)/2)+'px');
  }
  original.addEventListener('load',alignCredit);
  new ResizeObserver(alignCredit).observe(original);
  function describe(){
    const p=items[index]; if(!p)return;
    positions.set(key(),index);
    nav.children[1].textContent=p.place;
    prev.disabled=false;
    next.disabled=opened||lane===shelves.length-1;
    prev.textContent=opened?'×':'←';
    prev.setAttribute('aria-label',opened?'Back to shelf':'All places');
    meta.firstElementChild.textContent=p.taken;
    meta.lastElementChild.textContent=(index+1)+' / '+items.length;
    if(opened){
      const img=find('.original img');
      img.src=p.src;img.alt=p.place+', '+p.taken;
      credit.firstElementChild.textContent=p.taken;
      credit.lastElementChild.textContent=p.photographer?' · '+p.photographer:'';
      if(img.complete)alignCredit();
      note.hidden=!p.note;
      note.textContent=p.note?'Note\n\n'+p.note:'';
      detail.scrollTop=0;
    }
  }
  // Move a temporary copy across the two scrolling containers.
  // The real labels stay in the layout so the counter never shifts.
  let flight=null,request=0;
  function stopFlight(){
    request++;
    if(flight)flight();
  }
  function box(node){
    const {left:x,top:y,width:w,height:h}=node.getBoundingClientRect();
    return {x,y,w,h};
  }
  function fit(r,img,cover){
    const scale=(cover?Math.max:Math.min)(r.w/img.naturalWidth,r.h/img.naturalHeight);
    const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
    return {x:r.x+(r.w-w)/2,y:r.y+(r.h-h)/2,w,h};
  }
  function showDetail(on){
    stopFlight();
    if(on===opened||reduced.matches||!el.animate)return setView(on);
    const id=request;
    if(!on)return travel(false);
    const preload=new Image();
    preload.src=items[index].src;
    const start=()=>{
      if(request!==id||home()||!phone.matches||items[index]?.src!==preload.getAttribute('src'))return;
      travel(true,preload);
    };
    if(preload.complete&&preload.naturalWidth)start();
    else preload.decode().then(start,start);
  }
  function travel(on,img=original){
    if(!img.naturalWidth)return setView(on);
    const from=box(on?meta.firstElementChild:credit.firstElementChild);
    const oldCard=cards.get(index);
    if(on&&!oldCard)return setView(on);
    const strip=on?box(oldCard):null;
    const full=on?null:fit(box(original),img,false);
    const ghosts=[];
    function float(node,r){
      const copy=node.cloneNode(false);
      copy.removeAttribute('id');copy.setAttribute('aria-hidden','true');
      if(node.tagName!=='IMG')copy.textContent=node.textContent;
      Object.assign(copy.style,{position:'fixed',left:r.x+'px',top:r.y+'px',
        width:r.w+'px',height:r.h+'px',margin:'0',pointerEvents:'none',
        zIndex:'100',transformOrigin:'0 0',font:getComputedStyle(node).font,
        color:getComputedStyle(node).color,whiteSpace:'nowrap'});
      el.append(copy);ghosts.push(copy);return copy;
    }
    const date=float(on?meta.firstElementChild:credit.firstElementChild,from);
    const fades=[];
    if(!on)for(const node of [credit.lastElementChild,note]){
      if(node.hidden||!node.textContent)continue;
      const copy=float(node,box(node));copy.style.whiteSpace='pre-wrap';fades.push(copy);
    }
    setView(on);
    if(on){
      const scale=Math.min(original.clientWidth/img.naturalWidth,original.clientHeight/img.naturalHeight);
      credit.style.setProperty("--blank-x",(original.clientWidth-img.naturalWidth*scale)/2+"px");
      credit.style.setProperty("--blank-y",(original.clientHeight-img.naturalHeight*scale)/2+"px");
    }
    const card=cards.get(index);
    if(!card){ghosts.forEach(n=>n.remove());return}
    const small=strip||box(card),large=full||fit(box(original),img,false);
    const crop=fit(small,img,true);
    const photo=float(img,large);
    const target=on?credit.firstElementChild:meta.firstElementChild;
    const to=box(target);
    const hidden=[target,on?original:card];
    hidden.forEach(n=>n.style.visibility='hidden');
    const animations=[];
    const play=(node,frames,duration=MOVE_MS,delay=0)=>{
      const a=node.animate(frames,{duration,delay,fill:'both',easing:'cubic-bezier(.4,0,.2,1)'});
      animations.push(a);return a;
    };
    const finish=()=>{
      if(flight!==finish)return;
      flight=null;animations.forEach(a=>a.cancel());
      ghosts.forEach(n=>n.remove());hidden.forEach(n=>n.style.removeProperty('visibility'));
    };
    flight=finish;
    const move=(x,y)=>'translate('+x+'px,'+y+'px)';
    const smallPose={transform:move(crop.x-large.x,crop.y-large.y)+' scale('+crop.w/large.w+')',
      clipPath:'inset('+Math.max(0,50*(1-small.h/crop.h))+'% '+Math.max(0,50*(1-small.w/crop.w))+'%)'};
    const largePose={transform:'translate(0px,0px) scale(1)',clipPath:'inset(0% 0%)'};
    play(photo,on?[smallPose,largePose]:[largePose,smallPose]);
    if(on){
      for(const n of [credit.lastElementChild,note])if(!n.hidden)
        play(n,[{opacity:0},{opacity:1}],MOVE_MS*.48,MOVE_MS*.52);
    }else{
      for(const n of fades)play(n,[{opacity:1},{opacity:0}],MOVE_MS*.25);
      play(scroll,[{opacity:0},{opacity:1}],MOVE_MS*.72,MOVE_MS*.28);
    }
    play(date,[{transform:move(0,0)},{transform:move(to.x-from.x,to.y-from.y)}]).finished.then(finish,finish);
  }
  window.addEventListener('resize',stopFlight);
  detail.addEventListener('touchstart',stopFlight,{passive:true});
  scroll.addEventListener('touchstart',stopFlight,{passive:true});
  function setView(on){
    opened=on;detail.hidden=!on;scroll.hidden=on;
    describe();
    if(!on)measure();
  }
  function go(i){
    stopFlight();
    i=clamp(i,0,items.length-1);
    if(opened){index=i;describe();return}
    scroll.scrollTo({top:i*step,behavior:instant()});
  }
  function card(i){
    const p=items[i],b=document.createElement('button');
    b.className='sheet';
    b.setAttribute('aria-label',p.place+', '+p.taken);
    const book=document.createElement('span');book.className='book';
    const img=new Image();img.alt='';img.src=p.src;img.draggable=false;
    book.append(img);
    applyShelfFade(book,shelfAge(i,items.length));
    b.tint=book.querySelector('.shelf-fade');
    b.strength=Number(b.tint?.style.opacity||0);
    b.append(book);stage.append(b);cards.set(i,b);
    b.onclick=()=>{
      if(performance.now()<suppress)return;
      if(i===index)showDetail(true);else go(i);
    };
    return b;
  }
  // As one card folds, its neighbor opens by exactly the same amount.
  function geometry(i,p,H,B,S){
    const base=Math.floor(p),f=p-base,d=i-base,extra=B-S;
    const y=(H-B)/2-f*S+d*S+(d===1?extra*(1-f):d>1?extra:0);
    return [y,S+extra*Math.max(0,1-Math.abs(i-p))];
  }
  function draw(){
    frame=0;if(!phone.matches||home()||opened||!items.length||!h)return;
    const p=clamp(scroll.scrollTop/step,0,items.length-1),nearest=Math.round(p);
    if(nearest!==index){index=nearest;describe()}
    const seam=parseFloat(getComputedStyle(el).getPropertyValue('--seam'))||0;
    const radius=Math.ceil(h/step/2)+2;
    for(const [i,b] of cards)if(Math.abs(i-nearest)>radius){b.remove();cards.delete(i)}
    for(let i=Math.max(0,nearest-radius);i<=Math.min(items.length-1,nearest+radius);i++){
      const b=cards.get(i)||card(i);
      const [y,size]=geometry(i,p,h,big,step);
      b.style.transform='translateY('+y+'px)';
      b.style.height=Math.max(1,size-seam)+'px';
      if(b.tint){
        const t=Math.min(1,Math.abs(i-p));
        b.tint.style.opacity=b.strength*t*t*(3-2*t);
      }
      b.tabIndex=i===index?0:-1;
      b.setAttribute('aria-expanded',String(i===index));
    }
  }
  function measure(){
    if(!phone.matches||home()||opened||!items.length)return;
    h=scroll.clientHeight;if(!h)return;
    const ratio=parseFloat(getComputedStyle(el).getPropertyValue('--open-ratio'))||1.5;
    big=Math.min(scroll.clientWidth/ratio,h*.57);
    step=Math.max(24,(h-big)/8);
    stage.style.height=h+'px';stage.style.setProperty('--full-height',big+'px');
    track.style.height=(h+(items.length-1)*step)+'px';
    track.querySelectorAll('.phone-stop').forEach((s,i)=>{
      s.style.top=i*step+'px';s.style.height=h+'px';
    });
    scroll.scrollTop=index*step;draw();
  }

  const atlas=find('.atlas');
  let homeTop=0,scheduled=false;
  const home=()=>el.classList.contains('home');
  const year=p=>String(p.taken).match(/[12]\d{3}/)?.[0]||'';
  function paintPiles(){
    scheduled=false;
    if(!home()||!phone.matches)return;
    const middle=atlas.scrollTop+Math.min(atlas.clientHeight/2,atlas.lastElementChild ? atlas.lastElementChild.offsetTop+atlas.lastElementChild.offsetHeight/2 : 0);
    const piles=Array.from(atlas.children);
    const weights=piles.map(b=>{
      const distance=Math.abs(b.offsetTop+b.offsetHeight/2-middle);
      return clamp(1-distance/(b.offsetHeight*.95),0,1);
    });
    piles.forEach((b,i)=>{
      const t=weights[i],focus=t*t*(3-2*t);
      b.lastElementChild.style.opacity=focus;
      b.style.setProperty('--spread',.92+.08*focus);
    });
  }
  function sizeAtlas(){paintPiles()}
  atlas.addEventListener('pointerdown',e=>{
    const b=e.target.closest('.pile');
    if(b){b.lastElementChild.style.opacity=1;b.style.setProperty('--spread',1)}
  },{passive:true});
  atlas.addEventListener('scroll',()=>{
    if(!scheduled){scheduled=true;requestAnimationFrame(paintPiles)}
  },{passive:true});
  new ResizeObserver(sizeAtlas).observe(atlas);
  function overview(rebuild=false){
    stopFlight();
    if(!phone.matches)return;
    opened=false;detail.hidden=true;el.classList.add('home');
    if(rebuild){
      atlas.replaceChildren();
      const data=new Map(buttons.map((b,i)=>[b,entries[i][2]]));
      shelves.forEach((group,n)=>{
        const photos=group.cards.map(c=>data.get(c.b));
        if(!photos.length)return;
        const b=document.createElement('button');
        b.className='pile';b.books=[];
        const length=photos.length-1;
        b.style.setProperty('--start',[0,0,.4,.14,.72,.28][n%6]);
        b.style.setProperty('--shift',[0,10,28,19][n%4]+'vw');
        b.style.setProperty('--run',LAYOUT==='columns'
          ? Math.min(60,length*2.35)+'vw'
          : Math.min(53,length*3.15)+'vw');
        // Sample long stacks only on the overview. Browsing includes every photo.
        const count=Math.min(16,photos.length);
        for(let j=0;j<count;j++){
          const i=Math.round(j*(photos.length-1)/Math.max(1,count-1));
          const book=document.createElement('span');book.className='book';
          const img=new Image();img.alt='';img.decoding='async';img.src=photos[i].src;
          book.append(img);applyShelfFade(book,shelfAge(i,photos.length));
          book.style.setProperty('--part',j/Math.max(1,count-1));
          book.style.zIndex=count-j;
          b.append(book);b.books.push(book);
        }
        const label=document.createElement('span'),name=document.createElement('span'),dates=document.createElement('small');
        label.className='pile-label';
        name.textContent=photos.every(p=>p.place===photos[0].place)?photos[0].place:'Filtered photos';
        dates.textContent=[...new Set([year(photos[0]),year(photos.at(-1))])].filter(Boolean).join(' – ');
        b.setAttribute("aria-label",name.textContent+" "+dates.textContent);
        label.append(name,dates);b.append(label);atlas.append(b);
        b.onclick=()=>{
          if(performance.now()<suppress)return;
          homeTop=atlas.scrollTop;load(n);
          if(!reduced.matches)stage.animate([{opacity:.25,transform:'scale(.93)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'});
        };
      });
      if(!shelves.length)atlas.textContent='No matching photos';
    }
    sizeAtlas();
    atlas.scrollTop=rebuild?0:homeTop;
    paintPiles();
  }
  function load(n){
    stopFlight();
    if(!phone.matches||!shelves.length)return;
    el.classList.remove("home");
    lane=clamp(n,0,shelves.length-1);
    const data=new Map(buttons.map((b,i)=>[b,entries[i][2]]));
    items=shelves[lane].cards.map(c=>data.get(c.b));
    index=clamp(positions.get(key())??Math.floor(items.length/2),0,items.length-1);
    cards.clear();stage.replaceChildren();track.replaceChildren(stage);
    for(let i=0;i<items.length;i++){
      const stop=document.createElement('span');stop.className='phone-stop';track.append(stop);
    }
    showDetail(false);
  }
  prev.onclick=()=>opened?showDetail(false):overview();
  next.onclick=()=>load(lane+1);
  find('.original button').onclick=()=>{if(performance.now()>=suppress)showDetail(false)};
  scroll.addEventListener('scroll',()=>{if(flight&&!opened&&Math.abs(scroll.scrollTop-index*step)>2)stopFlight();if(!frame)frame=requestAnimationFrame(draw)},{passive:true});
  el.addEventListener('wheel',e=>{
    e.stopPropagation();
    if(opened&&detail.scrollHeight<=detail.clientHeight&&Math.abs(e.deltaY)>8){
      e.preventDefault();
      if(performance.now()>suppress){go(index+Math.sign(e.deltaY));suppress=performance.now()+180}
    }
  },{passive:false});
  el.addEventListener('touchstart',e=>{
    e.stopPropagation();gesture=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  el.addEventListener('touchmove',e=>e.stopPropagation(),{passive:true});
  el.addEventListener('touchcancel',()=>{gesture=null});
  el.addEventListener('touchend',e=>{
    if(home()||!gesture)return;
    const t=e.changedTouches[0],dx=t.clientX-gesture.clientX,dy=t.clientY-gesture.clientY;
    gesture=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))<32)return;
    suppress=performance.now()+350;
    if(Math.abs(dx)>Math.abs(dy)*1.2){
      if(opened)go(index-Math.sign(dx));else load(lane-Math.sign(dx));
    }else if(opened&&detail.scrollHeight<=detail.clientHeight)go(index-Math.sign(dy));
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(!phone.matches||document.querySelector('dialog[open]'))return;
    if(home())return;
    if(e.key==='Escape'&&!opened)overview();
    else if(e.key==='Escape'&&opened)showDetail(false);
    else if(e.key==='ArrowDown')go(index+1);
    else if(e.key==='ArrowUp')go(index-1);
    else if(e.key==='ArrowLeft')opened?go(index-1):load(lane-1);
    else if(e.key==='ArrowRight')opened?go(index+1):load(lane+1);
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  function mode(){
    stopFlight();
    desktop.inert=phone.matches;
    if(phone.matches){
      if(reading)finishReading(reading);
      if(phase==='browsing')zoomOut();
      overview(true);
    }else{
      cards.clear();stage.replaceChildren();track.replaceChildren(stage);
      atlas.replaceChildren();detail.hidden=true;opened=false;items=[];
    }
  }
  window.addEventListener('reset-shelf-pan',()=>overview(true));
  phone.addEventListener('change',mode);
  new ResizeObserver(measure).observe(scroll);
  mode();
})();
