import assert from 'node:assert/strict';
import {service,user,good,denied,request,rows,create,caseRun as run} from './helpers.mjs';
const [a,b]=await Promise.all([user('fa'),user('fb')]);
async function seed(){const code=await create(a,'classic_v1',true);
 good(await request('/rest/v1/debates?id=eq.'+code,service,{status:'active',for_player_id:a.id,against_player_id:b.id},'PATCH'));
 for(const [i,p] of [a,b].entries())good(await request('/rest/v1/messages',service,{debate_id:+code,sender_id:p.id,sender_username:p.name,side:i?'against':'for',argument_part:'opening_statement',turn_index:i,stage_index:0,content:'Synthetic reasoning '+i}));
 good(await request('/rest/v1/debates?id=eq.'+code,service,{status:'completed',appraisal_status:'pending'},'PATCH'));return code;
}
const fault=x=>request('/qa/fault?value='+x,service,{}).then(good),counter=()=>request('/qa/counters').then(good),judge=c=>request('/functions/v1/judge-debate',a.t,{debateId:c}),state=async c=>(await rows('debates','id=eq.'+c))[0];
try{
 await run('H02-U/tier',async()=>{const samples=[];for(const f of ['none','low','close','manual']){await fault(f);const c=await seed(),before=await counter(),out=good(await judge(c)),after=await counter();assert.equal(after.judge-before.judge,f==='none'?1:2);assert.equal(out.appraisal.model,f==='none'?'gemini-3.5-flash-lite':'gemini-3.6-flash');samples.push([f,out.appraisal.model,out.appraisal.attempts]);}return samples;});
 await run('H05-C',async()=>{const c=await seed();for(const f of ['quota','timeout','invalid']){await fault(f);denied(await judge(c));const row=await state(c);assert.equal(row.appraisal_result,null);assert.equal(row.appraisal_status,'failed');assert.equal(row.rating_applied,false);}await fault('none');good(await judge(c));assert.equal((await state(c)).rating_applied,true);return {code:c,recovered:true};});
 await run('I04-C',async()=>{const c=await seed();await fault('rating');good(await judge(c));let r=await state(c);assert.equal(r.rating_applied,false);const first=r.appraisal_result;await fault('none');const n=await counter();assert.deepEqual(good(await judge(c)).appraisal,first);assert.equal((await counter()).judge,n.judge);r=await state(c);assert.equal(r.rating_applied,true,'Cached verdict returned while rating_applied remained false after retry for room '+c);});
 await run('P04-U',async()=>{const c=await seed(),before=await counter();await fault('store');denied(await request('/functions/v1/submit-report',a.t,{debateId:c,reason:'Synthetic storage failure fixture.'}));assert.equal((await rows('reports','debate_id=eq.'+c)).length,0);assert.equal((await counter()).mail,before.mail);await fault('mail');const out=good(await request('/functions/v1/submit-report',a.t,{debateId:c,reason:'Synthetic notification failure fixture.'}));assert.equal(out.emailSent,false);assert.equal((await rows('reports','debate_id=eq.'+c)).length,1);return {code:c,report:out.reportId};});
}finally{await fault('none');}
