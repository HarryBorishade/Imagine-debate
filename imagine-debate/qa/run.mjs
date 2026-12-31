import assert from 'node:assert/strict';
import {anon,service,prefix,user,request,good,denied,rpc,rows,create,roomArgs,match,caseRun as run,connect,wait,sleep} from './helpers.mjs';
const [a,b,c]=await Promise.all(['a','b','c'].map(n=>user(n)));
const set=(p,visible)=>rpc('social_set_profile',p.t,{p_handle:p.name,p_discoverable:visible});
const search=async(p,h)=>good(await rpc('social_search',p.t,{p_handle:h}));
const friend=(p,q)=>rpc('social_request_friend',p.t,{p_user_id:q.id});
const connections=async p=>good(await rpc('social_connections',p.t));
async function accept(p,q){const r=(await connections(q)).find(r=>r.user_id===p.id);return good(await rpc('social_respond_friend',q.t,{p_request_id:r.request_id,p_accept:true}));}
async function signIn(p){return good(await request('/auth/v1/token?grant_type=password',anon,{email:p.email,password:p.password}));}
await run('AGE-16',async()=>{
 const young=await request('/auth/v1/signup',anon,{email:prefix+'young@example.test',password:a.password,data:{username:'YouthFixture',debate_birth_date:'2020-01-01'}});
 denied(young);assert.equal(a.session.user.app_metadata.debate_age_16,true);assert.equal(a.session.user.user_metadata.debate_birth_date,undefined);
 const me=good(await request('/auth/v1/user',a.t));for(const i of me.identities??[])assert.equal(i.identity_data?.debate_birth_date,undefined);
 return {under16:young.status,eligible:true,birthDateInAuthResponse:false};
});
await run('A02-C/api',async()=>{const before=await rows('profiles','id=eq.'+a.id);assert.equal(before.length,1);await signIn(a);await signIn(a);good(await set(a,true));await signIn(a);
 assert.equal((await rows('profiles','id=eq.'+a.id))[0].rating,before[0].rating);return good(await rpc('social_get_profile',a.t));});
await run('A03-C',async()=>{assert.equal((await rows('profiles','id=eq.'+a.id,a.t)).length,1);assert.equal((await rows('profiles','id=eq.'+a.id,b.t)).length,0);const guest=await request('/rest/v1/profiles?id=eq.'+a.id);
 assert.ok(guest.status>=400||guest.data.length===0);return {owner:1,other:0,guest:guest.status};});
await run('A05-U',async()=>{for(const h of ['xx','x'.repeat(21),'ab cd','abc!','René'])denied(await rpc('social_set_profile',a.t,{p_handle:h,p_discoverable:true}));
 for(const h of ['Ab1','u'.repeat(17)+prefix.slice(-3)])good(await rpc('social_set_profile',a.t,{p_handle:h,p_discoverable:true}));
 good(await set(a,true));assert.equal((await signIn(a)).user.user_metadata.username,a.name);});
await run('B01-U/component',async()=>{for(const [m,r] of [['classic_v1',true],['classic_v1',false],['open_exchange_v1',false]]){const code=await create(a,m,r);const [row]=await rows('debates','id=eq.'+code);assert.equal(row.ranked,r);assert.equal(row.format_version,m);}
 denied(await rpc('create_debate_room',a.t,roomArgs('unknown')));denied(await rpc('create_debate_room',a.t,roomArgs('open_exchange_v1',true)));});
await run('B03-C/moderation',async()=>{const before=await rows('debates','select=id&created_by=eq.'+a.id);
 denied(await rpc('create_debate_room',a.t,{...roomArgs(),p_topic:'kys'}));denied(await rpc('create_debate_room',a.t,{...roomArgs(),p_description:'send nudes'}));
 assert.equal((await rows('debates','select=id&created_by=eq.'+a.id)).length,before.length);});
await run('Q01-C',async()=>{good(await set(b,false));assert.deepEqual(await search(a,b.name),[]);good(await set(b,true));assert.deepEqual(await search(a,b.name.slice(0,-2)),[]);const [r]=await search(a,b.name.toUpperCase());assert.deepEqual(r,{handle:b.name,user_id:b.id});good(await set(b,false));assert.deepEqual(await search(a,b.name),[]);good(await set(b,true));return Object.keys(r);});
await run('K01-U',async()=>{denied(await friend(a,a));good(await friend(a,b));good(await friend(a,b));const [r]=await connections(a);assert.equal((await connections(a)).length,1);denied(await rpc('social_respond_friend',a.t,{p_request_id:r.request_id,p_accept:true}));good(await rpc('social_respond_friend',b.t,{p_request_id:r.request_id,p_accept:false}));assert.deepEqual(await connections(a),[]);good(await friend(a,b));await accept(a,b);assert.equal((await connections(a))[0].relationship,'friend');});
await run('B05-C',async()=>{const code=await create(a,'classic_v1',false,b.id);const [invite]=good(await rpc('social_incoming_invites',b.t));const args={p_invite_id:invite.invite_id};
 denied(await rpc('social_open_invite',c.t,args));assert.deepEqual(good(await rpc('check_debate_code',c.t,{p_code:code})),[]);
 const outsider=await connect(c);try{const rejected=wait(outsider,'join_error');outsider.emit('join_debate',{debateId:code});await rejected;}finally{outsider.disconnect();}
 for(let i=0;i<2;i++)assert.equal(good(await rpc('social_open_invite',b.t,args)),code);good(await rpc('social_dismiss_invite',b.t,args));denied(await rpc('social_open_invite',b.t,args));assert.deepEqual(good(await rpc('check_debate_code',b.t,{p_code:code})),[]);return {code,thirdPlayer:'denied',reopens:2,afterDismiss:'denied'};});
await run('Q04-C/current-variant',async()=>{const count=(await rows('debates','created_by=eq.'+a.id)).length;denied(await rpc('create_debate_room',a.t,roomArgs('classic_v1',false,c.id)));assert.equal((await rows('debates','created_by=eq.'+a.id)).length,count);return {delta:0};});
await run('J01-C/legacy-row',async()=>{const [r]=await rows('debates','id=eq.1000');assert.equal(r.format_version,'classic_v1');assert.equal(r.topic,'Legacy fixture');return {id:r.id,format:r.format_version};});
await run('J02-C',async()=>{for(const [i,v] of [[0,{}],[1,{format_version:null}],[2,{format_version:'other'}],[3,{format_version:'open_exchange_v1',ranked:true}],[4,{format_version:'classic_v1'}],[5,{format_version:'open_exchange_v1',ranked:false}]]){
 const r=await request('/rest/v1/debates',service,{id:prefix+i,topic:'Constraint fixture',created_by:a.id,...v});if([1,2,3].includes(i))denied(r);else assert.equal(good(r)[0].format_version,v.format_version??'classic_v1');}});
const smoke={};
for(const [label,options] of [['classic',{mode:'classic_v1',ranked:true,pass:true,reconnect:true}],['exchange',{mode:'open_exchange_v1'}],['forfeit',{ranked:true,forfeit:true}],['block',{ranked:true,block:true}]])await run('smoke/'+label,async()=>{const r=await match(a,b,options);smoke[label]=r;return r;});
await run('C04-C',async()=>{const left=await create(a),right=await create(b);for(const [code,guest] of [[left,b],[right,a]])assert.deepEqual(good(await rpc('check_debate_code',guest.t,{p_code:code})),[]);assert.equal(good(await rpc('check_debate_code',c.t,{p_code:left})).length,1);
 assert.equal((await rows('debates','id=eq.'+smoke.classic.code))[0].ended_reason,'ai_judged');});
await run('Q05-C/current-variant',async()=>{assert.equal(smoke.block.reason,'safety_stop');assert.deepEqual(smoke.block.before,smoke.block.after);assert.deepEqual(await connections(a),[]);assert.deepEqual(good(await rpc('social_incoming_invites',b.t)),[]);return smoke.block.code;});
await run('J03-C',async()=>{for(const r of [smoke.classic,smoke.exchange])for(const [table,k] of [['debates','id'],['messages','debate_id']]){
 for(const actor of [a,b])assert.ok((await rows(table,k+'=eq.'+r.code,actor.t)).length>0);
 for(const t of [c.t,anon]){const deniedRead=await request('/rest/v1/'+table+'?'+k+'=eq.'+r.code,t);assert.ok(deniedRead.status>=400||deniedRead.data.length===0);}}});
await run('participant-privacy',async()=>{
 const code=smoke.classic.code;
 const judgement={debate_id:code,winner:'for',scores:{},summary:'Synthetic',feedback_for:'Test',feedback_against:'Test'};
 good(await request('/rest/v1/debate_judgements',service,judgement));
 for(const player of [a,b])assert.equal((await rows('debate_judgements','debate_id=eq.'+code,player.t)).length,1);
 assert.deepEqual(await rows('debate_judgements','debate_id=eq.'+code,c.t),[]);
 denied(await request('/rest/v1/debate_judgements',anon));
 denied(await rpc('check_debate_code',anon,{p_code:code}));
 denied(await rpc('socket_room_access',a.t,{p_code:code,p_player:a.id}));
 denied(await request('/rest/v1/reports',a.t,{debate_id:code,reporter_id:a.id,reported_user_id:b.id,reason:'Synthetic report'}));
 denied(await request('/rest/v1/debates',a.t,{id:'9999',topic:'Synthetic',created_by:a.id}));
 denied(await request('/rest/v1/enquiries',a.t,{user_id:b.id,name:'Fixture',email:a.email,message:'Synthetic enquiry'}));
 denied(await request('/rest/v1/enquiries',a.t));
});
await run('K04-C',async()=>{assert.ok(smoke.block);good(await request('/qa/fault?value=mail',service,{}));try{
 const out=good(await request('/functions/v1/submit-report',a.t,{debateId:smoke.block.code,reason:'Synthetic QA moderation report.'}));assert.equal(out.emailSent,false);const [saved]=await rows('reports','id=eq.'+out.reportId);assert.equal(saved.reporter_id,a.id);assert.equal(saved.reported_user_id,b.id);return {id:out.reportId,mail:false};
 }finally{good(await request('/qa/fault?value=none',service,{}));}});
await run('S03-C/mail-sink',async()=>{const before=good(await request('/qa/counters'));const out=good(await request('/functions/v1/submit-report',a.t,{debateId:smoke.classic.code,reason:'Synthetic report to the test sink.'}));assert.equal(out.emailSent,true);assert.equal(good(await request('/qa/counters')).mail,before.mail+1);return {id:out.reportId,mail:true};});
await run('H03-C',async()=>{const waiting=await create(c);const before=good(await request('/qa/counters')).judge;
 for(const [t,code] of [[anon,waiting],[c.t,smoke.exchange.code],[c.t,waiting]])denied(await request('/functions/v1/judge-debate',t,{debateId:code}));
 good(await request('/functions/v1/judge-debate',a.t,{debateId:smoke.exchange.code}));good(await request('/functions/v1/judge-debate',service,{debateId:smoke.exchange.code}));assert.equal(good(await request('/qa/counters')).judge,before);});
await run('L04-C/api',async()=>{const d=await user('delete');const r=good(await request('/functions/v1/delete-account',d.t,{}));assert.equal(r.success,true);assert.deepEqual(await rows('profiles','id=eq.'+d.id),[]);denied(await request('/auth/v1/user',d.t));assert.equal((await signIn(a)).user.id,a.id);return r;});
await run('Q02-C',async()=>{const u=await user('limit'),v=await user('limit2');const h=prefix+'dupe';const both=await Promise.all([u,v].map((p,i)=>rpc('social_set_profile',p.t,{p_handle:i?h.toUpperCase():h,p_discoverable:true})));assert.deepEqual(both.map(good).sort(),['saved','unavailable']);for(let i=0;i<30;i++)await search(u,h);denied(await rpc('social_search',u.t,{p_handle:h}));await search(v,h);return {firstAllowed:30,limited:31,independentAccount:true};});
