// Runs inside previewBridge's same-origin closure; mutations commit once to the parent draft.
export const CANVAS_TOOLS_SOURCE = String.raw`
  function addFormatting(toolbar,field){
    var savedRange=null;
    function remember(){var sel=window.getSelection();if(sel.rangeCount&&field.contains(sel.anchorNode)&&field.contains(sel.focusNode))savedRange=sel.getRangeAt(0).cloneRange();}
    document.addEventListener('selectionchange',remember);
    function restore(){field.focus();if(savedRange){var sel=window.getSelection();sel.removeAllRanges();sel.addRange(savedRange);}}
    function command(name,value){restore();document.execCommand(name,false,value||null);remember();}
    [['Bold','bold'],['Italic','italic'],['Underline','underline'],['Align left','justifyLeft'],['Align center','justifyCenter'],['Align right','justifyRight'],['Clear formatting','removeFormat']].forEach(function(item){var b=toolButton(item[0],function(){command(item[1]);});b.onmousedown=function(e){e.preventDefault();remember();};toolbar.appendChild(b);});
    var heading=document.createElement('select');heading.setAttribute('aria-label','Text style');heading.style.cssText='min-height:36px;padding:0 8px;background:#fff;color:#1f1e1b;border:1px solid rgba(31,30,27,.2);border-radius:999px;font:inherit;';
    [['p','Paragraph'],['h2','Heading 2'],['h3','Heading 3']].forEach(function(item){var option=document.createElement('option');option.value=item[0];option.textContent=item[1];heading.appendChild(option);});heading.onmousedown=remember;heading.onchange=function(){command('formatBlock',heading.value);};toolbar.appendChild(heading);
    var linkBox=document.createElement('span');linkBox.hidden=true;var input=document.createElement('input');input.type='url';input.placeholder='https://… or /page/…';input.setAttribute('aria-label','Link address');input.style.cssText='min-height:36px;max-width:180px;padding:0 12px;color:#1f1e1b;background:#fff;border:1px solid rgba(31,30,27,.2);border-radius:999px;font:inherit;';linkBox.appendChild(input);
    var error=document.createElement('span');error.setAttribute('role','status');
    var apply=toolButton('Apply link',function(){var url=input.value.trim();if(/^\/\/[^\/\s]/.test(url))url='https:'+url;else if(/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([\/?#]\S*)?$/i.test(url)&&!/\.(html?|php|aspx?)$/i.test(url))url='https://'+url;input.value=url;if(!url||/[\u0000-\u0020\u007f]/.test(url)||!(/^(https?:|mailto:|tel:)/i.test(url)||/^(\/|#|\?|\.\.?\/)/.test(url)&&!url.startsWith('//')||!/[:\\]/.test(url))){error.textContent='Enter a web, email or relative link.';return;}command('createLink',url);linkBox.hidden=true;error.textContent='';});linkBox.appendChild(apply);linkBox.appendChild(error);
    var link=toolButton('Link',function(){remember();linkBox.hidden=!linkBox.hidden;if(!linkBox.hidden)input.focus();});link.onmousedown=function(e){e.preventDefault();remember();};toolbar.appendChild(link);toolbar.appendChild(linkBox);
    var unlink=toolButton('Remove link',function(){command('unlink');});unlink.onmousedown=function(e){e.preventDefault();remember();};toolbar.appendChild(unlink);
    function paste(e){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));}
    field.addEventListener('paste',paste);
    return function(){document.removeEventListener('selectionchange',remember);field.removeEventListener('paste',paste);};
  }
  var canvasMap=[],canvasDevice='desktop',fadeBar=function(bar){if(!bar||!bar.style)return;var more=bar.scrollLeft+bar.clientWidth<bar.scrollWidth-2,m=more?'linear-gradient(to right,#000 80%,transparent)':'none';bar.style.setProperty('mask-image',m);bar.style.setProperty('-webkit-mask-image',m);bar.title=more?'Swipe for more tools':'';},canvasBar=null,spacingOverlay=null,spacingOpen=false,spacingSession=null;
  function canvasMeta(){return canvasMap.find(function(x){return x.sectionId===selected&&x.blockId===block;});}
  // Colophon look for everything Studio draws on the page (Phase 1 of the Studio plan, 2 December 2026): white rounded
  // bars with a soft shadow, pill buttons, ink for the main action, line icons. Inline styles: the page has its own CSS.
  var INK='#1f1e1b',HOVER='#f1efe9',UI='font:600 12.5px/1.2 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;',canvasPop=null,canvasPopFor=null,popEl=null,popSig='';
  var ICONS={edit:'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',up:'M12 19V5M6 11l6-6 6 6',down:'M12 5v14M6 13l6 6 6-6',copy:'M8 8h11v11H8zM5 16V5h11',hide:'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.7M6.1 6.1C3.6 7.8 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4-.9',trash:'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',plus:'M12 5v14M5 12h14',layout:'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z',palette:'M12 3a9 9 0 0 0 0 18c1.1 0 1.6-.8 1.3-1.7-.4-1.1.3-2.3 1.5-2.3H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01',grip:'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',space:'M4 4h16M4 20h16M12 8v8M9 11l3-3 3 3M9 13l3 3 3-3',block:'M4 4h7v7H4zM13 13h7v7h-7zM16.5 4v6M13.5 7h6'};
  function icon(name){return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><path d="'+ICONS[name]+'"/></svg>';}
  function toolButton(label,fn,disabled,iconName,text){var b=document.createElement('button');b.type='button';b.disabled=!!disabled;b.setAttribute('aria-label',label);
    if(iconName){b.innerHTML=icon(iconName);if(text!==''){var words=document.createElement('span');words.textContent=text==null?label:text;b.appendChild(words);}b.title=label;}else b.textContent=label;
    b.style.cssText='flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;min-height:32px;min-width:32px;padding:0 '+(iconName&&text===''?'8':'11')+'px;background:'+(iconName?'transparent':'#fff')+';color:'+INK+';border:'+(iconName?'0':'1px solid rgba(31,30,27,.18)')+';border-radius:999px;'+UI+'cursor:pointer;'+(disabled?'opacity:.35;cursor:default;':'');
    if(iconName&&!disabled){b.onmouseenter=function(){if(!b.dataset.primary)b.style.background=HOVER;};b.onmouseleave=function(){if(!b.dataset.primary)b.style.background='transparent';};}
    b.onclick=function(e){e.preventDefault();e.stopPropagation();fn();};return b;}
  function primary(b){b.dataset.primary='1';b.style.background=INK;b.style.color='#fff';return b;}
  function divider(){var d=document.createElement('span');d.setAttribute('aria-hidden','true');d.style.cssText='flex-shrink:0;width:1px;align-self:stretch;margin:6px 3px;background:rgba(31,30,27,.14);';return d;}
  function overlay(role,label){var n=document.createElement('div');n.setAttribute('data-studio-overlay','');n.setAttribute('role',role);n.setAttribute('aria-label',label);document.body.appendChild(n);return n;}
  function drawCanvasTools(){
    var focusedKey=document.activeElement&&document.activeElement.getAttribute('data-spacing-key');
    if(canvasBar)canvasBar.remove();canvasBar=null;if(mode!=='edit'||!selected)dropPop();
    if(spacingOverlay&&!spacingSession){spacingOverlay.remove();spacingOverlay=null;}
    var node=selectedNode(),meta=canvasMeta();if(mode!=='edit'||!selected||selected==='__studio-candidate'||block==='__studio-block-candidate'||!node||editing||spacingSession){dropPop();return;}
    canvasBar=overlay('toolbar',block?'Selected block actions':'Selected section actions');
    canvasBar.style.cssText='position:fixed;z-index:100000;display:flex;flex-wrap:wrap;align-items:center;gap:2px;max-width:calc(100vw - 16px);padding:4px;background:#fff;color:'+INK+';border-radius:16px;box-shadow:0 0 0 1px rgba(31,30,27,.12),0 10px 28px rgba(31,30,27,.18);'+UI;
    // Phone-width previews dock the bar at the bottom: one row that scrolls sideways, so it covers as little of the page as possible.
    if(innerWidth<600){canvasBar.style.flexWrap='nowrap';canvasBar.style.overflowX='auto';canvasBar.style.width='calc(100vw - 16px)';var bar=canvasBar;bar.addEventListener('scroll',function(){fadeBar(bar);},{passive:true});}
    var popKey=selected+'|'+(block||'');if(canvasPopFor!==popKey){canvasPop=null;canvasPopFor=popKey;}
    var action=function(name){send({type:'CONTEXT_ACTION',sectionId:selected,blockId:block,action:name});};
    canvasBar.appendChild(primary(toolButton('Edit',function(){if(block&&meta&&!meta.actions){var field=node.querySelector('[data-theme-field]'),target=resolveTextTarget(field);if(target&&target.editable){startTextEdit(target);return;}}send({type:'SECTION_SELECT',instanceId:selected,blockId:meta&&!meta.actions?null:block,open:true});},false,'edit')));
    // Layout and Colours: the section's other designs (words and photos stay) and its colour scheme, picked right here.
    if(!block&&meta&&meta.designs&&meta.designs.length>1)canvasBar.appendChild(toolButton('Layout',function(){canvasPop=canvasPop==='layout'?null:'layout';draw();},false,'layout'));
    if(!block&&meta&&meta.schemes&&meta.schemes.length)canvasBar.appendChild(toolButton('Colours',function(){canvasPop=canvasPop==='colours'?null:'colours';draw();},false,'palette'));
    if(meta&&meta.actions){canvasBar.appendChild(divider());
      // Moving is a deliberate grab of this handle, so dragging across words selects them instead of moving the section.
      var grip=toolButton(block?'Drag to move this block':'Drag to move this section',function(){},false,'grip','');grip.draggable=true;grip.setAttribute('data-studio-drag',block?'block':'section');grip.style.cursor='grab';canvasBar.appendChild(grip);
      canvasBar.appendChild(toolButton('Move up',function(){action('up');},!meta.actions.up,'up',''));canvasBar.appendChild(toolButton('Move down',function(){action('down');},!meta.actions.down,'down',''));
      [['Duplicate','copy'],['Hide','hide'],['Delete','trash']].forEach(function(x){canvasBar.appendChild(toolButton(x[0],function(){action(x[0].toLowerCase());},false,x[1],''));});}
    if(meta&&meta.addBlock&&!block){canvasBar.appendChild(divider());canvasBar.appendChild(toolButton('+ Block',function(){send({type:'ADD_BLOCK',sectionId:selected});},false,'block','Block'));}
    if(!block){if(!(meta&&meta.addBlock))canvasBar.appendChild(divider());canvasBar.appendChild(toolButton('+ Section above',function(){send({type:'INSERT_AT',sectionId:selected,position:'before'});},false,'plus','Above'));canvasBar.appendChild(toolButton('+ Section below',function(){send({type:'INSERT_AT',sectionId:selected,position:'after'});},false,'plus','Below'));}
    if(!block)canvasBar.appendChild(toolButton(spacingOpen?'Close spacing':'Spacing',function(){spacingOpen=!spacingOpen;draw();},false,'space'));
    Array.from(canvasBar.querySelectorAll('button')).forEach(function(b){if(b.getAttribute('aria-label')==='Layout'||b.getAttribute('aria-label')==='Colours'){var on=(b.getAttribute('aria-label')==='Layout'?'layout':'colours')===canvasPop;b.setAttribute('aria-expanded',on?'true':'false');if(on)b.style.background=HOVER;}});
    var r=node.getBoundingClientRect(),bar=canvasBar.getBoundingClientRect();canvasBar.style.left=Math.max(8,Math.min(r.left,innerWidth-bar.width-8))+'px';canvasBar.style.top=(innerWidth<600?innerHeight-bar.height-8:Math.max(8,Math.min(r.top-bar.height-4,innerHeight-bar.height-8)))+'px';if(innerWidth<600)fadeBar(canvasBar);
    if(canvasPop&&meta)drawCanvasPop(meta);else dropPop();
    if(spacingOpen&&!block){drawSpacing(node,meta);if(focusedKey){var focus=spacingOverlay.querySelector('[data-spacing-key="'+focusedKey+'"]');if(focus)focus.focus({preventScroll:true});}}
  }
  // The Layout / Colours list under the bar: one click applies (one undoable change in Studio), Esc or a second click closes.
  function dropPop(){if(popEl)popEl.remove();popEl=null;popSig='';}
  function drawCanvasPop(meta){
    var b=canvasBar.getBoundingClientRect(),sig=canvasPop+'|'+canvasPopFor+'|'+JSON.stringify(canvasPop==='layout'?[meta.designs,meta.designId]:[meta.schemes,meta.schemeId]);
    // Keep the open list while the page scrolls or redraws, so its own scroll position and focus survive; only move it.
    if(popEl&&popSig===sig&&popEl.isConnected){placePop(b);return;}
    dropPop();var pop=overlay('dialog',canvasPop==='layout'?'Section layouts':'Section colours');
    pop.style.cssText='position:fixed;z-index:100001;display:grid;gap:2px;width:min(280px,calc(100vw - 16px));max-height:min(360px,calc(100vh - 24px));overflow:auto;padding:6px;background:#fff;color:'+INK+';border-radius:14px;box-shadow:0 0 0 1px rgba(31,30,27,.12),0 14px 32px rgba(31,30,27,.2);'+UI;
    var head=document.createElement('p');head.textContent=canvasPop==='layout'?'Layout · your words and photos stay':'Colours for this section';head.style.cssText='margin:4px 8px 6px;font-weight:500;font-size:11.5px;color:#6b675f;';pop.appendChild(head);
    function row(label,on,fn,swatch){var r=document.createElement('button');r.type='button';r.setAttribute('role','menuitemradio');r.setAttribute('aria-checked',on?'true':'false');r.style.cssText='display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:6px 10px;border:0;border-radius:10px;background:'+(on?HOVER:'transparent')+';color:'+INK+';text-align:left;'+UI+'font-weight:'+(on?700:500)+';cursor:pointer;';
      if(swatch){var sw=document.createElement('span');sw.setAttribute('aria-hidden','true');sw.style.cssText='flex-shrink:0;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:999px;border:1px solid rgba(31,30,27,.2);background:'+swatch[0]+';color:'+swatch[1]+';font:700 11px/1 Georgia,serif;';sw.textContent='Aa';r.appendChild(sw);}
      var t=document.createElement('span');t.textContent=label;t.style.flex='1';r.appendChild(t);if(on){var tick=document.createElement('span');tick.setAttribute('aria-hidden','true');tick.textContent='✓';r.appendChild(tick);}
      r.onmouseenter=function(){if(!on)r.style.background='#f7f5f0';};r.onmouseleave=function(){if(!on)r.style.background='transparent';};
      r.onclick=function(e){e.preventDefault();e.stopPropagation();canvasPop=null;fn();draw();};pop.appendChild(r);}
    if(canvasPop==='layout')meta.designs.forEach(function(d){row(d.label,d.id===meta.designId,function(){send({type:'SECTION_DESIGN',sectionId:selected,designId:d.id});});});
    else{row('Same as the page',!meta.schemeId,function(){send({type:'SECTION_SCHEME',sectionId:selected,schemeId:''});},['#fff',INK]);
      meta.schemes.forEach(function(c){row(c.name,c.id===meta.schemeId,function(){send({type:'SECTION_SCHEME',sectionId:selected,schemeId:c.id});},[c.bg||'#fff',c.fg||INK]);});}
    pop.addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();canvasPop=null;draw();}});
    popEl=pop;popSig=sig;placePop(b);
  }
  function placePop(b){var pop=popEl,below=b.bottom+6,h=pop.getBoundingClientRect().height,top=below+h>innerHeight-8?Math.max(8,b.top-h-6):below;
    pop.style.left=Math.max(8,Math.min(b.left,innerWidth-pop.getBoundingClientRect().width-8))+'px';pop.style.top=top+'px';}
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
      handle.style.cssText+='position:absolute;pointer-events:auto;border:2px solid #2563eb;touch-action:none;';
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
  }
`;
