import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {service,user,good,request,rows,create,connect,wait,sleep,caseRun as run} from './helpers.mjs';
let a,b;async function fixture(mode='classic_v1',timer,host,guestsFirst=false){
 [a,b]=await Promise.all([user('a'+(++index)),user('b'+index)]);
 const code=await create(a,mode);
 if(timer)good(await request('/rest/v1/debates?id=eq.'+code,service,{time_per_turn:timer},'PATCH'));
 const s=await Promise.all([a,b].map(p=>connect(p,host)));
 const players=[a,b],evt=(i,name,body={})=>s[i].emit(name,{debateId:code,...body});
 for(const i of guestsFirst?[1,0]:[0,1]){const p=wait(s[i],'lobby_state');evt(i,'join_debate');await p;}
 async function side(i,choice){const ok=wait(s[i],'lobby_state',v=>v.players.some(p=>p.id===players[i].id&&p.side===choice));evt(i,'choose_side',{side:choice});await ok;}
 async function start(){await side(0,'for');await side(1,'against');const got=Promise.all(s.map(c=>wait(c,'debate_started')));evt(0,'player_ready');evt(1,'player_ready');return got;}
 return {code,s,players,evt,side,start,history:()=>rows('messages','order=turn_index&debate_id=eq.'+code),close:()=>s.forEach(v=>v.disconnect())};
}
let index=0;
await run('C01-U',async()=>{for(const reverse of [false,true]){const f=await fixture('classic_v1',null,undefined,reverse);try{await f.side(0,'for');await f.side(0,'for');const no=wait(f.s[1],'side_conflict');f.evt(1,'choose_side',{side:'for'});await no;await f.side(1,'against');}finally{f.close();}}});
await run('D01-U',async()=>{const f=await fixture();try{await f.start();for(let i=0;i<14;i++){
 const bad=wait(f.s[1-i%2],'turn_error');f.evt(1-i%2,'send_message',{content:'Not my turn'});await bad;
 const next=i===13?wait(f.s[0],'debate_completed'):wait(f.s[0],'turn_started',v=>v.turnIndex===i+1);
 f.evt(i%2,'send_message',{content:'Turn '+i});await next;
 }f.evt(0,'send_message',{content:'Extra turn'});await sleep(100);const h=await f.history();assert.equal(h.length,14);assert.deepEqual(h.map(m=>m.stage_index),Array.from({length:14},(_,i)=>Math.floor(i/2)));return {code:f.code,turns:14};}finally{f.close();}});
await run('D03-C',async()=>{const f=await fixture();try{await f.start();const next=wait(f.s[1],'turn_started',v=>v.turnIndex===1);f.evt(0,'send_message',{content:'First argument'});await next;const denied=wait(f.s[0],'turn_error');f.evt(0,'send_message',{content:'First argument'});await denied;const again=wait(f.s[0],'turn_started',v=>v.turnIndex===2);f.evt(1,'send_message',{content:'Second argument'});await again;const h=await f.history();assert.deepEqual(h.map(m=>m.content),['First argument','Second argument']);return 'Two committed turns; retry received wrong-turn response';}finally{f.close();}});
await run('F03-U',async()=>{const f=await fixture();try{await f.start();f.evt(0,'send_message',{content:'   '});const invalid=wait(f.s[0],'message_error');f.evt(0,'send_message',{content:Array(101).fill('word').join(' ')});await invalid;
 const expected='A thoughtful café argument.\n'+Array(96).fill('word').join(' ');const saved=wait(f.s[0],'new_message');f.evt(0,'send_message',{content:expected});assert.equal((await saved).content,expected);assert.equal((await f.history()).length,1);return 'Empty/over-limit create no turn; UTF-8 multiline 100-word argument persisted';}finally{f.close();}});
await run('R02-C',async()=>{const f=await fixture('open_exchange_v1',2);try{await f.start();const saved=wait(f.s[0],'new_message');f.evt(0,'draft_update',{content:'Old draft'});f.evt(0,'draft_update',{content:'Current draft'});assert.equal((await saved).content,'Current draft');const empty=wait(f.s[0],'turn_started',v=>v.turnIndex===2);await empty;
 const blocked=wait(f.s[0],'draft_blocked');f.evt(1,'draft_update',{content:'shithead'});await blocked;const h=await f.history();assert.equal(h.length,1);assert.equal(h[0].content,'Current draft');return {code:f.code,stored:1};}finally{f.close();}});
await run('R02-C/oversized-draft',async()=>{
 const f=await fixture('open_exchange_v1',2);
 try{
  await f.start();
  const blocked=Promise.all(f.s.map(s=>wait(s,'draft_blocked')));
  const next=wait(f.s[0],'turn_started',v=>v.turnIndex===1);
  f.evt(0,'draft_update',{content:Array(101).fill('word').join(' ')});
  await blocked;
  await next;
  assert.deepEqual(await f.history(),[]);
 }finally{f.close();}
});
await run('E01-U/E02-C/timeout',async()=>{const f=await fixture('open_exchange_v1',2);try{await f.start();const seq=[0,1,1,0,1,0,1,0];for(let i=0;i<7;i++){const next=wait(f.s[0],'turn_started',v=>v.turnIndex===i+1);f.evt(seq[i],i===4?'pass_turn':'send_message',{content:'Can we consider example '+i+'?'});await next;}
 const end=await Promise.all(f.s.map(s=>wait(s,'debate_completed')));assert.equal(end[0].debateId,end[1].debateId);f.evt(0,'send_message',{content:'After the last turn'});await sleep(400);
 const h=await f.history();assert.deepEqual(h.map(m=>m.turn_index),[0,1,2,3,5,6]);const [r]=await rows('debates','id=eq.'+f.code);assert.equal(r.ranked,false);for(const p of f.players)assert.equal((await rows('profiles','id=eq.'+p.id))[0].rating,400);return {code:f.code,end:r.status,stored:h.length};}finally{f.close();}});
await run('G02-C/O03-U',async()=>{const f=await fixture();try{await f.start();f.s[1].disconnect();const paused=await wait(f.s[0],'opponent_disconnected');await sleep(300);
 f.s[1]=await connect(b);const snap=wait(f.s[1],'debate_started',v=>v.reconnect);f.evt(1,'join_debate');const state=await snap;assert.equal(state.currentTurnUserId,a.id);const resumed=wait(f.s[1],'new_message');f.evt(0,'send_message',{content:'Recovered room'});await resumed;await sleep(15500);const [r]=await rows('debates','id=eq.'+f.code);assert.equal(r.status,'active');assert.equal((await f.history()).length,1);return {code:f.code,graceAnnounced:paused.secondsLeft,resumedAt:state.turnIndex,stillActiveAfterMs:15500};}finally{f.close();}});
await run('G04-C',async()=>{
 const port=4017,host='http://127.0.0.1:'+port;
 const start=async()=>{const child=spawn(process.execPath,['/app/backend/dist/socketServer.js'],{env:{...process.env,PORT:String(port),SUPABASE_SERVICE_ROLE_KEY:service},stdio:'ignore'});for(let i=0;i<50;i++){try{if((await fetch(host+'/health')).ok)return child;}catch{}await sleep(100);}throw Error('Recovery worker failed to start');};
 const stop=c=>new Promise(resolve=>{c.once('exit',resolve);c.kill('SIGKILL');});
 let worker=await start();let f;
 try{f=await fixture('classic_v1',null,host);await f.start();const wrote=wait(f.s[0],'turn_started',v=>v.turnIndex===1);f.evt(0,'send_message',{content:'Survives restart'});await wrote;f.evt(1,'draft_update',{content:'Unsent draft'});await stop(worker);worker=await start();const fresh=await connect(b,host);try{const denial=wait(fresh,'join_error');fresh.emit('join_debate',{debateId:f.code});const msg=(await denial).message;assert.match(msg,/cannot be resumed/);assert.equal((await f.history())[0].content,'Survives restart');const [r]=await rows('debates','id=eq.'+f.code);assert.equal(r.winning_side,null);return {code:f.code,afterRestart:msg,persisted:1};}finally{fresh.disconnect();}}finally{f?.close();if(worker.exitCode===null&&!worker.signalCode)await stop(worker);}
});
