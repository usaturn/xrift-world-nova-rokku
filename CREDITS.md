# 六区 雨の残響 ｜ 外部素材

## 浅草寺の制作データ

[reso-world-sensoji の使用版](https://github.com/usaturn/reso-world-sensoji/tree/e6cdecc292a699b6c7a26f1e2d3ac552707678e4) から以下の素材を使用しました。

| 制作元 | 六区での用途 |
| --- | --- |
| `assets/nova_creative` | 広告21点を選び、ストリームのオーディション告知にもレコード会社の絵柄を使用 |
| `assets/nova_tatekan` | 9店舗の店名と口上をそれぞれ1枚ずつ収録 |
| `assets/fonts` | Dela Gothic One と Yuji Syuku を看板、自販機、缶のラベル、暖簾、献立札、花やしきの門、電柱の番号札、ゲーム筐体や両替窓口の表示の描画に使用。サイバーアイの視力表と店内表示にも Dela Gothic One を使用。フォントファイルは同梱していません |
| `assets/meshy/drone`、`assets/meshy/skytree` | 機体と塔をGLBに変換。機体はローターを分離し、塔には夜間の発光を追加 |
| `modeling/asakusa01` | 雷門、宝蔵門、五重塔と本堂の形状を遠景用にまとめ、六区の夜景に合わせて着色 |

商品名と企業名は『トーキョーN◎VA』の設定を参考にしています。六区の店頭用の宣伝文は独自に作成しました。レコードのジャケット、各店舗とステージの背景、門の装飾や設備の表面にはこのワールド用に生成した絵柄を使用しています。

## 電脳服飾

6商品の原画を Codex の画像生成機能で描き、[Meshy](https://www.meshy.ai/) で原画から3Dモデルを生成しました。展示用に大きさを調整し、モデルとテクスチャを `public/outfits.glb` にまとめています。

## Vintage Guitars & Basses

ギター4本とベース3本は [Meshy](https://www.meshy.ai/) でこのワールド用に生成しました。店内での配置と縮尺を調整し、7本の形状とテクスチャを `public/instruments.glb` にまとめています。アンプ、エフェクター、陳列棚は `src/guitars.ts` で組み立て、看板や年代札は `scripts/signs.mjs` で描画しています。

## 3D Valley

[3D Valley](https://3dvalley.com/) のライブラリから取得した下記の素材を使用しています。各素材の配布時の表示は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja) です。リンクはそれぞれの素材ページと提供元に通じます。

| ワールド内の用途 | 素材 | 作者・提供元 | public/valley/ 内のファイル |
| --- | --- | --- | --- |
| 庇の上の室外機 | [Motel Aircon Unit](https://3dvalley.com/3d-models?asset=rb3%3Arileyb3d.motel-aircon-unit) | [Riley Brown](https://extensions.blender.org/asset-libraries/rileyb3d/) | `cooler.glb` |
| 横道と自販機近くのごみ袋 | [Large Trash Bag](https://3dvalley.com/3d-models?asset=chg%3Acharge.trashbag-large-1) | [Blender Studio](https://extensions.blender.org/asset-libraries/charge/) | `bag.glb` |
| 雨の奥の街の音 | [Busy Sci-Fi City Ambience](https://3dvalley.com/sound-effects?asset=oga%3Aoga-ambience-loops.busy_cyberworld) | [TinyWorlds](https://opengameart.org/content/scifi-city-ambient-loop) | `rain.mp3` |
| 屋台の脇に置いた開封済みの箱 | [Cardboard Box Medium](https://3dvalley.com/3d-models?asset=chg%3Acharge.cardboard-box-medium) | [Blender Studio](https://extensions.blender.org/asset-libraries/charge/) | `boxes.glb` |
| 発送ラベルが残る梱包箱 | [Battered Cardboard Box](https://3dvalley.com/3d-models?asset=rb3%3Arileyb3d.battered-cardboard-box) | [Riley Brown](https://extensions.blender.org/asset-libraries/rileyb3d/) | `carton.glb` |
| 北へ歩く電脳像 | [Smooth Male Casual](https://3dvalley.com/3d-models?asset=qt%3Aanimatedmen.Smooth_Male_Casual) | [Quaternius](https://quaternius.com/packs/animatedmen.html) | `visitor.glb` |
| 透明傘を持って歩く電脳像 | [Smooth Female Casual](https://3dvalley.com/3d-models?asset=qt%3Aanimatedwomen.Smooth_Female_Casual) | [Quaternius](https://quaternius.com/packs/animatedwomen.html) | `walker.glb` |
| マヨイガモリの水際の下草 | [Fern 02](https://3dvalley.com/3d-models?asset=ph%3Afern_02) | [Rob Tuytel](https://polyhaven.com/a/fern_02) | `fern.glb` |
| 通り全体の雨の基礎音 | [Rain Sound](https://3dvalley.com/sound-effects?asset=rd%3Ard-water.loop_rain) | [rubberduck](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | `rain.mp3` |
| 近くで聞こえる細かい雨 | [Rain Sound 2](https://3dvalley.com/sound-effects?asset=px%3Apx-ninja-sfx.Rain2) | [Pixel-Boy and AAA](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | `rain.mp3` |
| 墨田川の欄干付近の水音 | [River Sound](https://3dvalley.com/sound-effects?asset=px%3Apx-ninja-sfx.River) | [Pixel-Boy and AAA](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | `river.mp3` |
| 舗装の凹凸と粗さ、地色の明暗 | [Asphalt 025 B](https://3dvalley.com/textures?asset=acg%3AAsphalt025B) | [ambientCG](https://ambientcg.com/a/Asphalt025B) | `asphalt.webp` |
| 店先の配電箱 | [Utility Box 02](https://3dvalley.com/3d-models?asset=ph%3Autility_box_02) | [James Ray Cock](https://polyhaven.com/a/utility_box_02) | `cabinet.glb` |

人物は歩行クリップのみを残し、パーツの統合、配色、傘を支える腕の調整を行いました。小物とシダはテクスチャを縮小し、室外機とごみ袋は形状を簡略化しています。舗装は法線のXY、粗さ、地色の明暗をRGBAに格納しました。音声は継ぎ目を調整し、2種類の雨と遠くの都市音を混ぜています。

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
