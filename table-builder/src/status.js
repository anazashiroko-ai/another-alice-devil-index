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
  if('equipment' in row)return {base:row.base,equipment:row.equipment,assist:'',total:row.base+row.equipment};
  let equipment=0,assist=0;
  for(const {kind,value} of row.terms){
   if(kind==='red'||kind==='green')equipment+=value;
   else assist+=value;
  }
  return {base:row.base,equipment,assist,total:row.base+equipment+assist};
 }
 // On the opponent page green means equipment only. No assist value is shown.
 function enemyRow(text){
  if(!/^\d{1,9}(?:[+-]\d{1,9})?$/.test(text))throw Error('素の値と装備補正を確認してください。');
  const [base,equipment=0]=text.match(/[+-]?\d+/g).map(Number);
  return {base,equipment};
 }
 function parseText(input){
  const text=input.normalize('NFKC').replace(/[−‐]/g,'-').replace(/\r\n?/g,'\n');
  const levels=[...text.matchAll(/(?:\bLv\.?|レベル)\s*:?\s*(\d+)(?!\d)/gi)];
  if(levels.length>1)throw Error('ステータスは一人分ずつ貼り付けてください。');
  // Table cell boundaries in copied text may be line breaks, tabs or spaces.
  const compact=text.replace(/[^\S\n]/g,'');
  const entries=labels.map((label,i)=>{
   const key=label+(i<2?'力?':'');
   const matches=[...compact.matchAll(new RegExp('^'+key+'(:?)(?=\\d|$)\\n*([^\\n]*)','gm'))];
   if(matches.length!==1)throw Error(label+'の行を確認してください。攻撃力から魔力までの4行が必要です。');
   return {colon:!!matches[0][1],raw:matches[0][2].replace(/\d[\d,]*/g,n=>/^\d{1,3}(,\d{3})+$/.test(n)?n.replaceAll(',',''):n)};
  });
  const enemy=entries.every(e=>!e.colon);
  if(!enemy&&entries.some(e=>!e.colon))throw Error('同じ形式の4能力を貼り付けてください。');
  const rows=entries.map(({raw},i)=>{
   try{return enemy?enemyRow(raw):parseRow(raw)}catch{throw Error(labels[i]+'の数値と「+」の位置を確認してください。')}
  });
  return {level:levels.length?Number(levels[0][1]):null,rows,enemy};
 }
 return {dpForLevel,parseRow,parseText,totals,enemyRow};
})();
if(typeof module!=='undefined')module.exports=StatusImport;
