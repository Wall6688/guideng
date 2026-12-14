'use strict';
let proposedName='',mapFocus=5;
const safeName=p=>Land.validName(p.name)?p.name:jobs[p.job].name;
function inputName(s){return `<div class="row name-field"><label for="heroName">角色名</label><input id="heroName" autocomplete="off" value="${Land.validName(s)?s:''}" maxlength="20" spellcheck="false" placeholder="1–10 个字" />${box('random','随机','thin')}</div>`}
function rename(){
 modal('rename','更名',`${inputName(g.p.name)}<p class="sub" style="margin:15px 0">可用汉字、英文字母、数字与间隔号，最多十个字。更名不影响装备与进度。</p>${box('confirmName','保存名字','primary')}`,570,'settings')
}
function showMap(z){
 const p=g.p,current=g.z;
 mapFocus=Number.isInteger(z)?z:current;
 const f=mapFocus,area=Land.get(f),isDungeon=f>=1&&f<=4;
 const visited=Land.allowed(p,f),locked=isDungeon&&p.unlocked<f;
 const origin=g.chapter?Land.parent[current]:current;
 const path=Land.route(origin,f),step=path[1];
 const connected=step!=null&&g.points.some(o=>o.to===step);
 const required=(isDungeon?1+(f-1)*3:area.min||1)+12*p.cycle;
 const edges=Land.edges.map(([a,b])=>{
   const [x,y]=Land.pos[a],[u,v]=Land.pos[b],on=path.includes(a)&&path.includes(b)&&Math.abs(path.indexOf(a)-path.indexOf(b))===1;
   return `<line x1="${x*10}" y1="${y*5.5}" x2="${u*10}" y2="${v*5.5}" stroke="black" stroke-width="5" opacity=".45"/><line x1="${x*10}" y1="${y*5.5}" x2="${u*10}" y2="${v*5.5}" stroke="${on?'#ffda78':'#fff0cd'}" stroke-width="${on?3:1.8}" stroke-dasharray="5 4" opacity="${on?1:.72}"/>`
 }).join('');
 const pins=Land.pos.map(([x,y],i)=>{
   const d=i>0&&i<=4,v=Land.allowed(p,i);
   return btn('region:'+i,`<i></i><span>${Land.get(i).name}</span>`,
     'pin '+(i===f?'focus ':'')+(d?'dungeon ':'')+(i===current?'current ':'')+(v?'visited':''),false,`style="left:${x}%;top:${y}%"`)
 }).join('');
 let controls='';
 if(f===current)controls='<p class="jade">当前所在地</p>';
 else if(locked)controls=`<p class="red">须先攻破${chapters[f-1].name}</p>`;
 else{
   if(visited)controls+=box('travel:'+f,isDungeon?'进入秘境':'驿路传送','primary');
   if(connected){
     if(!visited&&path.length>2)controls+=box('route:'+f,'沿路前往 '+area.name,'primary');
     controls+=box('walk:'+step,(path.length>2?'先到 ':'寻路至 ')+Land.get(step).name,!visited&&path.length===2?'primary':'')
   }
   if(!visited&&!connected&&g.chapter)controls+=box('travel:'+origin,'离开秘境，回'+Land.get(origin).name,'primary')
 }
 modal('map','九川舆图',`<div class="row atlas-wrap"><div class="atlas"><svg viewBox="0 0 1000 550" preserveAspectRatio="none">${edges}</svg>${pins}
 <div class="map-legend">◆ 秘境　 <span class="jade">● 已到访</span>　○ 未探索　<span class="gold">✦ 当前位置</span></div></div>
 <section class="atlas-detail column"><div class="vista" style="background-image:url(art/${f}.png)">${isDungeon?`<img alt="" src="${Actors.figure('b'+(f-1))}">`:''}<h2>${area.name}</h2></div>
 <p class="gold">${isDungeon?'秘境 · '+area.boss:(area.tier||'主城')}　${!f||f===5||f===11?'安全区':'推荐 '+required+' 级'}</p>
 <p>${area.desc||(isDungeon?area.line+' '+area.set+'套装更易在这里掉落。':'守灯人和红绡在这里等你。赶路之前，可以补充药品、整理行囊，查阅四方悬赏。')}</p>
 <p class="sub">${f===current?g.chapter?'完成战斗后拾取物品，按 Enter 结算。':'右键点击小地图可直接跑到该处。':path.map(i=>Land.get(i).name).join(' → ')}</p>
 <div class="grow"></div>${controls}</section></div>
 <div class="row between" style="margin-top:20px">${box('hunts','山海游历')}${g.chapter?'':box('sights','本地寻景　'+g.points.filter(o=>o.scenic!=null&&o.seen).length+'/3')}<small>${g.night?'离开会结束本次长夜。':'初次探索须沿路前往，已到访区域可直接传送。'}</small>
 ${p.cleared===4?box('cycle','下一周目'):''}${box('night','百鬼长夜 · '+(Night.unlocked(p)?'最高 '+p.best+' 层':'结局后开启'),'',!Night.unlocked(p))}</div>`,1388,'close',`<span class="gold">已探索 ${p.visited.filter(n=>n===0||n>=5).length} / ${Land.pos.length-4}　·　第 ${p.cycle+1} 周目</span>`)
}
function hunts(){
 const p=g.p;
 modal('hunts','山海游历',`<p>每处野外狩猎六只野怪，可引出当地头领。头领会掉落玄品以上的装备，记得走上去拾取。离开该地，诱敌进度重置。</p><div class="column" style="margin:20px 0;gap:9px">
 ${[6,7,8,9,10].map(i=>btn('region:'+i,`<div class="row"><div class="zone-thumb" style="background-image:url(art/${i}.png)"></div><div class="grow"><b class="gold">${Land.get(i).name}　·　${Land.get(i).champ}</b><p class="sub">${Land.get(i).mob.join('　/　')}</p></div><span class="${p.hunts[i]?'jade':'sub'}">${p.hunts[i]?'已斩 '+p.hunts[i]+' 次':'待讨伐'}</span></div>`,'tile','', 'style="padding:8px 15px"')).join('')}</div>
 <div class="row between"><small>红绡的四章悬赏可在归灯簿中查阅。</small>${box('map','打开舆图')}</div>`,795)
}
function guide(){
 modal('guide','渔翁的叮嘱',`<p class="story">${g.p.name}，看见村东那片红霞了吗？桃花开得正好。进林时走轻些，别惊了树下的小鹿。</p><hr><p>穿过桃花林就是晴沙滩，也可以沿东南海路直达。到了海边，先打几只海蟹，记得走到战利品上拾取。北面通往纸衣巷，向东穿过石桥原可以到栖灯镇。</p><div class="row mid" style="margin-top:25px">${box('sights','岛上寻景')}${box('walk:6','走海路')}${box('walk:11','去桃花林','primary')}</div>`,792)
}
function sights(){
 if(g.chapter)return showMap();
 const places=g.points.filter(o=>o.scenic!=null),visited=places.filter(o=>o.seen).length;
 const position=o=>`style="left:${o.x*100/MW}%;top:${o.y*100/MH}%"`;
 const bearing=o=>['东','东南','南','西南','西','西北','北','东北'][(Math.round(dir(g.h,o)*4/Math.PI)+8)%8];
 const pins=places.map(o=>btn('scenic:'+o.scenic,
   `<i></i><span>${o.title}</span>`,'pin view '+(o.seen?'visited ':'')+(o.y<MH/2?'north':'south'),false,position(o))).join('');
 const roads=g.points.filter(o=>o.to!=null).map(o=>btn('walk:'+o.to,
   `<span>${Land.get(o.to).name}</span>`,'local-road '+(o.x<MW/2?'west':'east'),false,position(o))).join('');
 const list=places.map(o=>btn('scenic:'+o.scenic,`
   <div class="row between"><h3>${o.title}</h3><span class="${o.seen?'jade':'gold'}">${o.seen?'已游':'未游'}</span></div>
   <p>${o.seen?o.line:dist(g.h,o)<132?'已到附近，点击记下这处风景。':'在你'+bearing(o)+'面，点击寻路前往。'}</p>
 `,'tile place')).join('');
 modal('sights',g.map.name+' · 寻景',`
   <div class="row local-layout">
     <div class="local-land" style="background-image:url(art/${g.z}.png)">
      <canvas id="localTerrain" width="1530" height="862"></canvas><div class="local-limits"></div>${roads}${pins}<i class="location" ${position(g.h)}></i>
      <div class="map-legend">● 当前位置　 <span class="jade">◆ 已游</span>　◇ 未游　 ·　虚线内可通行</div>
     </div>
     <div class="column grow">${list}</div>
   </div>
   <div class="row between" style="margin-top:22px"><small>初访有铜钱，游遍本地三景另得一件装备。走到物品上拾取。</small>${box('map','九川舆图')}</div>`,
   1230,'close',`<span class="gold">本地 ${visited} / 3　·　九川 ${g.p.shrines.length} / ${Object.keys(Land.views).length*3}</span>`);
 const el=$('localTerrain');
 if(el&&g.landscape)Scape.radar(el.getContext('2d'),g,el.width,el.height)
}
function visitScenic(index){
 const o=g.points.find(v=>v.scenic===index);
 if(!o)return;
 if(panel==='sights')closePanel();
 g.routePlan=null;g.target=null;g.auto=false;
 if(dist(o,g.h)>136)g.interact(o,true);
 else{g.goal=null;Land.stamp(g,o)}
}
function focusRoad(to,destination){
 const gate=g.points.find(v=>v.to===to);if(!gate)return;
 closePanel();g.target=null;g.auto=false;
 g.routePlan=destination!=null?{gate,destination}:null;
 g.interact(gate,true)
}
function followRoute(destination){
 if(g.chapter||destination===g.z||!Land.get(destination))return;
 if(destination>0&&destination<=4&&destination>g.p.unlocked)return;
 const next=Land.route(g.z,destination)[1];
 if(next!=null)focusRoad(next,destination)
}
function showReturn(fn,why='离开这里'){
 const n=g.drops.list.length;
 if(!n&&!g.chapter)return fn();
 confirmAct(why,(n?'地上还有 '+n+' 件物品，离开后将消失。':'')+(g.night?'长夜层数与临时加护将重置。':g.chapter?'本次阵次会结束。':'')+'已拾取的物品与阅历会保留。',fn)
}
function showNameError(){toast('请填写 1–10 个汉字、字母、数字或间隔号');$('heroName')?.focus()}
function openRoad(to){
 if(!g.points.some(o=>o.to===to&&dist(o,g.h)<=139))return;
 if(to>0&&to<=4&&to>g.p.unlocked){toast('先攻破'+chapters[to-1].name+'，才能进入此地');return}
 const plan=g.routePlan;
 g.goal=null;g.roadLock=2;g.routePlan=null;
 showReturn(()=>{
   travel(to,true);
   if(plan?.gate.to===to&&to!==plan.destination)followRoute(plan.destination)
 },'前往'+Land.get(to).name)
}
function displayObjective(){
 const p=g.p;
 if(g.cleared)return ['战利品 · '+g.drops.list.length+' 件','走上物品拾取<br>点此结束或按 Enter','settle'];
 if(g.routePlan&&g.goal===g.routePlan.gate){
   const {gate,destination}=g.routePlan;
   return ['前往 '+Land.get(destination).name,'下一个路口 · '+Land.get(gate.to).name+'<br>点击地面或按方向键停止','region:'+destination]
 }
 if(g.wild){
   const chief=g.mobs.find(m=>m.champion);
   const tip=chief?'头领已现身 · 点击追击':'狩猎 '+Math.min(6,g.localKills)+' / 6　·　点击追击';
   return [g.map.name+' · '+g.map.tier,tip+'<br>踩到物品拾取　M 查看路线','track']
 }
 if(g.z===5&&!p.visited.includes(11))return ['初行 · 桃花林','点击寻路至村东<br>M 舆图　K 武学','walk:11'];
 if(g.z===11)return ['桃花林 · 寻景','寻访三景，遇鹿听花落<br>点击前往晴沙滩','walk:6'];
 if(g.z===5&&!p.visited.includes(6))return ['初行 · 晴沙滩','点击寻路到海边<br>M 舆图　K 武学','walk:6'];
 if(g.safe&&p.cleared<4){
   const target=p.unlocked,via=Land.get(Land.parent[target]).name;
   return ['主线 · '+chapters[target].name,'经'+via+'进入秘境<br>点击查看路线　K 修炼','region:'+target]
 }
 if(g.safe)return ['渡口 · 百鬼长夜','点击选择长夜或下一周目','map'];
 return null
}
function arrival(z){
 if(g.chapter)return;
 if(g.wild)log('野外 · 击杀六只野怪引出头领，战利品需踩取','#ffe8b0');
 else if(z===11)log('落英如雨。按 M 寻访林间三景。','#ffdbdd');
 else log(z===5?'往东可入桃花林，东南海路通往晴沙滩。':'点击路标出城，或按 M 查看舆图。','#ffe4a7')
}
function requestSettle(){
 if(!g.cleared)return;
 const n=g.drops.list.length;
 if(n)confirmAct('结束拾取','还有 '+n+' 件物品留在地上。选择确定后无法返回拾取。',()=>g.settle());
 else g.settle()
}
