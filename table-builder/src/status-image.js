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
 function pixels(ctx,screen=false,thin=false){
  const {width:w,height:h}=ctx.canvas,rgba=ctx.getImageData(0,0,w,h).data;
  const light=new Uint8Array(w*h),lines=new Uint32Array(h);
  let peak=0;
  for(let i=0;i<light.length;i++){
   const k=i*4;
   light[i]=Math.max(rgba[k],rgba[k+1],rgba[k+2]);
   if(light[i]>peak)peak=light[i];
  }
  if(screen){
   // A visible scroll thumb can otherwise join every line into a single band.
   // Mask only uninterrupted vertical strokes along the right edge.
   for(let x=Math.ceil(w*.96);x<w;x++){
    for(const [a,b] of spans(h,y=>light[y*w+x]>55)){
     if(b-a<Math.max(40,Math.min(w*.15,h*.2)))continue;
     for(let y=a;y<b;y++)light[y*w+x]=0;
    }
   }
   if(peak>45&&peak<215)for(let i=0;i<light.length;i++)light[i]=Math.round(light[i]*255/peak);
  }
  if(thin){
   // Remove a one-pixel halo from unusually heavy strokes. Keep RGB for colour sampling.
   const source=light.slice();
   for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
    if(!source[i])continue;
    light[i]=Math.min(source[i-1],source[i],source[i+1],
     source[i-w-1],source[i-w],source[i-w+1],source[i+w-1],source[i+w],source[i+w+1]);
   }
  }
  for(let i=0;i<light.length;i++)if(light[i]>=threshold)lines[Math.floor(i/w)]++;
  function glyph(x,x2,y,y2,cut=threshold){
   const rows=spans(y2-y,j=>{
    for(let a=x;a<x2;a++)if(light[(y+j)*w+a]>=cut)return true;
    return false;
   });
   if(!rows.length)throw Error('文字の輪郭が不明瞭です。');
   const top=y+rows[0][0],bottom=y+rows.at(-1)[1];
   return {x,top,w:x2-x,h:bottom-top,rows,light,rgba,stride:w};
  }
  function columns(y,y2,cut=threshold){
   return spans(w,x=>{
    for(let b=y;b<y2;b++)if(light[b*w+x]>=cut)return true;
    return false;
   }).map(([x,x2])=>glyph(x,x2,y,y2,cut));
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
 function read(ctx,thin=false){
  const {bands,columns,glyph}=pixels(ctx,true,thin);
  const lines=bands.filter(([a,b])=>b-a>=9&&b-a<160).map(([y,b])=>{
   const h=b-y,gs=columns(y,b);
   const findColon=parts=>parts.findIndex(g=>g.rows.length===2&&g.w<h*.28&&g.h>h*.35&&g.h<h*.91);
   let colon=findColon(gs);
   // Two faint dots can lose a pixel when the browser resizes the screenshot.
   if(colon<0&&gs.length>2){
    const soft=columns(y,b,55),i=findColon(soft);
    if(i>=0&&soft[i].x>gs[0].x+h){
     const dot=soft[i],before=gs.filter(g=>g.x+g.w<=dot.x),after=gs.filter(g=>g.x>=dot.x+dot.w);
     return {y,h,gs:[...before,dot,...after],colon:before.length,pos:(dot.x-gs[0].x)/h};
    }
   }
   return {y,h,gs,colon,pos:colon<0?-1:(gs[colon].x-gs[0].x)/h};
  });
  const fail='数値を読み取れません。黒背景で攻撃力から魔力までの4行が欠けていない画像か、コピペをお使いください。';
  // Attack and defence have three full-width characters, HP and magic two.
  function selfBlock(line,i,minDots){
   const rows=lines.slice(i,i+4);
   if(rows.length!==4)return false;
   const gap=rows[1].y-line.y;
   if(gap<=line.h||gap>=line.h*2.5||rows.filter(r=>r.colon>=0).length<minDots)return false;
   return rows.every((r,j)=>{
    if(Math.abs(r.h-line.h)>line.h*.3||Math.abs(r.y-line.y-j*gap)>line.h*.35)return false;
    if(r.colon<0)return Math.abs(r.gs[0].x-line.gs[0].x)<line.h*.35;
    const pair=rows[j^1];
    return r.pos>(j<2?2.7:1.85)&&r.pos<(j<2?3.95:3.45)&&
     (pair.colon<0||Math.abs(r.gs[r.colon].x-pair.gs[pair.colon].x)<line.h*.35);
   });
  }
  let start=lines.findIndex((line,i)=>selfBlock(line,i,4));
  if(start<0)start=lines.findIndex((line,i)=>selfBlock(line,i,3));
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
  function decode(l,cut){
   // Keep the original projection where possible. When neighbouring digits
   // touch, locate the valleys between their vertical strokes.
   function separate(g){
    if(g.w<=l.h*.84)return [g];
    const n=Math.round(g.w/(l.h*.60));
    if(n<2||n>18)throw Error(fail);
    const edges=[g.x];
    for(let j=1;j<n;j++){
     const centre=g.x+g.w*j/n,radius=Math.max(1,g.w/n*.23);
     let best=Infinity,edge=0;
     for(let x=Math.ceil(centre-radius);x<=centre+radius;x++){
      let mass=0;
      for(let y=g.top;y<g.top+g.h;y++)mass+=g.light[y*g.stride+x];
      const score=mass/(255*g.h)+.12*Math.abs(x-centre)/radius;
      if(score<best){best=score;edge=x}
     }
     if(best>.42)throw Error(fail);
     edges.push(edge);
    }
    edges.push(g.x+g.w);
    return edges.slice(1).map((right,i)=>glyph(edges[i],right,l.y,l.y+l.h,cut));
   }
   const offset=enemy?split(l):l.colon+1;
   const left=l.gs[offset-1];
   const gs=cut===threshold?l.gs.slice(offset):columns(l.y,l.y+l.h,cut).filter(g=>g.x>=left.x+left.w);
   if(!gs.length||gs[0].x-left.x-left.w>(enemy?l.h*12:l.h*.68))throw Error(fail);
   let text='',group=null;const groups=[];
   for(const g of gs.flatMap(separate)){
    const {char,score}=g.h<l.h*.22&&g.w>l.h*.22?{char:'-',score:0}:match(g);
    if(score>.18||g.w>l.h*.84||g.h<l.h*.39&&char!=='-')throw Error(fail);
    if(char==='+'||char==='-'){group=[];groups.push(group)}
    group?.push(g);text+=char;
   }
   return enemy?StatusImport.enemyRow(text):StatusImport.parseRow(text,groups.map(color));
  }
  const block=lines.slice(start,start+4);
  function heavy(l){
   if(l.h<18||(!enemy&&l.colon<0))return false;
   const first=l.gs[enemy?split(l):l.colon+1],last=l.gs.at(-1);
   if(!first)return false;
   const end=last.x+last.w;
   let ink=0;
   for(let y=l.y;y<l.y+l.h;y++)for(let x=first.x;x<end;x++)if(first.light[y*first.stride+x]>=threshold)ink++;
   return ink/((end-first.x)*l.h)>.38;
  }
  if(!thin&&block.filter(heavy).length>=3){
   try{
    const retry=read(ctx,true);
    if(retry.enemy===enemy&&retry.rows.every(Boolean)&&retry.block.every((r,i)=>Math.abs(r.y-block[i].y)<4)){
     retry.level??=level;
     return retry;
    }
   }catch{ /* The thinner image may have lost the dots. Keep the original. */ }
  }
  const rows=block.map(l=>{
   if((!enemy&&l.colon<0)||l.h<14)return null;
   // Faint or tiny digits can change shape at a single brightness cutoff.
   // Require agreement instead of choosing an arbitrary conflicting reading.
   const small=l.h<15;
   const choices=new Map();
   for(const cut of [threshold,62,105,76,118]){
    let row;
    try{row=decode(l,cut)}catch{continue}
    if(!small&&cut===threshold)return row;
    const key=JSON.stringify(row);
    choices.set(key,{row,votes:(choices.get(key)?.votes||0)+1});
   }
   const ranked=[...choices.values()].sort((a,b)=>b.votes-a.votes);
   if(!ranked.length||(small&&ranked.length>1)||ranked[0].votes<2||ranked[0].votes<=(ranked[1]?.votes||0))return null;
   return ranked[0].row;
  });
  const right=Math.max(...block.map(l=>l.gs.at(-1).x+l.gs.at(-1).w+l.h));
  return {level,rows,enemy,right,block:block.map(l=>({y:l.y,h:l.h}))};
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
   const result=read(ctx);
   // Only show the relevant row, never names or other profile information.
   result.samples=result.block.map(({y,h})=>{
    const sample=document.createElement('canvas');
    sample.width=Math.min(result.right,canvas.width);sample.height=h+4;
    sample.getContext('2d').drawImage(canvas,0,2-y);
    return sample;
   });
   return result;
  }finally{URL.revokeObjectURL(url)}
 }
 return {fromFile,read};
})();
