import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--no-sandbox','--unsafely-treat-insecure-origin-as-secure=http://web:3000,http://gateway:8000']});
const url='http://web:3000',mk=()=>browser.newContext({viewport:{width:375,height:812}});
const ctx=await mk(),page=await ctx.newPage();page.setDefaultTimeout(12000);
const runKey='ui'+Date.now().toString(36),pwd='Fictitious!9703Paper';
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function check(id,fn){const start=Date.now();try{console.log(JSON.stringify({id,status:'PASS',evidence:await fn(),ms:Date.now()-start}));}catch(e){process.exitCode=1;console.log(JSON.stringify({id,status:'FAIL',error:e.message.slice(0,650),ms:Date.now()-start}));}}
async function goto(p,path){const res=await p.goto(url+path,{waitUntil:'networkidle',timeout:90000});assert.equal(res.status(),200,path+' HTTP '+res.status());}
async function sign(p,n){await goto(p,'/auth/signup');await p.locator('#birth-date').fill('1993-04-16');await p.locator('#username').fill(runKey+n);await p.locator('#email').fill(runKey+n+'@example.test');await p.locator('#password').fill(pwd);await p.locator('input[id*="confirm" i]').fill(pwd);await p.locator('button[type=submit]').click();await p.getByText(/Account created/).first().waitFor();await goto(p,'/auth/login');await p.locator('#email').fill(runKey+n+'@example.test');await p.locator('#password').fill(pwd);await p.locator('button[type=submit]').click();await p.waitForURL('**/dashboard',{timeout:60000});}
try{
 await check('S02-C',async()=>{
  const result={};for(const p of ['/auth/signup','/community','/privacy','/cookies','/faq','/contact','/sitemap.xml']){await goto(page,p);result[p]=await page.title();if(!p.endsWith('.xml'))assert.ok(await page.locator('body').innerText());}
  await goto(page,'/auth/signup');assert.ok(await page.locator('a[href="/community"]').count());await goto(page,'/');assert.ok(await page.locator('footer a[href="/community"]').count());return result;});
 await check('S01-C',async()=>{let hits=0;await page.route('**/*googletagmanager.com/**',r=>{hits++;return r.fulfill({body:'',contentType:'text/javascript'})});
 await goto(page,'/');await button(page,'Reject').click();await page.reload();assert.equal(hits,0);await goto(page,'/cookies');await button(page,'Cookie preferences').first().click();await button(page,'Accept').click();await page.waitForTimeout(2500);assert.ok(hits>0);const acceptedHits=hits;await button(page,'Cookie preferences').first().click();await button(page,'Reject').click();await page.reload();await page.waitForTimeout(1500);assert.equal(hits,acceptedHits);return {acceptedHits,afterWithdrawal:hits-acceptedHits};});
 await check('K05-C/browser',async()=>{await goto(page,'/contact');assert.equal(await button(page,'Send enquiry').isDisabled(),true);await page.locator('#enq-name').fill('Synthetic QA');await page.locator('#enq-email').fill(runKey+'@example.test');await page.locator('#enq-message').fill('Synthetic enquiry '+runKey);await button(page,'Send enquiry').click();await page.waitForURL('**/contact/thank-you');return runKey;});
 await check('Safety complaint/browser', async () => {
  await goto(page, '/community');
  await page.locator('a[href="/contact#contact-form"]').last().click();
  await page.getByLabel('What are you contacting us about?').selectOption('Online safety complaint');
  await page.getByLabel('Your name').fill('Synthetic reviewer');
  await page.getByLabel('Email address').fill(runKey + '@example.test');
  const details = 'Synthetic moderation complaint ' + runKey;
  await page.getByLabel('How can we help?').fill(details);
  const sent = page.waitForRequest(req => req.method() === 'POST' && new URL(req.url()).pathname === '/rest/v1/enquiries');
  await button(page, 'Send enquiry').click();
  assert.equal((await sent).postDataJSON().message, '[Online safety complaint]\n\n' + details);
  await page.waitForURL('**/contact/thank-you');
  return { postedCategory: 'Online safety complaint', confirmation: true };
 });
 const ctxB=await mk(),b=await ctxB.newPage();b.setDefaultTimeout(12000);
 await goto(b,'/');await button(b,'Reject').click();
 await check('A02-C/browser',async()=>{await Promise.all([sign(page,'a'),sign(b,'b')]);return {twoSignedIn:true};});
 for(const mode of ['Structured','Open exchange']){
  await check('L03-C/two-browser/'+mode,async()=>{
   await goto(page,'/debate/create');
   await page.getByPlaceholder(/AI should regulate/).fill('Browser fixture '+runKey);
   await page.getByRole('button',{name:new RegExp(mode)}).click();
   await button(page,'Create debate').click();
   await page.waitForURL('**/lobby');
   const code=page.url().split('/').at(-2);
   await page.getByText('Waiting for opponent',{exact:true}).waitFor();
   await goto(b,'/debate/join');
   await b.getByLabel('4-digit debate code').fill(code);
   await b.getByRole('button',{name:/Join debate/}).click();
   await b.waitForURL('**/lobby');
   await button(page,'for').click();
   await button(b,'against').click();
   await button(page,"I'm ready").click();
   await button(b,"I'm ready").click();
   const players=[page,b];
   await Promise.all(players.map(p=>p.waitForURL('**/room',{timeout:30000})));
   const seq=mode==='Structured'?Array.from({length:14},(_,i)=>players[i%2]):[page,b,b,page,b,page,b,page];
   for(const [i,p] of seq.entries()){
    const input=p.locator('textarea:enabled');
    await input.fill('Browser fixture turn '+i);
    await input.press('Enter');
    if(i<seq.length-1)await p.getByText('Browser fixture turn '+i,{exact:true}).first().waitFor();
   }
   await Promise.all(players.map(async p=>{
    await p.waitForURL('**/outcome',{timeout:25000});
    await p.getByText('FOR wins',{exact:true}).waitFor({timeout:25000});
    for(const score of ['80 / 100','70 / 100'])await p.getByText(score,{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await p.reload();
    await p.getByText('FOR wins',{exact:true}).waitFor();
   }));
   const ratings=[416,384];
   await Promise.all(players.map(async (p,i)=>{
    await goto(p,'/dashboard');
    await p.getByText(String(ratings[i]),{exact:true}).first().waitFor();
   }));
   return {code,width:375,turns:seq.length,verdict:'FOR wins',ratings};
  });
 }
} finally {await browser.close();}
