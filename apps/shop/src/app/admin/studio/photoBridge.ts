// Photos on the page (Studio plan phase 1, 2 December 2026). Runs inside previewBridge's closure, after the canvas
// tools, so it shares their look (toolButton, icon, INK, UI) and the bridge's helpers (closest, sid, bid, send, mode).
// Click a section's or card's own photo for a small bar: Move (only where the page honours it) and Describe, and on a
// phone Change photo. On a computer the click opens Choose a photo in the panel. Double-click a photo to replace it. Studio checks every message against the section's fields.
export const PHOTO_TOOLS_SOURCE = String.raw`
  ICONS.image='M4 5h16v14H4zM4 15l4-4 5 5 3-3 4 4M15.5 9.5h.01';ICONS.focus='M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z';ICONS.alt='M5 7h14M5 12h14M5 17h9';
  var photoMap=[],photoPanel=false,photoSel=null,photoBar=null,photoRing=null,focusLayer=null;
  function sameUrl(a,b){if(!a||!b)return false;try{return new URL(a,location.href).href===new URL(b,location.href).href;}catch(err){return a===b;}}
  function urlOf(n){if(!n||n.nodeType!==1)return null;if(n.tagName==='IMG')return n.getAttribute('src');
    try{var bg=getComputedStyle(n).backgroundImage,m=bg&&bg.match(/url\(["']?([^"')]+)["']?\)/);return m?m[1]:null;}catch(err){return null;}}
  function photoItem(n,url){var s=sid(closest(n,SEC)),b=bid(closest(n,BLK))||null;if(!s)return null;
    return photoMap.find(function(x){return x.sectionId===s&&x.blockId===b&&sameUrl(x.url,url);})||photoMap.find(function(x){return x.sectionId===s&&sameUrl(x.url,url);})||null;}
  // The photo under a point: a picture may sit under words laid over it, so look through everything at that spot.
  function photoAt(x,y,target){var list=document.elementsFromPoint?document.elementsFromPoint(x,y):[];if(!list.length)for(var t=target;t;t=t.parentElement)list.push(t);
    var hdr=closest(list[0],'[data-fm-header]');
    for(var i=0;i<list.length&&i<14;i++){var n=list[i];if(closest(n,'[data-studio-overlay]'))continue;if(hdr&&!hdr.contains(n))return null;var url=urlOf(n);if(!url)continue;var item=photoItem(n,url);if(item)return {item:item,node:n};}
    return null;}
  function nodeFor(item){var secs=Array.from(document.querySelectorAll(SEC)).filter(function(s){return sid(s)===item.sectionId;});
    for(var i=0;i<secs.length;i++){var all=secs[i].querySelectorAll('img,[style*="background"]');for(var j=0;j<all.length;j++){var u=urlOf(all[j]);if(u&&sameUrl(u,item.url)){var r=all[j].getBoundingClientRect();if(r.width>0&&r.height>0)return all[j];}}}
    return null;}
  function canFocus(n){if(n.tagName!=='IMG')return false;if(n.style.objectFit==='cover')return true;try{return getComputedStyle(n).objectFit==='cover'&&Boolean(n.style.objectPosition);}catch(err){return false;}}
  function dropFocus(){if(focusLayer){focusLayer.remove();focusLayer=null;}}
  function dropPhoto(){photoSel=null;dropFocus();if(photoBar){photoBar.remove();photoBar=null;}if(photoRing){photoRing.style.display='none';}}
  function drawPhoto(){
    if(photoBar){photoBar.remove();photoBar=null;}
    if(!photoSel||mode!=='edit'||editing||spacingSession){if(photoRing)photoRing.style.display='none';dropFocus();return;}
    var n=photoSel.node;if(!n||!document.contains(n)){n=nodeFor(photoSel.item);photoSel.node=n;}
    if(!n){dropPhoto();return;}
    var r=n.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||r.width<24||r.height<24){if(photoRing)photoRing.style.display='none';return;}
    if(!photoRing){photoRing=document.createElement('div');photoRing.setAttribute('data-studio-overlay','');photoRing.style.cssText='position:fixed;pointer-events:none;z-index:99991;border:2px solid '+INK+';border-radius:3px;box-shadow:0 0 0 2px rgba(255,255,255,.9);box-sizing:border-box;';document.body.appendChild(photoRing);}
    photoRing.style.left=r.left+'px';photoRing.style.top=r.top+'px';photoRing.style.width=r.width+'px';photoRing.style.height=r.height+'px';photoRing.style.display='block';
    photoBar=overlay('toolbar','Photo tools');photoBar.setAttribute('data-studio-photo-bar','');
    photoBar.style.cssText='position:fixed;z-index:100000;display:flex;align-items:center;gap:2px;padding:4px;background:#fff;color:'+INK+';border-radius:14px;box-shadow:0 0 0 1px rgba(31,30,27,.12),0 8px 22px rgba(31,30,27,.2);'+UI;
    var item=photoSel.item;
    // On a computer the click already opened Choose a photo in the panel.
    if(!photoPanel)photoBar.appendChild(primary(toolButton('Change photo',function(){send({type:'PHOTO_REPLACE',sectionId:item.sectionId,blockId:item.blockId,key:item.key});},false,'image')));
    if(canFocus(n))photoBar.appendChild(toolButton('Move the photo',function(){startFocus();},false,'focus','Move'));
    if(item.altKey)photoBar.appendChild(toolButton('Photo description',function(){send({type:'PHOTO_ALT',sectionId:item.sectionId,blockId:item.blockId,key:item.key,alt:item.alt});},false,'alt','Describe'));
    if(!photoBar.childElementCount){photoBar.remove();photoBar=null;if(focusLayer)placeFocus();return;}
    var bw=photoBar.offsetWidth||220,minTop=headerClear(r);photoBar.style.left=Math.max(8,Math.min(innerWidth-bw-8,r.left+10))+'px';photoBar.style.top=Math.max(minTop,Math.min(innerHeight-48,r.top+10))+'px';
    if(focusLayer)placeFocus();
  }
  function placeFocus(){var n=photoSel&&photoSel.node;if(!n||!focusLayer)return;var r=n.getBoundingClientRect();focusLayer.style.left=r.left+'px';focusLayer.style.top=r.top+'px';focusLayer.style.width=r.width+'px';focusLayer.style.height=r.height+'px';}
  function startFocus(){if(!photoSel)return;dropFocus();var item=photoSel.item;
    focusLayer=overlay('application','Click the part of the photo that must always show');focusLayer.setAttribute('data-studio-focus','');focusLayer.tabIndex=-1;
    focusLayer.style.cssText='position:fixed;z-index:99995;cursor:crosshair;background:rgba(31,30,27,.28);';
    var dot=document.createElement('span');dot.style.cssText='position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 2px '+INK+',0 4px 12px rgba(0,0,0,.35);left:'+item.focalX+'%;top:'+item.focalY+'%;';focusLayer.appendChild(dot);
    var tip=document.createElement('span');tip.textContent='Click the spot that must always show';tip.style.cssText='position:absolute;left:50%;bottom:12px;transform:translateX(-50%);padding:6px 12px;border-radius:999px;background:'+INK+';color:#fff;white-space:nowrap;max-width:calc(100% - 16px);overflow:hidden;text-overflow:ellipsis;'+UI;focusLayer.appendChild(tip);
    focusLayer.onmousemove=function(e){var r=focusLayer.getBoundingClientRect();dot.style.left=((e.clientX-r.left)/r.width*100)+'%';dot.style.top=((e.clientY-r.top)/r.height*100)+'%';};
    focusLayer.onclick=function(e){e.preventDefault();e.stopPropagation();var r=focusLayer.getBoundingClientRect();var x=Math.round((e.clientX-r.left)/r.width*100),y=Math.round((e.clientY-r.top)/r.height*100);
      item.focalX=x;item.focalY=y;send({type:'PHOTO_FOCUS',sectionId:item.sectionId,blockId:item.blockId,key:item.key,x:x,y:y});dropFocus();};
    focusLayer.onkeydown=function(e){if(e.key==='Escape'){e.preventDefault();dropFocus();}};
    placeFocus();focusLayer.focus();}
  window.addEventListener('message',function(e){if(e.origin!==O||e.source!==parent||!e.data)return;var d=e.data;
    if(d.type==='SET_PHOTO_MAP'&&Array.isArray(d.items)){photoMap=d.items;photoPanel=d.panel===true;if(photoSel){var keep=photoMap.find(function(x){return x.sectionId===photoSel.item.sectionId&&x.blockId===photoSel.item.blockId&&x.key===photoSel.item.key;});if(keep){if(!sameUrl(keep.url,photoSel.item.url))photoSel.node=null;photoSel.item=keep;drawPhoto();}else dropPhoto();}}
    if(d.type==='STUDIO_MODE')dropPhoto();
  });
  // A dot on a shoppable photo: drag it to its place, or click it to choose its product.
  var dot=null;
  document.addEventListener('pointerdown',function(e){var n=mode==='edit'&&!editing&&e.button===0&&closest(e.target,'[data-dot]');if(!n)return;e.preventDefault();dropPhoto();
    var sec=closest(n,SEC),held=[closest(n,BLK),sec].filter(Boolean);held.forEach(function(p){p.draggable=false;});
    dot={n:n,box:n.parentElement.getBoundingClientRect(),x0:e.clientX,y0:e.clientY,held:held,sec:sid(sec),moved:false,was:[n.style.left,n.style.top]};try{n.setPointerCapture(e.pointerId);}catch(err){}},true);
  document.addEventListener('pointermove',function(e){if(!dot)return;if(!dot.moved&&Math.abs(e.clientX-dot.x0)+Math.abs(e.clientY-dot.y0)<4)return;dot.moved=true;
    var at=function(v,from,size){return Math.max(4,Math.min(96,Math.round((v-from)/size*100)));};dot.x=at(e.clientX,dot.box.left,dot.box.width);dot.y=at(e.clientY,dot.box.top,dot.box.height);
    dot.n.style.left=dot.x+'%';dot.n.style.top=dot.y+'%';},true);
  function dropDot(done){if(!dot)return;var d=dot,at=d.n.getAttribute('data-dot').split(':');dot=null;setTimeout(function(){d.held.forEach(function(p){p.draggable=mode==='edit';});},0);
    if(done&&d.moved)send({type:'DOT_MOVE',sectionId:d.sec,blockId:at[0],key:at[1],x:d.x,y:d.y});else if(d.moved){d.n.style.left=d.was[0];d.n.style.top=d.was[1];}
    if(done){selected=d.sec;block=at[0];selectedKey=null;draw();send({type:'SECTION_SELECT',instanceId:d.sec,blockId:at[0]});}}
  document.addEventListener('pointerup',function(){dropDot(true);},true);document.addEventListener('pointercancel',function(){dropDot(false);},true);
  document.addEventListener('click',function(e){if(mode!=='edit'||closest(e.target,'[data-studio-overlay]')||closest(e.target,'[contenteditable]'))return;
    var slot=!editing&&closest(e.target,'[data-photo-slot]');if(slot){e.preventDefault();dropPhoto();send({type:'PHOTO_REPLACE',sectionId:sid(closest(slot,SEC)),blockId:bid(closest(slot,BLK))||null,key:slot.getAttribute('data-photo-slot')});return;}
    var p=editing?null:photoAt(e.clientX,e.clientY,e.target);if(p){photoSel=p;drawPhoto();if(photoPanel)setTimeout(function(){send({type:'PHOTO_SELECT',sectionId:p.item.sectionId,blockId:p.item.blockId,key:p.item.key,crop:!!closest(p.node,'[data-crop]')});},0);}else if(photoSel)dropPhoto();},true);
  document.addEventListener('dblclick',function(e){if(mode!=='edit'||editing||closest(e.target,'[data-studio-overlay]'))return;var p=photoAt(e.clientX,e.clientY,e.target);if(!p)return;
    e.preventDefault();photoSel=p;drawPhoto();if(canFocus(p.node))startFocus();else send({type:'PHOTO_REPLACE',sectionId:p.item.sectionId,blockId:p.item.blockId,key:p.item.key});},true);
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&photoSel&&!focusLayer&&!editing)dropPhoto();});
  window.addEventListener('scroll',function(){if(photoSel)drawPhoto();},true);
  window.addEventListener('resize',function(){if(photoSel)drawPhoto();});
`;
