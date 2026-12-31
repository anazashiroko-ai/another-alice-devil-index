/* Model comparisons only. All public deck values are catalog IDs, blank = 0. */
function createPlanner(E, catalog, registry){
 'use strict';
 const stats=['attack','defense','hp','magic'], labels=['攻撃','守備','体力','魔力'];
 const plain=()=>Array(6).fill(0);
 const sum=a=>a.reduce((n,x)=>n+x,0);
 const normal=x=>String(x).normalize('NFKC').trim().replace(/^[○◎〇]+/,'').replace(/[・\s]/g,'').toLowerCase();
 const byName=new Map(), byId=new Map(), byKey=new Map();
 const fail=m=>{throw new Error(m)};
 const empty=x=>x===undefined||x===null||String(x).trim()==='';
 function integer(x,label,min=0,max=Number.MAX_SAFE_INTEGER){
  const n=Number(x);
  if(empty(x)||!Number.isSafeInteger(n)||n<min||n>max)fail(label+'を'+min+'以上'+(max===Number.MAX_SAFE_INTEGER?'':('・'+max+'以下'))+'の整数で入力してください。');
  return n;
 }
 const rows=catalog.map(c=>{
  const status=registry.devils.find(x=>x.id===c.id),key=status?.engineKey,d=E.D[key];
  const text=c.ability.normalize('NFKC'),cost=/^-?\d+DP$/.test(c.dp)?parseInt(c.dp,10):null;
  const min=Math.max(d?.minimumTurn||1,Number(text.match(/([1-6])ターン目以降に?(?:セット|設定|設置|発動)可/)?.[1]||1));
  const ban=text.match(/同一テーブルに(.)属性/)?.[1];
  const reason=cost===null?'DP未記載':!d?.model?'戦闘モデルなし':
    status.abilityBaseline!==c.ability||status.name!==c.name||d.dp!==cost||d.attr!==c.attr?'図鑑とモデルの差異':'';
  const row={...c,cost,min,ban,key,reason,status:status?.status,note:status?.notes};
  byName.set(normal(c.name),row);byId.set(c.id,row);if(key)byKey.set(key,row);
  return row;
 });
 if(byName.size!==catalog.length)fail('図鑑内の名前が重複しています。');
 const name=id=>id?byId.get(id).name:'空き';
 const split=s=>s.normalize('NFKC').split(/[/、,\n]/).map(x=>x.trim());
 const find=s=>/^#?\d+$/.test(s)?byId.get(Number(s.replace('#',''))):byName.get(normal(s));
 function owned(text){
  const ids=[],excluded=[],missing=[],names=[],seen=new Set();let duplicate=0,records=0;
  // Strip the entire skill before splitting names. A skill can contain 、 , and /.
  // Pasted DP and attributes identify the row format only. Use the catalog for battle rules.
  const input=text.normalize('NFKC').replace(/\r\n?|\u2028|\u2029/g,'\n')
   .replace(/^[ \t]*-{3,}[ \t]*$/gm,'')
   .replace(/:[^:\n]*?\([ \t]*[+−-]?\d+[ \t]*(?:DP)?[ \t]*\)[ \t]*\[[ \t]*[土火水風光闇][ \t]*\]/gi,()=>{
    records++;return '\n';
   });
  for(const s of split(input).filter(Boolean)){
   const r=find(s);
   if(!r){missing.push(s);names.push(s);continue}
   if(seen.has(r.id)){duplicate++;continue}
   seen.add(r.id);names.push(r.name);
   if(r.reason)excluded.push(r.name+'（'+r.reason+'）');else ids.push(r.id);
  }
  return {ids:ids.sort((a,b)=>a-b),excluded,missing,duplicate,names,records};
 }
 const cost=d=>sum(d.filter(Boolean).map(x=>byId.get(x).cost));
 // The catalog describes a severe penalty, not an illegal slot. An observed enemy can still use it.
 const penalty=d=>d.includes(64)&&d.indexOf(100)>d.indexOf(64);
 function violation(d,limit=Infinity,pool=null){
  if(d.length!==6)return '6枠が必要です。';
  const used=new Set();
  for(let t=0;t<6;t++){
   const id=d[t];if(!id)continue;
   const r=byId.get(id);
   if(!r||r.reason)return (t+1)+'Tの'+(r?r.name+'は'+r.reason:'札は図鑑未登録')+'です。';
   if(pool&&!pool.has(id))return r.name+'は未所持です。';
   if(used.has(id))return r.name+'が重複しています。';
   used.add(id);
   if(t+1<r.min)return r.name+'は'+r.min+'T以降に配置してください。';
   if(r.ban&&d.some(x=>x&&x!==id&&byId.get(x)?.attr===r.ban))return r.name+'と'+r.ban+'属性は同時に配置できません。';
  }
  if(used.has(173)&&used.has(260))return '◎誕生と党首の威光を放つベレトは同時に配置できません。';
  if(cost(d)>limit)return cost(d)+' DPで上限の'+limit+' DPを超えています。';
  return '';
 }
 function parseDeck(line){
  const parts=split(line);
  if(parts.length>6)fail('7枠以上あります。区切りを確認してください。');
  const d=plain();
  parts.forEach((s,i)=>{
   if(!s||/^(?:-|ー|—|−|空き|空欄)$/.test(s))return;
   if(s==='?'){d[i]=-1;return}
   const r=find(s);if(!r)fail((i+1)+'T「'+s+'」は図鑑にありません。');
   d[i]=r.id;
  });
  return d;
 }
 const types=[
  ['balanced','均衡型',[18,17,45,20]],
  ['attack','攻撃型',[46,9,36,9]],
  ['defense','守備型',[8,47,34,11]],
  ['hp','体力型',[9,8,74,9]],
  ['magic','魔力型',[8,9,30,53]]
 ];
 // Each group faces the same two controls plus two type-specific opponents.
 const common=[['初動封じ',[148,260,41,287]],['体力交換',[40,287,64]]];
 const profiles={
  balanced:[['書き換え',[192,21,3,0,0,97]],['先攻制圧',[271,291,298,184,1]]],
  attack:[['速攻',[7,143,41,3]],['復活・追撃',[127,366,368,41]]],
  defense:[['守備差',[73,141,64,3]],['反撃',[336,90,3,141]]],
  hp:[['体力差',[3,193,109,16]],['枠交換',[221,7,232,3]]],
  magic:[['魔力転換',[386,143,232,287]],['魔力戦',[37,53,170,3]]]
 };
 const patterns=type=>[...common,...profiles[type]].map(([label,ids],i)=>({label,deck:plain().map((_,t)=>ids[t]||0),pct:[0,30,30,0][i]}));
 const allPatterns=[...new Map(types.flatMap(([k])=>patterns(k)).map(x=>[x.label,x])).values()];
 for(const p of allPatterns){const err=violation(p.deck);if(err)fail(p.label+'：'+err)}
 function fighter(raw,title){
  const f={name:(raw.name||'').trim()||title,base:{},equipment:{},assist:{}};
  const ext={};
  for(const [i,k] of stats.entries()){
   f.base[k]=integer(raw.base?.[k],title+'の素の'+labels[i],k==='hp'?1:0);
   const a=raw.assist?.[k],eq=raw.equipment?.[k];
   f.assist[k]=empty(a)?0:integer(a,title+'のアシスト'+labels[i]);
   f.equipment[k]=empty(eq)?0:integer(eq,title+'の装備'+labels[i],-Number.MAX_SAFE_INTEGER);
   if(!empty(a))ext['assist_'+k]=f.assist[k];
   if(total(f,k)<(k==='hp'?1:0)||!Number.isSafeInteger(total(f,k)))fail(title+'の開始時'+labels[i]+'を確認してください。');
  }
  if('assist_attack' in ext)ext.assistAttack=f.assist.attack;
  if(stats.every(k=>'assist_'+k in ext))ext.assistTotal=sum(Object.values(f.assist));
  for(const [k,v] of Object.entries(raw.extra||{})){
   if(empty(v))continue;
   if(['rank','wikkaRank','level','wins','assistCount','assistTotal','gold','harmonics','maxFloor','startHour'].includes(k))ext[k]=integer(v,title+'の追加情報 '+k,0,k==='startHour'?23:Number.MAX_SAFE_INTEGER);
   if(k==='gender'&&['male','female'].includes(v))ext[k]=v;
   if(k==='preferredAssistStat'&&stats.includes(v))ext[k]=v;
   if(k==='dollLatest')ext[k]=String(v)==='true';
  }
  return {f,ext};
 }
 function total(f,k){return f.base[k]+f.assist[k]+f.equipment[k]}
 function distribute(n,ratio){
  let used=0,part=0;
  return Object.fromEntries(stats.map((k,i)=>{
   part+=ratio[i];const next=Math.round(n*part/100),x=next-used;used=next;return [k,x];
  }));
 }
 function prepare(raw){
  const inventory=owned(raw.owned||'');
  if(inventory.missing.length)fail('図鑑にない所持名　'+inventory.missing.join('、'));
  if(!inventory.ids.length)fail(inventory.excluded.length?'使用できる所持札がありません。'+inventory.excluded.join('、'):'所持デビルを入力してください。');
  const dp=integer(raw.dp,'自分の上限DP'),me=fighter(raw.player||{},'自分'),mode=raw.mode||'wide';
  const exact=mode==='person'||(mode==='tables'&&raw.exact);
  const cap=empty(raw.enemyDP)?Infinity:integer(raw.enemyDP,'相手の上限DP');
  const typed=types.filter(([k])=>mode==='wide'||raw.types?.includes(k));
  if(!exact&&!typed.length)fail('比較する相手の型を選択してください。');
  const known=exact?fighter(raw.enemy||{},'相手'):null;
  const limit=exact?0:integer(empty(raw.budget)?sum(stats.map(k=>total(me.f,k))):raw.budget,'仮想敵の開始値合計',1);
  const assist=exact||empty(raw.simAssist)?0:integer(raw.simAssist,'仮想敵のアシスト合計');
  const eq=exact||empty(raw.equipPct)?null:integer(raw.equipPct,'仮想敵の装備比率',0,99);
  const lines=['tables','person'].includes(mode)?(raw.decks||'').split(/\r?\n/).filter(x=>x.trim()):[];
  if(mode==='tables'&&!lines.length)fail('比較したいテーブルを入力してください。');
  if(lines.length>12)fail('相手のテーブルは12行までです。');
  const fixed=lines.map((str,i)=>{
   try{
    const d=parseDeck(str);
    const err=violation(d.map(x=>x<0?0:x),d.includes(-1)?Infinity:cap);if(err)fail(err);
    return d;
   }catch(e){fail('相手'+(i+1)+'行目　'+e.message)}
  });
  const fixtures=[],seen=new Set(),notices=[];
  function add(op,label,deck,kind,pct){
   const id=JSON.stringify([op.f.base,op.f.assist,op.f.equipment,deck]);
   if(seen.has(id))return;
   seen.add(id);
   fixtures.push({label,kind,deck,pct,enemy:op.f,enemyDeck:deck.map(x=>byId.get(x)?.key||null),external:{player:me.ext,enemy:op.ext,initiator:raw.initiator||undefined}});
  }
  const groups=exact?[[null,known.f.name,null]]:typed;
  for(const [type,title,ratio] of groups){
   function opponent(pct){
    if(exact)return known;
    const equipment=Math.round(limit*pct/100),base=limit-assist-equipment;
    if(base<1||distribute(base,ratio).hp<1)fail('仮想敵の素の体力が不足します。開始値合計・装備比率・アシストを確認してください。');
    return fighter({name:title,base:distribute(base,ratio),equipment:distribute(equipment,ratio),assist:distribute(assist,ratio),
     extra:{assistCount:raw.simCount,startHour:raw.enemy?.extra?.startHour}},title);
   }
   if(!fixed.length){
    const valid=(exact?allPatterns:patterns(type)).filter(x=>cost(x.deck)<=cap);
    if(!valid.length)fail(title+'で相手DPに収まる代表例がありません。指定テーブルで試してください。');
    for(const p of valid){
     const pct=exact?null:eq??p.pct;
     add(opponent(pct),title+'・'+p.label,p.deck,title,pct);
    }
   }else for(const [i,base] of fixed.entries()){
    const dLabel=title+'・表'+(i+1),pct=exact?null:eq??0;
    if(!base.includes(-1)){add(opponent(pct),dLabel,base,title,pct);continue}
    // Unknown slots are never silently interpreted as a blank. Use distinct legal completions.
    const fillings=new Map();
    const choices=plain().map((_,t)=>[...new Set([...allPatterns.map(p=>p.deck[t]),1,3,31,98,143,53,287,240,64,77,170,41,21,37,7,372,282,9,10,13,32,67].filter(Boolean))]);
    for(let offset=0;offset<choices[0].length&&fillings.size<4;offset++){
     const d=base.map(x=>x<0?0:x);
     let visits=0;
     function fill(t){
      while(t<6&&base[t]!==-1)t++;
      if(t===6)return cost(d)<=cap&&!fillings.has(d.join());
      const opts=choices[t],open=base.slice(t+1).filter(x=>x===-1).length;
      for(let n=0;n<opts.length&&++visits<1000;n++){
       d[t]=opts[(offset+n)%opts.length];
       const credit=[372,282].filter(id=>!d.includes(id)).slice(0,open);
       const minRemaining=cost(credit)+(open-credit.length);
       if(!violation(d,cap-minRemaining)&&fill(t+1))return true;
       d[t]=0;
      }
      return false;
     }
     if(fill(0))fillings.set(d.join(),d);
    }
    if(!fillings.size)fail(dLabel+' の「?」を合法な代表札で補完できません。');
    let branch=0;for(const d of fillings.values())add(opponent(pct),dLabel+' 候補'+(++branch),d,title,pct);
   }
  }
  if(!fixtures.length)fail('相手の条件を確認してください。');
  if(fixed.some(x=>x.includes(-1)))notices.push('「?」は各行最大4通りの代表札で補完。後ろの省略枠と「-」は空き。');
  if(mode==='person'&&!fixed.length)notices.push('相手の配置は未指定のため、入力した能力値で代表テーブルを比較。');
  if(cap!==Infinity&&!fixed.length)notices.push('相手の上限を超える代表テーブルは除外。');
  if(inventory.excluded.length)notices.push('探索から除外　'+inventory.excluded.join('、'));
  if(inventory.ids.includes(64)&&inventory.ids.includes(100))notices.push('図鑑に致命的ペナルティの記載があるため、ヴィネより後にブラウナを置く案は推奨対象から外します。');
  if(fixtures.some(f=>penalty(f.deck)))notices.push('相手にヴィネ→ブラウナが含まれます。ペナルティの詳細は未確認です。');
  const masks=orderMasks(raw.orders||8,raw.fixed);
  const seeds=seedList([8,20].includes(Number(raw.samples))?Number(raw.samples):4);
  const targets=(inventory.ids.includes(213)||fixtures.some(x=>x.deck.includes(213)))?[1,2,3]:[1];
  const effort=['quick','deep','all'].includes(raw.effort)?raw.effort:'standard';
  return {dp,inventory,mode,player:me.f,fixtures,masks,seeds,targets,notices,effort,goal:raw.goal||'wins',exact};
 }
 function orderMasks(mode,fixed){
  if(mode==='fixed'){
   const s=String(fixed||'').normalize('NFKC').replace(/[\s/、,]/g,'');
   if(!/^[自敵]{6}$/.test(s))fail('固定先攻は自・敵を6文字で指定してください。');
   return [[...s].reduce((m,x,i)=>m|(x==='敵'?1<<i:0),0)];
  }
  if(Number(mode)===64)return Array.from({length:64},(_,i)=>i);
  return [0,63,42,21,12,51,38,25].slice(0,Number(mode)===4?4:8);
 }
 const orders=m=>plain().map((_,t)=>(m>>t)&1?'enemy':'player');
 const orderLabel=m=>orders(m).map(x=>x==='player'?'自':'敵').join('');
 // Stratify the first draw of the engine's xorshift32 RNG. Subsequent draws use its normal stream.
 function seedList(n){
  const seeds=Array(n).fill(0);
  let x=42737;
  for(let i=0;i<10000&&seeds.includes(0);i++){
   x=(Math.imul(x,1664525)+1013904223)>>>0;
   let r=x;r^=r<<13;r^=r>>>17;r^=r<<5;
   const k=Math.floor((r>>>0)/4294967296*n);if(!seeds[k])seeds[k]=x;
  }
  if(seeds.includes(0))fail('乱数セットの初期化に失敗しました。');
  return seeds;
 }
 const marks=['勝','分','敗','？'];
 const resultCode={'winner:player':0,draw:1,'winner:enemy':2,undetermined:3};
 const emptyCount=()=>[0,0,0,0];
 const packEnd=b=>(resultCode[b.outcome]??3)*8+(b.turns.at(-1)?.turn||b.turn);
 const mark=c=>c>>3;
 const dkey=d=>d.join(',');
 const keys=d=>d.map(id=>byId.get(id)?.key||null);
 const groupSize=p=>p.masks.length*p.targets.length*p.seeds.length;
 function scenario(p,index){
  const pick=list=>{const v=list[index%list.length];index=Math.floor(index/list.length);return v};
  const seed=pick(p.seeds),target=pick(p.targets),mask=pick(p.masks);
  return {fixture:p.fixtures[index],index,seed,target,mask};
 }
 function config(p,d,index){
  const {fixture,seed,target,mask}=scenario(p,index);
  return {player:p.player,playerDeck:keys(d),enemy:fixture.enemy,enemyDeck:fixture.enemyDeck,
   orders:orders(mask),mode:'full',damageMode:'estimate',randomSeed:seed,laplaceTarget:target,external:fixture.external};
 }
 function replay(p,d,index){return E.playAll(E.createBattle(config(p,d,index)))}
 // Each candidate is evaluated on the same ordered grid. Reuse only identical paths:
 // no draws from RNG, no Laplace on either side, or identical inputs through a terminal prefix.
 function evaluate(p,d,counter={runs:0},keep=true){
  const n=groupSize(p)*p.fixtures.length,vector=keep?new Uint8Array(n):null;
  const counts=emptyCount(),kd=keys(d),errors=new Set(),assumptions=new Set();
  let first=0,second=0,turnSum=0,worst=Infinity,lossTurn=7,at=0;
  const selected=p.masks.map(orders);
  for(const f of p.fixtures){
   let wins=0;
   const shortcut=p.masks.length>1&&!d.includes(285)&&!f.deck.includes(285);
   const lap=p.targets.length>1&&(d.includes(213)||f.deck.includes(213));
   const memo=shortcut?new Map():null;
   for(const [j,mask] of p.masks.entries()){
    const init={player:p.player,playerDeck:kd,enemy:f.enemy,enemyDeck:f.enemyDeck,orders:selected[j],
      mode:'full',damageMode:'estimate',external:f.external};
    let noTarget;
    for(const target of p.targets){
     let same;
     for(const seed of p.seeds){
      let code=same??noTarget;
      let tag;
      if(code===undefined&&shortcut){
       tag=(lap?target:0)*4294967296+seed;
       for(let t=1;t<6;t++){
        const hit=memo.get(tag*128+(1<<t)+(mask&((1<<t)-1)));
        if(hit!==undefined){code=hit;break}
       }
      }
      if(code===undefined){
       const b=E.playAll(E.createBattle({...init,randomSeed:seed,laplaceTarget:target}));
       counter.runs++;code=packEnd(b);
       if(b.error&&errors.size<6)errors.add(b.error);
       if(keep&&b.assumptions)for(const note of b.assumptions)assumptions.add(note);
       if(b.rngState===seed)same=code;
       if(shortcut&&b.turn<6){
        const prefix=(1<<b.turn)+(mask&((1<<b.turn)-1));
        for(const r of same!==undefined?p.seeds:[seed])memo.set(((lap?target:0)*4294967296+r)*128+prefix,code);
       }
      }
      if(vector)vector[at]=code;
      at++;
      const m=mark(code);counts[m]++;
      if(m===0){wins++;turnSum+=code&7;if(mask&1)second++;else first++}
      if(m===2)lossTurn=Math.min(lossTurn,code&7);
     }
     if(!lap&&p.targets.length>1&&same!==undefined)noTarget=same;
    }
   }
   worst=Math.min(worst,wins);
  }
  return {deck:d,dp:cost(d),slots:d.filter(Boolean).length,counts,turnSum,worst,first,second,lossTurn,vector,errors:[...errors],assumptions:[...assumptions]};
 }
 function compare(a,b,goal){
  const risks=x=>x.counts[2]+x.counts[3];
  const primary=goal==='safety'?risks(a)-risks(b):goal==='worst'?b.worst-a.worst:0;
  return primary||b.counts[0]-a.counts[0]||risks(a)-risks(b)||a.counts[3]-b.counts[3]||
    b.worst-a.worst||Math.min(b.first,b.second)-Math.min(a.first,a.second)||
    a.turnSum-b.turnSum||a.slots-b.slots||a.dp-b.dp||dkey(a.deck).localeCompare(dkey(b.deck),'en');
 }
 function rng(seed){
  let v=seed>>>0;
  return n=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return Math.floor(v/4294967296*n)};
 }
 function shuffle(arr,random){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){const j=random(i+1);[a[i],a[j]]=[a[j],a[i]]}
  return a;
 }
 function candidates(p,limit){
  const pool=p.inventory.ids,neg=pool.filter(x=>byId.get(x).cost<0);
  const credit=cost(neg),usable=pool.filter(x=>byId.get(x).cost<0||byId.get(x).cost+credit<=p.dp);
  const result=[],d=plain(),used=new Set();
  let visited=0;
  function walk(t,spent,remain){
   if(result.length>limit||spent+remain>p.dp)return;
   if(++visited>Math.max(15000,limit*30))return;
   if(t===6){if(used.size&&spent<=p.dp)result.push(d.slice());return}
   walk(t+1,spent,remain);
   for(const id of usable){
    if(result.length>limit||visited>Math.max(15000,limit*30))break;
    const r=byId.get(id);if(used.has(id)||r.min>t+1)continue;
    if(spent+Math.max(0,r.cost)+remain>p.dp)continue;
    d[t]=id;
    if(!penalty(d)&&!violation(d)){used.add(id);walk(t+1,spent+r.cost,remain-Math.min(0,r.cost));used.delete(id)}
    d[t]=0;
   }
  }
  walk(0,0,credit);
  if(result.length<=limit&&visited<=Math.max(15000,limit*30))return result;
  return null;
 }
 function sample(p,quota,rand){
  const pool=shuffle(p.inventory.ids,rand),ownedSet=new Set(pool),found=new Map();
  const negatives=pool.filter(x=>byId.get(x).cost<0).sort((a,b)=>byId.get(a).cost-byId.get(b).cost);
  function add(d){
   if(found.has(dkey(d))||!d.some(Boolean)||penalty(d)||violation(d,Infinity,ownedSet))return;
   let x=d.slice();
   for(const n of negatives){
    if(cost(x)<=p.dp)break;
    const t=x.lastIndexOf(0);
    if(t<0||x.includes(n))continue;
    x[t]=n;if(violation(x))x[t]=0;
   }
   if(!violation(x,p.dp,ownedSet))found.set(dkey(x),x);
  }
  // Comparators are admitted only if actually owned. No fixed player, stat profile or DP.
  for(const seq of [...allPatterns.map(x=>x.deck),[244,143],[73,141],[40,287],[148,260],[192,21,0,0,0,97],[7,291],[3,366,368],[37,53]]){
   const d=plain();for(const [t,id] of seq.entries()){if(id&&!ownedSet.has(id))break;d[t]=id;if(id)add(d)}
  }
  for(const id of pool){
   const d=plain();d[byId.get(id).min-1]=id;add(d);
  }
  // Seed both sparse plans and full tables. Cover every playable opener before filling late turns.
  for(let k=0;k<Math.max(pool.length,quota*4)&&found.size<quota+pool.length;k++){
   const anchor=pool[k%pool.length],min=byId.get(anchor).min;
   const d=plain();d[k<pool.length||rand(3)?min-1:min-1+rand(7-min)]=anchor;
   const order=shuffle(pool,rand);
   const budget=rand(3)?6:2+rand(4);
   for(let t=0;t<6;t++){
    if(d[t]||rand(10)<1)continue;
    for(const id of order){
     if(d.includes(id)||byId.get(id).min>t+1)continue;
     d[t]=id;
     if(violation(d)||cost(d)+cost(negatives.filter(n=>!d.includes(n)))>p.dp)d[t]=0;
     else break;
    }
    if(d.filter(Boolean).length>=budget)break;
   }
   add(d);
  }
  return {found,add,pool};
 }
 function spread(sorted,n){
  const first=new Set(),out=[],rest=[];
  for(const a of sorted){
   if(out.length<Math.ceil(n*.55)||!first.has(a.deck[0])){out.push(a);first.add(a.deck[0])}else rest.push(a);
   if(out.length>=n)return out;
  }
  return out.concat(rest.slice(0,n-out.length));
 }
 const pace={quick:{budget:5000,quota:125,final:18},standard:{budget:25000,quota:410,final:52},deep:{budget:120000,quota:1550,final:160}};
 const wait=()=>new Promise(r=>setTimeout(r,0));
 async function search(p,onProgress=()=>{},cancel=()=>false){
  const rand=rng(417896),limits=pace[p.effort]||pace.deep,unit=p.fixtures.length*p.masks.length*p.targets.length;
  const exhaustive=p.effort==='all';
  const max=exhaustive?Math.min(60000,Math.floor(1500000/unit)):Math.min(15000,Math.max(10,Math.floor(limits.budget/unit)));
  const all=candidates(p,max);
  if(!all&&exhaustive)fail('全探索の上限を超えました。所持札・対戦条件を絞るか「重点探索」を選んでください。');
  const sort=(a,b)=>compare(a,b,p.goal),counter={runs:0};
  let checked=0,screened=0,refined=0,rescues=0,last=0;
  const start=Date.now();
  async function progress(text,pct,force=false){
   if(cancel())fail('中止しました。');
   if(!force&&Date.now()-last<120)return;
   last=Date.now();onProgress({text,pct,runs:counter.runs});
   await wait();
  }
  await progress('使用できる配置を確認中',1,true);
  const errorExamples=new Set(),assumptions=new Set();
  function record(x){for(const s of x.errors)if(errorExamples.size<6)errorExamples.add(s)}
  let finals=all;
  if(!all){
   const {found,add,pool}=sample(p,limits.quota,rand);
   const mini={...p,fixtures:shuffle(p.fixtures,rand).slice(0,Math.min(p.fixtures.length,p.effort==='quick'?4:7)),
    masks:p.masks.length===1?p.masks:[42,21],seeds:[p.seeds[0],p.seeds.at(-1)],targets:p.targets};
   const ladder=[];
   async function screen(arr,begin,end,caption){
    for(const [i,d] of arr.entries()){
     const x=evaluate(mini,d,counter,false);screened++;record(x);
     ladder.push(x);
     if(!(i%6))await progress(caption,begin+(end-begin)*i/arr.length);
    }
    ladder.sort(sort);
   }
   await screen([...found.values()],2,26,'初手と組み合わせを比較中');
   const size=found.size;
   const leaders=spread(ladder,Math.min(32,Math.max(6,Math.floor(limits.quota/23))));
   const room=Math.max(8,Math.floor(limits.quota/leaders.length));
   for(const row of leaders){
    const before=found.size;
    const positions=shuffle([0,1,2,3,4,5],rand).sort((a,b)=>Number(a>=row.lossTurn)-Number(b>=row.lossTurn));
    for(const pos of positions){
     for(let j=0;j<6&&found.size<before+room/2;j++){
      const d=row.deck.slice();[d[pos],d[j]]=[d[j],d[pos]];add(d);
     }
     for(const id of [0,...shuffle(pool,rand).slice(0,10)]){
      const d=row.deck.slice();d[pos]=id;add(d);
      if(found.size>=before+room)break;
     }
     if(found.size>=before+room)break;
    }
   }
   refined=found.size-size;
   await screen([...found.values()].slice(size),26,43,'敗戦ターンまでの差し替えを検証中');
   const count=Math.max(8,Math.min(limits.final,Math.floor(limits.budget/unit)));
   finals=spread(ladder,count).map(x=>x.deck);
  }
  // Keep the ranking error, but return the same unranked control as a successful search.
  function noProposal(message){
   const baseline=evaluate(p,plain(),counter,false);
   throw Object.assign(new Error(message),{emptyCounts:baseline.counts,emptyErrors:baseline.errors});
  }
  if(!finals.length)noProposal('上限DPと配置条件を満たす手持ちの組み合わせがありません。');
  let top=[],best={};const initial=all?2:43,seen=new Set();
  function collect(x){
   const id=dkey(x.deck);if(seen.has(id))return;
   seen.add(id);checked++;record(x);
   for(const note of x.assumptions)assumptions.add(note);
   if(x.counts[3]===x.vector.length)return;
   top.push(x);
   const head=x.deck[0];if(!best[head]||sort(x,best[head])<0)best[head]=x;
   if(top.length>180){top.sort(sort);top.length=90}
  }
  for(const [i,d] of finals.entries()){
   collect(evaluate(p,d,counter));
   await progress((all?'全配置':'有力候補')+'を全条件で対戦中　'+(i+1)+' / '+finals.length,initial+(85-initial)*(i+1)/finals.length);
  }
  if(!top.length)noProposal('全候補が判定不能です。'+[...errorExamples].slice(0,3).join(' ／ '));
  top.sort(sort);
  if(!all){
   // Keep the opponent, order and RNG of a real defeat fixed. Try one edit in time to
   // prevent it, then retest the most promising changes against the entire grid.
   const leader=top[0],losses=[],perOpponent=new Set(),edits=new Map();
   for(let turn=1;turn<=6&&losses.length<4;turn++){
    for(let i=0;i<leader.vector.length&&losses.length<4;i++){
     if(leader.vector[i]!==16+turn)continue;
     const sc=scenario(p,i),id=sc.index*2+(sc.mask&1);
     if(!perOpponent.has(id)){perOpponent.add(id);losses.push(i)}
    }
   }
   if(losses.length){
    const pool=shuffle(p.inventory.ids,rand).slice(0,Math.ceil(limits.quota/5));
    const lastTurn=Math.max(...losses.map(i=>leader.vector[i]&7));
    for(let t=0;t<lastTurn;t++){
     for(const id of [0,...pool]){
      const d=leader.deck.slice(),from=d.indexOf(id);
      if(id===d[t])continue;
      if(id&&from>=0)d[from]=d[t];
      d[t]=id;
      const key=dkey(d);
      if(seen.has(key)||edits.has(key)||!d.some(Boolean)||penalty(d)||violation(d,p.dp))continue;
      let wins=0,saved=0;
      for(const i of losses){
       const b=replay(p,d,i);counter.runs++;
       if(b.outcome==='winner:player')wins++;
       if(b.outcome==='draw')saved++;
      }
      if(wins||saved)edits.set(key,{d,wins,saved});
     }
     await progress('同じ敗戦を再現して差し替えを検証中',86);
    }
    const changes=[...edits.values()].sort((a,b)=>b.wins-a.wins||b.saved-a.saved||cost(a.d)-cost(b.d));
    for(const {d} of changes.slice(0,Math.min(Math.ceil(limits.final/7),Math.max(2,Math.floor(limits.budget/unit/3))))){
     collect(evaluate(p,d,counter));rescues++;
     await progress('差し替え後の全対面を再確認中',87);
    }
    top.sort(sort);
   }
   // Remove dispensable cards only after comparing complete, paired battles. Keep strictly better variants too.
   for(const starter of spread(top,Math.min(5,top.length))){
    let current=starter;
    for(let t=5;t>=0;t--){
     if(!current.deck[t]||current.slots===1)continue;
     const d=current.deck.slice();d[t]=0;
     if(violation(d,p.dp))continue;
     const trial=evaluate(p,d,counter);collect(trial);
     if(sort(trial,current)<0)current=trial;
     await progress('不要な札とDPを再検査中',88);
    }
   }
  }
  const ranked=[...new Set([...top,...Object.values(best)])].sort(sort);
  const first=ranked[0],picks=[first],n=first.vector.length;
  // Alternatives are chosen for new wins and distinct openings, not presented as ranks 2–5.
  const coverage=first.vector.map(c=>Number(mark(c)===0));
  function newWins(r){let hits=0;for(let i=0;i<n;i++)if(!coverage[i]&&mark(r.vector[i])===0)hits++;return hits}
  while(picks.length<5){
   let selected=null,value=-Infinity;
   for(const x of ranked){
    if(picks.includes(x)||(!x.counts[0]&&first.counts[0])||picks.some(a=>x.vector.every((code,i)=>code===a.vector[i])))continue;
    const gain=newWins(x);
    const same=picks.some(a=>a.deck[0]===x.deck[0]);
    if(same&&!gain)continue;
    const score=(x.counts[0]+gain*1.25-x.counts[3]-.25*x.counts[2])/n-(same?.15:0);
    if(score>value){selected=x;value=score}
   }
   if(!selected)break;
   selected.newWins=newWins(selected);
   selected.rescued=0;selected.forfeited=0;selected.example=-1;
   for(let i=0;i<n;i++){
    if(mark(first.vector[i])===2&&mark(selected.vector[i])===0){
     selected.rescued++;if(selected.example<0)selected.example=i;
    }
    if(mark(first.vector[i])===0&&mark(selected.vector[i])!==0)selected.forfeited++;
   }
   picks.push(selected);
   for(let i=0;i<n;i++)if(mark(selected.vector[i])===0)coverage[i]=1;
  }
  for(const [i,x] of picks.entries()){
   x.effects=[];
   for(const [t,id] of x.deck.entries()){
    if(!id)continue;
    const without=x.deck.slice();without[t]=0;
    if(cost(without)>p.dp){x.effects.push({t,over:cost(without)-p.dp});continue}
    const prev=evaluate(p,without,counter);
    let lost=0,gain=0,unknown=0,faster=0,save=0,changed=-1;
    for(let j=0;j<n;j++){
     const a=mark(x.vector[j]),b=mark(prev.vector[j]);
     if(a===3||b===3){unknown++;continue}
     if(a===0&&b!==0){lost++;if(changed===-1)changed=j}
     if(a!==0&&b===0)gain++;
     if(a===0&&b===0&&x.vector[j]<prev.vector[j])faster++;
     if(a===1&&b===2)save++;
    }
    x.effects.push({t,lost,gain,unknown,faster,save,changed});
    await progress('1枠ずつ外して検証中　'+(i+1)+' / '+picks.length,90+(i+1)/picks.length*9);
   }
  }
  let commonLoss=0;
  for(let i=0;i<n;i++)if(picks.every(x=>mark(x.vector[i])===2))commonLoss++;
  // A reference only. Never enter the empty deck into the ranked pool or the coverage count.
  const baseline=evaluate(p,plain(),counter,false);
  return {picks,checked,screened,refined,rescues,exhaustive:Boolean(all),commonLoss,n,
   emptyCounts:baseline.counts,assumptions:[...assumptions],runs:counter.runs,elapsed:Date.now()-start};
 }
 return {rows,byId,byKey,types,stats,labels,marks,owned,normal,prepare,violation,parseDeck,cost,keys,orders,orderLabel,mark,groupSize,config,scenario,replay,evaluate,candidates,compare,search,total,name};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createPlanner;
