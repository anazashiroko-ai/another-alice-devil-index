// Optional browser regression check. Generate mock status rows without player images.
'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');

async function picture(page,missingAttack){
 const data=await page.evaluate(missing=>{
  const c=document.createElement('canvas');
  c.width=650;c.height=300;
  const ctx=c.getContext('2d');
  ctx.fillStyle='black';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='white';ctx.fillRect(644,10,4,280); // Visible scrollbar
  ctx.font='32px Arial';ctx.fillText('Lv291:ABC',6,32);
  for(let i=0;i<4;i++){
   const n=i<2?3:2,y=96+i*48;
   ctx.fillStyle='white';
   for(let j=0;j<n;j++)ctx.fillRect(6+j*32,y-29,25,29);
   let x=6+n*32;
   const terms=missing&&i===0?[['white',':']]:
    [['white',':9876'],['red','+5432'],['yellow','+10'],['cyan','+987'],['lime','+654']];
   for(const [color,text] of terms){
    ctx.fillStyle=color;ctx.fillText(text,x,y);x+=ctx.measureText(text).width;
   }
  }
  return c.toDataURL().split(',')[1];
 },missingAttack);
 return {name:'status.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true});
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
  await page.click('#import summary');
  assert(await page.isHidden('#parse'));
  await page.fill('#paste','攻撃力:22');
  assert(await page.isVisible('#parse'));
  await page.setInputFiles('#photo',await picture(page,false));
  await page.waitForSelector('#draft button.primary');
  assert(await page.isHidden('#parse'));
  assert.equal(await page.locator('#draft canvas').count(),4);
  // Even a delayed click on the text action must not erase an image preview.
  await page.evaluate(()=>document.getElementById('parse').click());
  assert.equal(await page.inputValue('#basePreview0'),'9876');
  await page.click('#draft button.link');
  assert(await page.isVisible('#paste'));
  assert(await page.isHidden('#parse'));
  await page.setInputFiles('#photo',await picture(page,true));
  await page.waitForSelector('#draft button.primary');
  assert.equal(await page.inputValue('#basePreview0'),'');
  assert.equal(await page.inputValue('#basePreview1'),'9876');
  await page.click('#draft button.primary');
  assert.equal(await page.inputValue('#defense'),'');
  await page.fill('#basePreview0','123');
  await page.click('#draft button.primary');
  for(const [key,value] of Object.entries({attack:123,defense:9876,hpPlus:6086,magicAssist:997,level:291,dp:19}))
   assert.equal(await page.inputValue('#'+key),String(value),key);
  console.log('PASS image preview, empty text action, cancellation, individual row correction and totals');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
