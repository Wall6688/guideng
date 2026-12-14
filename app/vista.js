'use strict';
// Pause through the regular panel mechanism. Only the framing changes here,
// never the live camera, the player's destination, or the scene itself.
const Vista=(()=>{
 const edgeX=420,edgeY=520;
 const minZoom=Math.max(W/(MW-2*edgeX),H/(MH-2*edgeY));

 function toggle(){
   if(panel==='vista')return closePanel();
   if(panel||!g?.landscape||g.dead)return;
   const scene=g.landscape,floor=Scape.terrainLayer(scene);
   const layers=[...scene.props,...(scenery[g.z]||[]),...g.animals,g.h,g.pet];
   // Show the landscape, local residents and the traveller, without revealing
   // distant enemies, treasures, quest markers or combat information.
   if(g.safe)layers.push(...g.points);
   const ordered=layers.filter(Boolean).sort((a,b)=>a.y-b.y);
   let x=g.z===5?3880:g.h.x,y=g.z===5?2080:g.h.y-110,zoom=.44;
   let pending=false,drag=null;
   clearInput();tip.hidden=true;panel='vista';overlay.hidden=false;
   overlay.innerHTML=`<section id="vista" role="dialog" aria-label="赏景">
     <h2></h2>
     <div>拖动移景　 滚轮缩放　 ${btn('close','V / Esc　返回','close')}</div>
   </section>`;
   const stage=$('vista');
   stage.querySelector('h2').textContent=g.map.name;

   function frame(){
     pending=false;
     if(!stage.isConnected||panel!=='vista'||g?.landscape!==scene)return;
     const w=W/zoom,h=H/zoom,left=x-w/2,top=y-h/2;
     const sx=floor.width/MW,sy=floor.height/MH;
     ctx.save();
     ctx.drawImage(floor,left*sx,top*sy,w*sx,h*sy,0,0,W,H);
     ctx.scale(zoom,zoom);ctx.translate(-left,-top);
     for(const o of ordered){
       const radius=o.width||o.ht||240;
       if(o.x+radius<left||o.x-radius>left+w||o.y<top-80||o.y-(o.ht||240)>top+h)continue;
       if(o.art)Scape.paintSprite(ctx,o.art,o.x,o.y,o.ht,o.flip);
       else if(o.i!==undefined)prop(o.i,o.x,o.y,o.ht);
       else if(o.action)pointDraw(o,g);
       else actor(o,g.t)
     }
     ctx.restore()
   }
   function redraw(){
     const marginX=W/(2*zoom)+edgeX,marginY=H/(2*zoom)+edgeY;
     x=cap(x,marginX,MW-marginX);y=cap(y,marginY,MH-marginY);
     if(!pending){pending=true;requestAnimationFrame(frame)}
   }
   stage.addEventListener('wheel',e=>{
     e.preventDefault();
     const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
     const next=cap(zoom*Math.exp(-cap(delta,-250,250)*.0016),minZoom,1);
     const b=stage.getBoundingClientRect();
     // Keep the selected blossom or rooftop under the cursor while zooming.
     x+=((e.clientX-b.left)*W/b.width-W/2)*(1/zoom-1/next);
     y+=((e.clientY-b.top)*H/b.height-H/2)*(1/zoom-1/next);
     zoom=next;redraw()
   },{passive:false});
   stage.addEventListener('pointerdown',e=>{
     if(e.button!==0||!e.isPrimary||e.target.closest('button'))return;
     e.preventDefault();stage.setPointerCapture(e.pointerId);
     drag={id:e.pointerId,x:e.clientX,y:e.clientY};stage.classList.add('moving')
   });
   stage.addEventListener('pointermove',e=>{
     if(drag?.id!==e.pointerId)return;
     x-=(e.clientX-drag.x)/(scale*zoom);y-=(e.clientY-drag.y)/(scale*zoom);
     drag.x=e.clientX;drag.y=e.clientY;redraw()
   });
   stage.addEventListener('lostpointercapture',()=>{
     drag=null;stage.classList.remove('moving')
   });
   redraw()
 }
 return {toggle}
})();
