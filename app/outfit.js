'use strict';
// One preview, two equipment snapshots. Neither rotation nor fitting writes to the save.
const Fitting=(()=>{
 let facing=1,stride=0,before=false;
 const effect=['武器品阶与强化影响背饰和流光','衣甲改变衣料、滚边与脚下的光环','冠饰在头顶凝成一圈星光','项链在肩侧环绕','手镯在腕侧散发流光','戒指留下低悬的萤火'];
 const compass=['东','东南','南','西南','西','西北','北','东北'];
 function gear(){
   const pieces=g.p.gear.slice(),item=getItem();
   if(!before&&item)pieces[item.slot]=item;
   return pieces
 }
 function slot(piece,i){
   const focus=getItem()?.slot===i;
   return `<div class="slot-summary row ${focus?'focus':''}">${piece?equipmentIcon(piece,52):'<i class="empty-piece"></i>'}
    <div><small>${Loot.slots[i]}　${piece?Loot.quality[piece.q]:''}</small>
    <div style="color:${piece?Loot.colors[piece.q]:'#a0afa8'}">${piece?itemLabel(piece):'未装备'}</div></div></div>`
 }
 function show(){
   const p=g.p,pieces=gear(),a=getItem(),tryOn=a&&selected.startsWith('bag:'),effects=Loot.effects({gear:pieces});
   modal('fitting',p.name+' · '+Arts.classes[p.job],`<section class="wardrobe">
    <div>${[0,1,2].map(i=>slot(pieces[i],i)).join('')}</div>
    <div class="model">
      <canvas width="944" height="922" id="costume"></canvas>
      <div class="row mid">${box('turn:-1','‹　左转','thin')}<span class="gold">${compass[facing]}</span>${box('turn:1','右转　›','thin')}${box('stride',['行走','奔跑','站立'][stride],'thin')}</div>
    </div>
    <div>${[3,4,5].map(i=>slot(pieces[i],i)).join('')}</div>
   </section>
   <div class="row between" style="margin-top:18px"><div>
    <p class="gold">${a?effect[a.slot]:''}</p>
    <p class="sub">${effects.join('　')||'同套穿戴两件、四件时，脚下会显出不同的纹样。'}</p>
   </div><div class="row">${tryOn?box('compare',before?'试穿新装':'查看原装')+box('putOn','穿戴','primary'):''}${box('backBag','返回行囊')}</div></div>`,
    1168,'backBag',`<span class="jade">${tryOn&& !before?'试穿中':'当前外观'}</span>`)
 }
 function action(type,step){
   if(type==='outfit'){facing=1;stride=0;before=false}
   if(type==='turn')facing=(8+facing+step)%8;
   if(type==='stride')stride=(stride+1)%3;
   if(type==='compare')before=!before;
   if(type==='putOn'&&getItem()&&selected.startsWith('bag:')){
     itemAct('equip');before=false
   }
   show()
 }
 function draw(t){
   const el=$('costume');if(!el)return;
   const c=el.getContext('2d');
   c.clearRect(0,0,el.width,el.height);
   wear(c,{...g.h,x:472,y:772,ht:584,direction:facing*Math.PI/4,face:facing>=3&&facing<=5?-1:1,walk:stride>0,running:stride===2,gaitDistance:null,idle:0,hurt:0,attack:0,guard:0,roar:0},g.p.job,gear(),t)
 }
 return {action,draw}
})();
