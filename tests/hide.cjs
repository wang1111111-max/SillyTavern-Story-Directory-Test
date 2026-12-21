const {JSDOM}=require('jsdom'),fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2]||'index.js','utf8');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(width){
 const dom=new JSDOM('<body><div id="extensions_settings" style="color:rgb(245, 240, 220)"></div><div id="extensionsMenu" style="display:none"></div><div id="sheld"><div id="chat"></div></div></body>',{url:'https://example.invalid',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,d=w.document,ch=d.querySelector('#chat');
 try{
 w.innerWidth=width;w.structuredClone=structuredClone;w.confirm=()=>true;
 const proto=w.HTMLElement.prototype;
 if(width===390){
  const matches=proto.matches;
  proto.matches=function(sel){return sel===':popover-open'?!!this.openLayer:matches.call(this,sel)};
  proto.showPopover=function(){assert(this.isConnected);this.openLayer=true;};
  proto.hidePopover=function(){this.openLayer=false;};
 }
 proto.getClientRects=()=>[{width:100,height:80}];
 proto.getBoundingClientRect=()=>({height:65,width:150});
 w.Range.prototype.getClientRects=proto.getClientRects;
 Object.defineProperty(proto,'innerText',{get(){return this.textContent}});
 const full='第一段'+('完整正文'.repeat(100))+'最后一句';
 const chat=[{name:'A',mes:'开头'},{name:'U',is_user:true,mes:'用户原文',is_system:true},{name:'B',is_system:true,mes:full,extra:{display_text:'摘要卡片'}},{name:'A',mes:'原生正常',is_system:true},{name:'A',mes:'结束'},{name:'A',mes:'历史楼层',is_system:true}];
 for(let i=0;i<700;i++)chat.push({name:'U',is_user:true,mes:'问题'+i},{name:'A',mes:'第'+(i+7)+'章正文末尾'});
 const declaration='免责声明：这是完全虚构的故事，所有人物及事件均为虚构，与现实世界无关。';
 chat[597].mes=declaration+'\n唯一内容甲';chat[599].mes=declaration+'\n唯一内容乙';
 ch.style.backgroundColor='rgb(30, 31, 32)';
 chat[601].mes='<Scene_Title>章节</Scene_Title><content><p>段落一</p><p><strong>段落二</strong></p></content><summary>摘要</summary>';chat[601].is_system=true;
 for(const i of [401,402,403,404])chat[i]={name:i%2?'U':'A',is_user:!!(i%2),is_system:true,mes:i%2?'独特用户问题'+i:'<content>原文'+i+'</content><summary>剧情总结</summary>'};
 const original=JSON.stringify(chat);
 chat.forEach(m=>{if(m.extra)Object.freeze(m.extra);Object.freeze(m)});Object.freeze(chat);
 function row(i,content){const n=d.createElement('div');n.className='mes';n.setAttribute('mesid',i);n.setAttribute('is_system',!!chat[i].is_system);n.innerHTML='<div class="mes_block"><div class="mes_text">'+content+'</div></div>';return n}
 chat.slice(0,5).forEach((m,i)=>ch.append(row(i,i===2?'<details><summary>#2 12:20 摘要卡片</summary>'+full+'</details>':m.mes+(i===3?'<iframe></iframe>':''))));
 const white=ch.children[3].querySelector('.mes_text');
 white.style.cssText='background-color: rgb(255,255,255); color: rgb(240,230,205)';
 const ghost=d.createElement('i');ghost.className='fa-ghost';const name=d.createElement('div');name.className='ch_name';name.append(ghost);ch.children[3].prepend(name);
 const initial=[...ch.children], frame=ch.querySelector('iframe');let calls=0;
 const c={chat,chatId:'test',name2:'A',updateMessageElement(m,{messageId}){assert.notEqual(m,chat[messageId]);
 if([402,404].includes(messageId))return row(messageId,'<h2>重排后的标题</h2><blockquote>美化后的正文'+messageId+'</blockquote><iframe style="visibility:visible;opacity:1"></iframe>');
 if(messageId===601)return row(messageId,'<p>段落一</p><p><strong>段落二</strong></p>');
 if(messageId===593)return row(593,'第32章正文末尾');
 if(messageId===595)throw Error('历史接口不可用');
 if(messageId===597)return row(messageId,'<p>'+declaration+'</p><p>唯一内容甲</p>');
 if(messageId>5)return row(messageId,m.mes);if(!calls++)throw Error('模拟失败');return row(messageId,m.mes)}};
 let ready;
 if(width!==320){c.eventTypes={APP_READY:'ready'};c.eventSource={on(name,cb){if(name==='ready')ready=cb;}};}
 const loader=d.createElement('div');loader.id='loader';d.body.append(loader);
 w.SillyTavern={getContext:()=>c};w.eval(source);await wait(10);
 const root=d.getElementById('stsd-root').shadowRoot,q=s=>root.querySelector(s),click=async el=>{assert(el);el.click();await wait(30)};
 let byChapter=false;
 const jump=async id=>{
  const input=q('.filters input');input.value=(byChapter?'':'#')+id;
  input.dispatchEvent(new w.Event('input'));input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter'}));
  await wait(40);input.value='';input.dispatchEvent(new w.Event('input'));
 };
 const body=()=>!q('#stsd-fallback-message')?[...ch.querySelectorAll('.stsd-selected')].map(n=>n.querySelector('.stsd-prose-copy')?.shadowRoot.textContent||n.querySelector('.mes_text')?.textContent||'').join(''):[...root.querySelectorAll('#stsd-fallback-message div')].map(n=>n.shadowRoot?.querySelector('.content')?.textContent||'').join('');
 assert(q('.launch').hidden);
 if(ready)ready();await wait(40);assert(q('.launch').hidden);
 loader.remove();w.dispatchEvent(new w.Event('resize'));
 if(!ready){await wait(1100);w.dispatchEvent(new w.Event('resize'));}
 assert.equal(d.querySelector('#stsd-menu-host').style.display,'none');
 assert(!q('.launch').hidden);assert.equal(parseFloat(q('.launch').style.left),width-56);
 assert.equal(d.querySelector('#extensionsMenu .list-group-item').textContent,'小说阅读');
 if(width===390)assert(q('.launch').openLayer);
 const preset=d.createElement('div');preset.className='drawer-content openDrawer';d.body.append(preset);await wait(60);assert(q('.launch').hidden);
 preset.style.display='none';await wait(60);assert(!q('.launch').hidden);
 const modal=d.createElement('dialog');modal.open=true;d.body.append(modal);await wait(60);assert(q('.launch').hidden);
 modal.remove();await wait(60);assert(!q('.launch').hidden);
 d.querySelector('.inline-drawer-header').style.backgroundColor='rgb(64,165,153)';
 await click(q('.launch'));assert(q('.launch').hidden);assert(!q('.launch').openLayer);assert(q('.count').hidden);await jump(2);await wait(310);
 if(process.argv[2]){await jump(593);console.log(width,'before',q('.current').textContent,ch.querySelector('.stsd-selected')?.textContent);return;}
 assert.equal(body(),full);assert.equal(q('.list').children.length,40);
 assert.equal(root.querySelectorAll('.drawer .settings-page details').length,5);
 await click(q('.turns button:last-child'));assert.equal(ch.querySelector('.stsd-selected').getAttribute('mesid'),'3');assert.equal(ch.querySelector('iframe'),frame);assert(!q('#stsd-fallback-message'));
 assert.equal(ghost.style.display,'none');
 assert.equal(white.style.color,'rgb(25, 30, 35)');
 assert.equal(q('.drawer').style.getPropertyValue('--bg'),'rgb(255,255,255)');
 assert.notEqual(q('.drawer').style.getPropertyValue('--accent'),'rgb(255,255,255)');assert(!root.host.hasAttribute('data-stsd-night'));
 const appearance=q('[data-appearance]'),changeTheme=v=>{appearance.value=v;appearance.dispatchEvent(new w.Event('change'));};
 assert.equal(q('.drawer').style.getPropertyValue('--bar'),'rgb(64,165,153)');
 changeTheme('night');assert.equal(q('.drawer').style.getPropertyValue('--bg'),'rgb(29,32,36)');assert(d.querySelector('#stsd-independent'));
 assert.notEqual(q('.drawer').style.getPropertyValue('--bar'),'rgb(64,165,153)');
 await click(q('.night-toggle'));assert.equal(appearance.value,'day');
 changeTheme('auto');assert(!d.querySelector('#stsd-independent'));assert(q('.night-toggle').hidden);
 // A wallpaper prevents resolving an opaque background.
 const targets=[...ch.querySelectorAll('.mes_text')];
 const wallSaved=targets.map(el=>[el.style.backgroundColor,el.style.backgroundImage]);
 for(const el of targets){el.style.backgroundColor='transparent';el.style.backgroundImage='url(wallpaper.png)';}
 const followed=mode=>{
  changeTheme(mode);changeTheme('auto');
  return ['.drawer','.dock','.turnbar'].map(sel=>['--bg','--fg','--bar','--accent','--tile','--line'].map(k=>q(sel).style.getPropertyValue(k)));
 };
 const dayPath=followed('day'),nightPath=followed('night');
 assert.deepEqual(dayPath,nightPath);
 assert.deepEqual(dayPath[0],dayPath[2]);
 targets.forEach((el,i)=>{[el.style.backgroundColor,el.style.backgroundImage]=wallSaved[i];});
 changeTheme('auto');
 const box=ch.querySelector('[mesid="3"] .mes_text');
 box.firstChild.data='仅摘要';frame.style.cssText='opacity:1;visibility:visible';await wait(360);
 assert.equal(ch.querySelector('.stsd-prose-copy')?.shadowRoot.textContent,'原生正常');
 assert.equal(ch.querySelector('iframe'),frame);
 box.firstChild.data='原生正常';await wait(350);assert(!ch.querySelector('.stsd-prose-copy'));
 const originalBody=ch.querySelector('[mesid="2"] .mes_text'),saved=originalBody.firstChild;
 originalBody.replaceChildren('摘要卡片');await jump(2);await wait(300);assert.equal(body(),full);
 originalBody.replaceChildren(saved);
 await jump(5);await wait(350);assert.equal(calls,2);assert.equal(ch.children.length,6);
 byChapter=true;
 await click(q('.dock button'));const search=q('.filters input');search.value='#593';search.dispatchEvent(new w.Event('input'));
 assert.match(q('.list button').textContent,/第 302 章/);await click(q('.list button'));await wait(450);assert.equal(body(),'第300章正文末尾');
 await jump(302);await wait(450);assert.equal(body(),'第300章正文末尾');assert.match(q('.current').textContent,/第 302 /);
 await jump(303);await wait(450);assert.equal(body(),'第301章正文末尾');
 await jump(304);await wait(320);assert(ch.querySelector('.stsd-expand'));assert.equal(ch.querySelector('.mes[mesid="597"] p').style.display,'none');
 await click(ch.querySelector('.stsd-expand'));assert.equal(ch.querySelector('.mes[mesid="597"] p').style.display,'');
 byChapter=false;await jump(601);await wait(380);
 assert(ch.querySelector('.stsd-selected .mes_text strong'));assert(!q('#stsd-fallback-message'));
 ch.querySelector('.stsd-selected .mes_text').textContent='仅摘要';await wait(360);
 assert(ch.querySelector('.stsd-selected .stsd-prose-copy').shadowRoot.querySelector('p strong'));
 await jump(3);
 const font=q('[data-pref=font]');font.value='22';font.dispatchEvent(new w.Event('change'));await wait(100);assert.equal(box.style.fontSize,'22px');
 const mode=q('#stsd-read-mode');mode.value='pair';mode.dispatchEvent(new w.Event('change'));await wait(30);await jump(1);await wait(300);assert.equal(body(),'用户原文'+full);
 assert(!q('#stsd-fallback-message'));
 await jump(401);await wait(350);
 const verifyPair=(u,c)=>{
  const selected=[...ch.querySelectorAll('.stsd-selected')];
  assert.deepEqual(selected.map(n=>Number(n.getAttribute('mesid'))),[u,c]);
  assert.equal(selected[0].nextElementSibling,selected[1]);
  assert.equal(selected[0].querySelector('.mes_text').textContent,'独特用户问题'+u);
  assert.equal(selected[1].querySelector('blockquote').textContent,'美化后的正文'+c);
  assert(selected[1].querySelector('iframe'));assert(!ch.querySelector('.stsd-prose-copy'));assert(!q('#stsd-fallback-message'));
 };
 verifyPair(401,402);
 await click(q('.dock button'));search.value='独特用户问题401';search.dispatchEvent(new w.Event('input'));
 assert.equal(root.querySelectorAll('.list button').length,1);assert.match(q('.list button').textContent,/#401 – #402/);
 search.value='';search.dispatchEvent(new w.Event('input'));await click(q('.head button:last-child'));await click(q('.dock button'));
 assert.equal(root.querySelectorAll('.list button[aria-current=true]').length,1);
 await click(q('.directory-actions button:first-child'));assert(q('.list').hidden);assert(!q('.settings-page').hidden);
 await click(q('.back-list'));assert(!q('.list').hidden);await click(q('.head button:last-child'));
 await click(q('.turns button:last-child'));await wait(350);verifyPair(403,404);
 await jump(1);await wait(330);
 await click(q('.tools button:last-child'));assert.equal(body(),'用户原文'+full);
 await click(q('.dock button:last-child'));assert.equal(JSON.stringify(chat),original);
 assert.equal(ghost.style.display,'');assert.equal(white.style.color,'rgb(240, 230, 205)');assert.equal(box.style.fontSize,'');assert.deepEqual([...ch.children],initial);assert.equal(ch.querySelector('details').open,false);assert.equal(ch.querySelector('[mesid="2"]').getAttribute('is_system'),'true');
 assert(!q('#stsd-fallback-message'));assert(initial.every(n=>!n.style.display));const settings=d.querySelector('#stsd-controls').shadowRoot;
 assert.equal(d.querySelectorAll('#stsd-settings-host.inline-drawer > .inline-drawer-header.inline-drawer-toggle').length,1);
 assert.equal(settings.querySelectorAll('.settings > button').length,0);
 assert.equal(q('.drawer').style.getPropertyValue('--fg'),'rgb(235,237,239)');
 assert.equal(settings.querySelectorAll('details.options').length,5);
 const parent=settings.querySelector('.settings');const pane=d.querySelector('#stsd-settings-host .inline-drawer-content');
 assert.equal(pane.style.display,'none');await click(d.querySelector('#stsd-settings-host .inline-drawer-header'));assert.equal(pane.style.display,'block');
 assert.equal(parent.style.getPropertyValue('--fg'),q('.drawer').style.getPropertyValue('--fg'));
 assert.equal(settings.querySelector('#stsd-read-mode').value,'pair');
 assert.equal(settings.querySelector('.tools button:last-child').getAttribute('aria-pressed'),'true');
 assert(!settings.querySelector('[data-pref=side],[data-pref=offset]'));
 const drag=q('.launch');
 for(const [event,x,y] of [['pointerdown',width-40,620],['pointermove',80,220],['pointerup',80,220]])drag.dispatchEvent(new w.MouseEvent(event,{clientX:x,clientY:y,bubbles:true,composed:true}));
 await click(drag);assert(q('.dock').hidden);assert.equal(parseFloat(drag.style.left),64);
 const savedPrefs=JSON.parse(w.localStorage.getItem('st-story-dir-test:prefs'));assert(savedPrefs.px>0&&savedPrefs.px<1);
 
 assert(!q('.launch').hidden);
 if(width===390)assert(q('.launch').openLayer);
 await click(settings.querySelector('[data-pref=float]'));assert(q('.launch').hidden);assert(!q('.launch').openLayer);assert.equal(d.querySelector('#stsd-menu-host').style.display,'');
 await click(settings.querySelector('[data-pref=float]'));assert(!q('.launch').hidden);
 await click([...settings.querySelectorAll('button')].find(n=>n.textContent.includes('找回悬浮入口')));
 assert.equal(q('.launch').style.left,'12px');assert(!q('.launch').hidden);
 w.innerHeight=310;w.dispatchEvent(new w.Event('resize'));assert(parseFloat(q('.launch').style.top)<266);
 root.host.remove();w.dispatchEvent(new w.Event('resize'));assert(root.host.isConnected);
 assert([...settings.querySelectorAll('button')].some(n=>n.textContent.includes('仅更新此插件')));
 let target;
 c.getRequestHeaders=()=>({});
 w.fetch=async (url,opts)=>({ok:true,json:async()=>{
  if(url.endsWith('discover'))return ['SillyTavern-Story-Directory','SillyTavern-Story-Directory-Test'].map(n=>({name:'third-party/'+n,type:'local'}));
  if(url.endsWith('update')){target=JSON.parse(opts.body).extensionName;return {isUpToDate:true};}
  return {version:'1.7.7'};
 }});
 await click([...settings.querySelectorAll('button')].find(n=>n.textContent.includes('仅更新此插件')));
 assert.equal(target,'SillyTavern-Story-Directory-Test');
 console.log(width,'PASS');
 }finally{w.close()}
}
(async()=>{for(const width of [320,390,1280])await run(width)})().catch(e=>{console.error(e);process.exitCode=1});
