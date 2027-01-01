// Runs inside previewBridge's same-origin closure; mutations commit once to the parent draft.
export const CANVAS_TOOLS_SOURCE = String.raw`
  function addFormatting(toolbar,field){
    var savedRange=null;
    function remember(){var sel=window.getSelection();if(sel.rangeCount&&field.contains(sel.anchorNode)&&field.contains(sel.focusNode))savedRange=sel.getRangeAt(0).cloneRange();}
    document.addEventListener('selectionchange',remember);
    function restore(){field.focus();if(savedRange){var sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedRange);}}
    function command(name,value){restore();document.execCommand(name,false,value||null);remember();}
    // Bold and Italic for the words picked; everything else behind More, so the bar stays small.
    var rest=document.createElement('span');rest.hidden=true;rest.style.cssText='display:none;align-items:center;gap:4px;';
    [['Bold','bold','<b style="font-weight:800">B</b>'],['Italic','italic','<i style="font-family:Georgia,serif">I</i>'],['Underline','underline'],['Align left','justifyLeft'],['Align center','justifyCenter'],['Align right','justifyRight'],['Clear formatting','removeFormat']].forEach(function(item){var b=toolButton(item[0],function(){command(item[1]);},false,item[2]?'edit':null,item[2]?'':undefined);if(item[2])b.innerHTML=item[2];b.onmousedown=function(e){e.preventDefault();remember();};(item[2]?toolbar:rest).appendChild(b);});
    var heading=document.createElement('select');heading.setAttribute('aria-label','Text style');heading.style.cssText='min-height:40px;padding:0 8px;background:#fff;color:#1f1e1b;border:1px solid rgba(31,30,27,.2);border-radius:999px;font:inherit;';
    [['p','Paragraph'],['h2','Heading 2'],['h3','Heading 3']].forEach(function(item){var option=document.createElement('option');option.value=item[0];option.textContent=item[1];heading.appendChild(option);});heading.onmousedown=remember;heading.onchange=function(){command('formatBlock',heading.value);};rest.appendChild(heading);
    var linkBox=document.createElement('span');linkBox.hidden=true;var input=document.createElement('input');input.type='url';input.placeholder='https://… or /page/…';input.setAttribute('aria-label','Link address');input.style.cssText='min-height:40px;max-width:180px;padding:0 12px;color:#1f1e1b;background:#fff;border:1px solid rgba(31,30,27,.2);border-radius:999px;font:inherit;';linkBox.appendChild(input);
    var error=document.createElement('span');error.setAttribute('role','status');
    var apply=toolButton('Apply link',function(){var url=input.value.trim();if(/^\/\/[^\/\s]/.test(url))url='https:'+url;else if(/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([\/?#]\S*)?$/i.test(url)&&!/\.(html?|php|aspx?)$/i.test(url))url='https://'+url;input.value=url;if(!url||/[\u0000-\u0020\u007f]/.test(url)||!(/^(https?:|mailto:|tel:)/i.test(url)||/^(\/|#|\?|\.\.?\/)/.test(url)&&!url.startsWith('//')||!/[:\\]/.test(url))){error.textContent='Enter a web, email or relative link.';return;}command('createLink',url);linkBox.hidden=true;error.textContent='';});linkBox.appendChild(apply);linkBox.appendChild(error);
    var link=toolButton('Link',function(){remember();linkBox.hidden=!linkBox.hidden;if(!linkBox.hidden)input.focus();placeTextBar();},false,'link');link.onmousedown=function(e){e.preventDefault();remember();};toolbar.appendChild(link);toolbar.appendChild(linkBox);
    var unlink=toolButton('Remove link',function(){command('unlink');});unlink.onmousedown=function(e){e.preventDefault();remember();};rest.appendChild(unlink);
    var more=toolButton('More formatting',function(){rest.hidden=!rest.hidden;rest.style.display=rest.hidden?'none':'inline-flex';toolbar.style.flexWrap=rest.hidden||innerWidth<600?'nowrap':'wrap';more.setAttribute('aria-expanded',String(!rest.hidden));placeTextBar();},false,'more','');more.setAttribute('aria-expanded','false');more.onmousedown=function(e){e.preventDefault();remember();};toolbar.appendChild(more);toolbar.appendChild(rest);
    function paste(e){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));}
    field.addEventListener('paste',paste);
    return function(){document.removeEventListener('selectionchange',remember);field.removeEventListener('paste',paste);};
  }
  var canvasMap=[],canvasDevice='desktop',fadeBar=function(bar){if(!bar||!bar.style)return;var more=bar.scrollLeft+bar.clientWidth<bar.scrollWidth-2,m=more?'linear-gradient(to right,#000 80%,transparent)':'none';bar.style.setProperty('mask-image',m);bar.style.setProperty('-webkit-mask-image',m);bar.title=more?'Swipe for more tools':'';},canvasBar=null,addPills=[],spacingOverlay=null,spacingOpen=false,spacingSession=null;
  function canvasMeta(){return canvasMap.find(function(x){return x.sectionId===selected&&x.blockId===block;});}
  // Colophon look for everything Studio draws on the page (Phase 1 of the Studio plan, 2 December 2026): white rounded
  // bars with a soft shadow, pill buttons, ink for the main action, line icons. Inline styles: the page has its own CSS.
  var INK='#1f1e1b',HOVER='#f1efe9',UI='font:600 14px/1.2 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;',spacingFor=null;
  var ICONS={more:'M4.4 12a.8 .8 0 1 0 1.6 0a.8 .8 0 1 0-1.6 0M11.2 12a.8 .8 0 1 0 1.6 0a.8 .8 0 1 0-1.6 0M18 12a.8 .8 0 1 0 1.6 0a.8 .8 0 1 0-1.6 0',edit:'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',up:'M12 19V5M6 11l6-6 6 6',down:'M12 5v14M6 13l6 6 6-6',copy:'M8 8h11v11H8zM5 16V5h11',hide:'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.7M6.1 6.1C3.6 7.8 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4-.9',trash:'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',plus:'M12 5v14M5 12h14'};
  function icon(name){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><path d="'+ICONS[name]+'"/></svg>';}
  function toolButton(label,fn,disabled,iconName,text){var b=document.createElement('button');b.type='button';b.disabled=!!disabled;b.setAttribute('aria-label',label);
    if(iconName){b.innerHTML=icon(iconName);if(text!==''){var words=document.createElement('span');words.textContent=text==null?label:text;b.appendChild(words);}b.title=label;}else b.textContent=label;
    b.style.cssText='flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;min-height:40px;min-width:40px;padding:0 '+(iconName&&text===''?'10':'14')+'px;background:'+(iconName?'transparent':'#fff')+';color:'+INK+';border:'+(iconName?'0':'1px solid rgba(31,30,27,.18)')+';border-radius:999px;'+UI+'cursor:pointer;'+(disabled?'opacity:.35;cursor:default;':'');
    if(iconName&&!disabled){b.onmouseenter=function(){if(!b.dataset.primary)b.style.background=HOVER;};b.onmouseleave=function(){if(!b.dataset.primary)b.style.background='transparent';};}
    b.onclick=function(e){e.preventDefault();e.stopPropagation();fn();};return b;}
  function primary(b){b.dataset.primary='1';b.style.background=INK;b.style.color='#fff';return b;}
  function divider(){var d=document.createElement('span');d.setAttribute('aria-hidden','true');d.style.cssText='flex-shrink:0;width:1px;align-self:stretch;margin:8px 4px;background:rgba(31,30,27,.14);';return d;}
  // The page may be shown smaller than life to fit the screen. Studio's own bars are not part of it: they stay full size.
  function lifeSize(){try{var f=window.frameElement,s=f?f.getBoundingClientRect().width/innerWidth:1;return s>0&&s<1?Math.min(2.5,1/s):1;}catch(err){return 1;}}
  function fitBar(n){var k=lifeSize();if(k<1.02)return n;n.style.transformOrigin='0 0';n.style.transform='scale('+k+')';n.style.maxWidth='calc((100vw - 16px)/'+k+')';if(innerWidth<600&&n.style.width)n.style.width=n.style.maxWidth;return n;}
  function overlay(role,label){var n=document.createElement('div');n.setAttribute('data-studio-overlay','');n.setAttribute('role',role);n.setAttribute('aria-label',label);document.body.appendChild(n);return n;}
  function drawCanvasTools(){
    var focusedKey=document.activeElement&&document.activeElement.getAttribute('data-spacing-key');
    if(canvasBar)canvasBar.remove();canvasBar=null;addPills.forEach(function(pill){pill.remove();});addPills=[];
    if(spacingOverlay&&!spacingSession){spacingOverlay.remove();spacingOverlay=null;}
    var node=selectedNode(),meta=canvasMeta();if(mode!=='edit'||!selected||block==='__studio-block-candidate'||!node||editing||spacingSession)return;
    if(spacingOpen&&spacingFor!==selected)spacingOpen=false;spacingFor=selected;
    // A part just added is on the page a moment before Studio says what it can do: wait, so its bar never shows half its buttons.
    if(!meta&&innerWidth>=600)return;
    // On a phone the settings slide up under the page, which is then short: the words being changed stay in sight, not under a bar.
    if(innerWidth<600&&innerHeight<440)return;
    // Off screen (picked in the list, the page still gliding there): the bar would sit on another part. Scrolling draws it again.
    var seen=rectOf(node);if(innerWidth>=600&&(seen.bottom<40||seen.top>innerHeight-40)&&!spacingOpen)return;
    canvasBar=overlay('toolbar',block?'Selected block actions':'Selected section actions');
    canvasBar.style.cssText='position:fixed;z-index:100000;display:flex;flex-wrap:wrap;align-items:center;gap:2px;max-width:calc(100vw - 16px);padding:4px;background:#fff;color:'+INK+';border-radius:16px;box-shadow:0 0 0 1px rgba(31,30,27,.12),0 10px 28px rgba(31,30,27,.18);'+UI;
    // Phone-width previews dock the bar at the bottom: one row that scrolls sideways, so it covers as little of the page as possible.
    if(innerWidth<600){canvasBar.style.flexWrap='nowrap';canvasBar.style.overflowX='auto';canvasBar.style.width='calc(100vw - 16px)';var bar=canvasBar;bar.addEventListener('scroll',function(){fadeBar(bar);},{passive:true});}
    fitBar(canvasBar);
    var above=!block&&meta&&meta.above;
    var action=function(name){send({type:'CONTEXT_ACTION',sectionId:selected,blockId:block,action:name});},phone=innerWidth<600;
    // A phone shows the settings over the page, so it needs a button for them; on a computer they are already open on the left.
    if(phone)canvasBar.appendChild(primary(toolButton('Edit',function(){if(block&&meta&&!meta.actions&&!meta.piece){var field=node.querySelector('[data-theme-field]'),target=resolveTextTarget(field);if(target&&target.editable){startTextEdit(target);return;}}send({type:'SECTION_SELECT',instanceId:selected,blockId:meta&&!meta.actions&&!meta.piece?null:block,open:true});},false,'edit')));
    // The part's name says what the bar is for; a click on it opens its settings when only words were picked.
    else if(meta&&meta.name){var nameButton=toolButton(meta.name,function(){send({type:'SECTION_SELECT',instanceId:selected,blockId:block,open:true});});nameButton.style.border='0';nameButton.style.fontWeight='700';nameButton.setAttribute('data-studio-part-name','');nameButton.title='Open its settings';canvasBar.appendChild(nameButton);}
    if(meta&&meta.actions){if(canvasBar.childElementCount)canvasBar.appendChild(divider());
      var locked=meta.actions.locked||[],rest=[['Duplicate','copy'],['Hide','hide'],['Delete','trash']].filter(function(x){return locked.indexOf(x[0].toLowerCase())<0;});
      if(locked.indexOf('move')<0){canvasBar.appendChild(toolButton('Move up',function(){action('up');},!meta.actions.up,'up',''));canvasBar.appendChild(toolButton('Move down',function(){action('down');},!meta.actions.down,'down',''));if(rest.length)canvasBar.appendChild(divider());}
      rest.forEach(function(x){canvasBar.appendChild(toolButton(x[0],function(){action(x[0].toLowerCase());},false,x[1],''));});}
    // The same menu a right click opens, for whoever doesn't think of one.
    if(!phone&&meta&&meta.actions){if(locked.indexOf('move')<0||rest.length)canvasBar.appendChild(divider());var more=toolButton('More',function(){var b=more.getBoundingClientRect();send({type:'CONTEXT_MENU',x:b.left,y:b.bottom+8,sectionId:selected,blockId:block,name:meta.name||'',actions:meta.actions,words:false,photo:null});},false,'more','');more.title='More for this part (or right click it)';more.setAttribute('aria-haspopup','menu');canvasBar.appendChild(more);}
    var insert=function(position){return function(){send({type:'INSERT_AT',sectionId:selected,position:position});};};
    if(!block&&phone){if(canvasBar.childElementCount)canvasBar.appendChild(divider());if(above)canvasBar.appendChild(toolButton('Add a part above',insert('before'),false,'plus','Add above'));canvasBar.appendChild(toolButton('Add a part below',insert('after'),false,'plus','Add below'));}
    // On a computer "Add here" sits on the part's own edge, where the new part will go: under it, and over it too for the
    // shop's products, which can be a very long part.
    if(!block&&!phone)(above?['before','after']:['after']).forEach(function(position){
      var over=position==='before',pr=rectOf(node),edge=over?pr.top:pr.bottom;
      if(edge<20||edge>innerHeight-4)return;
      var pill=overlay('group','Add a part');pill.style.cssText='position:fixed;z-index:99999;';
      var add=primary(toolButton(over?'Add a part above':'Add a part below',insert(position),false,'plus','Add here'));add.style.padding='0 18px';add.style.boxShadow='0 6px 18px rgba(31,30,27,.22)';pill.appendChild(add);fitBar(pill);
      var pb=pill.getBoundingClientRect();
      pill.style.left=(Math.max(0,pr.left)+Math.min(innerWidth,pr.right)-pb.width)/2+'px';pill.style.top=Math.max(8,Math.min(edge-pb.height/2,innerHeight-pb.height-8))+'px';
      addPills.push(pill);});
    if(!canvasBar.childElementCount){canvasBar.remove();canvasBar=null;}
    else{
      // Inside the section's top right corner, clear of its words and any fixed header; a short section or a block gets it just above.
      var r=rectOf(node),bar=canvasBar.getBoundingClientRect(),inside=!block&&r.height>160,minTop=headerClear(r);
      canvasBar.style.left=Math.max(8,Math.min(r.right-bar.width-(inside?12:0),innerWidth-bar.width-8))+'px';
      canvasBar.style.top=(phone?innerHeight-bar.height-8:Math.max(minTop,Math.min(inside?r.top+12:r.top-bar.height-6,innerHeight-bar.height-8)))+'px';if(phone)fadeBar(canvasBar);
    }
    if(spacingOpen&&!block){drawSpacing(node,meta);if(focusedKey){var focus=spacingOverlay.querySelector('[data-spacing-key="'+focusedKey+'"]');if(focus)focus.focus({preventScroll:true});}}
  }
  // Settings › Spacing and size › Drag the spacing on the page.
  window.addEventListener('message',function(e){if(e.origin===O&&e.source===parent&&e.data&&e.data.type==='SPACING_HANDLES'){spacingOpen=e.data.on!==false;draw();}});
  function spacingTarget(node,key){if(key.indexOf('padding')===0)return node.querySelector('[data-studio-spacing]')||node;return node.querySelector('['+(key==='rowGap'?'data-studio-row-gap':'data-studio-gap')+'="'+key+'"]');}
  function spacingProperty(key,target){return key==='gridGap'?(target.getAttribute('data-studio-gap-property')||'column-gap'):key==='navGap'?'gap':key.replace(/([A-Z])/g,'-$1').toLowerCase();}
  function spacingValue(target,key){return parseFloat(getComputedStyle(target).getPropertyValue(spacingProperty(key,target)))||0;}
  function spacingCommit(key,value){send({type:'SPACING_COMMIT',sectionId:selected,key:key,device:canvasDevice,value:value});}
  function drawSpacing(node,meta){
    spacingOverlay=overlay('group','Visual spacing controls');spacingOverlay.style.cssText='position:fixed;inset:0;z-index:100002;pointer-events:none;';
    var keys=['paddingTop','paddingBottom','paddingLeft','paddingRight'].concat(meta?meta.gaps:[]);
    keys.forEach(function(key){var target=spacingTarget(node,key);if(!target)return;var value=spacingValue(target,key),r=target.getBoundingClientRect();
      var label=key.replace(/([A-Z])/g,' $1').replace(/^./,function(c){return c.toUpperCase();});var limits=meta&&meta.bounds[key]||{min:0,max:240};
      var handle=toolButton(label+' '+Math.round(value)+'px',function(){});handle.setAttribute('role','slider');handle.setAttribute('data-spacing-key',key);handle.setAttribute('aria-label',label+' · '+canvasDevice);handle.setAttribute('aria-valuemin',limits.min);handle.setAttribute('aria-valuemax',limits.max);handle.setAttribute('aria-valuenow',Math.round(value));handle.setAttribute('aria-valuetext',Math.round(value)+' pixels · '+canvasDevice);handle.title='Drag to adjust; arrow keys change 4px; Shift changes 1px; Escape cancels';
      handle.style.cssText+='position:absolute;pointer-events:auto;border:2px solid '+INK+';box-shadow:0 0 0 2px rgba(255,255,255,.9),0 6px 16px rgba(31,30,27,.18);touch-action:none;';
      var x=r.left+r.width/2,y=r.top+r.height/2;
      if(key==='paddingTop')y=r.top+value;else if(key==='paddingBottom')y=r.bottom-value;else if(key==='paddingLeft')x=r.left+value;else if(key==='paddingRight')x=r.right-value;
      handle.style.left=Math.max(4,Math.min(x-50,innerWidth-110))+'px';handle.style.top=Math.max(48,Math.min(y-16,innerHeight-40))+'px';
      var clamp=function(v){return Math.max(limits.min,Math.min(limits.max,v));};
      handle.onkeydown=function(e){if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','Escape'].indexOf(e.key)<0)return;e.preventDefault();e.stopPropagation();if(e.key==='Escape'){spacingOpen=false;draw();return;}var next=e.key==='Home'?limits.min:e.key==='End'?limits.max:clamp(value+(['ArrowUp','ArrowRight'].indexOf(e.key)>=0?1:-1)*(e.shiftKey?1:4));spacingCommit(key,next);};
      handle.onpointerdown=function(e){e.preventDefault();e.stopPropagation();if(spacingSession)return;try{window.focus();handle.focus({preventScroll:true});}catch(_){}
        var sectionId=selected,device=canvasDevice,original=target.getAttribute('style'),startX=e.screenX,startY=e.screenY,next=value;
        send({type:'TEXT_EDIT_START',label:label+' · '+device});
        var property=spacingProperty(key,target);
        function move(ev){var horizontal=key==='paddingLeft'||key==='paddingRight'||key==='gridGap'||key==='navGap';var delta=horizontal?ev.screenX-startX:ev.screenY-startY;if(key==='paddingBottom'||key==='paddingRight')delta=-delta;var step=ev.shiftKey?1:4;next=clamp(Math.round((value+delta)/step)*step);target.style.setProperty(property,next+'px','important');handle.textContent=label+' '+next+'px';handle.setAttribute('aria-valuenow',next);}
        function finish(cancel){if(!spacingSession)return;spacingSession=null;document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancelPointer);document.removeEventListener('keydown',escape,true);if(original===null)target.removeAttribute('style');else target.setAttribute('style',original);if(!cancel&&next!==value)send({type:'SPACING_COMMIT',sectionId:sectionId,key:key,device:device,value:next});send({type:'TEXT_EDIT_END',cancelled:!!cancel});draw();}
        function up(){finish(false);}function cancelPointer(){finish(true);}function escape(ev){if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();finish(true);}}
        spacingSession={finish:finish};document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',cancelPointer);document.addEventListener('keydown',escape,true);
        // Keep the drag's pointer even when it is released outside the preview frame; otherwise the session
        // (and Studio's "editing in the preview" pause on preview updates) would never end.
        try{handle.setPointerCapture(e.pointerId);}catch(_){}handle.addEventListener('lostpointercapture',up,{once:true});
      };
      spacingOverlay.appendChild(handle);
    });
    var reset=toolButton('Reset '+canvasDevice+' spacing',function(){send({type:'SPACING_RESET',sectionId:selected,device:canvasDevice});});reset.style.cssText+='position:absolute;top:8px;left:12px;pointer-events:auto;';spacingOverlay.appendChild(reset);
    var done=primary(toolButton('Done',function(){spacingOpen=false;draw();}));done.setAttribute('aria-label','Done with spacing');done.style.cssText+='position:absolute;top:8px;left:'+(reset.getBoundingClientRect().right+8)+'px;pointer-events:auto;';spacingOverlay.appendChild(done);
  }
`;
