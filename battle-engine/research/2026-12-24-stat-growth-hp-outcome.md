# ターン終了時の能力値減算：勝敗判定と呪い上書きの未処理

2026-12-24 ｜ 四月島・仮想戦闘エンジン 004.8 ｜ [検証コミット `ddd948e`](https://github.com/anazashiroko-ai/another-alice-devil-index/commit/ddd948e18927d5b22abcc179c96699ce5c0ce417) ｜ エンジンで再現済み、原作の終了時効果相互の判定順は未確認

## 指摘1：HP減算直後の勝敗判定

ウプイリ（#254）の毎ターンの体力減算によって相手HPが0以下になっても、通常の勝敗判定がその時点で実行されない。6Tで発動すると、相手HPが負であるのに **両者生存による引き分け** と表示される。5Tで相手HPが負になると、次のターンにその相手が先攻で通常攻撃してから決着する例も確認した。

[図鑑](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/dist/devils.json#L3891-L3895)のウプイリは発動時の自魔力の25%だけ相手四能力を毎ターン減算する。現行の勝敗規則では[体力0以下で決着](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L138-L142)とするため、これは少なくともモデル内での判定不整合である。

## 観測

数値＋発動順、通常ダメージは補間。自分の攻撃1000、守備5000、HP100万、魔力2000。相手は攻撃1000、守備5000、魔力1000。

| 入力（ほかの札なし） | 5T終了時の相手HP | 6T終了時の相手HP | 結果 |
|---|---:|---:|---|
| 相手初期HP1500、自分6Tウプイリ | 495 | **-206** | **引き分け** |
| 相手初期HP1500、ウプイリなし | 495 | 294 | 引き分け |
| 相手初期HP2000、自分6Tウプイリ | 995 | 294 | 引き分け |

最初の条件では6T通常攻撃後の相手HPは294、ウプイリ減算500で-206。ログは「6ターン終了。両者生存のため引き分け」、`error=null`。相手初期HP1200かつ5Tウプイリ、全ターン相手先攻の追加条件では5T相手HP-305、6Tに相手が100ダメージの通常攻撃を行ったあと自分勝利。HPが0以下の状態で6T開始まで進んでいる。

追加の閾値比較でも、6Tウプイリを固定して相手初期HPを1705／1706／1707とすると終了HPは-1／0／1ですべて引き分け。初期HP1206では通常攻撃で0となった時点で自分勝利になる。同じ問題は6Tの◎ソラト（#222）でも確認した（敵素HP700＋装備HP1000、他の装備補正0、5T終了HP695、6T自分攻撃なし、装備HP70%減算後-5でも引き分け）。

## 最小追試（Node.js、検証コミットの作業コピー）

```js
const E = require('./battle-engine/src/kei_unified_engine_v0_4_8.js');
function run({ turn=6, card=true, hp=1500, first='player' }={}) {
  const p = Array(6).fill(null);
  if (card) p[turn-1]='catalog_254';
  const b=E.createBattle({
    mode:'full', damageMode:'estimate', randomSeed:12345,
    orders:Array(6).fill(first),
    player:{name:'P',base:{attack:1000,defense:5000,hp:1000000,magic:2000}},
    enemy:{name:'E',base:{attack:1000,defense:5000,hp,magic:1000}},
    playerDeck:p,enemyDeck:Array(6).fill(null)
  });
  E.playAll(b);
  console.log(b.outcome,b.error,b.turns.slice(-2).map(t=>({
    turn:t.turn, hp:t.fighters.enemy.hp,
    events:t.events.filter(e=>e.type==='attack'||e.type==='result').map(e=>e.text)
  })));
}
run();
run({card:false});
run({hp:2000});
for (const hp of [1705,1706,1707,1206]) run({hp});
run({turn:5,hp:1200,first:'enemy'});
```

## コード箇所と編集時の注意

- [L441](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L441) はウプイリからHPを含む四能力の減算を `statGrowth` に登録する。
- [L875–888](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L875-L888) の終了処理では従来の継続ダメージごとに `outcome()` を呼ぶが、L884 の `statGrowth` 適用後は呼ばず、そのままL885の6T引き分け分岐へ進む。
- まず単独の終了時減算でHP0以下を正しく決着させる回帰テストを追加することを検討。5Tケースでは翌ターンを実行しないことも確認対象。HPが正の対照は引き分けのまま。
- ただし原作では終了時の複数の増減・回復・復活がどの順に判定されるかは別検証が必要。各増減の直後に決着させるのか、全部適用後に決着させるのかまではこの単独効果の実験から断定しない。本体コード・テストファイルは変更していない。

## 指摘2：ソラト発動中のウプイリが呪いを上書きしない

[ソラトの図鑑](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/dist/devils.json#L3390-L3394)は相手装備品ステータスの70%を毎ターン終了時に減算、[ウプイリの図鑑](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/dist/devils.json#L3891-L3895)には「ソラトが既に発動中の場合、呪い効果が上書き」とある。現行の [登録処理 L322](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L322) と [L441](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L441) は両方の効果を登録するが、古い呪いを取り除かない。

上の構成を使い、双方初期HP100万、相手素魔力10000＋装備魔力1000（他の装備補正0）、自魔力2000で2T終了まで実行した結果：

| 自分1T・2T | 1T終了の相手魔力 | 2T終了の相手魔力 |
|---|---:|---:|
| ソラト・ウプイリ | 10300 | **9100**（-700と-500） |
| ソラト・空欄 | 10300 | 9600（-700） |
| 空欄・ウプイリ | 11000 | 10500（-500） |

同一側で発動した両減算登録が残っていることも一時メモリで確認済み。既に減算した値を戻さず今後の減算だけ置換する解釈なら、最初のケースの2T終了は9800となる。ただし、原作の上書きが過去の減算に遡及するか、他方の呪いにも及ぶかなどは未確認。少なくとも両効果がその後も同時継続する現在の挙動は図鑑の上書き文言を未反映。

```js
// 上記と同じ E を使用
for (const p of [['catalog_222','catalog_254'],['catalog_222',null],[null,'catalog_254']]) {
  const b=E.createBattle({
    mode:'full', damageMode:'estimate', randomSeed:12345,
    orders:Array(6).fill('player'),
    player:{name:'P',base:{attack:1000,defense:5000,hp:1000000,magic:2000}},
    enemy:{name:'E',base:{attack:1000,defense:5000,hp:1000000,magic:10000},
      equipment:{attack:0,defense:0,hp:0,magic:1000}},
    playerDeck:[...p,null,null,null,null],
    enemyDeck:Array(6).fill(null)
  });
  E.round(b); E.round(b);
  console.log(b.turns.map(t=>t.fighters.enemy.magic),
    b.statGrowth.filter(e=>e.target==='enemy'&&e.stat==='magic'),b.error);
}
```

修正を検討する際は、呪いの出所を区別し、無関係な他の毎ターン効果を一括消去しないこと。原作ログが得られれば、上書き前、上書きしたターン、その翌ターンの相手魔力を確認する。
