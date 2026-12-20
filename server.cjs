const {driver,circuit,tick}=require('./physics.cjs')
const fs=require('fs'), os=require('os'),qr=require('qrcode'),{WebSocketServer}=require('ws')
process.chdir(__dirname)
const ips=Object.values(os.networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).map(i=>i.address)
const rooms=new Map()
async function main(){
const cert=await require('selfsigned').generate([{name:'commonName',value:'localhost'}],{keySize:2048,extensions:[{name:'subjectAltName',altNames:[{type:2,value:'localhost'},...ips.map(ip=>({type:7,ip}))]}]})
const links=await Promise.all(ips.map(async ip=>{let u='https://'+ip+':8443/';console.log(u);return '<div><img width=220 src="'+await qr.toDataURL(u)+'"><br>'+u+'</div>'}))
function serve(req,res){
let path=req.url.split('?')[0]
if(path==='/join'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end('<body style="text-align:center;font:20px Arial"><h2>APEX / Подключение по Wi-Fi</h2>Откройте на телефонах адрес своего адаптера Wi-Fi. Затем распечатайте <a href="/marker.png">метку трассы</a>.'+links.join(''))}
let f={'/':'index.html','/marker.png':'marker.png','/qr.js':'node_modules/jsqr/dist/jsQR.js'}[path]
if(!f){res.writeHead(404);return res.end()}
res.setHeader('Content-Type',f.endsWith('png')?'image/png':f.endsWith('js')?'text/javascript':'text/html;charset=utf-8')
fs.createReadStream(f).pipe(res)
}
const server=require('https').createServer({key:cert.private,cert:cert.cert},serve)
const local=require('http').createServer(serve)
for(const s of [server,local])new WebSocketServer({server:s,maxPayload:32768}).on('connection',(w,r)=>{
let code=r.url.slice(1)
if(!/^\d{4}$/.test(code))return w.close()
let room=rooms.get(code)||{cars:new Map(),start:0,track:circuit()}
if(room.cars.size>=4||room.start)return w.close(4001)
rooms.set(code,room)
let id=[0,1,2,3].find(i=>![...room.cars.values()].some(p=>p.id===i))
let p=driver(id,0)
room.cars.set(w,p);w.send(JSON.stringify({id,raw:room.track.raw,blocks:room.track.blocks}))
w.on('message',m=>{
let t=m.toString()
if(t==='nitro'&&room.start&&Date.now()>room.start)p.fire=true
if(/^s-?(0(\.\d{1,2})?|1)$/.test(t)){p.steer=+t.slice(1);p.last=Date.now()}
if(t.startsWith('{')&&!room.start&&room.cars.keys().next().value===w){
try{
let {raw,blocks}=JSON.parse(t)
if(!Array.isArray(raw)||!Array.isArray(blocks)||raw.length>400||blocks.length>32||![...raw,...blocks].every(z=>Array.isArray(z)&&z.length===2&&z.every(n=>Number.isFinite(n)&&Math.abs(n)<15)))return
room.track=circuit(raw,blocks)
for(let client of room.cars.keys())client.send(JSON.stringify({raw,blocks}))
}catch{}
}
if(/^c[0-2]$/.test(t)&&!room.start)p.c=+t[1]
if(t==='ready')p.ready=true
if(t==='wait'&&!room.start)p.ready=false
if(t==='go'&&room.cars.keys().next().value===w&&!room.start&&[...room.cars.values()].every(x=>x.ready))room.start=Date.now()+3000
if(['-1','0','1'].includes(t)){p.a=+t;p.last=Date.now()}
})
w.on('close',()=>{room.cars.delete(w);if(!room.cars.size)rooms.delete(code)})
})
setInterval(()=>{let now=Date.now()
for(let room of rooms.values()){
let cars=[...room.cars.values()],ms=room.start?now-room.start:null
if(ms>0)for(let p of cars){if(now-p.last>500)p.a=p.steer=0}
if(ms>0)tick(cars,room.track,.04,ms)
let msg=JSON.stringify({cars,ms,host:cars[0]?.id})
for(let w of room.cars.keys())if(w.readyState===1&&w.bufferedAmount<4096)w.send(msg)
}},40)
local.listen(8080,'127.0.0.1');server.listen(8443,'0.0.0.0')
}
main()

