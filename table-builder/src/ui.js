(()=>{
 'use strict';
 const E=globalThis.KeiUnifiedEngineV45;
 const P=createPlanner(E,builderCatalog,builderRegistry);
 const $=id=>document.getElementById(id),value=id=>$(id).value;
 function el(parent,tag,text,cls){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  parent.append(node);return node;
 }
 function details(parent,title,cls){
  const d=el(parent,'details',undefined,cls);el(d,'summary',title);return d;
 }
 function line(table,list,head=false){
  const tr=el(table,'tr');for(const s of list)el(tr,head?'th':'td',s);
  return tr;
 }
 function table(parent,head){
  const t=el(parent,'table');line(el(t,'thead'),head,true);return el(t,'tbody');
 }
 function button(parent,title,action,cls){
  const b=el(parent,'button',title,cls);b.type='button';b.onclick=action;return b;
 }
 function option(select,label,v){const o=el(select,'option',label);o.value=v;return o}
 const count=n=>n.toLocaleString('ja-JP');
 const percent=(v,n)=>n?(100*v/n).toFixed(1).replace(/\.0$/,'')+'%':'—';
 const statLabels=P.labels;
 const allTitles={wide:'幅広く対策',style:'ステータス型',tables:'指定テーブル',person:'特定のアナザー'};
 const hints={
  wide:'均衡・攻撃・守備・体力・魔力の5型に、それぞれ4通りの代表テーブルを組み合わせます。',
  style:'対策したい型に絞ります。型ごとに初動封じ・体力交換の共通2案と、その型に合わせた2案を試します。',
  tables:'相手の配置が分かるときに。選んだ型または指定した数値で、同じテーブルと対戦します。',
  person:'一人の相手の素値と補正を使います。複数の応戦テーブルを登録すると、その全部に対する成績で比較します。'
 };
 const objectives={
  wins:'全条件での勝ち数を優先し、同数なら敗戦と判定不能の合計が少ない案を選びます。',
  safety:'敗戦と判定不能の合計が少ない案を優先します。同数なら勝ち数で比較します。',
  worst:'各案が最も苦手とする対面での勝ち数を優先し、同数なら全体の勝ち数で比較します。'
 };
 let mode='wide',task=null;
 $('version').textContent='図鑑 '+P.rows.length+'体　·　'+builderRevision;
 const extraFields={assistTotal:'能力判定用アシスト合計',assistCount:'アシスト人数',level:'レベル',rank:'全アナザー順位',wikkaRank:'ウィッカ内順位',gold:'所持金',wins:'勝利数',harmonics:'ハーモニクス',maxFloor:'最高到達階',gender:'性別',preferredAssistStat:'優先アシスト',dollLatest:'最新ドール'};
 function numberBox(where,id,title,min){
  const input=el(where,'input');Object.assign(input,{type:'number',id,step:1,inputMode:'numeric'});
  if(min!==undefined)input.min=min;
  input.setAttribute('aria-label',title);return input;
 }
 const refreshStats=[];
 for(const [side,prefix,title,extra] of [['stats','','自分','selfExtra'],['enemyStats','e','相手','oppExtra']]){
  const t=el($(side),'table',undefined,'stats');
  line(el(t,'thead'),['能力','素の値','アシスト','装備等','合計'],true);
  const body=el(t,'tbody');
  P.stats.forEach((k,i)=>{
   const label=statLabels[i],tr=el(body,'tr');el(tr,'th',label).scope='row';
   const base=numberBox(el(tr,'td'),prefix+k,title+'の素の'+label,k==='hp'?1:0);
   const assist=numberBox(el(tr,'td'),prefix+k+'Assist',title+'の'+label+'のアシスト',0);
   const equip=numberBox(el(tr,'td'),prefix+k+'Plus',title+'の'+label+'の装備・アバター補正');
   const out=el(el(tr,'td'),'output','—');
   const refresh=()=>{out.textContent=base.value&&[base,assist,equip].every(x=>x.validity.valid)?count(Number(base.value)+Number(assist.value)+Number(equip.value)):'—'};
   refreshStats.push(refresh);
   for(const x of [base,assist,equip])x.oninput=refresh;
  });
  el($(side),'p','素の4種は必須。装備等は装備・アバター補正です。空欄の補正は開始値に加算しません。','hint');
  const fields=el($(extra),'div',undefined,'pair');
  for(const [k,label] of Object.entries(extraFields)){
   if(k==='level')continue;
   const l=el(fields,'label',label),id=prefix+k;
   const options={gender:[['未指定',''],['男性','male'],['女性','female']],preferredAssistStat:[['未指定',''],...P.stats.map((s,i)=>[statLabels[i],s])],dollLatest:[['未指定',''],['はい','true'],['いいえ','false']]}[k];
   if(options){const select=el(l,'select');select.id=id;for(const [n,v] of options)option(select,n,v)}
   else numberBox(l,id,title+'の'+label,0);
  }
  el($(extra),'p','アシスト合計は指定値を優先します。未指定なら4種すべて入力時のみ自動合算。判定に必要な値が不明なら、その試合は判定不能になります。','hint');
 }
 const imports=['','e'].map(prefix=>setupStatus({prefix,title:prefix?'相手':'自分',stats:P.stats,labels:P.labels,
  el,button,option,numberBox,refresh:()=>refreshStats.forEach(fn=>fn()),invalidate,busy:()=>!!task}));
 let wasExact=false;
 const ratios=table($('ratios'),['型',...statLabels]);
 for(const [k,title,r] of P.types){
  line(ratios,[title,...r.map(x=>x+'%')]);
  const label=el($('types'),'label'),box=el(label,'input');
  box.type='checkbox';box.value=k;box.defaultChecked=true;label.append(title);
 }
 const typeValues=()=>[...$('types').querySelectorAll('input:checked')].map(x=>x.value);
 function updateMode(){
  for(const b of $('mode').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  const exact=mode==='person'||(mode==='tables'&&$('exact').checked);
  if(exact!==wasExact){
   if(exact)imports[1].restoreCap();else imports[1].releaseCap();
   wasExact=exact;
  }
  $('openEnemyImport').hidden=exact;
  $('explain').textContent=hints[mode];
  $('typesBox').hidden=mode==='wide'||exact;
  $('tableBox').hidden=!['tables','person'].includes(mode);
  $('exactBox').hidden=mode==='person';
  $('oppNameBox').hidden=mode!=='person';
  $('deckHelp').textContent=mode==='person'?'空欄なら代表例で対戦':'必須';
  $('exactStats').hidden=!exact;$('synthetic').hidden=exact;
  $('equipPct').placeholder=mode==='tables'?'0':'0 または 30';
  $('fixedBox').hidden=value('orders')!=='fixed';
  $('goalHint').textContent=objectives[value('goal')];
  const n=typeValues().length;
  $('scope').textContent=exact?'入力した素値・アシスト・装備等を個別に参照。代表テーブルは最大12案です。':
   mode==='tables'?'選択中の'+n+'型に対し、入力した相手の配置をそれぞれ試します。':
   '最大 '+(mode==='wide'?20:n*4)+' 対面。代表例は研究用の仮定です。実際の出現率は未測定です。';
 }
 function invalidate(){
  if(task)return;
  if($('result').childElementCount){$('result').replaceChildren();status('条件が変わりました。再度提案を実行してください。')}
 }
 for(const b of $('mode').children)b.onclick=()=>{mode=b.dataset.mode;updateMode();invalidate()};
 $('openEnemyImport').onclick=()=>{
  if(mode==='tables')$('exact').checked=true;
  else mode='person';
  updateMode();invalidate();
  $('eimport').open=true;
  $('eimport').scrollIntoView({block:'start'});
 };
 for(const id of ['exact','orders','goal','types'])$(id).addEventListener('change',updateMode);
 function showInventory(){
  const x=P.owned(value('owned')),info=$('inventory');info.replaceChildren();
  $('ownedCount').textContent='照合 '+(x.ids.length+x.excluded.length)+'体 ／ 使用可 '+x.ids.length+'体';
  $('namesOnly').hidden=!x.records||!!x.missing.length||!x.names.length;
  if(x.records)el(info,'p','一覧から'+x.records+'件を抽出しました。DPと属性は図鑑の値を使います。','hint');
  if(x.missing.length)el(info,'p','未照合　'+x.missing.join('、'),'hint warn');
  if(x.duplicate)el(info,'p','重複した'+x.duplicate+'件をまとめました。','hint');
  if(x.excluded.length)el(info,'p','探索対象外　'+x.excluded.join('、'),'hint warn');
  if($('picker').open)showCatalog();
 }
 function showCatalog(){
  const q=P.normal(value('lookup')),list=$('catalogList'),pool=new Set(P.owned(value('owned')).ids);
  list.replaceChildren();
  for(const r of P.rows){
   if(q&&!P.normal([r.id,r.name,r.attr+'属性',r.ability,...r.tags].join(' ')).includes(q))continue;
   const chosen=pool.has(r.id);
   const b=button(list,(chosen?'✓ ':'＋ ')+r.name,()=>{
    const arr=P.owned(value('owned')).names;
    if(chosen)$('owned').value=arr.filter(s=>s!==r.name).join('/');
    else $('owned').value=[...arr,r.name].join('/');
    const pos=list.scrollTop;showInventory();invalidate();list.scrollTop=pos;
   });
   b.disabled=!!r.reason;b.setAttribute('aria-pressed',chosen);b.title=r.ability;
   el(b,'span',r.reason||r.dp+' · '+r.min+'T〜');
  }
  if(!list.childElementCount)el(list,'p','一致するデビルがありません。','hint');
 }
 $('lookup').oninput=showCatalog;
 $('picker').ontoggle=()=>{if($('picker').open)showCatalog()};
 $('owned').oninput=showInventory;
 $('namesOnly').onclick=()=>{
  $('owned').value=P.owned(value('owned')).names.join('/');
  showInventory();$('owned').scrollTop=0;
 };
 $('form').oninput=$('form').onchange=e=>{
  if(e.target.id!=='lookup'&&!e.target.closest('.importer'))invalidate();
 };
 function fighter(prefix){
  const all=suffix=>Object.fromEntries(P.stats.map(k=>[k,value(prefix+k+suffix)]));
  const extra=Object.fromEntries(Object.keys(extraFields).map(k=>[k,value(prefix+k)]));
  extra.startHour=value('startHour');
  return {name:prefix?(mode==='person'?value('oppName'):'相手'):value('myName'),base:all(''),assist:all('Assist'),equipment:all('Plus'),extra};
 }
 function read(){
  return {mode,types:typeValues(),owned:value('owned'),dp:value('dp'),player:fighter(''),enemy:fighter('e'),
   exact:$('exact').checked,decks:value('opponents'),budget:value('budget'),simAssist:value('simAssist'),simCount:value('simCount'),
   equipPct:value('equipPct'),enemyDP:value('enemyDP'),initiator:value('initiator'),orders:value('orders'),
   fixed:value('fixed'),samples:value('samples'),goal:value('goal'),effort:value('effort')};
 }
 function status(text,error=false){
  $('status').textContent=text;$('status').className=text?(error?'mt warning':'mt hint'):'';
 }
 function locked(v){
  for(const e of $('form').elements)if(e.id!=='stop'){
   if(v){e.dataset.before=e.disabled?'1':'0';e.disabled=true}
   else{e.disabled=e.dataset.before==='1';delete e.dataset.before}
  }
  $('stop').hidden=!v;$('run').hidden=v;$('progress').hidden=!v;
 }
 function finish(token){
  token.worker?.terminate();if(token.url)URL.revokeObjectURL(token.url);
  if(task===token){task=null;locked(false)}
 }
 $('stop').onclick=()=>{if(task){task.cancel=true;task.reject?.(new Error('中止'));finish(task);status('探索を中止しました。')}};
 $('form').onreset=()=>setTimeout(()=>{
  imports.forEach(x=>x.reset());mode='wide';$('result').replaceChildren();status('');
  for(const d of $('form').querySelectorAll('details'))d.open=false;
  refreshStats.forEach(fn=>fn());updateMode();showInventory();
 },0);
 function workerSearch(plan,token,update){
  // Reuse exactly the inline engine and optimizer; file:// works without fetching scripts.
  const sources=Array.from(document.scripts).slice(0,5).map(s=>s.textContent);
  const main=async event=>{
   try{
    const p=createPlanner(globalThis.KeiUnifiedEngineV45,builderCatalog,builderRegistry);
    const result=await p.search(event.data,info=>postMessage({info}));
    postMessage({result});
   }catch(error){postMessage({error:error.message,emptyCounts:error.emptyCounts,emptyErrors:error.emptyErrors})}
  };
  token.url=URL.createObjectURL(new Blob([...sources.map(s=>s+'\n;\n'),'onmessage='+main.toString()+';'],{type:'text/javascript'}));
  const worker=token.worker=new Worker(token.url);
  return new Promise((resolve,reject)=>{
   token.reject=reject;
   worker.onmessage=({data})=>{
    if(data.info)update(data.info);
    else if(data.error)reject(Object.assign(new Error(data.error),{emptyCounts:data.emptyCounts,emptyErrors:data.emptyErrors}));
    else resolve(data.result);
   };
   worker.onerror=e=>{e.preventDefault();reject(Object.assign(new Error(e.message),{workerFailed:true}))};
   worker.postMessage(plan);
  });
 }
 $('form').onsubmit=async event=>{
  event.preventDefault();if(task)return;
  if(imports[0].pending()||(wasExact&&imports[1].pending())){
   const box=$(imports[0].pending()?'import':'eimport');
   box.open=true;box.scrollIntoView({block:'start'});
   status('読み取り結果を反映するか、取り消してください。',true);return;
  }
  $('result').replaceChildren();
  let plan;
  try{
   for(const input of $('form').querySelectorAll('input[type=number]')){
    if(input.offsetWidth&&input.validity.badInput)throw Error('数値欄に整数を入力してください。');
   }
   plan=P.prepare(read());
  }catch(e){status(e.message,true);return}
  const token=task={cancel:false};
  $('meter').value=0;locked(true);status('対戦条件を準備中…');
  const update=info=>{
   if(token!==task)return;
   $('meter').value=info.pct;status(info.text+'　実行 '+count(info.runs)+'戦');
  };
  try{
   let answer;
   try{answer=await workerSearch(plan,token,update)}
   catch(error){
    if(token.cancel)return;
    if(token.worker&&!error.workerFailed)throw error;
    token.worker?.terminate();
    answer=await P.search(plan,update,()=>token.cancel);
   }
   if(task!==token)return;
   render(plan,answer);status('');
   $('result').scrollIntoView({block:'start'});
  }catch(e){
   if(token.cancel)return;
   status(e.message,true);
   if(e.emptyCounts){
    const card=el($('result'),'section',undefined,'overview');
    el(card,'h2','提案できる配置がありません');
    showEmpty(card,e.emptyCounts);
    el(card,'p',emptyNote,'hint');
    for(const reason of e.emptyErrors)el(card,'p','全6枠空きの判定不能理由　'+reason,'warning gap');
   }
  }
  finally{finish(token)}
 };
 const displayDeck=d=>d.map(x=>x?P.name(x):'-').join('/');
 const statText=f=>P.stats.map((k,i)=>P.labels[i]+' '+count(P.total(f,k))).join('　');
 const markText=code=>code===undefined?'—':P.marks[P.mark(code)]+' '+(code&7)+'T';
 function textCopy(parent,title,data){
  const b=button(parent,title,async()=>{
   try{
    await navigator.clipboard.writeText(data);b.textContent='コピーしました';
    setTimeout(()=>b.textContent=title,1700);
   }catch{
    const box=el(parent,'textarea');box.value=data;box.readOnly=true;box.rows=3;box.focus();box.select();
    b.textContent='選択してコピー';b.onclick=()=>{box.focus();box.select()};
   }
  });
 }
 function breakdown(parent,p,x){
  const d=details(parent,'対面別の成績と相手の配置');
  const body=table(el(d,'div',undefined,'scroll'),['相手','勝','分','敗','？']);
  const size=P.groupSize(p);
  p.fixtures.forEach((f,i)=>{
   const counts=[0,0,0,0];
   for(const code of x.vector.subarray(i*size,(i+1)*size))counts[P.mark(code)]++;
   const tr=line(body,[f.label,...counts]);const cell=tr.firstElementChild;
   cell.replaceChildren();const item=details(cell,(i+1)+'. '+f.label);
   el(item,'p',displayDeck(f.deck),'exinfo');el(item,'small',statText(f.enemy)+' ／ '+P.cost(f.deck)+' DP');
   const t=table(item,['能力','素','支援','装備']);
   P.stats.forEach((k,j)=>line(t,[P.labels[j],f.enemy.base[k],f.enemy.assist[k],f.enemy.equipment[k]]));
  });
 }
 function interrupts(x){
  const sources={143:[[1,'封じ']],47:[[1,'封じ']],244:[[1,'消去・アシスト優位時']],73:[[1,'封じ・守備優位時']],
   77:[[0,'消滅']],170:[[0,'消滅']],127:[[0,'消滅']],291:[[0,'消滅'],[1,'消滅']],298:[[0,'消去'],[1,'消去']],
   192:[[1,'書換・条件付']],221:[[1,'交換・条件付']],366:[[1,'消去']],
   ...Object.fromEntries([386,33,232,148,260,31,173,271].map(id=>[id,[[0,'阻止']]]))};
  const targets=Array.from({length:6},()=>[]);
  x.deck.forEach((id,i)=>{for(const [offset,action] of sources[id]||[])if(i+offset<6)targets[i+offset].push((i+1)+'T '+P.name(id)+'（'+action+'）')});
  return targets;
 }
 function explainSlots(parent,p,x,n){
  const overlap=interrupts(x),warn=overlap.some(a=>a.length>1);
  const d=details(parent,'各札の役割と、外した場合の比較'+(warn?'　／ 妨害の重複あり':''));
  el(d,'p','各札を1枚だけ外し、同じ相手・先攻順・乱数で比較します。単独での効果と組み合わせによる効果を含みます。','hint');
  for(const e of x.effects){
   const id=x.deck[e.t],r=P.byId.get(id),box=el(d,'div',undefined,'entry');
   el(box,'b',(e.t+1)+'T　'+r.name+'　'+r.dp);
   const tier={verified:'実戦規則を一部確認',provisional:'実戦からの暫定モデル',partial:'部分実装',legacy:'旧試作モデル',description:'図鑑記述モデル'};
   el(box,'p',r.ability,'exinfo gap');
   el(box,'p',tier[r.status]+(r.note?'　'+r.note:''),'hint');
   if(e.over)el(box,'p','この札を外すと上限を'+e.over+' DP超えるため比較できません。','warn');
   else{
    const msg='外すと勝ちを失う '+count(e.lost)+'件 ／ 勝ちに変わる '+count(e.gain)+'件';
    el(box,'p',msg,'gap lbl');
    el(box,'p','採用で勝利が早まる '+count(e.faster)+'件、敗戦が引き分けになる '+count(e.save)+'件、比較不能 '+count(e.unknown)+'件。','hint');
    if(e.changed!==-1){const sc=P.scenario(p,e.changed);el(box,'p','勝ちを失う例　'+sc.fixture.label+' ／ '+P.orderLabel(sc.mask),'hint')}
   }
  }
  if(overlap.some(a=>a.length)){
   el(d,'h3','妨害の対象ターン','mt');
   overlap.forEach((a,t)=>{if(a.length)el(d,'p','敵'+(t+1)+'T　'+a.join(' ＋ ')+(a.length>1?'　対象重複':''),a.length>1?'warning gap':'exinfo gap')});
   el(d,'p','主な妨害の初期配置を表示。すでに通った効果は取り消せません。重複時は保険や別の効果が有効か、抜き差しとログで確認してください。','hint');
  }
 }
 function example(p,x,index){
  const sc=P.scenario(p,index),b=P.replay(p,x.deck,index),t=b.turns.at(-1);
  if(b.error)return sc.fixture.label+'　'+b.error;
  const before=b.turns.at(-2)?.fighters||{player:b.fighters.player.initial,enemy:b.fighters.enemy.initial};
  const hp=['player','enemy'].map(id=>E.fstr(before[id].hp)+'→'+E.fstr(t.fighters[id].hp)).join(' ／ ');
  const last=t.events.findIndex(e=>e.type==='result');
  const hit=t.events.slice(0,last<0?undefined:last).reverse().find(e=>['attack','sustain','devil','effect'].includes(e.type)&&!e.text.includes('計算モデルを適用'));
  const side=b.outcome==='winner:player'?'enemy':'player';
  const absent=t.table[side][t.turn-1];
  const notFired=absent&&!t.fired[side].includes(absent);
  const block=b.events.find(e=>e.type==='block'&&e.text.includes(b.fighters[side].name));
  const clue=notFired?'　'+E.D[absent].name+'はこのターン未発動。':block?'　'+block.text:'';
  return sc.fixture.label+' ／ 入力順 '+P.orderLabel(sc.mask)+' ／ '+t.turn+'T決着。'+
    'このターンの体力（自分 ／ 相手） '+hp+'。'+(hit?' 直前の記録　'+hit.text:'')+clue;
 }
 function logs(parent,p,x){
  const d=details(parent,'対戦ログを再生・戦闘設定をコピー');
  let built=false;
  d.ontoggle=()=>{
   if(built||!d.open)return;built=true;
   const grid=el(d,'div',undefined,'pair');
   const enemy=el(el(grid,'label','相手の条件'),'select'),outcome=el(el(grid,'label','表示する結果'),'select');
   p.fixtures.forEach((f,i)=>option(enemy,(i+1)+'. '+f.label,i));
   ['すべて','勝ち','引き分け','負け','判定不能'].forEach((t,i)=>option(outcome,t,i-1));
   const trial=el(el(d,'label','先攻順・乱数・決着','mt'),'select');
   const output=el(d,'div',undefined,'mt');
   function show(){
    output.replaceChildren();
    if(!trial.options.length){el(output,'p','この条件の試合はありません。','hint');return}
    const i=Number(trial.value),conf=P.config(p,x.deck,i),b=P.replay(p,x.deck,i);
    const info=el(output,'div',undefined,'note');
    el(info,'strong',displayDeck(p.fixtures[Number(enemy.value)].deck));
    el(info,'p',statText(conf.enemy));
    el(info,'p','実際の先攻　'+b.turns.map(t=>t.turn+'T'+(t.first==='player'?'自':'敵')).join(' → '));
    const toolbar=el(output,'div',undefined,'bar gap');
    textCopy(toolbar,'仮想戦闘用のJSONをコピー',JSON.stringify(conf,null,2));
    el(toolbar,'small','仮想戦闘の「テーブル・設定の保存と読み込み」で再現できます。');
    if(b.error)el(output,'p',b.error,'warning gap');
    if(b.warnings.length){
     const w=details(output,'計算上の注意　'+b.warnings.length+'件');
     b.warnings.forEach(s=>el(w,'p',s,'hint'));
    }
    const log=el(output,'div',undefined,'log');
    for(const t of b.turns){
     for(const e of t.events)el(log,'p',e.text,e.type);
     el(log,'p','終了時の体力　自分 '+E.fstr(t.fighters.player.hp)+' ／ 相手 '+E.fstr(t.fighters.enemy.hp),'muted');
    }
   }
   function refresh(){
    trial.replaceChildren();
    const size=P.groupSize(p),start=Number(enemy.value)*size;
    for(let i=start;i<start+size;i++){
     const code=x.vector[i],s=P.scenario(p,i);
     if(+outcome.value>=0&&P.mark(code)!==+outcome.value)continue;
     option(trial,markText(code)+'　'+P.orderLabel(s.mask)+'　乱数'+(p.seeds.indexOf(s.seed)+1)+(p.targets.length>1?'　参照'+s.target+'T':''),i);
    }
    show();
   }
   enemy.onchange=outcome.onchange=refresh;trial.onchange=show;refresh();
  };
 }
 const emptyNote='全6枠空きは同じ条件での比較用です。ゲーム内で設定できるか未確認のため、提案や共通の敗戦数には含めません。';
 function showEmpty(card,counts,top){
  const delta=top?counts[0]-top.counts[0]:0;
  el(card,'p','参考・全6枠空き　'+counts.map((v,i)=>['勝ち','引分','負け','判定不能'][i]+' '+count(v)).join(' ／ ')+
   (delta>0?'。首位案より '+count(delta)+' 勝多い結果です。':''),delta>0?'warning gap':'hint gap');
 }
 function render(p,a){
  const root=$('result'),n=a.n,group=P.groupSize(p),top=a.picks[0];
  const card=el(root,'section',undefined,'overview');
  const head=el(card,'div',undefined,'bar');
  el(head,'h2',allTitles[p.mode]+' の比較結果');
  el(head,'span',a.exhaustive?'全配置を比較':'探索した範囲での比較','pill');
  el(card,'p',(a.screened?count(a.screened)+'配置を予備比較し、':'')+count(a.checked)+'配置を各'+count(n)+'条件で検証。'+
   (a.picks.length===1?'1案を表示。':a.picks.length+'案すべてが負ける条件は'+count(a.commonLoss)+'件。'),'mt');
  el(card,'p',p.fixtures.length+'対面 × 先攻'+p.masks.length+'通り × 乱数'+p.seeds.length+'系列'+(p.targets.length>1?' × 参照先3通り':'')+'。同一結果の再利用を含みます。実戦での勝率を示す数値ではありません。','hint gap');
  showEmpty(card,a.emptyCounts,top);
  if(a.assumptions.length){
   const notes=details(card,'勝敗に影響しうる仮定　'+a.assumptions.length+'件','gap');
   notes.open=a.assumptions.length===1;
   el(notes,'p','全条件で検証した配置が対象です。提案に残らなかった配置も含みます。','hint');
   for(const note of a.assumptions)el(notes,'p',note,'warning gap');
  }
  const why=details(card,'探索の内訳と比較表','gap');
  el(why,'p',emptyNote,'hint');
  el(why,'p',objectives[p.goal]+'　同点では判定不能の少なさ、苦手対面・先後への強さ、勝利の早さ、少ない枠数・DPを順に比較。','hint');
  el(why,'p','使用できる手持ち '+p.inventory.ids.length+'体。'+(a.exhaustive?'推奨対象の全配置を検証。空き枠も考慮し、全枠空きは除外。':'差し替え '+a.refined+'案を含む予備比較。'+(a.rescues?'さらに、首位候補の敗戦を改善した '+a.rescues+'案を全条件で再検証。':'')+'未探索の配置により良い案が残る可能性があります。')+' 抜き差しを含む実行 '+count(a.runs)+'戦。','hint');
  if(a.picks.length>1){
   const body=table(el(why,'div',undefined,'scroll'),['対面の勝ち数',...a.picks.map((x,i)=>'案'+(i+1))]);
   p.fixtures.forEach((f,i)=>line(body,[f.label,...a.picks.map(x=>x.vector.subarray(i*group,(i+1)*group).filter(c=>P.mark(c)===0).length+' / '+group)]));
   el(why,'p','別案は新たに勝てる条件と初手の違いを優先。順位順ではありません。','hint gap');
  }
  if(a.commonLoss){
   const i=top.vector.findIndex((_,i)=>a.picks.every(x=>P.mark(x.vector[i])===2)),s=P.scenario(p,i);
   el(card,'p','共通の敗戦例　'+s.fixture.label+' ／ 入力順 '+P.orderLabel(s.mask),'gap');
  }
  if(!top.counts[0])el(root,'p','首位案に勝利はありません。以下は引き分けや敗戦を含む比較用です。','warning mt');
  p.notices.forEach(t=>el(root,'p',t,'warning gap'));
  for(const [i,x] of a.picks.entries()){
   const box=el(root,'article',undefined,i?'':'best'),title=el(box,'div',undefined,'bar');
   el(title,'h2',(i?'別案 '+(i+1):x.counts[0]?'提案 1　首位案':'比較案 1')+'　'+x.dp+' / '+p.dp+' DP');
   textCopy(title,'配置をコピー',displayDeck(x.deck));
   if(i){
    el(box,'p','首位案の負けを勝ちに変更 '+count(x.rescued)+'件 ／ 首位案の勝ちを失う '+count(x.forfeited)+'件。','gap lbl');
    el(box,'p','ここまでのどの案でも勝てなかった条件で、新たに '+count(x.newWins)+'勝。','hint');
    if(x.example>=0){
     const sc=P.scenario(p,x.example);
     el(box,'p',sc.fixture.label+' ／ '+P.orderLabel(sc.mask)+' ／ 乱数'+(p.seeds.indexOf(sc.seed)+1)+(p.targets.length>1?' ／ 参照'+sc.target+'T':'')+'　'+markText(top.vector[x.example])+' → '+markText(x.vector[x.example]),'hint');
    }
   }
   const slots=el(box,'div',undefined,'slots');
   x.deck.forEach((id,j)=>{
    const c=P.byId.get(id),s=el(slots,'div',undefined,'slot'+(c?'':' vacant'));
    el(s,'b',(j+1)+'T');el(s,'strong',P.name(id));
    if(c)el(s,'small',c.attr+'　'+c.dp);
   });
   const data=el(box,'div',undefined,'outcomes');
   el(data,'strong',percent(x.counts[0],n),'win');
   x.counts.forEach((v,j)=>el(data,'span',['勝ち','引分','負け','判定不能'][j]+' '+count(v),['win','even','lose','unknown'][j]));
   const track=el(box,'div',undefined,'track');
   for(const v of x.counts)el(track,'i').style.width=(v/n*100)+'%';
   const first=p.masks.filter(m=>!(m&1)).length*n/p.masks.length;
   el(box,'p','1T自先の勝ち '+(first?x.first+' / '+first:'対象外')+'　敵先の勝ち '+(n-first?x.second+' / '+(n-first):'対象外')+(x.counts[0]?'　平均勝利 '+(x.turnSum/x.counts[0]).toFixed(1)+'T':''),'hint gap');
   if(x.errors.length){
    const note=details(box,'判定不能の理由（勝ち数には含めません）');
    for(const err of x.errors)el(note,'p',err,'hint warn');
   }
   const ex=el(box,'div',undefined,'note gap');
   for(const m of [0,2]){
    const index=x.vector.findIndex(c=>P.mark(c)===m);if(index<0)continue;
    el(ex,'b',m?'負けた例':'勝った例',m?'lose':'win');el(ex,'p',example(p,x,index));
   }
   if(!ex.childElementCount)ex.remove();
   const more=el(box,'div',undefined,'more gap');
   explainSlots(more,p,x,n);breakdown(more,p,x);logs(more,p,x);
  }
  button(root,'条件に戻る',()=>$('form').scrollIntoView({block:'start'}),'mt');
 }
 showInventory();updateMode();
})();
