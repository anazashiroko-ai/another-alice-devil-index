// Local reader for the game's black status page. Locate the stat rows by colons or column gaps,
// then recognise only digits and signs. No network requests or saved image data.
const StatusImage=(()=>{
 'use strict';
 const threshold=90;
 function spans(n,test){
  const out=[];
  for(let i=0;i<n;){
   if(!test(i)){i++;continue}
   const start=i++;
   while(i<n&&test(i))i++;
   out.push([start,i]);
  }
  return out;
 }
 function pixels(ctx){
  const {width:w,height:h}=ctx.canvas,rgba=ctx.getImageData(0,0,w,h).data;
  const light=new Uint8Array(w*h),lines=new Uint32Array(h);
  for(let i=0;i<light.length;i++){
   const k=i*4;
   light[i]=Math.max(rgba[k],rgba[k+1],rgba[k+2]);
   if(light[i]>=threshold)lines[Math.floor(i/w)]++;
  }
  function glyph(x,x2,y,y2){
   const rows=spans(y2-y,j=>{
    for(let a=x;a<x2;a++)if(light[(y+j)*w+a]>=threshold)return true;
    return false;
   });
   const top=y+rows[0][0],bottom=y+rows.at(-1)[1];
   return {x,top,w:x2-x,h:bottom-top,rows,light,rgba,stride:w};
  }
  function columns(y,y2){
   return spans(w,x=>{
    for(let b=y;b<y2;b++)if(light[b*w+x]>=threshold)return true;
    return false;
   }).map(([x,x2])=>glyph(x,x2,y,y2));
  }
  return {bands:spans(h,y=>lines[y]>0),columns,glyph};
 }
 // Average the ink in each cell to make the descriptor independent of text size.
 function shape(g){
  const a=[];
  for(let j=0;j<16;j++)for(let i=0;i<12;i++){
   let sum=0;
   for(let v=0;v<3;v++)for(let u=0;u<3;u++){
    const y=g.top+Math.floor((j*3+v+.5)*g.h/48),x=g.x+Math.floor((i*3+u+.5)*g.w/36);
    sum+=g.light[y*g.stride+x];
   }
   a.push(sum/2295);
  }
  return a;
 }
 function patterns(){
  const canvas=document.createElement('canvas');
  canvas.width=96;canvas.height=72;
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),bank=[];
  for(const font of ['Arial','system-ui','sans-serif','Roboto','monospace'])for(const size of [20,27,38,54]){
   ctx.font=size+'px '+font;
   for(const ch of [...'0123456789+','Lv']){
    ctx.fillStyle='black';ctx.fillRect(0,0,96,72);
    ctx.fillStyle='white';ctx.fillText(ch,3,58);
    const page=pixels(ctx),gs=page.columns(0,72);
    const g=gs.length>1?page.glyph(gs[0].x,gs.at(-1).x+gs.at(-1).w,0,72):gs[0];
    if(g)bank.push({ch,ratio:g.w/g.h,vector:shape(g)});
   }
  }
  return bank;
 }
 let bank;
 function match(g,chars='0123456789+'){
  bank??=patterns();
  const v=shape(g);
  let best=Infinity,char='';
  for(const t of bank){
   if(!chars.includes(t.ch))continue;
   let sum=0;
   for(let i=0;i<v.length;i++)sum+=(v[i]-t.vector[i])**2;
   const score=sum/v.length+.16*(g.w/g.h-t.ratio)**2;
   if(score<best){best=score;char=t.ch}
  }
  return {char,score:best};
 }
 function color(glyphs){
  let red=0,green=0,blue=0;
  for(const g of glyphs)for(let y=g.top;y<g.top+g.h;y++)for(let x=g.x;x<g.x+g.w;x++){
   const i=y*g.stride+x;
   if(g.light[i]<threshold)continue;
   red+=g.rgba[4*i];green+=g.rgba[4*i+1];blue+=g.rgba[4*i+2];
  }
  const max=Math.max(red,green,blue);
  if(!max||Math.min(red,green,blue)/max>.64)return null;
  if(blue>.65*max&&green>.65*max)return 'cyan';
  if(red>.65*max&&green>.65*max)return 'yellow';
  if(red===max)return 'red';
  if(green===max)return 'green';
  return null;
 }
 function read(ctx){
  const {bands,columns,glyph}=pixels(ctx);
  const lines=bands.filter(([a,b])=>b-a>=9&&b-a<160).map(([y,b])=>{
   const h=b-y,gs=columns(y,b);
   const colon=gs.findIndex(g=>g.rows.length===2&&g.w<h*.25&&g.h>h*.38&&g.h<h*.9);
   return {y,h,gs,colon,pos:colon<0?-1:(gs[colon].x-gs[0].x)/h};
  });
  const fail='数値を読み取れません。黒背景で攻撃力から魔力までの4行が欠けていない画像か、コピペをお使いください。';
  // Attack and defence have three full-width characters, HP and magic two.
  let start=lines.findIndex((line,i)=>{
   const rows=lines.slice(i,i+4);
   if(rows.length!==4)return false;
   const gap=rows[1].y-line.y;
   if(gap<=line.h||gap>=line.h*2.5||rows.some(r=>r.colon<0))return false;
   const x=rows.map(r=>r.gs[r.colon].x);
   return Math.abs(x[0]-x[1])<line.h*.35&&Math.abs(x[2]-x[3])<line.h*.35&&
    rows.every((r,j)=>Math.abs(r.h-line.h)<line.h*.3&&Math.abs(r.y-line.y-j*gap)<line.h*.35&&
     r.pos>(j<2?2.7:1.85)&&r.pos<(j<2?3.95:3.45));
  });
  // Opponent rows share a wide gap between the label and number. Requiring
  // aligned edges and equal line spacing avoids taking the rank and win count.
  function split(line){
   const {gs,h}=line;
   return gs.findIndex((g,i)=>i>0&&g.x-gs[i-1].x-gs[i-1].w>h*1.35);
  }
  const enemy=start<0;
  if(enemy){
   start=lines.findIndex((line,i)=>{
    const block=lines.slice(i,i+4);
    if(block.length!==4)return false;
    const gap=block[1].y-line.y;
    if(gap<line.h*1.15||gap>line.h*2.7)return false;
    let firstX;
    return block.every((r,j)=>{
     const cut=split(r);
     if(cut<1||Math.abs(r.h-line.h)>line.h*.3||Math.abs(r.y-line.y-j*gap)>line.h*.35)return false;
     const right=r.gs[cut-1],width=(right.x+right.w-r.gs[0].x)/r.h;
     firstX??=r.gs[cut].x;
     return width>2.45&&width<3.95&&Math.abs(firstX-r.gs[cut].x)<line.h*.35;
    });
   });
   if(start<0)throw Error(fail);
  }
  let level=null;
  const above=enemy?lines.slice(Math.max(0,start-1),start):lines.slice(0,start).reverse();
  for(const l of above){
   if(!enemy&&(l.pos<1.18||l.pos>4.4))continue;
   const cut=enemy?split(l):l.colon;
   const prefix=cut<0?l.gs:l.gs.slice(0,cut);
   if(prefix.length<2||prefix.length>5)continue;
   // Match the whole Lv mark even when its two letters touch. Never silently
   // skip a leading digit that has joined the v.
   const markSize=prefix[0].w>l.h*.8?1:2;
   if(prefix.length<=markSize)continue;
   const last=prefix[markSize-1];
   const mark=glyph(prefix[0].x,last.x+last.w,l.y,l.y+l.h);
   if(match(mark,'Lv').score>.13)continue;
   const digits=prefix.slice(markSize);
   if(digits.length>3||digits.some(g=>g.h<l.h*.57||g.w>l.h*.8))continue;
   const parts=digits.map(g=>match(g));
   if(parts.some(m=>m.score>.16||m.char==='+'))continue;
   const n=Number(parts.map(m=>m.char).join(''));
   if(n>=1&&n<=300){level=n;break}
  }
  const rows=lines.slice(start,start+4).map(l=>{
   const gs=l.gs.slice(enemy?split(l):l.colon+1);
   let text='',group=null;const groups=[];
   for(const g of gs){
    const {char,score}=g.h<l.h*.22&&g.w>l.h*.22?{char:'-',score:0}:match(g);
    if(score>.18||g.w>l.h*.84||g.h<l.h*.39&&char!=='-')throw Error(fail);
    if(char==='+'||char==='-'){group=[];groups.push(group)}
    group?.push(g);text+=char;
   }
   return enemy?StatusImport.enemyRow(text):StatusImport.parseRow(text,groups.map(color));
  });
  return {level,rows,enemy};
 }
 async function fromFile(file){
  const url=URL.createObjectURL(file),img=new Image();
  try{
   img.src=url;
   try{await img.decode()}catch{throw Error('画像を開けません。PNG・JPEG・WebPをお試しください。')}
   const canvas=document.createElement('canvas');
   const scale=Math.min(1,1800/img.width,4600/img.height);
   canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   return read(ctx);
  }finally{URL.revokeObjectURL(url)}
 }
 return {fromFile,read};
})();
