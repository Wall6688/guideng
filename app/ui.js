'use strict';
const $=id=>document.getElementById(id),menu=$('menu'),hud=$('hud'),overlay=$('overlay'),tip=$('tooltip');
const symbols={
 audio:'<path d="M3 9h4l5-5v16l-5-5H3z M15 8q4 4 0 8 M18 5q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6"/>',
 full:'<path d="M3 9V4h6 M15 4h6v5 M21 15v5h-6 M9 20H3v-5"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="m9 4 1-2h4l1 2 2 1 2 0 2 3-1 2v4l1 2-2 3h-2l-2 1-1 2h-4l-1-2-2-1H5l-2-3 1-2v-4L3 8l2-3h2z"/>'
};
const svg=k=>`<svg viewBox="0 0 24 24">${symbols[k]}</svg>`;
const ic=(i,s=42)=>`<i class="ic" style="--pos:${(i%5)*25}% ${Math.floor(i/5)*25}%;--size:${s}px"></i>`;
const btn=(act,label,cls='',disabled=false,attr='')=>`<button data-act="${act}" class="${cls}" ${disabled?'disabled':''} ${attr}>${label}</button>`;
const box=(act,label,cls='',disabled=false)=>btn(act,label,'btn '+cls,disabled);
const coin=n=>`<span class="gold">${ic(9,23)} ${n}</span>`;
const portrait=(j,size)=>`<div class="portrait avatar" style="--job:${j*50}%;width:${size}px;height:${size}px"></div>`;
const formatTime=s=>Math.floor(s/60)+'分'+String(Math.floor(s%60)).padStart(2,'0')+'秒';
const levelText=p=>`${Land.validName(p.name)?p.name:jobs[p.job].name} · ${p.level} 级`;
const roman=['','壹','贰','叁','肆'];
const keysName=['空格','Q','E','Shift','R','T'];
let panel='',slot=0,g=null,selectedJob=0,diff=1,selected='gear:0',journalTab=0,toastTimer,nightData,menuIndex=0,prior='',confirmed=null;
function toast(t){
 $('toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2400)
}
function log(msg,color){
 if(!$('log'))return;
 const el=document.createElement('div');el.textContent=msg;el.style.color=color||'#f4e9d1';
 const list=$('log');if(list.childElementCount>=5)list.firstChild.remove();list.appendChild(el);setTimeout(()=>el.remove(),7200)
}
function banner(msg){
 const e=document.createElement('div');e.className='banner';e.textContent=msg;hud.querySelector('.banner')?.remove();hud.appendChild(e);setTimeout(()=>e.remove(),2770)
}
function showTitle(){
 closePanel();g=null;hud.innerHTML='';sound.scene('title');
 let opts=[['new','初入江湖'],['loads','读取存档'],['settings','游戏设置'],['help','操作指南']];
 if(read(lastSlot()))opts=[['resume','继续旅途'],['new','新的旅途'],['loads','读取存档'],['settings','游戏设置']];
 if(window.desktop)opts.push(['quit','退出游戏']);
 menu.innerHTML=`<div class="brand"><img src="art/logo.png" alt="归灯录"><span class="seal">志怪</span>
 <div class="brand-en">LANTERN'S RETURN</div></div>
 <nav class="menu-options">${opts.map(([k,n])=>btn(k,n,'',k==='loads'&&!slots().some(Boolean))).join('')}</nav>
 <div class="row between footer"><span>归灯录　·　v0.12.0</span><div class="row">${btn('mute',svg(cfg.mute?'mute':'audio'),'round',false,'aria-label="声音"')}${btn('full',svg('full'),'round',false,'aria-label="全屏"')}</div></div>`;
 selectMenu(0)
}
function selectMenu(i){
 const els=[...menu.querySelectorAll('nav button:not(:disabled)')];
 if(!els.length)return;
 menuIndex=(i+els.length)%els.length;els.forEach((e,j)=>e.classList.toggle('active',j===menuIndex))
}
function closePanel(){
 panel='';overlay.hidden=true;overlay.innerHTML='';tip.hidden=true;clearInput()
}
function modal(id,title,body,width=720,exit='close',right=''){
 tip.hidden=true;clearInput();panel=id;overlay.hidden=false;
 overlay.innerHTML=`<section class="panel" style="width:${width}px" role="dialog" aria-label="${title}">${title?`<div class="row between head"><h2>${title}</h2><div class="row">${right}${exit?btn(exit,'×','close',false,'aria-label="关闭"'):''}</div></div>`:''}${body}</section>`
}
function confirmAct(title,desc,act,back='close'){
 confirmed=act;modal('confirm',title,`<p style="margin:20px 0 30px">${desc}</p><div class="row mid">${box(back,'取消')}${box('accept','确定','primary')}</div>`,598,back)
}
function showSaves(create){
 modal(create?'new':'loads',create?'选择旅途位置':'读取存档',`<div class="column">${slots().map((p,i)=>btn((create?'create:':'load:')+i,
  `<span class="chapter">${roman[i+1]}</span>${p?`${portrait(p.job,74)}<div class="grow"><h3>${levelText(p)}</h3><small>${jobs[p.job].name}　·　第 ${p.cycle+1} 周目　·　${chapters[p.unlocked].name}　·　${formatTime(p.time)}</small></div><small>${new Date(p.last).toLocaleDateString()}<br>${create?'覆盖存档':'继续旅途'}</small>`:'<div class="grow">尚未点灯</div>'}`,'tile row',!create&&!p,'style="height:113px"')).join('')}</div>
 <p class="sub center" style="margin-top:22px">自动保存角色、装备与章节进度。读档后从最近的安全区出发。</p>`,774)
}
function showJobs(){
 const job=jobs[selectedJob];
 modal('jobs','选择行当',`<div class="row between choices">${jobs.map((j,i)=>btn('job:'+i,`<div class="job-text"><h2>${Arts.classes[i]} · ${j.name}</h2><div style="color:${j.color}">${j.role.split(" · ")[1]}</div></div>`,'job tile portrait '+(selectedJob===i?'chosen':''),false,`style="--job:${i*50}%"`)).join('')}</div>
 <div class="row mid" style="margin:20px 0">${[...job.skills,Arts.extras[selectedJob]].map((s,i)=>`<div class="row" data-skill="${i===3?5:i}">${ic(i===3?Arts.icons[selectedJob]:selectedJob*5+i,44)}${s[0]}</div>`).join('')}<span class="kai" style="margin-left:15px">${job.desc}</span></div>
 <div class="row between"><div class="row"><span class="sub">难度</span>${['闲游','入阵'].map((k,i)=>box('diff:'+i,k,diff===i?'chosen':'')).join('')}<small>${diff?'标准伤害，注意闪避':'受到的伤害降低 32%'}</small></div>${box('begin','点灯入世','primary wide')}</div>`,1140,'close',inputName(proposedName))
}
function showIntro(){
 modal('intro','',`<div class="center"><p class="chapter">序　·　落霞岛</p><h1 style="margin:15px 0">海上来客</h1><p class="story">${g.p.name}，你在潮声中醒来。手里攥着一封浸湿的信。<br>“栖灯镇新添了一口人，今夜却少了四个名字。”</p><hr><div class="help grid" style="text-align:left"><span class="gold">出村</span><p>往村东去桃花林。M 看舆图，V 俯瞰赏景。</p><span class="gold">移动</span><p>左键走，右键跑。点按 WASD 微调，按住${cfg.keyRun?'跑':'走'}，Ctrl 强制跑。</p><span class="gold">战斗</span><p>按住空格追击，Q、E、T 出招。Shift 闪避，R 服药。</p><span class="gold">拾取</span><p>走上地面的物品才会拾取。B 换装，K 修炼武学。</p></div><div class="row mid" style="margin-top:29px">${box('map','查看舆图')}${box('close','踏入落霞岛','primary wide')}</div></div>`,856,null)
}
const equipIcon=(item)=>item.slot?item.slot+17:15+g.p.job;
function equipmentIcon(a,size){
 if(!a.slot&&(a.level>1||a.q||a.plus)){
   const tier=relicTier(a),x=[6,50,92][g.p.job];
   return '<i class="relic-icon" style="width:'+size+'px;height:'+size+'px;background-position:'+x+'% '+[0,33.2,66.3,100][tier]+'%"></i>'
 }
 const icon=ic(equipIcon(a),size);
 if(a.slot!==1)return icon;
 const hue=a.set<0?(a.q?105:0):[195,141,304,-11][a.set];
 return '<i class="coat" style="filter:hue-rotate('+hue+'deg) saturate(1.35)">'+icon+'</i>'
}
function itemLabel(a){return a.name+(a.plus?' +'+a.plus:'')}
function itemInfo(a){
 return `<b style="color:${Loot.colors[a.q]}">${itemLabel(a)}</b><small>${Loot.quality[a.q]} · ${Loot.slots[a.slot]} · 装等 ${a.level}</small><p>${Loot.lines(a).join('<br>')}</p>`
}
function getItem(id=selected){
 const [list,i]=id.split(':');return g.p[list][+i]
}
function upgrade(a){return a&&Loot.power(a)>Loot.power(g.p.gear[a.slot])}
function itemButton(a,id,gear=false){
 const i=id.split(':')[1];
 const inner=a?`${equipmentIcon(a,gear?73:51)}${a.plus?'<em>+'+a.plus+'</em>':''}${!gear&&upgrade(a)?'<sup>↑</sup>':''}${a.locked?'<sup style="color:gold;top:auto;bottom:0">◆</sup>':''}`:'';
 return btn('item:'+id,inner+(gear?`<span>${Loot.slots[i]}</span>`:''),'slot '+(selected===id?'selected':''),!a,a?`style="border-color:${Loot.colors[a.q]}" data-item="${id}"`:'')
}
function showBag(reset=false){
 const p=g.p,s=g.s,scroll=$('bagGrid')?.scrollTop||0;
 if(reset||!getItem())selected=p.bag.length?'bag:0':'gear:0';
 const a=getItem(),eq=selected.startsWith('gear'),old=a?p.gear[a.slot]:null;
 const diff=a?Loot.power(a)-Loot.power(old):0;
 const attrs=['hp','atk','def','crit','haste','leech','cdr','speed','skill','boss'];
 const titles=['气血','攻击','减伤','暴击','攻速','吸血','冷却缩减','移速','技能伤害','首领增伤'];
 const active=Loot.effects(p);
 modal('bag','行囊与锻造',`<div class="row" style="align-items:stretch;gap:28px">
 <div style="width:320px"><div class="row gear-id"><button type="button" class="preview-button" data-act="outfit" aria-label="放大查看角色外观"><canvas id="tryOn" width="256" height="298"></canvas><span>查看外观</span></button><div><h3 style="font-size:19px;letter-spacing:0">${levelText(p)}</h3><span class="gold">${jobs[p.job].name} · ${a&&!eq?'试穿':'已装备'}</span><br><small>阅历　${p.xp} / ${Loot.need(p.level)}</small></div></div>
 <div class="grid gear">${p.gear.map((a,i)=>itemButton(a,'gear:'+i,true)).join('')}</div>
 <hr><div class="statlist">${attrs.map((k,i)=>`<div>${titles[i]}<b>${i<2?s[k]:+(s[k]*100).toFixed(1)+'%'}</b></div>`).join('')}</div><hr>
 <p class="sub jade">${active.join('<br>')||'同名套装穿戴 2 / 4 件可激活加成。'}</p></div>
 <div><div class="row between" style="margin:0 8px 12px"><span>行囊　${p.bag.length} / 48</span>${box('sort','按品质整理','thin')}</div>
 <div id="bagGrid" class="grid bag">${Array.from({length:48},(_,i)=>itemButton(p.bag[i],'bag:'+i)).join('')}</div>
 <div class="row between" style="margin-top:15px">${box('quick','按评分换装')}${box('bulk','出售凡品与良品')}</div></div>
 <div class="detail column">${a?`<div>${itemInfo(a)}</div>
 <div class="grow"><small>评分 ${Loot.power(a)}　</small>${eq?'<span class="jade">已穿戴</span>':`<span class="${diff>=0?'jade':'red'}">${old?'对比身上 '+(diff>=0?'+':'')+diff:'部位空缺'}</span>`}</div>
 ${!eq?box('equip','穿戴','primary'):''}
 ${box('forge',Loot.cost(a)?'强化至 +'+(a.plus+1)+'　'+coin(Loot.cost(a)):'强化已满',eq?'primary':'',!Loot.cost(a)||p.gold<Loot.cost(a))}
 ${!eq?`<div class="row between">${box('lock',a.locked?'解锁':'锁定','thin')}${box('sell','售出 '+coin(Loot.price(a)),'thin',a.locked)}</div>`:'<small>可在行囊内选中同部位装备替换。</small>'}`:'选择一件装备'}</div></div>`,1270,'close',coin(p.gold))
 $('bagGrid').scrollTop=reset?0:scroll
}
function showShop(){
 const p=g.p;
 modal('shop','守灯人的货摊',`<p class="story" style="margin-bottom:15px">“纸灯照路，铜钱买命。挑件趁手的吧。”</p>
 <div class="grid" style="grid-template-columns:1fr 1fr">${p.stock.map((a,i)=>a?btn('buy:'+i,`${ic(equipIcon(a),72)}<div class="grow"><b style="color:${Loot.colors[a.q]}">${itemLabel(a)} ${upgrade(a)?'↑':''}</b><p class="sub">装等 ${a.level} · ${Loot.lines(a)[0]}</p></div>${coin(Loot.price(a)*3)}`,'row tile',false,`data-item="stock:${i}"`):'<div class="tile">已售出</div>').join('')}</div>
 <div class="row between tile" style="margin:18px 0">${ic(4,55)}<div class="grow">还阳散 <small>持有 ${p.pots} / 20</small><p class="sub">恢复 45% 最大气血</p></div>${box('med','购买 '+coin(12),'',p.pots>=20||p.gold<12)}</div>
 <div class="row between">${box('reroll','换一批 '+coin(24),'',p.gold<24)}${box('bag','整理行囊')}</div>`,945,'close',coin(p.gold))
}
function questText(writ){
 const p=g.p;
 const entries=(writ?writs:scraps).map((text,i)=>{
   const has=(writ?p.writs:p.records).includes(p.cycle*10+i+1);
   return '<div class="tile" style="margin-top:10px"><div class="row between"><b class="gold">'+chapters[i+1].name+'</b><span class="'+(has?'jade':'sub')+'">'+(has?writ?'已领赏':'已收录':writ?'未完成':'尚未找到')+'</span></div><span style="font-size:17px">'+(writ||has?text:'在本章击败五名妖邪后，循小地图金点开匣。')+'</span></div>'
 }).join('');
 return '<div class="row" style="margin:4px 0 18px">'+ic(writ?24:14,59)+'<div class="story" style="font-size:21px;line-height:1.55">'+(writ?'红绡说：“各章破阵时若能办成这件事，我另有重谢。”<br>每章每周目可领一次，额外的玄品以上装备与铜钱会落在首领身边。':'小满说：“我在渡口等爹。娘说，记得他的人就能把他叫回来。”<br>本周目集齐四张残页，会在最后的渡口多一条路。')+'</div></div>'+entries
}
function showBook(i=0){
 journalTab=i;const p=g.p;
 const body=i===0?chapters.map((z,n)=>`<h3>${n?roman[n]+'　':'序　'}${z.name}</h3><p class="story">${!n||p.book.includes(n)?z.lore:'击败'+z.boss+'后可读。'}</p>`).join('')+endings.map(([k,v,end],n)=>`<h3>结局　·　${p.ends.includes(n)?end:'未解'}</h3>${p.ends.includes(n)?`<p class="story">${v}</p>`:''}`).join(''):
 i===1?`<div class="grid" style="grid-template-columns:repeat(2,1fr)">${seals.map(([a,b],i)=>`<div class="tile"><h3>${a} · ${p.seals[i]} 层</h3><span class="sub">${b}</span></div>`).join('')}</div>
 <p class="sub">每周目首次破阵可选一枚永久命印。</p>${g.night?`<h3>当前异象　${g.curse.name}</h3><p>${g.curse.desc}</p>${g.boons.map(a=>`<p>${a.name} × ${a.level}　${a.desc}</p>`).join('')}`:''}`:
 `<div class="statlist">${[['夜行时长',formatTime(p.time)],['周目',p.cycle+1],['斩灭妖邪',p.kills],['击败首领',p.bosses],['倒下次数',p.deaths],['长夜纪录',p.best+' 层'],['所得结局',p.ends.length+' / 3'],['寻回名帖',p.book.length+' / 4']].map(([a,b])=>`<div>${a}<b>${b}</b></div>`).join('')}</div><hr><h3>行当招式</h3>${jobs[p.job].skills.map(([k,v],i)=>`<p class="row">${ic(p.job*5+i)}<b class="gold">${k}</b><span class="sub">${v}</span></p>`).join('')}`;
 modal('book','归灯簿',`<div class="row" style="margin-bottom:21px">${['名帖','命印与加护','生平与招式','灯匣','悬赏'].map((k,n)=>box('tab:'+n,k,i===n?'chosen':'')).join('')}</div><div class="journal">${i===3||i===4?questText(i===4):body}</div>`,932)
}
function showHelp(back='close'){
 const rows=[['左键 / 右键','左键走，右键跑。点敌人追击，点地面停止追击。'],['W A S D / 方向键','点按微调，长按'+(cfg.keyRun?'跑':'走')+'。按住 Ctrl 强制跑，设置中可改默认步态。'],['小地图','左键查看舆图，右键跑向图中位置。按 V 赏景。'],['按住空格','持续追击最近敌人，移动时也能出招。'],['Q　/　E　/　T','施放职业技能，T 对应战吼、护盾或治疗。'],['K','升级招式，三重选分支。安全区可免费重修。'],['Shift','向移动方向或指针闪避。避开红圈和飞弹。'],['R　/　F','服药 / 走向最近的交互点。'],['B　/　M　/　J','行囊与强化 / 世界舆图 / 归灯簿。'],['Esc　/　F11','暂停或返回 / 切换全屏。'],['破阵','扫清三阵妖邪，击败首领，选取命印。'],['拾取','踩上物品才会入袋。点物品可走过去，L 切换标签。满包时先整理。清场后按 Enter 结算。']];
 modal('help','操作指南',`<div class="grid help">${rows.map(([k,v])=>`<b class="gold">${k}</b><p>${v}</p>`).join('')}</div><hr><p class="sub center">回村或回镇时补足五份药。离开战区保留装备、经验与铜钱，阵次重置。</p>`,914,back)
}
function showSettings(back='close'){
 modal('settings','游戏设置',`<div class="column" style="gap:16px">
 ${[['music','配乐'],['sfx','音效']].map(([k,n])=>`<label class="row between">${n}<input type="range" data-range="${k}" aria-label="${n}" min="0" max="100" value="${Math.round(cfg[k]*100)}"><span id="v${k}" class="gold">${Math.round(cfg[k]*100)}%</span></label>`).join('')}
 <div><div class="row between"><span>渲染画质</span><div class="row">${[1,2,4].map(n=>box('quality:'+n,n+'K',cfg.quality===n?'chosen':'')).join('')}</div></div><p class="sub" style="text-align:right;margin-top:6px">${{1:'1920 × 1080',2:'2560 × 1440',4:'3840 × 2160'}[cfg.quality]}　·　画面适配当前窗口</p></div>
 ${g?'<div class="row between"><span>角色名　'+g.p.name+'</span>'+box('rename','更名','thin')+'</div>':''}
 <div class="row between"><span>长按 WASD　<small>Ctrl 强制跑</small></span><div class="row">${box('keyRun:0','走','thin '+(!cfg.keyRun?'chosen':''))}${box('keyRun:1','跑','thin '+(cfg.keyRun?'chosen':''))}</div></div><div class="row between"><span>屏幕震动</span>${box('shake',cfg.shake?'开':'关','thin')}</div>
 ${g?`<div class="row between"><span>难度</span>${box('difficulty',g.p.difficulty?'入阵 · 标准':'闲游 · 承伤降低','thin')}</div>`:''}
 <div class="row between"><span>显示模式</span>${box('full','切换全屏　F11','thin')}</div>
 <div class="row between">${box('mute',cfg.mute?'恢复声音':'静音')}${box('helpSettings','操作指南')}${box(back,'完成','primary')}</div></div>`,637,back)
}
function pause(){
 modal('pause','暂歇',`<div class="column">${box('close','继续游戏','primary')}${box('settings','游戏设置')}${box('help','操作指南')}${!g.safe||g.z===11?box('return','返回村镇'):''}${box('home','保存并回到标题')}${window.desktop?box('quit','保存并退出'):''}</div><p class="sub center" style="margin-top:20px">自动保存角色进度，离开战区后阵次重置。</p>`,510)
}
function showDeath(){
 modal('dead','',`<div class="center"><p class="chapter">${g.map.name}</p><h1 style="margin:18px 0;color:#e38c6b">灯火将熄</h1><p class="story">${g.night?'长夜止于第 '+g.floor+' 层。临时加护已散。':'守灯人在河边，替你把灯又点了一回。'}</p><p class="sub">保留阅历与已拾取物品，未拾取物品会消失。</p><hr><div class="row mid">${box('town','回城整备')}${box('retry',g.night?'再入长夜':'再次挑战','primary')}</div></div>`,697,null)
}
function showClear(run){
 const p=g.p,z=p.pending?.z||g.z,region=chapters[z],n=p.pending;
 modal('clear','',`<div class="center"><p class="chapter">第 ${roman[z]} 章　·　${region.name}</p><h1 style="margin:14px 0">破阵</h1>
 <p class="story">${region.lore}</p>
 ${run?`<p class="gold" style="margin-top:20px">${formatTime(run.time)}　·　阅历 +${run.xp}　·　铜钱 +${run.coins}　·　装备 ${run.loot.length} 件${run.bounty?'　·　悬赏达成':''}</p>`:''}
 <hr>${n?`<h3 style="margin-bottom:19px">选取一枚命印</h3><div class="row choices">${n.offers.map(i=>btn('seal:'+i,`<h3>${seals[i][0]}</h3><small>${seals[i][1]}</small>`,'tile choice')).join('')}</div>`:`<div class="row mid">${box('town','回城整备')}${z===4&&completeLetters(p)&&!p.ends.includes(2)?box('revisit','再赴渡口'):''}${box('retry','再战一次','primary')}</div>`}</div>`,904,null)
}
function showEnding(choice){
 sound.scene('ending');
 const done=choice!=null;
 modal('ending','',`<div class="center"><p class="chapter">尾声　·　渡口</p><h1 style="margin:25px 0">${done?endings[choice][2]:'最后一盏灯'}</h1><p class="story">${done?endings[choice][1]:'河对岸的孩子伸出手来。\\n你握着自己的名帖，天就快亮了。'.replace('\\n','\n')}</p><hr>
 ${done?`<p class="gold" style="margin:18px">已解锁百鬼长夜与下一周目</p>${box('town','回到安全区','primary wide')}`:`<div class="row mid">${endings.slice(0,completeLetters(g.p)?3:2).map(([k],i)=>box('end:'+i,k,'wide')).join('')}</div>`}</div>`,825,null)
}
function showNight(data){
 nightData=data;
 modal('night','',`<div class="center"><p class="chapter">百鬼长夜　·　第 ${data.floor} 层</p><h1 style="margin:20px 0">长夜未央</h1>
 <p>已拾取 ${data.run.coins} 铜钱与 ${data.run.loot.length} 件装备。选取一项加护，进入下一层。</p>
 <div class="row choices" style="margin:23px 0">${data.choices.map((a,i)=>btn('boon:'+i,`<h3>${a.name} · ${a.level} 阶</h3><span>${a.desc}</span>`,'tile choice')).join('')}</div>
 ${box('town','结束长夜，带回战利品')}</div>`,945,null)
}
function makeHud(){
 const p=g.p,j=p.job;
 hud.innerHTML=`<div class="vitals">${portrait(j,105)}<div class="level" id="level"></div><div class="vinfo">
 <div class="row between"><b class="song gold">${p.name}</b><span id="gold"></span></div>
 <div class="gauge"><i id="hp"></i><em id="health"></em></div><div class="gauge xp"><i id="xp"></i></div></div></div>
 <div id="bossbar" class="bossbar" hidden><h2 id="bossname"></h2><div class="gauge"><i id="bhp"></i><em id="bossnum"></em></div></div>
 <button class="mapbox" data-act="map" title="左键查看舆图，右键跑到指定位置"><canvas width="250" height="141" id="radar"></canvas><span>${g.map.name}　M　·　V 赏景</span></button>
 <button class="objective" data-act="${g.chapter?'track':'map'}" id="objective"></button>
 <div id="log"></div><div class="skills row">${[j*5,j*5+1,j*5+2,3,4,Arts.icons[j]].map((id,i)=>btn('cast:'+i,`${ic(id,62)}<em id="cd${i}"></em>${i===4?'<strong id="pots"></strong>':''}<kbd>${keysName[i]}</kbd>`,'skill',false,`data-skill="${i}" aria-label="${[...jobs[j].skills,...sharedSkills,Arts.extras[j]][i][0]}"`)).join('')}</div>
 <div class="row utilities">${[['arts',14,'武学 K'],['bag',23,'行囊 B'],['book',24,'灯簿 J'],g.z===11?['sights',12,'寻景']:!g.safe?['return',13,'回城']:['shop',9,'货摊'],['pause',-1,'暂停']].map(([k,i,n])=>btn(k,(i===-1?`<i class="cog">${svg('settings')}</i>`:ic(i,53))+n+(k==='bag'?'<sup id="badge"></sup>':k==='arts'?'<sup id="training"></sup>':''),'util')).join('')}</div>`;
 renderHUD();if(!g.chapter)arrival(g.z);
 else{log('按住空格追击　Q / E 施法　Shift 闪避');if(!g.night)log('B 换装与强化　R 服药　F 靠近灯匣','#f5cb8b')}
}
function renderHUD(){
 if(!g||!$('hp'))return;
 const p=g.p,h=g.h,b=g.boss;
 $('hp').style.width=h.hp/g.s.hp*100+'%';$('health').textContent=Math.ceil(h.hp)+' / '+g.s.hp;
 $('xp').style.width=p.xp/Loot.need(p.level)*100+'%';$('level').textContent=p.level;
 if($('gold').dataset.n!==String(p.gold)){$('gold').innerHTML=coin(p.gold);$('gold').dataset.n=p.gold}
 $('pots').textContent=p.pots;const upgrades=p.bag.filter(upgrade).length;$('badge').hidden=!upgrades;$('badge').textContent=upgrades;
 $('bossbar').hidden=!b||b.hp<=0;
 if(b){$('bossname').textContent=b.name+(b.rage?' · 狂暴':'');$('bhp').style.width=Math.max(0,b.hp/b.max)*100+'%';$('bossnum').textContent=Math.max(0,Math.ceil(b.hp))+' / '+Math.ceil(b.max)}
 h.cd.forEach((v,i)=>{$('cd'+i).textContent=v>0?v.toFixed(1):''});
 const objective=displayObjective();
 const training=Arts.available(p);$('training').hidden=!training;$('training').textContent=training;
 const title=g.night?'长夜 '+g.floor+' · '+g.curse.name:g.z?g.map.name+' · '+(b?'首领':g.wave+' / 3 阵'):p.cleared===4?'渡口 · 百鬼长夜':'主线 · '+chapters[p.unlocked].name;
 let desc=g.z?(g.next?'下一阵　'+Math.ceil(g.next)+' 秒':b?'避开红圈，击败'+b.name:'余敌 '+g.mobs.length+'　·　点击追击'):(p.cleared===4?'前往渡口，开启新的挑战':'前往渡口，寻回第'+roman[p.unlocked]+'张名帖');
 if(g.chapter&&!g.night&&!p.writs.includes(p.cycle*10+g.z)){
   const status=['',g.run.potions?'已服药':'不服药破阵',g.run.chest?'已开匣':'开灯匣',b?Math.max(0,Math.ceil(40-(g.run.time-g.run.bossTime)))+' 秒':'40 秒内击败鬼将',b?'受伤 '+g.run.bossHits+' / 3 次':'判官战受伤 ≤ 3 次'];
   desc+='<br>悬赏 · '+status[g.z]
 }
 if(objective){
   const [name,body,act]=objective,el=$('objective');
   if(el.dataset.label!==name+body||el.dataset.act!==act){el.dataset.label=name+body;el.innerHTML='<b>'+name+'</b><p>'+body+'</p>';el.dataset.act=act;el.classList.toggle('after-fight',act==='settle')}
 }else if($('objective').dataset.label!==title+desc){$('objective').dataset.label=title+desc;$('objective').innerHTML=`<b>${title}</b><p>${desc}</p>`;}
 radar($('radar'),g)
}
