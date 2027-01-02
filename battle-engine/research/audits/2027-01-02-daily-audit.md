# Another×Alice 日次独立監査 2027-01-02

- 監査枠：2027-01-02 13:30 JST。対象 [8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca](https://github.com/anazashiroko-ai/another-alice-devil-index/commit/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca)（提案2.3.3）。
- 前回保存HEADとの比較差分0。旧012/013は未修正状態、他の旧指摘も同状態。変更がないため同一再現を繰り返さない。火木研究の終了時競合・予約寿命等は別担当。
- 親モデル継承 high 2独立レーン（製品名未確認）＋親で固定SHAのソースと提案HTML組込を隔離メモリ実行。原作サービス、実配信・実機UI、全テストスイート未検証。以下の隔離比較は原作を断定する修正ではない。本体無変更。

## 新規指摘（独立期待・数値再現）

共通の提案再現：person、手持ち当該札のみ、DP=札コスト、全自先攻（固定「自自自自自自」）、samples4、全6枠の指定札以外空欄。ダメージは現行経験式による推定、原作測定値でない。全4件の現行提案HTML冒頭5scriptで同じ4敗、先頭3エンジンscriptとソースの一致を確認。比較用コピーは変更点のみ局所化。

### AA-AUD-014 S相当：#166 ノームの魔力比較による次T消滅が既知未実装

- [図鑑 L2546–2550](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L2546-L2550)：開始時に自魔力を自守備へ加算、自魔力が相手より高い場合のみ次T敵札消滅。[batch L2](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_batch_rules_0048.js#L2) は守備加算のみ、未実装のコメントあり。既存の [whenSelfGreater L489](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L489) と [destroyEnemy L302](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L302) を一時コピーの#166に追加した比較。新発見は勝敗影響で、未実装自体は既知。
- P/E素攻1000守5000HP1000、敵魔1000、自魔999/1000/1001/2000、補正なし、P1T166 E2T287フレイヤ。1T双方799、自守5000+自魔。魔1001では敵フレイヤが高い方1001を直接減算：現行2T P−202/E799敗。比較では2T敵枠消滅、双方598→5T P196/E−5勝。4敗→4勝。自魔2000でも現−1201敗→比較4勝。999/1000 は厳密な「より高い」を満たさず両4敗。敵空両4勝、自空敵2T287は4敗。
- 確実性：図鑑明示の条件欠落と数値再現、原作の参照時点・消滅/阻止の差異・再発動/同T変動はU。修正案：#166の開始処理に次T消滅を条件付きで実装、回帰は魔力差−1/0/+1、先後、自敵反転、6T枠外、空欄、復活/再発動、他の比較演算非波及。

### AA-AUD-015 S相当：#208 ◎ハトホラの風属性数に応じた追撃攻撃値が既知未実装

- [図鑑 L3201–3205](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L3201-L3205) の例は自攻1000、相手風4枚なら800+1000×4×0.3=追撃攻撃値2000。一般式 A×(0.8+0.3n)。[batch L2](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_batch_rules_0048.js#L2) の #208 attackAgain scale.8固定、風数欠落明記。[unified L440](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L440) は固定倍の攻撃値を通常推定関数へ渡す。比較は#208だけ敵元テーブルの風数を加算。他札未変更。
- P/E素1000/5000/100000/1000、P1T208、敵2T以降風属性34,19,46,49,6を0〜5枚、全自先攻 randomSeed12345。通常201、現行追撃161固定、比較追撃161/221/282/342/403/464。4枚なら攻撃値2000→推定403。図鑑の攻撃値式と推定ダメージを区別。
- P HP100/E400に変更、敵2T34風1枚のみ：現行通常201＋追撃161でE38生存、自−101敗。比較201+221でE−22、自100勝。4敗→4勝、空4敗。敵2T3火または敵空は両4敗。
- 確実性：既知の条件欠落の新しい数値影響、原作の追撃式、元/現存札数・消滅や書換後の属性はU。修正案：風札数を独立して数え追撃時攻撃値に加算、原作参照範囲を明記。回帰0〜6風、4枚例、敵味方・先後、消滅/書換/再発動、通常致死時追撃なし、提案HTML。

### AA-AUD-016 S：#238 ウルドの魔力2.5倍と双方消滅の2分岐欠落

- [図鑑 L3663–3667](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L3663-L3667)：自魔力≥敵なら自魔力×2.5、当Tから3T魔力戦。未満なら次Tから2T双方枠消滅。[batch L2](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_batch_rules_0048.js#L2) `magicOrDestroy`、[unified L435](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L435) は高/同値で魔力戦を設定するだけ、低い側では敵枠のみ消滅。図鑑と両分岐で違う。
- 推定再現：両素攻1000守5000魔1000、P HP201 E400、P1T238敵空、全自先攻、DP6。現行P魔1000、通常魔法210ずつ、P−9/E190敗。比較で同演算の高側に魔力×2.5を追加：P魔2500、推定529、P201/E−129勝。4敗→4勝、空4敗。自魔1001も同様（2502.5、530勝）。999の場合両方物理201、P0/E199敗、魔力不変。
- 低側検証：双方HP100000、自魔999敵1000、P1T238/2T3マルバス/3T127アグライア/4T1ウァサゴ、敵2T3/3T31フルカス/4T1、全自または全敵先攻 randomSeed12345。現行敵2/3のみ消滅、自2/3が発動（2T自攻1500、3T復活付与と敵攻停止）、4T自攻1800。比較で両2/3をnullに変更、自2T攻1000、3T双方なし、4T両札保持・自攻1200。時間範囲（当T・次々々T残る）は限定一致。
- 確実性：図鑑とコード両分岐の矛盾、勝敗逆転確認。原作の魔力戦範囲/推定式/端数・同T比較タイミングはU。修正案：高側の倍率と低側の自己枠消滅を追加。回帰魔力差−1/0/+1、次Tと次々T両側・境界6T、先後、自己反転、再発動、他の魔力戦効果と配布用HTML。

### AA-AUD-017 S相当：#195 バロールのHP閾値攻撃倍化が既知未実装

- [図鑑 L2998–3002](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L2998-L3002)：敵発動阻止・魔力50%奪取に加え、自己HPが初期の50%以下なら攻撃2倍、20%以下なら3倍。[batch L2](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_batch_rules_0048.js#L2) はsuppressEnemyとtransferのみ、閾値未実装明記。[unified L343](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L343) transfer後に#195限定で比率分岐を追加した比較。既知欠落の新規数値影響。
- 両素攻1000守5000魔1000、P HP402/E600、P2T195敵空、DP3全自。1T通常201ずつ→P201/E399、2Tの自己HP比50%。現行攻1000で通常201、P0/E198敗。比較攻2000で通常403、P201/E−4勝。4敗→4勝、空4敗。P初期401も4敗→4勝、403（50%超）両方3T4勝。魔力奪取後P1500/E500共通。
- 20%境界：P守10000のみ変更、敵HP800、P初期249/250/251（1T敵通常200→49/50/51）。現行全2T敗、比較攻3000/3000/2000、2T結果P49/E−6勝、P50/E−6勝、P−149/E196敗。
- 確実性：図鑑閾値明示、通常推定での勝敗影響確認。初期HPに装支を含むか、同T中の参照タイミング、端数・効果の重複はU。修正案：発動時に開始HP比を算出、20%以下は3倍のみ・次に50%以下2倍、阻止/奪取と他カードへ影響させない。回帰49/50/51%、19/20/21%、等号、開始HP内訳差、自敵/先後、再発動・HP変化・配布HTML。

## 新規限定一致

- #325 哲学者の土・善良なマンドラゴラ [L559](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L559)、#262 ラミアー [L418](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L418)、#172 善良なマンドラゴラ [L522](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L522)：両攻0守5000HP100000魔1000、P1T対象、randomSeed12345、推定通常0。325 E1T1土/3T3火で土のみ消滅、自守15000/HP100000、土なしE1T3ではHP60000/守5000。262 E1T3/2T1/3T2闇/4T40闇、1・2T消滅、3・4T残り、自守5000、闇なし敵1T3/2T1なら枠残り自守1。172 E1T3、自先なら自守10000敵枠維持、敵先なら自守20000敵消滅（既発動取消なし）。図鑑一致の限定対照、既消滅・再発動等原作U。

- #281 春風グシオン／#329 王の風グシオン [図鑑 L4330–4334](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L4330-L4334)・[L5079–5083](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L5079-L5083)、[演算 L413](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L413)：両素1000/5000/1000000/1000、E空、全自、281は2T、329は1T。他の属性を土4/火8/水24/闇9/光136の順に、残枠へ配置。属性1種に同風19を6Tにも配置して種類重複を対照。種類1–6で281攻4000/1500/1700/2000/3000/5000、329守20000/7500/8500/10000/12500/17500、図鑑の表に基づく独立期待一致。329の攻撃不能も一致。消滅/書換時参照の原作U。
- #177 ティナ・スピアーナ [図鑑 L2709–2713](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/dist/devils.json#L2709-L2713)、[L525](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/8c188f7bf699ed0bf2a1b8027d0d4a8351ef09ca/battle-engine/src/kei_unified_engine_v0_4_8.js#L525)：同素、P2T177、後続なし／3／282／372／282+372／3+282+372、初期総DP3/5/1/0/−2/0×300加算→2T攻1900/2500/1300/1000/400/1000、独立期待一致。負総DP許容と消滅後/元テーブル参照は原作U。

## 自動提案の新規検証

### 未知枠補完の合法性（代表4例の存在・制約、網羅探索とは異なる）
指定相手ステ：両1000/5000/1000/1000、所持7、DP1、person、全自4seed。入力の固定札を図鑑上の最短T、属性・同名・#173/#260禁止に照らし独立合法判定、相手DP上限は固定分と未知枠で変動させた。全モデルあり札からの独立存在探索と比較（実際のゲーム合法性の全認定ではない）。
- 1未知枠：決定的1000個の固定表／上限入力。独立した全モデル札候補で全件合法補完あり、prepareも全件成功、元固定枠・DP・重複・属性・最短T・未知枠非空が一致。負DPの補完が可能な範囲を含む。
- 2〜4未知枠：決定的160入力、全模型札を安価順・残り最小DP下限で独立して存在探索。156合法補完あり、4不可。prepareも156成功/4拒否、存在漏れ0・違反0、重複補完0、代表数最大4。限定ケースであり未知枠の全分布・実戦頻度を保証しない。

### 目的別評価と判定不能入力の感度
P素1000/5000/200/1000、E1000/5000/1200/1000、手持ち31/40/98/257/287/321、DP5、敵4表60・200・107・321、4先攻×4乱数=64条件、全295合法非空。敵の最新ドール外部入力だけを未入力/false/true、3目標ごとに全配置の数値順を独立比較、最終候補を全条件replayで確認。
- 未入力：wins/safety は1T257で48勝0引分0敗16不明、最悪対面0勝（4表ごと16/16/16/0勝）。worst は1T31/2T287、40勝0引分16敗8不明、最悪8勝（8/16/8/8）。全空0勝48敗16不明。全目標の順位一致。リスクでは判定不能も敗と同じ加算（ただし順位の別項目あり）。
- 敵最新ドールfalse/trueの入力だけ追加：全3目標とも1T257 64勝（最悪対面16勝）、全空64敗。これは外部入力不足が候補順位を変える例であり、原作の勝率/仕様結果ではない。両方の値で同じ結果になっても、未入力を任意の値で補わない。未入力時の比較と理由の提示が重要。

## 次回
014–017は編集反映後に独立回帰、012/013もソース差分後再現。今回の旧索引は状態維持。残る他の部分実装の条件欠落、独立計算の網羅拡大、提案の適合・探索失敗を新規範囲で。火木研究の原作未確定仕様と重複しない。
