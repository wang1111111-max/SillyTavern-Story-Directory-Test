// Story Directory 1.7.14 — isolated reader controls, native message rendering.
(()=>{
// Story Directory 1.2.1 — bundled parser, no secondary module request.
// Read-only parser: no HTML execution, no chat writes.
function plainStory(raw){
 const text=stripThinking(raw).replace(/<(think|reasoning|analysis|thoughts?|cot)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>/gi,'');
 return text.replace(/<story-record(?:\s[^>]*)?>([\s\S]*?)<\/story-record\s*>/gi,(all,part)=>{
  if(!/##\s*Phase\b/i.test(part)||!/#\s*Step\s*\d/i.test(part))return all;
  const story=part.search(/<(?:content|game|story|maintext)(?:\s|>)/i);
  return story<0?'':part.slice(story);
 });
}
function stripThinking(raw) {
  return String(raw ?? '').replace(/<thinking\b[^>]*>[\s\S]*?<\/thinking\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
}
function field(raw, tag) {
  return new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}\\s*>`, 'i').exec(raw)?.[1] ?? '';
}
function clean(s) {
  return s.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();
}
// Chapters are message roles, not title tags. System-marked character replies remain readable.
function characterNames(c) {
  const names = new Set(); const add=n=>{if(typeof n==='string'&&n.trim())names.add(n.trim());};
  add(c?.name2); add(c?.characters?.[c?.characterId]?.name);
  for(const m of c?.chat||[]) if(!m?.is_user && (!m?.is_system || m.gen_finished || m.extra?.model)) add(m.name);
  return names;
}
function validTag(tag){return /^[a-zA-Z一-龥][a-zA-Z0-9一-龥_-]{0,47}$/.test(tag);}
function parseMessage(m, id, names=new Set(), tag='') {
  const raw=String(m?.mes??''); const text=stripThinking(raw);
  const isUser=Boolean(m?.is_user), isSystem=Boolean(m?.is_system);
  const systemNotice=/^(system|narrator system|系统|sillytavern)$/i.test(String(m?.name??'').trim()) || ['comment','system','narrator'].includes(m?.extra?.type);
  const isChar=!isUser && (!isSystem ? !systemNotice : Boolean(m?.gen_finished || m?.extra?.model || (!systemNotice && names.has(m?.name?.trim()))));
  // Only scope directory labels. Keep original text for native checks and search.
  const blocks=[];
  if(!isUser&&validTag(tag)){
   const marker=new RegExp('<(/?)'+tag+'(?:\\s[^>]*)?>','gi');
   let start=-1;
   for(const match of text.matchAll(marker)){
    if(!match[1])start=match.index+match[0].length;
    else if(start>=0){
     const part=text.slice(start,match.index);
     if(clean(part))blocks.push(part);
     start=-1;
    }
   }
  }
  const scope=blocks.length?blocks.join('\n'):text;
  const titleOf=t=>clean(field(t,'Scene_Title')||field(t,'Chapter_Title')||field(t,'Title')||field(t,'标题')).slice(0,100);
  const explicit=titleOf(scope)||(blocks.length?titleOf(text):'');
  const body=field(scope,'content') || scope.replace(/<(?:Snapshot|Todo|RandomTheater|Theater|suggestion|Slate|seeds|status|summary)\b[^>]*>[\s\S]*?<\/(?:Snapshot|Todo|RandomTheater|Theater|suggestion|Slate|seeds|status|summary)\s*>/gi,'');
  const lines=body.slice(0,4000).split(/\r?\n/).map(l=>l.trim()).filter(Boolean).slice(0,12);
  const heading=lines.find(l=>l.length<=100&&(/^(?:#{1,6}\s+|第[零〇一二三四五六七八九十百千万两\d]+[章节幕回卷]|(?:chapter|scene|part|episode)\s+(?:\d+|[ivxlcdm]+)\b|\*\*[^*]+\*\*$)/i.test(l)));
  const title=explicit||clean((heading||'').replace(/^#{1,6}\s+/,'').replace(/^\*\*(.*?)\*\*$/,'$1'))||'';
  const preview=clean(body).slice(0,100);
  const theater=/<(?:RandomTheater|Theater|SideStory)\b|<小剧场[\s>]/i.test(text);
  return {id,title:title||preview.slice(0,36)||(isUser?'user 消息':isChar?'角色回复':'系统消息'),isChar,isUser,isSystem,systemNotice,theater,preview,searchable:clean(text).toLowerCase(),scene:'',chapter:0};
}
function buildIndex(chat) {const names=characterNames({chat});let number=0;return chat.map((m,i)=>{const r=parseMessage(m,i,names);if(included(r))r.chapter=++number;return r;});}
function matches(row,q,filter,marks) {
  if (filter==='chars' && !included(row) || filter==='theater' && !row.theater || filter==='marks' && !marks.has(row.id)) return false;
  const query=q.trim().toLowerCase();
  if (!query) return true;
  if (/^#\d+$/.test(query)) return row.id===Number(query.slice(1));
  return `${row.scene} ${row.title} ${row.preview}`.toLowerCase().includes(query) || row.searchable.includes(query);
}

const VERSION='1.7.14', NS='st-story-dir';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const context=()=>globalThis.SillyTavern?.getContext?.();
const chatKey=c=>JSON.stringify([c?.characterId??null,c?.groupId??null,c?.chatId??null]);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const css=`:host{color-scheme:light dark;--bg:#222630;--fg:#f4f5f7;--line:#5b6372;--muted:#b4bdcc;--accent:#9dc4ff;font:14px/1.5 system-ui,sans-serif;color:var(--fg);direction:ltr;writing-mode:horizontal-tb;text-align:left;letter-spacing:normal}*{box-sizing:border-box} [hidden]{display:none!important} button,input,select,textarea{font:inherit;color:inherit;writing-mode:horizontal-tb;letter-spacing:normal;min-width:0;max-width:100%;margin:0;border:1px solid var(--line);border-radius:8px;background:var(--bg);padding:8px 12px;min-height:44px;touch-action:manipulation}button{cursor:pointer;white-space:normal;overflow-wrap:anywhere}button:disabled{opacity:.45;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.surface{background:var(--bg);color:var(--fg);border:1px solid var(--line);box-shadow:0 6px 28px #0005;border-radius:12px;pointer-events:auto}.launch{position:absolute;right:12px;bottom:calc(86px + env(safe-area-inset-bottom,0px));min-width:110px}.dock{position:absolute;left:50%;transform:translateX(-50%);top:calc(6px + env(safe-area-inset-top,0px));width:min(760px,calc(100% - 12px));padding:9px;display:grid;gap:6px}.row{display:flex;gap:6px;align-items:center;min-width:0}.row>*{min-width:0}.current{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}.nav{display:grid;grid-template-columns:1fr minmax(64px,.8fr) 1fr;gap:6px}.nav button{white-space:nowrap;overflow-wrap:normal;padding-inline:4px}.dock{z-index:3}.drawer{z-index:4!important}.dock .row button{flex-shrink:0;white-space:nowrap}.status{font-size:12px;color:var(--muted);overflow-wrap:anywhere;max-height:64px;overflow:auto}.drawer{position:absolute;inset:calc(8px + env(safe-area-inset-top,0px)) max(6px,calc((100% - 700px)/2)) calc(8px + env(safe-area-inset-bottom,0px));padding:12px;display:flex;flex-direction:column;gap:8px;z-index:2;overflow:hidden}.list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:grid;align-content:start;gap:6px}.item{text-align:left;display:grid;gap:3px;width:100%;min-height:64px}.item[aria-current=true]{border-color:var(--accent);background:#35445d}.meta,.preview{color:var(--muted);font-size:12px;overflow-wrap:anywhere}.preview{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.grow{flex:1;min-width:0}.space{justify-content:space-between}.floor{width:88px}.settings{display:grid;gap:8px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--fg)}.settings button{width:100%}.settings strong{overflow-wrap:anywhere}.menu button{width:100%;text-align:left}@media(prefers-color-scheme:light){:host{--bg:#f9fafc;--fg:#202631;--line:#a8b0bd;--muted:#505b6c;--accent:#2159a6}.item[aria-current=true]{background:#e1ebfc}}@media(max-width:480px){.row{gap:4px}.dock{padding:7px}.dock button{padding:6px 8px}.drawer{padding:8px}.floor{width:72px}input,select{font-size:16px}} .drawer{display:flex;flex-direction:column;gap:8px;min-height:0;max-height:none;overflow:hidden;pointer-events:auto}.drawer>*{flex-shrink:0}.drawer .list{flex:1 1 0;min-height:0;display:flex;flex-direction:column;align-items:stretch;gap:6px;overflow-y:auto;overflow-x:hidden;touch-action:pan-y;overscroll-behavior:contain;padding:2px 1px 6px}.drawer .item{flex:0 0 auto;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:4px;height:auto;min-height:60px;max-height:none;line-height:1.35;text-align:left;overflow:hidden;padding:10px 12px;pointer-events:auto;touch-action:pan-y}.item strong,.item .meta{display:block;flex:none;min-width:0;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.item strong{font-size:15px;font-weight:650}.item .meta{font-size:11px}.drawer .head{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:5px}.head strong{font-size:15px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.head button{white-space:nowrap;padding-inline:8px}.drawer .filters{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,auto);gap:6px}.filters input,.filters select{width:100%;min-width:0}.drawer .jumpbar{display:grid;grid-template-columns:minmax(64px,1fr) auto auto;gap:5px}.jumpbar .floor{width:100%}.jumpbar button{white-space:nowrap;padding-inline:9px}.drawer .drawerstatus{font-size:12px;line-height:1.35;overflow-wrap:anywhere;color:var(--muted);max-height:4em;overflow:auto}.drawer .drawerstatus:empty{display:none}.drawer .footer button{white-space:nowrap}.drawer .footer span{flex:1;text-align:center}.drawer button:disabled{opacity:.5}.drawer .count{line-height:1.35;font-size:12px}.drawer .item:active{border-color:var(--accent)}@media(max-width:360px){.drawer{padding:6px;gap:5px}.drawer button{padding-inline:6px}.head strong{font-size:14px}.drawer .filters{grid-template-columns:minmax(0,1fr) 100px}.drawer .item{min-height:56px;padding:8px}.drawer .jumpbar{gap:3px}}
/* Compact top header; independent bottom page controls. */
.dock{padding:5px 7px;display:flex;align-items:center;gap:6px;top:calc(4px + env(safe-area-inset-top,0px))}.dock .current{font-size:12px;line-height:1.3}.dock button{flex:0 0 auto;min-height:40px;padding:5px 9px;white-space:nowrap;font-size:13px}.turnbar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(4px + env(safe-area-inset-bottom,0px));width:min(760px,calc(100% - 12px));padding:5px 7px;display:grid;gap:4px;z-index:3}.turnbar .turns{display:grid;grid-template-columns:1fr 1fr;gap:8px}.turnbar button{white-space:nowrap;min-height:44px;padding:7px}.turnbar .status{font-size:11px;line-height:1.3;max-height:2.6em;text-align:center}.turnbar .status:empty{display:none}.drawer .tools{display:flex;justify-content:flex-end;gap:6px}.drawer .tools button{min-height:36px;font-size:12px}.drawer .drawerstatus{max-height:3em}.drawer .count{margin:0}@media(max-width:360px){.dock{gap:4px;padding:4px}.dock button{padding:4px 6px;font-size:12px}.dock .current{font-size:11px}.turnbar{padding:4px}}`;
// Night reading is presentation only: never touch native message/iframe styles.
const nightCss=`:is(.dock,.turnbar,.drawer,#stsd-fallback-message){--bg:#f9fafc;--fg:#202631;--line:#a8b0bd;--muted:#505b6c;--accent:#2159a6;color-scheme:light}.drawer .item[aria-current=true]{background:#e1ebfc}:host([data-stsd-night]) :is(.dock,.turnbar,.drawer,#stsd-fallback-message){--bg:#171b22;--fg:#e7e9ed;--line:#454d59;--muted:#aab3c1;--accent:#a3c6f5;color-scheme:dark}:host([data-stsd-night]) .item[aria-current=true]{background:#28384d}.drawer .tools{flex-wrap:wrap}.drawer .tools button[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}.dock .night-toggle{min-width:40px;padding-inline:6px;font-size:17px;line-height:1;white-space:nowrap}.dock .night-toggle[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}@media(max-width:360px){.dock .night-toggle{min-width:34px;font-size:16px;padding-inline:4px}}`;
let nightMode=false,nightToggle;
try{nightMode=localStorage.getItem(NS+':night-mode')==='1';}catch{}
const prefs={manual:"",bodyTag:'',users:false,headers:true,font:0,px:1,py:.8,float:true,retry:true,dedupe:true,auto:true};
try{
 const saved=JSON.parse(localStorage.getItem(NS+':prefs')||'{}');
 for(const k of Object.keys(prefs))if(typeof saved[k]===typeof prefs[k])prefs[k]=saved[k];
 if(!('auto' in saved)&&localStorage.getItem(NS+':night-mode')!==null)prefs.auto=false;
}catch{}
if(!validTag(prefs.bodyTag))prefs.bodyTag='';
const ruleKey=NS+':fold-rules',ruleEditors=new Set();
let rules=prefs.manual.trim()?[{start:prefs.manual.trim(),end:''}]:[];
try{
 const saved=JSON.parse(localStorage.getItem(ruleKey)||'null');
 if(Array.isArray(saved))rules=saved.filter(r=>typeof r?.start==='string'&&r.start.trim()&&typeof r.end==='string');
}catch{}
const darkMedia=globalThis.matchMedia?.('(prefers-color-scheme: dark)');
function persist(){try{localStorage.setItem(NS+':prefs',JSON.stringify(prefs));}catch{}}
function hideLaunch(){
 if(launch.hasAttribute('popover')){
  try{launch.hidePopover();}catch{}
  launch.removeAttribute('popover');
 }
 launch.hidden=true;
}
let ready=false,readyBus,stableSince=0;
function inConversation(){
 const c=context(),chat=$('#chat');
 if(!chat||!c?.chat?.length||(!c.chatId&&c.characterId==null&&c.groupId==null))return false;
 const shown=n=>{
  if(!n||!n.getClientRects().length)return false;
  for(let p=n;p&&p!==document.documentElement;p=p.parentElement){
   const st=getComputedStyle(p);
   if(p.hidden||st.display==='none'||st.visibility==='hidden'||st.opacity==='0'||p.getAttribute('aria-hidden')==='true')return false;
  }
  const r=n.getBoundingClientRect();
  return !(r.bottom<=0||r.right<=0||r.top>=innerHeight||r.left>=innerWidth);
 };
 if(!shown(chat))return false;
 return !$$('.drawer-content.openDrawer,.drawer-content.open,.drawer-content:not(.closedDrawer),#left-nav-panel.openDrawer,#right-nav-panel.openDrawer,#world_popup.openDrawer,.drawer-icon.openIcon,dialog[open],#dialogue_popup_holder,#extensionsMenu,#options,.popup.show,.popup.open,.welcomePanel').some(shown);
}
let pendingFrame=0;
function panelsChanged(){if(!globalThis.document?.body)return;
 if(reading||pendingFrame)return;
 pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;if(globalThis.document?.body)positionLaunch();});
}
function watchPanels(){
 let skinFrame=0;
 const refreshSkin=()=>{if(!skinFrame)skinFrame=setTimeout(()=>{skinFrame=0;if(root&&prefs.auto)applyNight();});};
 const themeWatch=new MutationObserver(refreshSkin);
 for(const el of [document.documentElement,document.body])themeWatch.observe(el,{attributes:true,attributeFilter:['class','style']});

 const selector='.drawer-content,.drawer-icon,.drawer,dialog,.popup,#extensionsMenu,#options,#dialogue_popup_holder,#left-nav-panel,#right-nav-panel,#world_popup,.welcomePanel';
 new MutationObserver(records=>{
  if(records.some(r=>r.target.matches?.(selector)||[...r.addedNodes,...r.removedNodes].some(n=>n.matches?.(selector))))panelsChanged();
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','open','hidden','aria-hidden']});
 for(const name of ['transitionend','animationend','toggle','click'])document.addEventListener(name,panelsChanged,true);
}
function rgbOf(v){
 if(!/^rgba?\(/i.test(v?.trim()||''))return null;
 const a=v.match(/[\d.]+/g)?.map(Number);
 return a?.length>=3&&(a.length===3||a[3]>.5)?a.slice(0,3):null;
}
function light(c){
 const [r,g,b]=c.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
}
function contrast(a,b){const x=light(a)+.05,y=light(b)+.05;return Math.max(x,y)/Math.min(x,y);}
function backdrop(n){
 for(let el=n;el;el=el.parentElement){
  const st=getComputedStyle(el),bg=rgbOf(st.backgroundColor);
  if(bg)return bg;
  if(st.backgroundImage&&st.backgroundImage!=='none')return null;
 }
 return null;
}
function legible(n){if(!prefs.auto)return;
 const bg=backdrop(n),fg=rgbOf(getComputedStyle(n).color);
 if(!bg||!fg||contrast(bg,fg)>=4.5)return;
 const ink=contrast(bg,[25,30,35])>=4.5?'#191e23':light(bg)>.179?'#000':'#fff';
 correctedInk.add(n);revealed.add(n);override(n,{color:ink,'-webkit-text-fill-color':ink});
}
function fixInk(node){if(!prefs.auto)return;
 for(const n of node.querySelectorAll('.mes_text,.mes_text :is(p,span,b,strong,em,li,blockquote,div,h1,h2,h3,h4)')){
  if(n.closest('pre,code,button,svg,script,style,details:not([open])'))continue;
  if(n.matches('.mes_text')||[...n.childNodes].some(x=>x.nodeType===3&&x.data.trim()))legible(n);
 }
}
function narrativeSource(m){
 const raw=stripThinking(sourceText(m));
 const pieces=[...raw.matchAll(/<content\b[^>]*>([\s\S]*?)<\/content\s*>/gi)].map(x=>x[1].trim()).filter(Boolean);
 return pieces.length?pieces.join('\n\n'):raw;
}
function matchesStory(actual,m){
 const wanted=comparable(storyText({mes:narrativeSource(m)}));
 if(!wanted)return false;
 if(actual.includes(wanted))return true;
 const parts=narrativeSource(m).split(/\n+|<\/p>/i).map(s=>comparable(clean(s))).filter(x=>x.length>=15);
 return parts.length>=2&&parts.every(s=>actual.includes(s))&&parts.join('').length>=wanted.length*.85;
}
// The copy is inert. Preserve paragraph blocks and emphasis without copying active attributes.
function formattedCopy(shadow,m,i){
 const raw=narrativeSource(m).replace(/<(script|style|RandomTheater|Theater|小剧场)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/```html[\s\S]*?```/gi,'').trim();
 const c=context(),safe=new Set('P BR STRONG B I EM U S BLOCKQUOTE H1 H2 H3 H4 H5 H6 UL OL LI HR PRE CODE RUBY RT DIV SPAN'.split(' '));
 let html;
 try{if(typeof c.messageFormatting==='function')html=renderReadOnly(c,i,()=>c.messageFormatting(raw,m.name,false,!!m.is_user,i,{},false));}catch{}
 const build=source=>{
  const tpl=e('template');tpl.innerHTML=source;
  for(const tag of tpl.content.querySelectorAll('script,style,svg,iframe,object,embed,template,form'))tag.remove();
  for(const el of [...tpl.content.querySelectorAll('*')]){
   if(!safe.has(el.tagName))el.replaceWith(...el.childNodes);
   else for(const attr of [...el.attributes])el.removeAttribute(attr.name);
  }
  return tpl.content;
 };
 let fragment=typeof html==='string'?build(html):null;
 if(!fragment||!matchesStory(comparable(fragment.textContent),{mes:raw}))fragment=build(raw);
 if(!fragment.textContent.trim())return false;
 const prose=e('div','story-copy');
 prose.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8';
 prose.append(fragment);
 shadow.append(prose);return true;
}

function canLaunch(){
 const c=context(),evt=(c?.eventTypes||c?.event_types)?.APP_READY;
 if(evt&&c.eventSource?.on&&readyBus!==c.eventSource){
  readyBus=c.eventSource;
  readyBus.on(evt,()=>{ready=true;requestAnimationFrame(positionLaunch);});
 }
 const blocked=$$('#loader,#loading-screen,#loading_screen,#loadingScreen,#loading-block,.loading-block,dialog[open].loader').some(n=>{
  const st=getComputedStyle(n);
  return !n.hidden&&st.display!=='none'&&st.visibility!=='hidden'&&n.getClientRects().length;
 });
 if(blocked||!c||document.readyState!=='complete'||!$('#chat')){stableSince=0;return false;}
 if(ready)return true;
 // Late installation or hosts without an APP_READY event.
 if(!$('#chat .mes[mesid]')&&!$('#send_textarea'))return false;
 if(!stableSince)stableSince=Date.now();
 return !readyBus&&Date.now()-stableSince>=1000;
}
let dragging=null,ignoreTapUntil=0;
const clamp01=v=>Math.max(0,Math.min(1,v));
function enableDrag(){
 launch.setAttribute('aria-label','小说阅读，按住拖动可移动');
 launch.title='点击阅读 · 按住拖动';
 launch.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/><path d="M6 9l3 1m6 0 3-1"/></svg>';
 launch.addEventListener('pointerdown',ev=>{
  if(ev.button!==0||ev.isPrimary===false||dragging)return;
  ignoreTapUntil=0;
  dragging={id:ev.pointerId,x:ev.clientX,y:ev.clientY,left:parseFloat(launch.style.left),top:parseFloat(launch.style.top),px:prefs.px,py:prefs.py};
  try{launch.setPointerCapture(ev.pointerId);}catch{}
 });
 window.addEventListener('pointermove',ev=>{
  const d=dragging;if(!d||d.id!==ev.pointerId)return;
  const dx=ev.clientX-d.x,dy=ev.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<7)return;
  d.moved=true;const v=globalThis.visualViewport;
  prefs.px=clamp01((d.left+dx-(v?.offsetLeft||0)-12)/Math.max(1,(v?.width||innerWidth)-68));
  prefs.py=clamp01((d.top+dy-(v?.offsetTop||0)-12)/Math.max(1,(v?.height||innerHeight)-68));
  positionLaunch();
 },true);
 function end(ev){
  const d=dragging;if(!d||d.id!==ev.pointerId)return;
  dragging=null;
  if(!d.moved)return;
  ignoreTapUntil=Date.now()+450;
  if(ev.type==='pointercancel'){prefs.px=d.px;prefs.py=d.py;positionLaunch();}else persist();
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,end,true);
 launch.addEventListener('click',ev=>{if(Date.now()<ignoreTapUntil){ev.stopImmediatePropagation();ev.preventDefault();}},true);
}
function positionLaunch(){
 if(!launch||!root)return;
 if(!root.host.isConnected)document.body.append(root.host);
 const available=canLaunch()&&!reading&&inConversation();
 const item=$('#stsd-menu-host');
 if(item){if(prefs.float||reading)item.style.setProperty('display','none','important');else item.style.removeProperty('display');}
 if(reading||!prefs.float||!available){hideLaunch();return;}
 launch.hidden=false;
 const viewport=globalThis.visualViewport;
 const w=viewport?.width||innerWidth,h=viewport?.height||innerHeight;
 const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0;
 Object.assign(launch.style,{position:'fixed',margin:'0',inset:'auto',width:'44px',minWidth:'0',height:'44px',
  left:(x+12+clamp01(prefs.px)*Math.max(0,w-68))+'px',top:(y+12+clamp01(prefs.py)*Math.max(0,h-68))+'px',
  zIndex:'2147483647',pointerEvents:'auto',visibility:'visible',opacity:'1'});
 // Use the native top layer only for the small button, never the whole idle viewport.
 if(typeof launch.showPopover==='function'){
  try{
   launch.setAttribute('popover','manual');
   if(!launch.matches(':popover-open'))launch.showPopover();
   if(launch.matches(':popover-open'))return;
  }catch{}
  launch.removeAttribute('popover');
 }
 if(root.host.parentNode!==document.documentElement)document.documentElement.append(root.host);
}
for(const obj of [globalThis,globalThis.visualViewport]){
 obj?.addEventListener?.('resize',positionLaunch);
}
globalThis.visualViewport?.addEventListener('scroll',positionLaunch);
function included(r){
 return !r.isUser&&(r.isSystem||r.isChar);
}
function navigable(r){return included(r)&&!(pairMode&&charByUser.has(r.id));}
function settingsPanel(box,updates=[]){
 const modeRow=e('label','option','阅读方式'),select=e('select','grow');
 select.id='stsd-read-mode';
 for(const [v,t] of [['char','单楼层'],['pair','U+C 合读']]){
  const o=e('option','',t);o.value=v;select.append(o);
 }
 select.value=pairMode?'pair':'char';
 select.onchange=()=>{modeSelect.value=select.value;setPairMode().catch(fail);};
 modeRow.append(select);
 const tools=e('div','tools'),nativeBtn=btn('原生阅读',()=>selectRenderMode(false)),plainBtn=btn('纯文字备用',()=>selectRenderMode(true));
 tools.append(nativeBtn,plainBtn);
 if(!updates.length){modeSelect=select;nativeModeButton=nativeBtn;staticModeButton=plainBtn;}

 const group=title=>{const d=e('details','options');d.append(e('summary','',title));box.append(d);return d};
 const field=(parent,label,key,choices)=>{
   const row=e('label','option',label),input=e(choices?'select':'input');
   if(choices){for(const [v,t] of choices){const o=e('option','',t);o.value=v;input.append(o);}input.value=prefs[key];}
   else{input.type='checkbox';input.checked=prefs[key];}
   input.dataset.pref=key;
   input.onchange=()=>{
    prefs[key]=choices?(typeof prefs[key]==='number'?Number(input.value):input.value):input.checked;
    persist();positionLaunch();applyNight();
    for(const panel of [root,settingsRoot])for(const other of panel?.querySelectorAll('[data-pref='+key+']')||[]){if(choices)other.value=prefs[key];else other.checked=prefs[key];}
    if(reading&&!busy){sync();
     if(key==='users'){const idx=resultsForDrawer().findIndex(r=>r.id===active);page=Math.floor(Math.max(0,idx)/pageSize);}
     render();if(['font','dedupe','headers'].includes(key))jump(active);}
   };row.append(input);parent.append(row);
 };
 const read=group('阅读设置');read.append(modeRow,tools);
 const floors=group('楼层显示');
 field(floors,'显示 user 楼层','users');
 floors.append(e('p','meta','仅控制目录中的 user 行，不改变章节编号或 U+C 合读。'));
 const look=group('外观设置');
 const appearance=e('label','option','外观模式'),choice=e('select');
 choice.dataset.appearance='1';
 for(const [v,label] of [['auto','跟随酒馆美化'],['day','独立日间'],['night','独立夜间']]){const o=e('option','',label);o.value=v;choice.append(o);}
 choice.value=prefs.auto?'auto':nightMode?'night':'day';
 choice.onchange=()=>setAppearance(choice.value);appearance.append(choice);look.append(appearance);
 field(look,'正文字号','font',[[0,'自动'],...[14,16,18,20,22,24,28].map(n=>[n,n+' px'])]);
 const opt=group('阅读优化');field(opt,'折叠跨章重复声明','headers');field(opt,'隐藏同楼重复内容','dedupe');field(opt,'加载失败自动重试一次','retry');
 const advanced=(title,description)=>{
  const panel=e('details','advanced'),header=e('summary','',title);
  header.append(e('small','',description));panel.append(header);opt.append(panel);return panel;
 };
 const ruleBox=advanced('手动折叠规则','收起反复出现的声明或吐槽，点开仍能查看。');
 const tagBox=advanced('自定义正文标签','目录标题抓错内容时再设置，显示正常请留空。');
 const help=e('p','meta','');
 const picker=e('select','grow'),mode=e('select','grow'),manual=e('textarea','grow'),end=e('textarea','grow');
 picker.dataset.rules='';mode.dataset.ruleMode='';manual.dataset.manual='';end.dataset.ruleEnd='';
 const addOption=(el,v,t)=>{const o=e('option','',t);o.value=v;el.append(o);};
 addOption(mode,'full','完整匹配');addOption(mode,'range','首尾匹配');addOption(mode,'tag','标签匹配');
 const line=(name,input)=>{const l=e('label','option',name);l.append(input);return l;};
 for(const input of [manual,end]){
  input.rows=2;input.maxLength=12000;
  input.style.cssText='display:block;width:100%;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:8px;margin:5px 0';
 }
 end.placeholder='声明结尾（包含末尾标点）';
 end.setAttribute('aria-label','声明结尾');
 const note=e('p','meta',''),actionsManual=e('div','tools');
 note.setAttribute('role','status');
 const format=()=>{
  end.hidden=mode.value!=='range';
  manual.placeholder=end.hidden?'粘贴完整声明，可包含多段':'声明开头';
  manual.rows=mode.value==='tag'?1:2;
  if(mode.value==='tag')manual.placeholder='填写标签名，如 tucao';
  help.textContent={full:'每次都相同？粘贴整段文字，空格和换行可以不同。',range:'中间内容会变？填写固定的开头和结尾，各至少 4 个字符，两端一起折叠。',tag:'例如 <tucao>吐槽内容</tucao>，只填 tucao。标签内的文字每次可以不同。'}[mode.value];
  manual.setAttribute('aria-label',manual.placeholder);
 };
 const saveRule=btn('保存规则',()=>commit(false)),removeRule=btn('删除规则',()=>commit(true));
 const selectRule=()=>{
  const rule=rules[Number(picker.value)];
  mode.value=rule?.tag?'tag':rule?.end?'range':'full';manual.value=rule?.start||'';end.value=rule?.end||'';
  removeRule.disabled=!rule;note.textContent='';format();
 };
 const refreshRules=index=>{
  picker.replaceChildren();addOption(picker,'-1','＋ 新建规则');
  rules.forEach((r,k)=>addOption(picker,String(k),(k+1)+' · '+(r.tag?'标签':r.end?'首尾':'完整')+' · '+r.start.slice(0,18)));
  picker.value=String(index);selectRule();
 };
 const commit=async remove=>{
  if(busy){note.textContent='请等待当前章节加载完成';return;}
  const index=Number(picker.value),next=rules.slice();
  const tag=mode.value==='tag';
  const start=tag?manual.value.trim().replace(/^<([^<>]+)>$/,'$1').toLowerCase():manual.value.trim(),stop=mode.value==='range'?end.value.trim():'';
  if(remove){
   if(!next[index]||!globalThis.confirm('删除这条声明折叠规则？'))return;
   next.splice(index,1);
  }else{
   if(tag&&!validTag(start)){note.textContent='只填一个标签名，例如 tucao';return;}
   const a=compactHeader(start),z=compactHeader(stop);
   if(!a||(mode.value==='range'&&(a.length<4||z.length<4||a===z))){
    note.textContent='完整声明不能为空。首尾需填写不同的文本，各至少 4 个非空白字符。';return;
   }
   if(next.some((r,k)=>k!==index&&!!r.tag===tag&&compactHeader(r.start)===a&&compactHeader(r.end)===z)){
    note.textContent='已有相同规则';return;
   }
   next[index<0?next.length:index]={start,end:stop,tag};
  }
  try{localStorage.setItem(ruleKey,JSON.stringify(next));}
  catch{note.textContent='本地保存失败，原规则未变';return;}
  rules=next;prefs.manual='';persist();exceptionFloors.clear();
  for(const refresh of ruleEditors)refresh(remove?-1:index<0?rules.length-1:index);
  note.textContent=remove?'已删除':'已保存 · 可选「＋ 新建规则」继续添加';
  if(reading)await jump(active);
 };
 mode.onchange=format;picker.onchange=selectRule;
 ruleEditors.add(refreshRules);refreshRules(rules.length?0:-1);
 actionsManual.append(saveRule,removeRule);
 ruleBox.append(e('p','meta','规则保存在当前浏览器，对所有聊天生效。只改变阅读显示，不修改聊天记录。'),line('选择规则',picker),line('匹配方式',mode),help,manual,end,actionsManual,note);
 const tagLabel=e('label','option','正文标签');
 const tagInput=e('input','grow'),hint=e('p','meta','');
 tagInput.dataset.bodyTag='';tagInput.placeholder='留空使用默认解析';tagInput.value=prefs.bodyTag;
 tagInput.style.cssText='min-width:0;width:48%;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;padding:6px;border-radius:6px';
 tagLabel.append(tagInput);hint.setAttribute('role','status');
 const applyTag=()=>{
  let value=tagInput.value.trim().replace(/^<([^<>]+)>$/,'$1');
  if(value&&!validTag(value)){hint.textContent='请填写单个标签名，例如 game 或 story。当前设置未更改。';return;}
  if(busy){hint.textContent='正在加载章节，请稍后再应用。';return;}
  prefs.bodyTag=value;persist();
  for(const panel of [root,settingsRoot]){
   const input=panel?.querySelector('[data-body-tag]');
   if(input){input.value=value;input.closest('details').querySelector('[data-tag-status]').textContent=value?'已应用 '+value:'已恢复默认解析';}
  }
  if(reading){sync();render();}
 };
 hint.dataset.tagStatus='';
 tagInput.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();applyTag();}};
 const tagButtons=e('div','tools');
 tagButtons.append(btn('应用',applyTag),btn('恢复默认',()=>{tagInput.value='';applyTag();}));
 tagBox.append(e('p','meta','如果目录显示了预设提示，且剧情写在 <game>正文</game> 中，请填 game。仅影响目录标题和预览，对本设备所有聊天生效。'),tagLabel,tagButtons,hint);
 const adv=group('高级设置');field(adv,'显示悬浮入口','float');
 adv.append(e('p','meta','轻触图标阅读，按住可拖动。关闭后从快捷菜单进入。'),...updates);
}
const optionsCSS=`
.advanced{border-top:1px solid var(--line);margin-top:6px;padding:4px 0}
.advanced summary small{display:block;font-size:.9em;font-weight:400;line-height:1.55;color:var(--muted);margin-top:4px}
.advanced .meta{white-space:normal;line-height:1.6;overflow-wrap:anywhere}
.advanced select{min-width:0;max-width:65%}
.advanced textarea[hidden]{display:none!important}

.launch{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;border-radius:50%!important;display:grid;place-items:center;cursor:grab;padding:0!important;background:var(--bar)!important;color:var(--bar-fg)!important}
.launch svg{pointer-events:none}
.drawer .filters .search-guide{grid-column:1/-1;font-size:12px;color:var(--muted);line-height:1.5}
.drawer .directory-actions.directory-actions{grid-template-columns:1fr 46px}
.drawer[data-follow] .head,.dock[data-follow]{background:var(--bar);color:var(--bar-fg);border-radius:var(--story-radius);padding:7px}
.drawer[data-follow] .head strong,.drawer[data-follow] .head button,.dock[data-follow] .current,.dock[data-follow] button{background:transparent;color:var(--bar-fg);border-color:currentColor}
.drawer[data-follow],.turnbar[data-follow],.drawer[data-follow] :is(select,input,button,.options){border-radius:var(--story-radius)}
.settings .tools,.settings-page .tools{display:grid!important;grid-template-columns:1fr 1fr}
.settings .tools button[aria-pressed=true],.settings-page .tools button[aria-pressed=true]{background:var(--active);border-color:var(--accent);color:var(--accent)}
.settings[data-follow] .options summary,.settings-page .options summary{color:var(--accent)}
.settings.settings{background:var(--bg);padding:8px;border-radius:var(--story-radius)}

.drawer .head{display:flex;justify-content:space-between}.drawer .filters .count:empty{display:none}.drawer .list .item .meta{letter-spacing:0}
.drawer .head:has(.back-list){display:flex;align-items:center;justify-content:space-between}
.drawer .head strong{flex:1}
.drawer .filters{position:relative}
.drawer .filters .count{grid-column:1/-1}
.drawer .directory-actions{display:grid;grid-template-columns:1fr 1fr 44px;gap:6px}
.directory-actions button{min-height:38px;padding:4px;background:var(--tile);border:0}
.drawer .settings-page,.drawer .jump-page{flex:1;overflow-y:auto;min-height:0;overscroll-behavior:contain}
.drawer .settings-page details.options{max-height:none;overflow:visible;margin-bottom:8px}
.drawer .jump-page .jumpbar{grid-template-columns:auto minmax(0,1fr) auto}
.drawer .jump-page .drawerstatus{white-space:normal;margin-top:15px}
.drawer .list{position:relative}
.drawer .list .item strong{font-size:1.06em!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}

.drawer .head strong,.dock .current,.turnbar .turns button:not(:disabled),.drawer .list .item[aria-current=true] strong,.drawer .footer button:not(:disabled){color:var(--accent)}
.drawer :is(input,select){background:var(--tile);color:var(--fg)}
.drawer input::placeholder{color:var(--muted);opacity:1}
.drawer .options .options{border:none;border-top:1px solid var(--line);border-radius:0;margin:0;max-height:none;overflow:visible;background:transparent}
.drawer .option input{min-height:20px}
.drawer .list .item .meta{color:var(--muted)}
.drawer .list .item[aria-current=true]{border-color:transparent}
.drawer .options summary{color:var(--accent)}
.drawer .drawerstatus{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.drawer{padding:12px;gap:9px;border-radius:var(--story-radius,15px)}
.drawer .head strong{font-size:18px;letter-spacing:.04em}
.drawer :is(input,select,button,.options){border-radius:var(--story-radius,10px)}
.drawer .list{gap:0;padding:0 2px}
.drawer .list .item{background:transparent;border:0;border-bottom:1px solid var(--line);border-radius:0;min-height:63px;padding:10px 12px;gap:4px}
.drawer .list .item .meta{font-size:11px;letter-spacing:.02em}
.drawer .list .item strong{font-weight:500;line-height:1.45}
.drawer .list .item[aria-current=true],.drawer .list .item:hover{background:var(--active)!important;border-radius:var(--story-radius,10px)}
.drawer .list .item[aria-current=true]{box-shadow:inset 3px 0 var(--accent)}
.drawer .head button,.drawer .footer button{border:0;background:var(--tile)}
.drawer .options{background:var(--tile);margin:0}
.drawer .options summary{padding:8px 0}
@media(max-width:420px){.drawer{padding:9px;gap:6px}.drawer .list .item{padding:9px 10px}}
.launch::backdrop{pointer-events:none;background:transparent}
.launch{padding:0 8px;white-space:nowrap;border-radius:24px;box-shadow:0 3px 16px #0004}
:host([data-launch-dark]) .launch{--bg:#222630;--fg:#fafafa;--line:#717887}
:host(:not([data-launch-dark])) .launch{--bg:#fafafa;--fg:#202631;--line:#858f9d}
.drawer .jumpbar{grid-template-columns:auto minmax(42px,1fr) auto auto;gap:4px}
.jumpbar select,.jumpbar input{padding-inline:5px}
.drawer .item strong{font-family:var(--story-font,system-ui);font-size:clamp(14px,var(--story-size,16px),22px)}
.options{border:1px solid var(--line);border-radius:9px;margin:5px 0;padding:0 10px;background:var(--bg);color:var(--fg)}
.options summary{cursor:pointer;font-weight:600;padding:10px 0}
.option{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;min-height:36px}
.option input{width:19px;height:19px;accent-color:var(--accent)}
.options .tools{display:flex;flex-wrap:wrap;margin:8px 0}
.drawer .options{max-height:32dvh;overflow:auto;flex-shrink:1}
.drawer .list{min-height:64px}
.drawer{overflow-y:auto}
@media(max-height:540px){.drawer .list{min-height:140px}}
`;
// Check source coverage independently of the native renderer's success signal.
function sourceText(m){return String(m?.mes||m?.extra?.display_text||'');}
function comparable(s){return s.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu,'');}
function storyText(m){
 const s=stripThinking(sourceText(m));
 return s.replace(/<(script|style|RandomTheater|Theater|小剧场)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
 .replace(/```html[\s\S]*?```/gi,'').replace(/<[^>]+>/g,'');
}
let verifyTimer;
const supplements=new Map();
// A reader copy belongs to its own message, never to the gap between two messages.
const maskedBodies=new Map();
function releaseCopy(i){
 const copy=supplements.get(i);
 if(copy){copy.remove();supplements.delete(i);}
 for(const b of maskedBodies.get(i)||[])restore(b);
 maskedBodies.delete(i);
}
function clearSupplements(){for(const i of [...supplements.keys()])releaseCopy(i);}
function needsRepair(node,i){
 const m=context()?.chat?.[i];
 if(!node||!m||node.dataset.stsdMissing)return true;
 if(node.querySelector('.stsd-expand'))return false;
 const bodies=outerBodies(node);
 const actual=comparable(bodies.map(b=>b.innerText||'').join(''));
 const wanted=comparable(storyText({mes:narrativeSource(m)}));
 const media=[...node.querySelectorAll('iframe,canvas,video')].some(visibleBox);
 if(!wanted)return !media&&!readableNative(node);
 if(!actual&&media)return false;
 if(!actual&&!bodies.length&&readableNative(node)&&matchesStory(comparable(node.innerText||''),m))return false;
 if(bodies.some(b=>b.querySelector('details:not([open]),[hidden]'))&&
    bodies.some(b=>[...b.querySelectorAll('details:not([open]),[hidden]')].some(el=>comparable(el.textContent).includes(wanted))))return true;
 if(matchesStory(actual,m)&&bodies.some(b=>b.getClientRects().length&&getComputedStyle(b).display!=='none')){
  return bodies.some(b=>['hidden','clip'].includes(getComputedStyle(b).overflowY)&&b.scrollHeight>b.clientHeight+2);
 }
 const preview=comparable(String(m.extra?.display_text||''));
 if(actual&&actual===preview&&preview!==wanted)return true;
 if(!actual)return !media&&!node.querySelector('.mes_text img');
 // A regex skin can transform the entire story, while the source contains metadata.
 // Do not treat an ordinary text mismatch as proof that native rendering failed.
 if(/摘要卡片|仅摘要|^摘要$/.test(actual)||node.querySelector('.mes_text [data-summary-only],.mes_text .summary-only'))return true;
 if(actual.length<Math.min(95,wanted.length*.36)&&!media)return true;
 const other=!media&&actual.length<300&&rows.find(r=>r.id!==i&&r.searchable&&r.searchable.length<=actual.length*2&&comparable(r.searchable)===actual);
 if(other)return true;
 const seq=s=>s.match(/第(\d+)章/)?.[1];
 return !!(seq(wanted)&&seq(actual)&&seq(wanted)!==seq(actual));
}
function checkHidden(id){
 for(const i of selectedIds(id)){
  let node=native(i);const m=context()?.chat?.[i];
  if(!m)continue;
  if(!node||!node.classList.contains('stsd-selected')){
   if(!node)mountMissing(i);
   focusNative(id);node=native(i);
   if(!node)continue;
  }
  const old=supplements.get(i);
  if(old&&!node.contains(old))releaseCopy(i);
  if(!needsRepair(node,i)){
   releaseCopy(i);
   fixInk(node);
   for(const body of outerBodies(node))foldHeader(body,i);
   continue;
  }
  if(supplements.has(i)){
   if(old?.originalText===outerBodies(node).map(b=>b.textContent).join(''))continue;
   // A delayed renderer may have replaced the original summary in place.
   if(!outerBodies(node).some(b=>matchesStory(comparable(b.textContent),m)&&!b.querySelector('details:not([open])')))continue;
   releaseCopy(i);
   if(!needsRepair(node,i))continue;
  }
  const block=node.querySelector('.mes_block')||node;
  const copy=e('div','stsd-prose-copy');
  copy.dataset.floor=String(i);copy.originalText=outerBodies(node).map(b=>b.textContent).join('');
  const shadow=copy.attachShadow({mode:'open'});
  if(!formattedCopy(shadow,m,i))shadow.append(document.createTextNode(stripThinking(sourceText(m))));
  const bodies=outerBodies(node);
  const sample=bodies[0]||$('#chat .mes_text')||node;
  const st=getComputedStyle(sample);
  Object.assign(copy.style,{fontFamily:st.fontFamily,fontSize:prefs.font?prefs.font+'px':st.fontSize,lineHeight:st.lineHeight,overflowWrap:'anywhere'});
  const masks=bodies.filter(b=>!b.querySelector('iframe,video,canvas,details[open],audio'));
  for(const b of masks)override(b,{display:'none'});
  maskedBodies.set(i,masks);
  supplements.set(i,copy);
  const anchor=bodies.find(b=>b.parentElement===block);
  if(anchor)anchor.after(copy);else block.append(copy);
  legible(copy);
  const prose=shadow.querySelector('.story-copy');if(prose)foldHeader(prose,i,true);
 }
}
function scheduleVerification(){
 if(verifyTimer)return;
 const token=session,id=active;
 if(!reading||fallbackNode||staticReading)return;
 verifyTimer=setTimeout(()=>{verifyTimer=null;
  if(reading&&session===token&&!busy&&active===id&&!fallbackNode&&key===chatKey(context()))checkHidden(id);
 },180);
}

darkMedia?.addEventListener?.('change',()=>applyNight());
// Read computed colors from the chat before falling back to system preferences.
function themeDark(){
 for(const el of [$('#chat .stsd-selected .mes_text'),$('#chat .stsd-selected'),$('#chat'),$('#sheld'),document.body,document.documentElement]){
  if(!el)continue;
  const style=getComputedStyle(el);
  for(const color of [style.backgroundColor,style.getPropertyValue('--SmartThemeBlurTintColor')]){
   if(!/^rgba?\(/i.test(color.trim()))continue;
   const [r,g,b,a=1]=color.match(/[\d.]+/g).map(Number);
   if(a>=.4)return .2126*r+.7152*g+.0722*b<145;
  }
 }
 return !!darkMedia?.matches;
}
const compactHeader=t=>t.replace(/\s/g,'');
const folded=new Map();
const exceptionFloors=new Set();
let repeated=new Set(),headerCache=[];
function repeatedHeaders(chat){
 if(!prefs.headers)return;
 if(headerCache.length===chat.length&&chat.every((m,i)=>headerCache[i].mes===m.mes&&headerCache[i].user===m.is_user))return;
 const counts=new Map();
 headerCache=chat.map((m,i)=>{
  let entry=headerCache[i];
  if(!entry||entry.mes!==m.mes||entry.user!==m.is_user){
   const lines=m.is_user?[]:narrativeSource(m).slice(0,12000).split(/\n|<\/p>/i).slice(0,8);
   const labels=new Set(lines.map(clean).filter(t=>t.length>=24&&/(破限|免责声明|声明|jailbreak|disclaimer|限制解除|无限制|创作须知|虚构声明|不受限制|All generated data streams are confined|This output serves exclusively as a data sample)/i.test(t)).map(compactHeader));
   entry={mes:m.mes,user:m.is_user,labels};
  }
  for(const label of entry.labels)counts.set(label,(counts.get(label)||0)+1);
  return entry;
 });
 repeated=new Set([...counts].filter(([,v])=>v>=2).map(([k])=>k));
}
function clearHeaders(){
 for(const [b,undo] of folded){b.remove();undo();}
 folded.clear();
}
// Inert parse only. Rebuild a small set of reading elements with no source attributes.
function plainMarkup(body,raw){
 if(!/<(?:section|details|summary|p|br|div|strong|span|script|style|iframe|html|blockquote|b|em|h[1-6])(?:\s|\/?>)/i.test(raw)&&!rules.some(r=>r.tag&&raw.toLowerCase().includes('<'+r.start.toLowerCase()+'>')))return;
 const tpl=e('template');tpl.innerHTML=raw;
 const safe=new Set('p br div strong b em i h1 h2 h3 h4 h5 h6 blockquote ul ol li details summary pre code hr'.split(' '));
 const fragment=document.createDocumentFragment();
 function copy(parent,root,depth){
  if(depth>100)return;
  for(const n of root.childNodes){
   if(n.nodeType===3){parent.append(document.createTextNode(n.data));continue;}
   if(n.nodeType!==1)continue;
   const name=n.localName;
   if(['script','style','noscript','svg','template','object','embed','head','link','meta'].includes(name))continue;
   if(name==='iframe'){parent.append(e('p','meta','动态小剧场请切换到原生阅读'));continue;}
   const dest=e(safe.has(name)?name:name==='section'?'div':'span');
   if(validTag(name))dest.dataset.storySource=name;
   copy(dest,n,depth+1);
   if(name==='details'&&!dest.querySelector('summary'))dest.prepend(e('summary','','小剧场'));
   parent.append(dest);
  }
 }
 copy(fragment,tpl.content,0);
 if(fragment.textContent.trim()||tpl.content.querySelector('script,style,iframe'))body.replaceChildren(fragment);
}
function ruleText(s){
 return compactHeader(s.replace(/<\/?(?:p|div|span|br|b|i|em|strong|section|blockquote|h[1-6])(?:\s[^>]*)?\s*\/?>/gi,'').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/\*\*|__|~~|[\u200b\ufeff]/g,''));
}
function tagHits(rule,body,i,text,ranges){
 const tag=rule.start.toLowerCase();
 if(!validTag(tag))return;
 const raw=sourceText(context()?.chat?.[i]);
 const re=new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+tag+'\\s*>','gi');
 const blocks=[...raw.matchAll(re)];
 if(!blocks.length)return;
 const elements=[...body.querySelectorAll('*')].filter(n=>n.localName===tag||n.dataset.storySource===tag);
 if(elements.length){
  for(const el of elements){
   if(el.closest('details,button,pre,code')||el.querySelector('iframe,details,button,script,style'))continue;
   const prefix=document.createRange();prefix.selectNodeContents(body);prefix.setEndBefore(el);
   const at=compactHeader(prefix.toString()).length,key=compactHeader(el.textContent);
   if(key&&text.startsWith(key,at))ranges.push([at,at+key.length]);
  }
  return;
 }
 // If a formatter stripped the wrapper, require unambiguous visible content.
 for(const block of blocks){
  const literal=compactHeader(block[0]);
  const key=text.includes(literal)?literal:ruleText(clean(block[1]));
  if(!key)continue;
  const pos=text.indexOf(key);
  if(pos>=0&&text.lastIndexOf(key)===pos)ranges.push([pos,pos+key.length]);
 }
}
function foldHeader(body,i){
 if(rows[i]?.isUser||exceptionFloors.has(i)||body.querySelector('.stsd-expand'))return;

 if(!rules.length&&(!prefs.headers||!repeated.size))return;

 const protectedContent='iframe,img,button,details,video,canvas,script,pre,code,style,svg,audio';
 const units=[];
 // Some themes render all disclaimer paragraphs inside one block.
 const known=key=>{
  if(repeated.has(key))return true;
  let rest=key.replace(/^声明[:：|]*/,'');
  if(!rest||rest.length<24)return false;
  if(repeated.has(rest))return true;
  if(!/^(Allgenerateddatastreamsareconfined|Thisoutputservesexclusively)/i.test(rest))return false;
  for(let k=0;k<8&&rest;k++){
   let prefix='';
   for(const label of repeated)if(label.length>prefix.length&&rest.startsWith(label))prefix=label;
   if(!prefix)return false;
   rest=rest.slice(prefix.length);
  }
  return !rest;
 };
 for(const n of body.childNodes){
  if(n.nodeType===3){
   for(const line of n.data.split(/\n/))if(line.trim())units.push({n,key:compactHeader(line)});
  }else if(n.nodeType===1){
   if(n.matches('br'))continue;
   if(n.matches(protectedContent)||n.querySelector(protectedContent))break;
   if(n.textContent.trim())units.push({n,key:compactHeader(n.textContent)});
  }
  if(!rules.length&&units.length>40)break;
 }
 // Resolve ranges within a single body. Never cross embedded media or a second start.
 const text=units.map(u=>u.key).join('');
 const bounds=new Set([0]);let offset=0;
 for(const u of units){u.from=offset;offset+=u.key.length;bounds.add(offset);}
 const ranges=[];
 // Map normalized matches back to original offsets without rewriting native markup.
 let hay=text,positions=null;
 if(rules.length&&/\*\*|__|~~|[\u200b\ufeff]/.test(text)){
  positions=[];hay='';
  for(let k=0;k<text.length;k++){
   if(/[\u200b\ufeff]/.test(text[k]))continue;
   if('*_~'.includes(text[k])&&text[k+1]===text[k]){k++;continue;}
   positions.push(k);hay+=text[k];
  }
 }
 for(const rule of rules){
  if(rule.tag){tagHits(rule,body,i,text,ranges);continue;}
  const a=ruleText(rule.start),z=ruleText(rule.end);
  if(!a||(rule.end&&!z))continue;
  let pos=0;
  while(pos<hay.length){
   const start=hay.indexOf(a,pos);
   if(start<0)break;
   pos=start+a.length;
   let stop=pos;
   if(z){
    const end=hay.indexOf(z,pos);
    if(end<0)break;
    const again=hay.indexOf(a,pos);
    if(again>=0&&again<end)continue;
    stop=end+z.length;
   }
   let left=start,right=stop;
   if(positions){
    left=positions[start];right=positions[stop-1]+1;
    const previous=start?positions[start-1]+1:0,next=positions[stop]??text.length;
    if(bounds.has(previous))left=previous;
    if(bounds.has(next))right=next;
   }
   if(!z&&(!bounds.has(left)||!bounds.has(right)))continue;
   ranges.push([left,right]);pos=stop;
  }
 }
 if(prefs.headers){
  let first=units.slice(0,8).findIndex(u=>known(u.key));
  if(first>=0){
   let last=first;
   if(first&&/^声明[:：|]*$/.test(units[first-1].key))first--;
   while(last+1<units.length&&known(units[last+1].key))last++;
   ranges.push([units[first].from,units[last].from+units[last].key.length]);
  }
 }
 if(!ranges.length)return;
 const spans=[];
 for(const range of ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
  const prev=spans[spans.length-1];
  if(!prev||prev[1]<=range[0])spans.push(range);
 }
 if(spans.reduce((sum,[a,b])=>sum+b-a,0)>=compactHeader(body.textContent).length)return;
 const undo=[];
 let anchor=null,cursor=0;
 for(const node of new Set(units.map(u=>u.n))){
  const size=compactHeader(node.textContent).length;
  const lo=cursor,hi=cursor+=size;
  if(!spans.some(([a,b])=>a<hi&&b>lo))continue;
  anchor ||= node;
  if(node.nodeType===1&&spans.some(([a,b])=>a<=lo&&b>=hi)){
   override(node,{display:'none'});undo.push(()=>restore(node));continue;
  }
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
  let at=lo,part=node.nodeType===3?node:walker.nextNode();
  while(part){
   const n=part,old=n.data;
   let short='';
   for(let j=0;j<old.length;j++){
    const ws=/\s/.test(old[j]);
    if(!spans.some(([a,b])=>(ws?at>a:at>=a)&&at<b))short+=old[j];
    if(!ws)at++;
   }
   if(short!==old){n.data=short;undo.push(()=>{if(n.data===short)n.data=old;});}
   part=walker.nextNode();
  }
 }
 if(!anchor)return;
 const unfold=()=>{for(const fn of undo)fn();};
 const b=btn(spans.length>1?'展开声明（'+spans.length+' 处）':'展开声明',()=>{unfold();b.remove();folded.delete(b);exceptionFloors.add(i);},'stsd-expand');
 b.style.cssText='color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:6px;cursor:pointer';
 anchor.before(b);folded.set(b,unfold);
}
let ownTheme;
const correctedInk=new Set();
function resetInk(){
 for(const n of correctedInk){
  const old=changed.get(n);
  for(const prop of ['color','-webkit-text-fill-color']){
   if(!old?.has(prop))continue;
   const [value,priority]=old.get(prop);
   if(value)n.style.setProperty(prop,value,priority);
   else n.style.removeProperty(prop);
   old.delete(prop);
  }
 }
 correctedInk.clear();
}
function setAppearance(value){
 resetInk();
 prefs.auto=value==='auto';
 if(!prefs.auto){nightMode=value==='night';try{localStorage.setItem(NS+':night-mode',nightMode?'1':'0');}catch{}}
 persist();applyNight();syncSkin();
 if(reading&&prefs.auto)document.querySelectorAll('#chat .stsd-selected').forEach(fixInk);
}
function syncDirectory(){
 if(ownTheme&&(prefs.auto||!reading)){ownTheme.remove();ownTheme=null;}
 if(!drawer)return;
 const header=$('#stsd-settings-host .inline-drawer-header')||$('#extensions_settings .inline-drawer-header');
 const sample=$('#chat .stsd-selected .mes_text')||$('#chat .mes_text')||$('#chat')||document.body;
 const st=getComputedStyle(sample),hs=getComputedStyle(header||document.body);
 const color=a=>'rgb('+a.join(',')+')';
 const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
 const surface=prefs.auto?backdrop(sample):null;
 const dark=prefs.auto?(surface?light(surface)<.28:themeDark()):nightMode;
 root.host.toggleAttribute("data-stsd-night",dark);
 const bg=surface&&Math.max(...surface)-Math.min(...surface)<65?surface:dark?[29,32,36]:[250,249,245];
 const neutral=dark?[235,237,239]:[33,42,47];
 const ink=prefs.auto&&rgbOf(st.color);
 const fg=ink&&contrast(ink,bg)>=4.5?ink:neutral;
 const bar=prefs.auto&&(rgbOf(hs.backgroundColor)||rgbOf(hs.getPropertyValue('--SmartThemeBlurTintColor')));
 const base=bar|| (prefs.auto&&rgbOf(hs.color)) || (dark?[151,182,224]:[102,74,47]);
 let tint=base;
 for(let i=0;i<15&&contrast(tint,bg)<4.5;i++)tint=mix(tint,fg,.22);
 const accent=bar||tint;
 const onBar=[prefs.auto&&rgbOf(hs.color),[255,255,255],[12,22,25]].find(c=>c&&contrast(c,accent)>=4.5)||[0,0,0];
 const font=prefs.auto?(st.fontFamily||hs.fontFamily||'system-ui'):'system-ui,sans-serif';
 const radius=prefs.auto?(hs.borderRadius||'8px'):'12px';
 const size=prefs.font?prefs.font+'px':prefs.auto?(st.fontSize||'16px'):'17px';
 root.host.style.setProperty('--story-size',size);root.host.style.setProperty('--story-font',font);
 const palette={'--bg':color(bg),'--fg':color(fg),'--muted':color(mix(bg,fg,.74)),'--line':color(mix(bg,fg,.19)),'--accent':color(tint),'--active':color(mix(bg,tint,.12)),'--tile':color(mix(bg,tint,.055)),'--bar':color(accent),'--bar-fg':color(onBar),'--story-radius':radius};
 for(const part of [drawer,dock,turnbar,fallbackNode,launch,settingsRoot?.querySelector('.settings')].filter(Boolean)){
  for(const [k,v] of Object.entries(palette))if(part.style.getPropertyValue(k)!==v)part.style.setProperty(k,v);
  part.style.fontFamily=font;part.style.colorScheme=dark?'dark':'light';
  part.toggleAttribute('data-follow',prefs.auto);
 }
 if(reading&&!prefs.auto){
  if(!ownTheme){ownTheme=e('style');ownTheme.id='stsd-independent';document.head.append(ownTheme);}
  const rules=`body.stsd-reading #sheld,body.stsd-reading #chat,body.stsd-reading #chat .mes.stsd-selected,body.stsd-reading #chat .stsd-selected :is(.mes_block,.mes_text,.stsd-prose-copy){background:${color(bg)}!important;color:${color(fg)}!important}
  body.stsd-reading #chat .stsd-selected :is(.mes_text,.stsd-prose-copy){font-family:${font}!important;font-size:${size}!important}
  body.stsd-reading #chat .stsd-selected .mes_text :is(p,li,blockquote,span,em,strong,b,h1,h2,h3,h4):not(pre *,code *,button *,svg *){color:${color(fg)}!important;-webkit-text-fill-color:currentColor!important;font-family:inherit!important;background-color:transparent!important}
  body.stsd-reading #chat .stsd-selected :is(.ch_name,.timestamp,.mesIDDisplay){color:${color(tint)}!important}`;
  if(ownTheme.textContent!==rules)ownTheme.textContent=rules;
 }
}
function applyNight(){
 if(!root||!nightToggle)return;
 syncDirectory();

 const value=prefs.auto?'auto':nightMode?'night':'day';
 for(const panel of [root,settingsRoot])for(const control of panel?.querySelectorAll('[data-appearance]')||[])control.value=value;
 nightToggle.hidden=prefs.auto;
 nightToggle.textContent=nightMode?'☀':'☾';
 nightToggle.title=nightMode?'切换日间':'切换夜间';
 nightToggle.setAttribute('aria-label',nightToggle.title);
}
function toggleNight(){setAppearance(nightMode?'day':'night');}
function e(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function btn(text,fn,cls){const b=e('button',cls,text);b.type='button';b.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();Promise.resolve().then(fn).catch(fail);});return b;}
function imp(n,p,v){n.style.setProperty(p,v,'important');}
function shadowHost(id,container,floating=false){const h=e('div');h.id=id;imp(h,'all','initial');imp(h,'display','block');imp(h,'box-sizing','border-box');imp(h,'writing-mode','horizontal-tb');imp(h,'direction','ltr');imp(h,'font','14px/1.5 system-ui,sans-serif');imp(h,'width','100%');imp(h,'min-width','0');if(floating){for(const [p,v] of Object.entries({position:'fixed',inset:'0',width:'auto',height:'auto','max-width':'none','max-height':'none',margin:'0',padding:'0','z-index':'2147483647','pointer-events':'none',transform:'none',background:'transparent',border:'0',overflow:'visible',visibility:'visible',opacity:'1','clip-path':'none',filter:'none',isolation:'isolate','min-height':'0','max-inline-size':'none','max-block-size':'none'}))imp(h,p,v);}else{imp(h,'margin','8px 0');imp(h,'pointer-events','auto');}const root=h.attachShadow({mode:'open'});root.append(e('style','',css));container.append(h);return root;}
let root,launch,dock,turnbar,drawer,current,status,prev,next,search,filter,floor,mark,list,count,pager,settingStatus,settingsRoot,menuRoot,drawerStatus,backPage,forwardPage;
let layerMode='normal';
function layerOn(){
 const h=root.host;
 if(typeof h.showPopover==='function'&&typeof h.hidePopover==='function'){
   try{h.setAttribute('popover','manual');if(!h.matches(':popover-open'))h.showPopover();if(h.matches(':popover-open')){layerMode='top-layer';return;}}catch(err){console.warn('[Story Directory] popover fallback',err);}
 }
 h.removeAttribute('popover');if(h.parentNode!==document.documentElement||h!==document.documentElement.lastElementChild)document.documentElement.append(h);layerMode='fixed-fallback';
}
function layerOff(){const h=root?.host;if(!h)return;try{if(h.hasAttribute('popover')&&h.matches(':popover-open'))h.hidePopover();}catch{}h.removeAttribute('popover');if(h.parentNode!==document.body)document.body.append(h);layerMode='normal';}
function ensureLayer(){if(!reading||!root)return;const h=root.host;if(layerMode==='top-layer'){try{if(h.matches(':popover-open'))return;}catch{}}else if(layerMode==='fixed-fallback'&&h.parentNode===document.documentElement&&h===document.documentElement.lastElementChild)return;layerOn();}

let reading=false,busy=false,session=0,active=-1,rows=[],cached=[],key='',marks=new Set(),page=0,lastStatus='就绪 / Ready',previousScroll=0,bound,watch,chatObserver,observedChat,refreshTimer;
const pageSize=40;
let pairMode=false,modeSelect,pairByChar=new Map(),charByUser=new Map();
// Explicit display preference is separate from role grouping and the palette.
let staticReading=false,nativeModeButton,staticModeButton;
try{staticReading=localStorage.getItem(NS+':static-reading')==='1';}catch{}
function updateRenderMode(){
 for(const panel of [root,settingsRoot]){
  const select=panel?.querySelector('#stsd-read-mode');if(!select)continue;
  select.value=pairMode?'pair':'char';select.disabled=busy;
  const buttons=panel.querySelectorAll('.tools button');
  buttons.forEach((b,i)=>{b.disabled=busy;b.setAttribute('aria-pressed',String(i===Number(staticReading)));});
 }
}
async function selectRenderMode(useStatic){
 if(busy)return;
 if(useStatic&&!staticReading&&!globalThis.confirm('纯文字备用阅读不运行动态 HTML / iframe 小剧场。后续章节将保持此模式，直到选择原生阅读。继续？'))return;
 staticReading=useStatic;
 try{localStorage.setItem(NS+':static-reading',useStatic?'1':'0');}catch{}
 updateRenderMode();if(reading&&rows[active])await jump(active);
}
try{pairMode=localStorage.getItem(NS+':pair-mode')==='1';}catch{}
function buildPairs(){pairByChar=new Map();charByUser=new Map();let u=null;for(const r of rows){if(r.systemNotice&&!r.isChar&&!r.isUser){u=null;continue;}if(r.isUser)u=r.id;else if(r.isChar||r.isSystem){if(u!==null){pairByChar.set(r.id,u);charByUser.set(u,r.id);}u=null;}}}
function canonical(id){return pairMode?(charByUser.get(id)??id):id;}
function selectedIds(id=active){const c=canonical(id),u=pairMode?pairByChar.get(c):undefined;return u===undefined?[c]:[u,c];}
async function setPairMode(){if(busy){modeSelect.value=pairMode?'pair':'char';return;}pairMode=modeSelect.value==='pair';try{localStorage.setItem(NS+':pair-mode',pairMode?'1':'0');}catch{}updateRenderMode();if(!reading)return;sync();if(rows[active])await jump(active);else render();}

const changed=new Map();
const revealed=new Set(), duplicateHidden=new Set(); let duplicateTimer; let fallbackNode=null, fallbackId=-1, fallbackMode='none', attemptedId=-1, jumpRoute='none', nativeIssue='none';
function clearDuplicates(){for(const n of duplicateHidden)restore(n);duplicateHidden.clear();}
function clearReveal(){correctedInk.clear();clearHeaders();clearSupplements();clearDuplicates();for(const n of revealed)restore(n);revealed.clear();}
function clearFallback(){if(fallbackNode){fallbackNode.remove();restore($('#chat'));}fallbackNode=null;fallbackId=-1;fallbackMode='none';}
const expands={inset:['top','right','bottom','left'],margin:['margin-top','margin-right','margin-bottom','margin-left'],padding:['padding-top','padding-right','padding-bottom','padding-left'],flex:['flex-grow','flex-shrink','flex-basis']};
function override(n,props){if(!n)return;let old=changed.get(n);if(!old){old=new Map();changed.set(n,old);}for(const [p,v] of Object.entries(props)){for(const prop of expands[p]||[p])if(!old.has(prop))old.set(prop,[n.style.getPropertyValue(prop),n.style.getPropertyPriority(prop)]);if(n.style.getPropertyValue(p)!==v||n.style.getPropertyPriority(p)!=='important')imp(n,p,v);}}
function restore(n){const old=changed.get(n);if(!old)return;for(const [p,[v,priority]] of old){if(v)n.style.setProperty(p,v,priority);else n.style.removeProperty(p);}changed.delete(n);}
function restoreAll(){clearReveal();clearFallback();for(const n of [...changed.keys()])restore(n);document.body.classList.remove('stsd-reading');}
function report(t){lastStatus=t;if(status)status.textContent=/操作失败|正在|不存在|静态格式化|只读原文|生成中|未找到|暂未就绪|HTML 小剧场/.test(t)?t:'';if(drawerStatus)drawerStatus.textContent=t;if(settingStatus)settingStatus.textContent=t;}
function fail(err){console.error('[Story Directory]',err);report('操作失败：'+(err?.message||String(err)));try{globalThis.toastr?.error?.(lastStatus,'Story Directory');}catch{}if(dock&&!dock.hidden)update();}
function generating(){return document.body?.getAttribute('data-generating')==='true';}
function load(){try{const d=JSON.parse(localStorage.getItem(NS+':'+key)||'{}');active=Number.isInteger(d.active)?d.active:-1;marks=new Set((Array.isArray(d.marks)?d.marks:[]).filter(Number.isInteger));}catch{active=-1;marks=new Set();}}
function save(){try{localStorage.setItem(NS+':'+key,JSON.stringify({active,marks:[...marks]}));}catch{}}
function sync(){const c=context();if(!Array.isArray(c?.chat))throw Error('尚未读取到聊天，请先打开角色聊天。');const k=chatKey(c);if(k!==key){exceptionFloors.clear();key=k;cached=[];page=0;load();}repeatedHeaders(c.chat);const names=characterNames(c), nameSig=JSON.stringify([...names].sort()), nextCache=[];let number=0;rows=c.chat.map((m,i)=>{const sig=[prefs.bodyTag,m?.mes,m?.name,m?.is_user,m?.is_system,m?.gen_finished,m?.extra?.model,m?.extra?.type,nameSig];const old=cached[i];const row=old&&sig.every((v,j)=>v===old.sig[j])?old.row:parseMessage(m,i,names,prefs.bodyTag);row.chapter=0;nextCache.push({sig,row});return row;});cached=nextCache;buildPairs();for(const row of rows)if(navigable(row))row.chapter=++number;if(!rows[active])active=-1;marks=new Set([...marks].filter(i=>rows[i]));return c;}
function nativeNodes(id){return $$('#chat .mes[mesid="'+id+'"]').filter(n=>!n.parentElement?.closest('.mes[mesid]'));}
function renderScore(n){return n.querySelectorAll('iframe').length*100+n.querySelectorAll('details,video,canvas').length*5;}
function native(id){const nodes=nativeNodes(id);return nodes.reverse().sort((a,b)=>{const ar=renderScore(a),br=renderScore(b);return ar>0&&br>0&&hasRawHtml(a)!==hasRawHtml(b)?Number(hasRawHtml(a))-Number(hasRawHtml(b)):br-ar;})[0]||null;}
function chapters(){const a=rows.filter(navigable);return a.length?a:rows;}
function update(){updateRenderMode();const r=rows[active];current.textContent=r?`${r.chapter?'第 '+r.chapter+' / '+chapters().length+' 章 · ':''}${r.title}`:'请选择章节';current.title=r?`#${r.id} ${r.title}`:'';if(pairMode&&r)current.textContent='U+C · '+current.textContent;if(modeSelect){modeSelect.value=pairMode?'pair':'char';modeSelect.disabled=busy;}prev.disabled=busy||!chapters().some(x=>x.id<active);next.disabled=busy||!chapters().some(x=>x.id>active);mark.disabled=busy||!r;mark.textContent=marks.has(active)?'★':'☆';mark.title=marks.has(active)?'取消收藏':'收藏';}
let directoryPage='list';
function showPage(name){
 directoryPage=name;
 for(const n of drawer.querySelectorAll('[data-page]'))n.hidden=n.dataset.page!==name;
 drawer.querySelector('.head strong').textContent=name==='list'?'章节目录':'阅读设置';
 const go=drawer.querySelector('.back-list');go.hidden=name==='list';
 drawer.classList.toggle('subpage',name!=='list');drawer.scrollTop=0;

}
function resultsForDrawer(){
 const q=search.value.trim().replace(/^＃/,'#');
 const chapter=q.match(/^(?:第\s*)?(\d+)\s*章?$/);
 if(chapter)return rows.filter(r=>r.chapter>0&&r.chapter===Number(chapter[1]));
 const exact=/^#\d+$/.test(q),seen=new Set(),out=[];
 for(const r of rows){
  if(!exact&&filter.value==='hide'&&!r.isSystem)continue;
  const kind=exact?'all':filter.value;
  let id=r.id;
  if(r.isUser&&!prefs.users){
   // A paired search hit can still locate its chapter without exposing a user row.
   if(!q||!pairMode||!charByUser.has(id)||!['chars','all'].includes(kind)||!matches(r,q,'all',marks))continue;
   id=charByUser.get(id);
  }else if(!matches(r,q,r.isUser&&kind==='chars'?'all':kind,marks))continue;
  const target=rows[id];
  if(seen.has(id))continue;
  seen.add(id);out.push(target);
 }
 return out;
}
function render(){
 const results=resultsForDrawer(),max=Math.max(0,Math.ceil(results.length/pageSize)-1);
 page=Math.max(0,Math.min(page,max));list.replaceChildren();
 for(const r of results.slice(page*pageSize,(page+1)*pageSize)){
  const b=btn('',()=>jump(r.id),'item'),ids=[r.id];
  b.disabled=busy;b.setAttribute('aria-current',String(r.id===active));
  const parts=[r.isUser?'user':r.chapter?'第 '+r.chapter+' 章':'单楼',ids.map(i=>'#'+i).join(' – ')];
  if(ids.some(i=>rows[i].isSystem))parts.push('Hide');
  if(r.theater)parts.push('小剧场');
  if(ids.some(i=>marks.has(i)))parts.push('★');
  b.append(e('span','meta',parts.join('  ·  ')),e('strong','',r.title));list.append(b);
 }
 if(!results.length)list.append(e('p','','没有匹配的楼层'));
 count.hidden=filter.value==='chars'&&!search.value.trim();
 count.textContent=count.hidden?'':'找到 '+results.length+' 条';
 pager.textContent=(page+1)+' / '+(max+1);backPage.disabled=page===0;forwardPage.disabled=page===max;update();
}
function openDrawer(){
 applyNight();drawer.hidden=false;showPage('list');
 const idx=resultsForDrawer().findIndex(r=>r.id===active);
 if(idx>=0)page=Math.floor(idx/pageSize);
 render();list.scrollTop=0;
 const item=list.querySelector('[aria-current=true]');
 if(item)list.scrollTop=Math.max(0,item.offsetTop-list.offsetTop-(list.clientHeight-item.offsetHeight)/2);
}
function closeDrawer(){drawer.hidden=true;}
const actions='#chat .mes_buttons,#chat .mes_edit_buttons,#chat .mes_edit,#chat .swipe_left,#chat .swipe_right,#chat .swipeRightBlock,#chat .swipe_left_block,#form_sheld,#send_form';
function layout(){const sh=$('#sheld'),ch=$('#chat');if(!ch)throw Error('未找到酒馆原生 #chat 容器');document.body.classList.add('stsd-reading');ensureLayer();if(sh)override(sh,{position:'fixed',inset:'0',width:'100%','max-width':'none',height:'100dvh','max-height':'none',margin:'0',transform:'none',display:'flex','flex-direction':'column','z-index':'2147482000'});override(ch,{position:sh?'relative':'fixed',inset:sh?'auto':'0',flex:'1 1 auto','min-height':'0',height:sh?'auto':'100dvh','max-height':'none',width:'100%','max-width':'900px',margin:'0 auto',padding:`calc(${Math.max(52,Math.ceil(dock.getBoundingClientRect().height)+12)}px + env(safe-area-inset-top,0px)) 8px calc(${Math.max(56,Math.ceil(turnbar.getBoundingClientRect().height)+12)}px + env(safe-area-inset-bottom,0px))`,'box-sizing':'border-box','overflow-y':'auto','overscroll-behavior':'contain','z-index':sh?'auto':'2147482000'});for(const n of $$('#top-bar,#form_sheld,#send_form,#extensionsMenu'))override(n,{display:'none'});for(const n of [$('#extensions_settings2'),$('#extensions_settings')]){const panel=n?.closest('.drawer-content');if(panel&&!panel.contains(ch))override(panel,{display:'none'});}}
// The prompt exclusion flag is read only. Reveal only the selected native message and its standard wrappers.
function revealHidden(n,display){const st=getComputedStyle(n);const props={};if(st.display==='none')props.display=display;if(st.visibility!=='visible')props.visibility='visible';if(Number(st.opacity)===0)props.opacity='1';if(st.contentVisibility==='hidden')props['content-visibility']='visible';if(st.maxHeight==='0px')props['max-height']='none';if(st.height==='0px'&&st.overflowY==='hidden'){props.height='auto';props['overflow-y']='visible';}if(Object.keys(props).length){revealed.add(n);override(n,props);}}
// Do not reveal all .mes_text descendants. Renderers can deliberately retain hidden source copies.
function visibleBox(n){if(!n)return false;const st=getComputedStyle(n);return st.display!=='none'&&st.visibility==='visible'&&Number(st.opacity)!==0&&st.contentVisibility!=='hidden'&&n.getClientRects().length>0&&n.getBoundingClientRect().height>1;}
function outerBodies(node){return $$('.mes_text',node).filter(n=>!n.parentElement?.closest('.mes_text'));}
function bodyHasContent(n){return !!(n.textContent.trim()||n.querySelector('iframe,img,video,svg,details,canvas'));}
// A renderer can append a second *entire* chapter inside the same .mes_text.
// Detect repeated sibling ranges, not repeated individual words/paragraphs. Only hide
// the earlier range when a long narrative matches and the later range has richer
// rendered content (without the leaked HTML source). Never rewrite the chat or iframe.
const SOURCE_HTML=/<\s*(?:!doctype\s+html|\/?(?:html|head|body|script|style)\b)/i;
function hasRawHtml(n){return SOURCE_HTML.test(n.textContent||'');}
// Full HTML source in a native code block can indicate a renderer has not run.
// Ordinary code samples and plain-text theaters are not treated as frontends.
function pendingHtml(node){
 if(!node?.isConnected)return false;
 return [...node.querySelectorAll('.mes_text pre, .mes_text code')].some(n=>{
   const t=n.textContent||'';
   return visibleBox(n)&&/<(?:!doctype\s+html|html\b|body\b)/i.test(t)&&/<\/body\s*>/i.test(t);
 });
}
function narrative(n){
 const excluded='pre,code,script,style,iframe,details,button,input,textarea,select,svg,video,audio,template';
 const walker=document.createTreeWalker(n,NodeFilter.SHOW_TEXT,{acceptNode(t){return t.parentElement?.closest(excluded)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}});
 let out='',t;while((t=walker.nextNode())){out+=t.data;if(out.length>50000)break;}
 return out.replace(/\s+/g,'').trim();
}
function hideDuplicate(n){if(duplicateHidden.has(n))return;duplicateHidden.add(n);override(n,{display:'none'});}
function commonPrefix(a,b){let i=0,limit=Math.min(a.length,b.length);while(i<limit&&a.charCodeAt(i)===b.charCodeAt(i))i++;return i;}
function duplicateRanges(parent){
 if(!parent||parent.matches('pre,code,details,iframe,script,style')||parent.closest('pre,code,details,iframe'))return false;
 // Do not conceal a range if doing so would leave meaningful direct text nodes behind.
 if([...parent.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.data.trim()))return false;
 const children=[...parent.children].filter(n=>!duplicateHidden.has(n)&&!n.matches('script,style,template')&&getComputedStyle(n).display!=='none');
 if(children.length<2||children.length>180)return false;
 const items=children.map(n=>({n,text:narrative(n),raw:hasRawHtml(n)?1:0,rich:renderScore(n)+(n.matches('iframe,details,video,canvas')?5:0)}));
 const combine=(start,end)=>{let text='',raw=0,rich=0;for(let i=start;i<end;i++){text+=items[i].text;raw+=items[i].raw;rich+=items[i].rich;}return {text,raw,rich};};
 for(let i=0;i<items.length-1;i++){
   const first=items[i].text;if(first.length<3)continue;
   for(let j=i+1;j<items.length;j++){
     const anchor=items[j].text;const anchorLen=Math.min(32,first.length,anchor.length);
     if(anchorLen<3||first.slice(0,anchorLen)!==anchor.slice(0,anchorLen))continue;
     const a=combine(i,j),b=combine(j,items.length);
     if(!a.raw||b.raw>=a.raw||!b.rich)continue;
     const overlap=commonPrefix(a.text,b.text);
     // Require a substantial match covering the later narrative. A repeated heading,
     // short quote or deliberate refrain alone does not qualify.
     if(overlap<180||overlap<a.text.length*.9||overlap<b.text.length*.9)continue;
     for(let k=i;k<j;k++)hideDuplicate(items[k].n);
     return true;
   }
 }
 return false;
}
function pruneDuplicateBodies(node){if(!prefs.dedupe)return;
 if(!node?.isConnected)return;
 // Include outer body siblings, then descend into native body wrappers. Avoid iframe
 // documents, collapsed theaters, and arbitrary code/HTML inside them.
 const bodies=outerBodies(node).filter(n=>visibleBox(n)&&bodyHasContent(n));
 for(const parent of new Set(bodies.map(n=>n.parentElement)))if(parent&&node.contains(parent))duplicateRanges(parent);
 const visit=(n,depth)=>{if(depth>5||duplicateHidden.has(n)||n.matches('pre,code,details,iframe,script,style,template')||getComputedStyle(n).display==='none')return;duplicateRanges(n);for(const child of [...n.children])if(child.children.length)visit(child,depth+1);};
 for(const body of bodies)visit(body,0);
}
function scheduleDuplicateCheck(){scheduleVerification();clearTimeout(duplicateTimer);const token=session,id=active;duplicateTimer=setTimeout(()=>{if(reading&&!busy&&session===token&&active===id&&fallbackId!==id){for(const floorId of selectedIds(id)){const node=native(floorId);if(node?.classList.contains('stsd-selected'))try{if(!readableNative(node)){report('原生渲染暂未就绪，可从目录重试');}else if(lastStatus==='原生渲染暂未就绪，可从目录重试'){report('原生渲染已就绪');}for(const body of outerBodies(node)){if(revealed.has(body)&&!narrative(body)&&$$('iframe,details,canvas',node).some(n=>!body.contains(n)&&visibleBox(n))){restore(body);revealed.delete(body);}}pruneDuplicateBodies(node);}catch(err){console.warn('[Story Directory] duplicate cleanup skipped:',err);}}}},100);}
function prepareNative(node){
 const nodes=new Set(Array.isArray(node)?node:[node]);
 clearFallback();layout();
 for(const n of $$('#chat .mes[mesid]').filter(n=>!n.parentElement?.closest('.mes[mesid]'))){if(nodes.has(n)){restore(n);n.classList.add('stsd-selected');revealHidden(n,'flex');}else{n.classList.remove('stsd-selected');override(n,{display:'none'});}}
 for(const n of $$(actions+',#chat #show_more_messages'))override(n,{display:'none'});
}
// Recognize real visible output even if a theme replaces .mes_text with an iframe,
// sibling container, or display:contents wrapper. Never expose its hidden source.
function readableNative(node){
 if(!node?.isConnected)return false;
 const scope=node.querySelector('.mes_block')||node;
 for(const n of $$('.mes_text,iframe,details,img,video,canvas,svg',scope)){
   if(n.matches('.mes_text')&&!bodyHasContent(n))continue;
   if(visibleBox(n))return true;
 }
 const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
 let t,seen=0;
 while((t=walker.nextNode())&&seen++<1500){
   const el=t.parentElement;if(!t.data.trim()||!el||el.closest('script,style,template,pre,code,button,.mes_buttons,.ch_name,.timestamp,.mesIDDisplay,.mes_reasoning,.mes_bias'))continue;
   if(getComputedStyle(el).visibility!=='visible')continue;
   const range=document.createRange();range.selectNodeContents(t);
   if([...range.getClientRects()].some(r=>r.width>0&&r.height>0))return true;
 }
 return false;
}
function mountMissing(i){
 const ch=$('#chat'),node=e('div','mes stsd-missing');
 node.dataset.stsdMissing='1';node.setAttribute('mesid',i);
 node.append(e('div','mes_block'));
 const next=[...ch.children].find(n=>n.matches('.mes[mesid]')&&Number(n.getAttribute('mesid'))>i);
 ch.insertBefore(node,next||null);temporaryNodes.add(node);
}
function focusNative(id){
 for(const i of selectedIds(id))if(!native(i))mountMissing(i);
 const ids=selectedIds(id),nodes=ids.map(native);if(nodes.some(n=>!n))throw Error(`原生楼层 #${ids.filter((_,i)=>!nodes[i]).join(' / #')} 未加载`);
 clearReveal();prepareNative(nodes);
 for(const node of nodes){
 if(rows[Number(node.getAttribute('mesid'))]?.isSystem){
  for(const icon of node.querySelectorAll('.ch_name .fa-ghost,.ch_name .mes_ghost,.ch_name .is_system,.mes_ghost:not(.mes),.ch_name .icon-svg-ghost')){
   if(icon.closest('.mes_text')||icon.textContent.trim()||icon.querySelector('.mes_text'))continue;
   revealed.add(icon);override(icon,{display:'none'});
  }
 }
 if(prefs.font)for(const b of node.querySelectorAll('.mes_text,.mes_text :is(p,li,blockquote,span):not(pre *,code *,button *,svg *)')){revealed.add(b);override(b,{"font-size":prefs.font+"px"});}
 // Only reveal standard wrappers when no actual rendered output is visible.
 if(!readableNative(node)){
   const bodies=outerBodies(node),block=node.querySelector('.mes_block');
   if(block)revealHidden(block,'block');
   if(!readableNative(node)&&bodies.length===1&&!node.querySelector('iframe')){
     revealHidden(bodies[0],'block');
   }
 }
 // Duplicate detection is optional presentation cleanup, never a condition of native rendering.
 try{pruneDuplicateBodies(node);}catch(err){console.warn('[Story Directory] duplicate cleanup skipped:',err);}
 // A zero-size .mes_text can be intentional or temporary. Keep the native node mounted.
 }
 return nodes[nodes.length-1];
}
// Independent reader surface: no reliance on #chat visibility, scroll position, or lazy loading.
// Native formatter returns the host's sanitized HTML. Keep it in a separate shadow tree,
// remove active elements, never evaluate scripts, and keep a literal-text fallback.
function focusFallback(id){
 clearReveal();clearFallback();
 const c=context(),ids=selectedIds(id);if(ids.some(i=>!c?.chat?.[i]))throw Error('楼层不存在');
 try{layout();for(const n of $$('#chat .mes[mesid]')){n.classList.remove('stsd-selected');override(n,{display:'none'});}for(const n of $$(actions+',#chat #show_more_messages'))override(n,{display:'none'});override($('#chat'),{display:'none'});}catch(err){console.warn('[Story Directory] fallback layout:',err);}
 const panel=e('section','surface','');panel.id='stsd-fallback-message';panel.setAttribute('aria-label','只读章节');
 Object.assign(panel.style,{position:'absolute',top:`calc(${Math.max(52,Math.ceil(dock.getBoundingClientRect().height)+12)}px + env(safe-area-inset-top,0px))`,bottom:`calc(${Math.max(56,Math.ceil(turnbar.getBoundingClientRect().height)+12)}px + env(safe-area-inset-bottom,0px))`,left:'max(6px, calc((100% - 900px)/2))',right:'max(6px, calc((100% - 900px)/2))',zIndex:'1',overflowY:'auto',overflowX:'hidden',padding:'12px',pointerEvents:'auto',overscrollBehavior:'contain',touchAction:'pan-y'});
 const note=e('p','meta','');panel.append(note);
 let allFormatted=true;for(const messageId of ids){const m=c.chat[messageId];if(ids.length>1)panel.append(e('p','meta',`${rows[messageId].isUser?'user':'C · 角色'} #${messageId}`));
 const body=e('div');const inner=body.attachShadow({mode:'open'});const style=e('style','',`:host{display:block;min-width:0;overflow-wrap:anywhere;color:inherit;font:inherit;line-height:1.75}*{box-sizing:border-box;max-width:100%} .content{white-space:normal;overflow-wrap:anywhere} .literal{white-space:pre-wrap} pre{white-space:pre-wrap;overflow-wrap:anywhere} img,video{height:auto} details{margin:.6em 0} summary{cursor:pointer} a{color:inherit}`);inner.append(style);const text=e('div','content');inner.append(text);panel.append(body);
 fallbackMode='text';const raw=m.is_user?sourceText(m):plainStory(sourceText(m));body.style.fontSize='var(--story-size,16px)';body.style.fontFamily='var(--story-font,system-ui)';inner.append(e('style','', '.content,.content :is(p,li,span,blockquote){font-size:inherit!important}'));
 if(m.is_system&&!staticReading&&formattedCopy(text,m,messageId))fallbackMode='formatted';
 if(!m.is_system&&!(staticReading&&/<details[\s>]/i.test(raw))&&typeof c?.messageFormatting==='function')try{
   {const html=renderReadOnly(c,messageId,()=>c.messageFormatting(raw,m.name,Boolean(m.is_system),Boolean(m.is_user),messageId,{},false));if(typeof html==='string'&&html.trim()){
     const tpl=document.createElement('template');tpl.innerHTML=html;
     for(const n of tpl.content.querySelectorAll('script,iframe,frame,object,embed,form,input,button,textarea,select,link,meta,base,style'))n.remove();
     for(const n of tpl.content.querySelectorAll('*')){for(const a of [...n.attributes])if(/^on/i.test(a.name)||a.name==='srcdoc'||/^(href|src|xlink:href)$/i.test(a.name)&&/^\s*javascript:/i.test(a.value))n.removeAttribute(a.name);if(n.tagName==='A'){n.removeAttribute('href');n.removeAttribute('target');}}
     for(const n of tpl.content.querySelectorAll('pre,code')){if(/<\s*(?:!doctype|html|script|style)\b/i.test(n.textContent)||/(?:\.[\w-]+\s*\{[^}]*[;:][^}]*\})/.test(n.textContent)){const target=n.closest('pre')||n;target.replaceWith(e('p','meta','[动态小剧场代码已省略；请重试原生渲染]'));}}
     text.append(tpl.content);if(text.textContent.trim()||text.querySelector('img,video,details,svg'))fallbackMode='formatted';
   }}
 }catch(err){console.warn('[Story Directory] formatter fallback:',err);nativeIssue+='; formatter-error';}
 if(fallbackMode==='text'){text.replaceChildren();text.classList.add('literal');text.textContent=stripThinking(raw)||'该楼层没有可读取的正文';
 if(m.is_system&&!m.mes)text.prepend('原消息缺少 mes，仅有显示内容。\n');
 if(m.is_system&&m.mes&&!staticReading){
   // Rebuild passive formatting only when the whole source survives.
   try{
    const tpl=e('template');tpl.innerHTML=stripThinking(raw);
    for(const details of tpl.content.querySelectorAll('details')){details.replaceWith(...details.childNodes);}
    const safe=new Set('P BR DIV SPAN STRONG B I EM U S BLOCKQUOTE H1 H2 H3 H4 H5 H6 UL OL LI HR PRE CODE RUBY RT'.split(' '));
    if([...tpl.content.querySelectorAll('*')].every(n=>safe.has(n.tagName))){
     for(const n of tpl.content.querySelectorAll('*'))for(const a of [...n.attributes])n.removeAttribute(a.name);
     if(tpl.content.childNodes.length&&comparable(tpl.content.textContent)&&comparable(tpl.content.textContent)===comparable(storyText(m)))text.replaceChildren(tpl.content);
    }
   }catch{}
 }}
 if(fallbackMode==='formatted'&&!m.is_system&&!matchesStory(comparable(text.textContent),m)&&!text.querySelector('video,img')){
   text.classList.add('literal');text.textContent=stripThinking(raw);fallbackMode='text';
 }
 if(fallbackMode==='text'&&!m.is_user)plainMarkup(text,stripThinking(raw));
 foldHeader(text,messageId,true);
 if(fallbackMode!=='formatted')allFormatted=false;}fallbackMode=allFormatted?'formatted':'text';
 note.textContent=`#${ids.join(' / #')}${rows[id]?.isSystem?' · Hide':''} · ${fallbackMode==='formatted'?'酒馆静态格式化（动态脚本未运行）':'原文模式（原生渲染不可用）'} · 不改变 Hide 状态`;
 fallbackNode=panel;fallbackId=id;root.append(panel);panel.scrollTop=0;
}
// One temporary native historical node at a time. Never push/splice chat or execute /hide or /unhide.
let temporaryNode=null;const temporaryNodes=new Set();
function removeTemporary(keepId=-1){
 const keep=new Set(Array.isArray(keepId)?keepId:[keepId]);
 for(const node of temporaryNodes){if(keep.has(Number(node.getAttribute('mesid'))))continue;
   for(const n of [...changed.keys()])if(n===node||node.contains(n)){restore(n);revealed.delete(n);}
   node.remove();temporaryNodes.delete(node);if(temporaryNode===node)temporaryNode=null;
 }
}
function renderReadOnly(c,id,fn){
 // The host's first-greeting formatter can synchronously replace chat[0].mes.
 // Preserve the original text in the same JS turn, even if native rendering throws.
 const m=c.chat[id], raw=m.mes;
 try{return fn();}finally{if(id===0&&c.chat[id]===m&&m.mes!==raw)m.mes=raw;}
}
async function loadNative(id,valid){
 if(native(id))return native(id);
 const c=context(),ch=$('#chat'),m=c?.chat?.[id];
 if(!m||!ch)throw Error('楼层数据或聊天容器不可用');
 if(typeof c.updateMessageElement!=='function'&&typeof c.addOneMessage!=='function')throw Error('当前酒馆未提供单楼层渲染接口');
 const before=new Set($$('.mes[mesid]',ch));
 let created=null;
 try{
   // Clone only the target message, retain its real ID and system flag.
   const copy=structuredClone(m);if(copy.is_system&&copy.mes&&copy.extra)delete copy.extra.display_text;
   const result=await renderReadOnly(c,id,()=>typeof c.updateMessageElement==='function'
     ?c.updateMessageElement(copy,{messageId:id})
     :c.addOneMessage(copy,{forceId:id,scroll:false,showSwipes:false}));
   created=result instanceof Element?result:result?.[0];
   if(!(created instanceof Element))created=native(id);
   if(!created||before.has(created)||!created.matches('.mes')||Number(created.getAttribute('mesid'))!==id)throw Error('原生渲染没有返回正确的楼层');
   if(!valid())throw Error('阅读已结束');
   // Maintain native structure and IDs, then let history-render listeners enhance it.
   const following=$$('.mes[mesid]',ch).find(n=>n!==created&&Number(n.getAttribute('mesid'))>id);
   if(following){if(created.nextElementSibling!==following||created.parentNode!==ch)ch.insertBefore(created,following);}
   else if(created.parentNode!==ch)ch.append(created);
   temporaryNode=created;temporaryNodes.add(created);
   return created;
 }catch(err){
   if(valid()&&created instanceof Element&&!before.has(created)&&created.matches('.mes')&&Number(created.getAttribute('mesid'))===id)created.remove();
   if(temporaryNode===created)temporaryNode=null;temporaryNodes.delete(created);
   if(valid())for(const n of $$('.mes[mesid]',ch))if(!before.has(n)&&Number(n.getAttribute('mesid'))===id)n.remove();
   throw err;
 }
}
function nativeUnavailable(id,reason){
 clearReveal();clearFallback();layout();
 for(const n of $$('#chat .mes[mesid]')){n.classList.remove('stsd-selected');override(n,{display:'none'});}
 const panel=e('section','surface','');panel.id='stsd-fallback-message';
 Object.assign(panel.style,{position:'absolute',top:`calc(${Math.max(52,Math.ceil(dock.getBoundingClientRect().height)+12)}px + env(safe-area-inset-top,0px))`,bottom:`calc(${Math.max(56,Math.ceil(turnbar.getBoundingClientRect().height)+12)}px + env(safe-area-inset-bottom,0px))`,left:'max(6px, calc((100% - 900px)/2))',right:'max(6px, calc((100% - 900px)/2))',overflowY:'auto',padding:'16px',pointerEvents:'auto'});
 panel.append(e('h3','','原生渲染暂未就绪'),e('p','','没有自动切换成静态正文，以免丢失美化和小剧场。'),e('p','meta',reason||'请重试加载。'),btn('重试原生渲染',()=>selectRenderMode(false)),btn('纯文字备用阅读',()=>selectRenderMode(true)));
 fallbackNode=panel;fallbackId=id;fallbackMode='pending';root.append(panel);
}
function focusFloor(id){
 try{focusNative(id);checkHidden(id);jumpRoute='native';return true;}
 catch(err){nativeIssue=err?.message||String(err);nativeUnavailable(id,nativeIssue);jumpRoute='native-unavailable';return false;}
}
function exit(){clearTimeout(refreshTimer);exceptionFloors.clear();clearTimeout(verifyTimer);verifyTimer=null;session++;reading=false;busy=false;applyNight();clearTimeout(duplicateTimer);restoreAll();removeTemporary();$$('#chat .stsd-selected').forEach(n=>n.classList.remove('stsd-selected'));closeDrawer();dock.hidden=true;turnbar.hidden=true;layerOff();positionLaunch();const ch=$('#chat');if(ch)ch.scrollTop=previousScroll;report('已退出阅读模式');}
async function start(){if(reading){openDrawer();return;}if(busy){report('正在打开阅读器');return;}try{sync();if(!rows.length)throw Error('请先打开有消息的聊天');if(generating())throw Error('酒馆当前报告正在生成，请结束后重试');if(!$('#chat'))throw Error('未找到原生聊天容器');previousScroll=$('#chat').scrollTop;reading=true;session++;applyNight();hideLaunch();dock.hidden=false;turnbar.hidden=false;layerOn();report('正在准备阅读…');filter.value=rows.some(included)?'chars':'all';search.value='';let target=rows[active]&&included(rows[active])?rows[active]:null;if(!target){const a=chapters(),mounted=new Set($$('#chat .mes[mesid]').map(n=>Number(n.getAttribute('mesid'))));target=[...a].reverse().find(r=>mounted.has(r.id))||a[a.length-1];}if(!target){filter.value='all';target=rows[0];}layout();render();await jump(target.id);}catch(err){if(reading)exit();fail(err);}}
async function jump(id){
 if(!reading)return;if(busy){report('正在加载楼层，请稍候，或退出阅读。');return;}
 clearTimeout(refreshTimer);clearTimeout(verifyTimer);verifyTimer=null;sync();if(!Number.isInteger(id)||!rows[id]){report('楼层不存在（从 0 开始）');return;}
 id=canonical(id);const ids=selectedIds(id);
 if(generating()){exit();fail(Error('生成中，已退出阅读'));return;}
 const token=session,k=key,oldActive=active;const valid=()=>reading&&token===session&&chatKey(context())===k;
 busy=true;attemptedId=id;jumpRoute='loading';nativeIssue='none';report(`正在加载 #${id}…`);update();for(const b of list.querySelectorAll('button'))b.disabled=true;
 try{
   // Static mode is explicitly selected and persistent; it never mounts native history.
   if(staticReading){
     removeTemporary();focusFallback(id);active=id;save();applyNight();closeDrawer();
     report(`#${id} · ${fallbackMode==='formatted'?'静态格式化':'只读原文'}（手动选择 · 持续阅读）`);
     return;
   }
   clearReveal();clearFallback();removeTemporary(ids);
   for(const node of [...temporaryNodes])if(node.dataset.stsdMissing){node.remove();temporaryNodes.delete(node);}
   const before=new Set($$('#chat .mes[mesid]'));let added=false;
   for(const floorId of ids){
     if(!valid())return;
     for(let pass=0;valid()&&!native(floorId)&&pass<(prefs.retry?2:1);pass++){
       try{await loadNative(floorId,valid);added=true;break;}
       catch(err){nativeIssue=err?.message||String(err);if(!pass&&prefs.retry)await delay(180);}
     }
   }
   if(!valid())return;
   // Reveal the selected unit before notifying renderers, including cached messages
   // that have never received their HTML frontend. Do not re-render a ready iframe.
   const nodes=ids.map(native).filter(Boolean);
   const needsHtml=nodes.some(n=>!n.querySelector('iframe')&&pendingHtml(n));
   if(added||needsHtml){
     prepareNative(nodes);
     const c=context(),event=(c.eventTypes||c.event_types||{}).MORE_MESSAGES_LOADED;
     if(event&&typeof c.eventSource?.emit==='function')try{await Promise.race([Promise.resolve(c.eventSource.emit(event)),delay(1800)]);}catch(err){console.warn('[Story Directory] history rendering listener:',err);}
     if(!valid())return;
     for(const floorId of ids)for(const n of nativeNodes(floorId))if(!before.has(n))temporaryNodes.add(n);
   }
   if(!valid())return;
   if(generating()){exit();return;}
   if(prefs.retry&&ids.some(i=>native(i)&&needsRepair(native(i),i))){
    await delay(220);
    if(!valid())return;
    // Wait for the original renderer instead of destroying its in-flight DOM.
   }
   if(!valid())return;
   if(generating()){exit();return;}
   const original=focusFloor(id);active=id;save();applyNight();if($('#chat'))$('#chat').scrollTop=0;closeDrawer();
   report(`${rows[id].chapter?'第 '+rows[id].chapter+' / '+chapters().length+' 章 · ':''}#${id}${rows[id].isSystem?' · Hide':''} · ${original?(supplements.size?'单楼只读补全 '+[...supplements.keys()].map(i=>'#'+i).join('、'):ids.some(i=>{const n=native(i);return n&&!n.querySelector('iframe')&&pendingHtml(n);})?'原生渲染 · HTML 小剧场未完成（检查渲染深度）':'原生渲染'):fallbackMode==='pending'?'原生渲染暂未就绪':fallbackMode==='formatted'?'静态格式化':'只读原文'}`);
 }catch(err){if(valid()){try{nativeUnavailable(id,err.message);active=id;closeDrawer();report('#'+id+' · 原生渲染暂未就绪');}catch{openDrawer();fail(err);}}}
 finally{if(token===session){busy=false;if(drawer.hidden)update();else render();scheduleDuplicateCheck();}}
}
function step(dir){const a=chapters();const r=dir<0?[...a].reverse().find(x=>x.id<active):a.find(x=>x.id>active);if(r)return jump(r.id);}
function buildUI(){
 root=shadowHost('stsd-root',document.body,true);launch=btn('',start,'surface launch');launch.hidden=true;enableDrag();
 dock=e('section','surface dock');dock.hidden=true;current=e('span','current','请选择章节');
 nightToggle=btn('☾',toggleNight,'night-toggle');dock.append(btn('☰ 目录',openDrawer),current,nightToggle,btn('退出',exit));
 turnbar=e('section','surface turnbar');turnbar.hidden=true;status=e('div','status','');status.setAttribute('aria-live','polite');
 const turns=e('div','turns');prev=btn('← 上一章',()=>step(-1));next=btn('下一章 →',()=>step(1));turns.append(prev,next);turnbar.append(status,turns);
 drawer=e('section','surface drawer');drawer.hidden=true;const head=e('div','head');
 head.append(btn('‹ 返回',()=>showPage('list'),'back-list'),e('strong','','章节目录'),btn('完成',closeDrawer));
 const actionsRow=e('div','directory-actions');
 actionsRow.append(btn('阅读设置',()=>showPage('settings')));
 const filters=e('div','filters');search=e('input','grow');search.type='search';search.placeholder='搜索标题、正文或编号';search.enterKeyHint='search';
 search.setAttribute('aria-label','搜索标题或正文，数字定位章节，井号加数字定位楼层');
 search.addEventListener('keydown',ev=>{
  if(ev.key!=='Enter'||ev.isComposing)return;
  ev.preventDefault();const results=resultsForDrawer();
  if(results.length===1){search.blur();jump(results[0].id);}else{render();search.blur();}
 });filter=e('select');for(const [value,text] of [['chars','小说章节'],['hide','Hide 楼层'],['all','全部楼层'],['theater','小剧场'],['marks','收藏']]){const o=e('option','',text);o.value=value;filter.append(o);}search.addEventListener('input',()=>{page=0;render();list.scrollTop=0;});filter.addEventListener('change',()=>{page=0;render();list.scrollTop=0;});filters.append(search,filter,e('div','search-guide','输入 302 找第 302 章，输入 #593 找第 593 楼'));
 mark=btn('☆',()=>{if(active>=0){marks.has(active)?marks.delete(active):marks.add(active);save();update();}});actionsRow.append(mark);
 count=e('div','meta count');drawerStatus=e('div','drawerstatus');drawerStatus.setAttribute('aria-live','polite');list=e('div','list');pager=e('span','meta');const footer=e('div','row space footer');backPage=btn('上一页',()=>{page--;render();list.scrollTop=0;});forwardPage=btn('下一页',()=>{page++;render();list.scrollTop=0;});footer.append(backPage,pager,forwardPage);const config=e('div','settings-page');
 settingsPanel(config);
 config.querySelector('details').open=true;
 
 for(const n of [filters,actionsRow,list,footer])n.dataset.page='list';
 config.dataset.page='settings';
 filters.append(count);drawer.append(head,filters,actionsRow,list,footer,config);showPage('list');root.append(e('style','',optionsCSS));root.append(e('style','',nightCss),launch,dock,turnbar,drawer);applyNight();positionLaunch();
 // Keep reading padding correct if status or mobile viewport changes the bar height.
 if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(()=>{if(reading&&fallbackId<0)try{layout();}catch{}});ro.observe(dock);ro.observe(turnbar);}
}

// Explicit single-extension update. Never invoke the bulk updater or change Git remotes.
let selfUpdating=false, selfUpdatePendingReload=false;
async function updateOnlyThisPlugin(button, updateStatus, reloadButton){
 if(selfUpdating||selfUpdatePendingReload)return;
 if(reading||generating()){updateStatus.textContent='请先退出阅读或结束生成，再更新。';return;}
 selfUpdating=true;button.disabled=true;button.textContent='正在更新本插件…';
 updateStatus.textContent='正在连接酒馆服务端与 Git 仓库，不检查其他扩展。';
 try{
  const discovered=await fetch('/api/extensions/discover',{cache:'no-store',credentials:'same-origin'});
  if(!discovered.ok)throw Error('无法读取本地扩展列表（HTTP '+discovered.status+'）');
  const entries=await discovered.json();
  if(!Array.isArray(entries))throw Error('酒馆返回的扩展列表格式不受支持');
  const own=entries.filter(x=>typeof x?.name==='string' && /^third-party\/SillyTavern-Story-Directory$/i.test(x.name) && ['local','global'].includes(x.type));
  if(own.length!==1)throw Error('无法唯一识别本插件的 Git 安装目录，请使用标准仓库名称安装或手动更新');
  const target=own[0];const extensionName=target.name.slice('third-party/'.length);
  const c=context();let headers;
  if(typeof c?.getRequestHeaders==='function')headers=c.getRequestHeaders();
  else {const core=await import('/script.js');if(typeof core.getRequestHeaders!=='function')throw Error('当前酒馆版本未提供更新所需的请求接口');headers=core.getRequestHeaders();}
  const response=await fetch('/api/extensions/update',{method:'POST',headers,credentials:'same-origin',body:JSON.stringify({extensionName,global:target.type==='global'})});
  if(!response.ok){const detail=(await response.text()).trim().slice(0,300);throw Error('HTTP '+response.status+(detail?' · '+detail:''));}
  const data=await response.json();
  if(typeof data?.isUpToDate!=='boolean')throw Error('无法确认服务端更新结果，请查看终端日志');
  let diskVersion='';
  try{const res=await fetch('/scripts/extensions/'+target.name.split('/').map(encodeURIComponent).join('/')+'/manifest.json',{cache:'no-store',credentials:'same-origin'});if(res.ok){const manifest=await res.json();if(typeof manifest.version==='string')diskVersion=manifest.version;}}catch{}
  const mismatch=diskVersion&&diskVersion!==VERSION;
  if(data.isUpToDate&&diskVersion===VERSION){updateStatus.textContent='当前已是最新版本 v'+VERSION+'（当前 Git 分支）。';return;}
  selfUpdatePendingReload=true;reloadButton.hidden=false;
  updateStatus.textContent=(mismatch?'本地文件版本 v'+diskVersion+'，当前运行 v'+VERSION+'。':data.isUpToDate?'Git 仓库已是最新，请刷新确认运行版本。':'Git 更新成功。')+' 请在方便时刷新酒馆。';
 }catch(err){console.error('[Story Directory] Single update failed',err);updateStatus.textContent='更新未确认：'+(err?.message||String(err))+'。请检查 Termux/GitHub 网络、权限或服务端日志；未请求更新其他扩展。';}
 finally{selfUpdating=false;button.disabled=selfUpdatePendingReload;button.textContent=selfUpdatePendingReload?'等待刷新':'🔄 仅更新此插件';}
}
function syncSkin(){syncDirectory();updateRenderMode();}
const skinCSS=`.settings{padding:0;border:none;background:transparent;display:block;color:var(--fg)}
.settings>summary{padding:10px 2px;cursor:pointer;font-weight:600;list-style:none}
.settings>summary::-webkit-details-marker{display:none}
.settings>summary:after{content:'⌄';float:right}
.settings[open]>summary:after{content:'⌃'}
.settings .options{margin:0;border:0;border-top:1px solid var(--line);border-radius:0;padding:0 4px}
.settings button,.settings select{color:inherit;background:transparent;border:1px solid var(--line);min-height:38px}
.settings option{background:Canvas;color:CanvasText}
.settings .status{display:block;padding:5px 0;opacity:.8}
.settings .option input{min-height:20px}
`;
function entrances(){const settings=$('#extensions_settings2')||$('#extensions_settings');if(settings&&!$('#stsd-settings-host')){const wrap=e('div','inline-drawer');wrap.id='stsd-settings-host';
 const header=e('div','inline-drawer-toggle inline-drawer-header');
 header.append(e('b','','剧情阅读器'),e('div','inline-drawer-icon fa-solid fa-circle-chevron-down down'));
 const content=e('div','inline-drawer-content');content.style.display='none';
 wrap.append(header,content);settings.append(wrap);
 if(!globalThis.jQuery)header.onclick=()=>{content.style.display=content.style.display==='none'?'block':'none';};
 settingsRoot=shadowHost('stsd-controls',content);const box=e('div','settings');settingStatus=e('span','status',lastStatus);const updateStatus=e('div','status');updateStatus.setAttribute('role','status');updateStatus.setAttribute('aria-live','polite');const reloadButton=btn('刷新酒馆以应用更新',()=>{if(reading||generating()){updateStatus.textContent='请先退出阅读或结束生成，再刷新。';return;}if(globalThis.confirm('刷新酒馆？请先保存未完成的编辑或输入。'))location.reload();});reloadButton.hidden=true;const updateButton=btn('🔄 仅更新此插件',()=>updateOnlyThisPlugin(updateButton,updateStatus,reloadButton));const config=e('div');
 settingsPanel(config,[e('p','meta','v'+VERSION),updateButton,updateStatus,reloadButton,settingStatus]);
 box.append(config);settingsRoot.append(e('style','',optionsCSS+skinCSS),box);syncSkin();}
 const menu=$('#extensionsMenu');
 if(menu&&!$('#stsd-menu-host')){
  const item=e('div','list-group-item flex-container flexGap5 interactable');
  item.id='stsd-menu-host';item.tabIndex=0;item.setAttribute('role','button');
  const icon=e('i','fa-solid fa-book-open extensionsMenuExtensionButton');icon.setAttribute('aria-hidden','true');
  item.append(icon,e('span','','小说阅读'));
  item.addEventListener('click',()=>start());
  item.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();item.click();}});
  menu.append(item);positionLaunch();
 }
}
function bind(){const c=context();if(!c?.eventSource?.on||bound===c.eventSource)return;bound=c.eventSource;const events=c.eventTypes||c.event_types||{};for(const n of ['CHAT_CHANGED','MESSAGE_DELETED','MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_RECEIVED','MESSAGE_SENT','MORE_MESSAGES_LOADED'])if(events[n])bound.on(events[n],()=>{if(n==='CHAT_CHANGED'||n==='MESSAGE_DELETED'){if(reading)exit();cached=[];key='';if(n==='MESSAGE_DELETED'){marks.clear();active=-1;}}else if(reading&&!busy){clearTimeout(refreshTimer);const refreshSession=session;refreshTimer=setTimeout(()=>{if(!reading||busy||refreshSession!==session)return;try{sync();if(rows[active]){if(fallbackId!==active){const ns=selectedIds().map(native);if(ns.every(Boolean)&&ns.some(n=>!n.classList.contains('stsd-selected')))focusNative(active);else scheduleDuplicateCheck();}if(!drawer.hidden)render();else update();}}catch(err){exit();fail(err);}},100);}});}
function observe(){const ch=$('#chat');if(ch!==observedChat){chatObserver?.disconnect();observedChat=ch;if(ch){chatObserver=new MutationObserver(records=>{
 if(!reading||busy||fallbackId===active)return;
 for(const r of records)if(r.target===ch&&r.type==='childList'){
  const ids=selectedIds();
  for(const n of r.addedNodes)if(n.nodeType===1&&n.matches('.mes[mesid]')&&n.parentNode===ch&&!ids.includes(Number(n.getAttribute('mesid')))){
   n.classList.remove('stsd-selected');override(n,{display:'none'});
  }
 }
 if(records.every(r=>r.type==='attributes')){
  if(records.some(r=>r.target.closest('.stsd-selected')))scheduleVerification();
  return;
 }
 if(records.some(r=>r.target===ch&&r.type==='childList')){if(rows[active]){const ns=selectedIds().map(native);if(ns.every(Boolean)){try{if(ns.some(n=>!n.classList.contains('stsd-selected')))focusFloor(active);else scheduleDuplicateCheck();}catch(err){console.warn('[Story Directory] native refresh:',err);}}else scheduleVerification();}else{exit();report('聊天界面已变化，请重新进入阅读');}}
 else if(records.some(r=>{const node=r.target.nodeType===Node.ELEMENT_NODE?r.target:r.target.parentElement;return node?.closest('.stsd-selected');}))scheduleDuplicateCheck();
 });chatObserver.observe(ch,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["open","class","style","hidden"]});}}}

function boot(){try{if(!document.body)return;if(!root&&document.getElementById('stsd-root'))return;if(!root){buildUI();watchPanels();}entrances();if(!reading){positionLaunch();}bind();observe();if(reading){ensureLayer();}if(reading&&generating()){exit();report('检测到酒馆生成，已退出阅读');}}catch(err){fail(err);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
setInterval(boot,1000);
document.addEventListener('keydown',ev=>{if(reading&&ev.key==='Escape'){ev.preventDefault();if(!drawer.hidden){if(directoryPage==='list')closeDrawer();else showPage('list');}else exit();}},true);
document.addEventListener('click',ev=>{if(reading&&ev.target instanceof Element&&ev.target.closest(actions)){ev.preventDefault();ev.stopImmediatePropagation();}},true);
})();
