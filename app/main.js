'use strict';
const prefix='guideng.v1.',held=new Set(),cursor={x:W*.62,y:H*.48};
let cfg={music:.72,sfx:.8,mute:false,shake:true,quality:1,keyRun:true},ready=false,scale=1,hover=null;
function readKV(key){
 try{return JSON.parse(localStorage.getItem(prefix+key))}catch{return null}
}
function storeKV(key,value){
 try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}
 catch{toast('本地存储不可用，进度无法保存。请检查磁盘空间。');return false}
}
Object.assign(cfg,readKV('cfg')||{});
function volume(){sound.volume(cfg.mute?0:cfg.music,cfg.mute?0:cfg.sfx)}
function read(i){
 const p=readKV('slot'+i);return p?.version===1&&jobs[p.job]&&Array.isArray(p.gear)&&Array.isArray(p.bag)?p:null
}
function slots(){return [0,1,2].map(read)}
function lastSlot(){const n=readKV('last');return n!=null&&read(n)?n:slots().findIndex(Boolean)}
function save(){
 if(!g)return;g.p.last=Date.now();
 if(storeKV('slot'+slot,g.p))storeKV('last',slot)
}
function resolution(){
 const width=({1:1920,2:2560,4:3840})[cfg.quality]||1920;
 cv.width=width;cv.height=width*9/16;
 ctx.setTransform(width/W,0,0,width/W,0,0);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
 if(ready){
   if(g)world(g,hover,false);else ctx.drawImage(maps[5],0,0,W,H)
 }
}
function command(input){return g.session.send({...input,area:g.session.area})}
function resize(){
 scale=Math.min(innerWidth/W,innerHeight/H);$('stage').style.transform='translate(-50%,-50%) scale('+scale+')'
}
const moveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
let keyMotion=0,pendingStep=null;
function clearInput(){
 held.clear();keyMotion=0;pendingStep=null;hover=null;cv.style.cursor='default'
}
function emit(k,v){
 switch(k){
   case 'sound':sound.play(v);break;
   case 'scene':sound.scene(v);break;
   case 'save':save();break;
   case 'info':log(v.msg,v.color);break;
   case 'banner':banner(v);break;
   case 'enter':
     closePanel();camera(g);makeHud();sound.scene(g.z===11?'grove':g.safe?'town':'field');if(v&&v!==11)sound.play('portal');break;
   case 'open':action(v);break;
   case 'clear':showClear(v);break;
   case 'night':showNight(v);break;
   case 'dead':showDeath();break;
 }
}
function start(p,create=false,night=false){
 menu.innerHTML='';closePanel();clearTimeout(toastTimer);$('toast').textContent='';
 const C=night?Night:Game;
 const home=create?5:p.home??0;
 g=new C(p,()=>{});g.emit=emit;
 if(home===5&&g.z!==5&&!night)g.enter(5);else emit('enter',g.z);
 if(night)g.enter(1);
 else if(p.pending)showClear();
 else if(p.choice)showEnding();
 else if(create)showIntro();
 save()
}
function town(){start(g.p)}
function travel(z,walking=false){
 if(!Land.get(z)||!walking&&!Land.allowed(g.p,z))return;
 const from=g.z;
 if(g.night)town();
 g.enter(z,from);
 if(g.chapter)banner(chapters[z].line)
}
function updatePlayer(){
 g.stats();save();renderHUD();if(panel==='bag')showBag();
 if(panel==='shop')showShop()
}
function equip(index){
 const p=g.p,item=p.bag[index];if(!item)return;
 const a=p.gear[item.slot];p.gear[item.slot]=item;
 if(a)p.bag[index]=a;else p.bag.splice(index,1);
 selected='gear:'+item.slot
}
function itemAct(k){
 const p=g.p,a=getItem(),idx=+selected.split(':')[1];
 switch(k){
   case 'quick':
     for(let i=0;i<6;i++){
       const best=p.bag.filter(b=>b.slot===i&&upgrade(b)).sort((a,b)=>Loot.power(b)-Loot.power(a))[0];
       if(best)equip(p.bag.indexOf(best))
     }
     sound.play('equip');break;
   case 'equip':if(selected.startsWith('bag'))equip(idx);sound.play('equip');break;
   case 'lock':a.locked=!a.locked;break;
   case 'sell':
     if(!a.locked&&selected.startsWith('bag')){
       if(a.q>=3||a.plus)return confirmAct('售出装备','确定出售 '+itemLabel(a)+'，换取 '+Loot.price(a)+' 铜钱？',()=>{sell(idx);showBag()},'backBag');
       sell(idx)
     }break;
   case 'forge':{
     const cost=Loot.cost(a);
     if(cost&&cost<=p.gold){p.gold-=cost;a.plus++;sound.play('level');toast(itemLabel(a)+'　强化成功')}
     break
   }
   case 'sort':p.bag.sort((a,b)=>b.q-a.q||Loot.power(b)-Loot.power(a));selected='bag:0';break;
   case 'bulk':{
     const trash=p.bag.filter(v=>v.q<2&&!v.locked&&!v.plus);
     if(!trash.length)return toast('没有可批量出售的装备');
     const sum=trash.reduce((n,b)=>n+Loot.price(b),0);
     return confirmAct('批量出售',`将出售 ${trash.length} 件未锁定、未强化的凡品与良品，获得 ${sum} 铜钱。`,()=>{
       p.bag=p.bag.filter(a=>!trash.includes(a));p.gold+=sum;sound.play('buy');save();showBag(true)
     },'backBag')
   }
 }
 updatePlayer()
}
function sell(i){g.p.gold+=Loot.price(g.p.bag[i]);g.p.bag.splice(i,1);save();sound.play('buy')}
function action(act){
 const [k,n]=act.split(':'),i=Number(n),p=g?.p;
 switch(k){
   case 'close':return closePanel();
   case 'accept':{let fn=confirmed;confirmed=null;return fn?.()}
   case 'new':case 'loads':return showSaves(k==='new');
   case 'load':case 'resume':{
     slot=k==='load'?i:lastSlot();const existing=read(slot);
     if(existing){sound.play('start');start(existing)}
     return
   }
   case 'create':{
     slot=i;selectedJob=0;diff=1;proposedName=Land.randomName();return showJobs()
   }
   case 'job':selectedJob=i;return showJobs();
   case 'diff':diff=i;return showJobs();
   case 'begin':{
     proposedName=$('heroName').value.trim();
     if(!Land.validName(proposedName))return showNameError();
     const begin=()=>{const p=fresh(selectedJob);p.name=proposedName;p.visited=[5];p.home=5;p.difficulty=diff;sound.play('start');start(p,true)};
     if(read(slot))return confirmAct('覆盖存档','将覆盖第 '+(slot+1)+' 个位置的旅途。原有角色和装备将无法恢复。',begin,'jobs');
     return begin()
   }
   case 'jobs':return showJobs();
   case 'random':{
     const el=$('heroName');let name;do{name=Land.randomName()}while(el.value===name);
     el.value=name;if(panel==='jobs')proposedName=name;return
   }
   case 'rename':return rename();
   case 'confirmName':{
     const name=$('heroName').value.trim();if(!Land.validName(name))return showNameError();
     p.name=name;save();makeHud();showSettings('pause');toast('已更名为 '+name);return
   }
   case 'quality':if([1,2,4].includes(i)){cfg.quality=i;storeKV('cfg',cfg);resolution();showSettings(prior)}return;
   case 'keyRun':cfg.keyRun=!!i;storeKV('cfg',cfg);return showSettings(prior);
   case 'arts':return showArts();
   case 'learn':if(Arts.improve(p,i,Number(act.split(':')[2]))){sound.play('level');save();showArts()}return;
   case 'respec':if(g.safe)return confirmAct('重置修为','退回所有已花费的修为，重新选择进阶分支。',()=>{Arts.reset(p);save();showArts()},'arts');return;
   case 'guide':return guide();
   case 'hunts':return hunts();
   case 'scenic':return visitScenic(i);
   case 'route':return followRoute(i);
   case 'sights':return sights();
   case 'herbs':{
     const o=g.points.find(v=>v.action==='herbs');
     if(o&&dist(g.h,o)<137){
       g.points=g.points.filter(a=>a!==o);g.drops.put(o,'pot',2);log('采得还阳散 · 走上去拾取','#b1ecbe');
       g.after(50,()=>g.points.push(o))
     }return
   }
   case 'settle':return requestSettle();
   case 'region':return showMap(i);
   case 'walk':return focusRoad(i);
   case 'road':return openRoad(i);
   case 'pause':return pause();
   case 'settings':prior=g?'pause':'close';return showSettings(prior);
   case 'help':return showHelp(g?'pause':'close');
   case 'helpSettings':return showHelp('settings');
   case 'shake':case 'mute':case 'difficulty':
     if(k==='difficulty'){p.difficulty=1-p.difficulty;save()}
     else{cfg[k]=!cfg[k];volume();storeKV('cfg',cfg)}
     if(panel==='settings')showSettings(prior);else showTitle();return;
   case 'full':
     if(window.desktop)desktop.fullscreen();
     else (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('可按 F11 切换全屏'));
     return;
   case 'home':save();return showTitle();
   case 'quit':save();return window.desktop?.quit();
   case 'map':return showMap();
   case 'travel':if(Land.allowed(p,i))return showReturn(()=>travel(i),'前往'+Land.get(i).name);return;
   case 'track':g.target=g.mobs.find(m=>m.champion)||g.near();g.goal=null;g.auto=true;g.goalRun=true;return;
   case 'return':if(g.cleared)return requestSettle();return showReturn(town,'返回'+Land.get(p.home||0).name);
   case 'town':return town();
   case 'cycle':return confirmAct('开启下一周目',(g.drops.list.length?'地上还有 '+g.drops.list.length+' 件物品，换周目后将消失。':'')+'保留全部等级、装备和命印。章节进度重置，敌人与掉落同步变强。',()=>{
     p.cycle++;p.cleared=0;p.unlocked=1;p.stock=[];town();showMap()
   },'map');
   case 'night':return !g.safe||g.drops.list.length?confirmAct('挑战百鬼长夜',(g.drops.list.length?'地上还有 '+g.drops.list.length+' 件物品，离开后将消失。':'')+'离开当前地图，从百鬼长夜第一层开始。',()=>start(p,false,true),'map'):start(p,false,true);
   case 'boon':g.pick(i);return;
   case 'retry':{const {z,night}=g;start(p,false,night);if(!night)travel(z);return}
   case 'seal':{
     if(!p.pending?.offers.includes(i))return;
     const z=p.pending.z;p.seals[i]++;p.pending=null;p.choice=z===4;
     sound.play('level');save();town();if(z!==4){toast('已获得「'+seals[i][0]+'」命印');showMap()}return
   }
   case 'revisit':if(p.cleared===4&&completeLetters(p)){p.choice=true;save();showEnding()}return;
   case 'end':if(!p.choice||i===2&&!completeLetters(p))return;p.choice=false;if(!p.ends.includes(i))p.ends.push(i);save();return showEnding(i);
   case 'book':return showBook();
   case 'writ':return showBook(4);
   case 'letters':return showBook(3);
   case 'tab':return showBook(i);
   case 'bag':return showBag(true);
   case 'backBag':return showBag();
   case 'outfit':case 'turn':case 'stride':case 'compare':case 'putOn':return Fitting.action(k,i);
   case 'item':selected=act.slice(5);return showBag();
   case 'forge':case 'quick':case 'lock':case 'equip':case 'sell':case 'bulk':case 'sort':return itemAct(k);
   case 'shop':if(g.safe&&g.z!==11)showShop();return;
   case 'med':if(p.gold>=12&&p.pots<20){p.gold-=12;p.pots++;sound.play('buy');updatePlayer()}return;
   case 'reroll':if(p.gold>=24){p.gold-=24;g.stock();updatePlayer()}return;
   case 'buy':{
     const a=p.stock[i];if(!a)return;const price=Loot.price(a)*3;
     if(p.gold<price)return toast('铜钱不足');
     if(p.bag.length>=48)return toast('行囊已满，请先整理');
     p.gold-=price;p.bag.push(a);p.stock[i]=null;sound.play('buy');updatePlayer();return
   }
   case 'cast':
     if(i===0){g.goal=null;g.auto=!g.auto;g.goalRun=true;log(g.auto?'自动追击已开启，点击地面取消。':'已停止追击')}
     else command({type:'cast',i,...worldCursor(),angle:vec()});return
 }
}
function worldCursor(){return {x:cursor.x+cam.x,y:cursor.y+cam.y}}
function vec(){
 const x=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'));
 const y=Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp'));
 return x||y?Math.atan2(y,x):null
}
function forcedRun(){return held.has('ControlLeft')||held.has('ControlRight')}
function movement(dt){
 const angle=vec(),attack=held.has('Space');
 // A short tap that ended between animation frames should still take one step.
 const tap=pendingStep;pendingStep=null;
 if(angle==null){keyMotion=0;return {attack,vec:tap?.angle??null,run:tap?.run??true}}
 keyMotion+=dt;
 return {attack,vec:angle,run:forcedRun()||cfg.keyRun&&keyMotion>=.1}
}
function hitTest(pt){
 if(!g||panel)return null;
 return [...g.mobs,...g.points].filter(o=>o.action?Math.abs(pt.x-o.x)<93&&pt.y<o.y+26&&pt.y>o.y-(o.action==='map'?254:185):
   o.hp>0&&Math.abs(pt.x-o.x)<o.ht*.54&&pt.y>o.y-o.ht-20&&pt.y<o.y+20).sort((a,b)=>b.y-a.y)[0]
}
function pointer(e){
 const b=cv.getBoundingClientRect();cursor.x=(e.clientX-b.left)/scale;cursor.y=(e.clientY-b.top)/scale
}
function tooltip(e){
 const node=e.target.closest('[data-item],[data-skill]');
 if(!node){tip.hidden=true;return}
 let body='';
 if(node.dataset.item){
   const id=node.dataset.item,a=getItem(id);if(!a)return;
   const old=g.p.gear[a.slot];
   body=itemInfo(a)+(old&&old!==a?'<hr><small>身上装备</small><br>'+itemInfo(old):'')
 }else{
   const index=+node.dataset.skill,job=jobs[g?.p.job??selectedJob],s=[...job.skills,...sharedSkills,Arts.extras[g?.p.job??selectedJob]][index];
   body=`<b>${s[0]}　<kbd>${keysName[index]}</kbd></b><p>${s[1]}</p>${g&&(index<3||index===5)?'<p class="jade">'+Arts.describe(g.p,index===5?3:index).replace('\\n','<br>')+'</p>':''}<small>间隔 ${+(g?g.cooldown(index):s[2]).toFixed(2)} 秒</small>`
 }
 if(body!==tip.innerHTML)tip.innerHTML=body;
 tip.hidden=false;tip.style.left=(cursor.x>W-355?cursor.x-341:cursor.x+21)+'px';
 tip.style.top=cap(cursor.y-25,15,H-tip.offsetHeight-16)+'px'
}
function keydown(e){
 if(!ready)return;
 sound.unlock();
 const k=e.code;
 if(e.target?.id==='heroName'){
   if(e.isComposing)return;
   if(k==='Enter')action(panel==='jobs'?'begin':'confirmName');
   if(k==='Escape')e.target.blur();return
 }
 if(k==='F11'){if(!window.desktop){e.preventDefault();action('full')}return}
 if(g&&!panel&&moveKeys.has(k))e.preventDefault();
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyV'&&g&&!g.dead&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&(!panel||panel==='vista')){
   e.preventDefault();return Vista.toggle()
 }
 if(k==='Escape'){
   if(panel){const back=overlay.querySelector('.close');if(back)back.click();else if(panel==='intro')closePanel()}
   else if(g&&!g.dead){if(g.cleared)requestSettle();else pause()}
   return
 }
 if(panel){
   if(panel==='fitting'){
     if(k==='ArrowLeft'||k==='ArrowRight')Fitting.action('turn',k==='ArrowLeft'?-1:1);
     if(k==='Space')Fitting.action('stride');
     if(k==='KeyB')showBag();
     return
   }
   const key={bag:'KeyB',map:'KeyM',book:'KeyJ',arts:'KeyK'}[panel];
   if(k===key)closePanel();return
 }
 if(!g){
   if(k==='ArrowUp'||k==='ArrowDown'){selectMenu(menuIndex+(k==='ArrowUp'?-1:1));sound.play('hover')}
   if(k==='Enter'&&document.activeElement.tagName!=='BUTTON')menu.querySelector('.active')?.click();
   return
 }
 if(g.dead)return;
 if(g.cleared&&k==='Enter'){requestSettle();return}
 if(moveKeys.has(k)&&vec()==null)keyMotion=0;
 held.add(k);
 if(moveKeys.has(k)){
   if(e.ctrlKey&&!forcedRun())held.add('ControlLeft');
   const angle=vec();
   pendingStep=angle==null?null:{angle,run:forcedRun()};
   g.goal=null;g.auto=false;g.target=null;
   return
 }
 if(k==='Space'){pendingStep=null;g.goal=null;g.auto=false;g.target=null;g.goalRun=true}
 if(k==='KeyF')g.interact();
 const cast={KeyQ:1,KeyE:2,ShiftLeft:3,ShiftRight:3,KeyR:4,KeyT:5}[k];
 if(cast)command({type:'cast',i:cast,...worldCursor(),angle:vec()});
 const nav={KeyB:'bag',KeyI:'bag',KeyM:'map',KeyJ:'book',KeyP:'pause',KeyK:'arts'}[k];
 if(k==='KeyL')g.showLabels=g.showLabels===false;
 if(nav&&(!g.cleared||['bag','book','arts'].includes(nav)))action(nav)
}
window.addEventListener('resize',resize);
window.addEventListener('keydown',keydown);
window.addEventListener('keyup',e=>{
 held.delete(e.code);
 if(moveKeys.has(e.code)&&vec()==null)keyMotion=0;
 if(!e.ctrlKey&&e.code.startsWith('Control')){held.delete('ControlLeft');held.delete('ControlRight')}
});
window.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>{clearInput();if(g&&!panel&&!g.dead&&!g.cleared)pause();sound.pause(true);save()});
window.addEventListener('focus',()=>sound.pause(false));
window.addEventListener('beforeunload',save);
window.addEventListener('pointermove',e=>{
 pointer(e);tooltip(e);
 if(g&&!panel){hover=g.drops.hit(worldCursor())||hitTest(worldCursor());cv.style.cursor=hover?'pointer':'default'}
});
window.addEventListener('pointerover',e=>{
 const el=e.target.closest('button:not(:disabled)');if(!el||el.contains(e.relatedTarget))return;
 if(el.parentElement?.tagName==='NAV')selectMenu([...el.parentElement.querySelectorAll('button:not(:disabled)')].indexOf(el));
 sound.play('hover')
});
window.addEventListener('pointerdown',e=>{
 sound.unlock();if(!ready||!g||panel||g.dead||!e.isPrimary&&e.pointerType==='touch')return;
 if(e.button===2&&e.target===$('radar')){
   e.preventDefault();pendingStep=null;
   const b=e.target.getBoundingClientRect();
   return command({type:'walk',x:(e.clientX-b.left)*MW/b.width,y:(e.clientY-b.top)*MH/b.height,run:true})
 }
 if(e.target!==cv||e.button!==0&&e.button!==2)return;
 e.preventDefault();pendingStep=null;
 pointer(e);const pt=worldCursor(),o=hitTest(pt),drop=g.drops.hit(pt);
 const run=e.button===2;
 g.auto=false;g.goal=null;g.target=null;
 if(drop)command({type:'loot',uid:drop.id,run});
 else if(o?.action)g.interact(o,run);
 else if(o)command({type:'target',uid:o.uid,run});
 else command({type:'walk',...pt,run})
});
window.addEventListener('click',e=>{
 const el=e.target.closest('button[data-act]');
 if(!el||el.disabled||!ready||panel&&!overlay.contains(el))return;
 if(g?.cleared&&!panel&&!['bag','book','arts','settle','cast:3'].includes(el.dataset.act))return requestSettle();
 sound.play('click');el.blur();action(el.dataset.act)
});
window.addEventListener('input',e=>{
 if(e.target.id==='heroName'&&panel==='jobs')proposedName=e.target.value;
 const k=e.target.dataset.range;if(!k)return;
 cfg[k]=e.target.value/100;$('v'+k).textContent=e.target.value+'%';volume();storeKV('cfg',cfg)
});
let last=performance.now(),lastHud=0,lastSave=0;
function frame(now){
 const dt=Math.min(.075,Math.max(0,(now-last)/1000));last=now;
 if(!g){
   if(!panel){ctx.drawImage(maps[5],0,0,W,H);weather(now*.001,-1,true)}
 }else if(!panel){
   for(let t=dt;t>1e-6&&!panel;t-=1/60){
     const step=Math.min(t,1/60);
     g.tick(step,movement(step))
   }
   camera(g,dt);world(g,hover,cfg.shake);
   if(now-lastHud>=70){renderHUD();lastHud=now}
   if(now-lastSave>=10000){save();lastSave=now}
 }
 if(panel==='bag')previewGear(now*.001);
 if(panel==='fitting')Fitting.draw(now*.001);
 requestAnimationFrame(frame)
}
resize();volume();resolution();
artReady.then(()=>{
 ready=true;$('boot').hidden=true;if(window.desktop)sound.unlock();showTitle();requestAnimationFrame(frame)
}).catch(err=>{$('boot').textContent='素材加载失败，请检查游戏文件完整性。';console.error(err)});
