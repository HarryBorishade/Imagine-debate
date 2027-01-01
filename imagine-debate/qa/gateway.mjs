// Private test gateway. Auth and Data API calls go to real local services.
// The checked-out Edge handlers run through a Node adapter. Workers AI and
// Resend are simulated and the network is isolated from production.
import http from 'node:http';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {key} from './keys.mjs';
const require = createRequire('/app/backend/package.json');
const ts=require('typescript');
const nativeFetch=globalThis.fetch;
const counters={judge:0,mail:0,models:{}};
const env={SUPABASE_URL:'http://gateway:8000',SUPABASE_ANON_KEY:key('anon'),SUPABASE_SERVICE_ROLE_KEY:key('service_role'),RESEND_API_KEY:'fixture',REPORT_RECIPIENT:'review@example.invalid',REPORT_FROM_EMAIL:'app@example.invalid'};
const handlers={};
env.CLOUDFLARE_ACCOUNT_ID='0'.repeat(32);
env.CLOUDFLARE_API_TOKEN='synthetic-workers-ai';
globalThis.EdgeRuntime={waitUntil:task=>task.catch(error=>console.error('Background task failed',error.name))};
let fault='none';
async function localFetch(input,options) {
 const url=typeof input==='string'?input:input.url??String(input);
 if(url.startsWith('https://api.resend.com/')) {
   if(fault==='mail')throw Error('Synthetic mail outage');
   counters.mail++;return Response.json({id:'captured'});
 }
 if(url==='https://api.cloudflare.com/client/v4/accounts/'+env.CLOUDFLARE_ACCOUNT_ID+'/ai/v1/chat/completions'){
   const body=JSON.parse(options.body);
   if(options.headers.Authorization!=='Bearer '+env.CLOUDFLARE_API_TOKEN||
     body.model!=='@cf/openai/gpt-oss-20b'||body.stream!==false||
     !body.response_format?.json_schema?.schema?.properties?.scores||
     body.messages[0]?.role!=='system'||body.messages[1]?.content?.includes('Speaker:')||
     !['low','medium'].includes(body.reasoning_effort))throw Error('Invalid Workers AI request');
   counters.judge++;
   const model=body.model;counters.models[model]=(counters.models[model]??0)+1;
   if(fault==='timeout')throw new DOMException('Synthetic timeout','AbortError');
   if(fault==='quota')return Response.json({error:'Synthetic quota'},{status:429});
   if(fault==='invalid')return Response.json({model,choices:[{finish_reason:'stop',message:{content:'invalid fixture response'}}]});
   if(fault==='judge')return Response.json({error:'Synthetic provider outage'},{status:503});
   const score=v=>({logic:v,evidence:v,rebuttal:v,clarity:v,conduct:v,total:v*5});
   const result={canary:'010707',winner:'for',scores:{for:score(16),against:score(14)},summary:'Synthetic appraisal',feedback:{for:'Synthetic feedback',against:'Synthetic feedback'},confidence:0.95,requires_stronger_review:false};
   if(fault==='close')result.scores.against=score(16);
   if(fault==='low')result.confidence=0.74;
   if(fault==='manual')result.requires_stronger_review=true;
   if(fault==='bad-score')result.scores.for.logic=21;
   return Response.json({model,choices:[{finish_reason:fault==='truncated'?'length':'stop',message:{content:JSON.stringify(result),reasoning_content:'Synthetic private field'}}]});
 }
 return nativeFetch(input,options);
}
for (const name of ['judge-debate','submit-report','delete-account']) {
 const file=name==='judge-debate'?'judge.ts':'index.ts';
 const source=fs.readFileSync('/app/supabase/functions/'+name+'/'+file,'utf8').replace(/^import .*;\s*$/gm,'')
   .replace(/^export /gm,'')+(name==='judge-debate'?'\nserve(request=>handleJudge(request));':'');
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('serve','createClient','Deno','fetch',js)(fn=>handlers[name]=fn,require('@supabase/supabase-js').createClient,{env:{get:k=>env[k]}},localFetch);
}
http.createServer(async(req,res)=>{
 try{
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Headers','*');
 res.setHeader('Access-Control-Allow-Methods','GET,HEAD,POST,PATCH,DELETE,PUT,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 const url=new URL(req.url,'http://gateway:8000');
 if(url.pathname==='/qa/counters')return res.end(JSON.stringify(counters));
 if(url.pathname==='/qa/fault'&&req.method==='POST'){fault=url.searchParams.get('value');return res.end('ok');}
 const path=url.pathname, handler=handlers[path.replace('/functions/v1/','')];
 if((fault==='rating'&&path==='/rest/v1/rpc/apply_debate_result')||(fault==='store'&&path==='/rest/v1/reports'&&req.method==='POST')){
   res.writeHead(503,{'content-type':'application/json'});return res.end(JSON.stringify({message:'Synthetic database outage'}));
 }
 const body=[];for await(const chunk of req)body.push(chunk);
 const options={method:req.method,headers:{...req.headers},body:body.length?Buffer.concat(body):undefined};
 delete options.headers.host;delete options.headers.connection;delete options.headers['content-length'];
 let response;
 if(handler)response=await handler(new Request(url,options));
 else if(path.startsWith('/auth/v1/'))response=await nativeFetch('http://auth:9999'+path.slice(8)+url.search,options);
 else if(path.startsWith('/rest/v1/'))response=await nativeFetch('http://rest:3000'+path.slice(8)+url.search,options);
 else{res.writeHead(404);return res.end();}
 for(const [k,v] of response.headers)if(!['content-length','content-encoding','transfer-encoding','connection'].includes(k))res.setHeader(k,v);
 res.writeHead(response.status);res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error('QA gateway:',e.message);res.writeHead(502);res.end('fixture unavailable');}
}).listen(8000,'0.0.0.0');
