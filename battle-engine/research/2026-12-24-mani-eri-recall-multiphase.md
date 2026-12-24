# マニ・エリの再発動：開始表示だけで攻撃後効果が欠落

2026-12-24 ｜ 四月島・仮想戦闘エンジン 004.8 ｜ [検証コミット `ddd948e`](https://github.com/anazashiroko-ai/another-alice-devil-index/commit/ddd948e18927d5b22abcc179c96699ce5c0ce417) ｜ 現行モデルの発動段階欠落を再現済み。原作再発動は未確認

## 編集者向け要点

マニ・エリ（#214）の現行モデルは開始時に実体化し、通常攻撃後に相手の現在HPを40%減らす複数段の能力として扱う。ヴィネ（再発動札）でマニ・エリを参照すると、開始時の再実体化のログは出るが、攻撃後効果が実行されない。攻撃後だけの能力を再発動する対照では効果が実行されるため、再発動全般ではなく**複数段のうち後段が欠落**する問題として切り分けた。

## 数値モードの再現

双方の攻撃1000・守備5000・魔力1000、自分HP100000、相手HP100000（直接発動の対照のみ調整）、全ターン自分先攻。通常攻撃201。

| 自分1T・2T | 1T終了時の相手HP | 2T終了時の相手HP |
|---|---:|---:|
| マニ・エリ → ヴィネ | 59879.4 | **59678.4**（通常攻撃のみ） |
| マニ・エリ → 空欄 | 59879.4 | 59678.4 |
| 空欄 → マニ・エリ（相手初期HP60080.4） | 59879.4 | 35807.04（通常攻撃と40%減算） |
| ウァレフォル → ヴィネ | 39919.6 | 15887.44（攻撃後再発動実行） |

小数は読みやすく表記、全条件 `error=null`。最初の条件で2Tに「マニ・エリが実体化〔再発動：ヴィネ〕」表示はあるが、攻撃後の実体化・予約がない。同じ2T直前HPの直接発動との比較は、現行モデルの効果が実行される場合の数値を示す。原作に同じHP値や同じ再発動規則があるという意味ではない。マニ・エリにある相手の先攻確定解除は現行モデルで既知の未実装であり、今回の40%減算の欠落とは分けて扱う。

## 最小追試（Node.js）

```js
const E=require('./battle-engine/src/kei_unified_engine_v0_4_8.js');
function run(a,b,hp=100000){
  const fighter=(name,hp)=>({name,base:{attack:1000,defense:5000,hp,magic:1000}});
  const state=E.createBattle({
    mode:'full',damageMode:'estimate',randomSeed:12345,laplaceTarget:1,
    orders:Array(6).fill('player'),
    player:fighter('P',100000),enemy:fighter('E',hp),
    playerDeck:[a,b,null,null,null,null],enemyDeck:Array(6).fill(null)
  });
  E.round(state);E.round(state);
  console.log(state.turns.map(t=>t.fighters.enemy.hp),
    state.turns[1].events.map(e=>e.text),state.error);
}
run('catalog_214','vine');
run('catalog_214',null);
run(null,'catalog_214',60080.4);
run('catalog_4','vine');
```

## 原因と検証境界

- [L80](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L80) は `phases` に複数段を保持し、[L816](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L814-L816) の通常札処理では段階ごとに実行する。
- [ヴィネ・ラプラス L598–614](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L598-L614) では `D[recalled].phase` の1段だけを読み、開始時実行か後段の予約のどちらかしか行わない。ブラウナ L758–766 と派生ヴィネの直接実行経路でも追加のメモリ内検証で同じ欠落を確認した。
- 既存の[奪取処理 L787–799](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L787-L799) は複数段を走査する。修正を検討する場合も、[予約元の枠消滅による取消 L817–823](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/src/kei_unified_engine_v0_4_8.js#L817-L823)、攻撃不能時の後段不発、エンジンが未確定として止める再発動連鎖は維持すること。
- [原作研究記録](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/research/2026-11-14-four-battle-logs-arielle-jolis-melancholy-ceres.md#L24-L40) はマニ・エリ自身の開始時実体化と別の札の攻撃後効果の併存を記録。マニ・エリの40%効果そのものの独立した原作確認はない。[同ノート L68–70](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/battle-engine/research/2026-11-14-four-battle-logs-arielle-jolis-melancholy-ceres.md#L68-L70)。従って再発動でその後段が実際に生じることは断定しない。図鑑：[マニ・エリ](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/dist/devils.json#L3267-L3271)／[ヴィネ](https://github.com/anazashiroko-ai/another-alice-devil-index/blob/ddd948e18927d5b22abcc179c96699ce5c0ce417/dist/devils.json#L949-L953)。
- 原作で判別する最小条件は自分1Tマニ・エリ、2Tヴィネ、相手が2Tの通常攻撃を耐える条件で、1T・2Tの各通常攻撃前後および追加HP減算前後の値と効果表示が読み取れるログ。他のダメージ効果、妨害、呼出元枠の消滅なし。モデル内での回帰テストと原作の追加ログを別に扱う。
