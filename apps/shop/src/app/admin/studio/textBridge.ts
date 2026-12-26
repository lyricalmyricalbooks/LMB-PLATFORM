// Typing on the page (designer version A, 23 December 2026). Runs inside previewBridge's closure, after the canvas tools,
// so it shares their look (toolButton, icon, divider, INK, UI) and the bridge's helpers.
// One click on words types in them. One bar sits just above them: smaller, the size now, bigger, bold, italic, the site's own
// colours, where a button goes, Done. Studio hears every change as it is typed, so the panel follows and the draft saves by itself.
import { WORD_SIZES } from "../../features/site/wordStyles";

export const TEXT_TOOLS_SOURCE = String.raw`
  ICONS.link='M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1';ICONS.more='M5 12h.01M12 12h.01M19 12h.01';
  var WORD_COLOR=[['text','Text colour','rgb(var(--fg-rgb))'],['soft','Softer colour','var(--muted)'],['accent','Accent colour','var(--accent)']],SIZE_STEPS=__SIZE_STEPS__,textSession=0,textBar=null,heldText=[];
  function isOn(b,on){b.setAttribute('aria-pressed',on?'true':'false');b.style.background=on?'#1f1e1b':'transparent';b.style.color=on?'#fff':INK;b.dataset.primary=on?'1':'';}
  function plainText(n){
    var out='';Array.from(n.childNodes||[]).forEach(function(child){
      if(child.nodeType===3){out+=child.nodeValue||'';return;}
      if(child.nodeType!==1)return;
      if(child.tagName==='BR'){out+='\n';return;}
      if((child.tagName==='DIV'||child.tagName==='P')&&out&&out.slice(-1)!=='\n')out+='\n';
      out+=plainText(child);
    });return out;
  }
  // Typing happens in a copy of the words: the page's own pieces wait aside, untouched, and go back just before the page
  // draws Studio's next design. So the new words never flash back to the old ones, and words Studio refused do go back.
  function putBack(){heldText.splice(0).forEach(function(h){if(h.node!==editingNode)h.node.replaceChildren.apply(h.node,h.own);else heldText.push(h);});}
  /** Where a click landed in the words, so typing starts there and not at the beginning. */
  function caretAt(field,at){
    var range=null;try{
      if(document.caretPositionFromPoint){var p=document.caretPositionFromPoint(at.x,at.y);if(p&&field.contains(p.offsetNode)){range=document.createRange();range.setStart(p.offsetNode,p.offset);}}
      else if(document.caretRangeFromPoint){var r=document.caretRangeFromPoint(at.x,at.y);if(r&&field.contains(r.startContainer))range=r;}
    }catch(err){}
    if(!range){range=document.createRange();range.selectNodeContents(field);range.collapse(false);}else range.collapse(true);
    return range;
  }
  /** How the button around these words looks now, or null when they aren't a button of their own. */
  function pieceOf(target,field){return {sectionId:target.sectionId,blockId:target.blockId,key:target.key,button:buttonLook(field),styled:field.hasAttribute('data-theme-field'),color:getComputedStyle(field).color};}
  function buttonLook(field){var b=closest(field,'a,button');if(!b||(b.textContent||'').replace(/\s+/g,' ').trim().length>(field.textContent||'').trim().length+3)return null;
    // The pointer is on it: a copy beside it, for a moment, says how it looks at rest.
    var rest=b.cloneNode(true);rest.style.pointerEvents='none';rest.style.position='absolute';rest.style.visibility='hidden';rest.style.transition='none';b.after(rest);var s=getComputedStyle(rest),c={backgroundColor:s.backgroundColor,color:s.color,borderRadius:s.borderRadius,borderTopWidth:s.borderTopWidth,borderTopColor:s.borderTopColor,boxShadow:s.boxShadow};rest.remove();
    var bg=c.backgroundColor,clear=/, 0\)$/.test(bg)||/\/ 0\)$/.test(bg)||bg==='transparent',part=/rgba\(.*0?\.\d+\)$/.test(bg),line=parseFloat(c.borderTopWidth)>0&&!/, 0\)$/.test(c.borderTopColor)||c.boxShadow!=='none';
    return {look:clear||part&&line?line?'outline':'link':'filled',bg:bg,color:c.color,radius:c.borderRadius,around:getComputedStyle(b.parentElement||b).color};}
  /** Size, bold, italic and colour: only for words that carry their own marker, which the page's CSS can point at. */
  function addWordStyle(bar,target,field){
    if(target.kind!=='section'||!field.hasAttribute('data-theme-field'))return;
    var now=Object.assign({},target.style),set=function(patch){Object.assign(now,patch);target.style=now;send({type:'WORD_STYLE',sectionId:target.sectionId,blockId:target.blockId,key:target.key,patch:patch,session:textSession});paint();};
    // Words with a size of their own on phones: at phone size the bar changes that one.
    function phoneOnly(){return innerWidth<768&&!!now.phoneSize;}
    var sizeKey=function(){return phoneOnly()?'phoneSize':'size';},sizeAt=function(){var id=(phoneOnly()&&now.phoneSize)||now.size||'M';return Math.max(0,SIZE_STEPS.findIndex(function(x){return x.id===id;}));};
    var sizeTo=function(i){var one={};one[sizeKey()]=SIZE_STEPS[Math.max(0,Math.min(SIZE_STEPS.length-1,i))].id;set(one);};
    var letterA=function(b,px,mark){b.innerHTML='<span aria-hidden="true" style="display:inline-flex;align-items:baseline;gap:1px;font-weight:600;font-size:'+px+'px">A<span style="font-size:15px;font-weight:700">'+mark+'</span></span>';return b;};
    var smaller=letterA(toolButton('Smaller',function(){sizeTo(sizeAt()-1);},false,'plus',''),15,'\u2212'),normal=toolButton('Normal size',function(){sizeTo(2);},false,'plus',''),bigger=letterA(toolButton('Bigger',function(){sizeTo(sizeAt()+1);},false,'plus',''),20,'+');
    normal.style.minWidth='74px';bar.appendChild(smaller);bar.appendChild(normal);bar.appendChild(bigger);
    bar.appendChild(divider());
    var heavy=parseInt(getComputedStyle(field).fontWeight,10)>=600,slanted=getComputedStyle(field).fontStyle==='italic';
    var bold=toolButton('Bold',function(){set({bold:!(now.bold==null?heavy:now.bold)});},false,'plus','');bold.innerHTML='<b style="font-weight:800">B</b>';
    var italic=toolButton('Italic',function(){set({italic:!(now.italic==null?slanted:now.italic)});},false,'plus','');italic.innerHTML='<i style="font-family:Georgia,serif">I</i>';
    if(target.format!=='html'){bar.appendChild(bold);bar.appendChild(italic);bar.appendChild(divider());}
    var dots=WORD_COLOR.map(function(x){var b=toolButton(x[1],function(){set({color:now.color===x[0]?null:x[0]});},false,'plus',''),dot=document.createElement('span'),probe=document.createElement('span');
      probe.style.cssText='display:none;color:'+x[2];(closest(field,SEC)||field).appendChild(probe);var shade=getComputedStyle(probe).color;probe.remove();
      dot.setAttribute('data-dot','');dot.style.cssText='width:26px;height:26px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(31,30,27,.22);background:'+shade;b.textContent='';b.appendChild(dot);b.style.padding='0';b.style.minWidth='40px';bar.appendChild(b);return [x[0],b,dot];});
    var own=toolButton('Your own colour',function(){var piece=pieceOf(target,field);if(editing)editing();send(Object.assign({type:'PIECE_PANEL'},piece));},false,'plus',''),ownDot=document.createElement('span');
    ownDot.setAttribute('data-dot','');ownDot.style.cssText='width:26px;height:26px;border-radius:50%;background:'+(/^#/.test(now.color||'')?now.color:'conic-gradient(#e5484d,#f5d90a,#30a46c,#3e9bff,#8e4ec6,#e5484d)')+';box-shadow:'+(/^#/.test(now.color||'')?'0 0 0 2px #fff,0 0 0 4px #1f1e1b':'inset 0 0 0 1px rgba(31,30,27,.22)');
    own.textContent='';own.appendChild(ownDot);own.style.padding='0';own.style.minWidth='40px';bar.appendChild(own);
    function paint(){var at=sizeAt();normal.textContent=SIZE_STEPS[at].label;normal.title='Back to normal size';[[smaller,at===0],[bigger,at===SIZE_STEPS.length-1]].forEach(function(x){x[0].setAttribute('aria-disabled',x[1]?'true':'false');x[0].style.opacity=x[1]?'.35':'1';});isOn(bold,now.bold==null?heavy:now.bold);isOn(italic,now.italic==null?slanted:now.italic);
      dots.forEach(function(d){var on=now.color===d[0];d[1].setAttribute('aria-pressed',on?'true':'false');d[2].style.boxShadow=(on?'0 0 0 2px #fff,0 0 0 4px #1f1e1b':'inset 0 0 0 1px rgba(31,30,27,.22)');});requestAnimationFrame(placeTextBar);}
    paint();
  }
  /** Just above the words; under them when there is no room; along the bottom on a phone-width page. */
  function placeTextBar(){if(!textBar||!editingNode)return;var bar=textBar.getBoundingClientRect(),r=editingNode.getBoundingClientRect();
    if(innerWidth<600){textBar.style.left='8px';textBar.style.top=(innerHeight-bar.height-8)+'px';return;}
    var top=r.top-bar.height-12;if(top<8)top=r.bottom+12;if(top>innerHeight-bar.height-8)top=8;
    textBar.style.left=Math.max(8,Math.min(r.left-6,innerWidth-bar.width-8))+'px';textBar.style.top=top+'px';}
  window.addEventListener('scroll',function(){if(textBar)placeTextBar();},true);window.addEventListener('resize',function(){if(textBar)placeTextBar();});
  function startTextEdit(target,at){
    if(!target)return;
    if(spacingSession)spacingSession.finish(true);
    if(!target.editable){send({type:'INLINE_TEXT_UNAVAILABLE',kind:target.kind,sectionId:target.sectionId,blockId:target.blockId,key:target.key});return;}
    if(editing){if(editingNode===target.node)return;editing();}
    var field=target.node,session=textSession=Date.now()+Math.random(),held=heldText.find(function(h){return h.node===field;}),own=held?held.own:Array.from(field.childNodes),originalHtml=field.innerHTML,originalValue=target.format==='html'?field.innerHTML:target.kind==='style'?target.text:field.textContent||'',sent=originalValue,timer=null;
    if(held)heldText.splice(heldText.indexOf(held),1);
    var read=function(){return target.format==='html'?field.innerHTML:plainText(field);};
    var tell=function(){clearTimeout(timer);timer=null;var value=read();if(value===sent)return;sent=value;
      send({type:'INLINE_TEXT_COMMIT',kind:target.kind,sectionId:target.sectionId,blockId:target.blockId,key:target.key,value:value,format:target.format,session:session,label:target.label});};
    var onInput=function(){placeTextBar();if(!timer)timer=setTimeout(tell,220);};
    var toolbar=overlay('toolbar','Edit preview text');textBar=toolbar;
    toolbar.style.cssText='position:fixed;z-index:100001;display:flex;align-items:center;gap:2px;max-width:calc(100vw - 16px);padding:6px;background:#fff;color:'+INK+';border-radius:20px;box-shadow:0 0 0 1px rgba(31,30,27,.12),0 12px 30px rgba(31,30,27,.22);'+UI;
    if(innerWidth<600){toolbar.style.overflowX='auto';toolbar.style.width='calc(100vw - 16px)';}
    fitBar(toolbar);
    // Pressing a button never takes the caret out of the words.
    toolbar.addEventListener('mousedown',function(e){if(!closest(e.target,'input,select'))e.preventDefault();});
    function finish(cancel){
      if(!editing)return;
      if(!cancel)tell();clearTimeout(timer);
      var value=read();editing=null;editingNode=null;textBar=null;
      field.removeAttribute('contenteditable');field.removeEventListener('keydown',keydown);field.removeEventListener('blur',blur);field.removeEventListener('input',onInput);
      document.removeEventListener('focusin',focusOutside,true);if(richCleanup)richCleanup();toolbar.remove();
      if(!held&&(cancel||value===originalValue))field.replaceChildren.apply(field,own);
      else{if(cancel)field.innerHTML=originalHtml;heldText.push({node:field,own:own});}
      if(cancel&&textBarSelection())window.getSelection().removeAllRanges();
      send({type:'TEXT_EDIT_END',cancelled:!!cancel,session:session,sectionId:target.sectionId});draw();
    }
    function textBarSelection(){try{var s=window.getSelection();return s&&s.rangeCount&&field.contains(s.anchorNode);}catch(err){return false;}}
    addWordStyle(toolbar,target,field);
    var richCleanup=target.format==='html'?addFormatting(toolbar,field):null;
    // Where it goes: on a phone it comes first, as a picture, so it is in sight without swiping.
    if(target.link){var small=innerWidth<600&&toolbar.firstChild,goes=toolButton('Goes to',function(){var link=target.link;finish(false);send({type:'TEXT_LINK',sectionId:target.sectionId,blockId:target.blockId,key:link});},false,'link',small?'':undefined);
      if(small){toolbar.insertBefore(divider(),toolbar.firstChild);toolbar.insertBefore(goes,toolbar.firstChild);}
      else{if(toolbar.childElementCount)toolbar.appendChild(divider());toolbar.appendChild(goes);}}
    if(target.kind!=='section'||target.shared){var where=document.createElement('span');where.textContent=target.shared?'Everywhere this block is used':"Changes everywhere it's used";where.style.cssText='padding:0 8px 0 10px;white-space:nowrap;color:#6b675f;font-weight:500;';toolbar.appendChild(where);}
    if(toolbar.childElementCount)toolbar.appendChild(divider());
    toolbar.appendChild(primary(toolButton('Done',function(){finish(false);})));toolbar.lastChild.style.border='0';
    // On a phone the bar is swiped sideways; Done stays in reach.
    if(innerWidth<600){toolbar.lastChild.style.position='sticky';toolbar.lastChild.style.right='0';toolbar.lastChild.style.boxShadow='-10px 0 10px #fff,8px 0 0 #fff';}
    Array.from(toolbar.querySelectorAll('button')).forEach(function(b){b.style.minHeight='44px';if(b.style.minWidth==='40px'&&!b.querySelector('[data-dot]'))b.style.minWidth='44px';});
    place(hover,null,'');editingNode=field;editing=function(cancel){finish(cancel===true);};
    send(Object.assign({type:'TEXT_EDIT_START',label:target.label||'Text',session:session},target.kind==='section'?pieceOf(target,field):{}));place(hover,null);draw();
    if(target.format!=='html'&&field.textContent!==originalValue)field.textContent=originalValue;else if(!held)field.innerHTML=originalHtml;
    field.setAttribute('contenteditable',target.format==='html'?'true':'plaintext-only');field.focus({preventScroll:true});
    var range;if(at)range=caretAt(field,at);else{range=document.createRange();range.selectNodeContents(field);}
    var selectionRange=window.getSelection();selectionRange.removeAllRanges();selectionRange.addRange(range);
    placeTextBar();if(innerWidth<600){try{var fr=field.getBoundingClientRect(),room=innerHeight-toolbar.getBoundingClientRect().height-24;if(fr.bottom>room)window.scrollBy(0,Math.min(fr.top-16,fr.bottom-room));}catch(err){}}
    function keydown(ev){
      ev.stopPropagation();
      if(ev.key==='Escape'){ev.preventDefault();finish(true);}
      else if(ev.key==='Enter'&&(!target.multiline||ev.ctrlKey||ev.metaKey)){ev.preventDefault();finish(false);}
    }
    function blur(ev){if(toolbar.contains(ev.relatedTarget))return;finish(false);}
    function focusOutside(ev){if(ev.target!==field&&!field.contains(ev.target)&&!toolbar.contains(ev.target))finish(false);}
    field.addEventListener('keydown',keydown);field.addEventListener('blur',blur);field.addEventListener('input',onInput);document.addEventListener('focusin',focusOutside,true);
  }
  window.addEventListener('message',function(e){if(e.origin!==O||e.source!==parent||!e.data)return;var d=e.data;
    if(d.type==='FINISH_TEXT'){if(editing)editing();if(spacingSession)spacingSession.finish(false);}
    if(d.type==='THEME_UPDATE'||d.type==='STUDIO_PREVIEW_STATE')putBack();
    // The look of the words is drawn at once, with the same rules the page itself uses, while the page waits for typing to end.
    if(d.type==='WORD_STYLE_CSS'&&typeof d.css==='string'){var sheet=Array.from(document.querySelectorAll('style[data-fm-words]')).find(function(n){return n.getAttribute('data-fm-words')===d.sectionId;});if(sheet)sheet.textContent=d.css;placeTextBar();}
  });
`.replace("__SIZE_STEPS__", JSON.stringify(WORD_SIZES.map(({ id, label }) => ({ id, label }))));
