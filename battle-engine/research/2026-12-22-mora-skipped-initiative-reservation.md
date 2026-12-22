# モーラで飛ばしたターンの先攻予約は、ヘルで戻ると効く

2026-12-22 ｜ 対象：四月島・仮想戦闘エンジン 004.8、[検証コミット `09c490b`](https://github.com/anazashiroko-ai/another-alice-devil-index/commit/09c490b7b26a1e8224c2cef8410a82b7f3352aca) ｜ 数値モードで確認済み、原作の予約寿命は未確認

## 編集者向け要点

2T開始時に相手の○ブリギット（#98）が3Tの相手先攻を予約し、自分の2T終了時のモーラ（#295）が3Tを飛ばす。5T開始時に自分のヘル（#285）で2Tへ戻った場合、ブリギットは再実体化しないが、**初めて実行される3Tに元の予約が効く**。前回の[使用済み予約の再適用](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/battle-engine/research/2026-12-17-hel-rewind-initiative-reservation.md)とは異なり、今回は一度も使用していない予約が対象となる。

入力は全ターン自分先攻。観測した実行経路は 1T、2T（消化3T）、4T、5T→2T（攻撃から）、3T、4T、5T、6T。

| 条件 | 実行される3T／先攻 |
|---|---|
| ブリギット＋モーラ＋ヘル | 1回／相手 |
| ブリギットのみ除く | 1回／自分 |
| モーラのみ除く | 2回／両方相手（前回と同じ使用済み予約の論点） |
| ヘルのみ除く | 0回（飛ばしたまま終了） |

スナップショットの `first` と通常攻撃ログの両方で確認した。対象の3Tまでのブリギットの実体化は1回であり、モーラ・ヘルはいずれもそれぞれの発動で消滅する。

**勝敗に影響する例:** 両者の初期HPを1,000としたとき、ヘルによる着地2Tの攻撃後のHPは双方196。次の3Tに先攻が201ダメージで決着させる。ブリギットありでは相手勝利、なしでは自分勝利。同じ編成を使い、モーラ発動直後に一時メモリ内の当該予約だけを削除する仮定でも自分勝利となる。これは予約の寿命を変えた場合の感度試験であって、失効すべきという原作仕様の断定ではない。

## 最小追試

検証コミットの作業コピーのルートで Node.js から次を実行。コード本体の編集は不要。

```js
const E = require('./battle-engine/src/kei_unified_engine_v0_4_8.js');
function run({brigit=true, mora=true, hel=true, hp=1_000_000, clear=false}={}) {
  const fighter = name => ({name,base:{attack:1000,defense:5000,hp,magic:1000}});
  const b = E.createBattle({
    mode:'full', damageMode:'estimate', randomSeed:12345,
    orders:Array(6).fill('player'),
    player:fighter('P'), enemy:fighter('E'),
    playerDeck:[null,mora?'catalog_295':null,null,null,hel?'catalog_285':null,null],
    enemyDeck:[null,brigit?'catalog_98':null,null,null,null,null]
  });
  if (clear) {
    E.round(b); E.round(b);
    if (b.turn!==3 || b.forcedFirst[3]!=='enemy') throw Error('想定した状態ではない');
    delete b.forcedFirst[3]; // 比較用の一時状態変更。実装変更ではない。
  }
  E.playAll(b);
  console.log({
    turns:b.turns.map(t=>[t.turn,t.first]),
    third:b.turns.filter(t=>t.turn===3).map(t=>t.events.filter(e=>e.type==='attack').map(e=>e.text)),
    brigit:b.events.filter(e=>e.type==='devil'&&e.key==='catalog_98').length,
    outcome:b.outcome,error:b.error
  });
}
run();
run({brigit:false});
run({mora:false});
run({hel:false});
run({hp:1000});
run({hp:1000,brigit:false});
run({hp:1000,clear:true});
```

## 原作との境界

- [ブリギットの図鑑](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/dist/devils.json#L1473-L1477)は次ターンの先攻確定と同種効果の上書きを記載する。[モーラ](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/dist/devils.json#L4519-L4523)は消化数を1進め、[ヘル](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/dist/devils.json#L4365-L4369)は3ターン戻す。飛ばした予約の保持／失効はいずれにも明記されていない。
- 実装では、[ターン開始の予約参照](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/battle-engine/src/kei_unified_engine_v0_4_8.js#L128-L131)と[先攻予約の登録](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/battle-engine/src/kei_unified_engine_v0_4_8.js#L303)はターン番号をキーとする。[モーラとヘル](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/battle-engine/src/kei_unified_engine_v0_4_8.js#L260-L277)は番号を変更するが予約を消さない。
- [11/14原作ログ研究](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/battle-engine/research/2026-11-14-mora-hel-temporal.md#L14-L67)のモーラとヘルは別々の戦闘であり、両能力の競合・予約処理は未検証。[既存テスト](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/09c490b7b26a1e8224c2cef8410a82b7f3352aca/battle-engine/tests/test_kei_0048_batch.js#L280-L334)も各時間操作を単独で検査しているため、今回は組合せを別途実行した。
- 原作で区別できる最小ログは、同じ配置で2Tに相手ブリギット→自モーラ、5Tヘル→2T、ブリギットの再発動・取消・上書きなし、次の3Tの明示的な先攻表示または双方の通常攻撃順を確認できるもの。そこで自分先攻が1例でも出れば、予約で必ず相手先攻となる今回のモデルへの反例。相手先攻だけでは通常の先攻決定とも区別できず、保持の証明にならない。
- 現段階では実装変更を保留。原作で予約が失効することが裏付けられた場合だけ、スキップされた予約と既に使用された予約の寿命を区別する回帰テストを検討する。
