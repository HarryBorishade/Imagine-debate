import assert from 'node:assert/strict';
import {service,anon,user,good,denied,request,rpc,rows,create,roomArgs,connect,wait,sleep,waitForReview,caseRun as run} from './helpers.mjs';
const [a,b,c]=await Promise.all(['a','b','c'].map(n=>user(n)));
async function stored(mode='classic_v1',ranked=true,options={}) {
 const code=await create(a,mode,ranked);
 good(await request('/rest/v1/debates?id=eq.'+code,service,{status:'active',for_player_id:a.id,against_player_id:b.id},'PATCH'));
 if(options.messages!==false)for(const [i,p] of [a,b].entries())good(await request('/rest/v1/messages',service,{debate_id:Number(code),side:i?'against':'for',sender_id:p.id,sender_username:p.name,argument_part:'opening_statement',stage_index:0,turn_index:i,content:'Synthetic position '+i}));
 if(!options.active)good(await request('/rest/v1/debates?id=eq.'+code,service,{status:'completed',appraisal_status:'pending'},'PATCH'));
 return code;
}
const judge=(t,code,retry=false)=>request('/functions/v1/judge-debate',t,{debateId:code,retry});
const report=(p,code,reason)=>request('/functions/v1/submit-report',p.t,{debateId:code,reason});
const observed=async code=>(await rows('debates','id=eq.'+code))[0];
const tally=async()=>good(await request('/qa/counters'));
await run('H03-C/incomplete',async()=>{
 const code=await stored('classic_v1',true,{messages:false}),before=await tally();
 assert.equal((await judge(service,code)).status,202);
 const saved=await waitForReview(code,r=>r.appraisal_status==='failed');
 assert.equal((await tally()).judge,before.judge);
 assert.equal(saved.rating_applied,false);
});
await run('H04-C',async()=>{
 const code=await stored(),before=await tally();
 const replies=await Promise.all([judge(service,code),judge(a.t,code)]);
 assert.ok(replies.every(r=>[200,202].includes(r.status)));
 const saved=await waitForReview(code,r=>r.rating_applied);
 assert.equal((await tally()).judge,before.judge+1);
 assert.deepEqual(good(await judge(a.t,code)).appraisal,saved.appraisal_result);
 assert.equal((await tally()).judge,before.judge+1);
 return {code,statuses:replies.map(r=>r.status),modelCalls:1};
});
await run('H05-C/provider-outage',async()=>{
 const code=await stored();
 good(await request('/qa/fault?value=judge',service,{}));
 try{
  assert.equal((await judge(service,code)).status,202);
  const r=await waitForReview(code,r=>r.appraisal_retry_at);
  assert.equal(r.appraisal_result,null);
  assert.equal(r.rating_applied,false);
  assert.equal(r.appraisal_status,'pending');
  assert.ok(Date.parse(r.appraisal_retry_at)-Date.now()>290000);
 }finally{good(await request('/qa/fault?value=none',service,{}));}
 good(await request('/rest/v1/debates?id=eq.'+code,service,{appraisal_retry_at:new Date(0).toISOString()},'PATCH'));
 assert.equal((await judge(service,code)).status,202);
 await waitForReview(code,r=>r.rating_applied);
 return code;
});
await run('P02-U/component',async()=>{const code=await stored(),before=(await rows('reports','debate_id=eq.'+code)).length;
 denied(await report(a,code,'short'));denied(await report(c,code,'Synthetic unrelated report'));assert.equal((await rows('reports','debate_id=eq.'+code)).length,before);
 good(await report(a,code,'Synthetic participant report'));const [r]=await rows('reports','debate_id=eq.'+code);assert.equal(r.reporter_id,a.id);assert.equal(r.reported_user_id,b.id);});
await run('I03-C',async()=>{
 const single=await stored('classic_v1',true,{active:true,messages:false}),finish=code=>rpc('finish_debate_forfeit',service,{p_code:code,p_winner:'for',p_reason:'forfeit_left'});
 const get=async p=>(await rows('profiles','id=eq.'+p.id))[0];
 const before=await get(a);const concurrent=await Promise.all([finish(single),finish(single)]);concurrent.forEach(good);const first=await get(a);assert.equal(first.wins,before.wins+1);
 const next=[await stored('classic_v1',true,{active:true,messages:false}),await stored('classic_v1',true,{active:true,messages:false})];(await Promise.all(next.map(finish))).forEach(good);const after=await get(a);assert.equal(after.wins,first.wins+2);
 for(const code of [single,...next])good(await finish(code));assert.equal((await get(a)).rating,after.rating);assert.equal((await get(a)).wins,after.wins);return {single,next,winDelta:after.wins-before.wins};});
await run('R04-U/component',async()=>{for(const mode of ['classic_v1','open_exchange_v1'])for(const seconds of [30,60,120,180,300]){const code=good(await rpc('create_debate_room',c.t,{...roomArgs(mode),p_seconds:seconds}));assert.equal((await observed(code)).time_per_turn,seconds);}
 denied(await rpc('create_debate_room',c.t,{...roomArgs(),p_seconds:31}));return '10 stored mode/timer combinations';});
await run('B04-C',async()=>{const code=await create(b);const [v]=good(await rpc('check_debate_code',a.t,{p_code:code}));assert.deepEqual(Object.keys(v).sort(),['id','status']);assert.deepEqual(good(await rpc('check_debate_code',a.t,{p_code:'missing'})),[]);const socket=await connect(a);try{const ok=wait(socket,'lobby_state');socket.emit('join_debate',{debateId:code});await ok;}finally{socket.disconnect();}
 const limits=await rows('social_rate_limits','select=action,uses&user_id=eq.'+a.id);const adapters=limits.filter(r=>['lookup','socket_join'].includes(r.action));return {preview:Object.keys(v),separateAllowances:adapters};});
await run('C02-C',async()=>{const code=await create(a),ss=await Promise.all([a,b,c].map(p=>connect(p)));
 try{const host=wait(ss[0],'lobby_state');ss[0].emit('join_debate',{debateId:code});await host;
 const result=ss.slice(1).map(s=>new Promise(resolve=>{s.once('join_error',()=>resolve('denied'));s.once('lobby_state',()=>resolve('joined'));}));ss.slice(1).forEach(s=>s.emit('join_debate',{debateId:code}));const outcome=await Promise.race([Promise.all(result),sleep(5000).then(()=>{throw Error('two joins timed out')})]);assert.deepEqual(outcome.toSorted(),['denied','joined']);const winner=outcome.indexOf('joined')+1;
 const sides=['for','against'];for(const [i,s] of [ss[0],ss[winner]].entries()){const ok=wait(s,'lobby_state',v=>v.players.some(p=>p.side===sides[i]));s.emit('choose_side',{debateId:code,side:sides[i]});await ok;}
 const starts=wait(ss[0],'debate_started');[ss[0],ss[winner]].forEach(s=>s.emit('player_ready',{debateId:code}));await starts;const r=await observed(code);assert.equal(r.against_player_id,[a,b,c][winner].id);return {code,outcome};}finally{ss.forEach(s=>s.disconnect());}});
await run('K03-C/hidden-block-label',async()=>{good(await rpc('social_set_profile',b.t,{p_handle:b.name,p_discoverable:true}));good(await rpc('social_block',a.t,{p_user_id:b.id}));good(await rpc('social_set_profile',b.t,{p_handle:b.name,p_discoverable:false}));const list=good(await rpc('social_blocked_users',a.t));assert.ok(list.every(r=>r.handle!==b.name),'Blocked list displays the opted-out synthetic handle');});
