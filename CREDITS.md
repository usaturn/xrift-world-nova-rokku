# アサクサ六区 ｜ 外部素材

## 浅草寺の制作データ

[reso-world-sensoji の使用版](https://github.com/usaturn/reso-world-sensoji/tree/e6cdecc292a699b6c7a26f1e2d3ac552707678e4) から以下の素材を使用しました。

| 制作元 | 六区での用途 |
| --- | --- |
| `assets/nova_creative` | 広告21点を選び、ストリームのオーディション告知にもレコード会社の絵柄を使用 |
| `assets/nova_tatekan` | 9店舗の店名と口上をそれぞれ1枚ずつ収録 |
| `assets/fonts` | Dela Gothic One と Yuji Syuku を看板、自販機、缶のラベル、暖簾、献立札、花やしきの門、電柱の番号札、ゲーム筐体や両替窓口の表示、ハーポ・ドライブの店頭のロゴと電飾の看板（`public/harpo/`）の描画に使用。サイバーアイの視力表と店内表示にも Dela Gothic One を使用。フォントファイルは同梱していません |
| `assets/meshy/drone`、`assets/meshy/skytree` | 機体と塔をGLBに変換。機体はローターを分離し、塔には夜間の発光を追加 |
| `modeling/asakusa01` | 雷門、宝蔵門、五重塔と本堂の形状を遠景用にまとめ、六区の夜景に合わせて着色 |

商品名と企業名は『トーキョーN◎VA』の設定を参考にしています。六区の店頭用の宣伝文は独自に作成しました。レコードのジャケット、各店舗とステージの背景、門の装飾や設備の表面にはこのワールド用に生成した絵柄を使用しています。

## 街頭 DAK

「MARIONNET」の銘板は、提供されたモノクロのロゴをもとに、OpenAI の画像生成で濃紺・金・青緑の配色に仕上げました。

「NEURO AGE NOW」の記事は許諾を得て掲載しています。各記事の実写・特撮風の挿絵は、架空の場面を OpenAI の画像生成でこのワールド用に制作したものです。配信用に `public/neuro.webp` にまとめました。

## 電脳服飾

6商品の原画を Codex の画像生成機能で描き、[Meshy](https://www.meshy.ai/) で原画から3Dモデルを生成しました。展示用に大きさを調整し、モデルとテクスチャを `public/outfits.glb` にまとめています。

## Vintage Guitars & Basses

ギター4本とベース3本は [Meshy](https://www.meshy.ai/) でこのワールド用に生成しました。店内での配置と縮尺を調整し、7本の形状とテクスチャを `public/instruments.glb` にまとめています。アンプ、エフェクター、陳列棚は `src/guitars.ts` で組み立て、看板や年代札は `scripts/signs.mjs` で描画しています。

## 通りの歩行者・観客・バンド

[Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) の10体をもとに、衣装や装飾、楽器、歩行・演奏用の骨格と動きを制作しました。配布用にメッシュとテクスチャを軽量化しています。

- 歩行者　Business_Male_01、Male_Adult_04、Female_Adult_12、Male_Adult_03
- 観客　Male_Adult_09、Female_Adult_13
- 演奏者　Female_Adult_05、Male_Adult_12、Female_Adult_15、Male_Adult_06

Copyright (c) 2020 Microsoft. [MIT License](public/people/LICENSE-Rocketbox.md) の全文を各GLBの `asset.extras.rocketboxLicense` にも収録しています。

## 3D Valley

[3D Valley](https://3dvalley.com/) のライブラリから取得した下記の素材を使用しています。各素材の配布時の表示は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja) です。リンクはそれぞれの素材ページと提供元に通じます。

| ワールド内の用途 | 素材 | 作者・提供元 | public/valley/ 内のファイル |
| --- | --- | --- | --- |
| 庇の上の室外機 | [Motel Aircon Unit](https://3dvalley.com/3d-models?asset=rb3%3Arileyb3d.motel-aircon-unit) | [Riley Brown](https://extensions.blender.org/asset-libraries/rileyb3d/) | `cooler.glb` |
| 横道と自販機近くのごみ袋 | [Large Trash Bag](https://3dvalley.com/3d-models?asset=chg%3Acharge.trashbag-large-1) | [Blender Studio](https://extensions.blender.org/asset-libraries/charge/) | `bag.glb` |
| 雨の奥の街の音 | [Busy Sci-Fi City Ambience](https://3dvalley.com/sound-effects?asset=oga%3Aoga-ambience-loops.busy_cyberworld) | [TinyWorlds](https://opengameart.org/content/scifi-city-ambient-loop) | `rain.mp3` |
| 屋台の脇に置いた開封済みの箱 | [Cardboard Box Medium](https://3dvalley.com/3d-models?asset=chg%3Acharge.cardboard-box-medium) | [Blender Studio](https://extensions.blender.org/asset-libraries/charge/) | `boxes.glb` |
| 発送ラベルが残る梱包箱 | [Battered Cardboard Box](https://3dvalley.com/3d-models?asset=rb3%3Arileyb3d.battered-cardboard-box) | [Riley Brown](https://extensions.blender.org/asset-libraries/rileyb3d/) | `carton.glb` |
| マヨイガモリの水際の下草 | [Fern 02](https://3dvalley.com/3d-models?asset=ph%3Afern_02) | [Rob Tuytel](https://polyhaven.com/a/fern_02) | `fern.glb` |
| 通り全体の雨の基礎音 | [Rain Sound](https://3dvalley.com/sound-effects?asset=rd%3Ard-water.loop_rain) | [rubberduck](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | `rain.mp3` |
| 近くで聞こえる細かい雨 | [Rain Sound 2](https://3dvalley.com/sound-effects?asset=px%3Apx-ninja-sfx.Rain2) | [Pixel-Boy and AAA](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | `rain.mp3` |
| 墨田川の欄干付近の水音 | [River Sound](https://3dvalley.com/sound-effects?asset=px%3Apx-ninja-sfx.River) | [Pixel-Boy and AAA](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | `river.mp3` |
| 舗装の凹凸と粗さ、地色の明暗 | [Asphalt 025 B](https://3dvalley.com/textures?asset=acg%3AAsphalt025B) | [ambientCG](https://ambientcg.com/a/Asphalt025B) | `asphalt.webp` |
| 店先の配電箱 | [Utility Box 02](https://3dvalley.com/3d-models?asset=ph%3Autility_box_02) | [James Ray Cock](https://polyhaven.com/a/utility_box_02) | `cabinet.glb` |

小物とシダはテクスチャを縮小し、室外機とごみ袋は形状を簡略化しています。舗装は法線のXY、粗さ、地色の明暗をRGBAに格納しました。音声は継ぎ目を調整し、2種類の雨と遠くの都市音を混ぜています。

ここに示すCC0の対象はリンク先の各素材です。原作の名称・設定の権利は各権利者に帰属します。

## DEAD SIGNAL 六区封鎖

ゲーム中のBGMはSunoで生成した「[幽街急行 – Midnight Runners](https://suno.com/song/57daa609-ae41-41a1-89b1-a8f7e42918b8)」です。64小節をループ用に切り出し、`public/harpo/midnight.mp3` に収録しました。店頭のイラストはOpenAIの画像生成で制作しました。

効果音とロゴの質感には3D Valleyから以下のCC0素材を使っています。ファイルは `public/harpo/` にあります。

- `shot.mp3`　"Large Laser Shot 1", Kenney, CC0 1.0, via 3D Valley (https://3dvalley.com/sound-effects?asset=kn%3Asci-fi-sounds.laserLarge_000)
- `ready.mp3`　"Plasma Reload", Kronbits, CC0 1.0, via 3D Valley (https://3dvalley.com/sound-effects?asset=kb%3Akb-freesfx.Retro_Weapon_Reload_Plasma_06)
- `kill.mp3`　"Retro Coin Sound 2" by rubberduck, rubberduck (OpenGameArt), CC0 1.0, via 3D Valley (https://3dvalley.com/sound-effects?asset=rd%3Ard-retro-synth.retro_coin_02)
- `danger.mp3`　"Zombie Voice 1", artisticdude, CC0 1.0, via 3D Valley (https://3dvalley.com/sound-effects?asset=ad%3Aad-artisticdude-rpg-sfx.zombie-1)
- `hurt.mp3`　"Zombie Voice 6", artisticdude, CC0 1.0, via 3D Valley (https://3dvalley.com/sound-effects?asset=ad%3Aad-artisticdude-rpg-sfx.zombie-14)
- `metal.png`　"Worn Dark Metal" by mutantleg, OpenGameArt, CC0 1.0, via 3D Valley (https://3dvalley.com/textures?asset=oga%3Aretro-lowres-textures.tile504)

## KAZEになれ ～真夜中の強奪行～

専用BGMはSunoで制作しました。`public/cannonball/music/` に全6曲をフル尺の Ogg Opus で収録しています。各曲は1レースにつき一度だけ始まり、次の曲に切り替わるまで続きます。完走曲は成績に応じてイントロかサビから始まります。

| 場面 | 曲名 | ファイル |
| --- | --- | --- |
| 初完走後の発進曲（初期設定） | IGNITION － 夜を盗め | `IGNITION.ogg` |
| 新星狂走會の登場から LIMITS の登場まで | 鬼神乱舞 － BREAK THE WALL | `kishin_ranbu.ogg` |
| LIMITS の登場から海底トンネルの出口まで | NO LIMIT, NO MERCY | `NO_LIMIT_NO_MERCY.ogg` |
| 海底トンネルの出口から次の曲まで | KAZEになれ － Beyond the Midnight | `kaze_ni_nare_Beyond_the_Midnight.ogg` |
| 終盤の特別な展開からゴールまで | KAZEになれ － NARUKAMI OVERDRIVE | `kaze_ni_nare_NARUKAMI_OVERDRIVE.ogg` |
| 完走 | 夜明けのキャノンボール | `yoake_no_cannonball.ogg` |

初完走までの発進時には、Sunoで生成した「[真夜中の弾丸行 – Midnight Cannonball](https://suno.com/song/2fd53392-5e0b-430d-8093-d3e700137cbf)」が流れます。走行曲の読み込みに失敗したときも、この曲か「[館山港最終区間 – Final Stretch to Tateyama](https://suno.com/song/f41a7a7e-3baf-4bd9-b2c4-b61c83b80e6d)」を使います。どちらも64小節をループ用に切り出し、`public/cannonball/run.mp3` と `public/cannonball/final.mp3` に収録しました。

店頭のイラスト（`public/harpo/cannonball.webp`）はOpenAIの画像生成で制作しました。効果音とエンジン音はWebAudioで合成しています。

自車・一般車・トラック・現金輸送車・追跡車・バイク・リムジンの3Dモデル（`public/cannonball/*.glb`）は、[Meshy](https://www.meshy.ai/) の Text to 3D と Retexture を使って、このワールドのために生成しました。生成したモデルは Blender で向き・大きさ・原点を整え、テクスチャを縮小しています。

<details>
<summary>特別な車両の制作情報（ネタバレあり）</summary>

N◎VA軍のダークタンブラー（`public/cannonball/dark-tumbler.glb`）は Meshy の Text to 3D で新たに生成しました。Blender で車体の向きと大きさ、車輪の形を調整し、テクスチャを縮小してジェットの発光を加えました。

</details>

フェスラー国境警備隊のホバー車（`public/cannonball/fessler-guard.glb`）は Meshy の Text to 3D で生成しました。Blender で車体の向きと大きさを調整し、後部に2基の噴射ノズルを取り付け、警光灯と噴射口に発光を加えました。両側のドアなどにあしらったフェスラー公国の紋章（`public/cannonball/fessler-crest.png`）には、制作者から提供された画像を使用しています。

ガントリークレーン、城塞の正門、テンプル・フロート、ネオンの看板塔、レーダー基地、料金所、雑居ビル、屋台、広告板、コンテナ船、灯台、湾岸の工場、装甲車、アタッシュケースの3Dモデル（`public/cannonball/props/`）も、Meshy の Text to 3D でこのワールドのために生成しました。

ストリートギャング「LIMITS」の改造車・リーダー車・改造バイク・ピックアップの3Dモデル（`public/cannonball/limits.glb`・`limits-head.glb`・`limits-bike.glb`・`limits-b.glb`）も、Meshy の Text to 3D でこのワールドのために生成しました。Blender で向き・大きさ・原点を整え、テクスチャを縮小し、ストライプや灯の部分に発光を付けています。

海底トンネルの坑口と換気塔、水素プラントの球形タンク・精製塔・フレアスタック、軍の基地のゲート、空港のターミナル・管制塔、駐屯地の格納庫、旅客機・軍用輸送機・ティルトローター機・検問の装甲ジープ・手荷物の牽引車の3Dモデル（`public/cannonball/props/`）と、水素タンクローリー・軍のトラック・空港の連絡バスの3Dモデル（`public/cannonball/tanker.glb`・`mtruck.glb`・`bus.glb`）も、Meshy の Text to 3D でこのワールドのために生成しました。Blender で向き・大きさ・原点を整え、テクスチャを縮小し、灯の部分に発光を付けています。

次のモデルは、同じ作者の別のワールドの制作データから流用しました。

- 追跡ドローン（`drone.glb`）: [根津探偵事務所](https://github.com/usaturn/xrift-world-detective-agency)の偵察ドローン。Meshy で生成したもので、警告灯を足しました
- ヤシの木（`palm.glb`・`palm-curved.glb`・`palm-young.glb`）: [AI Slop 南の小島 Gemini 4 Neon](https://github.com/usaturn/xrift-world-southern-islet04)（MIT ライセンス）で Blender の手続き生成で作ったもの。樹皮のテクスチャを焼き込みました
- 札束（`cash.glb`）と電柱（`pole.glb`）: [reso-world-yarol](https://github.com/usaturn/reso-world-yarol) の制作で Meshy で生成したもの
- 黒塗りの車（`blackcar.glb`）とエアカー（`aircar.glb`）: [reso-world-sensoji](https://github.com/usaturn/reso-world-sensoji) で Meshy で生成したもの

いずれも Blender で向き・大きさ・原点を整え、三角形とテクスチャを減らし、看板や灯の部分に発光を付けています。地名・組織名・人物名は『トーキョーN◎VA』の設定を参考にしています。ゲーム内の台詞と説明文は独自に作成しました。
