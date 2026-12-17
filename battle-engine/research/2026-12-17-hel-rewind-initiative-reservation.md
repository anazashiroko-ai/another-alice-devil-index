# ヘル巻戻し後、使用済みの先攻予約が再訪3Tでも適用される

2026-12-17 ｜ 対象：四月島・仮想戦闘エンジン 004.8、[検証コミット `88ce78e`](https://github.com/anazashiroko-ai/another-alice-devil-index/commit/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd) ｜ エンジンで再現済み、原作の予約寿命は未確認

## 編集者向け要点

蝶と舞い踊るマリア・グァッゾ（#272）が初回2Tに作った3T先攻予約は、初回3Tで使われたあとも残る。5Tのヘル（#285）で2Tへ戻り、蝶マリアが再発動しないまま迎えた再訪3Tでも、設定した相手先攻を上書きする。前回の「当ターン停止で予約自体が登録されない」指摘は検証コミットで修正済み。今回は**登録済み予約の寿命**を検証した。

| 数値＋発動順（3Tの設定は相手先攻） | 初回3T | 再訪3T |
|---|---|---|
| 自分2Tに蝶マリア | 自分 | 自分 |
| 自分2Tを空欄 | 相手 | 相手 |
| 自分2Tに通常マリア（停止のみ） | 相手 | 相手 |
| 蝶マリアあり、巻戻し直後に予約だけを一時メモリから除いた仮定 | 自分 | 相手 |

表はスナップショットの `first` と各3Tの最初の通常攻撃の両方で確認。蝶マリアは初回2Tに1回だけ実体化し、3T予約の表示も1回。全条件で5T→2Tの巻戻しを確認した。

**勝敗への影響：** 両者の初期HPだけを1,000に下げると、再訪3T直前の残りHPは双方196、先手の通常攻撃は201。現行実装は自分勝利、予約だけを取り除いた仮定では相手勝利。これは予約寿命の違いが結果を変える例であり、後者が原作どおりという意味ではない。

## 最小追試

検証コミットの作業コピーのルートで、Node.jsから以下を実行する。エンジン本体の編集は不要。

```js
const E = require('./battle-engine/src/kei_unified_engine_v0_4_8.js');
function run(card, clear = false, hp = 1_000_000) {
  const fighter = name => ({name,base:{attack:1000,defense:5000,hp,magic:1000}});
  const b = E.createBattle({
    mode:'full', damageMode:'estimate', randomSeed:12345,
    orders:['player','player','enemy','player','player','player'],
    player:fighter('P'), enemy:fighter('E'),
    playerDeck:[null,card,null,null,'catalog_285',null],
    enemyDeck:Array(6).fill(null)
  });
  if (clear) {
    for (let i=0; i<5; i++) E.round(b);
    if (b.turn !== 2 || b.forcedFirst[3] !== 'player') throw Error('想定した巻戻し状態ではない');
    delete b.forcedFirst[3]; // 比較用の状態変更。実装変更ではない。
  }
  E.playAll(b);
  console.log({
    first:b.turns.filter(x=>x.turn===3).map(x=>[x.first,x.events.find(e=>e.type==='attack')?.text]),
    maria:b.events.filter(e=>e.type==='devil' && e.key==='catalog_272').length,
    outcome:b.outcome
  });
}
run('catalog_272');
run(null);
run('maria_guazzo');
run('catalog_272',true);
run('catalog_272',false,1000);
run('catalog_272',true,1000);
```

## コードと原作証拠の境界

- [ターン開始時の先攻参照（L128–131）](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd/battle-engine/src/kei_unified_engine_v0_4_8.js#L128-L131)では番号で `forcedFirst` を引くが消費しない。[ヘルの巻戻し（L260–267）](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd/battle-engine/src/kei_unified_engine_v0_4_8.js#L260-L267)も予約は消さない。[予約の登録（L303）](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd/battle-engine/src/kei_unified_engine_v0_4_8.js#L303)と合わせると、この条件では3Tが2回来るたびに同じ予約を読む。固定ソース：[004.8実装（88ce78e）](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd/battle-engine/src/kei_unified_engine_v0_4_8.js)。

- [サイレン戦の原作観測](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd/battle-engine/research/2026-11-16-hel-rewind-fifth-to-second-siren.md#L13-L23)は着地した2Tで開始能力の再実体化がないことを支持するが、2Tの札はイボスで、両3Tでは敵が通常攻撃できない。蝶マリアの予約が残るかは判別できない。[図鑑の蝶マリア](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/88ce78ecbe6b1b7f43e9883b24f9dc36c63ef2dd/dist/devils.json#L4166-L4171)も効果を「次のターン」と記すが、同じ番号のターンへの再訪は明記していない。
- **判別できる実戦ログ**：2Tの蝶マリア実体化 → 初回3Tの発動側先攻 → 5Tヘルで2Tへ戻る → 予約の再適用・取消・上書きなし → 再訪3Tの先攻が読めるもの。両3Tの先攻表示、または双方が通常攻撃した順番を残す。再訪3Tで相手先攻が1例でも出れば、今回確認した「予約が残って発動側が必ず先攻」の反例になる。ただし、初回で使い切ったのか、巻戻しの際に消えたのかまでは区別できない。発動側が連続先攻する例だけでは、通常の先攻決定でも起こり得るので残存の証明にはならない。
- 現時点では原作不一致と断定せず、予約を消す変更は保留。原作で消費が裏付けられた場合は、初回3Tの先攻は変えず、再訪3Tだけ通常順に戻ることを回帰テストにする。
