const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));
app.get('/health', (_req,res)=>res.json({ok:true,app:'Wazar'}));
const waiting = new Map();
const partners = new Map();
const reports = []; // demo only: volatile storage
const allowed = (v, choices, fallback) => choices.includes(v) ? v : fallback;
function compatible(a,b){
 const gender = (a.filterGender==='all'||a.filterGender===b.myGender)&&(b.filterGender==='all'||b.filterGender===a.myGender);
 const region = (a.filterRegion==='global'||a.filterRegion===b.myRegion)&&(b.filterRegion==='global'||b.filterRegion===a.myRegion);
 return gender && region;
}
function endPair(id, notify=true){ const other=partners.get(id); partners.delete(id); if(other){partners.delete(other); if(notify&&io.sockets.sockets.get(other)) io.to(other).emit('partner_left');} }
function match(socket, raw){
 waiting.delete(socket.id); endPair(socket.id);
 const profile={name:String(raw.name||'Wazar user').slice(0,40), myGender:allowed(raw.myGender,['male','female'],'male'),myRegion:allowed(raw.myRegion,['ma','mre','mena','global'],'global'),filterGender:allowed(raw.filterGender,['all','male','female'],'all'),filterRegion:allowed(raw.filterRegion,['global','ma','mre'],'global')};
 for(const [id,candidate] of waiting){ const other=io.sockets.sockets.get(id); if(other&&compatible(profile,candidate)){ waiting.delete(id); partners.set(socket.id,id); partners.set(id,socket.id); socket.emit('match_found',{partnerId:id,partnerName:candidate.name,partnerRegion:candidate.myRegion,initiator:true}); other.emit('match_found',{partnerId:socket.id,partnerName:profile.name,partnerRegion:profile.myRegion,initiator:false}); return; }}
 waiting.set(socket.id,profile); socket.emit('searching');
}
io.on('connection',socket=>{
 socket.on('find_match',p=>{ if(!p||typeof p!=='object')return; match(socket,p); });
 socket.on('leave_match',()=>{waiting.delete(socket.id);endPair(socket.id);});
 socket.on('webrtc_signal',({to,signal}={})=>{if(to&&partners.get(socket.id)===to&&signal)io.to(to).emit('webrtc_signal',{from:socket.id,signal});});
 socket.on('chat_message',({text}={})=>{const to=partners.get(socket.id);if(to&&typeof text==='string'){const clean=text.trim().slice(0,1000);if(clean)io.to(to).emit('chat_message',{text:clean});}});
 socket.on('send_gift',g=>{const to=partners.get(socket.id);if(to&&g&&typeof g.emoji==='string'&&typeof g.name==='string')io.to(to).emit('receive_gift',{emoji:g.emoji.slice(0,8),name:g.name.slice(0,40)});});
 socket.on('report_partner',({reason}={})=>{const to=partners.get(socket.id);reports.push({reporter:socket.id,reported:to||null,reason:String(reason||'unspecified').slice(0,200),time:Date.now()});socket.emit('report_received');endPair(socket.id);});
 socket.on('disconnect',()=>{waiting.delete(socket.id);endPair(socket.id);});
});
const PORT=process.env.PORT||3000; server.listen(PORT,'0.0.0.0',()=>console.log(`Wazar listening on ${PORT}`));
