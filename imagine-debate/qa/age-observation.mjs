import assert from 'node:assert/strict';
import {user,good,denied,request,anon,prefix,rpc} from './helpers.mjs';
const p=await user('ageobs');
const getData=s=>({userHasBirthDate:Object.hasOwn(s.user_metadata??{},'debate_birth_date'),identityHasBirthDate:(s.identities??[]).some(i=>Object.hasOwn(i.identity_data??{},'debate_birth_date')),eligible:s.app_metadata?.debate_age_16===true});
const fresh=good(await request('/auth/v1/user',p.t));
const login=good(await request('/auth/v1/token?grant_type=password',anon,{email:p.email,password:p.password}));
const checks={signup:getData(p.session.user),subsequentGetUser:getData(fresh),freshLogin:getData(login.user)};
for(const check of Object.values(checks)){
 assert.deepEqual(check,{userHasBirthDate:false,identityHasBirthDate:false,eligible:true});
}
for(const account of [fresh,login.user]){
 assert.equal(account.user_metadata?.debate_signup_token,undefined);
 for(const identity of account.identities??[])assert.equal(identity.identity_data?.debate_signup_token,undefined);
}
const token=p.session.user.user_metadata.debate_signup_token;
assert.ok(token);
denied(await request('/auth/v1/signup',anon,{
 email:prefix+'replay@example.test',password:p.password,data:{username:'ReplayFixture',debate_signup_token:token}
}));
const cutoff=new Date();
cutoff.setUTCFullYear(cutoff.getUTCFullYear()-16);
const boundary=await user('boundary',cutoff.toISOString().slice(0,10));
assert.equal(boundary.session.user.app_metadata.debate_age_16,true);
cutoff.setUTCDate(cutoff.getUTCDate()+1);
denied(await rpc('prepare_debate_signup',anon,{p_birth_date:cutoff.toISOString().slice(0,10)}));
denied(await rpc('prepare_debate_signup',anon,{p_birth_date:'1995-02-30'}));
console.log(JSON.stringify(checks));
