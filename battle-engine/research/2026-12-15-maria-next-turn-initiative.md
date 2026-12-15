# 蝶マリアの次ターン先攻予約：四月島・仮想戦闘エンジン検証メモ

2026-12-15 ｜ 対象: 004.8、コミット `fe199d8` ｜ 状態: コード静的確認済み、最小再現は未実行

## 指摘1：ターン停止で次ターンの先攻予約まで飛ばす

- **期待**：蝶と舞い踊るマリア・グァッゾ（#272）が発動すると、当ターンの双方の行動が止まり、次ターンは発動側が先攻になる。
- **コードで確認**：[札の定義](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/fe199d8e5d87734039c8def3567ab0ee90f8e09d/battle-engine/src/kei_batch_rules_0048.js#L2)は `stopTurn` → `forceFirst(targetOffset: 1)` の順。[演算ループ](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/fe199d8e5d87734039c8def3567ab0ee90f8e09d/battle-engine/src/kei_unified_engine_v0_4_8.js#L226-L244)は `stopTurn` が `endTurn` を立てると、同じ能力の後続演算も打ち切る。そのため[先攻予約](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/fe199d8e5d87734039c8def3567ab0ee90f8e09d/battle-engine/src/kei_unified_engine_v0_4_8.js#L295)に届かず、[次ターンの先攻](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/fe199d8e5d87734039c8def3567ab0ee90f8e09d/battle-engine/src/kei_unified_engine_v0_4_8.js#L130)は、別の予約がなければ入力順のままになると予測。
- **最小追試**：「数値＋発動順」で、2Tは自分先攻かつ自分2Tの札を蝶マリア、3Tは相手先攻に設定。ほかの札・時間操作・先攻を変える効果は入れず、両者が3Tまで生きる能力値にする。見るのは「2Tに双方の通常攻撃なし」「3Tの先攻が自分」の2点。対照は蝶マリアだけ外し、3Tで入力どおり相手が先攻すること。
- **編集の判断基準**：修正する場合は、2Tに後攻側の行動を再開させず3Tの予約だけ残ることを回帰テストにする。共有の停止処理を変える前に、他の停止効果へ影響が出ないか確認する。実装変更はこのメモに含めない。

## 指摘2：時間操作の検証は「数値＋発動順」で行う

同じ編成で相手3Tをエリゴスに固定し、時間操作なし／自分2Tにモーラ／自分4Tにヘルを比較した。エリゴスの発動回数は「数値＋発動順」で **1／0／2回**、「発動順のみ」では **すべて1回**。後者には時間操作を適用しない旨の注意表示が出る。両モードの比較を追加するなら、[既存の時間操作テスト](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/fe199d8e5d87734039c8def3567ab0ee90f8e09d/battle-engine/tests/test_kei_0048_batch.js#L280-L334)とは別に、同じ入力で上の差を確認できる。これはエンジン内の再現結果で、原作との一致を示すものではない。

なお、[原作ログの研究記録](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/fe199d8e5d87734039c8def3567ab0ee90f8e09d/battle-engine/research/2026-11-16-hel-vine-freya-jamsand-practicality.md#L14-L33)では、ヘルで戻った後の2Tはフレイヤで決着し、後続の蝶マリアまで処理が進んだか判定できない。再発動の可否は指摘1とは別の未確認事項。見分けるには、再訪2Tでフレイヤを相手が耐えた後の実体化ログが必要。
