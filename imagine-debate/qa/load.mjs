import {user,match,connect,create,wait,sleep} from './helpers.mjs';
const requested=(process.argv[2]??'2,10,25,50,100').split(',').map(Number);
if(requested.some(n=>!Number.isInteger(n)||n<2||n>100))throw Error('Use between 2 and 100 local synthetic players.');
const seed=314159;
function rng(n){let x=seed+n;return ()=>((x=(1664525*x+1013904223)>>>0)/4294967296);}
const percentile=(a,q)=>a.length?a.toSorted((x,y)=>x-y)[Math.ceil(q*a.length)-1]:null;
for(const n of requested){
 let people=[];const lat=[],peer=[],join=[],reconnect=[],errors=[],rooms=[];
 for(let i=0;i<n;i+=5)people.push(...await Promise.all(Array.from({length:Math.min(5,n-i)},(_,j)=>user('l'+n+'x'+(i+j)))));
 let odd;
 if(n%2){odd=await connect(people.at(-1));const code=await create(people.at(-1));const ready=wait(odd,'lobby_state');odd.emit('join_debate',{debateId:code});await ready;}
 const begin=performance.now();const sampledAt=new Date().toISOString();const observed=new Set();let peak=0;
 const sampler=setInterval(async()=>{try{const s=await (await fetch('http://backend:4000/health')).json();peak=Math.max(peak,s.connectedUsers);observed.add(s.activeRooms);}catch{}},100);
 await Promise.all(Array.from({length:Math.floor(n/2)},async(_,i)=>{
  const rand=rng(i+n*100);
  try{const r=await match(people[i*2],people[i*2+1],{mode:i%2?'open_exchange_v1':'classic_v1',ranked:i%4===0,pass:i%5===0,reconnect:i%10===0,turnDelay:()=>100+Math.floor(rand()*190),onTurn:(x,y)=>{lat.push(x);peer.push(y)},onJoin:x=>join.push(x),onReconnect:x=>reconnect.push(x)});
   rooms.push({id:r.code,format:r.mode,turns:r.turns,reason:r.reason,before:r.before,after:r.after});
  }catch(e){errors.push({roomIndex:i,error:e.message});}
 }));
 clearInterval(sampler);odd?.disconnect();const seconds=(performance.now()-begin)/1000;
 const stats=a=>({samples:a.length,p50:percentile(a,.5),p95:percentile(a,.95)});
 console.log(JSON.stringify({stage:'accelerated-cohort',seed,sampledAt,targetUsers:n,peakObservedServerUsers:peak,requestedMatches:Math.floor(n/2),completedMatches:rooms.length,elapsedSeconds:seconds,acceptedTurnsPerSecond:lat.length/seconds,submitMs:stats(lat),peerSocketMs:stats(peer),joinPairMs:stats(join),reconnectMs:stats(reconnect),errors,rooms}));
 if(errors.length){process.exitCode=1;break;}
}
