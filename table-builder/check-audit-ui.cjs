// Optional browser smoke test for the single-file build, including the no-Worker path.
'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');

async function exercise(browser,workers){
 const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true});
 const errors=[];
 let starts=0;
 page.on('worker',()=>starts++);
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(5000);
 if(!workers)await page.addInitScript(()=>{delete window.Worker});
 await page.goto(pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'index.html'))).href);
 await page.click('button[data-mode=person]');
 await page.selectOption('#orders','fixed');await page.selectOption('#effort','all');
 async function enter(fields){
  for(const [id,v] of Object.entries(fields))await page.fill('#'+id,String(v));
 }
 await enter({attack:1000,magic:1000,defense:5000,eattack:1000,emagic:1000,edefense:5000,fixed:'自自自自自自'});
 async function run(owned,dp,opponents='-',hp=2000,ehp=1206){
  await enter({owned,dp,opponents,hp,ehp});
  assert.equal(await page.locator('#result article').count(),0);
  await page.click('#run');
  await page.waitForSelector('.overview');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
  return page.innerText('.overview');
 }
 for(const [id,dp,opp,reason,reference] of [
  ['78',0,'-',/手持ち/,/勝ち 4/],
  ['321',3,'-',/player.dollLatest/,/勝ち 4/],
  ['78',0,'321',/手持ち/,/判定不能 4.*enemy.dollLatest/s]
 ]){
  const ref=await run(id,dp,opp);
  assert.match(await page.innerText('#status'),reason);
  assert.match(ref,/参考・全6枠空き/);assert.match(ref,reference);
  assert.equal(await page.locator('#result article').count(),0);
 }
 const normal=await run('78',3);
 assert.match(normal,/首位案より 4 勝多い/);
 assert.match(await page.innerText('article.best .outcomes'),/引分 4/);
 const shield=await run('ﾙｻﾘｨ',3,'-',100,2000);
 assert.match(shield,/ルサリィ.*1000以下/);
 assert.match(await page.innerText('article.best .outcomes'),/勝ち 4/);
 assert.equal(await page.innerText('#status'),'');
 assert.equal(starts,workers?5:0);assert.deepEqual(errors,[]);
 await page.close();
 console.log('PASS 360px audit results, Worker =',workers);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{await exercise(browser,true);await exercise(browser,false)}
 finally{await browser.close()}
})();
