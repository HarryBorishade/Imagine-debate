import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {caseRun as run} from './helpers.mjs';
const ts=createRequire('/app/backend/package.json')('typescript');
function sourceFns(path,names,constants=[]){
 const file=fs.readFileSync(path,'utf8'),ast=ts.createSourceFile('input.ts',file,ts.ScriptTarget.Latest,true);
 const selected=ast.statements.filter(n=>ts.isFunctionDeclaration(n)&&names.includes(n.name?.text)||ts.isVariableStatement(n)&&n.declarationList.declarations.some(d=>constants.includes(d.name.text)));
 const js=ts.transpileModule(selected.map(n=>n.getText(ast).replace(/^export /,'')).join('\n'),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 return new Function(js+';return {'+names.join(',')+'}')();
}
const judge=sourceFns('/app/supabase/functions/judge-debate/judge.ts',['formatTranscript','buildInitialPrompt','calculateTotal','validateJudgeResult','shouldEscalate'],['CLOSE_SCORE_THRESHOLD','LOW_CONFIDENCE_THRESHOLD']);
const core=sourceFns('/app/backend/src/socketServer.ts',['normaliseDebateId','getMessageDebateId','countWords']);
const score=v=>({logic:v,evidence:v,rebuttal:v,clarity:v,conduct:v,total:999});
const verdict=(x,y)=>({canary:'010707',scores:{for:score(x),against:score(y)},winner:'draw',confidence:0.9,requires_stronger_review:false,summary:'Synthetic',feedback:{for:'Test',against:'Test'}});
await run('H01-U',()=>{for(const [x,y,w] of [[0,20,'against'],[20,0,'for'],[1,1,'draw']]){
 const v=judge.validateJudgeResult(verdict(x,y));assert.equal(v.winner,w);assert.equal(v.scores.for.total,x*5);assert.equal(v.scores.against.total,y*5);}
 for(const x of [-1,21,null,1.5,undefined]){const v=verdict(10,10);v.scores.for.logic=x;assert.throws(()=>judge.validateJudgeResult(v));}
 assert.throws(()=>judge.validateJudgeResult(null));return {valid:3,invalid:6};});
await run('H02-U/branch',()=>{for(const [gap,confidence,manual,expected] of [[4,.75,false,true],[5,.75,false,false],[5,.749,false,true],[25,1,true,true]]){
 const v=verdict(10,10);v.scores.for.total=50;v.scores.against.total=50-gap;v.confidence=confidence;v.requires_stronger_review=manual;assert.equal(judge.shouldEscalate(v),expected);}return 'Four boundary combinations';});
await run('F01-U',()=>{for(const v of [1234,'1234',' 1234 '])assert.equal(core.getMessageDebateId(core.normaliseDebateId(v)),1234);for(const v of [null,'bogus','9007199254740993',-1])assert.equal(core.getMessageDebateId(core.normaliseDebateId(v)),null);
 assert.equal(core.getMessageDebateId('01234'),null,'A distinct noncanonical text identifier collapsed onto 1234');});
await run('N01-U',()=>{const data=['firstFOR','firstAGAINST','lastFOR','lastAGAINST'].map((tag,i)=>({sender_username:i%2?'B':'A',side:i%2?'against':'for',argument_part:'rebuttal',content:tag+' '+(i%2?'short':'long '.repeat(90))}));
 const transcript=judge.formatTranscript(data,'open_exchange_v1'),prompt=judge.buildInitialPrompt('Synthetic motion',transcript);
 let pos=0;for(const [i,m] of data.entries()){const expected='Side: '+m.side.toUpperCase()+'\nDebate stage: open exchange\nArgument: '+m.content;const next=prompt.indexOf(expected,pos);assert.ok(next>=pos);pos=next+expected.length;assert.ok(!prompt.includes('Speaker:'));}assert.match(prompt,/untrusted debate content/);return {messages:4,omitted:0};});
const {prepareTimeoutDraft}=await import('/app/backend/dist/moderation.js');
await run('R01-U',()=>{for(const n of [99,100,101]){const body=Array(n).fill('word').join(' ');assert.equal(core.countWords(body),n);const draft=prepareTimeoutDraft(body,100);if(n<=100)assert.equal(draft.content,body);else assert.notEqual(draft.kind,'ready','101-word timed draft was accepted and truncated');}});
