import {user,good,request,anon} from './helpers.mjs';
const p=await user('ageobs');
const getData=s=>({userHasBirthDate:Object.hasOwn(s.user_metadata??{},'debate_birth_date'),identityHasBirthDate:(s.identities??[]).some(i=>Object.hasOwn(i.identity_data??{},'debate_birth_date')),eligible:s.app_metadata?.debate_age_16===true});
const fresh=good(await request('/auth/v1/user',p.t));
const login=good(await request('/auth/v1/token?grant_type=password',anon,{email:p.email,password:p.password}));
console.log(JSON.stringify({id:p.id,signup:getData(p.session.user),subsequentGetUser:getData(fresh),freshLogin:getData(login.user)}));
