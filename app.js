const $=id=>document.getElementById(id),canvas=$('map'),ctx=canvas.getContext('2d'),{C,B}=D
const S={x:0,y:0,z:1,a:0,p:.66,model:false,filter:'',b:null,u:null,hover:null}
const base=new Image();base.onload=()=>draw();base.src='base.png'
let W,H,scale,hits=[],drag,frame,ratio
function bounds(points){
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),l=Math.min(...xs),r=Math.max(...xs),t=Math.max(...ys),b=Math.min(...ys)
 return {x:(l+r)/2,y:(t+b)/2,w:r-l,h:t-b}
}
const full=bounds(D.district.flat())
const estates=bounds(C.flatMap(a=>a.boundary.flat()))
let orbit=false,initial=true
function fitEstates(){return Math.min((W-55)/estates.w,(H-140)/estates.h)/scale}
const visible=b=>!S.filter||S.filter===b.community
function resize(){
 W=canvas.clientWidth;H=canvas.clientHeight;ratio=devicePixelRatio
 canvas.width=W*ratio;canvas.height=H*ratio
 scale=Math.min((W-100)/full.w,(H-94)/full.h)
 if(initial){Object.assign(S,{x:estates.x,y:estates.y,z:fitEstates()});initial=false}
 draw()
}
function projection(){
 const a=S.model?S.a:0,p=S.model?S.p:0,k=scale*S.z,c=Math.cos(a),s=Math.sin(a),v=Math.cos(p),h=Math.sin(p)
 function project([x,y],z=0){x-=S.x;y-=S.y;return [W/2+k*(x*c-y*s),H/2-k*((x*s+y*c)*v+z*h)]}
 function delta(dx,dy){return [(c*dx-s*dy/v)/k,(-s*dx-c*dy/v)/k]}
 return {project,delta,k,c,s,v,h}
}
function shape(points,fill,stroke,width=1,hit=null,closed=true){
 const p=new Path2D()
 points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
 if(closed)p.closePath()
 if(fill){ctx.fillStyle=fill;ctx.fill(p)}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(p)}
 if(hit)hits.push({p,...hit})
}
function label(t,[x,y],size,color,bg){
 ctx.font='600 '+size+'px "Microsoft YaHei",sans-serif'
 if(bg){
 const w=ctx.measureText(t).width+15
 ctx.beginPath();ctx.roundRect(x-w/2,y-size*.8,w,size*1.6,6);ctx.fillStyle=bg;ctx.fill()
 }else{ctx.strokeStyle='white';ctx.lineWidth=2.4;ctx.strokeText(t,x,y)}
 ctx.fillStyle=color;ctx.fillText(t,x,y)
}
const tip=$('tip'),nameHits=[],badgeHits=[],roadLabels=[]
function popup(e,message){
 tip.hidden=!message
 if(!message)return
 tip.textContent=message
 tip.style.left=Math.max(6,Math.min(innerWidth-tip.offsetWidth-10,e.clientX+16))+'px'
 tip.style.top=Math.max(6,Math.min(innerHeight-tip.offsetHeight-10,e.clientY+18))+'px'
}
function summary(a){
 const bs=B.filter(b=>b.community===a.name&&!b.facility)
 return a.name+(bs.length?' '+bs.length+'栋 '+(a.total==null?'单元待核':a.total+'单元')+(a.homes==null?'':' '+a.homes+'户'):' · 暂无统计')
}
function unitText(b,u){return b.community+' '+b.number+'号楼 · '+u.number+'单元 · '+(b.blocks?(b.number==='34'?'北侧及东翼3层 · 南侧主体5层':'北侧3层 · 南侧5层'):stat(u.floors,'层'))}
function stat(value,suffix){return value==null?'待核':value+suffix}
function unitCount(b){return b.count==='/'||b.count===0?'不设单元':b.count==null?'单元数待核':b.count+' 单元'}
function buildingText(b){
 return b.facility?b.facility+'\n合兴社区居委会 · '+(b.blocks?(b.number==='34'?'北侧及东翼3层 · 南侧主体5层':'北侧3层 · 南侧5层'):stat(b.floors,' 层')):b.community+' · '+b.number+' 号楼\n'+unitCount(b)+'　'+(b.blocks?(b.number==='34'?'北侧及东翼3层 · 南侧主体5层':'北侧3层 · 南侧5层'):stat(b.floors,' 层'))+'　'+stat(b.homes,' 户')
}
function blockHeight(b,u){
 if(b.blocks&&!u)return 15*D.hs
 return (u?.height||b.height||(String(b.floors)==='3？'?9:D.H))*D.hs
}
function roofBlock(b,u,P,h,detail,part){
 const geom=part?.geometry??(u?u.geometry:b.outline),z=S.model?blockHeight(b,part||u):0
 const ground=geom.map(p=>P(p)),roof=geom.map(p=>P(p,z))
 const target={b,u:detail&&!u?.sealed?u:null},active=b===S.b,chosen=!!u&&S.u===u,hover=S.hover?.b===b&&(!S.hover.u||S.hover.u===u)
 const ink=chosen?'#005747':active?'#107566':'#647d81'
 if(h){
  const winding=ground.slice(1).reduce((v,[x,y],i)=>v+ground[i][0]*y-ground[i][1]*x,0)
  const walls=roof.slice(1).map((p,i)=>[roof[i],p,ground[i+1],ground[i]]).filter(([a,b])=>(b[0]-a[0])*winding<0)
  walls.sort((a,b)=>a[0][1]+a[1][1]-b[0][1]-b[1][1])
  for(const wall of walls){
   const light=Math.abs(wall[0][1]-wall[1][1])<Math.abs(wall[0][0]-wall[1][0])
   shape(wall,chosen?'#057264':active||hover?(light?'#69bdae':'#369482'):b.facility?'#cb8540':light?'#d1dcdf':'#a3b6bc',active?'#357e76':'#8a9da2',detail?.9:.45,target)
   const floors=part?.floors??u?.floors??b.floors
   const gap=(wall[3][1]-wall[0][1])/floors
   if(Number.isInteger(floors)&&floors>1&&gap>2.6){
    ctx.beginPath()
    for(let i=1;i<floors;i++){
     ctx.moveTo(wall[0][0],wall[0][1]+i*gap)
     ctx.lineTo(wall[1][0],wall[1][1]+i*gap)
    }
    ctx.lineWidth=.8
    ctx.strokeStyle=active||hover?'#efffff70':'#39566948'
    ctx.stroke()
   }
  }
 }
 shape(roof,b.facility?'#ffd799':chosen?'#087467':hover?'#b4efdd':active?'#85dfc9':'#fffefa',ink,active?1.35:detail?1:.8,target)
 if(!part&&detail&&u&&!u.sealed){
  const w=bounds(roof).w
  label(String(u.number),P(u.door?[u.door[0]-u.slope*6,u.door[1]-6]:u.position,z),Math.min(15,Math.max(10,8+S.z)),chosen?'white':'#193939',chosen?'#087467':null)
 }
}
function streets(P,k){
 roadLabels.length=0
 const roads=D.axes.map(a=>({...a,pts:a.line.map(p=>P(p))}))
 ctx.save()
 ctx.fillStyle=D.roadFill
 for(const surface of D.paving){
  ctx.beginPath()
  for(const ring of surface){
   ring.forEach((pt,i)=>i?ctx.lineTo(...P(pt)):ctx.moveTo(...P(pt)))
   ctx.closePath()
  }
  ctx.fill('evenodd')
 }
 ctx.lineJoin='round';ctx.lineCap='round'
 // Original Rhino linework only. Axes are guides for text placement.
 for(const path of D.roads)shape(path.map(pt=>P(pt)),null,'#344960',Math.max(.95,1.7*k),null,false)
 for(const r of roads){
  if(!r.name)continue
  let best
  for(let i=1;i<r.pts.length;i++){
   const [x,y]=r.pts[i-1],[endX,endY]=r.pts[i],dx=endX-x,dy=endY-y,L=Math.hypot(dx,dy)
   if(L<74)continue
   const pad=48/L,t=S.z<1.85?.5:Math.max(pad,Math.min(1-pad,((W/2-x)*dx+(H/2-y)*dy)/(L*L)))
   const X=x+t*dx,Y=y+t*dy,score=Math.hypot(X-W/2,Y-H/2)
   if(X<48||Y<48||X>W-48||Y>H-72||best&&score>=best.score)continue
   best={X,Y,score,dx,dy}
  }
  
  if(!best)continue
  const {X,Y,dx,dy}=best,vertical=Math.abs(dy)>Math.abs(dx),sz=Math.min(16,13+S.z)
  roadLabels.push([X,Y,vertical?46:73,vertical?57:28])
  ctx.save();ctx.translate(X,Y)
  if(vertical){
   ctx.rotate(-Math.atan(dx/dy))
   Array.from(r.name).forEach((ch,i)=>label(ch,[0,(i-(r.name.length-1)/2)*(sz+2)],sz,'#152d46'))
  }else{
   ctx.rotate(Math.atan(dy/dx));label(Array.from(r.name).join(' '),[0,0],sz,'#152d46')
  }
  ctx.restore()
 }
 ctx.restore()
}
function centerMarker(b,pt){
 const [x,y]=pt,r=S.z>=2?14:11
 const star=Array.from({length:10},(_,i)=>{
  const a=i*Math.PI/5-Math.PI/2,d=i%2?r*.46:r
  return [x+Math.cos(a)*d,y+Math.sin(a)*d]
 })
 ctx.save();ctx.shadowColor='#8c360a66';ctx.shadowBlur=4
 shape(star,'#e85130','white',1.7,{b});ctx.restore()
 badgeHits.unshift({b,pt})
 if(S.z>=2)label(b.facility,[x,y-r-15],14,'#fff','#a73d24')
}
// Use the midpoint of the entrance feature, including notches split into two edges.
function facadeEntry(b,pts){
 // 原始独栋外轮廓中，入口所在墙段的起点序号（从零开始）
 if(b.community==='绿中海'&&!b.units.length){
  const i={1:1,2:21,3:2,5:14,6:4,7:10,8:22,9:3,10:7,11:12,12:20,
   15:7,16:13,17:20,18:7,19:1,20:18,21:7,22:11,23:14,24:18,
   25:7,26:11,27:7,28:8,29:7,30:6,31:6,32:4,33:20}[b.number]
  if(i!=null&&pts[i+1]){
   const [x,y]=pts[i],[X,Y]=pts[i+1],dx=X-x,dy=Y-y
   const dot=({北:dx,南:-dx,东:-dy,西:dy})[b.entry[0]]
   if(Math.abs(dot)>.95*Math.hypot(dx,dy)){
    const sign=Math.sign(dot)
    return {x:(x+X)/2,y:(y+Y)/2,dx,dy,nx:-dy*sign,ny:dx*sign}
   }
  }
 }
 let a,q
 if(b.community==='景秀丽都'){
  const north=Math.max(...pts.map(p=>p[1]))
  const lip=pts.filter(p=>north-p[1]<.01).sort((a,b)=>a[0]-b[0])
  a=lip[0];q=lip.at(-1)
 }else if(b.community==='绿中海'&&['46','48'].includes(b.number)){
  // Two equal south-facing shoulders flank the recessed door.
  const sides=pts.slice(1).map((p,i)=>[pts[i],p]).filter(([[x,y],[X,Y]])=>
   X>x&&Math.abs(Math.hypot(X-x,Y-y)-11.44)<.02)
  if(sides.length!==2)return
  const [left,right]=sides.sort((a,b)=>a[0][0]-b[0][0])
  const count=pts.length-1
  a=pts[(pts.indexOf(left[1])+1)%count]
  q=pts[(pts.indexOf(right[0])+count-1)%count]
 }
 if(!a||a===q)return
 const dx=q[0]-a[0],dy=q[1]-a[1],ny=b.community==='景秀丽都'?1:-1
 return {x:(a[0]+q[0])/2,y:(a[1]+q[1])/2,dx,dy,nx:-ny*dy/dx,ny}
}
// Find the highest roof edge in a fixed strip of the model, independent of zoom.
function badgeTop(b,roof,P,x,projectionScale){
 ctx.font='600 12px "Microsoft YaHei",sans-serif'
 const half=5*projectionScale
 let top=Infinity
 function scan(ring){
  for(let i=1;i<ring.length;i++){
   let [l,y]=ring[i-1],[r,z]=ring[i]
   if(l>r){[l,r]=[r,l];[y,z]=[z,y]}
   if(r<x-half||l>x+half)continue
   const at=z>y?Math.max(l,x-half):Math.min(r,x+half)
   top=Math.min(top,r===l?Math.min(y,z):y+(z-y)*(at-l)/(r-l))
  }
 }
 if(S.model&&b.blocks)for(const part of b.blocks)scan(part.geometry.map(p=>P(p,part.height*D.hs)))
 else scan(roof)
 return top
}
function entries(b,P,k){
 if(!b||!b.entry||b.entry==='未知')return
 const list=b.units.length?b.units:[{geometry:b.outline,position:b.position,entry:b.entry[0]}]
 for(const u of list){
  const dir=({北:[0,1],南:[0,-1],东:[1,0],西:[-1,0]})[u.entry]
  if(!dir)continue
  const pts=u.geometry,box=bounds(pts),center=u.position.slice()
  if(b.entry.includes('靠北'))center[1]=box.y+box.h*.29
  if(b.community==='绿中海'&&b.number==='33')center[1]-=box.h*.20
  let best=null
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],q=pts[i],dx=q[0]-a[0],dy=q[1]-a[1],len=Math.hypot(dx,dy)
   if(len<.001)continue
   const sign=dy*dir[0]-dx*dir[1]>=0?1:-1
   const nx=sign*dy/len,ny=-sign*dx/len,align=nx*dir[0]+ny*dir[1]
   const t=Math.min(.85,Math.max(.15,((center[0]-a[0])*dx+(center[1]-a[1])*dy)/(len*len)))
   const x=a[0]+dx*t,y=a[1]+dy*t
   const depth=(x-center[0])*dir[0]+(y-center[1])*dir[1]
   if(depth<=0||align<.5)continue
   const lateral=Math.abs((x-center[0])*dir[1]-(y-center[1])*dir[0])
   const score=depth*.4-lateral+align*8+Math.min(len,10)*.15
   if(!best||score>best.score)best={x,y,dx,dy,nx,ny,score}
  }
  best=facadeEntry(b,pts)||u.newDoor||best
  if(!best)continue
  if(u.door)best={x:u.door[0],y:u.door[1],dx:1,dy:-u.slope,nx:u.slope,ny:1}
  const {x,y,dx,dy,nx,ny}=best,z=S.model?(b.blocks?9*D.hs:blockHeight(b,u)):0
  const [X,Y]=P([x,y],z),[A,B]=P([x+dx,y+dy],z),[U,V]=P([x+nx,y+ny],z)
  let a=Math.atan2(B-Y,A-X)+Math.PI/2
  if(Math.cos(a)*(U-X)+Math.sin(a)*(V-Y)<0)a+=Math.PI
  const r=Math.max(4,Math.min(12,k*6))
  const pt=(m,n)=>[X+r*(m*Math.cos(a)-n*Math.sin(a)),Y+r*(m*Math.sin(a)+n*Math.cos(a))]
  shape([pt(0,0),pt(1.1,.55),pt(1.1,-.55)],'#c63132','#fff',1.1)
 }
}
function draw(){
 badgeHits.length=nameHits.length=0
 const {project:P,k,v,h,s,c}=projection(),detail=S.z>=D.Z
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H);hits=[]
 ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle'
 if(base.naturalWidth&&D.base){
 const [[x,y],[r,b]]=D.base
 ctx.save()
 if(D.clip){
  ctx.beginPath();D.clip.forEach((pt,i)=>i?ctx.lineTo(...P(pt)):ctx.moveTo(...P(pt)));ctx.closePath();ctx.clip()
 }
 ctx.translate(...P([x,y]));ctx.transform(c,-s*v,s,c*v,0,0);ctx.globalAlpha=.75
 ctx.drawImage(base,0,0,(r-x)*k,(y-b)*k);ctx.restore()
 }
 for(const a of C)for(const ring of a.boundary){
 const on=!S.filter||a.name===S.filter
 shape(ring.map(p=>P(p)),a.color+(on?'50':'12'),a.color+(on?'ee':'60'),on?1.6:1,{a})
 }
 streets(P,k)
 for(const part of D.district)shape(part.map(pt=>P(pt)),null,'#e32b35',Math.max(1.65,k*2.83),null,false)
 $('spin').hidden=$('orbit').hidden=!S.model
 let center=null
 const sorted=B.filter(visible).sort((a,b)=>P(a.position)[1]-P(b.position)[1]),labels=[],occupied=[]
 {
  const shade=new Path2D()
  for(const b of sorted){
   const length=S.model?Math.min(70,blockHeight(b)*k*.33):Math.min(9,2+S.z*.65)
   b.outline.forEach((pt,i)=>{
    const [x,y]=P(pt)
    // Southwest light, northward ground shadow in world coordinates.
    const dx=length*(.342*c-.94*s),dy=-length*v*(.94*c+.342*s)
    if(i)shade.lineTo(x+dx,y+dy);else shade.moveTo(x+dx,y+dy)
   })
   shade.closePath()
  }
  ctx.save()
  ctx.shadowColor='rgba(24,48,68,.22)';ctx.shadowBlur=(S.model?Math.min(13,3+S.z):Math.min(7,2+S.z*.5))*ratio
  ctx.shadowOffsetY=0;ctx.fillStyle='rgba(30,52,71,.17)';ctx.fill(shade);ctx.restore()
 }
 for(const b of sorted){
 const z=S.model?blockHeight(b):0,roof=b.outline.map(p=>P(p,z)),ground=b.outline.map(p=>P(p))
 const bb=bounds(roof)
 if(bb.x+bb.w/2<0||bb.x-bb.w/2>W||bb.y-bb.h/2>H||bb.y+bb.h/2+z*k*h<0)continue
 occupied.push(P(b.position,z))

 if(S.model&&b.blocks){
  const parts=[...b.blocks].sort((a,b)=>P(a.position)[1]-P(b.position)[1])
  for(const part of parts)roofBlock(b,b.units[part.unit]||null,P,h,detail,part)
  if(detail)for(const u of b.units){
   const top=parts.filter(p=>p.unit===b.units.indexOf(u)&&p.floors===5).sort((a,b)=>b.area-a.area)[0]
   label(String(u.number),P(top?.position||u.position,z),Math.min(15,Math.max(10,8+S.z)),S.u===u?'white':'#193939',S.u===u?'#087467':null)
  }
 }else if(b.units.length&&(S.model||detail)){
  const units=[...b.units,...b.sealed].sort((a,b)=>P(a.position)[1]-P(b.position)[1])
  for(const u of units)roofBlock(b,u,P,h,detail)
 }else roofBlock(b,null,P,h,detail)
 if(b.facility)center=[b,P(b.position,z)]
 else if(detail){
  const top=b.community==='绿中海'?badgeTop(b,roof,P,bb.x,k):bb.y-bb.h/2
  const reserve=(S.hover?.b||S.b)===b&&b.entry?.includes('北')?15:0
  const pt=[bb.x,top-11-reserve]
  badgeHits.push({b,pt})
  labels.push([b.number||'?',pt,12,'white','#c63132'])
 }
 else if(bb.w>10||b===S.b)label(b.number||'?',P(b.position,z),Math.min(15,Math.max(9,k*19)),b===S.b?'#00634e':'#203e42')
 }
 const focus=S.hover?.b||S.b
 if(S.model&&focus?.blocks){
  const roofs=focus.blocks.flatMap(part=>part.geometry.map(p=>P(p,part.height*D.hs)))
  const box=bounds(roofs)
  for(let i=badgeHits.length-1;i>=0;i--){
   const {b,pt:[x,y]}=badgeHits[i]
   if(b!==focus&&Math.abs(x-box.x)<box.w/2+16&&Math.abs(y-box.y)<box.h/2+20){
    badgeHits.splice(i,1);labels.splice(i,1)
   }
  }
 }
 for(const l of labels)label(...l)
 entries(S.hover?.b||S.b,P,k)
 if(S.z<1.85)for(const a of C)if(!S.filter||S.filter===a.name){
 const ring=a.boundary.reduce((a,b)=>bounds(a).h>bounds(b).h?a:b),box=bounds(ring.map(p=>P(p)))
 let at=[box.x,box.y],best=Infinity
 const poly=new Path2D();ring.forEach((pt,i)=>i?poly.lineTo(...P(pt)):poly.moveTo(...P(pt)))
 for(let x=box.x-box.w/2;x<=box.x+box.w/2;x+=6)for(let y=box.y-box.h/2;y<=box.y+box.h/2;y+=6){
 if(!ctx.isPointInPath(poly,x*ratio,y*ratio))continue
 if(center&&Math.abs(x-center[1][0])<52&&Math.abs(y-center[1][1])<31)continue
 const score=(roadLabels.some(([i,j,w,h])=>Math.abs(i-x)<w&&Math.abs(j-y)<h)?2000:0)+Math.hypot(x-box.x,y-box.y)+(Math.abs(x-box.x)>Math.max(0,box.w/2-32)?130:0)+occupied.filter(([i,j])=>Math.abs(i-x)<44&&Math.abs(j-y)<18).length*200
 if(score<best){at=[x,y];best=score}
 }
 if(best===Infinity&&center)at=[center[1][0],center[1][1]+40]
 if(a.name==='兴华园'){
  at=[box.x,box.y]
  if(center&&Math.abs(box.x-center[1][0])<51&&Math.abs(box.y-center[1][1])<31){
   at[1]=center[1][1]+(box.y>=center[1][1]?32:-32)
  }
 }
 occupied.push(at);nameHits.push({a,at})
 label(a.name,at,13,'#193752','#fffffff2')
 }
 if(center)centerMarker(...center)
 $('needle').style.transform='rotate('+(-S.a*S.model)+'rad)'
 $('hint').textContent=S.z.toFixed(1)+'×　'+(S.model?(orbit?'左右旋转 · 上下调俯仰 · Shift 拖动移动':'左键移动 · 右键调整视角')+' · ':'拖动移动 · 滚轮缩放 · ')+(detail?'单元按原图从右至左 · 三角指向入口':'放大至 '+D.Z+'× 查看单元')
 for(const id of ['model','flat'])$(id).classList.toggle('active',S.model===(id==='model'))
}
function stop(){
 cancelAnimationFrame(frame);cancelAnimationFrame(spinFrame)
 spinning=false;$('spin').textContent='360°旋转'
}
let spinning=false,spinFrame
function setOrbit(on){
 orbit=on;$('orbit').classList.toggle('active',on);$('orbit').setAttribute('aria-pressed',on)
 $('orbit').textContent=on?'返回移动':'手动视角'
}
$('orbit').onclick=()=>{stop();setOrbit(!orbit);draw()}
$('spin').onclick=()=>{
 if(spinning)return stop()
 stop();spinning=true;$('spin').textContent='停止旋转'
 const start=performance.now(),angle=S.a
 function turn(t){
  const f=Math.max(0,(t-start)/10000)
  S.a=f>=1?angle:angle+Math.PI*2*f
  draw()
  if(f>=1)stop();else spinFrame=requestAnimationFrame(turn)
 }
 spinFrame=requestAnimationFrame(turn)
}
function fly(x,y,z){
 cancelAnimationFrame(frame)
 const start=performance.now(),from={...S}
 function step(t){
 const f=Math.min(1,(t-start)/580),q=f*f*(3-2*f)
 Object.assign(S,{x:from.x+(x-from.x)*q,y:from.y+(y-from.y)*q,z:from.z+(z-from.z)*q});draw()
 if(f<1)frame=requestAnimationFrame(step)
 }
 frame=requestAnimationFrame(step)
}
function zoom(f,x=W/2,y=H/2){
 tip.hidden=true
 stop();const old=S.z;S.z=Math.min(45,Math.max(.65,old*f))
 const [dx,dy]=projection().delta(x-W/2,y-H/2)
 S.x+=dx*(S.z/old-1);S.y+=dy*(S.z/old-1);draw()
}
function select(b,u=null){
 S.b=b;S.u=u;$('info').hidden=!b
 if(b){
 $('area').textContent=b.community+'　·　'+(b.facility?'公共服务':'住宅')
 $('title').textContent=b.facility||((b.number?b.number+' 号楼':'楼号待核')+(u?' / '+u.number+' 单元':''))
 const lines=b.facility?['合兴社区居委会 · '+(b.blocks?(b.number==='34'?'北侧及东翼3层 · 南侧主体5层':'北侧3层 · 南侧5层'):stat(b.floors,' 层'))]:['整栋　'+unitCount(b)+' · '+(b.blocks?(b.number==='34'?'北侧及东翼3层 · 南侧主体5层':'北侧3层 · 南侧5层'):stat(b.floors,' 层'))+' · '+stat(b.homes,' 户')]
 if(u)lines.splice(0,lines.length,'本单元　'+(b.blocks?(b.number==='34'?'北侧及东翼3层 · 南侧主体5层':'北侧3层 · 南侧5层'):stat(u.floors,' 层')))
 if(b.estimated)lines.push('西段保留原线，东段两道分界为示意')
 else if(b.bad&&b.units.length)lines.push('图面 '+b.units.length+' 区，分隔待核')
 if(b.entry)lines.push('入口　'+b.entry+(b.count===2&&b.units.length===3?'（图面三段均示意）':''))

 $('detail').textContent=lines.join('\n')

 }
 draw()
}
function locate(b,u){
 select(b,u);const [x,y]=(u||b).position,z=Math.min(15,Math.max(D.Z+.5,W*.43/(scale*bounds(b.outline).w)))
 const {s,c,v,h}=projection(),off=blockHeight(b,u)*h/v
 fly(x+s*off,y+c*off,z)
}
function button(parent,text,fn){
 const el=document.createElement('button');el.textContent=text;el.onclick=fn;$(parent).append(el);return el
}
function filter(a,all=false){
 setOrbit(false)
 tip.hidden=true;S.hover=null
 stop();S.filter=a?.name||'';select(null);S.a=0;S.p=.66
 const box=a?bounds(a.boundary.flat()):all?full:estates
 fly(box.x,box.y,a?Math.min((W-125)/box.w,(H-130)/box.h)/scale:all?1:fitEstates())
 for(const el of $('list').children)el.classList.toggle('active',el.dataset.name===S.filter)
}
for(const a of [null,...C]){
 const el=button('list',(a?.name||'全部小区')+(a&&a.total==null?' ＊':''),()=>filter(a))
 el.dataset.name=a?.name||''
 el.onpointermove=e=>popup(e,a?summary(a):'9 个小区 · 142 栋住宅 · 1 处公共服务')
 el.onpointerleave=e=>popup(e,'')
 const icon=document.createElement('i');icon.style.background=a?.color||'#c63132';el.prepend(icon)
 const count=document.createElement('small');count.textContent=B.filter(b=>!b.facility&&(!a||b.community===a.name)).length;el.append(count)
}
function search(){
 tip.hidden=true
 const out=$('results');out.replaceChildren()
 const q=$('query').value.replace(/\s/g,'').replace(/(\d)栋/,'$1号楼');if(!q)return
 function add(t,fn){button('results',t,()=>{out.replaceChildren();$('query').value='';fn()})}
 for(const a of C)if(a.name.includes(q))add(a.name,()=>filter(a))
 for(const b of B){
 const t=b.facility||b.community+(b.number?b.number+'号楼':'待核楼栋')
 if(/^\d+(-\d+)?$/.test(q)&&b.number!==q)continue
 if((b.facility&&'合兴社区居委会'.includes(q))||t.includes(q)||b.id===q||t.replace('号楼','').includes(q))add(t,()=>{filter(null);locate(b)})
 else for(const u of b.units)if((t+u.number+'单元').includes(q))add(t+' '+u.number+'单元',()=>{filter(null);locate(b,u)})
 }
 if(!out.children.length)add('未找到匹配记录',()=>{})
}
$('query').oninput=search;$('query').onkeydown=e=>{if(e.key==='Enter')$('results').firstChild?.click()}
function hit(e){
 const badge=badgeHits.find(({pt})=>Math.abs(e.offsetX-pt[0])<15&&Math.abs(e.offsetY-pt[1])<10)
 if(badge)return badge
 for(let i=hits.length-1;i>=0;i--)if(ctx.isPointInPath(hits[i].p,e.offsetX*ratio,e.offsetY*ratio))return hits[i]
}
const fingers=new Map()
let pinch=0
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch')fingers.set(e.pointerId,[e.offsetX,e.offsetY])
})
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0016),e.offsetX,e.offsetY)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerleave=e=>{popup(e,'');S.hover=null;draw()}
canvas.onpointerdown=e=>{popup(e,'');stop();$('results').replaceChildren();canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,click:e.button===0,rotate:S.model&&(e.button===2||orbit&&e.button===0&&!e.shiftKey),moved:false}}
canvas.onpointermove=e=>{
 if(fingers.has(e.pointerId))fingers.set(e.pointerId,[e.offsetX,e.offsetY])
 if(fingers.size>=2){
  drag=null
  const [[x,y],[a,b]]=fingers.values(),distance=Math.hypot(x-a,y-b)
  if(pinch&&distance)zoom(distance/pinch,(x+a)/2,(y+b)/2)
  pinch=distance;return
 }
 if(!drag){
 const obj=hit(e),name=nameHits.find(({at})=>Math.abs(at[0]-e.offsetX)<34&&Math.abs(at[1]-e.offsetY)<12)
 popup(e,obj?.u?unitText(obj.b,obj.u):obj?.b?.facility?buildingText(obj.b):name?summary(name.a):obj?.b?buildingText(obj.b)+(obj.b.entry?' · '+obj.b.entry:''):obj?.a?summary(obj.a):'')
 canvas.style.cursor=obj?'pointer':'grab'
 if(obj?.b!==S.hover?.b||obj?.u!==S.hover?.u){S.hover=obj;draw()}return
 }
 const x=e.clientX-drag.x,y=e.clientY-drag.y
 if(!drag.moved&&Math.hypot(x,y)<3)return
 drag.moved=true;drag.x=e.clientX;drag.y=e.clientY
 if(drag.rotate&&S.model){S.a-=x*.008;S.p=Math.max(0,Math.min(1.15,S.p+y*.006))}
 else{const [dx,dy]=projection().delta(x,y);S.x-=dx;S.y-=dy}
 draw()
}
canvas.onpointerup=e=>{
 if(fingers.size>=2)drag=null
 fingers.delete(e.pointerId);pinch=0
 if(drag&&!drag.moved&&drag.click){
 const obj=hit(e)
 const zone=nameHits.find(({at})=>Math.abs(at[0]-e.offsetX)<34&&Math.abs(at[1]-e.offsetY)<12)
 if(zone&&!obj?.b?.facility)filter(zone.a)
 else if(obj?.b){if(!obj.u&&S.z<D.Z)locate(obj.b);else select(obj.b,obj.u)}
 else if(obj?.a&&!S.b)filter(obj.a)
 else select(null)
 }
 drag=null
}
canvas.onpointercancel=e=>{drag=null;fingers.delete(e.pointerId);pinch=0}
$('plus').onclick=()=>zoom(1.45);$('minus').onclick=()=>zoom(1/1.45)
$('focus').onclick=()=>{stop();locate(S.b,S.u)}
$('close').onclick=()=>{stop();select(null)}
$('reset').onclick=()=>filter(null,true)
$('flat').onclick=()=>{stop();S.model=false;draw()}
$('model').onclick=()=>{stop();S.model=true;if(!S.p)S.p=.66;draw()}
window.onkeydown=e=>{if(e.key==='Escape'){stop();select(null);$('results').replaceChildren()}}
Object.assign(S,{x:full.x,y:full.y});$('list').firstChild.classList.add('active')
window.onresize=resize;resize()
