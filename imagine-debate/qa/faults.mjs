import assert from 'node:assert/strict';
import {service,user,good,denied,request,rows,create,waitForReview,caseRun as run} from './helpers.mjs';
const [a,b]=await Promise.all([user('fa'),user('fb')]);
async function seed(){const code=await create(a,'classic_v1',true);
 good(await request('/rest/v1/debates?id=eq.'+code,service,{status:'active',for_player_id:a.id,against_player_id:b.id},'PATCH'));
 for(const [i,p] of [a,b].entries())good(await request('/rest/v1/messages',service,{debate_id:+code,sender_id:p.id,sender_username:p.name,side:i?'against':'for',argument_part:'opening_statement',turn_index:i,stage_index:0,content:'Synthetic reasoning '+i}));
 good(await request('/rest/v1/debates?id=eq.'+code,service,{status:'completed',appraisal_status:'pending'},'PATCH'));return code;
}
const fault=x=>request('/qa/fault?value='+x,service,{}).then(good),counter=()=>request('/qa/counters').then(good),judge=(c,t=service,retry=false)=>request('/functions/v1/judge-debate',t,{debateId:c,retry});
try{
 await run('H02-U/tier',async()=>{
  const samples=[];
  for(const f of ['none','low','close','manual']){
   await fault(f);
   const c=await seed(),before=await counter();
   assert.equal((await judge(c)).status,202);
   const out=(await waitForReview(c,r=>r.rating_applied)).appraisal_result;
   assert.equal((await counter()).judge-before.judge,f==='none'?1:2);
   assert.equal(out.model,'@cf/openai/gpt-oss-20b');
   assert.ok(!JSON.stringify(out).includes('Synthetic private field'));
   samples.push([f,out.model,out.attempts]);
  }
  return samples;
 });
 await run('H05-C',async()=>{
  for(const [f,delay] of [['quota',3600000],['timeout',300000],['invalid',0],['bad-score',0],['truncated',0]]){
   const c=await seed();
   await fault(f);
   assert.equal((await judge(c)).status,202);
   const row=await waitForReview(c,r=>r.appraisal_retry_at||r.appraisal_status==='failed');
   assert.equal(row.appraisal_result,null);
   assert.equal(row.rating_applied,false);
   await fault('none');
   if(delay){
    assert.equal(row.appraisal_status,'pending');
    const remaining=Date.parse(row.appraisal_retry_at)-Date.now();
    assert.ok(remaining>delay-10000&&remaining<=delay);
    const before=await counter();
    assert.equal((await judge(c,a.t,true)).status,202);
    assert.equal((await counter()).judge,before.judge);
    good(await request('/rest/v1/debates?id=eq.'+c,service,{appraisal_retry_at:new Date(0).toISOString()},'PATCH'));
   }else{
    assert.equal(row.appraisal_status,'failed');
    denied(await judge(c,a.t));
   }
   assert.equal((await judge(c,a.t,true)).status,202);
   await waitForReview(c,r=>r.rating_applied);
  }
  return 'Quota, timeout, malformed, invalid score and truncated response recovered';
 });
 await run('I04-C',async()=>{
  const c=await seed();
  await fault('rating');
  assert.equal((await judge(c)).status,202);
  const r=await waitForReview(c,r=>r.appraisal_status==='completed');
  assert.equal(r.rating_applied,false);
  await fault('none');
  const n=await counter();
  assert.deepEqual(good(await judge(c,b.t)).appraisal,r.appraisal_result);
  assert.equal((await counter()).judge,n.judge);
  await waitForReview(c,r=>r.rating_applied);
 });
 await run('P04-U',async()=>{const c=await seed(),before=await counter();await fault('store');denied(await request('/functions/v1/submit-report',a.t,{debateId:c,reason:'Synthetic storage failure fixture.'}));assert.equal((await rows('reports','debate_id=eq.'+c)).length,0);assert.equal((await counter()).mail,before.mail);await fault('mail');const out=good(await request('/functions/v1/submit-report',a.t,{debateId:c,reason:'Synthetic notification failure fixture.'}));assert.equal(out.emailSent,false);assert.equal((await rows('reports','debate_id=eq.'+c)).length,1);return {code:c,report:out.reportId};});
}finally{await fault('none');}
