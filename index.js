// Landing camera. Edit these values to change the opening view.
const CAMERA_DEFAULTS = {
  "tilt": -39,
  "turn": -23,
  "roll": 0,
  "zoom": 0.8,
  "x": 0,
  "y": 0,
  "perspective": 3600
};

// Only the row consumes this value. Avoid invalidating every descendant.
try {
  CSS.registerProperty({name:'--position',syntax:'<length>',inherits:false,initialValue:'0px'});
} catch {}
let movingFast=false;
const touch=matchMedia('(hover:none)').matches;
const preview=thumb.closest('figure');
const entries=[], buttons=[];
let activeShelf=null;
let current=-1, zoomed=false, offset=0;

let phase='overview';
let hoverFrame=0, hoverTimer=0, candidate=null, pointer=null;
function cancelHover(){
 clearTimeout(hoverTimer);
 candidate=null;
}
function underPointer(){
 if(waitForMouse||!pointer||!zoomed)return null;
 return document.elementFromPoint(pointer.x,pointer.y)?.closest('.slot')||null;
}
function checkHover(){
 hoverFrame=0;
 if(movingFast)return;
 const next=underPointer();
 if(next===candidate)return;
 cancelHover();
 candidate=next;
 if(!next)clearSelection();
 if(next)hoverTimer=setTimeout(()=>{
  if(next===underPointer() && buttons[current]!==next)select(buttons.indexOf(next));
 },18);
}
let waitForMouse=false;
function trackHover(e){
 if(reading)return;
 if(waitForMouse && !e.movementX && !e.movementY)return;
 waitForMouse=false;
 pointer={x:e.clientX,y:e.clientY};
 if(!hoverFrame)hoverFrame=requestAnimationFrame(checkHover);
}
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')trackHover(e)});
window.addEventListener('pointerout',e=>{if(!e.relatedTarget){pointer=null;cancelHover();clearSelection()}});
let targetOffset=0, motionFrame=0, previousTime=0;
function glide(now){
 const elapsed=Math.min(64,now-previousTime);
 previousTime=now;
 const follow=1-Math.exp(-elapsed/166.4); // 80% on the original glide curve
 offset+=(targetOffset-offset)*follow;
 const settled=Math.abs(targetOffset-offset)<.015;
 if(settled)offset=targetOffset;
 row.style.setProperty('--position',offset+'vw');
 // Resume hit testing when the glide slows down, or on an actual pointer move.
 const wasFast=movingFast;
 movingFast=!settled && Math.abs(targetOffset-offset)>.35;
 if(pointer && !movingFast && (wasFast||settled) && !hoverFrame)
   hoverFrame=requestAnimationFrame(checkHover);
 motionFrame=settled?0:requestAnimationFrame(glide);
 if(settled && Math.abs(offset)===activeShelf.limit)zoomOut();
}
function browse(delta){
 if(!delta)return;
 if(!zoomed)return;
 targetOffset=Math.max(-activeShelf.limit,Math.min(activeShelf.limit,targetOffset-delta*24/innerWidth));
 if(!movingFast && Math.abs(targetOffset-offset)>.35){
  movingFast=true;
  cancelHover();
  clearSelection();
 }
 if(!motionFrame){
  previousTime=performance.now();
  motionFrame=requestAnimationFrame(glide);
 }
}
window.addEventListener('wheel',e=>{
 if(e.ctrlKey)return;
 e.preventDefault();
 const unit=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
 if(reading){photoWheel((e.deltaY||e.deltaX)*unit);return}
 browse((e.deltaY||e.deltaX)*unit);
 if(!touch)pointer={x:e.clientX,y:e.clientY};
},{passive:false});
let x=0,y=0;
document.addEventListener('touchstart',e=>{
 x=e.touches[0].clientX;y=e.touches[0].clientY;

},{passive:true});
document.addEventListener('touchmove',e=>{
 const t=e.touches[0],dx=x-t.clientX,dy=y-t.clientY;
 x=t.clientX;y=t.clientY;
 const delta=Math.abs(dy)>=Math.abs(dx)?dy:dx;
 if(reading){if(e.touches.length===1)photoWheel(delta*1.5);return}
 if(delta)browse(delta*2);
},{passive:true});
function zoomOut(){
 stopCache();
 for(const b of buttons)b.style.visibility="";
 movingFast=false;row.style.willChange='';
 phase='leaving';targetOffset=0;cancelHover();zoomed=false;row.inert=true;offset=0;
 row.classList.remove('browsing','adjusting');
 row.getBoundingClientRect();
 const from=row.style.transform.replaceAll('var(--zoom)',getComputedStyle(row).getPropertyValue('--zoom')).replace('var(--position)',row.style.getPropertyValue('--position')||'0px');
 row.classList.remove('close-view');
 row.style.setProperty('--position','0px');
 activeShelf=null;
 overview(from);

 clearSelection();
 Promise.allSettled(row.getAnimations().map(a=>a.finished)).then(()=>{phase='overview';row.inert=false;});
}
function clearSelection(){
 preview.hidden=true;
 if(current>=0)buttons[current].firstChild.style.removeProperty('--pull');
 current=-1;
}
function select(i){
 if(!zoomed)return;
 if(current>=0 && current!==i)buttons[current].firstChild.style.removeProperty('--pull');
 preview.hidden=false;
 current=i;const [src,name]=entries[i];thumb.src=src;label.textContent=name;
 buttons[i].firstChild.style.setProperty('--pull','calc(var(--distance) / var(--zoom))');
}
// Only the selected card moves.
const REVEAL_MS = 900;
const RETURN_MS = 850;
const REVEAL_WIDTH = 0.55;
const info=document.createElement('div');
info.id='shelf-caption';
info.setAttribute('aria-live','polite');
info.hidden=true;
info.tabIndex=-1;
document.body.append(info);
const creditBlock=document.createElement('div');
creditBlock.className='photo-credit';
const noteBlock=document.createElement('aside');
noteBlock.className='photo-note';
const noteTitle=document.createElement('strong');
noteTitle.textContent='Note';
const noteText=document.createElement('p');
noteBlock.append(noteTitle,noteText);
info.append(creditBlock,noteBlock);
// Long notes scroll independently without changing the selected photograph.
for(const type of ['wheel','touchstart','touchmove']){
 info.addEventListener(type,e=>{
   const box=innerWidth<=760?info:noteBlock;
   if(box.scrollHeight>box.clientHeight)e.stopPropagation();
 },{passive:true});
}
function detailLayout(width,height,ratio,naturalWidth){
 const mobile=width<=760;
 const photoW=Math.min(width*(mobile ? .90:REVEAL_WIDTH),height*(mobile ? .54:.68)*ratio,1150,naturalWidth||1150);
 const photoH=photoW/ratio;
 return {photoW,photoH,cx:width/2,cy:mobile?height*.36:height/2};
}
let reading=null;
// Smaller values move through more pictures per scroll.
const PHOTO_SCROLL_PX = 72;
let destination=0, photoRAF=0, lastStep=-Infinity, direction=0;
function photoIndex(){
 return activeShelf.cards.findIndex(c=>c.b===reading.card);
}
function stopFlow(){
 cancelAnimationFrame(photoRAF);
 photoRAF=0;
 direction=0;
 lastStep=-Infinity;
}
function photoWheel(delta){
 if(!reading||reading.closing||!delta)return;
 const sign=Math.sign(delta);
 if(direction!==sign)destination=photoIndex();
 direction=sign;
 destination=Math.max(0,Math.min(activeShelf.cards.length-1,destination+delta/PHOTO_SCROLL_PX));
 if(!photoRAF)photoRAF=requestAnimationFrame(flow);
}
function stepPhoto(sign){
 if(!reading||reading.closing)return;
 destination=direction===sign?Math.round(destination):photoIndex();
 direction=sign;
 photoWheel(sign*PHOTO_SCROLL_PX);
}
function flow(now){
 photoRAF=0;
 if(!reading||reading.closing)return;
 const pos=photoIndex(), gap=Math.round(destination)-pos;
 if(!gap)return;
 const interval=Math.max(32,84/Math.sqrt(Math.abs(gap)));
 if(now-lastStep>=interval){
   const cards=activeShelf.cards, old=reading;
   const next=cards[pos+Math.sign(gap)];
   const img=next.b.firstElementChild.firstElementChild;
   if(!img.complete){photoRAF=requestAnimationFrame(flow);return}
   lastStep=now;
   const limit=activeShelf.limit;
   offset=targetOffset=Math.max(-limit,Math.min(limit,offset+cards[pos].z-next.z));
   row.style.setProperty('--position',offset+'vw');
   old.card.firstElementChild.style.removeProperty('visibility');
   for(const a of old.animations)a.cancel();
   if(old.tintCopy)old.tintCopy.style.opacity='0';
   openPhoto(buttons.indexOf(next.b),true);
   // Keep the previous image underneath until the new one is opaque.
   reading.main.finished.then(()=>old.plane.remove(),()=>old.plane.remove());
 }
 if(Math.round(destination)!==photoIndex())photoRAF=requestAnimationFrame(flow);
}
function openPhoto(i,switching=false){
 if(!switching&&(reading||phase!=='browsing'))return;
 cancelAnimationFrame(motionFrame);
 motionFrame=0;targetOffset=offset;movingFast=false;
 cancelHover();pointer=null;
 const card=buttons[i],book=card.firstElementChild,img=book.firstElementChild;
 const photo=entries[i][2],layer=book.querySelector('.shelf-fade');
 const pull=getComputedStyle(book).transform;
 clearSelection();
 phase='reading';zoomed=false;
 const state=reading={card,switching,animations:[],closing:false};
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?1:REVEAL_MS;
 function move(el,frames,start=0,end=1){
   const a=el.animate(frames,{duration:duration*(end-start),delay:duration*start,
     easing:'cubic-bezier(.36,.03,.24,1)',fill:'both'});
   state.animations.push(a);
   return a;
 }
 const width=innerWidth,height=innerHeight;
 const stage=document.getElementById('shelf');
 const css=getComputedStyle(stage);
 const perspective=parseFloat(css.perspective)||3600;
 const [px,py]=css.perspectiveOrigin.split(' ').map(parseFloat);
 const parent=new DOMMatrix().translate(parseFloat(getComputedStyle(row).left),parseFloat(getComputedStyle(row).top))
   .multiply(new DOMMatrix(getComputedStyle(row).transform));

 const w=parseFloat(getComputedStyle(card).width),h=parseFloat(getComputedStyle(card).height);
 const ratio=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:w/h;
 const title=document.createElement('strong');
 title.textContent=photo.place;
 creditBlock.replaceChildren(title,document.createTextNode(photo.taken+' '+photo.photographer));
 const note=(photo.note||'').trim();
 noteText.textContent=note;
 noteBlock.hidden=!note;
 info.hidden=false;
 document.body.classList.add('reading-photo');
 const {photoW,photoH,cx,cy}=detailLayout(width,height,ratio,img.naturalWidth);
 info.style.setProperty('--photo-left',(cx-photoW/2)+'px');
 info.style.setProperty('--photo-right',(cx+photoW/2)+'px');
 info.style.setProperty('--photo-top',(cy-photoH/2)+'px');
 info.style.setProperty('--photo-bottom',(cy+photoH/2)+'px');
 info.scrollTop=noteBlock.scrollTop=0;

 // Animate the full-resolution view itself. It stays in place when motion ends.
 const plane=document.createElement('div');
 plane.className='photo-flight';
 plane.style.setProperty('--shelf-grain',String(tint.grain/100));

 Object.assign(plane.style,{
   position:'fixed',inset:'0',pointerEvents:'none',zIndex:'95',
   perspective:perspective+'px',perspectiveOrigin:px+'px '+py+'px'
 });
 const frame=document.createElement('div');
 Object.assign(frame.style,{
   position:'absolute',left:(cx-photoW/2)+'px',top:(cy-photoH/2)+'px',
   width:photoW+'px',height:photoH+'px',transformOrigin:'50% 50%'
 });
 const original=img.cloneNode(false);
 original.draggable=false;
 Object.assign(original.style,{display:'block',width:'100%',height:'100%',objectFit:'contain'});
 frame.append(original);
 // Reproduce the shelf tint only at the start, without copying a cached canvas.
 let tintCopy=null;
 if(layer){
   tintCopy=layer.cloneNode(false);
   tintCopy.classList.remove('cached');
   tintCopy.append(original.cloneNode(false));
   frame.append(tintCopy);
 }

 plane.append(frame);
 document.body.append(plane);
 state.plane=plane;
 state.frame=frame;
 state.tintCopy=tintCopy;
 state.layer=layer;
 const fit=Math.max(w/photoW,h/photoH);
 const cropX=Math.max(0,(photoW-w/fit)/2);
 const cropY=Math.max(0,(photoH-h/fit)/2);
 const slotCSS=getComputedStyle(card);
 // Opening starts at the hovered position. Closing targets the unshifted slot.
 const base=new DOMMatrix().translate(-cx,-cy).multiply(parent)
   .translate(parseFloat(slotCSS.left)+w/2,parseFloat(slotCSS.top)+h/2)
   .multiply(new DOMMatrix(slotCSS.transform));
 const start=base.multiply(pull==='none'?new DOMMatrix():new DOMMatrix(pull)).scale(fit,fit,fit);
 state.home={
   transform:base.scale(fit,fit,fit).toString(),
   clipPath:'inset('+cropY+'px '+cropX+'px)'
 };
 book.style.visibility='hidden';
 if(switching){
   frame.style.transform='none';
   frame.style.clipPath='inset(0px 0px)';
   if(tintCopy)tintCopy.style.opacity='0';
   state.main=frame.animate([{opacity:0},{opacity:1}],{
     duration:duration===1?1:48,fill:'both'
   });
   state.animations.push(state.main);
   info.focus({preventScroll:true});
   return;
 }
 state.main=move(frame,[
   {transform:start.toString(),clipPath:'inset('+cropY+'px '+cropX+'px)'},
   {transform:'none',clipPath:'inset(0px 0px)'}
 ]);
 if(tintCopy)move(tintCopy,[{opacity:getComputedStyle(layer).opacity},{opacity:0}],0,.7);
 move(info,[{opacity:0},{opacity:1}],.2,.85);
 info.focus({preventScroll:true});
}
function finishReading(state){
 if(!state||state!==reading)return;
 stopFlow();
 reading=null;
 waitForMouse=true;
 document.body.append(info);
 state.plane.remove();
 const returnedBook=state.card.firstElementChild;
 returnedBook.style.removeProperty('visibility');
 returnedBook.style.removeProperty('opacity');
 for(const a of state.animations)a.cancel();

 info.hidden=true;
 document.body.classList.remove('reading-photo');
 phase='browsing';zoomed=true;pointer=null;cancelHover();
 state.card.focus({preventScroll:true});
}
function closeReading(){
 const state=reading;
 if(!state||state.closing)return;
 stopFlow();
 state.closing=true;

 // Sample the current pose so an early click can reverse without jumping.
 const frame=state.frame, book=state.card.firstElementChild;
 const css=getComputedStyle(frame);
 const pose={transform:css.transform,clipPath:css.clipPath};
 if(pose.clipPath==='none')pose.clipPath='inset(0px 0px)';
 const captionOpacity=getComputedStyle(info).opacity;
 const tintOpacity=state.tintCopy?getComputedStyle(state.tintCopy).opacity:0;
 const progress=state.switching?1:(state.main.effect.getComputedTiming().progress || 0);
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches
   ? 1 : RETURN_MS*Math.max(.3,Math.sqrt(progress));
 for(const a of state.animations)a.cancel();
 state.animations=[];
 const ease='cubic-bezier(.36,.04,.23,1)';
 function back(el,frames,fraction=1,easing=ease){
   const a=el.animate(frames,{duration:duration*fraction,easing,fill:'both'});
   state.animations.push(a);
   return a;
 }
 // Blend back into the real stack so neighboring cards occlude it naturally.
 book.style.opacity='0';
 book.style.removeProperty('visibility');
 back(book,[{opacity:0},{opacity:0,offset:.68},{opacity:1,offset:.96},{opacity:1}],1,'linear');
 back(frame,[{opacity:1},{opacity:1,offset:.68},{opacity:0,offset:.96},{opacity:0}],1,'linear');
 back(info,[{opacity:captionOpacity},{opacity:0}],.35);
 if(state.tintCopy)back(state.tintCopy,[
   {opacity:tintOpacity},{opacity:getComputedStyle(state.layer).opacity}
 ],.85);
 const flight=back(frame,[pose,state.home]);
 flight.finished.then(()=>finishReading(state),()=>{});

}
document.addEventListener('click',e=>{
 if(!reading||info.contains(e.target))return;
 if(e.target.closest('#archive-actions')){finishReading(reading);return}
 e.preventDefault();e.stopPropagation();closeReading();
},true);
document.addEventListener('keydown',e=>{
 if(reading&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();stepPhoto(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1);return;
 }
 if(reading && e.key==='Escape'){e.preventDefault();closeReading()}
});
window.addEventListener('resize',()=>finishReading(reading));
// File prefixes define shelves. The month number is for layout only.
// Year-only records start at that year's tick. Summer is placed in July.
const records = [
  {"shelf": "s1", "src": "asset/s1_01.jpg", "place": "10828 S Avalon Blvd", "taken": "1980", "month": 23760, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1-02.jpg", "place": "10828 S Avalon Blvd", "taken": "1996", "month": 23952, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1-03.jpg", "place": "10828 S Avalon Blvd", "taken": "1997", "month": 23964, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_04.jpg", "place": "10828 S Avalon Blvd", "taken": "2002", "month": 24024, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_05.jpg", "place": "10828 S Avalon Blvd", "taken": "2006", "month": 24072, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_06.jpg", "place": "10828 S Avalon Blvd", "taken": "2010", "month": 24120, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_07.jpg", "place": "10828 S Avalon Blvd", "taken": "2011", "month": 24132, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_08.jpg", "place": "10828 S Avalon Blvd", "taken": "2012", "month": 24144, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_09.jpg", "place": "10828 S Avalon Blvd", "taken": "April 2013", "month": 24159, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_10.jpg", "place": "10828 S Avalon Blvd", "taken": "September 2013", "month": 24164, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_11.jpg", "place": "10828 S Avalon Blvd", "taken": "September 2014", "month": 24176, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_12.jpg", "place": "10828 S Avalon Blvd", "taken": "August 2018", "month": 24223, "photographer": "Camilo José Vergara"},
  {"shelf": "s1", "src": "asset/s1_13.jpg", "place": "10828 S Avalon Blvd", "taken": "June 2019", "month": 24233, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_01.jpg", "place": "7301 S Broadway", "taken": "1997", "month": 23964, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_02.jpg", "place": "7301 S Broadway", "taken": "March 1999", "month": 23990, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_03.jpg", "place": "7301 S Broadway", "taken": "October 1999", "month": 23997, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_04.jpg", "place": "7301 S Broadway", "taken": "2007", "month": 24084, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_05.jpg", "place": "7301 S Broadway", "taken": "2009", "month": 24108, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_06.jpg", "place": "7301 S Broadway", "taken": "2010", "month": 24120, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_07.jpg", "place": "7301 S Broadway", "taken": "2011", "month": 24132, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_08.jpg", "place": "7301 S Broadway", "taken": "2012", "month": 24144, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_09.jpg", "place": "7301 S Broadway", "taken": "April 2013", "month": 24159, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_10.jpg", "place": "7301 S Broadway", "taken": "September 2014", "month": 24176, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_11.jpg", "place": "7301 S Broadway", "taken": "May 2015", "month": 24184, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_12.jpg", "place": "7301 S Broadway", "taken": "August 2017", "month": 24211, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_13.jpg", "place": "7301 S Broadway", "taken": "April 2018", "month": 24219, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_14.jpg", "place": "7301 S Broadway", "taken": "June 2019", "month": 24233, "photographer": "Camilo José Vergara"},
  {"shelf": "s2", "src": "asset/s2_15.jpeg", "place": "7301 S Broadway", "taken": "December 2023", "month": 24287, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_01.jpg", "place": "65 East 125th Street", "taken": "1977", "month": 23724, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_02.jpg", "place": "65 East 125th Street", "taken": "1978", "month": 23736, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_03.jpg", "place": "65 East 125th Street", "taken": "1980", "month": 23760, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_04.jpg", "place": "65 East 125th Street", "taken": "1980", "month": 23760, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_05.jpg", "place": "65 East 125th Street", "taken": "1981", "month": 23772, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_06.jpg", "place": "65 East 125th Street", "taken": "1983", "month": 23796, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_07.jpg", "place": "65 East 125th Street", "taken": "1988", "month": 23856, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_08.jpg", "place": "65 East 125th Street", "taken": "1990", "month": 23880, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_09.jpg", "place": "65 East 125th Street", "taken": "March 1994", "month": 23930, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_10.jpg", "place": "65 East 125th Street", "taken": "1995", "month": 23940, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_11.jpg", "place": "65 East 125th Street", "taken": "1996", "month": 23952, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_12.jpg", "place": "65 East 125th Street", "taken": "1997", "month": 23964, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_13.jpg", "place": "65 East 125th Street", "taken": "1997", "month": 23964, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_14.jpg", "place": "65 East 125th Street", "taken": "May 1998", "month": 23980, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_15.jpg", "place": "65 East 125th Street", "taken": "August 2001", "month": 24019, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_16.jpg", "place": "65 East 125th Street", "taken": "2001", "month": 24012, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_17.jpg", "place": "65 East 125th Street", "taken": "2002", "month": 24024, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_18.jpg", "place": "65 East 125th Street", "taken": "2007", "month": 24084, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_19.jpg", "place": "65 East 125th Street", "taken": "2009", "month": 24108, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_20.jpg", "place": "65 East 125th Street", "taken": "2011", "month": 24132, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_21.jpg", "place": "65 East 125th Street", "taken": "2014", "month": 24168, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_22.jpg", "place": "65 East 125th Street", "taken": "2015", "month": 24180, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_23.jpg", "place": "65 East 125th Street", "taken": "2016", "month": 24192, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_24.jpg", "place": "65 East 125th Street", "taken": "2017", "month": 24204, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_25.jpg", "place": "65 East 125th Street", "taken": "June 2018", "month": 24221, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_26.jpg", "place": "65 East 125th Street", "taken": "2019", "month": 24228, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_27.jpg", "place": "65 East 125th Street", "taken": "October 2020", "month": 24249, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_28.jpg", "place": "65 East 125th Street", "taken": "April 2022", "month": 24267, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_29.jpg", "place": "65 East 125th Street", "taken": "January 2025", "month": 24300, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_30.jpg", "place": "65 East 125th Street", "taken": "July 2023", "month": 24282, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_31.jpg", "place": "65 East 125th Street", "taken": "September 2023", "month": 24284, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_32.jpg", "place": "65 East 125th Street", "taken": "December 2023", "month": 24287, "photographer": "Camilo José Vergara"},
  {"shelf": "s3", "src": "asset/s3_33.jpg", "place": "65 East 125th Street", "taken": "January 2025", "month": 24300, "photographer": "Camilo José Vergara"},
  {"shelf": "s4", "src": "asset/s4_01.jpg", "place": "Tokyo Station Plaza, Marunouchi, Tokyo", "taken": "November 1997", "month": 23974, "photographer": "PekePON"},
  {"shelf": "s4", "src": "asset/s4_02.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "Summer 2000", "month": 24006, "photographer": "Nesnad"},
  {"shelf": "s4", "src": "asset/s4_03.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "April 2004", "month": 24051, "photographer": "Ianb"},
  {"shelf": "s4", "src": "asset/s4_04.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "March 2006", "month": 24074, "photographer": "663highland"},
  {"shelf": "s4", "src": "asset/s4_05.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "April 2007", "month": 24087, "photographer": "Kure"},
  {"shelf": "s4", "src": "asset/s4_06.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "November 2009", "month": 24118, "photographer": "Sushiya"},
  {"shelf": "s4", "src": "asset/s4_07.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "August 2011", "month": 24139, "photographer": "掬茶"},
  {"shelf": "s4", "src": "asset/s4_08.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "June 2012", "month": 24149, "photographer": "掬茶"},
  {"shelf": "s4", "src": "asset/s4_09.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "July 2013", "month": 24162, "photographer": "掬茶"},
  {"shelf": "s4", "src": "asset/s4_10.jpg", "place": "Tokyo Station Plaza, Marunouchi, Tokyo", "taken": "August 2014", "month": 24175, "photographer": "Unknown"},
  {"shelf": "s4", "src": "asset/s4_11.jpg", "place": "Gyoko-dori, Marunouchi, Tokyo", "taken": "November 2016", "month": 24202, "photographer": "Unknown"},
  {"shelf": "s4", "src": "asset/s4_12.jpg", "place": "Tokyo Station Plaza, Marunouchi, Tokyo", "taken": "August 2017", "month": 24211, "photographer": "Unknown"},
  {"shelf": "s4", "src": "asset/s4_13.jpg", "place": "Tokyo Station Plaza, Marunouchi, Tokyo", "taken": "December 2017", "month": 24215, "photographer": "Unknown"},
  {"shelf": "s4", "src": "asset/s4_14.jpg", "place": "Tokyo Station Plaza, Marunouchi, Tokyo", "taken": "October 2019", "month": 24237, "photographer": "Unknown"},
  {"shelf": "s4", "src": "asset/s4_15.jpg", "place": "Tokyo Station, Marunouchi, Tokyo", "taken": "December 2025", "month": 24311, "photographer": "Unknown"}
];
const shelfNames = {
  s1: '10828 S Avalon Blvd',
  s2: '7301 S Broadway',
  s3: '65 East 125th Street',
  s4: 'Marunouchi, Tokyo'
};
// Each shelf fades independently, from blue at the front to original at the back.
function shelfAge(index, count) {
  return count > 1 ? 1 - index / (count - 1) : 0;
}

function shelfFadeAmount(age) {
  return Math.min(1, Math.max(0, (tint.strength / 100) * Math.pow(age, tint.fade / 100)));
}

// Map image brightness to blue shadows, pale cyan midtones and near-white highlights.
const blueDefs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
blueDefs.setAttribute('width', '0');
blueDefs.setAttribute('height', '0');
blueDefs.setAttribute('aria-hidden', 'true');
blueDefs.style.position = 'absolute';
blueDefs.innerHTML = `
  <defs>
    <filter id="shelf-sun-fade" color-interpolation-filters="sRGB"
            x="0%" y="0%" width="100%" height="100%">
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer>
        <feFuncR type="table" tableValues=".32 .46 .64 .80 .90 .96"/>
        <feFuncG type="table" tableValues=".62 .73 .84 .92 .96 .98"/>
        <feFuncB type="table" tableValues=".97 .99 1 1 1 1"/>
      </feComponentTransfer>
      <feColorMatrix data-tint-rotation="true" type="hueRotate" values="0"/>
    </filter>
  </defs>`;
document.body.append(blueDefs);

// One stationary grain texture, reused by every card.
function makeShelfGrain() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const ctx = tile.getContext('2d');
  const pixels = ctx.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = Math.floor(Math.random() * 256);
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  return tile.toDataURL();
}
const shelfGrain = makeShelfGrain();
const fadeStyle = document.createElement('style');
fadeStyle.textContent = `
  #row .book { position: relative; }
  :is(#row,.photo-flight) .shelf-fade {
    position: absolute; inset: 0; pointer-events: none;
  }
  :is(#row,.photo-flight) .shelf-fade img { filter: url("#shelf-sun-fade"); }
  :is(#row,.photo-flight) .shelf-fade::after {
    content: ""; position: absolute; inset: 0;
    background: url("${shelfGrain}") repeat 0 0 / 96px 96px;
    opacity: var(--shelf-grain, .25); mix-blend-mode: soft-light;
  }`;
document.head.append(fadeStyle);

function applyShelfFade(book, age) {
  const amount = shelfFadeAmount(age);
  if (age === 0) return;
  const layer = document.createElement('span');
  layer.className = 'shelf-fade';
  layer.dataset.age = String(age);
  layer.setAttribute('aria-hidden', 'true');
  layer.style.opacity = String(amount);
  const copy = book.firstElementChild.cloneNode(false);
  copy.draggable = false;
  layer.append(copy);
  book.append(layer);
}

// Cache the active shelf's tint and grain in a single flat layer per photo.
// Keep the original CSS rendering if this browser cannot apply SVG to canvas.
let cacheTimer=0, cacheFrame=0;
const noiseTile=new Image();
noiseTile.src=shelfGrain;
const flatCSS=document.createElement('style');
flatCSS.textContent=`
:is(#row,.photo-flight) .shelf-fade.cached img,:is(#row,.photo-flight) .shelf-fade.cached::after{display:none}
:is(#row,.photo-flight) .shelf-fade canvas{display:block;width:100%;height:100%}
`;
document.head.append(flatCSS);
function stopCache(){
  clearTimeout(cacheTimer);
  cancelAnimationFrame(cacheFrame);
  for(const layer of row.querySelectorAll('.shelf-fade.cached')){
    layer.classList.remove('cached');
    const canvas=layer.querySelector('canvas');
    canvas.remove();
    canvas.width=canvas.height=0;
  }
}
function canCacheTint(){
  try {
    const c=document.createElement('canvas');
    c.width=c.height=4;
    const ctx=c.getContext('2d');
    if(!('filter' in ctx))return false;
    ctx.filter='url(#shelf-sun-fade)';
    ctx.fillStyle='black';
    ctx.fillRect(0,0,4,4);
    const [r,g,b,a]=ctx.getImageData(2,2,1,1).data;
    return a===255 && r+g+b>50;
  }catch{return false}
}
function cacheCard(book){
  const layer=book.querySelector('.shelf-fade');
  const img=book.firstElementChild;
  if(!layer || !img.naturalWidth || !noiseTile.naturalWidth)return;
  const canvas=document.createElement('canvas');
  const w=canvas.width=Math.min(960,Math.max(400,Math.round(book.offsetWidth*3.5*Math.min(devicePixelRatio,2))));
  const h=canvas.height=Math.round(w/1.28);
  const ctx=canvas.getContext('2d');
  const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
  const dw=img.naturalWidth*scale, dh=img.naturalHeight*scale;
  ctx.filter='url(#shelf-sun-fade)';
  ctx.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);
  ctx.filter='none';
  ctx.globalCompositeOperation='soft-light';
  ctx.globalAlpha=tint.grain/100;
  const tileScale=96*w/Math.max(1,book.offsetWidth)/noiseTile.width;
  ctx.scale(tileScale,tileScale);
  ctx.fillStyle=ctx.createPattern(noiseTile,'repeat');
  ctx.fillRect(0,0,w/tileScale,h/tileScale);
  layer.append(canvas);
  layer.classList.add('cached');
}
function startCache(){
  if(!activeShelf || !canCacheTint())return;
  const queue=activeShelf.cards.slice().sort((a,b)=>
    Math.abs(a.z-activeShelf.center)-Math.abs(b.z-activeShelf.center));
  function next(){
    if(!activeShelf || !queue.length)return;
    if(!movingFast){
      const card=queue.shift();
      try{cacheCard(card.b.firstChild)}catch{/* Retain the live filter. */}
    }
    if(queue.length)cacheFrame=requestAnimationFrame(next);
  }
  cacheFrame=requestAnimationFrame(next);
}

// Shelf color controls. Only the overlay copies respond to these settings.
const tintKey = 'time-shelf.color.perShelf.v2';
const tintDefaults = { hue: 212, strength: 100, fade: 181, grain: 25 };
const tint = { ...tintDefaults };
let savedTint = {};
try { savedTint = JSON.parse(localStorage.getItem(tintKey)) || {}; } catch {}
const tintRotation = blueDefs.querySelector('[data-tint-rotation]');
for(const key of Object.keys(tint)){
  if(Number.isFinite(savedTint[key]))tint[key]=savedTint[key];
}
tintRotation.setAttribute('values',String(tint.hue-212));
row.style.setProperty('--shelf-grain',String(tint.grain/100));

// Footer actions. Keep the site's existing margins and typeface.
function archiveTop(){
  return innerHeight * 0.02 + 12;
}
const addPhoto=document.getElementById('add-photo');
const filterPhotos=document.getElementById('filter-photos');
function panel(kind,title,content){
 const d=document.createElement('dialog');
 d.className='archive-panel '+kind;
 d.setAttribute('aria-label',title);
 d.innerHTML='<form><h2>'+title+'</h2>'+content+'</form>';
 document.body.append(d);
 for(const type of ['wheel','touchstart','touchmove','pointermove','click']){
   d.addEventListener(type,e=>e.stopPropagation(),{passive:true});
 }
 d.querySelector('[data-cancel]').onclick=()=>d.close();
 d.addEventListener('click',e=>{
   const r=d.getBoundingClientRect();
   if(!saving&&e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
 });
 return d;
}
const addDialog=panel('add','Add Photo',`
 <div class="card-grid">
   <div class="fields">
     <label>Photo
       <span class="file-box"><span class="file-name">Choose a photo</span>
         <input name="image" type="file" accept="image/*" aria-label="Photo" required>
       </span>
     </label>
     <label>Photographer<input name="credit" maxlength="100" placeholder="Enter name"></label>
     <label>Date taken<input type="date" name="taken" required></label>
     <label>Note<textarea name="note" rows="3" maxlength="2000"></textarea></label>
   </div>
   <div class="fields">
     <label>Location<input name="place" list="known-places" placeholder="Choose a place or enter a new one" maxlength="120" required></label>
     <datalist id="known-places"></datalist>
     <label>City (optional)<input name="city"></label>
     <label>Country (optional)<input name="country"></label>
     <div class="actions">
       <button type="button" data-cancel>Cancel</button>
       <button type="submit">Add</button>
     </div>
   </div>
 </div>
 <p class="status">Saved in this browser only. Adding a photo clears filters.</p>
 <p role="alert"></p>`);
const filterDialog=panel('filters','Filter',`
 <div class="card-grid">
   <div class="fields">
     <label>Location<input name="place" list="locations" placeholder="Address, city or country"></label>
     <datalist id="locations"></datalist>
     <label>Photographer<input name="artist" list="artists" placeholder="Any photographer"></label>
     <datalist id="artists"></datalist>
     <label>Photos<select name="source"><option value="">All photos</option><option value="mine">My additions</option></select></label>
   </div>
   <div class="fields">
     <label>Year<input name="first" type="number" min="1" max="9999" placeholder="Any year"></label>
     <label>Through (optional)<input name="last" type="number" min="1" max="9999" placeholder="Same year"></label>
     <div class="actions">
       <button type="button" data-cancel>Cancel</button>
       <button type="submit">Apply</button>
     </div>
   </div>
 </div>
 <div class="filter-status"><p class="status" aria-live="polite"></p><button type="button" data-reset>Reset</button></div>`);
const addForm=addDialog.querySelector('form'),filterForm=filterDialog.querySelector('form');
const fileInput=addForm.elements.namedItem('image');
const fileName=addForm.querySelector('.file-name');
fileInput.addEventListener('change',()=>{
 fileName.textContent=fileInput.files[0]?.name||'Choose a photo';
});
addForm.addEventListener('reset',()=>{fileName.textContent='Choose a photo'});
const F=filterForm.elements;
const emptyFilter=()=>({place:'',first:'',last:'',artist:'',source:''});
let filters=emptyFilter();
const geography={
 s1:['Los Angeles','United States','California LA'],
 s2:['Los Angeles','United States','California LA'],
 s3:['New York','United States','NYC Manhattan Harlem New York City'],
 s4:['Tokyo','Japan','Tokyo Station Marunouchi 도쿄 일본 東京 日本']
};
const clean=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 .replace(/\bu\.s\.(?:a\.?)?/g,'usa').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function locationFields(p){
 const [city,country,aliases]=geography[p.shelf]||[];
 const usa=clean(country||p.country)==='united states';
 return [p.place,shelfNames[p.shelf],city,country,p.city,p.country,aliases,
   usa?'USA US America 미국':'',city==='Los Angeles'?'로스앤젤레스':city==='New York'?'뉴욕':''];
}
const yearOf=p=>Math.floor(p.month/12);
const dated=f=>!!(f.first||f.last);
const filterCount=f=>[f.place,dated(f),f.artist,f.source].filter(Boolean).length;
function matches(p,f){
 const year=yearOf(p),start=Number(f.first||f.last),end=Number(f.last||f.first);
 const location=' '+clean(locationFields(p).join(' '))+' ';
 return (!dated(f)||(year>=start&&year<=end))&&
   (!f.place||clean(f.place).split(' ').every(word=>word.length<=2?
     location.includes(' '+word+' '):location.includes(word)))&&
   (!f.artist||clean(p.photographer).includes(clean(f.artist)))&&(!f.source||p.local===true);
}
function choices(){
 function options(id,values){
   document.getElementById(id).replaceChildren(...[...new Set(values.filter(Boolean))].sort().map(v=>new Option(v,v)));
 }
 options('known-places',Object.values(shelfNames));
 options('locations',records.flatMap(p=>locationFields(p).slice(0,6)));
 options('artists',records.map(p=>p.photographer));
}
function readFilter(){
 return Object.fromEntries([...new FormData(filterForm)].map(([k,v])=>[k,v.trim()]));
}
function countMatches(){
 const f=readFilter(),bad=f.first&&f.last&&Number(f.first)>Number(f.last);
 const photos=records.filter(p=>matches(p,f)),n=photos.length;
 const mode=filterCount(f)?'One shelf in date order':'Original layout by place';

 filterForm.querySelector('p').textContent=bad?'Check the year range.':!n?'No matches. Try a wider range.':
   n+' photo'+(n===1?'':'s')+' · '+mode;
 filterForm.querySelector('[type=submit]').disabled=!!bad||!n;
 return !bad&&n>0;
}
function fillFilter(f){
 for(const key of Object.keys(f))F.namedItem(key).value=f[key];
 countMatches();
}
function showPanel(d){
 if(reading||!['overview','browsing'].includes(phase))return;
 cancelAnimationFrame(motionFrame);motionFrame=0;targetOffset=offset;movingFast=false;
 cancelHover();pointer=null;clearSelection();
 choices();
 d.showModal();
}
filterPhotos.onclick=()=>{showPanel(filterDialog);fillFilter(filters)};
addPhoto.onclick=()=>showPanel(addDialog);
filterForm.oninput=countMatches;
filterForm.onchange=countMatches;
filterForm.querySelector('[data-reset]').onclick=()=>{fillFilter(emptyFilter());filterForm.requestSubmit()};
filterForm.onsubmit=e=>{
 e.preventDefault();
 if(!countMatches())return;
 const next=readFilter();filterDialog.close();regroup(next);
};

// Store original files locally. No server or account is required.
let database;
function openStore(){
 if(database)return database;
 return database=new Promise((resolve,reject)=>{
   const req=indexedDB.open('TimeIndexLocalArchive',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('photos',{autoIncrement:true});
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
 });
}
async function storePhotos(item){
 const db=await openStore();
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('photos',item?'readwrite':'readonly');
   const store=tx.objectStore('photos');
   const req=item?store.add(item):store.getAll();
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=()=>reject(tx.error);
 });
}
const normalize=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
function addRecord(item){
 const found=Object.entries(shelfNames).find(([,name])=>normalize(name)===normalize(item.place));
 const key=found?found[0]:'local-'+normalize(item.place);
 shelfNames[key]=found?found[1]:item.place;
 const [year,month]=item.date.split('-').map(Number);
 records.push({note:item.note||'',city:item.city,country:item.country,shelf:key,place:shelfNames[key],taken:item.date,month:year*12+month-1,
   day:Number(item.date.slice(-2)),photographer:item.credit||'Unknown',local:true,src:URL.createObjectURL(item.file)});
}
let saving=false;
addDialog.addEventListener('cancel',e=>{if(saving)e.preventDefault()});
addForm.onsubmit=async e=>{
 e.preventDefault();
 if(saving)return;
 const data=new FormData(addForm);
 const item={note:data.get('note').trim(),city:data.get('city').trim(),country:data.get('country').trim(),file:data.get('image'),place:data.get('place').trim(),date:data.get('taken'),credit:data.get('credit').trim()};
 const error=addForm.querySelector('[role=alert]');
 if(!item.place){error.textContent='Enter a location.';return}
 error.textContent='';saving=true;
 for(const b of addForm.querySelectorAll('button'))b.disabled=true;
 try{
   const test=new Image(),url=URL.createObjectURL(item.file);
   try{test.src=url;await test.decode()}finally{URL.revokeObjectURL(url)}
   await storePhotos(item);
   addRecord(item);filters=emptyFilter();addForm.reset();addDialog.close();rebuild();
 }catch(err){error.textContent='Could not add this photo. Try a JPEG or PNG and check browser storage.'}
 finally{saving=false;for(const b of addForm.querySelectorAll('button'))b.disabled=false}
};
// Name snapshots only during regrouping so normal 3D browsing stays unchanged.
let regroupId=0;
function regroup(next){
 const id=++regroupId;
 function tag(){
   buttons.forEach((b,i)=>b.style.viewTransitionName='photo-'+records.indexOf(entries[i][2]));
 }
 function update(){filters=next;rebuild()}
 if(typeof document.startViewTransition!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches){
   update();return;
 }
 tag();
 const transition=document.startViewTransition(()=>{update();tag()});
 transition.finished.finally(()=>{
   if(id===regroupId)buttons.forEach(b=>b.style.removeProperty('view-transition-name'));
 });
}
function rebuild(){
 cancelAnimationFrame(motionFrame);motionFrame=0;movingFast=false;
 stopCache();cancelHover();clearSelection();pointer=null;
 activeShelf=null;phase='overview';zoomed=false;targetOffset=offset=0;
 row.inert=false;row.classList.remove('close-view','browsing','panning');
 row.classList.add('adjusting');row.style.willChange='';
 row.style.setProperty('--position','0px');
 row.replaceChildren();entries.length=buttons.length=shelves.length=0;
 buildShelves();
 const count=filterCount(filters);
 filterPhotos.title=count?'Edit filters or reset to the place archive':'Filter photos';
 filterPhotos.textContent=count?'Filter ('+count+')':'Filter';
 filterPhotos.setAttribute('aria-pressed',String(count>0));
 window.dispatchEvent(new Event('reset-shelf-pan'));layout();
 row.getBoundingClientRect();row.classList.remove('adjusting');
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.defaultPrevented&&!addDialog.open&&!filterDialog.open&&!reading&&phase==='browsing'){
   cancelAnimationFrame(motionFrame);motionFrame=0;zoomOut();
 }
});

const PHOTO_SPACING = 1.5;
const SHELF_OFFSET = 8;

const shelves=[];
const byDate=(a,b)=>a.month-b.month||(a.day||0)-(b.day||0);
function groupPhotos(){
 const groups=new Map(),filtered=filterCount(filters)>0;
 for(const photo of records){
   if(!matches(photo,filters))continue;
   const key=filtered?'results':photo.shelf;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(photo);
 }
 for(const list of groups.values())list.sort(byDate);
 return groups;
}
function buildShelves(){
 const groups=groupPhotos();

const order = [...groups.keys()].sort((a, b) =>
  Math.min(...groups.get(a).map(p => p.month)) -
  Math.min(...groups.get(b).map(p => p.month))
);

for (const [key, list] of groups) {
  list.sort((a, b) => a.month - b.month);
  const front = (filterCount(filters)||groups.size===1) ? (list.length-1)*PHOTO_SPACING/2 : 24 - order.indexOf(key)*SHELF_OFFSET;
  const rear = front - (list.length - 1) * PHOTO_SPACING;
  const lane={
    place:shelfNames[key]||key, column:shelves.length-(groups.size-1)/2,
    center:(front+rear)/2, limit:(front-rear)/2, cards:[]
  };
  shelves.push(lane);
  const duplicates=new Map();
  for(const photo of list){
    const i=entries.length;
    const name=photo.place+' · '+photo.taken;
    entries.push([photo.src,name,photo]);
    const b=document.createElement('button');
    buttons.push(b);
    b.className='slot';
    b.setAttribute('aria-label',name);
    const z = front - lane.cards.length * PHOTO_SPACING;
    const n=duplicates.get(z)||0;
    duplicates.set(z,n+1);
    b.style.setProperty('--depth',z+'vw');
    b.innerHTML='<span class="book"><img alt=""></span>';
    b.firstChild.firstChild.src=photo.src;

    const age=shelfAge(lane.cards.length,list.length);
    applyShelfFade(b.firstChild,age);
    lane.cards.push({b,z,n});
    row.append(b);
    b.onclick=()=>{
      if(phase==='overview')return zoomIn(lane);
      if(!zoomed)return;
      if(touch&&current!==i)select(i);
      else openPhoto(i);
    };
  }
  // Keep the lettering in the same 3D scene as the front photograph.
  const first=lane.cards[0];
  const label=document.createElement('span');
  label.className='floor-place';
  label.setAttribute('aria-hidden','true');
  label.textContent=list.every(p=>p.shelf===list[0].shelf)
    ? (shelfNames[list[0].shelf]||list[0].place)
    : 'Multiple locations';
  label.style.setProperty('--front-depth',first.z+'vw');
  lane.floorLabel=label;
  row.append(label);

}

}
buildShelves();

// Keep the original CSS camera, perspective, zoom and animation.
// Only move the origin to frame the group or the selected shelf.
// Landing camera controls. The focused shelf still uses the original CSS camera.
const landingStage=document.getElementById('shelf');
const view=CAMERA_DEFAULTS;
let homeFrame=null;
let landingZoom=1;
function drawCamera(left=row.offsetLeft,top=row.offsetTop){
 if(!homeFrame||activeShelf)return;
 const {dx,dy,k}=homeFrame;
 landingStage.style.perspective=(view.perspective*landingZoom)+'px';
 const angles='rotateZ('+view.roll+'deg) rotateX('+view.tilt+'deg) rotateY('+view.turn+'deg)';
 // Scale depth and perspective together to keep the original projection.
 const x=dx+innerWidth*view.x/100, y=dy+innerHeight*view.y/100;
 frameShelf(x*landingZoom+(landingZoom-1)*(left-innerWidth*.5),
   y*landingZoom+(landingZoom-1)*(top-innerHeight*.58),
   k*view.zoom*landingZoom,0,0,angles);
}
function frameShelf(dx,dy,scale,x,z,angles='rotateZ(0deg) rotateX(-34deg) rotateY(calc(-1 * var(--camera)))'){
  const camera='scale3d(var(--zoom),var(--zoom),var(--zoom)) '+angles+' translateZ(var(--position))';
  row.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale3d('+scale+','+scale+','+scale+') '+camera+' translate3d('+x+'px,'+(-(activeShelf?.y||0))+'px,'+z+'vw)';
}
function layout(){
  if(!buttons.length)return;
 const w=buttons[0].offsetWidth;
 const floorY=buttons[0].offsetHeight/2;
  for(const lane of shelves){
    lane.x=lane.column*w*1.62;
    lane.y=0;
    lane.floorLabel.style.left=(lane.x-w/2)+'px';
    lane.floorLabel.style.top=(lane.y+floorY)+'px';
    lane.floorLabel.style.width=(w*1.32)+'px';

    for(const {b,n} of lane.cards){
      b.style.left=(lane.x+n*w*.08)+'px';
      b.style.top=lane.y+'px';
      b.style.transition='opacity .4s';
    }
  }
  if(activeShelf)focusShelf();
  else overview();
}
function focusShelf(){
  for(const lane of shelves)for(const {b} of lane.cards){
    b.inert=lane!==activeShelf;
    b.style.opacity=lane===activeShelf?'1':'0';
  }
  frameShelf(0,0,1,-activeShelf.x,-activeShelf.center);
}
function overview(from){
  // Measure the projected cards with transitions paused, then restore the
  // previous transform so zooming out still uses the original easing.
  // Measure from home even when returning from a panned shelf.
  const pan=row.style.translate, rotation=row.style.rotate;
  const previousPerspective=landingStage.style.perspective;
  landingStage.style.transition='none';
  landingStage.style.removeProperty('perspective');
  const old=from||row.style.transform, transition=row.style.transition;
  row.style.transition='none';
  for(const b of buttons){b.inert=false;b.style.opacity='1'}
  row.style.translate='0px 0px';
  row.style.rotate='0deg';
  let dx=0,dy=0,k=1;
  const top=archiveTop()+20;
  const bottom=document.querySelector('footer').getBoundingClientRect().top-20;
  for(let pass=0;pass<5;pass++){
    frameShelf(dx,dy,k,0,0);
    const boxes=buttons.map(b=>b.getBoundingClientRect());
    const l=Math.min(...boxes.map(r=>r.left)),r=Math.max(...boxes.map(r=>r.right));
    const t=Math.min(...boxes.map(r=>r.top)),b=Math.max(...boxes.map(r=>r.bottom));
    dx+=innerWidth/2-(l+r)/2;
    dy+=(top+bottom-t-b)/2;
    k=Math.min(1,k*Math.min(innerWidth*.91/(r-l),Math.max(80,bottom-top)*.95/(b-t)));
  }
  // Fit temporary results using the actual landing angles. Leave the archive untouched.
  if(filterCount(filters)){
    landingStage.style.perspective=view.perspective+'px';
    const angles='rotateZ('+view.roll+'deg) rotateX('+view.tilt+'deg) rotateY('+view.turn+'deg)';
    k=Math.min(k,1);
    for(let pass=0;pass<6;pass++){
      frameShelf(dx,dy,k*view.zoom,0,0,angles);
      const boxes=buttons.map(b=>b.getBoundingClientRect());
      const l=Math.min(...boxes.map(r=>r.left)),r=Math.max(...boxes.map(r=>r.right));
      const t=Math.min(...boxes.map(r=>r.top)),b=Math.max(...boxes.map(r=>r.bottom));
      dx+=(innerWidth-l-r)/2;
      dy+=(top+bottom-30-t-b)/2;
      const fit=Math.min(innerWidth*.80/(r-l),Math.max(80,bottom-top-45)*.74/(b-t));
      k=Math.min(2.6,k*Math.min(1.5,fit));
    }
  }
  landingStage.style.perspective=previousPerspective;
  row.style.translate=pan;
  row.style.rotate=rotation;
  row.style.transform=old;
  row.getBoundingClientRect();
  row.style.transition=transition;
  landingStage.style.removeProperty('transition');
  homeFrame={dx,dy,k};
  drawCamera();
}
row.classList.add('adjusting');
layout();
row.getBoundingClientRect();
row.classList.remove('adjusting');
window.addEventListener('resize',layout);
function enableBrowsing(){
 for(const b of buttons)if(b.inert)b.style.visibility="hidden";
 row.style.willChange='transform';
 phase='browsing';row.classList.add('browsing');zoomed=true;
 row.inert=false;
}
function zoomIn(lane){
 if(phase!=='overview')return;
 phase='entering';pointer=null;cancelHover();clearSelection();
 row.classList.remove('adjusting');

 landingStage.style.removeProperty('perspective');
 activeShelf=lane;
 startCache();
 row.classList.add('close-view');
 focusShelf();
 const transitions=row.getAnimations();
 Promise.allSettled(transitions.map(animation=>animation.finished)).then(enableBrowsing);
}

// Landing page — smooth 3D camera movement
(() => {
  const stage = document.getElementById('shelf');
  const strip = document.getElementById('row');

  // SETTINGS
  const PAN_X = 0.10; // viewport width, each side
  const PAN_Y = 0.12; // viewport height, each side
  const PAN_SPEED = 0.45;
  const DAMPING = 0.065;
  const CAMERA_ANGLE = 3;

  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let frame = 0;
  let previous = 0;

  // Desktop landing pinch. Values are relative to the initial view.
  const PINCH_MIN = 0.75;
  const PINCH_MAX = 2.2;
  const PINCH_SPEED = 1;
  const ZOOM_FEEL = 17;     // Lower = slower, longer glide
  const PAN_FEEL = 13;      // Follow speed while enlarged
  const SPRING_DAMPING = .86; // Closer to 1 = less rebound
  const TILT = .85;         // Maximum extra tilt in degrees
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let goal=landingZoom,vz=0,vx=0,vy=0,leanX=0,leanY=0;
  let pinching=false,originX=0,originY=0;
  // Exact damped spring step so 60 Hz and 120 Hz settle at the same rate.
  function spring(value,speed,target,rate,seconds){
    const d=Math.min(.999,Math.max(.5,SPRING_DAMPING))*rate;
    const w=Math.sqrt(rate*rate-d*d);
    const a=value-target,b=(speed+d*a)/w;
    const c=Math.cos(w*seconds),s=Math.sin(w*seconds),decay=Math.exp(-d*seconds);
    const delta=(a*c+b*s)*decay;
    return [target+delta,(b*c-a*s)*w*decay-d*delta];
  }
  function stopMotion(){
    cancelAnimationFrame(frame);frame=0;
    goal=landingZoom;targetX=currentX;targetY=currentY;
    vx=vy=vz=leanX=leanY=0;pinching=false;
    stage.style.removeProperty('transition');
    strip.classList.remove('panning');
  }
  const desktopWidth=matchMedia('(min-width:761px)');
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const extra=()=>Math.max(0,goal-1)*.55;
  const limitXForZoom=()=>innerWidth*(PAN_X+Math.max(0,shelves.length-4)*.13+extra());
  const limitYForZoom=()=>innerHeight*(PAN_Y+extra());
  let safariScale=null,lastGesture=-Infinity;
  function canPinch(){
    return desktopWidth.matches && phase==='overview' && !activeShelf &&
      !document.querySelector('dialog[open]') && !!homeFrame;
  }
  function pinch(factor,e){
    if(!Number.isFinite(factor)||factor<=0)return;
    const old=goal;
    goal=clamp(old*factor,PINCH_MIN,PINCH_MAX);
    if(old===goal)return;
    const ratio=goal/old;
    const x=(e.clientX??innerWidth*.5)-innerWidth*.5;
    const y=(e.clientY??innerHeight*.58)-innerHeight*.58;
    targetX=clamp(x+(targetX-x)*ratio,-limitXForZoom(),limitXForZoom());
    targetY=clamp(y+(targetY-y)*ratio,-limitYForZoom(),limitYForZoom());
    if(!pinching){
      originX=strip.offsetLeft;originY=strip.offsetTop;pinching=true;
    }
    strip.classList.add('panning');
    if(!frame){previous=performance.now();frame=requestAnimationFrame(animate)}
  }
  window.addEventListener('resize',()=>{
    if(pinching){originX=strip.offsetLeft;originY=strip.offsetTop}
  });
  window.addEventListener('wheel',e=>{
    if(!e.ctrlKey||!canPinch())return;
    e.preventDefault();
    if(safariScale!==null||performance.now()-lastGesture<100)return;
    const unit=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;
    pinch(Math.exp(-e.deltaY*unit*.01*PINCH_SPEED),e);
  },{passive:false});
  // Safari exposes cumulative scale through GestureEvent.
  window.addEventListener('gesturestart',e=>{
    safariScale=null;
    if(!canPinch())return;
    e.preventDefault();safariScale=e.scale||1;
  },{passive:false});
  window.addEventListener('gesturechange',e=>{
    if(safariScale===null||!canPinch()||!(e.scale>0))return;
    e.preventDefault();
    pinch(Math.pow(e.scale/safariScale,PINCH_SPEED),e);
    safariScale=e.scale;
  },{passive:false});
  window.addEventListener('gestureend',e=>{
    if(safariScale===null)return;
    e.preventDefault();safariScale=null;lastGesture=performance.now();
  },{passive:false});
  window.addEventListener('blur',()=>{safariScale=null});
  desktopWidth.addEventListener('change',()=>{
    safariScale=null;
    stopMotion();
    if(landingZoom===1)return;
    landingZoom=1;currentX=targetX=currentY=targetY=0;
    strip.style.translate='0px 0px';strip.style.rotate='0deg';
    if(phase==='overview')drawCamera();
  });

  let savedPan=null;
  window.addEventListener('reset-shelf-pan',()=>{
    stopMotion();
    const filtered=filterCount(filters)>0;
    if(filtered&&!savedPan)savedPan={x:currentX,y:currentY,rotate:strip.style.rotate,zoom:landingZoom};
    const restore=!filtered?savedPan:null;
    goal=landingZoom=restore?.zoom||1;
    if(!filtered)savedPan=null;
    frame=0;
    targetX=currentX=restore?.x||0;
    targetY=currentY=restore?.y||0;
    strip.classList.remove('panning');
    strip.style.translate=currentX+'px '+currentY+'px';
    strip.style.rotate=restore?.rotate||'0deg';
  });
  document.documentElement.style.overscrollBehavior = 'none';

  strip.style.translate = '0px 0px';
  strip.style.rotate = '0deg';

  const style = document.createElement('style');

  style.textContent = `
    #row {
      transition-property: transform, translate, rotate;
    }

    #row.close-view {
      translate: 0px 0px !important;
      rotate: 0deg !important;
    }

    #row.panning {
      transition: none;
    }
  `;

  document.head.append(style);

  function animate(now) {
    if(phase!=='overview'){stopMotion();return}
    const dt=clamp(now-previous,1,64)/1000;
    previous=now;
    const depth=clamp((landingZoom-1)/.6,0,1);
    const smooth=pinching||landingZoom!==1;
    if(smooth&&!reduced.matches){
      const rate=pinching?ZOOM_FEEL:PAN_FEEL;
      [currentX,vx]=spring(currentX,vx,targetX,rate,dt);
      [currentY,vy]=spring(currentY,vy,targetY,rate,dt);
      [landingZoom,vz]=spring(landingZoom,vz,goal,ZOOM_FEEL,dt);
      const bounded=clamp(landingZoom,PINCH_MIN,PINCH_MAX);
      if(bounded!==landingZoom){landingZoom=bounded;vz=0}
      const follow=1-Math.exp(-11*dt);
      leanX+=(TILT*depth*Math.tanh(-vy/550)-leanX)*follow;
      leanY+=(TILT*depth*Math.tanh(vx/550)-leanY)*follow;
    }else{
      const ease=smooth?1:1-Math.pow(1-DAMPING,dt*60);
      currentX+=(targetX-currentX)*ease;
      currentY+=(targetY-currentY)*ease;
      landingZoom=goal;
      vx=vy=vz=leanX=leanY=0;
    }
    const moving=Math.hypot(targetX-currentX,targetY-currentY)>.1 ||
      Math.abs(goal-landingZoom)>.0001 || Math.hypot(vx,vy)>2 ||
      Math.abs(vz)>.002 || Math.hypot(leanX,leanY)>.005;
    if(!moving){currentX=targetX;currentY=targetY;landingZoom=goal;leanX=leanY=0}
    const ax=-currentY/innerHeight*CAMERA_ANGLE+leanX;
    const ay=currentX/innerWidth*CAMERA_ANGLE+leanY;
    const angle=Math.hypot(ax,ay);
    strip.style.translate=currentX+'px '+currentY+'px';
    strip.style.rotate=angle?ax+' '+ay+' 0 '+angle+'deg':'0deg';
    if(pinching){
      stage.style.transition='none';
      drawCamera(originX,originY);
    }
    // Release CSS transitions after the final pose has been painted.
    if(moving)frame=requestAnimationFrame(animate);
    else{
      if(pinching)strip.getBoundingClientRect();
      stopMotion();
    }
  }

  window.addEventListener('wheel', (e) => {
    if (phase !== 'overview' || e.ctrlKey) return;

    e.preventDefault();

    const unit = e.deltaMode === 1
      ? 16
      : e.deltaMode === 2
      ? innerHeight
      : 1;

    targetX -= e.deltaX * unit * PAN_SPEED;
    targetY -= e.deltaY * unit * PAN_SPEED;

    // Camera movement limits
    const limitX = limitXForZoom();
    const limitY = limitYForZoom();

    targetX = Math.max(
      -limitX,
      Math.min(limitX, targetX)
    );

    targetY = Math.max(
      -limitY,
      Math.min(limitY, targetY)
    );

    strip.classList.add('panning');

    if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(animate);
    }

  }, { passive: false });

  stage.addEventListener('click',stopMotion,true);

})();
// Load contributions before allowing the first selection.
row.inert=true;
addPhoto.disabled=filterPhotos.disabled=true;
storePhotos().then(items=>{
 if(items.length){items.forEach(addRecord);rebuild()}
}).catch(()=>{
 addForm.querySelector('[role=alert]').textContent='Local storage is unavailable in this browser.';
}).finally(()=>{
 row.inert=false;addPhoto.disabled=filterPhotos.disabled=false;
});


// Desktop landing — place names printed on the floor.
(() => {
  const rule=document.createElement('style');
  rule.textContent=`
    #row > .floor-place {
      --floor-gap: 14px;
      --floor-size: clamp(12px, 1.16vw, 16.8px);
      position:absolute;
      display:none;
      pointer-events:none;
      user-select:none;
      margin:0;
      padding:0;
      background:transparent;
      color: #278cff;
      font:500 var(--floor-size)/1.12 var(--body-font,"DM Sans",sans-serif);
      text-align:left;
      text-wrap:balance;
      overflow-wrap:anywhere;
      transform-origin:0 0;
      transform:translateZ(calc(var(--front-depth) + var(--floor-gap))) rotateX(90deg);
      opacity:0;
      transition:opacity .24s ease;
    }
    @media (min-width:761px) and (any-hover:hover) and (any-pointer:fine) {
      #row:not(.close-view) > .floor-place { display:block; }
      #row:not(.close-view) > .floor-place.is-visible { opacity:1; }
    }
    @media (prefers-reduced-motion:reduce) {
      #row > .floor-place { transition:none; }
    }
  `;
  document.head.append(rule);
  let shown=null;
  function show(label){
    if(label===shown)return;
    shown?.classList.remove('is-visible');
    shown=label;
    shown?.classList.add('is-visible');
  }
  function follow(target){
    const card=target?.closest?.('.slot');
    if(!card||phase!=='overview'||document.querySelector('dialog[open]')){
      show(null);return;
    }
    show(shelves.find(lane=>lane.cards.some(c=>c.b===card))?.floorLabel||null);
  }
  const clear=()=>show(null);
  row.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')follow(e.target)});
  row.addEventListener('pointerout',e=>follow(e.relatedTarget));
  row.addEventListener('click',clear,true);
  window.addEventListener('blur',clear);
  window.addEventListener('reset-shelf-pan',clear);
  document.addEventListener('visibilitychange',clear);
})();
