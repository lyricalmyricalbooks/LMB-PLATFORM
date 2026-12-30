import { CANVAS_TOOLS_SOURCE } from "./canvasBridge";
import { GRID_ARRANGE_SOURCE } from "./gridBridge";
import { PHOTO_TOOLS_SOURCE } from "./photoBridge";
import { TEXT_TOOLS_SOURCE } from "./textBridge";
// Same-origin iframe bridge. Unsaved design stays in iframe memory.
export const PREVIEW_BRIDGE_SOURCE = String.raw`(function(){
  if(window.__studioBridge){parent.postMessage({type:'PREVIEW_READY'},location.origin);return;}
  window.__studioBridge=true;
  var O=location.origin,selected=null,block=null,selectedKey=null,pickedEl=null,mode='edit',copyMap=[],editMap=[],styleTextMap=[],editing=null,editingNode=null,textAttrs=new WeakMap();
  var SEC='[data-fm-section],[data-section-id]',BLK='[data-fm-block],[data-block-id]',TGT='[data-studio-target]';
  function closest(n,s){return n&&n.closest?n.closest(s):null;}
  // The words right under a click, for the panel to start with. A whole block of the page isn't an answer. A box to type in is known by its label (a click on the label lands on the box too) and its example.
  function saidAt(n){if(n&&/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)){var l=n.labels&&n.labels[0];return [l?l.textContent:n.getAttribute('aria-label'),n.getAttribute('placeholder')].filter(Boolean).map(function(x){return x.replace(/\s+/g,' ').trim();}).join('\n').slice(0,200);}var t=n&&n.textContent?n.textContent.replace(/\s+/g,' ').trim():'';return t.length<200?t:'';}
  // A starter's sample product carries a small "Sample" mark on its photo (or beside its name, in a list without photos). Only an
  // attribute is set, so the page's own code never meets a node it did not make.
  var samples={},SM='data-studio-sample';
  function slugOf(a){var m=/\/(?:books|products)\/([^/?#]+)/.exec(a.getAttribute('href')||'');try{return m?decodeURIComponent(m[1]):'';}catch(err){return '';}}
  function sampleCard(a){return closest(a,'.fm-card')||closest(a,'li,article')||a;}
  // A tile or a button of the owner's own words that only leads to a sample is theirs to edit, not a product.
  function showsSample(a){return !!samples[slugOf(a)]&&!closest(a,'header,footer,[role=dialog],.fm-tiles-wrap')&&!a.querySelector('[data-theme-field]')&&!closest(a,'[data-theme-field]');}
  // How they are shown: "line" (30 December 2026) says it once, beside the first row's heading, and turns the first card into
  // "Your first product" while the shop has none; without it every sample wears its own "Sample".
  var sampleLook='',firstWords=[],LN='data-studio-sample-line',FC='data-studio-first-card';
  function setOnly(attr,n){Array.from(document.querySelectorAll('['+attr+']')).forEach(function(x){if(x!==n)x.removeAttribute(attr);});if(n&&!n.hasAttribute(attr))n.setAttribute(attr,'');}
  function sampleLine(){var html=document.documentElement;if(!sampleLook){html.removeAttribute('data-studio-samples');setOnly(LN,null);setOnly(FC,null);return;}
    if(html.getAttribute('data-studio-samples')!==sampleLook)html.setAttribute('data-studio-samples',sampleLook);
    var marked=Array.from(document.querySelectorAll('['+SM+']')).filter(function(n){return n.getBoundingClientRect().width>0;}),spot=firstWords.length?marked.filter(function(n){var r=n.getBoundingClientRect(),c=closest(n,'.fm-card');return c&&c!==n&&r.width>150&&r.height>150&&c.getBoundingClientRect().width<r.width*1.6&&c.querySelectorAll('['+SM+']').length===1;})[0]:null;
    var card=spot&&closest(spot,'.fm-card');setOnly(FC,card);if(card){for(var n=card,i=0,full='';n&&i<3&&!full;n=n.parentElement,i++){var bg=getComputedStyle(n).backgroundColor;if(n.getBoundingClientRect().width<spot.getBoundingClientRect().width*1.2&&bg!=='transparent'&&!/, 0\)$/.test(bg))full='filled';}if(full&&card.getAttribute(FC)!==full)card.setAttribute(FC,full);}
    if(spot){html.style.setProperty('--studio-first-title',JSON.stringify(firstWords[0]));html.style.setProperty('--studio-first-note',JSON.stringify(firstWords[1]));html.style.setProperty('--studio-first-shape',firstWords[2]||'inherit');}
    var from=spot||marked.filter(function(n){return closest(n,'.fm-card');})[0]||marked[0],part=from&&(closest(from,SEC)||closest(from,'main')),heads=part?Array.from(part.querySelectorAll('h1,h2')).filter(function(h){return h.getBoundingClientRect().width>0&&!closest(h,'.fm-card');}):[],head=heads.filter(function(h){return h.compareDocumentPosition(from)&4;}).pop()||heads[0];
    var line=head||(part&&Array.from(part.querySelectorAll('p')).filter(function(h){var r=h.getBoundingClientRect();return r.width>120&&!closest(h,'.fm-card')&&(h.compareDocumentPosition(from)&4);})[0]);
    setOnly(LN,line||marked.filter(function(n){return n!==spot;})[0]||null);}
  function markSamples(){var on=new Map();if(Object.keys(samples).length)Array.from(document.querySelectorAll('main a[href],[data-section-id] a[href]')).forEach(function(a){if(!showsSample(a))return;
      var card=sampleCard(a),img=card.querySelector('img');if(img&&img.parentElement&&img.parentElement!==document.body)on.set(img.parentElement,getComputedStyle(img.parentElement).position==='static'?'photo-still':'photo');else if(!img&&a.textContent.trim())on.set(a.firstElementChild||a,'name');});
    bookingCards().forEach(function(n){var img=n.querySelector('img'),wide=img&&img.getBoundingClientRect().width>150;if(wide)on.set(img.parentElement,getComputedStyle(img.parentElement).position==='static'?'photo-still':'photo');else{var name=n.querySelector('h3,[class*="-name"]');if(name)on.set(name,'name');}});
    Array.from(document.querySelectorAll('['+SM+']')).forEach(function(n){if(!on.has(n))n.removeAttribute(SM);});on.forEach(function(v,n){if(!n.hasAttribute(SM))n.setAttribute(SM,v);});sampleLine();}
  function sampleAt(n,slug){if(!slug||!samples[slug])return null;var a=Array.from(document.querySelectorAll('a[href]')).filter(function(x){return slugOf(x)===slug&&showsSample(x)&&sampleCard(x).contains(n);})[0];if(!a)return null;var b=sampleCard(a).getBoundingClientRect();return {left:b.left,top:b.top,width:b.width,height:b.height};}
  // A sample service on a price list, a list of classes or the booking page, and a sample person of the team (designerBookings.ts).
  var bookings={};
  function bookingCards(){return Object.keys(bookings).length?Array.from(document.querySelectorAll('[data-service-id],[data-person-id]')).filter(function(n){return bookings[n.getAttribute('data-service-id')]||bookings[n.getAttribute('data-person-id')];}):[];}
  // A click on the button's own words edits them, as on every other button.
  function serviceSample(n){var card=closest(n,'[data-service-id]'),id=card&&card.getAttribute('data-service-id');if(!id||!bookings[id]||closest(n,'[data-theme-field]'))return {};var b=card.getBoundingClientRect();return {sampleService:id,sampleAt:{left:b.left,top:b.top,width:b.width,height:b.height}};}
  // The product a click landed on: the nearest box around it that links to one product and no other.
  function productAt(n){for(var i=0;n&&n.querySelectorAll&&n!==document.body&&i<8;n=n.parentElement,i++){var slugs={},links=Array.from(n.querySelectorAll('a[href]'));if(n.matches('a[href]'))links.push(n);
    links.forEach(function(a){var m=/\/(?:books|products)\/([^/?#]+)/.exec(a.getAttribute('href')||'');if(m)slugs[decodeURIComponent(m[1])]=1;});var all=Object.keys(slugs);if(all.length)return all.length===1?all[0]:null;}return null;}
  function sid(n){return n&&(n.getAttribute('data-fm-section')||n.getAttribute('data-section-id'));}
  function bid(n){return n&&(n.getAttribute('data-fm-block')||n.getAttribute('data-block-id'));}
  function send(d){parent.postMessage(d,O);}
  function coarse(){try{return matchMedia('(pointer: coarse)').matches;}catch(err){return false;}}
  // A piece of "Photos and buying" is wrapped without a box of its own (display: contents): its place is its children's.
  function contents(n){return !!n&&n.style&&n.style.display==='contents';}
  function rectOf(n){if(!contents(n))return n.getBoundingClientRect();var l=1e9,t=1e9,r=-1e9,b=-1e9;Array.from(n.children).forEach(function(c){var x=rectOf(c);if(!x.width&&!x.height)return;l=Math.min(l,x.left);t=Math.min(t,x.top);r=Math.max(r,x.right);b=Math.max(b,x.bottom);});if(r<l)return {left:0,top:0,right:0,bottom:0,width:0,height:0};return {left:l,top:t,right:r,bottom:b,width:r-l,height:b-t};}
  function boxOf(n){while(contents(n)&&n.firstElementChild)n=n.firstElementChild;return n;}
  function find(sel,id,read,root){return Array.from((root||document).querySelectorAll(sel)).find(function(n){return read(n)===id;});}
  function box(color,tools){var n=document.createElement('div');n.setAttribute('data-studio-overlay','');
    n.style.cssText='position:fixed;pointer-events:none;display:none;z-index:99990;border:'+(color==='hover'?'1.5px dashed #1f1e1b':'2px solid #1f1e1b')+';border-radius:4px;box-shadow:0 0 0 1px rgba(255,255,255,.85),inset 0 0 0 1px rgba(255,255,255,.6);box-sizing:border-box;';
    var label=document.createElement('span');label.style.cssText='position:absolute;left:-2px;top:-24px;max-width:calc(100% + 4px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#1f1e1b;color:#fff;padding:4px 9px;border-radius:999px;font:600 11px/1.2 Inter,ui-sans-serif,system-ui,sans-serif;box-shadow:0 2px 8px rgba(31,30,27,.25);';n.appendChild(label);
    if(tools){var bar=document.createElement('span');bar.style.cssText='position:absolute;right:0;top:0;display:flex;pointer-events:auto;background:'+color;
      [['Edit',function(){send({type:'SECTION_SELECT',instanceId:selected,blockId:block});}],['+ Block',function(){send({type:'ADD_BLOCK',sectionId:selected});}]].forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x[0];b.style.cssText='border:0;border-left:1px solid rgba(255,255,255,.5);background:transparent;color:white;padding:5px 8px;font:11px sans-serif;cursor:pointer;';b.onclick=function(e){e.preventDefault();e.stopPropagation();x[1]();};bar.appendChild(b);});n.appendChild(bar);}
    document.body.appendChild(n);return n;}
  var hover=box('hover'),selection=box('selected',false),around=box('hover'),hoverNode=null;
  function place(b,n,label){if(b===hover)hoverNode=mode==='edit'&&n?n:null;if(mode!=='edit'||!n){b.style.display='none';return;}
    var r=rectOf(n);b.style.display='block';b.style.top=r.top+'px';b.style.left=r.left+'px';b.style.width=r.width+'px';b.style.height=r.height+'px';b.firstChild.textContent=label||'Section';b.firstChild.style.top=r.top<28?'4px':'-24px';b.firstChild.style.left=r.top<28?'4px':'-2px';b.firstChild.style.display=b===selection&&!/not added/.test(label||'')?'none':'';}
  function selectedNode(){if(!selected&&selectedKey)return pickedEl&&pickedEl.isConnected&&nodeKey(pickedEl)===selectedKey?pickedEl:findNode(selectedKey);var s=find(SEC,selected,sid);return block&&s?find(BLK,block,bid,s)||s:s;}
  // A picked piece also shows the edge of the part it sits in.
  function drawAround(){var s=block&&mode==='edit'?find(SEC,selected,sid):null;if(s&&!s.hasAttribute('data-page-part'))s=null;if(!s&&!selected&&selectedKey){var h=selectedNode(),top=h&&closest(h,'[data-fm-header]');if(top&&top!==h)s=top;}place(around,s);around.firstChild.style.display='none';}
  function nameOf(b,s){var m=canvasMap.find(function(x){return x.sectionId===sid(s)&&x.blockId===(b?bid(b):null);});return m&&m.name;}
  function draw(){drawAround();if(hoverNode)place(hover,hoverNode.isConnected?hoverNode:null,hover.firstChild.textContent);var n=selectedNode();place(selection,n,block==='__studio-block-candidate'?'Preview · not added yet':!selected&&selectedKey&&n?nodeLabel(n):block?'Selected block':'Selected section');drawCanvasTools();}
  var scheduled=false;
  function redraw(){if(scheduled)return;scheduled=true;requestAnimationFrame(function(){scheduled=false;draw();});}
  function route(){send({type:'STUDIO_ROUTE',href:location.pathname+location.search});send({type:'PREVIEW_READY'});scheduleScan();}
  ['pushState','replaceState'].forEach(function(method){var original=history[method];history[method]=function(state,title,url){
    if(url!=null){var next=new URL(url,location.href);if(next.origin===O){next.searchParams.set('preview','true');url=next.href;}}
    var result=original.call(history,state,title,url);setTimeout(route,0);return result;};});
  window.addEventListener('popstate',route);window.addEventListener('scroll',redraw,true);window.addEventListener('resize',function(){keepFoot();keepClicked();redraw();scheduleScan();});
  // Clicking the footer opens the phone beside the page, which makes the page narrower: the footer stays in view.
  var footAt=0;function keepFoot(){if(Date.now()-footAt<1500)requestAnimationFrame(function(){window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});});}
  // A click that closes the phone view beside the page (or opens a panel) makes the page larger: what was clicked stays in sight.
  var clicked=null;function keepClicked(){if(!clicked||Date.now()-clicked.at>1500)return;var c=clicked;requestAnimationFrame(function(){if(!document.contains(c.node))return;
    var top=c.node.getBoundingClientRect().top+c.dy;if(top<0||top>innerHeight-160)window.scrollBy({top:top-innerHeight/3,behavior:'instant'});});}
  document.addEventListener('click',function(e){var foot=closest(e.target,'footer');footAt=foot?Date.now():0;
    clicked=foot||closest(e.target,'[data-studio-overlay]')||!e.target.getBoundingClientRect?null:{node:e.target,dy:e.clientY-e.target.getBoundingClientRect().top,at:Date.now()};},true);
  var observer=new MutationObserver(function(records){if(editing&&editingNode&&!document.contains(editingNode))editing();if(records.some(function(r){if(closest(r.target,'[data-studio-overlay]'))return false;var nodes=Array.from(r.addedNodes).concat(Array.from(r.removedNodes));return !nodes.length||!nodes.every(function(n){return n.nodeType===1&&n.hasAttribute('data-studio-overlay');});})){refreshTextHints();Array.from(document.querySelectorAll(SEC+','+BLK)).forEach(function(n){n.draggable=mode==='edit';});markSamples();redraw();scheduleScan();}});
  observer.observe(document.body,{childList:true,subtree:true});window.addEventListener('pagehide',function(){clearTimeout(scanTimer);if(editing)editing();if(spacingSession)spacingSession.finish(true);observer.disconnect();});
  window.addEventListener('message',function(e){if(e.origin!==O||e.source!==parent||!e.data)return;var d=e.data;
    if((d.type==='THEME_UPDATE'||d.type==='STUDIO_PREVIEW_STATE')&&d.design&&typeof d.design==='object')window.__studioPreviewDesign=d.design;
    if(d.type==='STUDIO_MODE'&&(d.mode==='edit'||d.mode==='browse')){if(editing&&d.mode!==mode)editing();if(spacingSession)spacingSession.finish(true);mode=d.mode;document.documentElement.dataset.studioMode=mode;refreshTextHints();Array.from(document.querySelectorAll(SEC+','+BLK)).forEach(function(n){n.draggable=mode==='edit';});place(hover,null);draw();window.dispatchEvent(new CustomEvent('studio:mode',{detail:mode}));}
    if(d.type==='HIGHLIGHT_SECTION'){if(d.instanceId!==selected||(d.blockId||null)!==block)place(hover,null);selected=typeof d.instanceId==='string'?d.instanceId:null;if(selected)selectedKey=null;block=typeof d.blockId==='string'?d.blockId:null;
      window.dispatchEvent(new CustomEvent('studio:selection',{detail:{sectionId:selected,blockId:block}}));
      requestAnimationFrame(function(){draw();var n=selectedNode();if(n&&d.scroll)reveal(boxOf(n));});}
    if(d.type==='SET_CANVAS_MAP'&&Array.isArray(d.items)){canvasMap=d.items;canvasDevice=d.device||'desktop';draw();}
    if(d.type==='SAMPLE_PRODUCTS'&&Array.isArray(d.slugs)){samples={};d.slugs.forEach(function(x){samples[x]=1;});sampleLook=d.look==='line'?'line':'';firstWords=Array.isArray(d.first)?d.first.map(String):[];markSamples();}
    if(d.type==='SAMPLE_BOOKINGS'&&Array.isArray(d.ids)){bookings={};d.ids.forEach(function(x){bookings[x]=1;});markSamples();}
    if(d.type==='SAMPLE_FIND'){var first=document.querySelector(d.service?'[data-service-id]:has(['+SM+'])':'['+SM+']');if(first)first.scrollIntoView({block:'center',behavior:'instant'});var near=first&&first.getBoundingClientRect();send({type:'SAMPLE_FOUND',service:d.service?first&&first.getAttribute('data-service-id')||'':null,at:near?{left:near.left,top:near.top,width:near.width,height:near.height}:null});}
    if(d.type==='SET_COPY_MAP'&&Array.isArray(d.items)){copyMap=d.items;refreshTextHints();}
    if(d.type==='SET_EDIT_MAP'&&Array.isArray(d.items)){editMap=d.items;refreshTextHints();}
    if(d.type==='SET_STYLE_TEXT_MAP'&&Array.isArray(d.items)){styleTextMap=d.items;refreshTextHints();}
  });
  // Top clearance for floating toolbars so they never cover a visible sticky/fixed header over the top section.
  function headerClear(rect){var h=document.querySelector('header,[data-fm-header]');if(!h)return 8;var hr=h.getBoundingClientRect();if(hr.height<=0||hr.bottom<=0||hr.top>40)return 8;return rect.top<hr.bottom&&rect.bottom>hr.bottom+48?Math.ceil(hr.bottom)+8:8;}
  // Studio shortcuts keep working while the preview has focus (Ctrl/Cmd + K/S/Z/Y/D, Alt + arrows, Delete, Esc, [, ], 1/2/3, A, E, W, ?, and G sequences).
  var lastG=0,GO_NEXT=['l','t','e','p','n','x','m'];
  document.addEventListener('keydown',function(e){
    var kRaw=e.key||'',k=kRaw.length===1?kRaw.toLowerCase():kRaw;
    if(editing){if((e.ctrlKey||e.metaKey)&&!e.altKey&&k==='s'){e.preventDefault();send({type:'KEY_COMMAND',key:'s',ctrl:e.ctrlKey,meta:e.metaKey,shift:false,alt:false});}return;}
    if((typeof focusLayer!=='undefined'&&focusLayer)||(typeof spacingSession!=='undefined'&&spacingSession)||(typeof gridDrag!=='undefined'&&gridDrag))return;
    var inInput=!!closest(e.target,'input,textarea,select,[contenteditable=true]');
    var onControl=!!closest(e.target,'button,a[href],[role=button],[role=tab],[role=menuitem]');
    var sendKey=function(key,typing){send({type:'KEY_COMMAND',key:key,ctrl:!!e.ctrlKey,meta:!!e.metaKey,shift:!!e.shiftKey,alt:!!e.altKey,typing:!!typing,onControl:onControl});};
    if((e.ctrlKey||e.metaKey)&&!e.altKey){
      if(['k','s','z','y','d'].indexOf(k)<0)return;
      if(inInput&&['z','y','d'].indexOf(k)>=0)return;
      e.preventDefault();sendKey(k,inInput);return;
    }
    if(inInput)return;
    if(e.altKey&&!e.ctrlKey&&!e.metaKey){
      if(mode==='edit'&&((!e.shiftKey&&kRaw==='ArrowLeft')||kRaw==='ArrowUp'||kRaw==='ArrowDown')){e.preventDefault();sendKey(kRaw,false);}
      return;
    }
    if(lastG&&Date.now()-lastG<1200){lastG=0;if(GO_NEXT.indexOf(k)>=0){e.preventDefault();sendKey(k,false);return;}}
    if(kRaw==='Escape'){if(typeof photoSel!=='undefined'&&photoSel)return;e.preventDefault();sendKey('Escape',false);return;}
    if(kRaw==='Delete'||(kRaw==='Backspace'&&!onControl)){if(mode!=='edit')return;e.preventDefault();sendKey(kRaw,false);return;}
    if(['[',']','1','2','3','?','a','e','w','g'].indexOf(k)>=0){if(k==='g')lastG=Date.now();e.preventDefault();sendKey(kRaw,false);}
  },true);
  // A finger has no hover: on a phone the hint would stay behind over the page after a tap.
  var noHover=window.matchMedia&&matchMedia('(hover: none)').matches;
  document.addEventListener('mouseover',function(e){if(noHover||mode!=='edit'||editing||closest(e.target,'[data-studio-overlay]'))return;var b=closest(e.target,BLK),sec=closest(e.target,SEC);
    var textTarget=textAtPoint(e);if(textTarget){place(hover,textTarget.node,textTarget.editable?'Click to type':'Formatted text · use inspector');return;}
    if(b||sec){place(hover,b||sec,(nameOf(b,sec)||(b?'Piece':'Part'))+' · click to edit');return;}
    var t=closest(e.target,TGT);place(hover,t,t?(t.getAttribute('data-studio-label')||'Element')+' · click to edit':'');},true);
  document.addEventListener('mouseout',function(){place(hover,null);},true);
  var dragging=null,draggingBlock=null,dragSection=null,pressed=null;
  // A wrapper without a box can't be dragged itself: the drag starts on its section, so the piece is read from where the press began.
  document.addEventListener('mousedown',function(e){pressed=e.target;},true);
  document.addEventListener('dragstart',function(e){if(mode!=='edit')return;var grip=closest(e.target,'[data-studio-drag]');if(grip&&selected){dragSection=selected;if(block&&grip.getAttribute('data-studio-drag')==='block'){draggingBlock=block;e.dataTransfer.setData('text/plain',block);}else{dragging=selected;e.dataTransfer.setData('text/plain',selected);}e.dataTransfer.effectAllowed='move';return;}if(editing||spacingSession||closest(e.target,'[contenteditable]')){e.preventDefault();return;}var section=closest(e.target,SEC),b=closest(e.target,BLK)||(section&&section.contains(pressed)&&section.hasAttribute('data-page-part')?closest(pressed,BLK):null);if(!section)return;
    if(b&&contents(b)&&e.dataTransfer.setDragImage)e.dataTransfer.setDragImage(boxOf(b),12,12);
    dragSection=sid(section);if(b){draggingBlock=bid(b);e.dataTransfer.setData('text/plain',draggingBlock);}else{dragging=dragSection;e.dataTransfer.setData('text/plain',dragging);}e.dataTransfer.effectAllowed='move';},true);
  document.addEventListener('dragover',function(e){if(mode!=='edit')return;var section=closest(e.target,SEC),b=closest(e.target,BLK);
    if(draggingBlock&&b&&bid(b)!==draggingBlock&&section){e.preventDefault();e.dataTransfer.dropEffect='move';place(hover,b,sid(section)===dragSection?'Drop block here':'Move block into this section');return;}
    if(dragging&&section&&sid(section)!==dragging){e.preventDefault();e.dataTransfer.dropEffect='move';place(hover,section,'Drop section here');}},true);
  document.addEventListener('drop',function(e){var section=closest(e.target,SEC),b=closest(e.target,BLK);
    if(draggingBlock&&b&&bid(b)!==draggingBlock&&section){e.preventDefault();if(sid(section)===dragSection)send({type:'BLOCK_MOVE',sectionId:dragSection,blockId:draggingBlock,beforeId:bid(b)});else send({type:'BLOCK_MOVE_TO',fromSectionId:dragSection,blockId:draggingBlock,toSectionId:sid(section),beforeId:bid(b)});}
    else if(dragging){var before=section&&sid(section);if(before&&before!==dragging){e.preventDefault();send({type:'SECTION_MOVE',sectionId:dragging,beforeId:before});}}
    dragging=null;draggingBlock=null;dragSection=null;},true);
  document.addEventListener('dragend',function(){dragging=null;draggingBlock=null;dragSection=null;place(hover,null);},true);
  var textPress=[];
  document.addEventListener('pointerdown',function(e){if(mode!=='edit'||closest(e.target,'[data-studio-overlay]'))return;if(!textAtPoint(e))return;
    textPress=[closest(e.target,BLK),closest(e.target,SEC)].filter(Boolean);textPress.forEach(function(n){n.draggable=false;});},true);
  function endTextPress(){if(!textPress.length)return;var list=textPress;textPress=[];setTimeout(function(){list.forEach(function(n){n.draggable=mode==='edit';});},0);}
  document.addEventListener('pointerup',endTextPress,true);document.addEventListener('pointercancel',endTextPress,true);
  // "+ Add section" between two sections: pointing near the line where one ends and the next starts shows a pill there.
  var gapBtn=document.createElement('button');gapBtn.type='button';gapBtn.setAttribute('data-studio-overlay','');gapBtn.setAttribute('data-studio-gap-add','');
  gapBtn.innerHTML='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add here</span>';
  gapBtn.setAttribute('aria-label','Add a section here');
  gapBtn.style.cssText='position:fixed;z-index:99998;display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 14px;border:0;border-radius:999px;background:#1f1e1b;color:#fff;font:600 12px/1 Inter,ui-sans-serif,system-ui,sans-serif;box-shadow:0 0 0 3px rgba(255,255,255,.9),0 6px 16px rgba(31,30,27,.25);cursor:pointer;transform:translate(-50%,-50%);display:none;';
  var gapLine=document.createElement('div');gapLine.setAttribute('data-studio-overlay','');gapLine.style.cssText='display:none;position:fixed;z-index:99997;height:0;border-top:2px solid #1f1e1b;box-shadow:0 0 0 1px rgba(255,255,255,.8);pointer-events:none;';
  document.body.appendChild(gapLine);document.body.appendChild(gapBtn);var gapAt=null,gapHide=null;
  function hideGap(){gapBtn.style.display='none';gapLine.style.display='none';gapAt=null;}
  gapBtn.addEventListener('mouseenter',function(){clearTimeout(gapHide);});gapBtn.addEventListener('mouseleave',function(){gapHide=setTimeout(hideGap,250);});
  gapBtn.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(gapAt)send({type:'INSERT_AT',sectionId:gapAt.id,position:gapAt.position});hideGap();});
  var gapPt=null,gapRaf=0;
  function gapCheck(target,cy){if(mode!=='edit'||editing||spacingSession||dragging||draggingBlock){if(gapBtn.style.display!=='none')hideGap();return;}if(closest(target,'[data-studio-overlay]'))return;
    var sec=closest(target,SEC);while(sec&&sec.parentElement&&closest(sec.parentElement,SEC))sec=closest(sec.parentElement,SEC);
    if(!sec){if(gapBtn.style.display!=='none'){clearTimeout(gapHide);gapHide=setTimeout(hideGap,250);}return;}
    var r=sec.getBoundingClientRect(),edge=Math.min(18,r.height/4),near=cy-r.top<edge?'before':r.bottom-cy<edge?'after':null;
    if(!near){if(gapBtn.style.display!=='none'){clearTimeout(gapHide);gapHide=setTimeout(hideGap,250);}return;}
    clearTimeout(gapHide);var y=near==='before'?r.top:r.bottom,id=sid(sec);if(gapAt&&gapAt.id===id&&gapAt.position===near&&gapBtn.style.display!=='none')return;
    gapAt={id:id,position:near};gapLine.style.left=Math.max(0,r.left)+'px';gapLine.style.width=Math.min(innerWidth,r.width)+'px';gapLine.style.top=(y-1)+'px';gapLine.style.display='block';
    gapBtn.style.left=(Math.max(0,r.left)+Math.min(innerWidth,r.width)/2)+'px';gapBtn.style.top=Math.max(18,Math.min(innerHeight-18,y))+'px';gapBtn.style.display='inline-flex';}
  document.addEventListener('mousemove',function(e){gapPt={x:e.clientX,y:e.clientY};gapCheck(e.target,e.clientY);},true);
  document.addEventListener('mouseout',function(e){if(!e.relatedTarget)gapPt=null;});
  // Only the page's own scroll moves the line (sliders and tickers inside a section don't); it then follows the still pointer.
  window.addEventListener('scroll',function(e){if(!(e.target===document||e.target===document.documentElement||e.target===document.scrollingElement))return;hideGap();cancelAnimationFrame(gapRaf);gapRaf=requestAnimationFrame(function(){if(!gapPt||!document.elementFromPoint)return;var t=document.elementFromPoint(gapPt.x,gapPt.y);if(t)gapCheck(t,gapPt.y);});},true);
  var linkTold=false;
  document.addEventListener('click',function(e){var link=closest(e.target,'a[href]');
    if(mode==='browse'){if(link){var url=new URL(link.href,location.href);if(url.origin===O){url.searchParams.set('preview','true');link.href=url.href;}else{link.target='_blank';link.rel='noopener noreferrer';}}return;}
    if(closest(e.target,'[contenteditable]')){e.stopPropagation();return;}
    if(!editing&&closest(e.target,'[data-dot]')){e.preventDefault();e.stopImmediatePropagation();return;}
    if(editing&&editingNode&&e.detail===0&&e.target.contains&&e.target.contains(editingNode)){e.preventDefault();e.stopPropagation();return;}
    if(closest(e.target,'[data-studio-overlay]'))return;
    var section=closest(e.target,SEC),textTarget=textAtPoint(e),types=textTarget&&textTarget.editable;
    if(link&&!linkTold&&!types&&!sampleAt(e.target,productAt(e.target))&&!serviceSample(e.target).sampleService){linkTold=true;send({type:'LINK_BLOCKED'});}
    // One click on words types in them, where the click landed. Their part is picked too, so its settings are at hand.
    if(types){e.preventDefault();e.stopPropagation();
      if(section){selected=sid(section);selectedKey=null;pickedEl=null;block=bid(closest(e.target,BLK));send({type:'SECTION_SELECT',instanceId:selected,blockId:block,field:textTarget.kind==='section'?textTarget.key:null,typing:true});}
      else{var region=closest(e.target,NODE);if(region){selected=null;block=null;selectedKey=nodeKey(region);pickedEl=region;send(Object.assign(elementInfo(region,'STUDIO_ELEMENT'),{typing:true,said:saidAt(e.target)}));}}
      startTextEdit(textTarget,{x:e.clientX,y:e.clientY});return;}
    if(!section){var t=closest(e.target,NODE);if(!t)return;e.preventDefault();e.stopPropagation();
      selected=null;block=null;selectedKey=nodeKey(t);pickedEl=t;draw();send(Object.assign(elementInfo(t,'STUDIO_ELEMENT'),{product:productAt(e.target),sampleAt:sampleAt(e.target,productAt(e.target)),said:saidAt(e.target)},serviceSample(e.target)));
      return;}e.preventDefault();e.stopPropagation();selected=sid(section);selectedKey=null;pickedEl=null;block=bid(closest(e.target,BLK));draw();send(Object.assign({type:'SECTION_SELECT',instanceId:selected,blockId:block,product:productAt(e.target),sampleAt:sampleAt(e.target,productAt(e.target))},serviceSample(e.target)));
  },true);
  // A right click opens Studio's own menu for that spot. Words being typed in keep the browser's (spelling, paste), and so does a
  // finger held on the page.
  var menuWords=null;
  document.addEventListener('contextmenu',function(e){
    if(mode!=='edit'||e.pointerType==='touch'||closest(e.target,'[contenteditable]'))return;
    if(closest(e.target,'[data-studio-overlay]')){e.preventDefault();return;}
    var section=closest(e.target,SEC),region=section?null:closest(e.target,NODE);if(!section&&!region)return;
    e.preventDefault();e.stopPropagation();if(editing)editing();hideGap();
    var words=textAtPoint(e),photo=section?photoAt(e.clientX,e.clientY,e.target):null;menuWords=words&&words.editable?words:null;
    if(section){selected=sid(section);selectedKey=null;pickedEl=null;block=bid(closest(e.target,BLK));draw();send({type:'SECTION_SELECT',instanceId:selected,blockId:block,typing:true});}
    else{selected=null;block=null;selectedKey=nodeKey(region);pickedEl=region;draw();send(Object.assign(elementInfo(region,'STUDIO_ELEMENT'),{typing:true}));}
    var meta=section?canvasMeta():null;
    send({type:'CONTEXT_MENU',x:e.clientX,y:e.clientY,sectionId:selected,blockId:block,name:meta&&meta.name||'',actions:meta&&meta.actions||null,words:!!menuWords,product:productAt(e.target),photo:photo?{sectionId:photo.item.sectionId,blockId:photo.item.blockId,key:photo.item.key}:null});
  },true);
  // Page structure: every section and built-in region in document order, so Studio can list
  // the real page (header, page content, footer, pop-overs) and point at any part of it.
  var NODE=SEC+',[data-studio-target],[data-store-region]',scanTimer=null,hoverKey=null;
  function nodeKey(n){var s=sid(n);if(s)return 's:'+s;var r=n.getAttribute('data-store-region');if(r)return 'r:'+r;return 't:'+(n.getAttribute('data-studio-target')||'')+'|'+(n.getAttribute('data-studio-label')||'');}
  function zoneOf(n){if(closest(n,'[role=dialog],dialog,[aria-modal=true]'))return 'overlay';if(closest(n,'header'))return 'header';if(closest(n,'footer'))return 'footer';return 'main';}
  function shown(n){try{var cs=getComputedStyle(n);if(cs.display==='none'||cs.visibility==='hidden')return false;}catch(err){return true;}var r=n.getBoundingClientRect();return r.width>0||r.height>0;}
  function scanStructure(){var seen={},out=[];Array.from(document.querySelectorAll(NODE)).forEach(function(n){if(closest(n,'[data-studio-overlay]'))return;var k=nodeKey(n);
    if(seen[k]){seen[k].count++;if(seen[k].hidden&&shown(n))seen[k].hidden=false;return;}
    var p=n.parentElement&&closest(n.parentElement,NODE);
    var item={key:k,label:n.getAttribute('data-studio-label')||'',target:n.getAttribute('data-studio-target')||'',region:n.getAttribute('data-store-region')||'',section:sid(n)||'',block:sid(n)?'':bid(closest(n,BLK))||'',parent:p?nodeKey(p):'',zone:zoneOf(n),hidden:!shown(n),count:1};
    seen[k]=item;out.push(item);});
    send({type:'STRUCTURE',nodes:out.slice(0,800),href:location.pathname+location.search});}
  function scheduleScan(){clearTimeout(scanTimer);scanTimer=setTimeout(scanStructure,300);}
  function findNode(key){var all=Array.from(document.querySelectorAll(NODE)).filter(function(n){return nodeKey(n)===key;});return all.find(shown)||all[0]||null;}
  function nodeLabel(n){return n.getAttribute('data-studio-label')||sid(n)&&nameOf(null,n)||'Section';}
  // A part taller than the screen shows from its top, clear of a header that stays put; anything else sits in the middle.
  // A header that stays put is always in sight, so it shows as it opens the page: with its photo under it, at its full height.
  function reveal(n){var r=n.getBoundingClientRect(),h=document.querySelector('header'),bar=h&&/sticky|fixed/.test(getComputedStyle(h).position)?h.getBoundingClientRect().height:0;
    if(bar&&h.contains(n))window.scrollTo({top:0,behavior:'smooth'});else if(r.height>innerHeight-bar-120)window.scrollTo({top:Math.max(0,r.top+window.scrollY-bar-24),behavior:'smooth'});else n.scrollIntoView({behavior:'smooth',block:'center'});}
  function elementInfo(n,type){return {type:type,key:nodeKey(n),label:n.getAttribute('data-studio-label')||'',target:n.getAttribute('data-studio-target')||'',region:n.getAttribute('data-store-region')||'',text:wordsOf(n).slice(0,2000)};}
  // The words of a part, one line for each piece of text: "Format" beside "Paperback" is not "FormatPaperback", and a label is told from a sentence.
  function wordsOf(n){var w=document.createTreeWalker(n,4),out=[];while(w.nextNode()){if(/^(STYLE|SCRIPT)$/.test(w.currentNode.parentNode.nodeName))continue;var t=w.currentNode.nodeValue.replace(/\s+/g,' ').trim();if(t)out.push(t);}return out.join('\n');}
  window.addEventListener('message',function(e){if(e.origin!==O||e.source!==parent||!e.data)return;var d=e.data;
    if(d.type==='SCAN_STRUCTURE')scanStructure();
    if(d.type==='TYPE_HERE')typeHere(d,30);
    if(d.type==='MENU_WORDS'&&menuWords){var spot=menuWords;menuWords=null;if(!document.contains(spot.node)&&spot.kind==='section')typeHere({sectionId:spot.sectionId,blockId:spot.blockId,key:spot.key},10);else startTextEdit(spot);}
    if(d.type==='HOVER_NODE'){var h=typeof d.key==='string'?findNode(d.key):null;place(hover,h,h?nodeLabel(h):'');}
    if(d.type==='HIGHLIGHT_NODE'&&typeof d.key==='string'){var n=findNode(d.key);if(!n)return;reveal(n);setTimeout(function(){place(hover,n,nodeLabel(n));},400);}
    if(d.type==='OPEN_OVERLAY'&&(d.overlay==='cart'||d.overlay==='search'||d.overlay==='popup'||d.overlay==='cookie'||d.overlay==='soon'||d.overlay==='menu'||d.overlay==='close')){window.__studioOpenOverlay=d.overlay;window.dispatchEvent(new CustomEvent('fm:studio-open-overlay',{detail:{overlay:d.overlay}}));scheduleScan();}
    if(d.type==='SELECT_NODE'){place(hover,null);selectedKey=typeof d.key==='string'?d.key:null;if(selectedKey){selected=null;block=null;}draw();var sn=selectedKey&&findNode(selectedKey);if(sn){if(d.scroll)reveal(sn);send(elementInfo(sn,'ELEMENT_INFO'));}}
  });
  // Make it yours: Studio points at words (the shop's name, a part's heading) and the owner is typing in them. The page
  // may still be on its way, so it is looked for a few times.
  function typeHere(d,tries){var scope=d.sectionId?Array.from(document.querySelectorAll(SEC)).find(function(n){return sid(n)===d.sectionId;}):document.querySelector('header');
    if(scope&&d.blockId)scope=Array.from(scope.querySelectorAll(BLK)).find(function(n){return bid(n)===d.blockId;});
    var n=scope&&Array.from(scope.querySelectorAll(d.sectionId?'[data-theme-field="'+String(d.key||'').replace(/[^\w-]/g,'')+'"]':['wordmarkName','logoText','catalogMastheadText','wordmarkPrimary'].map(function(k){return '[data-studio-style-text="'+k+'"]';}).join(','))).find(shown),target=n&&resolveTextTarget(n);
    if(!target||!target.editable){if(tries>0)setTimeout(function(){typeHere(d,tries-1);},150);else send({type:'TYPE_HERE_MISSED',sectionId:d.sectionId||null});return;}
    if(editingNode===target.node){send({type:'TYPE_HERE_DONE'});return;}
    n.scrollIntoView({block:'center'});var r=n.getBoundingClientRect();
    n.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,view:window,clientX:r.left+Math.min(r.width/2,40),clientY:r.top+r.height/2}));
    if(editingNode){editingNode.focus();window.getSelection().selectAllChildren(editingNode);}
    send({type:'TYPE_HERE_DONE'});}
  document.addEventListener('mouseover',function(e){if(mode!=='edit'||closest(e.target,'[data-studio-overlay]'))return;var n=closest(e.target,NODE),k=n?nodeKey(n):null;if(k!==hoverKey){hoverKey=k;send({type:'NODE_HOVER',key:k});}},true);
  document.documentElement.addEventListener('mouseleave',function(){if(hoverKey){hoverKey=null;send({type:'NODE_HOVER',key:null});}});
${CANVAS_TOOLS_SOURCE}
${GRID_ARRANGE_SOURCE}
${PHOTO_TOOLS_SOURCE}
${TEXT_TOOLS_SOURCE}
  function norm(t){return String(t||'').replace(/\s+/g,' ').trim().toLowerCase();}
  // The shop has thousands of wordings: each is tidied once, not again for every word the pointer passes over.
  var tidy=new WeakMap();
  function reads(item,words){var own=tidy.get(item);if(own===undefined){own=norm(item.text);tidy.set(item,own);}return own===words;}
  // Resolve only schema-backed fields. Plain text never flattens a formatted field or a composite label.
  // A tap that lands between the parts of a two-part heading (the gap above an accent line) picks the nearest part.
  function textAtPoint(e){var t=resolveTextTarget(e.target);if(t)return t;var n=e.target;
    if(!n||!n.querySelectorAll||closest(n,'a,button,input')||!('clientY' in e))return null;var best=null,gap=25;
    Array.from(n.querySelectorAll('[data-theme-field]')).slice(0,6).forEach(function(f){var r=f.getBoundingClientRect();if(!r.width)return;
      var dy=e.clientY<r.top?r.top-e.clientY:e.clientY>r.bottom?e.clientY-r.bottom:0,dx=e.clientX<r.left?r.left-e.clientX:e.clientX>r.right?e.clientX-r.right:0,d=Math.max(dx,dy);if(d<gap){gap=d;best=f;}});
    return best?resolveTextTarget(best):null;}
  function resolveTextTarget(node){
    var copyNode=closest(node,'[data-studio-copy]'),styleNode=closest(node,'[data-studio-style-text]');
    if(copyNode){var c=copyMap.find(function(x){return x.key===copyNode.getAttribute('data-studio-copy');});if(c)return Object.assign({},c,{node:copyNode,kind:'copy'});}
    if(styleNode){var st=styleTextMap.find(function(x){return x.key===styleNode.getAttribute('data-studio-style-text');});if(st)return Object.assign({},st,{node:styleNode,kind:'style',text:styleNode.getAttribute('data-studio-edit-value')||styleNode.textContent||''});}
    var section=closest(node,SEC),blockId=bid(closest(node,BLK)),field=closest(node,'[data-theme-field]');
    if(section){
      var key=field&&field.getAttribute('data-theme-field');
      var explicit=key&&editMap.find(function(x){return x.sectionId===sid(section)&&x.blockId===blockId&&x.key===key;});
      if(explicit)return Object.assign({},explicit,{node:field,kind:'section'});
      if(field)return null;
      for(var m=node,depth=0;m&&m!==section&&depth<4;m=m.parentElement,depth++){
        if(m.querySelector&&m.querySelector('a,button,input,svg'))continue;
        var said=norm(m.textContent),hits=editMap.filter(function(x){return x.sectionId===sid(section)&&x.blockId===blockId&&x.editable&&x.text&&reads(x,said);});
        if(hits.length===1)return Object.assign({},hits[0],{node:m,kind:'section'});
      }
      return null;
    }
    for(var n=node,level=0;n&&n!==document.body&&level<4;n=n.parentElement,level++){
      if(!n.textContent||n.querySelector&&n.querySelector('a,button,input,svg'))continue;
      var region=closest(n,TGT),targets=region&&(region.getAttribute('data-studio-target')||''),group=targets&&targets.split('|').find(function(t){return t.indexOf('copy:')===0;});
      var words=norm(n.textContent),candidates=copyMap.filter(function(c){return c.editable&&c.text&&reads(c,words)&&(!group||c.group===group.slice(5));});
      if(candidates.length===1)return Object.assign({},candidates[0],{node:n,kind:'copy'});
    }
    return null;
  }
  function refreshTextHints(){Array.from(document.querySelectorAll('[data-theme-field],[data-studio-copy],[data-studio-style-text],[data-studio-text-editable]')).forEach(function(n){
    var t=resolveTextTarget(n);if(!t)return;
    if(!textAttrs.has(n))textAttrs.set(n,{tabindex:n.getAttribute('tabindex'),title:n.getAttribute('title')});
    var attrs=textAttrs.get(n);
    if(mode==='browse'){
      n.removeAttribute('data-studio-text-editable');
      ['tabindex','title'].forEach(function(key){if(attrs[key]===null)n.removeAttribute(key);else n.setAttribute(key,attrs[key]);});return;
    }
    n.setAttribute('data-studio-text-editable',t.editable?'true':'false');n.setAttribute('tabindex','0');
    n.setAttribute('title',t.editable?'Click to type':'Formatted text: press Enter to open its settings');
  });}
  // Words found by their text (no field marker) get the same "you can type here" hint once the pointer is on them.
  document.addEventListener('mouseover',function(e){if(mode!=='edit'||editing||closest(e.target,'[data-studio-overlay]')||closest(e.target,'[data-studio-text-editable]'))return;
    var t=resolveTextTarget(e.target);if(!t||!t.node||!t.editable||t.node.hasAttribute('data-studio-text-editable'))return;var n=t.node;
    if(!textAttrs.has(n))textAttrs.set(n,{tabindex:n.getAttribute('tabindex'),title:n.getAttribute('title')});
    n.setAttribute('data-studio-text-editable','true');n.setAttribute('tabindex','0');n.setAttribute('title','Click to type');},true);
  document.addEventListener('dblclick',function(e){if(mode!=='edit'||closest(e.target,'[data-studio-overlay]'))return;var target=textAtPoint(e);if(!target||target.editable)return;e.preventDefault();e.stopPropagation();startTextEdit(target);},true);
  document.addEventListener('keydown',function(e){if(mode!=='edit'||editing||e.key!=='Enter'||closest(e.target,'input,textarea,select,[data-studio-overlay]'))return;var target=resolveTextTarget(e.target);if(target){e.preventDefault();startTextEdit(target);}},true);
  var style=document.createElement('style');style.textContent='html[data-studio-mode="edit"] [data-studio-text-editable="true"]:is(:hover,:focus){outline:1.5px dashed #1f1e1b;outline-offset:3px;border-radius:2px;cursor:text}html[data-studio-mode="edit"] .animate-marquee:has([contenteditable]){animation-play-state:paused!important}html[data-studio-mode="edit"] [contenteditable]{outline:2px solid #1f1e1b;outline-offset:3px;cursor:text}html[data-studio-mode="edit"] [data-studio-sample="photo-still"]{position:relative}html[data-studio-mode="edit"] [data-studio-sample]::after{content:"Sample";position:absolute;left:12px;bottom:12px;z-index:3;pointer-events:none;background:#fff;color:#1f1e1b;border-radius:999px;padding:7px 11px;font:600 12px/1 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-transform:none;box-shadow:0 1px 4px rgba(31,30,27,.18)}html[data-studio-mode="edit"] [data-studio-sample="name"]::after{position:static;display:inline-block;margin-left:12px;vertical-align:middle}html[data-studio-samples="line"] [data-studio-sample]:not([data-studio-sample-line])::after{content:none}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-sample-line]::after{content:"Samples. Click one to put yours there.";max-width:calc(100% - 24px);box-sizing:border-box;background:#f1efe9;color:#1f1e1b;border-radius:18px;padding:10px 14px;font:500 14px/1.2 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:left;text-shadow:none;pointer-events:none;box-shadow:none}html[data-studio-samples="line"][data-studio-mode="edit"] :is(h1,h2,p)[data-studio-sample-line]::after{display:inline-block;width:max-content;max-width:100%;margin-left:16px;vertical-align:middle;white-space:normal}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card] *{visibility:hidden}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card="filled"]{background:#a9e8c6!important}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card] [data-studio-sample]{visibility:visible}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card] [data-studio-sample]::before{content:var(--studio-first-title);position:absolute;inset:0;z-index:3;box-sizing:border-box;border-radius:var(--studio-first-shape,inherit);padding:26px 8px 0;background:#a9e8c6 url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'56\' height=\'56\'%3E%3Ccircle cx=\'28\' cy=\'28\' r=\'28\' fill=\'%231f1e1b\'/%3E%3Cpath d=\'M28 18v20M18 28h20\' stroke=\'white\' stroke-width=\'2.5\' stroke-linecap=\'round\'/%3E%3C/svg%3E") no-repeat 50% calc(50% - 38px);color:#1f1e1b;font:600 17px/1.25 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:center;pointer-events:none;display:flex;align-items:center;justify-content:center}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card] [data-studio-sample]::after{content:var(--studio-first-note);position:absolute;inset:auto 0 auto 0;top:calc(50% + 32px);z-index:4;box-sizing:border-box;width:auto;max-width:none;padding:0 14px;background:none;box-shadow:none;border-radius:0;color:#1f1e1b;font:500 14px/1.35 Inter,ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:center;pointer-events:none}@media(max-width:640px){html[data-studio-samples="line"][data-studio-mode="edit"] :is(h1,h2,p)[data-studio-sample-line]::after{display:block;margin:10px 0 2px}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card] [data-studio-sample]::before{font-size:15px}html[data-studio-samples="line"][data-studio-mode="edit"] [data-studio-first-card] [data-studio-sample]::after{font-size:13px}}html[data-studio-mode="edit"] [data-fm-section],html[data-studio-mode="edit"] [data-fm-block]{cursor:grab}html[data-studio-mode="edit"] [data-studio-sample]~.absolute.inset-0,html[data-studio-mode="edit"] [data-studio-sample]~* .fm-card-quickadd-round{display:none}';document.head.appendChild(style);Array.from(document.querySelectorAll(SEC+','+BLK)).forEach(function(n){n.draggable=true;});document.documentElement.dataset.studioMode=mode;route();
})();`;
