function circuit(raw=[],blocks=[]){
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 let path=raw.length?raw:Array.from({length:96},(_,i)=>{let a=i*Math.PI/48;return [1.35*Math.cos(a)+.21*Math.sin(2*a),2.02*Math.sin(a)]})
 function at(i){return path[(i+path.length)%path.length]}
 let s=0,segments=path.map((p,i)=>s+=dist(p,at(i+1)))
 if(s<5||s>32)throw Error('Нарисуйте петлю длиной примерно с исходную трассу')
 let points=Array.from({length:240},(_,j)=>{
 let t=j*s/240,i=segments.findIndex(x=>x>t),prev=segments[i-1]||0
 return at(i).map((v,k)=>v+(at(i+1)[k]-v)*(t-prev)/(segments[i]-prev))})
 for(let n=0;n<12;n++)points=points.map((p,i)=>p.map((v,k)=>(2*v+points[(i+239)%240][k]+points[(i+1)%240][k])/4))
 const pos=(d,o=0)=>{
 let f=((d%1+1)%1)*240,i=Math.floor(f)%240,j=(i+1)%240,r=f-Math.floor(f),a=points[i],b=points[j],h=Math.atan2(b[1]-a[1],b[0]-a[0])
 return [a[0]+r*(b[0]-a[0])+o*Math.sin(h),a[1]+r*(b[1]-a[1])-o*Math.cos(h),h]}
 const turn=d=>Math.cos(pos(d+.043)[2]-pos(d-.043)[2])<.82
 return {raw,blocks,s,pos,turn}
}
function driver(id,c){return {id,c,d:0,v:0,a:0,o:(id-1.5)*.17,ready:false,finish:0,slip:0,hit:0,n:100,boost:0,steer:0}}
function tick(cars,track,dt,ms){
 for(let p of cars){
 if(p.finish)continue
 for(let k of ['slip','hit','boost'])p[k]=Math.max(0,p[k]-dt)
 if(p.fire&&p.n>=35&&!p.boost){p.n-=35;p.boost=.95}
 p.fire=false;p.n=Math.min(100,p.n+dt*2)
 let max=[1,.93,1.08][p.c],goal=p.o-p.steer*dt*.65
 for(let [x,y] of track.blocks){
 for(let j=0;j<=8;j++){
 let [u,v,h]=track.pos(p.d+j*.1/track.s),off=(x-u)*Math.sin(h)-(y-v)*Math.cos(h)
 if(Math.hypot(x-u,y-v)<.48&&Math.abs(off-p.o)<.25&&!p.steer){goal=off>0?-.275:.275;break}
 }}
 p.o=Math.max(-.275,Math.min(.275,p.o+Math.max(-dt,Math.min(dt,goal-p.o))))
 p.v=Math.max(0,Math.min(max+(p.boost?.48:0),p.v+dt*(p.a<0?-1.65:p.boost?2:p.a?[.49,.62,.43][p.c]:-.32)))
 if(track.turn(p.d)&&p.v>[.73,.79,.69][p.c]&&!p.slip){p.v=.28;p.slip=.65}
 let [x,y]=track.pos(p.d,p.o)
 if(!p.hit&&track.blocks.some(([a,b])=>Math.hypot(x-a,y-b)<.21)){p.hit=.65;p.v=.12;p.boost=0}
 p.d+=p.v*dt*1.45/track.s
 if(p.d>=3){p.d=3;p.finish=ms;p.v=0;p.boost=0}
 }
 for(let a of cars)for(let b of cars){
 if(a.id>=b.id||a.finish||b.finish||a.hit||b.hit)continue
 let [x,y,h]=track.pos(a.d,a.o),[u,v]=track.pos(b.d,b.o)
 if(Math.abs((x-u)*Math.cos(h)+(y-v)*Math.sin(h))<.285&&Math.hypot(x-u,y-v)<.32&&Math.abs((x-u)*Math.sin(h)-(y-v)*Math.cos(h))<.146){
 let dir=a.o>b.o?1:-1;a.o+=dir*.08;b.o-=dir*.08
 for(let p of [a,b]){p.hit=.42;p.v*=.54;p.boost=0}
 }}
}
if(typeof module!=='undefined')module.exports={driver,circuit,tick}

