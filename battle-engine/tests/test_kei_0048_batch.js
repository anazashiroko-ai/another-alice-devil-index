const assert=require('node:assert/strict');
const E=require('../src/kei_unified_engine_v0_4_8.js');
const blank=()=>Array(6).fill(null);
const external={initiator:'player',
 player:{rank:6665,wikkaRank:6665,startHour:8,assistCount:50,assistTotal:1000,assistAttack:400,level:20,gender:'female',gold:1000,wins:100,harmonics:300,preferredAssistStat:'defense',dollLatest:false,maxFloor:30,assist_attack:30,assist_defense:50,assist_hp:60,assist_magic:70},
 enemy:{rank:250,wikkaRank:250,startHour:9,assistCount:45,assistTotal:900,assistAttack:300,level:10,gender:'male',gold:900,wins:50,harmonics:200,preferredAssistStat:'attack',dollLatest:true,maxFloor:20,assist_attack:20,assist_defense:30,assist_hp:50,assist_magic:25}};
function config(playerDeck=blank(),enemyDeck=blank(),extra={}){
 return {mode:'full',damageMode:'estimate',randomSeed:12345,orders:Array(6).fill('player'),external,
 player:{base:{attack:1000,defense:5000,hp:1e10,magic:1000}},
 enemy:{base:{attack:1100,defense:4700,hp:1e10-1000,magic:1100}},
 playerDeck,enemyDeck,...extra};
}
function battle(key,turn=1,enemyFirst='vasago'){
 const p=blank(),e=blank();if(turn>1)p[0]='marbas';p[turn-1]=key;e[0]=enemyFirst;
 const b=E.createBattle(config(p,e));
 for(let i=0;i<turn;i++){if(b.complete)break;E.round(b);}
 return b;
}
let tests=0;
function check(name,fn){fn();tests++;console.log('PASS',name);}
const partial=E.SOURCE_RULES.filter(x=>x.coverage==='partial');
check('004.8部分モデル252体、既存記述モデル97件（重複なし）',()=>{
 assert.equal(partial.length,252);
 assert.equal(new Set(partial.map(x=>x.name)).size,252);
 assert.equal(E.SOURCE_RULES.length,349);
});
check('アラストルが主効果の部分モデルとして登録された',()=>{
 assert.ok(E.D.catalog_94?.model,'#94');
 assert.equal(E.D.catalog_94.tier,'description-partial');
});
for(const r of partial)check('004.8 '+r.id+' '+r.name,()=>{
 const b=battle(r.key,r.minTurn||1);
 assert.equal(b.error,null,r.name+' '+b.error);
 assert.ok(b.events.some(e=>e.type==='devil'&&e.key===r.key),r.name+' activation missing');
 assert.ok(b.warnings.some(x=>x.includes('主効果のみの部分モデル')),r.name+' incomplete-label missing');
});
check('グシオン：攻撃4倍・敵守備40%減を当ターン解除、回避だけ適用',()=>{
 const p=blank(),e=blank();p[0]='catalog_7';e[0]='vasago';
 const b=E.createBattle(config(p,e));
 const atk=b.fighters.player.current.attack,def=b.fighters.enemy.current.defense;
 E.round(b);
 assert.equal(b.fighters.player.current.attack,atk);
 assert.equal(b.fighters.enemy.current.defense,def);
 assert.ok(b.turns[0].events.some(x=>x.text.includes('回避した')));
});
check('ベレト／ソフィア：自分以外の当ターン守備変更を解除',()=>{
 for(const id of [9,334]){
  const p=blank(),e=blank();p[0]='catalog_'+id;e[0]='vasago';const b=E.createBattle(config(p,e)),v=b.fighters.enemy.current.defense;
  E.round(b);assert.equal(b.fighters.enemy.current.defense,v);
 }
});
check('ロル・ナイトメア：マイナス参照を符号反転し敵デバフがバフになる',()=>{
 const p=blank(),e=blank();p[1]='catalog_161';e[0]='vasago';
 const b=E.createBattle(config(p,e));E.round(b);
 const targetBefore=b.fighters.enemy.current.attack;
 b.fighters.player.current.attack=-1000;b.fighters.player.current.defense=-2000;b.fighters.player.current.magic=-3000;
 E.round(b);
 assert.equal(b.fighters.enemy.current.attack,targetBefore+1000);
});
check('ネメシス：6665位=1ダメージ、6666位以上=0ダメージ（順位番号）',()=>{
 const p=blank(),e=blank();p[0]='marbas';p[2]='catalog_258';e[0]='vasago';
 const a=E.createBattle(config(p,e));E.round(a);E.round(a);const before=a.fighters.enemy.current.hp;E.round(a);const after=a.fighters.enemy.current.hp;
 const q=JSON.parse(JSON.stringify(config(p,e)));q.external=structuredClone(external);q.external.player.rank=6667;
 const b=E.createBattle(q);E.round(b);E.round(b);E.round(b);
 assert.equal(before-after-(before-b.fighters.enemy.current.hp),1);
});
check('ジェントルマン：123456→456123、後半3札を削除しない',()=>{
 const p=blank(),e=['vasago','marbas','sitri','amon','paimon','shax'];p[0]='catalog_316';
 const b=E.createBattle(config(p,e));E.round(b);
 assert.deepEqual(b.tables.enemy,['amon','paimon','shax','vasago','marbas','sitri']);
});
check('ブエル：攻撃前と攻撃後の２段階で発動する',()=>{
 const p=blank(),e=blank();p[0]='catalog_6';e[0]='vasago';const b=E.createBattle(config(p,e));b.fighters.player.current.hp=100000;E.round(b);
 assert.equal(b.turns[0].fired.player.filter(k=>k==='catalog_6').length,2);
 assert.ok(b.fighters.enemy.current.hp<8e9,'自HP30%分が追加ダメージになっていない');
});
check('ルナ・スピアーナ：通常攻撃停止と終了時追撃',()=>{
 const p=blank();p[0]='catalog_294';const b=E.createBattle(config(p,blank()));E.round(b);
 assert.ok(b.turns[0].events.some(x=>x.text.includes('終了時追撃')));
 assert.equal(b.turns[0].fired.player.filter(k=>k==='catalog_294').length,2);
});
check('アロケル：開始・攻撃前・攻撃後の三段処理',()=>{
 const p=blank(),e=blank();p[0]='catalog_48';e[0]='sitri';const b=E.createBattle(config(p,e));const hp=b.fighters.enemy.current.hp;E.round(b);
 assert.equal(b.turns[0].fired.player.filter(k=>k==='catalog_48').length,3);
 assert.ok(b.fighters.enemy.current.hp<=hp-330);
});
check('ジャックフロスト：火属性相手に70%の追ダメージ',()=>{
 const p=blank(),e=blank();p[0]='catalog_151';e[0]='sitri';const b=E.createBattle(config(p,e));E.round(b);
 assert.ok(b.fighters.enemy.current.hp<5e9);
});
check('ドリドルム：相手攻撃を1残して自攻撃を当ターンのみ加算',()=>{
 const p=blank(),e=blank();p[0]='catalog_157';const b=E.createBattle(config(p,e));
 const before=b.fighters.player.current.attack;E.round(b);
 assert.equal(b.fighters.enemy.current.attack,1);
 assert.equal(b.fighters.player.current.attack,before);
});
check('ネモフィラ：次ターンの両札交換と当ターンの戦闘停止',()=>{
 const p=blank(),e=blank();p[0]='catalog_221';p[1]='marbas';e[1]='vasago';
 const b=E.createBattle(config(p,e));E.round(b);
 assert.equal(b.tables.player[1],'vasago');assert.equal(b.tables.enemy[1],'marbas');
 assert.ok(b.turns[0].endTurn);
});
check('マクスウェル：現在ターン以外の全スロットを交換',()=>{
 const p=blank(),e=blank();p[2]='catalog_306';p[3]='marbas';e[3]='vasago';
 const b=E.createBattle(config(p,e));E.round(b);E.round(b);E.round(b);
 assert.equal(b.tables.player[3],'vasago');assert.equal(b.tables.enemy[3],'marbas');
 assert.equal(b.tables.player[2],'catalog_306');
});
check('スプリガン：即死に至らないダメージは回復し守備を増加',()=>{
 const p=blank(),e=blank();p[0]='catalog_190';
 const a={attack:0,defense:4000,hp:1e9,magic:500},z={attack:100000,defense:4700,hp:1e10,magic:1100};
 const b=E.createBattle(config(p,e,{player:{base:a},enemy:{base:z}}));
 const oldHP=b.fighters.player.current.hp;E.round(b);
 assert.ok(!b.error);
 assert.equal(b.fighters.player.current.hp,oldHP);
 assert.ok(b.fighters.player.current.defense>4000);
});
check('◎死と再生：当ターンの敵デビルを奪い自身で発動',()=>{
 const p=blank(),e=blank();p[1]='catalog_83';e[1]='marbas';
 const b=E.createBattle(config(p,e));E.round(b);E.round(b);
 assert.equal(b.tables.enemy[1],null);
 assert.ok(b.turns[1].fired.player.includes('marbas'));
});
check('◎誕生と消滅：予約した次ターンの敵デビルを奪って発動',()=>{
 const p=blank(),e=blank();p[0]='catalog_215';e[1]='marbas';
 const b=E.createBattle(config(p,e));E.round(b);E.round(b);
 assert.equal(b.tables.enemy[1],null);
 assert.ok(b.turns[1].fired.player.includes('marbas'));
});
check('フェンリル：図鑑に記載された1～3匹の追撃では計算を継続',()=>{
 const p=blank(),e=blank();p[0]='catalog_309';
 const b=E.createBattle(config(p,e,{randomSeed:1}));E.round(b);
 assert.equal(b.error,null);assert.ok(b.turns[0].events.some(x=>x.text.includes('獣1匹')));
});
check('フェンリル：10匹の未知倍率を仮定せず計算停止',()=>{
 const p=blank(),e=blank();p[0]='catalog_309';
 const b=E.createBattle(config(p,e,{randomSeed:15872}));E.round(b);
 assert.ok(b.error&&b.error.includes('10匹'));
 assert.equal(b.outcome,'undetermined');
});
// 2026-11-14 なーなとの実戦ログ：敵1920ダメージ→被弾側アラストル+9600。
function alastorBattle(orders){
 const playerDeck=blank(),enemyDeck=blank();playerDeck[0]='catalog_94';
 return E.createBattle({
  mode:'full',damageMode:'observed',randomSeed:1,orders,
  player:{name:'シロコ',base:{attack:4171,defense:3050,hp:19887,magic:28634}},
  enemy:{name:'なーな',base:{attack:6275,defense:6730,hp:17823,magic:5960}},
  playerDeck,enemyDeck,
  observedHits:[
   {attacker:'enemy',attack:6275,defense:3050,damage:1920},
   {attacker:'player',attack:4171,defense:6730,damage:841},
   {attacker:'player',attack:13771,defense:6730,damage:2775}
  ]
 });
}
check('アラストル：受けた通常攻撃1920×5=9600が被弾直後に増える',()=>{
 const b=alastorBattle(Array(6).fill('enemy'));E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.attack,13771);
 assert.ok(b.turns[0].events.some(x=>x.type==='effect'&&x.text.includes('攻撃力+9,600')));
 assert.ok(b.turns[0].events.some(x=>x.type==='attack'&&x.text.includes('2,775')));
});
check('アラストル：発動できるのは当ターン、攻撃力9600加算は3Tまで持続',()=>{
 const b=alastorBattle(Array(6).fill('enemy'));E.round(b);E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.attack,13771);
 assert.equal(b.turns[1].events.filter(x=>x.type==='effect'&&x.text.includes('アラストル：')).length,0);
 assert.equal(b.turns[2].events.filter(x=>x.type==='effect'&&x.text.includes('アラストル：')).length,0);
});
check('アラストル：自身が先攻なら被弾前の通常攻撃には上昇が間に合わない',()=>{
 const b=alastorBattle(Array(6).fill('player'));E.round(b);
 assert.equal(b.error,null);
 const hits=b.turns[0].events.filter(x=>x.type==='attack');
 assert.ok(hits[0].text.includes('841'));
 assert.ok(hits[1].text.includes('1,920'));
 assert.equal(b.fighters.player.current.attack,13771);
 E.round(b);
 assert.ok(b.turns[1].events.some(x=>x.type==='attack'&&x.text.includes('2,775')));
});
// 2026-11-14 マリコのシュレディンガー実戦ログで確かめた3分岐。
check('シュレディンガー②：ネコなしで最低守備3050→6100',()=>{
 const p=blank();p[1]='catalog_131';
 const b=E.createBattle(config(p,blank(),{player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},enemy:{base:{attack:8180,defense:7974,hp:11200,magic:7980}}}));
 E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.defense,6100);
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー②')));
});
check('シュレディンガー①：先のターンに実体化済みのケット・シーも消滅させ、最高魔力28634→13410',()=>{
 const p=blank(),e=blank();p[1]='catalog_131';e[0]='catalog_123';
 const b=E.createBattle(config(p,e,{player:{base:{attack:4171,defense:3050,hp:100000,magic:28634}},enemy:{base:{attack:13410,defense:13410,hp:17654,magic:13130}}}));
 E.round(b);assert.equal(b.error,null);
 b.fighters.enemy.current.magic=28634;b.fighters.enemy.current.hp=16817;
 E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.fighters.enemy.current.magic,13410);
 assert.equal(b.tables.enemy[0],null);
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー①')));
});
check('シュレディンガー③：自分にシロネコがいたら自分の最高魔力28634→最低守備3050、シロネコ消滅',()=>{
 const p=blank();p[0]='catalog_70';p[1]='catalog_131';
 const b=E.createBattle(config(p,blank(),{player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},enemy:{base:{attack:8180,defense:7974,hp:11200,magic:7980}}}));
 E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.magic,3050);
 assert.equal(b.tables.player[0],null);
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー③')));
});
check('シュレディンガー：相手猫札消滅後、死と再生で奪って再発動すると猫なし②に変わる',()=>{
 const p=blank(),e=blank();p[0]='catalog_70';p[1]='catalog_83';e[1]='catalog_131';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('enemy'),player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},enemy:{base:{attack:620,defense:4730,hp:10247,magic:5960}}}));
 E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.tables.player[0],null);
 assert.equal(b.tables.enemy[1],null);
 assert.equal(b.fighters.player.current.magic,3050);
 assert.equal(b.fighters.player.current.defense,6100);
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー①')));
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー②')));
});
check('シュレディンガー③：死と再生で2T奪取しても5T未発動クロネコを検出・消滅させる',()=>{
 const p=blank(),e=blank();p[1]='catalog_83';p[4]='catalog_69';e[1]='catalog_131';
 const b=E.createBattle(config(p,e,{
  orders:Array(6).fill('player'),
  player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},
  enemy:{base:{attack:620,defense:4730,hp:10247,magic:5960}}
 }));
 E.round(b);
 assert.equal(b.tables.player[4],'catalog_69','2T前の未来5T枠にはクロネコが残る');
 E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.tables.player[4],null,'2Tの奪取されたシュレディンガーで5Tクロネコが消滅する');
 assert.equal(b.tables.enemy[1],null,'相手シュレディンガーは奪取済み');
 assert.equal(b.fighters.player.current.magic,3050,'自分の最高魔力が最低守備3050へ変わる');
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー③')));
 assert.ok(b.turns[1].fired.player.includes('catalog_131'),'奪ったシュレディンガーを2Tに発動');
});

/* 2026-11-14 マリコの実機ネコ判定：名称からの推測ではなく明示的な分類。 */
const confirmedCats=[['シロネコ','catalog_70'],['クロネコ','catalog_69'],['チェシャ猫','catalog_111'],['ケット・シー','catalog_123'],['マニ・エリ','catalog_214'],['バステト','catalog_230']];
const confirmedNonCats=[['フレイヤ','freya'],['ゴリラを連れたケット・シー','catalog_289'],['握手を求めるチェシャ猫','catalog_379']];
function catClassBattle(enemy5,own5=null,enemy4=null){
 const p=blank(),e=blank();
 p[1]='catalog_131';p[4]=own5;e[3]=enemy4;e[4]=enemy5;
 return E.createBattle(config(p,e,{
  player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},
  enemy:{base:{attack:2000,defense:4700,hp:40000,magic:50000}}
 }));
}
for(const [name,key] of confirmedCats)check('シュレディンガー・ネコ判定：'+name+'は5T未発動でも①の対象',()=>{
 const b=catClassBattle(key);E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.tables.enemy[4],null,name+'はシュレディンガーで消滅');
 assert.equal(b.fighters.enemy.current.magic,2000,'最高魔力50000→最低攻撃2000');
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー①')));
});
for(const [name,key] of confirmedNonCats)check('シュレディンガー・非ネコ判定：'+name+'は消滅せず②になる',()=>{
 const b=catClassBattle(key);E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.tables.enemy[4],key,'非ネコ '+name+' を消滅させない');
 assert.equal(b.fighters.player.current.defense,6100,'ネコなし②で自身最低守備を倍化');
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー②')));
});
for(const [name,key] of confirmedCats.filter(x=>['マニ・エリ','バステト'].includes(x[0])))check('シュレディンガー③：自分の5T'+name+'をネコとして検出',()=>{
 const b=catClassBattle(null,key);E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.tables.player[4],null,'自分の猫デビル消滅');
 assert.equal(b.fighters.player.current.magic,3050,'最高魔力→最低守備');
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー③')));
});
check('シュレディンガー：ネコと名前だけ猫の派生が共存すると確定猫だけ消滅',()=>{
 const b=catClassBattle('catalog_289',null,'catalog_214');E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.tables.enemy[3],null,'マニ・エリは消滅');
 assert.equal(b.tables.enemy[4],'catalog_289','ゴリラを連れたケット・シーは残る');
 assert.ok(b.turns[1].events.some(x=>x.type==='effect'&&x.text.includes('シュレディンガー①')));
});


// 2026-11-14 モーラとヘル。原作ログで確認できた時間移動だけを検査する。
check('モーラ：2Tの双方の攻撃が済んだあと消化3Tへ、次に実行するのは4T',()=>{
 const p=blank(),e=blank();p[1]='catalog_295';p[3]='marbas';e[2]='eligos';
 const b=E.createBattle(config(p,e,{player:{base:{attack:1000,defense:5000,hp:1e10,magic:1000}},enemy:{base:{attack:1100,defense:4700,hp:1e10,magic:1100}}}));
 E.round(b);const firstHP=b.fighters.enemy.current.hp;
 E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.turn,3,'2Tが終了し消化ターン数が3に変化');
 assert.equal(b.turns[1].turn,2,'モーラ自身の発動は2T終了時');
 assert.equal(b.tables.player[1],null,'モーラの札は消滅');
 assert.ok(b.fighters.enemy.current.hp<firstHP,'2Tの通常攻撃が行われる');
 assert.ok(b.turns[1].events.some(x=>x.text.includes('モーラ：2Tの終了時')));
 E.round(b);
 assert.equal(b.turns[2].turn,4,'3Tは実行されない');
 assert.ok(b.turns[2].fired.player.includes('marbas'),'4Tのデビルが通常発動');
 assert.ok(!b.events.some(x=>x.type==='devil'&&x.key==='eligos'),'3Tの敵デビルは発動しない');
});
check('モーラ：双方のモーラ札を完全消滅させ、重複飛ばしをしない',()=>{
 const p=blank(),e=blank();p[1]='catalog_295';e[4]='catalog_295';
 const b=E.createBattle(config(p,e));E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.turn,3);
 assert.equal(b.tables.player[1],null);
 assert.equal(b.tables.enemy[4],null);
});
check('ヘル：4T開始で1Tへ戻り現在体力を保持、双方ヘルを消す',()=>{
 const p=blank(),e=blank();p[0]='marbas';p[3]='catalog_285';e[0]='sitri';e[5]='catalog_285';
 const b=E.createBattle(config(p,e));
 for(let i=0;i<3;i++)E.round(b);
 const hpBefore=b.fighters.player.current.hp;
 const fourth=E.round(b);
 assert.equal(b.error,null);
 assert.equal(b.turn,1);
 assert.equal(fourth.turn,1);
 assert.equal(b.tables.player[3],null);
 assert.equal(b.tables.enemy[5],null);
 assert.ok(b.fighters.player.current.hp<hpBefore,'再訪1Tの被弾は巻戻し前体力から引く');
 assert.ok(fourth.fired.player.includes('catalog_285'),'ヘルは4Tに実体化');
 assert.ok(!fourth.fired.player.includes('marbas'),'再訪1Tの開始時デビルは再発動しない');
 assert.ok(!fourth.fired.enemy.includes('sitri'),'相手の1T開始時デビルも再発動しない');
});
check('ヘル：再訪2Tと3Tは発動済みのエリゴスとマルバスを新たに発動',()=>{
 const p=blank(),e=blank();p[1]='marbas';p[3]='catalog_285';e[1]='eligos';e[2]='marbas';e[0]='sitri';
 const b=E.createBattle(config(p,e));
 for(let i=0;i<4;i++)E.round(b);
 assert.deepEqual(b.turns.map(x=>x.turn),[1,2,3,1]);
 const afterRewindAtk=b.fighters.enemy.current.attack;
 E.round(b);
 assert.equal(b.turns[4].turn,2);
 assert.ok(b.turns[4].fired.enemy.includes('eligos'));
 assert.ok(b.fighters.enemy.current.attack>afterRewindAtk,'元の攻撃値から再実体化分を加算');
 E.round(b);
 assert.equal(b.turns[5].turn,3);
 assert.ok(b.turns[5].fired.enemy.includes('marbas'));
});


function vdConfig(enemy,enemyCount,devil){
 const p=Array(6).fill(null),e=Array(6).fill(null);p[0]='catalog_319';e[0]=devil||null;
 return config(p,e,{orders:Array(6).fill(devil?'enemy':'player'),
  external:{initiator:'player',player:{assistCount:17},enemy:{assistCount:enemyCount}},
  player:{name:'シロコ',base:{attack:1001,defense:1050,hp:11200,magic:10200},
   assist:{attack:20,hp:270,magic:334},equipment:{attack:3150,defense:2000,hp:8417,magic:18100}},
  enemy});
}
check('ヴィドフニル：なーな1人→99%減と自17%（自己人数未確認）、サルガタナス模倣は元装備参照を変えない',()=>{
 const b=E.createBattle(vdConfig({name:'なーな',base:{attack:500,defense:580,hp:2330,magic:50},
  assist:{hp:17},equipment:{attack:120,defense:4150,hp:7900,magic:5910}},1,'sargatanas'));
 E.round(b);assert.equal(b.error,null);
 const v=b.events.find(x=>x.type==='effect'&&x.key==='catalog_319');assert.ok(v);
 assert.deepEqual(v.enemyEquipmentLoss,{attack:118,defense:4108,hp:7821,magic:5850});
 assert.deepEqual(v.selfEquipmentGain,{attack:535,defense:340,hp:1430,magic:3077});
 assert.equal(b.fighters.enemy.current.attack,3652);
 assert.equal(b.fighters.enemy.current.defense,2622);
 assert.equal(b.fighters.enemy.current.magic,18210);
 assert.equal(b.fighters.player.current.attack,4706);
 assert.equal(b.fighters.player.current.defense,3390);
 assert.equal(b.fighters.player.current.magic,31711);
});
check('ヴィドフニル：トモキ6人→94%減を元装備1500/3000/3200/16300へ適用',()=>{
 const b=E.createBattle(vdConfig({name:'トモキ・クラウン',base:{attack:100,defense:100,hp:14915,magic:100},
  assist:{hp:83},equipment:{attack:1500,defense:3000,hp:3200,magic:16300}},6));
 E.round(b);assert.equal(b.error,null);
 const v=b.events.find(x=>x.type==='effect'&&x.key==='catalog_319');assert.ok(v);
 assert.deepEqual(v.enemyEquipmentLoss,{attack:1410,defense:2820,hp:3008,magic:15322});
 assert.deepEqual(v.selfEquipmentGain,{attack:535,defense:340,hp:1430,magic:3077});
 assert.equal(b.fighters.enemy.current.attack,190);
 assert.equal(b.fighters.enemy.current.defense,280);
 assert.equal(b.fighters.enemy.current.magic,1078);
});
check('ヴィドフニル：アシスト人数未入力は値を捏造せず停止',()=>{
 const c=vdConfig({base:{attack:100,defense:100,hp:100000,magic:100},equipment:{attack:1000}},6);
 delete c.external.player.assistCount;
 const b=E.createBattle(c);E.round(b);
 assert.ok(b.error?.includes('外部入力が必要：player.assistCount'));
 assert.equal(b.outcome,'undetermined');
});

check('ヨハン系：編成候補は残すが能力未実装で安全停止する',()=>{
 for(const id of [347,354]){
  const key='catalog_'+id,p=blank();p[0]=key;
  assert.equal(E.D[key]?.model,false);
  assert.equal(E.D[key].phase,'start');
  const b=E.createBattle(config(p,blank()));E.round(b);
  assert.equal(b.outcome,'undetermined');
  assert.ok(b.error?.includes('能力未実装'));
  assert.ok(b.events.some(e=>e.type==='devil'&&e.key===key));
 }
});
check('白き守護者：追跡モードは攻撃禁止を実行しない',()=>{
 const p=blank();p[0]='catalog_354';
 const b=E.createBattle(config(p,blank(),{mode:'trace'}));
 E.round(b);E.round(b);
 assert.equal(b.error,null);
 assert.ok(b.events.some(e=>e.type==='caveat'&&e.text.includes('未計算')));
 assert.equal(b.turns[1].events.filter(e=>e.type==='attack'&&e.text.includes('通常攻撃枠')).length,2);
});


check('入れ子条件ルール：イボスの守備力条件が成立したら敵次ターンのデビルを阻止',()=>{
 const p=blank(),e=blank();p[0]='catalog_73';e[1]='marbas';
 const b=E.createBattle(config(p,e,{player:{base:{attack:100,defense:10000,hp:100000,magic:100}},
  enemy:{base:{attack:100,defense:1000,hp:100000,magic:100}}}));
 E.round(b);assert.equal(b.error,null);
 assert.ok(b.blockedDevils.enemy.has(2));
 E.round(b);assert.equal(b.error,null);
 assert.ok(!b.turns[1].fired.enemy.includes('marbas'));
});

check('2026-11-14新ログ：パイモン後のベルフェゴールは更新後魔力11307の40%=4522を守備に加算',()=>{
 const p=blank(),e=blank();p[0]='paimon';e[0]='belphegor';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('player'),
  player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},
  enemy:{base:{attack:10739,defense:12312,hp:11307,magic:1046}}}));
 E.round(b);assert.equal(b.error,null);
 assert.equal(b.fighters.enemy.current.magic,11307);
 assert.equal(b.fighters.enemy.current.defense,16834);
});
check('2026-11-14新ログ：終わりなき夜ロキの敵半減奪取は各能力で整数切捨て',()=>{
 const p=blank(),e=blank();p[0]='paimon';e[0]='catalog_346';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('player'),
  player:{base:{attack:4171,defense:3050,hp:19887,magic:28634}},
  enemy:{base:{attack:10570,defense:5960,hp:7233,magic:7361}}}));
 E.round(b);assert.equal(b.error,null);
 assert.equal(E.D.catalog_346.attr,'闇','Nodeとブラウザで同じ属性メタを読む');
 assert.equal(b.fighters.player.current.attack,2086);
 assert.equal(b.fighters.player.current.defense,1525);
 assert.equal(b.fighters.player.current.magic,14317);
 assert.equal(b.fighters.enemy.current.attack,12655);
 assert.equal(b.fighters.enemy.current.defense,7485);
 assert.equal(b.fighters.enemy.current.magic,21550);
});
check('2026-11-14新ログ：レディ・アルミラージは13912の99%で13772を引き140残す',()=>{
 const p=blank();p[0]='catalog_372';
 const b=E.createBattle(config(p,blank(),{player:{base:{attack:1,defense:10000,hp:13912,magic:100}},
  enemy:{base:{attack:0,defense:10000,hp:100000,magic:100}}}));
 E.round(b);assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.hp,140);
});
check('2026-11-14新ログ：ルシファーは初期魔力15950との差1684を復旧し相手魔力5052減',()=>{
 const p=blank(),e=blank();p[2]='marbas';e[2]='lucifer';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('enemy'),
  player:{base:{attack:4171,defense:3050,hp:10000000,magic:28634}},
  enemy:{base:{attack:5010,defense:6000,hp:10000000,magic:15950}}}));
 E.round(b);E.round(b);
 b.fighters.enemy.current.magic=14266;
 E.round(b);assert.equal(b.error,null);
 assert.equal(b.fighters.enemy.current.magic,15950);
 assert.equal(b.fighters.player.current.magic,23582);
 assert.equal(b.tables.player[2],null);
});
check('2026-11-14新ログ：装備無効化の後なら初期魔力装備18100でもオドラデクが有効',()=>{
 const p=blank(),e=blank();e[1]='red_folter';e[2]='odradek';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('enemy'),
  player:{base:{attack:1021,defense:1050,hp:10000000,magic:10534},equipment:{attack:3150,defense:2000,hp:8417,magic:18100}},
  enemy:{base:{attack:100,defense:10000,hp:10000000,magic:1000}}}));
 E.round(b);E.round(b);assert.equal(b.error,null);
 assert.equal(b.fighters.player.activeEquipment.magic,0);
 E.round(b);assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.attack,1);
 assert.equal(b.fighters.player.current.defense,1);
});


check('実戦4本・イボス：敵の通常攻撃を封じても開始時ナルキッソスは発動し、次Tフレイヤは阻止',()=>{
 const p=blank(),e=blank();p[0]='rabbit';p[1]='freya';e[0]='catalog_73';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('enemy'),
 player:{base:{attack:1001,defense:1050,hp:11200,magic:10200},assist:{attack:20,hp:270,magic:334},equipment:{attack:3915,defense:1350,hp:12217,magic:12900}},
 enemy:{base:{attack:5560,defense:34486,hp:5246,magic:100}}}));
 E.round(b);assert.equal(b.error,null);
 assert.ok(b.turns[0].fired.player.includes('rabbit'));
 assert.ok(b.blockedDevils.player.has(2));
 assert.ok(!b.turns[0].events.some(x=>x.type==='attack'&&x.text.startsWith('シロコの攻撃')),'イボスでシロコの通常攻撃イベントはない');
 E.round(b);assert.equal(b.error,null);assert.ok(!b.turns[1].fired.player.includes('freya'));
});
check('実戦4本・ディアーナ：現在守備差29461を与え、装備無効化後のヴィネ再発動で12875',()=>{
 const p=blank(),e=blank();p[0]='rabbit';p[2]='red_folter';e[1]='diana';e[2]='vine';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('enemy'),
 player:{base:{attack:1001,defense:1050,hp:11200,magic:10200},assist:{attack:20,hp:270,magic:334},equipment:{attack:3915,defense:1350,hp:12217,magic:12900}},
 enemy:{base:{attack:100,defense:17900,hp:4000,magic:0},assist:{hp:46},equipment:{attack:5460,defense:16586,hp:1200}}}));
 E.round(b);E.round(b);E.round(b);assert.equal(b.error,null);
 const hits=b.events.filter(x=>x.type==='effect'&&x.text.includes('ディアーナ：守備力の差分'));
 assert.equal(hits.length,2);assert.ok(hits[0].text.includes('29,461'));assert.ok(hits[1].text.includes('12,875'));
});
check('実戦4本・ウァレフォル：通常攻撃で変化しないHP50445の攻撃後60%は30267',()=>{
 const e=blank();e[0]='catalog_4';
 const b=E.createBattle(config(blank(),e,{player:{base:{attack:0,defense:10000,hp:50445,magic:100}},
 enemy:{base:{attack:0,defense:10000,hp:1000000,magic:100}}}));
 E.round(b);assert.equal(b.error,null);assert.equal(b.fighters.player.current.hp,20178);
 assert.ok(b.turns[0].fired.enemy.includes('catalog_4'));
});
check('実戦4本・マニエリ：開始時の実体化だけで40%ダメージは与えず攻撃後フェーズ',()=>{
 const e=blank();e[0]='catalog_214';
 const b=E.createBattle(config(blank(),e,{player:{base:{attack:0,defense:10000,hp:50445,magic:100}},
 enemy:{base:{attack:0,defense:10000,hp:1000000,magic:100}}}));
 E.round(b);assert.equal(b.error,null);
 const i=b.events.map(x=>x.type==='attack'?x.text:x.type==='devil'?'DEVIL '+x.key:'').filter(Boolean);
 assert.equal(b.fighters.player.current.hp,30267,'図鑑説明に基づく攻撃後の40%（この分岐は原作数値未照合）');
 assert.ok(i.findIndex(x=>x.includes('DEVIL catalog_214'))<i.findIndex(x=>x.includes('攻撃')));
 assert.equal(b.turns[0].fired.enemy.filter(x=>x==='catalog_214').length,2);
});
check('実戦4本・ルシファー：フルカスによる守備3020低下を復旧し敵守備9060減',()=>{
 const p=blank(),e=blank();p[3]='marbas';e[3]='lucifer';
 const b=E.createBattle(config(p,e,{orders:Array(6).fill('enemy'),
 player:{base:{attack:4936,defense:2400,hp:10000000,magic:23434}},
 enemy:{base:{attack:900,defense:10068,hp:10000000,magic:19010}}}));
 E.round(b);E.round(b);E.round(b);b.fighters.enemy.current.defense=7048;
 E.round(b);
 assert.ok(b.error?.includes('守備力が負のとき'),'負守備への通常攻撃は原作公式未確定として安全停止する');
 assert.equal(b.fighters.enemy.current.defense,10068);
 assert.equal(b.fighters.player.current.defense,-6660);
 assert.equal(b.tables.player[3],null);
});

check('蝶マリアは後続を止め、入力順より先に次Tの予約を適用する',()=>{
 const p=blank(),e=blank();
 p[1]='catalog_272';e[1]='marbas';
 p[2]=e[2]='freya';
 const base={attack:1000,defense:5000,hp:10000,magic:12000};
 const b=E.playAll(E.createBattle(config(p,e,{
  orders:['enemy','player','enemy','player','enemy','player'],
  player:{base},enemy:{base}
 })));
 assert.deepEqual(b.turns[1].fired.enemy,[]);
 assert(!b.turns[1].events.some(event=>event.type==='attack'));
 assert.equal(b.forcedFirst[3],'player');
 assert.equal(b.turns[2].first,'player');
 assert.equal(b.outcome,'winner:player');
});
check('6T蝶マリアで7Tを予約せず、先攻確定の表示も出さない',()=>{
 const p=blank();p[5]='catalog_272';
 const b=E.playAll(E.createBattle(config(p)));
 assert.equal(b.forcedFirst[7],undefined);
 assert(b.turns[5].endTurn);
 assert(!b.events.some(event=>/次T先攻確定|7Tの先攻/.test(event.text)));
});
check('停止ログは実際に停止したデビルを示し、通常マリア等は予約を作らない',()=>{
 for(const key of ['maria_guazzo','catalog_272','catalog_310','catalog_221','chlorissa']){
  const p=blank(),e=blank();
  p[1]=key;p[2]='marbas';e[2]='vasago';
  const b=E.createBattle(config(p,e));
  E.round(b);E.round(b);
  const stop=b.turns[1].events.find(event=>event.text.includes('により当ターンを終了'));
  assert.equal(stop.rule,key);
  assert(stop.text.startsWith(E.D[key].name+'により'));
  if(key!=='catalog_272')assert.equal(b.forcedFirst[3],undefined);
 }
});
check('時間操作は数値＋発動順で適用し、追跡時は省略を明記する',()=>{
 for(const [key,index,count] of [['catalog_295',1,0],['catalog_285',3,2]]){
  const p=blank(),e=blank();p[index]=key;e[2]='eligos';
  for(const mode of ['full','trace']){
   const b=E.playAll(E.createBattle(config(p,e,{mode})));
   assert.equal(b.events.filter(event=>event.type==='devil'&&event.key==='eligos').length,mode==='full'?count:1);
   if(mode==='trace')assert(b.events.some(event=>event.type==='caveat'&&event.text.includes('時間操作')));
  }
 }
});

// 2026-12-17 / 22 / 24 研究メモの再現条件。原作の未観測部分はモデル内の対照試験。
const mani='catalog_214',sorath='catalog_222',upiri='catalog_254',hel='catalog_285',brigit='catalog_98';
function memoBattle(p,e=[],options={}){
 const pad=a=>Array.from({length:6},(_,i)=>a[i]||null);
 const fighter=(name,hp,magic,equipment)=>({name,base:{attack:1000,defense:5000,hp,magic},equipment});
 const {hp=100000,php=100000,magic=1000,enemyMagic=1000,equip,ownEquip,orders,rounds=12,mode='full'}=options;
 const b=E.createBattle(config(pad(p),pad(e),{mode,orders:orders||Array(6).fill('player'),laplaceTarget:options.laplaceTarget??1,
  player:fighter('P',php,magic,ownEquip),enemy:fighter('E',hp,enemyMagic,equip)}));
 for(let i=0;i<rounds&&!b.complete;i++)E.round(b);
 return b;
}
check('ウプイリ：6T終了時の体力-1・0で勝利、+1で引き分け。通常攻撃で決着済みなら減算しない',()=>{
 for(const [hp,left,winner] of [[1500,-206,true],[1705,-1,true],[1706,0,true],[1707,1,false],[1206,0,true]]){
  const p=blank();p[5]=upiri;
  const b=memoBattle(p,[],{hp,magic:2000});
  assert.equal(b.error,null);
  assert.equal(b.turns[5].fighters.enemy.hp,left);
  assert.equal(b.outcome,winner?'winner:player':'draw');
  assert.equal(b.events.filter(e=>e.type==='result').length,1);
 }
 assert.equal(memoBattle([],[],{hp:1500}).outcome,'draw');
});
check('5T終了の体力減算で決着し、倒れた側は6Tに行動しない（両陣営）',()=>{
 const p=blank();p[4]=upiri;
 for(const reverse of [false,true]){
  const losing=reverse?'player':'enemy';
  const options=reverse?{php:1200,enemyMagic:2000}:{hp:1200,magic:2000};
  const b=memoBattle(reverse?[]:p,reverse?p:[],{...options,orders:Array(6).fill(losing)});
  assert.equal(b.turns[4].fighters[losing].hp,-305);
  assert.equal(b.turns[4].outcome,reverse?'winner:enemy':'winner:player');
  assert.equal(b.turns.length,5);
  assert.equal(E.round(b),null);
 }
});
check('ソラト：6Tに装備体力の70%を引いた時点で決着。復活があれば先に消費',()=>{
 const p=blank();p[5]=sorath;
 for(const revive of [false,true]){
  // 強化アグライアが初撃201を防ぐため、6T直前の体力を両条件で揃える。
  const b=memoBattle(p,revive?['catalog_127']:[],{hp:revive?499:700,equip:{hp:1000}});
  assert.equal(b.turns[4].fighters.enemy.hp,695);
  assert.equal(b.turns[5].fighters.enemy.hp,revive?1:-5);
  assert.equal(b.outcome,revive?'draw':'winner:player');
  assert.equal(b.events.filter(x=>x.type==='revive').length,Number(revive));
 }
});
check('暫定の一括判定：6Tウプイリとフレイは登録順を入れ替えても両方の増減を反映',()=>{
 const p=blank(),e=blank();p[5]=upiri;e[5]='catalog_313';
 for(const first of ['player','enemy']){
  const b=memoBattle(p,e,{hp:1500,magic:2000,orders:Array(6).fill(first)});
  assert.equal(b.turns[5].fighters.enemy.hp,794); // 294 - 500 + 1000
  assert.equal(b.outcome,'draw');
 }
});
check('同一対象のソラト→ウプイリは過去分を残し当ターン以降だけ上書き',()=>{
 for(const [p,expected] of [[[sorath,upiri],[10300,9800,9300]],[[sorath],[10300,9600,8900]],[[null,upiri],[11000,10500,10000]]]){
  const b=memoBattle(p,[],{magic:2000,enemyMagic:10000,equip:{magic:1000},rounds:3});
  assert.equal(b.error,null);
  assert.deepEqual(b.turns.map(t=>t.fighters.enemy.magic),expected);
  assert.equal(b.statGrowth.length,4);
 }
});
check('呪いの上書きは反対側のソラトと同じ対象へのモノケロスを残す',()=>{
 const b=memoBattle(['catalog_327',sorath,upiri],[null,sorath],{magic:2000,enemyMagic:20000,equip:{magic:1000},ownEquip:{magic:1000},rounds:3});
 assert.equal(b.error,null);
 assert.equal(b.fighters.player.current.magic,1600);
 // ウプイリの発動時の魔力は2300。モノケロスは初回3000の1.5倍ずつ。
 assert.equal(b.fighters.enemy.current.magic,21000-4500*3-700-575);
 assert.equal(b.statGrowth.filter(x=>x.key===sorath&&x.target==='player').length,4);
 assert(!b.statGrowth.some(x=>x.key===sorath&&x.target==='enemy'));
});

const recallRoutes=[['vine',2],['catalog_377',2],['brauna',3],['laplace',4]];
for(const [caller,turn] of recallRoutes)check(E.D[caller].name+'：マニ・エリ再発動の開始と攻撃後を1回ずつ処理',()=>{
 const p=blank();p[0]=mani;p[turn-1]=caller;
 const b=memoBattle(p,[],{rounds:turn});
 assert.equal(b.error,null);
 const current=b.turns[turn-1],prior=b.turns[turn-2];
 assert(Math.abs(current.fighters.enemy.hp-(prior.fighters.enemy.hp-201)*.6)<1e-7);
 const events=current.events.filter(e=>e.type==='attack'||(e.type==='devil'&&e.key===mani));
 assert.deepEqual(events.map(e=>e.type),['devil','attack','devil','attack']);
 assert.equal(b.pending.length,0);
});
check('マニ・エリ→ヴィネの2T終了体力は直接発動と一致。空欄と攻撃後のみのウァレフォルも比較',()=>{
 for(const [deck,hp,expected] of [[[mani,'vine'],100000,35807.04],[[null,mani],60080.4,35807.04],[[mani],100000,59678.4],[['catalog_4','vine'],100000,15887.44]]){
  const b=memoBattle(deck,[],{hp,rounds:2});
  assert(Math.abs(b.fighters.enemy.current.hp-expected)<1e-7);
 }
});
check('マニ・エリは攻撃後に相手の未来の先攻確定だけを解除。入力が相手先攻なら相手を維持',()=>{
 const orders=['player','player','player','enemy','player','enemy'];
 for(const p of [[null,null,mani],[null,mani,'vine']]){
  const b=memoBattle(p,[null,null,'catalog_135'],{orders});
  assert.equal(b.error,null);
  assert.deepEqual(b.turns.map(t=>t.first),orders);
  assert.equal(b.forcedFirst[4],undefined);
  assert.equal(b.forcedFirst[5],undefined);
  const events=b.turns[2].events;
  assert(events.findIndex(e=>e.type==='effect'&&e.text.includes('先攻確定を解除'))>events.findIndex(e=>e.type==='attack'));
 }
 const b=memoBattle([null,null,'catalog_135',mani],[],{orders:Array(6).fill('enemy')});
 assert.equal(b.turns[4].first,'player');
});
check('攻撃不能・予約元消滅/変更・ターン打切りで後段を取り消し、保留を持ち越さない',()=>{
 for(const block of ['narcissus','rabbit','beelzebub','maria_guazzo']){
  const b=memoBattle([mani,'vine'],[null,block],{rounds:2});
  assert.equal(b.error,null);
  assert.equal(b.turns[1].fired.player.filter(x=>x===mani).length,1);
  assert.equal(b.pending.length,0);
  if(['rabbit','beelzebub'].includes(block))assert(b.turns[1].events.some(e=>e.type==='block'&&e.text.includes('予約取消')));
 }
 const b=memoBattle([mani,'vine'],[null,brigit],{rounds:1});
 b.blockedAttacks.player.add(2);
 E.round(b);
 assert.equal(b.forcedFirst[3],'enemy');
 assert.equal(b.pending.length,0);
});
check('ヴィネとブラウナの未確認連鎖は従来どおり判定不能で停止',()=>{
 for(const deck of [['vine',null,'brauna'],[null,null,'brauna','vine']]){
  const b=memoBattle(deck);
  assert.equal(b.outcome,'undetermined');
  assert.match(b.error,/ブラウナ/);
 }
});
check('全複数段札の再発動を通常配置と比較（開始・攻撃前・攻撃後・終了時）',()=>{
 const keys=Object.keys(E.D).filter(k=>E.D[k].phases?.length>1);
 assert(keys.includes(mani)&&keys.includes('catalog_268'));
 for(const k of keys)for(const [caller,baseTurn] of recallRoutes){
  // ラプラスは指定ターン、他の3枚は直前または2T前の札を呼ぶ。
  const slot=(E.D[k].minimumTurn||1)-1,turn=caller==='laplace'?baseTurn:baseTurn+slot;
  const p=blank(),e=blank();p[slot]=k;p[turn-1]=caller;
  e[slot]=e[turn-1]=brigit; // アロケルの判定に必要な相手属性
  const b=memoBattle(p,e,{rounds:turn,laplaceTarget:slot+1});
  p[turn-1]=k; // モデル内の対照。編成候補には使用しない。
  const direct=memoBattle(p,e,{rounds:turn});
  assert.equal(b.error,null,k+' / '+caller);
  assert.equal(direct.error,null,k);
  assert.deepEqual(b.turns[turn-1].fighters,direct.turns[turn-1].fighters,k+' / '+caller);
  assert.equal(b.turns[turn-1].fired.player.filter(x=>x===k).length,E.D[k].phases.length);
 }
});
check('追跡モードでも再発動の各段階を表示し、HPや勝敗を計算しない',()=>{
 for(const [caller,turn] of recallRoutes){
  const p=blank();p[0]=mani;p[turn-1]=caller;
  const b=memoBattle(p,[],{mode:'trace'});
  assert.equal(b.turns[turn-1].fired.player.filter(k=>k===mani).length,2);
  assert.equal(b.outcome,'trace_complete');
  assert.equal(b.fighters.enemy.current.hp,100000);
 }
});

check('ヘルで再訪した3T：使用済み予約の再適用は暫定と明示し、再予約と区別',()=>{
 const p=[null,'catalog_272',null,null,hel],orders=['player','player','enemy','player','player','player'];
 const b=memoBattle(p,[],{orders,hp:1000,php:1000});
 assert.deepEqual(b.turns.filter(t=>t.turn===3).map(t=>t.first),['player','player']);
 assert.equal(b.events.filter(e=>e.key==='catalog_272'&&e.type==='devil').length,1);
 assert.equal(b.events.filter(e=>e.reservation==='used').length,1);
 assert.equal(b.outcome,'winner:player');
 const fresh=memoBattle([null,brigit,null,hel],[],{orders});
 assert.equal(fresh.events.filter(e=>e.key===brigit&&e.type==='devil').length,2);
 assert(!fresh.events.some(e=>e.reservation));
});
check('モーラ→ヘル：未使用予約を初回3Tに適用した場合だけ注意を表示',()=>{
 for(const withBrigit of [true,false]){
  const b=memoBattle([null,'catalog_295',null,null,hel],[null,withBrigit?brigit:null],{php:1000,hp:1000});
  assert.deepEqual(b.turns.map(t=>t.turn),[1,2,4,2,3]);
  assert.equal(b.turns[4].first,withBrigit?'enemy':'player');
  assert.equal(b.events.filter(e=>e.reservation==='skipped').length,Number(withBrigit));
  assert.equal(b.outcome,withBrigit?'winner:enemy':'winner:player');
 }
 const skipped=memoBattle([null,'catalog_295'],[null,brigit]);
 assert(!skipped.turns.some(t=>t.turn===3));
 assert(!skipped.events.some(e=>e.reservation));
});

check('強化ベリアル：上昇分を敵から引き、当ターンを含む2ターン魔力戦',()=>{
 const b=memoBattle(['belial'],[],{rounds:1,magic:1200,enemyMagic:2000});
 assert.equal(b.fighters.player.current.magic,1800);
 assert.equal(b.fighters.enemy.current.magic,1400);
 assert.equal(b.magicUntil,2);
});
check('強化アグライア：現札消滅と攻撃停止、次ターンは攻撃可能',()=>{
 const b=memoBattle(['catalog_127'],['marbas'],{rounds:1});
 assert.equal(E.D.catalog_127.dp,5);
 assert.equal(b.tables.enemy[0],null);
 assert.equal(b.fighters.enemy.current.attack,1000);
 assert.equal(b.fighters.player.current.hp,100000);
 assert.equal(b.reviveCharges.player,1);
 E.round(b);assert(b.fighters.player.current.hp<100000);
});
check('フェニックスとアムドゥスキアス：乱数約0.777で80%だけ成功、土の判定は全枠で一度',()=>{
 const run=(id,slots,seed=12345)=>{
  const p=blank(),e=blank();p[0]='catalog_'+id;
  for(const n of slots)e[n]='catalog_4';
  const b=E.createBattle(config(p,e,{randomSeed:seed}));E.round(b);return b;
 };
 assert.equal(run(22,[]).magicUntil,1);
 assert.equal(run(53,[]).magicUntil,0);
 assert.equal(run(53,[],1).magicUntil,1);
 const hp=a=>run(53,a).fighters.enemy.current.hp;
 assert.equal(hp([5]),hp([1,5]));
 assert(Math.abs(hp([5])-hp([])/2)<5000);
});
check('満面の笑みを讃えるミノタウロス：攻守2倍、魔力不変、敵の攻撃あり',()=>{
 const b=memoBattle(['catalog_380'],[],{rounds:1});
 const x=b.fighters.player.current;
 assert.equal(x.attack,2000);assert.equal(x.defense,10000);
 assert.equal(x.magic,1000);assert(x.hp<100000);
});

check('サタンは1〜3Tに置くと3ターン後の開始時に決着し、4Tからは6T以内に結実しない',()=>{
 for(let t=1;t<=4;t++){
  const deck=blank(),foe=blank();deck[t-1]='catalog_200';
  if(t<=3)foe[t+2]='marbas';
  const b=E.playAll(E.createBattle(config(deck,foe)));
  assert.equal(b.turn,Math.min(t+3,6));
  assert.equal(b.outcome,t<=3?'winner:player':'draw');
  const end=b.turns.at(-1);
  assert.equal(end.events[0].type,'turn');
  assert.equal(end.fired.enemy.length,0);
 }
});
check('両者が同時にサタンを発動すると仕掛けた側を優先し、不明なら判定を保留',()=>{
 const deck=blank();deck[0]='catalog_200';
 for(const initiator of ['player','enemy',undefined]){
  const b=E.playAll(E.createBattle(config(deck,deck,{external:{initiator}})));
  assert.equal(b.turn,4);
  assert.equal(b.outcome,initiator?'winner:'+initiator:'undetermined');
  assert.equal(b.events.filter(e=>e.type==='result').length,initiator?1:0);
  if(!initiator)assert.match(b.error,/仕掛けた側/);
 }
});

// 12/28 独立監査。直接効果、通常攻撃を含む残り体力、勝敗を分けて確認する。
const nymphBase={attack:2000,defense:11750,hp:8500,magic:2750};
const nymphFixture={base:nymphBase,equipment:nymphBase};
const auditFighter=hp=>({base:{attack:1000,defense:5000,hp,magic:1000}});
check('AA-AUD-001 ニンフ：合計を固定して素攻撃を変更、素を固定して装備守備を変更、アシストのみ変更',()=>{
 const p=blank();p[0]='nymph';
 for(const [enemy,damage,hp] of [
  [nymphFixture,3000,13800],
  [{base:{...nymphBase,attack:3000},equipment:{...nymphBase,attack:1000}},4125,12675],
  [{base:nymphBase,equipment:{...nymphBase,defense:0}},3000,13800],
  [{...nymphFixture,assist:{attack:4000,magic:20000}},3000,13800]
 ]){
  const duel={player:auditFighter(100000),enemy};
  const control=E.round(E.createBattle(config(blank(),blank(),duel)));
  const t=E.round(E.createBattle(config(p,blank(),duel)));
  assert.equal(control.fighters.enemy.hp-t.fighters.enemy.hp,damage);
  assert.equal(t.events.find(e=>e.phase==='start'&&e.rule==='nymph').damage,damage);
  assert.equal(t.fighters.enemy.hp,hp);
  assert.equal(t.events.filter(e=>e.type==='attack').length,2);
 }
});
check('AA-AUD-001 ニンフ：攻守体魔のどの項目が最低でも、補正後の順位に左右されない',()=>{
 const p=blank();p[0]='nymph';
 for(const stat of ['attack','defense','hp','magic']){
  const base={attack:5000,defense:5000,hp:5000,magic:5000,[stat]:2000};
  const enemy={base,equipment:{[stat]:6000}};
  const b=E.createBattle(config(p,blank(),{player:auditFighter(100000),enemy}));
  b.blockedAttacks.player.add(1);
  assert.equal(E.round(b).fighters.enemy.hp,(stat==='hp'?8000:5000)-3000,stat);
 }
});
check('AA-AUD-001 ニンフ：相手側からの発動、現在値の変化、体力0と1の境界',()=>{
 const e=blank();e[0]='nymph';
 for(const hp of [3000,3001]){
  const b=E.createBattle(config(blank(),e,{player:{base:{...nymphBase,hp}},enemy:auditFighter(10000)}));
  b.fighters.player.current.magic=1;
  b.blockedAttacks.enemy.add(1); // 通常攻撃で境界をまたがないようにする
  const t=E.round(b);
  assert.equal(t.fighters.player.hp,hp-3000);
  assert.equal(b.outcome,hp===3000?'winner:enemy':null);
  assert.equal(t.events.some(e=>e.type==='attack'),hp===3001);
 }
});
check('AA-AUD-001 装備無効化後のニンフ、自己の素最低を読むケット・シーと装備参照の対照',()=>{
 for(const [key,damage] of [['nymph',3000],['catalog_123',1500]]){
  const p=blank();p[0]='brand_folter';p[1]=key;
  const b=E.createBattle(config(p,blank(),{player:auditFighter(100000),enemy:nymphFixture}));
  const t1=E.round(b);
  assert.equal(b.fighters.enemy.activeEquipment.hp,0);
  b.blockedAttacks.player.add(2);
  assert.equal(E.round(b).fighters.enemy.hp,t1.fighters.enemy.hp-damage);
 }
 const p=blank();p[0]='sandmannchen';p[1]='catalog_384';
 const b=E.createBattle(config(p,blank(),{player:nymphFixture,enemy:auditFighter(100000)}));
 const t=E.round(b);
 assert.equal(t.fighters.player.hp,17000+2*8500-200);
 assert.equal(E.round(b).fighters.player.hp,t.fighters.player.hp+2.5*8500);
});
check('AA-AUD-001 エウリノームは変更前の最低値を固定、クランプスは発動時の最大値を使用',()=>{
 const p=blank();p[1]='eurynome';
 const b=E.createBattle(config(p,blank(),{player:{base:{attack:1000,defense:5000,hp:10000,magic:2000}}}));
 E.round(b);
 const {attack,defense,magic}=E.round(b).fighters.player;
 assert.deepEqual([attack,defense,magic],[3000,3000,3000]);
 const q=blank();q[0]='catalog_91';
 const c=E.createBattle(config(q,blank(),{player:auditFighter(100000),enemy:nymphFixture}));
 c.fighters.enemy.current.magic=25000;
 assert.equal(E.round(c).fighters.enemy.hp,17000-10000-200);
});
check('AA-AUD-001 未対応の集合・能力・余分な階層は誤った数値で試合を続けない',()=>{
 const op=E.SOURCE_RULES.find(r=>r.key==='nymph').ops[0],ref=op.ref;
 try{
  for(const path of ['enemy.unknown.min','enemy.base.unknown','enemy.base.hp.max']){
   op.ref=path;
   assert.throws(()=>battle('nymph'),/source rule: unknown ref/);
  }
 }finally{op.ref=ref;}
});

// 100ダメージは発動順を切り分けるための仮定。原作の実測値ではない。
function grailTurn(first,opponent,{blockAttack=false,recall=false}={}){
 const p=blank(),e=blank(),orders=Array(6).fill('player'),turn=recall?3:2;
 p[1]='catalog_268';if(recall)p[2]='vine';
 e[turn-1]=opponent;orders[turn-1]=first;
 const observedHits=['player','enemy'].map(attacker=>({attacker,attack:1000,defense:5000,damage:100}));
 const b=E.createBattle(config(p,e,{player:auditFighter(10000),enemy:auditFighter(10000),orders,damageMode:'observed',observedHits}));
 if(blockAttack)b.blockedAttacks.player.add(turn);
 const t1=E.round(b);
 assert.deepEqual([t1.fighters.player.hp,t1.fighters.enemy.hp],[9900,9900]);
 if(recall)E.round(b);
 const t=E.round(b);
 assert.equal(b.error,null);
 return t;
}
check('AA-AUD-002 聖杯を抱くウェパル：開始時に回復し、自分の攻撃直前に相手の現在体力を読む',()=>{
 for(const [first,opponent,php,ehp,damage] of [
  ['enemy','catalog_6',11900,4900,5000],
  ['player','catalog_6',11900,10000,4950],
  ['enemy',null,14900,4850,4950]
 ]){
  const t=grailTurn(first,opponent);
  assert.deepEqual([t.fighters.player.hp,t.fighters.enemy.hp],[php,ehp]);
  const effects=t.events.filter(e=>e.phase&&e.rule==='catalog_268');
  assert.deepEqual(effects.map(e=>e.phase),['start','before']);
  assert.equal(effects[1].damage,damage);
 }
});
check('AA-AUD-002 攻撃不能・発動阻止・開始後の枠消滅は未発動の段階だけを止める（暫定）',()=>{
 const blocked=grailTurn('enemy',null,{blockAttack:true});
 assert.deepEqual([blocked.fighters.player.hp,blocked.fighters.enemy.hp],[14900,9900]);
 assert.deepEqual(blocked.fired.player,['catalog_268']);
 const suppressed=grailTurn('enemy','matthew_hopkins');
 assert.deepEqual([suppressed.fighters.player.hp,suppressed.fighters.enemy.hp],[9800,9800]);
 assert.deepEqual(suppressed.fired.player,[]);
 const removed=grailTurn('player','catalog_77');
 assert.deepEqual([removed.fighters.player.hp,removed.fighters.enemy.hp],[14900,9900*1.2-100]);
 assert.deepEqual(removed.fired.player,['catalog_268']);
});
check('AA-AUD-002 ヴィネで呼んだ聖杯を抱くウェパルも先攻ブエル回復後に攻撃前効果を1回だけ処理',()=>{
 const t=grailTurn('enemy','catalog_6',{recall:true});
 assert.deepEqual([t.fighters.player.hp,t.fighters.enemy.hp],[11900,4900]);
 assert.deepEqual(t.fired.player,['vine','catalog_268','catalog_268']);
});

function auditBattle(p,e,extra={},turns=1){
 const deck=d=>blank().map((_,i)=>d[i]||null);
 const base={attack:0,defense:5000,hp:10000,magic:1000};
 const b=E.createBattle(config(deck(p),deck(e),{player:{base},enemy:{base},...extra}));
 for(let i=0;i<turns&&!b.complete;i++)E.round(b);
 return b;
}
for(const key of ['catalog_282','catalog_372']){
 check(key+' 本人の元枠のみでHP減少。別ターンのヴィネでは重複発動しない',()=>{
  const b=auditBattle([key,'vine'],[key],{},2);
  assert.equal(b.fighters.player.current.hp,100);
  assert.equal(b.fighters.enemy.current.hp,100);
  assert.deepEqual(b.turns[1].fired.player,['vine']);
  assert.equal(b.error,null);
 });
 check(key+' ネモフィラ交換は両方向、同名同枠でも不発。通常札は交換後に発動',()=>{
  for(const reverse of [false,true])for(const other of [null,key,'ucobach']){
   const a=['catalog_221',key],z=[null,other];
   const b=auditBattle(reverse?z:a,reverse?a:z,{},2);
   const giver=reverse?'enemy':'player',receiver=reverse?'player':'enemy';
   assert.equal(b.tables[receiver][1],key);
   assert.equal(b.tables[giver][1],other);
   assert.equal(b.fighters[giver].current.defense,other==='ucobach'?15000:5000);
   for(const side of ['player','enemy']){
    assert.equal(b.fighters[side].current.hp,10000);
    assert(!b.turns[1].fired[side].includes(key));
   }
   assert(b.turns[1].events.some(e=>e.type==='block'&&e.key===key));
   assert.equal(b.error,null);
  }
 });
 check(key+' プロセルピナの同名上書き、マクスウェル交換、奪取では体力を減らさない',()=>{
  const copy=auditBattle(['proserpina',null,null,null,null,key],[null,key],{},6);
  assert.equal(copy.tables.enemy[1],key);
  assert.equal(copy.fighters.enemy.current.hp,10000);
  assert.equal(copy.fighters.player.current.hp,100);
  for(const [p,e,t] of [
   [[null,'catalog_391',key],[],3],[[null,null,'catalog_306',key],[],4],
   [[null,'catalog_83'],[null,key],2],[['catalog_215'],[null,key],2]
  ]){
   const b=auditBattle(p,e,{},t);
   assert.equal(b.error,null);
   assert.equal(b.fighters.player.current.hp,10000);
   assert.equal(b.fighters.enemy.current.hp,10000);
   assert(!b.turns[t-1].fired.player.includes(key));
   if(t>2)assert.equal(b.tables.enemy[t-1],key);
   else assert.equal(b.tables.enemy[t-1],null);
  }
 });
 check(key+' 反転・遅延・3枠回転は元ターン以外不発、二重交換で元に戻れば発動',()=>{
  for(const [op,slot] of [['beelzebub',5],['troll',0],['catalog_316',3]]){
   const d=blank();d[slot]=key;
   const b=auditBattle([op],d,{},6);
   assert.equal(b.error,null);
   assert.equal(b.fighters.enemy.current.hp,10000);
   assert(b.events.some(e=>e.type==='block'&&e.key===key));
  }
  const back=auditBattle([null,'catalog_391',null,key],[null,null,'catalog_306'],{},4);
  assert.equal(back.fighters.player.current.hp,100);
  assert.equal(back.fighters.enemy.current.hp,10000);
 });
}
check('旧設定のレディ・アルミラージも #372 に統一',()=>{
 assert.equal(auditBattle(['lady_almiraj'],[]).fighters.player.current.hp,100);
});
for(const [key,attack,damage] of [['catalog_321',3000,605],['catalog_395',7000,1414]]){
 check('AA-AUD-003 '+key+' 最新ドール・未装備・未指定を区別し有効装備だけを参照',()=>{
  const base={attack:1000,defense:5000,hp:100000,magic:1000};
  const player={base,equipment:{attack:2000,defense:2500}},enemy={base};
  const x={player,enemy,external:{player:{dollLatest:true}}};
  const b=auditBattle([key],[],x);
  assert.equal(b.fighters.player.current.attack,attack);
  assert.equal(b.fighters.player.current.defense,12500);
  assert.equal(b.fighters.enemy.current.hp,100000-damage);
  const flip=auditBattle([],[key],{player:enemy,enemy:player,external:{enemy:{dollLatest:true}},orders:Array(6).fill('enemy')});
  assert.equal(flip.fighters.enemy.current.attack,attack);
  assert.equal(flip.fighters.enemy.current.defense,12500);
  const baseOnly=auditBattle([key],[],{...x,player:{base:{...base,attack:3000},equipment:{defense:2500}}});
  assert.equal(baseOnly.fighters.player.current.attack,3000);
  const disabled=auditBattle([null,key],['brand_folter'],x,2);
  assert.equal(disabled.fighters.player.current.attack,1000);
  assert.equal(disabled.fighters.player.current.defense,5000);
  const recalled=auditBattle([key,'vine'],[],x,2);
  assert.equal(recalled.fighters.player.current.attack,attack*2-3000);
  assert.equal(recalled.fighters.player.current.defense,17500);
  const no=auditBattle([key],[],{player,enemy,external:{player:{dollLatest:false}}});
  assert.equal(no.fighters.player.current.attack,3300);
  assert.equal(no.fighters.player.current.defense,7500);
  assert.equal(no.fighters.enemy.current.attack,700);
  const unknown=auditBattle([key],[],{player,enemy,external:{}});
  assert.equal(unknown.outcome,'undetermined');assert.match(unknown.error,/dollLatest/);
 });
}
check('AA-AUD-004 黒い雌鶏は元アシスト参照を維持し変化時だけ警告する',()=>{
 const base={attack:1000,defense:5000,hp:100000,magic:1000},equipment={attack:250,defense:500,hp:500,magic:1000};
 const player={base,equipment,assist:{attack:100,defense:200,hp:300,magic:400}};
 const enemy={base,equipment,assist:{attack:50,defense:75,hp:100,magic:125}};
 const x={player,enemy,external:{enemy:{assist_attack:50,assist_defense:75,assist_hp:100,assist_magic:125}}};
 for(const reverse of [true,false]){
  const p=['catalog_299','catalog_108'];
  const b=auditBattle(reverse?p.reverse():p,[],x,2);
  assert.equal(b.error,null);
  assert.equal(b.fighters.player.current.attack,1800);
  assert.equal(b.fighters.enemy.current.attack,1210);
  assert.equal(b.warnings.some(msg=>msg.includes('入力時のアシスト')),!reverse);
 }
});

check('AA-AUD-004 敵側も増減後は警告し、0と未指定を区別する',()=>{
 const base={attack:1000,defense:5000,hp:100000,magic:1000};
 const same={base},actor={base,assist:{attack:100}};
 const data={assist_attack:100,assist_defense:0,assist_hp:0,assist_magic:0};
 const b=auditBattle([],['catalog_299','catalog_108'],{player:actor,enemy:same,external:{player:data}},2);
 assert.equal(b.fighters.enemy.current.attack,1100);
 assert.equal(b.fighters.player.current.attack,920);
 assert(b.warnings.some(msg=>msg.includes('入力時のアシスト')));
 const zero=auditBattle([],['catalog_108'],{player:same,enemy:same,external:{player:{...data,assist_attack:0}}});
 assert.equal(zero.error,null);assert.equal(zero.fighters.enemy.current.attack,1000);
 const unknown=auditBattle([],['catalog_108'],{player:same,enemy:same,external:{}});
 assert.equal(unknown.outcome,'undetermined');
});

// 日次監査 12/30・31。固定ヒットは競合順と境界を切り分ける合成値。
function fixedAttacks(incoming=100,outgoing=100,extra={}){
 const observedHits=[];
 for(const attacker of ['player','enemy']){
  const damage=attacker==='player'?outgoing:incoming;
  for(const attack of [1000,1500,2000])for(const defense of [3000,4000,5000,10000])
   observedHits.push({attacker,attack,defense,damage});
  for(const [attack,defense] of [[3000,5000],[5000,3000],[1000,1000]])
   observedHits.push({attacker,kind:'magic',attack,defense,damage});
 }
 return {player:auditFighter(10000),enemy:auditFighter(10000),damageMode:'observed',observedHits,...extra};
}
check('AA-AUD-006 トール：宣告後の解除、宣告前と満期当日の不発、先後差',()=>{
 const input={player:auditFighter(5000),enemy:auditFighter(1000)};
 const run=(turn,first='player')=>{
  const p=blank();p[turn-1]='catalog_249';
  return auditBattle(p,['catalog_200'],{...input,orders:Array(6).fill(first)},6);
 };
 const b=run(2);
 assert.deepEqual(b.turns.slice(3).map(t=>[t.fighters.player.hp,t.fighters.enemy.hp]),[[4196,196],[4196,-5]]);
 assert.equal(b.outcome,'winner:player');
 assert.equal(run(1).outcome,'winner:enemy');
 assert.equal(run(1,'enemy').outcome,'winner:player');
 assert.equal(run(3).outcome,'winner:player');
 const late=run(4);assert.equal(late.outcome,'winner:enemy');assert.equal(late.turn,4);
 assert.equal(late.turns[3].fired.player.length,0);
 const reverse=auditBattle(['catalog_200'],[null,'catalog_249'],{player:input.enemy,enemy:input.player},6);
 assert.equal(reverse.outcome,'winner:enemy');assert.equal(reverse.turn,5);
});
check('AA-AUD-006 トール：発動後の再宣告と敵側にかけた宣告は解除しない',()=>{
 const b=auditBattle(['catalog_200','catalog_249'],['catalog_200','vine'],fixedAttacks(),2);
 assert.deepEqual(b.deathCurses.map(e=>[e.target,e.due]),[['enemy',4],['player',5]]);
 E.playAll(b);assert.equal(b.outcome,'winner:player');assert.equal(b.turn,4);
});
check('AA-AUD-006 ウプイリの過去分は戻さず、以後の負の増減だけ解除する',()=>{
 const enemy=auditFighter(10000);enemy.base.magic=2000;
 const b=auditBattle([null,'catalog_249'],['catalog_254'],{player:auditFighter(10000),enemy},6);
 assert.equal(b.turns.length,6);
 for(const {fighters:{player:p}} of b.turns)assert.deepEqual([p.attack,p.defense,p.magic],[500,4500,500]);
 assert.equal(b.fighters.player.current.hp,8294);
 const side=auditFighter(50000);
 const mixed=auditBattle(['catalog_254','catalog_313','catalog_249'],['catalog_254','hexennacht'],{player:side,enemy:side},3);
 assert.equal(mixed.sustained.length,0);
 assert.equal(mixed.statGrowth.filter(e=>e.target==='enemy'&&e.amount<0).length,4);
 assert.deepEqual(mixed.statGrowth.filter(e=>e.target==='player').map(e=>e.amount),[750]);
});
check('AA-AUD-007 フォラス・オスタルの吸収と通常被弾をログでも区別',()=>{
 for(const key of ['catalog_93','catalog_102']){
  const enemy=auditFighter(10000);enemy.base.defense=4000;
  const b=auditBattle([key],[],fixedAttacks(100,100,{enemy}));
  assert.equal(b.error,null);assert.equal(b.fighters.player.current.hp,10100);
  assert.equal(b.fighters.enemy.current.hp,key==='catalog_93'?10000:9900);
  const attacks=b.events.filter(e=>e.type==='attack').map(e=>e.text);
  assert(attacks.some(s=>s.includes('100を吸収。実ダメージ0、体力+100')));
  assert(!attacks.some(s=>s.includes('シロコに100のダメージ')));
 }
 const equal=auditBattle(['catalog_102'],[],fixedAttacks());
 assert.equal(equal.fighters.player.current.hp,9900);
 assert(equal.events.some(e=>e.text.includes('シロコに100のダメージ')));
});
check('AA-AUD-007 スプリガン：致死・生存・攻撃不能のログと実際の差引',()=>{
 for(const [hp,seed,left,def,recover] of [[100,12345,0,5000,false],[101,12345,101,5300,true],[100,1,100,5000,false]]){
  const b=auditBattle(['catalog_190'],[],fixedAttacks(100,100,{player:auditFighter(hp),randomSeed:seed}));
  assert.equal(b.error,null);
  const p=b.fighters.player.current;
  assert.deepEqual([p.hp,p.defense],[left,def]);
  assert.equal(b.events.some(e=>e.type==='attack'&&e.text.includes('100回復（体力の差引0')),recover);
 }
});
check('AA-AUD-008 ルサリィ：999・1000・1001の境界、持続、発動前、敵側',()=>{
 for(const n of [999,1000,1001]){
  const loss=n>1000?n:0;
  const b=auditBattle([null,'catalog_257'],[],fixedAttacks(n),3);
  assert.equal(b.error,null);
  assert.deepEqual(b.turns.map(t=>t.fighters.player.hp),[10000-n,10000-n-loss,10000-n-2*loss]);
  assert.equal(b.fighters.player.current.attack,2000);
  assert.equal(b.events.filter(e=>e.type==='attack'&&e.text.includes('無効化')).length,loss?0:2);
  const r=auditBattle([],['catalog_257'],fixedAttacks(100,n));
  assert.equal(r.fighters.enemy.current.hp,10000-loss);
 }
 const blocked=auditBattle(['catalog_257'],['furcas_basic'],fixedAttacks(100,100,{orders:Array(6).fill('enemy')}));
 assert.equal(blocked.fighters.player.current.hp,9900);assert.equal(blocked.fighters.player.current.attack,1000);
});
check('AA-AUD-008 ルサリィ：軽減後判定、吸収競合、魔力戦、直接ダメージとの区別（暫定）',()=>{
 const cut=auditBattle(['catalog_211','catalog_257'],[],fixedAttacks(2000),2);
 assert.equal(cut.error,null);assert.deepEqual(cut.turns.map(t=>t.fighters.player.hp),[9000,9000]);
 const absorbed=auditBattle(['catalog_257','catalog_93'],[],fixedAttacks(),2);
 assert.equal(absorbed.fighters.player.current.hp,10000);
 const magic=auditBattle(['catalog_257'],[],fixedAttacks(1000),0);
 magic.magicUntil=1;E.round(magic);assert.equal(magic.error,null);assert.equal(magic.fighters.player.current.hp,10000);
 const player=auditFighter(10000);player.base.attack=500;
 const direct=auditBattle(['catalog_257'],['nymph'],fixedAttacks(100,100,{player}));
 assert.equal(direct.error,null);assert.equal(direct.fighters.player.current.hp,9250);
});
function nebirosInput(hp=10000,first='player',incoming=100){
 const player=auditFighter(hp),enemy=auditFighter(20000);
 player.base.magic=enemy.base.magic=3000;
 return fixedAttacks(incoming,100,{player,enemy,orders:Array(6).fill(first)});
}
check('AA-AUD-009 ネビロス：先後両方で守魔交換を先に行い被弾後の生存時だけ同量を返す',()=>{
 for(const first of ['player','enemy'])for(const hp of [10000,100,101]){
  const b=auditBattle(['catalog_194'],[],nebirosInput(hp,first));
  assert.equal(b.error,null);
  const {player:p,enemy:e}=b.turns[0].fighters;
  assert.deepEqual([e.defense,e.magic],[3000,5000]);
  assert.equal(p.hp,hp-100);
  assert.equal(e.hp,hp>100?19800:first==='player'?19900:20000);
  assert.equal(b.outcome,hp===100?'winner:enemy':null);
  assert.equal(b.events.filter(e=>e.text.includes('を返した')).length,hp>100?1:0);
  assert(!b.events.some(e=>e.text.includes('〔反射〕')));
 }
});
check('AA-AUD-009 ネビロスは通常反射と別。敵側・当ターン限り・発動封じ・魔力戦',()=>{
 const r=auditBattle([],['catalog_194'],nebirosInput(),2);
 assert.equal(r.error,null);assert.equal(r.fighters.player.current.hp,9700);assert.equal(r.fighters.enemy.current.hp,19800);
 const blocked=auditBattle(['catalog_194'],['furcas_basic'],nebirosInput(10000,'enemy'));
 assert.equal(blocked.fighters.enemy.current.defense,5000);assert.equal(blocked.fighters.enemy.current.hp,23900);
 const magic=auditBattle(['catalog_194'],[],nebirosInput(),0);
 magic.magicUntil=1;E.round(magic);assert.equal(magic.error,null);
 assert.deepEqual([magic.fighters.player.current.hp,magic.fighters.enemy.current.hp],[9900,19800]);
 const ondine=auditBattle(['ondine'],[],nebirosInput(100));
 assert.deepEqual([ondine.fighters.player.current.hp,ondine.fighters.enemy.current.hp],[100,19900]);
 assert(ondine.events.some(e=>e.text.includes('〔反射〕')));
});
check('AA-AUD-009 連携時の返却量は軽減後。無効化、致死後に別途復活、相互反撃',()=>{
 const cut=auditBattle(['catalog_211','catalog_194'],[],nebirosInput(),2);
 assert.equal(cut.error,null);assert.deepEqual([cut.fighters.player.current.hp,cut.fighters.enemy.current.hp],[9900,19750]);
 const shield=auditBattle(['catalog_257','catalog_194'],[],nebirosInput(),2);
 assert.equal(shield.error,null);assert.equal(shield.fighters.enemy.current.hp,19800);
 const revived=auditBattle(['catalog_364','catalog_194'],[],nebirosInput(200),2);
 assert.equal(revived.error,null);assert.equal(revived.fighters.player.current.hp,1);
 assert.equal(revived.fighters.enemy.current.hp,19800);assert.equal(revived.reviveCharges.player,0);
 const both=auditBattle(['catalog_194'],['catalog_194'],nebirosInput());
 assert.equal(both.error,null);assert.deepEqual([both.fighters.player.current.hp,both.fighters.enemy.current.hp],[9800,19800]);
});
check('AA-AUD-010 ルシファー：攻守魔の不足分×3、エイルと雪崩の差、先後・敵味方反転',()=>{
 for(const first of ['player','enemy'])for(const key of ['catalog_89','lucifer','eir']){
  const b=auditBattle([null,key],['amon'],{player:auditFighter(400),enemy:auditFighter(1000),orders:Array(6).fill(first)},2);
  const {player:p,enemy:e}=b.turns[1].fighters;
  assert.deepEqual([p.attack,p.defense,p.magic],[1000,5000,1000]);
  assert.deepEqual([e.attack,e.defense,e.magic],key==='eir'?[1000,5000,1000]:[-500,3500,-500]);
  assert.equal(p.hp,199);
 }
 const r=auditBattle(['amon'],[null,'catalog_89'],{enemy:auditFighter(400),player:auditFighter(1000)},2);
 assert.deepEqual([r.fighters.player.current.attack,r.fighters.enemy.current.hp],[-500,199]);
});
check('AA-AUD-010 補正込み初期値、上昇・同値・端数・HP対象外、通常版は敵札を消さない',()=>{
 const player={...auditFighter(10000),equipment:{attack:200},assist:{attack:100}};
 const b=auditBattle(['catalog_89'],['marbas'],{player,enemy:auditFighter(10000)},0);
 Object.assign(b.fighters.player.current,{attack:1298.5,defense:5200,hp:8000});
 b.blockedAttacks.player.add(1);b.blockedAttacks.enemy.add(1);
 E.round(b);
 const {player:p,enemy:e}=b.turns[0].fighters;
 assert.deepEqual([p.attack,p.defense,p.magic,p.hp],[1300,5200,1000,8000]);
 assert.deepEqual([e.attack,e.defense,e.magic,e.hp],[1493,5000,1000,10000]);
 assert.equal(b.tables.enemy[0],'marbas');
});
check('AA-AUD-011 デコラ・フォルター：使用DPの参照範囲は実戦確認待ち。現行仮定を表示',()=>{
 for(const t of [5,6]){
  const p=blank(),e=blank();p[4]='catalog_199';e[t-1]='furcas_basic';
  const b=auditBattle(p,e,{player:auditFighter(2000),enemy:auditFighter(1200),randomSeed:1},6);
  assert.equal(b.outcome,t===5?'winner:player':'draw');
  assert(b.warnings.some(s=>s.includes('当ターン枠のDP')));
 }
});
check('終了時の継続ダメージ→復活・勝敗→生存時回復は暫定。毎ターン増減は合算後に判定',()=>{
 const player=auditFighter(700),enemy=auditFighter(1200);
 player.base.magic=500;enemy.base.attack=500;
 const b=auditBattle([null,'catalog_313'],['hexennacht'],{player,enemy},6);
 assert.equal(b.outcome,'winner:enemy');
 assert.deepEqual(b.turns.map(t=>t.fighters.player.hp),[289,-122]);
 assert.equal(b.warnings.filter(s=>s.includes('継続ダメージごと')).length,1);
 for(const first of ['player','enemy']){
  const hero=auditFighter(1000);hero.base.magic=800;
  const hits=fixedAttacks(300,100,{player:hero,orders:Array(6).fill(first)});
  const revived=auditBattle(['catalog_364','catalog_313'],['hexennacht'],hits,6);
  assert.equal(revived.error,null);
  assert.equal(revived.reviveCharges.player,0);
  assert.deepEqual(revived.turns.map(t=>t.fighters.player.hp),[400,801,1001,1201,1401,1601]);
  assert.equal(revived.outcome,'draw');
 }
 const hero={...auditFighter(1000),equipment:{hp:1000}};hero.base.magic=700;
 for(const revive of [false,true]){
  const a=auditBattle([revive?'catalog_364':null,'catalog_313'],['catalog_222'],{player:hero,enemy:auditFighter(1206)},6);
  assert.equal(a.outcome,'winner:player');assert.equal(a.turns[3].fighters.player.hp,revive?700:697);
  assert.equal(a.warnings.filter(s=>s.includes('両方を適用後')).length,1);
  if(revive)assert.equal(a.reviveCharges.player,1);
 }
 const solo=auditBattle([null,'catalog_313'],[],{player,enemy},2);
 assert(!solo.warnings.some(s=>s.includes('重なっています')));
});


/* 2027-01-02 監査対応 AA-AUD-012〜017。合成条件／推定式であり原作実戦ではない。 */
check('AA-AUD-012 アスタロト：開始時の魔力戦と攻撃後のHP30%を分離',()=>{
 const input={player:auditFighter(201),enemy:auditFighter(280)};
 const b=auditBattle(['catalog_58'],['marbas'],input);
 assert.equal(b.outcome,'winner:enemy');
 assert.deepEqual([b.fighters.player.current.hp,b.fighters.enemy.current.hp],[-9,49]);
 assert.deepEqual(b.turns[0].fired.player,['catalog_58','catalog_58']);
 const blocked=auditBattle(['catalog_58'],['marbas'],{player:auditFighter(100000),enemy:auditFighter(100000)},0);
 blocked.blockedAttacks.player.add(1); E.round(blocked);
 assert.equal(blocked.fighters.enemy.current.hp,100000);
 assert.deepEqual(blocked.turns[0].fired.player,['catalog_58']);
 const neutral=auditBattle(['catalog_58'],[],input);
 assert.equal(neutral.fighters.enemy.current.hp,70);
 const r=auditBattle(['catalog_58','vine'],['marbas','vasago'],{player:auditFighter(100000),enemy:auditFighter(100000)},2);
 assert.deepEqual(r.turns[1].fired.player,['vine','catalog_58','catalog_58']);
});
check('AA-AUD-013 リャナンシー：無状態では倍化しない。片方のみは暫定不発',()=>{
 const b=auditBattle(['catalog_182'],[],{player:auditFighter(100),enemy:auditFighter(400)});
 assert.equal(b.outcome,'winner:enemy');
 assert.equal(b.fighters.player.current.attack,1000);
 assert.equal(b.fighters.enemy.current.hp,199);
 const reflect=auditBattle(['catalog_182'],['ondine'],{player:auditFighter(100000),enemy:auditFighter(100000)});
 assert.equal(reflect.fighters.player.current.attack,1000);
 assert(reflect.assumptions.some(s=>s.includes('片方のみ')));
 const confuse=auditBattle([null,'catalog_182'],[null,'flauros_fleurety'],{player:auditFighter(100000),enemy:auditFighter(100000)},2);
 assert.equal(confuse.fighters.player.current.attack,1000);
 assert(confuse.assumptions.some(s=>s.includes('片方のみ')));
});
check('AA-AUD-014 ノーム：魔力差−1/0/+1、先後・敵側・6T境界',()=>{
 for(const first of ['player','enemy'])for(const magic of [999,1000,1001]){
  const p=auditFighter(100000),e=auditFighter(100000);p.base.magic=magic;
  const run=auditBattle(['catalog_166'],[null,'freya'],{player:p,enemy:e,orders:Array(6).fill(first)});
  assert.equal(run.fighters.player.current.defense,5000+magic);
  assert.equal(run.tables.enemy[1],magic>1000?null:'freya');
  const rev=auditBattle([null,'freya'],['catalog_166'],{player:e,enemy:p,orders:Array(6).fill(first)});
  assert.equal(rev.tables.player[1],magic>1000?null:'freya');
 }
 const p=auditFighter(100000),e=auditFighter(100000);p.base.magic=1001;
 const late=auditBattle([null,null,null,null,null,'catalog_166'],[],{player:p,enemy:e},6);
 assert.equal(late.tables.enemy.length,6);assert.equal(late.fighters.player.current.defense,6001);
});
check('AA-AUD-015 ◎ハトホラ：風0〜6枚、4枚2000、通常致死時は追撃なし',()=>{
 for(let n=0;n<=6;n++){
  const wind=['ose','catalog_19','uval','caim','catalog_6','catalog_7'];
  const deck=n<6?[null,...wind.slice(0,n)]:[wind[1],wind[0],...wind.slice(2)];
  const b=auditBattle(['catalog_208'],deck,{player:auditFighter(100000),enemy:auditFighter(100000)});
  assert.equal(b.error,null);
  assert(b.events.some(e=>e.text.includes('風属性'+n+'枚、追撃攻撃値'+E.fstr(800+300*n))));
 }
 const b=auditBattle(['catalog_208'],[null,'ose'],{player:auditFighter(100),enemy:auditFighter(400)});
 assert.equal(b.outcome,'winner:player');assert.equal(b.fighters.enemy.current.hp,-22);
 const fatal=auditBattle(['catalog_208'],[null,'ose'],{player:auditFighter(100),enemy:auditFighter(200)});
 assert(!fatal.events.some(e=>e.text.includes('追撃攻撃値')));
});
check('AA-AUD-016 ウルド：高／同値で魔力2.5倍、低側は次2枠のみ双方消滅',()=>{
 for(const first of ['player','enemy'])for(const magic of [999,1000,1001]){
  const p=auditFighter(100000),e=auditFighter(100000);p.base.magic=magic;
  const b=auditBattle(['catalog_238','marbas','catalog_127','vasago'],[null,'marbas','furcas_basic','vasago'],{player:p,enemy:e,orders:Array(6).fill(first)});
  assert.equal(b.fighters.player.current.magic,magic>=1000?magic*2.5:magic);
  assert.equal(b.magicUntil,magic>=1000?3:0);
  for(const s of ['player','enemy']){
   assert.equal(b.tables[s][1],magic>=1000?'marbas':null);
   assert.equal(b.tables[s][2],magic>=1000?(s==='player'?'catalog_127':'furcas_basic'):null);
   assert.equal(b.tables[s][3],'vasago');
  }
 }
 const p=auditFighter(100000),e=auditFighter(100000);p.base.magic=999;
 const b=auditBattle([null,null,null,null,'catalog_238','marbas'],[null,null,null,null,null,'marbas'],{player:p,enemy:e},5);
 assert.equal(b.tables.player.length,6);assert.equal(b.tables.enemy.length,6);assert.equal(b.tables.player[5],null);assert.equal(b.tables.enemy[5],null);
});
check('AA-AUD-017 バロール：20/50%境界、初期補正、魔力奪取と倍率非重複',()=>{
 for(const [hp,factor] of [[199,3],[200,3],[201,2],[499,2],[500,2],[501,1]]){
  const player={...auditFighter(800),equipment:{hp:100},assist:{hp:100}};
  const b=auditBattle(['catalog_195'],[],{player,enemy:auditFighter(100000)},0);
  b.fighters.player.current.hp=hp;
  b.blockedAttacks.player.add(1);b.blockedAttacks.enemy.add(1);
  E.round(b);
  assert.equal(b.fighters.player.current.attack,1000*factor);
  assert.equal(b.fighters.player.current.magic,1500);
  assert.equal(b.fighters.enemy.current.magic,500);
 }
 const b=auditBattle([null,'catalog_195'],[],{player:auditFighter(402),enemy:auditFighter(600)},2);
 assert.equal(b.outcome,'winner:player');assert.equal(b.fighters.enemy.current.hp,-4);
});
check('AA-LEG-001 蝶マリアの停止理由は本人札名、次T先攻予約も維持',()=>{
 const b=auditBattle([null,'catalog_272'],[],{player:auditFighter(100000),enemy:auditFighter(100000)},2);
 assert.equal(b.forcedFirst[3],'player');
 assert(b.events.some(e=>e.rule==='catalog_272'&&e.text.includes('蝶と舞い踊るマリア・グァッゾにより当ターンを終了')));
});

console.log('004.8 suite:',tests,'defined assertions passed (other versions have separate suites)');
