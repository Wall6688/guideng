'use strict';
// Rank 1 is innate. Ranks 2..5 spend one point each. Rank 3 requires one of two schools.
const Arts=(()=>{
 const paths=[
  [
   ['裂甲','第三击造成 260% 伤害','破军','每击都能横扫 360°'],
   ['断岳','半径扩大至 330','缚足','定身延长至 1.8 秒'],
   ['破阵','落地伤害升至 850%','不屈','落地后无敌 1.6 秒'],
   ['狂锋','战吼期间攻速再提高 40%','铁壁','战吼期间再减伤 25%']
  ],[
   ['连锁','触发第二次弹射','贯雷','主目标伤害升至 180%'],
   ['凛冬','冰封延长至 3 秒','冰裂','额外引爆一次冰刺'],
   ['骤雨','增加两次天雷','天罚','每道天雷半径扩大至 265'],
   ['冰棺','护盾量再增加 50%','反震','护盾受击时反击最近的敌人']
  ],[
   ['蚀骨','魂火附加持续毒伤','回春','魂火命中回复 2% 气血'],
   ['双生','召出第二只灵狼助战 8 秒','噬魂','灵狼狂怒期间造成三倍撕咬伤害'],
   ['花海','幽莲再绽放两次','镇邪','每次绽放都短暂定身'],
   ['清心','治疗后 6 秒内每秒再回复 3% 气血','符阵','治疗后周围妖邪受到伤害并定身']
  ]
 ];
 const classes=['战士','法师','道士'];
 const extras=[
  ['破军战吼','6 秒内普攻加速 30%，受到伤害降低 20%。',16],
  ['凝霜盾','获得相当于 25% 最大气血的护盾，持续 10 秒。',16],
  ['回魂咒','立即恢复 22% 气血，6 秒内灵狼撕咬伤害翻倍。',16]
 ];
 const icons=[19,16,8],req=[0,1,2,4,7,10];
 function init(p){
   if(!p.arts)p.arts=[1,1,1,1];
   if(!p.school)p.school=[0,0,0,0];
 }
 function cost(p){return p.arts.reduce((n,v)=>n+v-1,0)}
 function available(p){return Math.max(0,Math.min(16,p.level-1)-cost(p))}
 function improve(p,k,path=0){
   const r=p.arts[k];
   if(!r||r>=5||p.level<req[r+1]||!available(p)||r===2&&path!==1&&path!==2)return false;
   if(r===2)p.school[k]=path;
   p.arts[k]++;return true
 }
 function reset(p){p.arts.fill(1);p.school.fill(0)}
 const power=(p,k)=>1+(p.arts[k]-1)*.12;
 const extra=(p)=>p.arts[3]-1;
 function utility(G){
   const p=G.p,h=G.h,k=p.school[3],n=extra(p),c=jobs[p.job].color;
   G.play('summon');G.fx('spawn',h,.75,c,{size:102});G.fx('spin',h,.54,c,{size:172});
   if(p.job===0)h.roar=6+n*.8;
   if(p.job===1){
     h.guard=Math.round(G.s.hp*(.25+n*.045)*(k===1?1.5:1));h.shieldTTL=10
   }
   if(p.job===2){
     G.heal(G.s.hp*(.22+n*.04));if(G.pet)G.pet.rage=Math.max(G.pet.rage,6);
     if(k===1)for(let i=1;i<=6;i++)G.after(i,()=>G.heal(G.s.hp*.03));
     if(k===2)G.aoe(h,250,2,1.75)
   }
 }
 function describe(p,i){
   const path=paths[p.job][i],k=p.school[i],n=p.arts[i]-1;
   const add=i<3?'招式伤害 +'+(n*12)+'%':['持续 '+(6+n*.8).toFixed(1)+' 秒','护盾 '+(25+n*4.5)+'%','瞬间恢复 '+(22+n*4)+'%'][p.job];
   return add+(k?' · '+path[k*2-2]+'\\n'+path[k*2-1]:'')
 }
 return {init,paths,req,available,improve,reset,classes,extras,icons,power,utility,describe}
})();
function showArts(){
 const p=g.p,j=p.job;
 modal('arts','武学修炼',`<div class="row between"><span class="gold">${p.name}　·　${Arts.classes[j]}　${p.level} 级</span><span>2 至 17 级每级得一点，三重任选一门进阶。　<b class="jade">可用修为 ${Arts.available(p)}</b></span></div>
 <div class="grid arts-grid">${[...jobs[j].skills,Arts.extras[j]].map(([name,desc],i)=>{
   const r=p.arts[i],k=p.school[i],path=Arts.paths[j][i],limited=r>=5||p.level<Arts.req[r+1]||!Arts.available(p);
   return `<section class="art-card tile"><div class="row">${ic(i===3?Arts.icons[j]:5*j+i,56)}<div class="grow"><h3>${name} <kbd>${keysName[i===3?5:i]}</kbd></h3><div class="rank">${Array.from({length:5},(_,a)=>a<r?'◆':'◇').join(' ')}</div></div>${r===2?'<span class="gold">三重择一</span>':box('learn:'+i,r===5?'已圆满':p.level<Arts.req[r+1]?Arts.req[r+1]+' 级可学':'升至 '+(r+1)+' 重','thin',limited)}</div>
   <p>${desc}</p><p class="jade">${Arts.describe(p,i).split('\\n')[0]}　${i<3?'每重 +12%':['每重 +0.8 秒','每重 +4.5%','每重 +4%'][j]}</p>
   <div class="row branches">${[1,2].map(n=>btn('learn:'+i+':'+n,`<b>${path[2*n-2]}${k===n?' · 已悟':''}</b><p>${path[2*n-1]}</p>`,'tile '+(k===n?'known':''),r!==2||limited)).join('')}</div></section>`
 }).join('')}</div><div class="row between"><small>达到 2、4、7、10 级时开放下一重，最多分配 16 点修为。在安全区可免费重修。</small>${box('respec','重置修为','thin',!g.safe||!p.arts.some(v=>v>1))}</div>`,1200)
}
