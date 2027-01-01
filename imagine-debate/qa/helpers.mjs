import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {key} from './keys.mjs';
const require=createRequire('/app/frontend/package.json');
export const {io}=require('socket.io-client');
export const service=key('service_role'),anon=key('anon'),base='http://gateway:8000';
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const prefix='qa'+Date.now().toString(36);
export async function request(path,token=anon,body,method=body===undefined?'GET':'POST') {
 const start=performance.now();
 const res=await fetch(base+path,{method,headers:{authorization:'Bearer '+token,apikey:anon,'content-type':'application/json',prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const raw=await res.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 return {status:res.status,data,ms:performance.now()-start};
}
export function good(r){assert.ok(r.status>=200&&r.status<300,'HTTP '+r.status+' '+JSON.stringify(r.data).slice(0,300));return r.data;}
export function denied(r){assert.ok(r.status>=400,'unexpected HTTP '+r.status);return r;}
export async function user(n,dob='1995-04-15'){
 const name=prefix+n,email=name+'@example.test',password='LocalQa_31415!';
 const signupToken=good(await rpc('prepare_debate_signup',anon,{p_birth_date:dob}));
 const payload={email,password,data:{username:name,debate_signup_token:signupToken}};
 const created=good(await request('/auth/v1/signup',anon,payload));
 const session=created.access_token?created:good(await request('/auth/v1/token?grant_type=password',anon,{email,password}));
 return {id:session.user.id,t:session.access_token,name,email,password,session};
}
export const rpc=(fn,t,args={})=>request('/rest/v1/rpc/'+fn,t,args);
export const rows=async(table,query,t=service)=>good(await request('/rest/v1/'+table+'?'+query,t));
export async function waitForReview(code, ready) {
 for(let i=0;i<60;i++){
  const [row]=await rows('debates','id=eq.'+code);
  if(ready(row))return row;
  await sleep(100);
 }
 throw Error('Timed out waiting for review of '+code);
}
export const roomArgs=(mode='classic_v1',ranked=false,invite=null)=>({p_topic:'Synthetic transport policy',p_description:'Test fixture',p_ranked:ranked,p_format:mode,p_seconds:30,p_invitee:invite});
export const create=async(a,...rest)=>good(await rpc('create_debate_room',a.t,roomArgs(...rest)));
export function wait(s,name,when=()=>true,ms=8000){return new Promise((resolve,reject)=>{
 const done=v=>{if(!when(v))return;clearTimeout(timer);s.off(name,done);resolve(v)};
 const timer=setTimeout(()=>{s.off(name,done);reject(Error(name+' timed out after '+ms+' ms'))},ms);
 s.on(name,done);
});}
export async function connect(p,url='http://backend:4000'){
 const s=io(url,{auth:{token:p.t},transports:['websocket'],reconnection:false,autoConnect:false});
 const ready=wait(s,'connect');s.connect();await ready;return s;
}
export async function match(a,b,{mode='classic_v1',ranked=false,turnDelay=0,reconnect=false,pass=false,block=false,forfeit=false,onTurn=()=>{},onJoin=()=>{},onReconnect=()=>{}}={}){
 const code=await create(a,mode,ranked),s=[await connect(a),await connect(b)];
 const players=[a,b], messages=[[],[]],tracks=[[],[]];const timer=performance.now();
 try {
  for(const [i,c] of s.entries()){
   c.on('new_message',m=>messages[i].push(m));c.on('turn_started',v=>tracks[i].push(v.turnIndex));
   const lobby=wait(c,'lobby_state',v=>v.players.length===i+1);c.emit('join_debate',{debateId:code});const v=await lobby;assert.equal(v.format,mode);assert.equal(v.timePerTurn,30);
  }
  onJoin(performance.now()-timer);
  for(const [i,c] of s.entries()){const side=i?'against':'for',chosen=wait(c,'lobby_state',v=>v.players.some(p=>p.id===players[i].id&&p.side===side));c.emit('choose_side',{debateId:code,side});await chosen;}
  const start=Promise.all(s.map(c=>wait(c,'debate_started')));for(const c of s)c.emit('player_ready',{debateId:code});await start;
  const seq=mode==='classic_v1'?Array.from({length:14},(_,i)=>i%2):[0,1,1,0,1,0,1,0];
  const before=await Promise.all(players.map(p=>rows('profiles','select=rating,wins,losses,draws&id=eq.'+p.id)));
  if(block){const closed=Promise.all(s.map(c=>wait(c,'room_closed')));good(await rpc('block_debate_opponent',a.t,{p_code:code}));await closed;}
  else if(forfeit){const end=wait(s[0],'debate_ended');s[1].emit('leave_debate',{debateId:code});await end;}
  else for(const [i,speaker] of seq.entries()){
   if(turnDelay)await sleep(typeof turnDelay==='function'?turnDelay():turnDelay);
   if(reconnect&&i===2){const t=performance.now();s[1].disconnect();await sleep(150);s[1]=await connect(b);const joined=wait(s[1],'debate_started',v=>v.reconnect);s[1].emit('join_debate',{debateId:code});const snap=await joined;assert.equal(snap.turnIndex,i);onReconnect(performance.now()-t);s[1].on('new_message',m=>messages[1].push(m));}
   const next=Promise.all(s.map(c=>i===seq.length-1?wait(c,'debate_completed'):wait(c,'turn_started',v=>v.turnIndex===i+1)));
   const sender=s[speaker];
   if(pass&&i===3){sender.emit('pass_turn',{debateId:code});}
   else {const t=performance.now();const both=Promise.all(s.map(c=>wait(c,'new_message',m=>m.turnIndex===i).then(m=>({ms:performance.now()-t,id:m.id,uid:m.userId}))));
    sender.emit('send_message',{debateId:code,content:'Synthetic argument number '+i+'.'});
    const seen=await both;assert.equal(seen[0].id,seen[1].id);assert.equal(seen[0].uid,players[speaker].id);onTurn(seen[speaker].ms,seen[1-speaker].ms);
   }
   await next;
  }
  let row;for(let i=0;i<30;i++){[row]=await rows('debates','id=eq.'+code);if(row.rating_applied)break;await sleep(100);}
  assert.equal(row.status,'completed');assert.equal(row.format_version,mode);assert.equal(row.for_player_id,a.id);assert.equal(row.against_player_id,b.id);
  assert.equal(row.ended_reason,block?'safety_stop':forfeit?'forfeit_left':'ai_judged');
  const persisted=await rows('messages','debate_id=eq.'+code+'&order=turn_index');
  if(!block&&!forfeit){assert.equal(persisted.length,seq.length-(pass?1:0));assert.deepEqual(messages[0].map(m=>m.id),messages[1].map(m=>m.id));assert.deepEqual(persisted.map(m=>m.sender_id),seq.filter((_,i)=>!(pass&&i===3)).map(i=>players[i].id));}
  const after=await Promise.all(players.map(p=>rows('profiles','select=rating,wins,losses,draws&id=eq.'+p.id)));
  if(!ranked||block)assert.deepEqual(before,after);
  return {code,mode,ranked,reason:row.ended_reason,turns:persisted.length,before,after};
 }finally{s.forEach(c=>c.disconnect());}
}
export async function caseRun(id,fn){const t=performance.now();try{const evidence=await fn();console.log(JSON.stringify({id,status:'PASS',ms:Math.round(performance.now()-t),evidence:evidence??'assertions passed'}));}catch(e){process.exitCode=1;console.log(JSON.stringify({id,status:'FAIL',ms:Math.round(performance.now()-t),error:e.message,at:e.stack?.split('\n').slice(1,4)}));}}
