# 先攻予約の寿命がデビルテーブル提案順位に及ぼす影響

2026-12-29 火曜定期研究（JST）｜対象 [0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4](https://github.com/anazashiroko-ai/another-alice-devil-index/commit/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4)、提案2.3.1。
日次横断監査とは別の、未確定仕様の感度比較。モデルは親継承・高推論設定の独立2レーン（製品名未確認）。原作での予約寿命は未確定。コード・公開ツールは変更していない。

## 要点

[使用済み予約](2026-12-17-hel-rewind-initiative-reservation.md)・[飛ばした予約](2026-12-22-mora-skipped-initiative-reservation.md)の保持仮定は、個々の勝敗だけでなく提案される候補集合・首位を変える。**この入力では最大勝数は変わらず、現行首位そのものは全仮定で勝つ。** 原作一致の断定や現行首位の誤りという指摘ではない。

## 再現条件・結果

提案モード「特定のアナザー」、双方素攻1000守5000HP1000魔1000、装備・アシスト0、所持 #295 モーラ/#285 ヘル、上限7DP、敵テーブル `-/98`（2T ○ブリギットのみ）、先攻固定「自敵自自敵敵」、4乱数系列（3431232412, 2462624322, 1156048057, 845974318）、目標 wins、全配置。24合法非空候補を毎仮定で列挙・評価・search。推定ダメージのモデルであり実戦測定値ではない。

| 仮定 | 1Tモーラ＋5Tヘル | 2Tモーラ＋5Tヘル | 3Tモーラ＋5Tヘル | 全勝候補数/首位 |
|---|---:|---:|---:|---|
| 現行：両予約保持 |4勝|0勝|0勝|1 / 1T＋5T|
| 飛越し未使用だけ無視 |4勝|4勝|0勝|2 / 2T＋5T|
| 使用済みだけ無視 |4勝|0勝|4勝|2 / 3T＋5T|
| 両方無視 |4勝|4勝|4勝|3 / 3T＋5T|

0勝の欄はすべて4敗。全勝候補は3T決着、2枠・7DPで同点、[compare](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/table-builder/src/planner.js#L309-L314) の最後の文字列順が首位を決める。仮定変更のたびに1Tモーラを下位とみなす必要はない。現行は1Tモーラで2Tの敵ブリギットを飛ばすため、予約寿命の仮定に依存しない。同じ5Tヘルでも2Tモーラは未使用予約、3Tモーラは使用済み予約に依存する。巻戻し着地2T終了時は双方HP196、3T通常201、敵先攻なら自−5・敵196、自先攻なら自196・敵−5。

### 先攻順を全64通りに変えた対照

そのほかの条件は固定し、全64先攻×4乱数=256条件を候補ごとに評価（24候補×256×4仮定=24,576集計セル、キャッシュ利用のため実行戦数とは異なる）。

| 仮定 | 1Tモーラ＋5Tヘル | 2Tモーラ＋5Tヘル | 3Tモーラ＋5Tヘル |
|---|---:|---:|---:|
| 現行 |128勝128敗|0勝256敗|0勝256敗|
| 飛越し未使用だけ無視 |128勝128敗|128勝128敗|0勝256敗|
| 使用済みだけ無視 |128勝128敗|0勝256敗|128勝128敗|
| 両方無視 |128勝128敗|128勝128敗|128勝128敗|

全64条件をまとめた最高勝数は4仮定すべて128/256、首位は5Tヘル単独。各先攻順を独立した固定入力として全24候補を比較しても最高勝数が変化した先攻順は0/64だが、いずれかの仮定で首位配置が変化したものは4/64。現行固定条件だけに一般化しない。原作の先攻確率・乱数分布の推定ではない。

## 最小追試方法（隔離コピー）

1. 固定SHAの [エンジン](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/battle-engine/src/kei_unified_engine_v0_4_8.js) とその依存2JS、[planner](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/table-builder/src/planner.js)、dist/devils.json・dist/engine-status.json を読み込む。createPlanner(E,catalog,registry) を生成。
2. `prepare({mode:'person',owned:'295/285',dp:7,player:{base:{attack:1000,defense:5000,hp:1000,magic:1000}},enemy:{base:{attack:1000,defense:5000,hp:1000,magic:1000}},decks:'-/98',orders:'fixed',fixed:'自敵自自敵敵',samples:4,effort:'all',goal:'wins'})`。
3. `candidates(p,1000)` の全24案を `evaluate(p,d)` し `compare(a,b,p.goal)` で整列、`search(p)` の首位と比較。5Tヘル固定の3案は `[295,0,0,0,285,0]`、`[0,295,0,0,285,0]`、`[0,0,295,0,285,0]`。`replay(p,d,0)` で走行・HP・警告確認。
4. 別インスタンスの隔離メモリでのみ、[round L133](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/battle-engine/src/kei_unified_engine_v0_4_8.js#L133) の `first=b.forcedFirst[t]||c.orders[t-1]` を `first=(ignore.includes(b.reservationHistory[t])?null:b.forcedFirst[t])||c.orders[t-1]` に変更（ignore は [] / ['skipped'] / ['used'] / ['skipped','used']）。履歴・警告文字列・その他演算は変更しない。これは寿命仮説の感度比較であり完全な別実装ではない。比較コピーの警告文言は実際の適用を示さないので判断に使わない。全64対照は orders:64。
5. 配布 [HTML](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/table-builder/index.html) 内のエンジン3本・planner・UIはソースと一致し、冒頭5scriptの隔離実行で現行首位4勝、残り23案全敗を確認。公開サイトの配信・実機UIは未検証。

## 編集者向け：警告は選ばれなかった候補にも関わる

現行は [予約履歴警告 L143–156](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/battle-engine/src/kei_unified_engine_v0_4_8.js#L143-L156) を出す。1T首位のリプレイには一般的な部分モデル注意はあるが、予約寿命に特化した注意はない。現行2T/3T敗北案にはそれぞれ「モーラで飛ばした未使用」「使用済み」の警告がある。

[評価](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/table-builder/src/planner.js#L260-L307) は errors を集約するが warnings を集約しない。[候補選別](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/table-builder/src/planner.js#L522-L548) で全敗案や同一結果vector案が表示対象外になる場合がある。[UI L344–347](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/table-builder/src/ui.js#L344-L347) は個別リプレイで警告を表示するが、首位に警告がないことは他案も仮定に非依存という意味ではない。固定fixtureの p.notices は空。
改善候補：検査した候補全体で予約寿命に依存した条件を示し、可能なら仮定別勝数・全仮定共通の有力候補も別枠に表示。警告や仮定を無条件に判定不能へ変更する案は、原作仕様が不明なまま評価を大きく歪め得るため保留。現行仮定維持と仮定別比較を分離し、上の回帰条件で確認する。

## 原作証拠と次に識別できるログ

12/22の保存以降、対象HEADまでの19コミット及び研究メモ・verification-map・12/29編集記録を確認した範囲で、予約寿命を決める追加の原作ログは見つからなかった。図鑑 #98/#272/#285/#295 にも寿命の明記なし。既存サイレン戦は両3Tで敵通常攻撃不可、ジャムサンド戦は再訪2T決着で再訪3Tなし。従来の識別条件は依然有効。

**優先候補（1戦で2種類を区別）：** [◎ユースティティアのウサギ #135](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/dist/devils.json#L2073-L2077) は3T以降・次2T先攻予約、ステータス変化なし。敵3T #135、自3T #295 モーラ、初回5T敵先攻、自6T #285 ヘル→3T、#135再発動なしで4T（飛越し未使用）・再訪5T（使用済み）を観測。原作では両予約自体および6T→3Tが未照合のため、まず時間操作なしの単独3T #135で4T/5Tの先攻確定を確認する基準ログが望ましい。通常抽選と区別できる確定表示があれば有用。途中決着・妨害・上書き・予約取消がなく、双方の先攻を読める生存ログが条件。

現行エンジンでも同条件を独立に実行（双方素1000/5000/100000/1000、補正0、全自先攻、seed12345）。進行は1,2,3,5,3,4,5,6T。敵#135は初回3Tに1回発動、初回5Tは全仮定で敵先攻。再訪4T/5T は現行「敵/敵」、skipped無視「自/敵」、used無視「敵/自」、両無視「自/自」。一つの仮想戦闘で2種類の寿命を独立に比較できた。実戦で4T自先攻なら未使用保持への反例、再訪5T自先攻なら使用済保持への反例。両方敵先攻だけでは保持を証明しない。

**別案（5T→2T経路）：** [造物主の水・ユースティティアのウサギ #304](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/dist/devils.json#L4686-L4690) の図鑑では、2T開始時なら3Tと4Tを予約する。敵2T #304、自2T #295、初回4T敵先攻、自5T #285→2T、#304再発動なしで初実行3T・再訪4Tの双方の先攻が明示されたログを想定する。#304は攻・魔も変えるので双方が再訪4Tまで生存し、途中に上書き・取消・停止等がない必要がある。3T自先攻なら未使用予約保持の反例、4T自先攻なら使用済み保持の反例。両方敵先攻でも通常の順決定で起こり得るため保持の証明ではない。図鑑記述に基づく観測条件であり原作実測ではない。なお現行#304のE.D定義には「次の2ターン先攻予約は未実装」と明記され、隔離試験でも予約が発生しない。従ってこの #304 を現行エンジンで原作の寿命比較に流用しない。単独の初回予約そのものも原作ログで要確認。

もう一案は [ルサールカ #188](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/0aac5398d4aa3a9b79672fa5d77b7c3005fb01f4/dist/devils.json#L2882-L2886) 敵2T、発動直前に敵魔力が自魔力の厳密な2倍という条件。現行の魔力比による連続予約処理はあるが、原作では魔力比・連続予約未確認。#135 より巻戻し先が既観測範囲に近い一方で魔力比の交絡が増えるため優先しない。3体とも公開repo内では二予約自体の実戦証拠の対応付け未了。個人保有の未取得ログの有無までは判断しない。

本研究は監査索引・本体・既存研究の再修正を行わない。次回は原作証拠が得られた場合のみ寿命仕様を更新、なければ別の未確定複合効果を選ぶ。
