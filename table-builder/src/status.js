// Another status page. Only the four stat rows and Lv are imported.
const StatusImport=(()=>{
 'use strict';
 const labels=['攻撃','守備','体力','魔力'];
 function dpForLevel(level){
  const n=Number(level);
  if(!Number.isInteger(n)||n<1||n>300)return null;
  if(n===300)return 20;
  if(n>=291)return 19;
  if(n>=261)return 18;
  return 5+Math.floor((n-1)/20);
 }
 // Plain text loses the colour legend. These are editable suggestions, never inferred facts.
 function parseRow(text,colors=[]){
  if(!/^\d{1,9}(?:[+-]\d{1,9}){0,4}$/.test(text))throw Error('数値と補正を確認してください。');
  const [base,...terms]=text.match(/[+-]?\d+/g).map(Number);
  const defaults=terms.length===4?['red','yellow','cyan','green']:['red','yellow','green'];
  return {base,terms:terms.map((value,i)=>({value,kind:colors[i]||defaults[i],guessed:!colors[i]}))};
 }
 function totals(row){
  let equipment=0,assist=0;
  for(const {kind,value} of row.terms){
   if(kind==='red'||kind==='green')equipment+=value;
   else assist+=value;
  }
  return {base:row.base,equipment,assist,total:row.base+equipment+assist};
 }
 function parseText(input){
  const text=input.normalize('NFKC').replace(/[−‐]/g,'-').replace(/\r\n?/g,'\n');
  const levels=[...text.matchAll(/(?:\bLv\.?|レベル)\s*:?\s*(\d+)(?!\d)/gi)];
  if(levels.length>1)throw Error('ステータスは一人分ずつ貼り付けてください。');
  const rows=labels.map((label,i)=>{
   const matches=[...text.matchAll(new RegExp(label+(i<2?'力?':'')+'[ \\t]*:([^\\n]*)','g'))];
   if(matches.length!==1)throw Error(label+'の行を確認してください。攻撃力から魔力までの4行が必要です。');
   const raw=matches[0][1].replace(/\s/g,'').replace(/\d[\d,]*/g,n=>/^\d{1,3}(,\d{3})+$/.test(n)?n.replaceAll(',',''):n);
   try{return parseRow(raw)}catch{throw Error(label+'の数値と「+」の位置を確認してください。')}
  });
  return {level:levels.length?Number(levels[0][1]):null,rows};
 }
 return {dpForLevel,parseRow,parseText,totals};
})();
if(typeof module!=='undefined')module.exports=StatusImport;
