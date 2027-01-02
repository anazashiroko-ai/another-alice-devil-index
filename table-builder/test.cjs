'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const E=require('../battle-engine/src/kei_unified_engine_v0_4_8.js');
const P=require('./src/planner.js')(E,require('../dist/devils.json'),require('../dist/engine-status.json'));
const raw={
 owned:'ﾊﾟｲﾓﾝ/ﾌﾚｲﾔ',dp:6,player:{base:{attack:100,defense:1000,hp:2000,magic:500}},
 mode:'person',enemy:{name:'テスト',base:{attack:2000,defense:1000,hp:20000,magic:4000}},
 decks:'-',orders:64
};
const plan=(options={})=>P.prepare({...raw,...options});
const deck=P.parseDeck;
const fixture='40/287';
const count=f=>Object.values(f).reduce((n,x)=>n+x,0);
const blank=()=>Array(6).fill(0);
const large={base:{attack:2000,defense:3000,hp:50000,magic:3200}};
const wide={mode:'wide',orders:8,dp:14,owned:'7/40/287/143/3/64/127/386/73/141/244/53',player:{base:{attack:5000,defense:4000,hp:16000,magic:7200}}};

test('配布HTMLと組み込み元は一致する',()=>{
 assert.ok(fs.readFileSync(__dirname+'/index.html','utf8')===require('./build.cjs')());
});
test('図鑑の分類・実装照合・最短Tを全件検査し、使用可能な札を実際に配置する',()=>{
 assert.equal(P.rows.length,396);
 assert.equal(P.rows.filter(x=>!x.reason).length,387);
 assert.equal(P.rows.filter(x=>x.reason==='DP未記載').length,5);
 assert.equal(P.rows.filter(x=>x.reason==='戦闘モデルなし').length,4);
 assert.deepEqual(P.owned('ｱﾑﾄﾞｩｽｷｱｽ／ｱｸﾞﾗｲｱ/ﾍﾞﾘｱﾙ').ids,[37,53,127]);
 for(const [tag,ids] of [['ダメージ吸収',[93,102]],['ダメージ軽減',[211,212,251,320]],['ダメージ無効化',[257]]]){
  for(const id of ids){
   const tags=P.byId.get(id).tags;
   assert.ok(tags.includes(tag));assert.ok(!tags.includes('追加ダメージ'));
  }
 }
 const p=plan();
 for(const r of P.rows){
  if(r.reason)continue;
  const d=blank();d[r.min-1]=r.id;
  assert.equal(P.violation(d),'');
  assert.ok(P.replay(p,d,0).complete,r.name);
  if(r.min>1){d[r.min-1]=0;d[r.min-2]=r.id;assert.match(P.violation(d),/以降/)}
 }
});
test('半角カナ、丸印、全角スラッシュ、重複、図鑑ID、名称不一致、保留札を分ける',()=>{
 const x=P.owned('ﾊﾟｲﾓﾝ／ﾌﾚｲﾔ、パイモン, #53\nディアーナ／ｱｸﾞﾗｲｱ/383/347/未登録');
 assert.deepEqual(x.ids,[40,53,127,141,287]);assert.equal(x.duplicate,1);
 assert.equal(x.excluded.length,2);assert.deepEqual(x.missing,['未登録']);
 assert.throws(()=>plan({owned:'7/未登録'}),/図鑑にない/);
 assert.throws(()=>plan({owned:'383'}),/DP未記載/);
 assert.deepEqual(deck('－/ﾊﾟｲﾓﾝ//ﾌﾚｲﾔ／?'),[0,40,0,287,-1,0]);
});
test('所持一覧の技名に含まれる読点・カンマ・空白を分割せず、通常版と別衣装を区別',()=>{
 const text=[
  '--------------------------------------',
  'ガミジン:瞬間、訪れる破滅(2)[闇] ',
  '死:Dum spiro, spero.(2)[闇] ',
  'グシオン:麗しき灰燼の突風(4)[風]',
  '王の風・グシオン:清艶なる花弁の道(4)[風]',
  'ｱﾙﾐﾗｰｼﾞ：何も映さない鏡（－２）［土］',
  'レディ・アルミラージ:彼女だけが映る鏡(-3)[土]',
  'ﾌﾚｲﾔ／#2'
 ].join('\r\n\r\n');
 const x=P.owned(text);
 assert.equal(x.records,6);assert.equal(x.duplicate,1);assert.deepEqual(x.missing,[]);
 assert.deepEqual(x.ids,[2,7,81,282,287,329,372]);
 assert.deepEqual(P.owned(x.names.join('/')).ids,x.ids);
 assert.deepEqual(plan({owned:text}).inventory.ids,x.ids);
});
test('一覧のDPや属性で図鑑を上書きせず、未登録名・モデルなし・DP不明を保持',()=>{
 const x=P.owned('ウァサゴ:技名(99)[闇] /ヨハン:失われた心臓(1)[光]\n未登録:技、技(2)[光]\n383');
 assert.deepEqual(x.ids,[1]);assert.equal(P.cost(x.ids),1);assert.equal(P.byId.get(1).attr,'土');
 assert.deepEqual(x.missing,['未登録']);assert.equal(x.excluded.length,2);
 const y=P.owned(x.names.join('/'));assert.deepEqual(y.excluded,x.excluded);assert.deepEqual(y.missing,x.missing);
});
test('長い所持一覧から抽出した結果は図鑑IDで指定した場合と一致する',()=>{
 const pasted=P.rows.map(r=>r.name.replace(/^[○◎]/,'')+':技、A / B, C('+ (r.cost??1) +')['+r.attr+'] ').join('\n\n');
 const x=P.owned(pasted),y=P.owned(P.rows.map(r=>r.id).join('/'));
 assert.equal(x.records,P.rows.length);assert.deepEqual(x.missing,[]);assert.equal(x.duplicate,0);
 assert.deepEqual(x.ids,y.ids);assert.deepEqual(x.excluded,y.excluded);assert.deepEqual(x.names,y.names);
});
test('素値と補正を双方で保存し、能力用アシストの未指定・0・上書きを区別',()=>{
 const p=plan({player:{...raw.player,assist:{attack:0,hp:100},equipment:{attack:20,hp:-10}},
  enemy:{...raw.enemy,assist:{attack:11,defense:0,hp:5,magic:0},equipment:{defense:3},extra:{assistCount:5}}});
 const c=P.config(p,deck(fixture),0),b=E.createBattle(c);
 assert.equal(b.fighters.player.initial.hp,2090);assert.equal(b.fighters.player.initial.attack,120);
 assert.equal(b.fighters.player.base.hp,2000);assert.equal(b.fighters.enemy.initial.defense,1003);
 assert.equal(c.external.player.assistTotal,undefined);assert.equal(c.external.player.assist_attack,0);
 assert.equal(c.external.player.assist_defense,undefined);assert.equal(c.external.enemy.assistTotal,16);
 assert.equal(c.external.enemy.assistCount,5);
 const q=plan({player:{...raw.player,extra:{assistTotal:0}}});assert.equal(q.fixtures[0].external.player.assistTotal,0);
 for(const bad of [{dp:''},{player:{}},{enemy:{}},{dp:-1},{player:{base:{...raw.player.base,hp:0}}}])assert.throws(()=>plan(bad));
});
test('所持・重複・同時禁止・属性・ターン・負DPをチェック',()=>{
 assert.match(P.violation(deck('1'),5,new Set([3])),/未所持/);
 assert.match(P.violation(deck('1/1')),/重複/);
 assert.match(P.violation(deck('260/173')),/同時/);
 assert.match(P.violation(deck('221/40')),/闇属性/);
 assert.match(P.violation(deck('7/200')),/風属性/);
 assert.match(P.violation(deck('291')),/2T/);
 assert.match(P.violation(deck('-/-/213')),/4T/);
 assert.equal(P.violation(deck('7/372'),1),'');
 assert.throws(()=>plan({decks:'7',enemyDP:3}),/上限/);
 assert.throws(()=>plan({decks:'1/3/7/9/10/13/32'}),/7枠/);
 assert.throws(()=>plan({decks:'1\n'.repeat(13)}),/12行/);
 assert.throws(()=>plan({decks:'347'}),/モデルなし/);
});
test('仮想敵の5型と開始値、装備、アシスト、相手DPに応じた絞り込み',()=>{
 const p=plan({...wide,budget:31507,simAssist:907,equipPct:30});
 assert.equal(p.fixtures.length,20);assert.equal(new Set(p.fixtures.map(f=>f.kind)).size,5);
 for(const f of p.fixtures){
  const x=f.enemy;assert.equal(count(x.base)+count(x.equipment)+count(x.assist),31507);
  assert.equal(count(x.equipment),9452);assert.equal(count(x.assist),907);assert.equal(P.violation(f.deck),'');
 }
 const s=plan({mode:'style',types:['magic','hp'],enemyDP:12});
 assert.equal(s.fixtures.length,5);
 assert.ok(s.fixtures.every(f=>['魔力型','体力型'].includes(f.kind)&&P.cost(f.deck)<=12));
 assert.throws(()=>plan({mode:'style',types:[]}),/型/);
 assert.throws(()=>plan({mode:'wide',budget:200,simAssist:300}),/体力/);
});
test('指定表、未知枠の補完、重複除去、数値指定、個人の配置未指定を区別',()=>{
 const p=plan({mode:'tables',types:['attack','hp'],decks:'40/287\nﾊﾟｲﾓﾝ/ﾌﾚｲﾔ\n7/-/?'});
 assert.equal(p.fixtures.length,10);
 for(const f of p.fixtures.filter(f=>f.deck[0]===7)){assert.equal(f.deck[1],0);assert.ok(f.deck[2]);assert.equal(P.violation(f.deck),'')}
 const fixed=plan({mode:'tables',exact:true,decks:'7/?',enemyDP:1});
 assert.deepEqual(fixed.fixtures.map(x=>x.deck),[deck('7/372')]);
 assert.equal(plan({mode:'person',decks:''}).fixtures.length,12);
 assert.equal(plan({decks:'-'}).fixtures.length,1);
 assert.throws(()=>plan({mode:'tables',exact:true,decks:''}),/テーブル/);
});
test('全先攻順と指定順、乱数の第一抽選の層化',()=>{
 const p=plan({samples:8});
 assert.equal(new Set(p.masks).size,64);assert.equal(P.groupSize(p),512);
 assert.equal(P.orderLabel(plan({orders:'fixed',fixed:'自敵/自敵/自敵'}).masks[0]),'自敵自敵自敵');
 assert.throws(()=>plan({orders:'fixed',fixed:'自敵'}),/6文字/);
 assert.deepEqual(p.seeds.map(x=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>29}),[0,1,2,3,4,5,6,7]);
});
test('20系列の初回抽選でアムドゥスキアス75%とガミジン20%を再現',()=>{
 const p=plan({owned:'53/2',player:large,enemy:large,samples:20,orders:'fixed',fixed:'自敵自敵自敵'});
 assert.equal(P.groupSize(p),20);
 let magic=0;
 for(let i=0;i<20;i++){
  const b=E.createBattle(P.config(p,deck('53'),i));E.round(b);
  if(b.magicUntil===1)magic++;
 }
 assert.equal(magic,15);
 assert.deepEqual(P.evaluate(p,deck('-/-/2')).counts,[4,16,0,0]);
});
test('配置列挙を別の総当たりと照合。高コスト札の後の負DPを取りこぼさない',()=>{
 const p=plan({owned:'7/282/372/291',dp:1});
 const generate=(a=[],out=[])=>{
  if(a.length===6){if(a.some(Boolean)&&!P.violation(a,p.dp))out.push(a.join());return out}
  for(const id of [0,...p.inventory.ids])generate([...a,id],out);return out;
 };
 const all=P.candidates(p,10000);
 assert.deepEqual(all.map(x=>x.join()).sort(),generate().sort());
 assert.ok(all.some(d=>d[0]===7&&d[5]===372));
 const risky=P.candidates(plan({owned:'64/100',dp:20}),1000);
 assert.ok(risky.every(d=>!d.includes(64)||d.indexOf(100)<d.indexOf(64)));
});
test('11月の対照例を再現。相手の初手で配置を遅らせ、魔力過多では交換を外す',async()=>{
 const p=plan(),a=await P.search(p);
 assert.equal(a.exhaustive,true);assert.equal(a.checked,36);assert.equal(a.n,256);
 assert.deepEqual(a.picks[0].deck,deck(fixture));assert.deepEqual(a.picks[0].counts,[256,0,0,0]);
 assert.equal(a.picks[0].turnSum,512);assert.equal(a.picks[0].effects.length,2);
 assert.equal(a.picks[0].effects[0].lost,256);
 const blocked=plan({decks:'148'}),counter=await P.search(blocked);
 assert.deepEqual(P.evaluate(blocked,deck(fixture)).counts,[128,0,128,0]);
 assert.deepEqual(counter.picks[0].deck,deck('-/40/287'));assert.equal(counter.picks[0].counts[0],256);
 const magic=plan({enemy:{base:{...raw.enemy.base,magic:30000}}});
 assert.deepEqual(P.evaluate(magic,deck(fixture)).counts,[0,0,256,0]);
 const best=(await P.search(magic)).picks[0];assert.ok(!best.deck.includes(40));assert.equal(best.counts[0],256);
});
test('AA-AUD-001 ニンフの素最低×1.5は3000。先攻64通り×4系列で誤った初手勝利が残らない',async()=>{
 const base={attack:2000,defense:11750,hp:8500,magic:2750};
 const p=plan({owned:'ﾆﾝﾌ',dp:4,orders:64,samples:4,decks:'-',
  player:{base:{attack:1000,defense:5000,hp:1000,magic:1000}},enemy:{base,equipment:base}});
 const d=deck('152'),r=P.evaluate(p,d);
 assert.deepEqual(r.counts,[0,0,256,0]);
 assert.deepEqual(P.evaluate(p,blank()).counts,r.counts);
 for(let i=0;i<256;i++){
  const b=P.replay(p,d,i);
  assert.equal(b.turns[0].fighters.enemy.hp,13800);
  assert.equal(b.turns.length,2);
  assert.equal(b.outcome,'winner:enemy');
 }
 const results=await P.search(p);
 assert.equal(results.exhaustive,true);
 assert.deepEqual(results.picks[0].counts,r.counts);
});
test('AA-AUD-002 聖杯を抱くウェパル→フレイヤ：先攻ブエルの回復後に削って3T決着',()=>{
 const base={attack:1000,defense:5000,hp:10000,magic:1000};
 const p=plan({owned:'268/287',dp:7,orders:64,samples:4,decks:'-/6',
  player:{base},enemy:{base:{...base,magic:6000}}});
 const d=deck('-/268/287'),r=P.evaluate(p,d);
 assert.deepEqual(r.counts,[128,128,0,0]);
 assert.deepEqual(P.evaluate(p,deck('-/-/287')).counts,[0,256,0,0]);
 assert.deepEqual(P.evaluate(p,deck('-/268')).counts,[0,256,0,0]);
 for(let i=0;i<256;i++){
  const b=P.replay(p,d,i),t=b.turns[1],enemyFirst=t.first==='enemy';
  assert.equal(t.fighters.enemy.hp,enemyFirst?4799:10000);
  assert.equal(b.turns.length,enemyFirst?3:6);
  assert.equal(b.outcome,enemyFirst?'winner:player':'draw');
 }
});
test('勝ち数、敗戦回避、苦手対面の優先順位と判定不能の扱い',async()=>{
 const x={counts:[12,0,4,0],worst:2},y={counts:[10,5,1,0],worst:4};
 assert.ok(P.compare(x,y,'wins')<0);assert.ok(P.compare(x,y,'safety')>0);assert.ok(P.compare(x,y,'worst')>0);
 const p=plan({owned:'244',decks:'244',player:large,enemy:large});
 const a=P.evaluate(p,deck('244'));assert.deepEqual(a.counts,[0,0,0,256]);
 await assert.rejects(P.search(p),/判定不能/);
});
test('全候補の順位・採点・対面別再生が、戦闘器の独立実行と一致する',async()=>{
 const p=plan({orders:4,decks:'148\n7\n-',effort:'all'}),results=await P.search(p);
 const scored=P.candidates(p,100).map(d=>P.evaluate(p,d));
 assert.equal(scored.length,results.checked);
 for(const r of scored){
  assert.ok(P.compare(results.picks[0],r,p.goal)<=0);
  checkReplay(p,r);
 }
});
function checkReplay(p,r){
 const counts=[0,0,0,0];
 for(let i=0;i<r.vector.length;i++){
  const b=E.playAll(E.createBattle(P.config(p,r.deck,i)));
  const outcome=['winner:player','draw','winner:enemy','undetermined'].indexOf(b.outcome);
  assert.equal(r.vector[i],outcome*8+b.turns.at(-1).turn,'試行 '+i+' / '+r.deck);
  counts[outcome]++;
 }
 assert.deepEqual(r.counts,counts);
}
test('乱数、再発動、先攻予約、巻き戻り、ターン消化がある対面で省略計算を検証',()=>{
 const p=plan({owned:'53/213/285/295/271/2',decks:'-\n3/53/-/213',player:large,enemy:large,orders:8,samples:8});
 assert.deepEqual(p.targets,[1,2,3]);
 for(const text of ['53/-/2/213','271/295/-/285','3/53','-/-/2']){
  const d=deck(text);assert.equal(P.violation(d),'');checkReplay(p,P.evaluate(p,d));
 }
});
test('探索上限・中止・DP不足を明示し、全探索の指定を無断で簡易探索にしない',async()=>{
 await assert.rejects(P.search(plan({...wide,effort:'all'})),/全探索の上限/);
 await assert.rejects(P.search(plan({dp:0})),/手持ち/);
 await assert.rejects(P.search(plan(),()=>{},()=>true),/中止/);
});
test('大きい探索での再現性、合法性、別案の補完数、共通敗戦の集計',async()=>{
 const p=plan({...wide,effort:'quick'}),a=await P.search(p);
 assert.equal(a.exhaustive,false);assert.ok(a.screened>a.checked);assert.ok(a.picks.length>=2);
 assert.deepEqual(a.picks.map(x=>x.deck),(await P.search(p)).picks.map(x=>x.deck));
 const coverage=new Set(),top=a.picks[0];
 for(const x of a.picks){
  assert.equal(P.violation(x.deck,p.dp,new Set(p.inventory.ids)),'');
  assert.equal(count(x.counts),a.n);assert.equal(x.first+x.second,x.counts[0]);
  let gained=0,rescued=0,forfeited=0;
  for(const [i,v] of x.vector.entries()){
   if(P.mark(v)===0){
    if(!coverage.has(i))gained++;
    if(P.mark(top.vector[i])===2)rescued++;
    coverage.add(i);
   }else if(P.mark(top.vector[i])===0)forfeited++;
  }
  if(x!==top){assert.equal(x.newWins,gained);assert.equal(x.rescued,rescued);assert.equal(x.forfeited,forfeited)}
 }
 assert.equal(a.commonLoss,top.vector.filter((_,i)=>a.picks.every(x=>P.mark(x.vector[i])===2)).length);
});

const statusImport=require('./src/status.js');
test('単体HTMLの各スクリプトがブラウザ用の構文として有効',()=>{
 const {Script}=require('node:vm');
 const scripts=[...fs.readFileSync(__dirname+'/index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.ok(scripts.some(m=>m[1].includes('function setupStatus(')));
 for(const [,js] of scripts)new Script(js);
});
test('レベルから上限DPを計算。通常区間とLv261以降の例外を全レベルで照合',()=>{
 const starts=[1,21,41,61,81,101,121,141,161,181,201,221,241,261,291,300];
 for(let lv=1;lv<=300;lv++){
  assert.equal(statusImport.dpForLevel(String(lv)),4+starts.filter(n=>n<=lv).length,'Lv'+lv);
 }
 for(const v of ['',0,-1,2.1,'abc',301])assert.equal(statusImport.dpForLevel(v),null);
});
test('ステータスの貼り付けはLvUPと行動力を無視し、素・装備等・アシストを分離',()=>{
 const input='Ｌｖ２４１：称号\r\n(LvUPまで…98765ex)\r\n■…ｱｼｽﾄﾊﾟﾗﾒｰﾀ\r\n攻撃力:800\n守備力：１，２００＋３００\n体力\u00a0\u00a0:12000+4300+17+111\n魔力  :9400 + 1800 + 52\n行動力:100/200';
 const x=statusImport.parseText(input);
 assert.equal(x.level,241);
 assert.deepEqual(x.rows.map(statusImport.totals),[
  {base:800,equipment:0,assist:0,total:800},
  {base:1200,equipment:300,assist:0,total:1500},
  {base:12000,equipment:4411,assist:17,total:16428},
  {base:9400,equipment:1800,assist:52,total:11252}
 ]);
 assert(x.rows.flatMap(r=>r.terms).every(t=>t.guessed));
 x.rows[1].terms[0].kind='cyan';
 assert.deepEqual(statusImport.totals(x.rows[1]),{base:1200,equipment:0,assist:300,total:1500});
});
test('補正の色を優先し、省略された種類があっても並び順に依存しない',()=>{
 const row=statusImport.parseRow('7000+70+18+410',['yellow','cyan','green']);
 assert(row.terms.every(t=>!t.guessed));
 assert.deepEqual(statusImport.totals(row),{base:7000,equipment:410,assist:88,total:7498});
 const all=statusImport.parseRow('850+250+40+15+110',['red','yellow','cyan','green']);
 assert.deepEqual(statusImport.totals(all),{base:850,equipment:360,assist:55,total:1265});
});
test('レベル省略は未指定を返す。欠落・複数人・壊れた加算を拒否',()=>{
 const rows='攻撃力:100\n守備力:200\n体力:300\n魔力:400';
 assert.equal(statusImport.parseText(rows).level,null);
 for(const bad of [rows.slice(0,-6),rows+'\n'+rows,'Lv30\nLv40\n'+rows,rows+'+',rows+'++2',rows+'+10pt',rows+'+12,34']){
  assert.throws(()=>statusImport.parseText(bad));
 }
});

test('敵アナザー形式の項目と数値が別行でも緑補正は全額装備。アシストは未指定',()=>{
 const input=['敵アナザー','全アナザー順位：40位','100戦88勝12敗','Lv282','称号',
  '攻撃力','１２，０００＋２０，０００','守備力','1500+8000','体　力','14900+5400','魔　力','106+320'];
 const result=statusImport.parseText(input.join('\r\n'));
 assert.equal(result.enemy,true);
 assert.equal(result.level,282);
 assert.equal(statusImport.dpForLevel(result.level),18);
 const rows=result.rows.map(statusImport.totals);
 assert.deepEqual(rows,[
  {base:12000,equipment:20000,assist:'',total:32000},
  {base:1500,equipment:8000,assist:'',total:9500},
  {base:14900,equipment:5400,assist:'',total:20300},
  {base:106,equipment:320,assist:'',total:426}
 ]);
 const column=key=>Object.fromEntries(P.stats.map((s,i)=>[s,rows[i][key]]));
 const enemy={base:column('base'),equipment:column('equipment'),assist:column('assist'),extra:{level:result.level}};
 const cfg=P.config(plan({enemy}),deck('40'),0);
 assert.equal(cfg.external.enemy.level,282);
 assert.equal(cfg.external.enemy.assistTotal,undefined);
 assert.equal(cfg.external.enemy.assist_attack,undefined);
 const f=E.createBattle(cfg).fighters.enemy;
 assert.deepEqual(f.activeEquipment,enemy.equipment);
 assert.equal(f.initial.attack,32000);
 enemy.assist.attack=75;
 const edited=E.createBattle(P.config(plan({enemy}),deck('40'),0)).fighters.enemy;
 assert.equal(edited.activeEquipment.attack,20000);
 assert.equal(edited.initial.attack,32075);
});
test('敵アナザーの同一行・タブ・空行・補正なしと負補正に対応、不完全な一覧は拒否',()=>{
 const text='攻撃力\t7000+1200\n守備力 1499\n体　力\n\n4,000 + 800\n魔 力\t500−100';
 const r=statusImport.parseText(text);
 assert.equal(r.level,null);
 assert.deepEqual(r.rows.map(x=>x.equipment),[1200,0,800,-100]);
 for(const bad of [text+'+5',text+'\n攻撃力\n900',text.replace('1499',''),text.replace('守備力','守備力:')]){
  assert.throws(()=>statusImport.parseText(bad));
 }
});

const auditStats=hp=>({base:{attack:1000,defense:5000,hp,magic:1000}});
const auditFixed={orders:'fixed',fixed:'自自自自自自',samples:4,effort:'all',dp:3};
test('AA-AUD-003 攻撃装備による勝敗境界は通常コッペリアで4敗、人形を作る版で4勝',()=>{
 const player={...auditStats(100),equipment:{attack:2000,defense:2500},extra:{dollLatest:true}};
 for(const owned of ['321','395']){
  const p=plan({...auditFixed,owned,player,enemy:auditStats(1000)});
  assert.deepEqual(P.evaluate(p,deck(owned)).counts,owned==='321'?[0,0,4,0]:[4,0,0,0]);
  assert.deepEqual(P.evaluate(p,blank()).counts,[0,0,4,0]);
  const b=P.replay(p,deck(owned),0);
  assert.equal(b.fighters.enemy.current.hp,owned==='321'?395:-414);
 }
});
test('押し付けで架空の勝ちを計上しない。負DPは編成側で有効',()=>{
 for(const [id,dp] of [[282,2],[372,1]]){
  const owned='221/'+id,d=deck(owned);
  const p=plan({...auditFixed,owned,dp,orders:64,player:auditStats(5000),enemy:auditStats(5000)});
  assert.equal(P.cost(d),dp);
  assert.equal(P.violation(d,dp),'');
  assert.deepEqual(P.evaluate(p,d).counts,[0,256,0,0]);
  const b=P.replay(p,d,0);
  assert.equal(b.fighters.enemy.current.hp,3995);
  assert.equal(b.turns[1].fired.enemy.length,0);
 }
});
test('AA-AUD-005 全枠空きは同じ条件で比較し、提案・共通敗戦・配置数には含めない',async()=>{
 const p=plan({...auditFixed,owned:'78',player:auditStats(2000),enemy:auditStats(1206)});
 const a=await P.search(p);
 assert.equal(a.checked,6);
 assert.deepEqual(a.emptyCounts,[4,0,0,0]);
 assert.deepEqual(a.picks[0].counts,[0,4,0,0]);
 assert(a.picks.every(r=>r.slots>0));
 const weak=await P.search(plan({...auditFixed,owned:'395',player:{...auditStats(100),equipment:{attack:2000},extra:{dollLatest:true}},enemy:auditStats(1000)}));
 assert.deepEqual(weak.emptyCounts,[0,0,4,0]);
 assert.deepEqual(weak.picks[0].counts,[4,0,0,0]);
 const zero=await P.search(plan({...auditFixed,dp:0,owned:'282',player:auditStats(5000),enemy:auditStats(5000)}));
 assert.deepEqual(zero.emptyCounts,[0,4,0,0]);
 assert(zero.picks.every(r=>r.slots>0));
 const unknown=await P.search(plan({...auditFixed,owned:'31',dp:2,player:auditStats(5000),enemy:auditStats(5000),decks:'321'}));
 assert.deepEqual(unknown.emptyCounts,[0,0,0,4]);
 assert(unknown.picks[0].counts[3]===0);
});

test('AA-AUD-005 候補なし・全候補判定不能でも、全空を提案と切り離して集計する',async()=>{
 for(const [owned,dp,decks,reason,expected] of [
  ['78',0,'-',/手持ち/,[4,0,0,0]],
  ['321',3,'-',/player.dollLatest/,[4,0,0,0]],
  ['78',0,'321',/手持ち/,[0,0,0,4]]
 ]){
  const p=plan({...auditFixed,owned,dp,decks,player:auditStats(2000),enemy:auditStats(1206)});
  await assert.rejects(P.search(p),error=>{
   assert.match(error.message,reason);
   assert.deepEqual(error.emptyCounts,expected);
   assert.equal(error.emptyErrors.length,expected[3]?1:0);
   if(expected[3])assert.match(error.emptyErrors[0],/enemy.dollLatest/);
   assert.equal(error.picks,undefined);
   return true;
  });
 }
});
test('12月30・31日監査：固定配置の評価・再生と探索の首位勝数を照合する',async()=>{
 for(const [id,dp,placement,decks,hp,ehp,magic,counts,turn,php,endHP] of [
  [249,3,'-/249','200',5000,1000,1000,[4,0,0,0],5,4196,-5],
  [257,3,'257','-',100,2000,1000,[4,0,0,0],5,100,-15],
  [194,5,'194','-',100,400,3000,[0,0,4,0],1,-101,197],
  [89,5,'-/89','60',400,1000,1000,[4,0,0,0],6,199,-110]
 ]){
  const player=auditStats(hp),enemy=auditStats(ehp);
  player.base.magic=enemy.base.magic=magic;
  const p=plan({...auditFixed,owned:String(id),dp,player,enemy,decks});
  assert.deepEqual(P.evaluate(p,deck(placement)).counts,counts);
  const b=P.replay(p,deck(placement),0);
  assert.deepEqual([b.turn,b.fighters.player.current.hp,b.fighters.enemy.current.hp],[turn,php,endHP]);
  const a=await P.search(p);
  assert.equal(a.picks[0].counts[0],counts[0]);
  assert.deepEqual(a.emptyCounts,[0,0,4,0]);
 }
});
test('AA-AUD-011 敵6Tだけに2DPの札がある場合、5Tのデコラは現行仮定で20引分',()=>{
 const p=plan({...auditFixed,owned:'199',decks:'-/-/-/-/-/31',player:auditStats(2000),enemy:auditStats(1200),samples:20});
 const d=deck('-/-/-/-/199');
 assert.deepEqual(P.evaluate(p,d).counts,[0,20,0,0]);
 assert(P.replay(p,d,0).warnings.some(s=>s.includes('総DP')));
});

test('終了時の競合で評価が変わりうる場合は、選外も含めて仮定を一度だけ通知する',async()=>{
 const player=auditStats(700),enemy=auditStats(1200);
 player.base.magic=500;enemy.base.attack=500;
 const p=plan({...auditFixed,owned:'313',dp:5,player,enemy,decks:'107'});
 const a=await P.search(p);
 assert.deepEqual(a.picks[0].counts,[0,0,4,0]);
 assert.equal(a.checked,5);assert.equal(a.assumptions.length,1);
 assert.match(a.assumptions[0],/継続ダメージごと/);
 assert.deepEqual(P.evaluate(p,deck('-/-/313')).assumptions,[]);
});

test('AA-AUD-012〜017：修正後の固定配置評価・再現、勝敗境界',()=>{
 for(const [id,slot,decks,hp,ehp,magic,counts,php,endHP] of [
 [58,'58','3',201,280,1000,[0,0,4,0],-9,49],
 [182,'182','-',100,400,1000,[0,0,4,0],-101,199],
 [166,'166','-/287',1000,1000,1001,[4,0,0,0],196,-5],
 [208,'208','-/34',100,400,1000,[4,0,0,0],100,-22],
 [238,'238','-',201,400,1000,[4,0,0,0],201,-129],
 [195,'-/195','-',402,600,1000,[4,0,0,0],201,-4]
 ]){
  const player=auditStats(hp),enemy=auditStats(ehp);player.base.magic=magic;
  const p=plan({...auditFixed,owned:String(id),dp:P.byId.get(id).cost,player,enemy,decks});
  const d=deck(slot);
  assert.deepEqual(P.evaluate(p,d).counts,counts);
  const b=P.replay(p,d,0);
  assert.deepEqual([b.fighters.player.current.hp,b.fighters.enemy.current.hp],[php,endHP]);
 }
});
