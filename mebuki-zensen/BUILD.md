# ビルドと動作確認

[遊び方](README.md) ｜ [DLsiteでの販売準備](RELEASE.md) ｜ [イラスト](art/README.md)

## Windows版の開発環境

ソースの起点は `package.json` があるフォルダーです。動作確認には Windows x64、Node.js 24.22.1 と npm を使いました。Windows の PowerShell で `npm` を実行できない場合は `npm.cmd` に置き換えてください。

```sh
npm ci
npm test
npm start
```

`game/index.html` はそのまま開けます。実行時のゲームデータ、イラスト、フォント、効果音の合成処理はすべて `game/` に入っています。画像を編集したときは、アプリの再ビルドより前に `npm run art` を実行します。原画を変更しない場合は同梱のゲームデータを使えます。

| 変更したい箇所 | 対応するファイル |
| --- | --- |
| 世代交代、戦闘、研究、敵の出現、得点 | [engine.js](game/engine.js) |
| 用語、図鑑、遊び方 | [ui.js](game/ui.js)、[dialogs.js](game/dialogs.js)、[garden.js](game/garden.js) |
| 盤面、パーティクル、発光、揺れ | [render.js](game/render.js) |
| 絵の配置、カットイン、夜明けの演出 | [index.html](game/index.html)、[style.css](game/style.css) |
| 保存、中断、入力、進行 | [game.js](game/game.js) |
| BGM、ジングル、効果音 | [audio.js](game/audio.js) |

## Windows x64 版の作成と確認

Windows x64 で次の順に実行します。

```sh
npm run build:win
npm run test:desktop
npm run test:package
```

`output/めぶき前線！/` がプレイヤーに渡す内容です。Electron の実行環境、アプリ、アイコン、プレイガイド、ライセンスが含まれます。起動ファイルは直下の `めぶき前線！.exe` です。テストは別の一時プロファイルで実行するため、普段のセーブは使いません。

本体EXEにコード署名は付けません。`package.json` の製品名、制作サークル名、バージョン、紹介文をWindowsの日本語版ファイル情報に反映します。配布用ZIPの作成には下記の `npm run archive` を使います。DLsiteでの販売にSteamの設定は不要です。

## テストと動画

ブラウザーのテストはインストール済みの Google Chrome を使用します。映像の再作成には H.264 と AAC を利用できる FFmpeg が必要です。

| コマンド | 確認する内容 |
| --- | --- |
| `npm test` | 盤面、戦闘、研究、モード、セーブ後の挙動、表示用の表現 |
| `npm run test:ui` | 11種類の画面サイズ、操作、遊び方、練習盤、研究、復帰、敗北後の再挑戦 |
| `npm run test:campaign` | 決まった初期値から自動で補植し、15ウェーブを通して絵と戦績まで到達。動画用の途中データも作成 |
| `npm run test:ending` | クリア演出、スキップ、控えめな設定、戦績からの再表示 |
| `npm run test:desktop` | ビルド済みの Windows 版を2回起動して復元を確認 |
| `npm run test:zip` | 購入者用ZIPを一時フォルダーに展開。構成、内容、照合値を検査し、展開したEXEでクレジット、操作、保存、再起動、再開を確認 |
| `npm run test:zip:web` | 同じZIPを検査後、同梱のapp.asarからゲームを取り出し、Chromeの一時プロファイルで操作、保存、再起動、再開を確認。EXEの検証は別途必要 |
| `npm run store:dlsite` | 原稿と掲載候補を `output/DLsite/バージョン/` に出力。既存の本体ZIPや旧掲載素材ZIPは変更しない |
| `npm run store:dlsite -- --copy-only` | 紹介文2点だけを更新し、画像と動画は維持 |
| `npm run store:trailer` | 通しプレイの記録から、DLsite用の42秒のトレーラーを生成・検証 |
| `npm run store:images` | メイン画像・サムネイル各2サイズと説明画像6枚だけを再作成。掲載画像ZIPと説明画像一覧も更新し、ZIPの10枚を元ファイルと照合 |
| `npm run test:package` | EXEの製品情報、警告の案内、アプリ内ファイルを照合。掲載候補の画像がある場合は枚数と寸法を確認 |
| `npm run preview` | 通しプレイの記録、結末を含む開発確認用動画、画面写真6枚を再作成 |
| `npm run archive` | Windows配布用、制作用、掲載素材用のZIPを作成し、3つのZIP、動画、本体EXEのSHA-256を出力 |

## DLsite向けの配布物を作成する

Windows版のビルド後、動画と画面写真が未作成または古い場合は `npm run preview` を実行します。画面写真だけを更新する場合は `npm run test:campaign` に続いて `node tools/store.cjs` を実行します。

`npm run archive` で `output/` にZIPを作成します。購入者向けは `めぶき前線！.zip` のみです。新しい場所に展開し、起動と保存・再開を確認してください。

展開先で以下のPowerShellコマンドを実行し、会社名とバージョン、署名状態が `NotSigned` であること、SHA-256が `output/SHA256SUMS.txt` のEXEの行と一致することを確認します。

```powershell
$exe = Get-Item -LiteralPath '.\めぶき前線！\めぶき前線！.exe'
$exe.VersionInfo | Format-List CompanyName, ProductName, ProductVersion, FileVersion, FileDescription, OriginalFilename, InternalName, Comments, LegalCopyright, Language
Get-AuthenticodeSignature -LiteralPath $exe.FullName | Select-Object Status
Get-FileHash -LiteralPath $exe.FullName -Algorithm SHA256
```

公開した版のZIPと照合値を保管し、同じ版を再配布するときは確認済みのZIPを使います。EXEのプロパティや照合値だけで発行元の身元は証明できません。[MicrosoftのSmartScreenに関する説明](https://learn.microsoft.com/ja-jp/windows/apps/package-and-deploy/smartscreen-reputation)も参照してください。

## DLsite向けの掲載素材と本体ZIPの再確認

現行の販売候補を確認するときは、既存のZIPをそのまま使います。通常のWindows環境でプロジェクト直下から以下を実行してください。

```powershell
npm.cmd run test:package
npm.cmd run test:zip
```

2回目の起動で `Windows EXE restored and resumed` と表示され、終了コードが0になることを確認します。一時プロファイルはテスト後に削除されます。失敗時にゲームデータだけを確認するには `npm.cmd run test:zip:web` を使います。

**購入者と同じ起動方法での確認**　普段のセーブを上書きしないよう、セーブのないテスト用Windowsアカウントを使い、次の手順で確認します。

1. 本体ZIPを新しい空のフォルダーに「すべて展開」します。PLAY.txtの手順に沿ってEXEをダブルクリックします。脅威が検出された場合や実行が制限された場合は中止し、表示内容を記録します。
2. タイトルと設定に「制作　綿毛定休日」「Ver. 1.0.0」があることを確認します。音楽と効果音が鳴ること、音量変更、全画面の切り替えを確認します。
3. 「ゲーム開始」→「世界樹の防衛戦」から、ブロックを1つ植えてしずくが96になったことを確認します。防衛を開始し、一時停止して世代としずくを控えます。
4. メニューの「保存してタイトルへ」を選び、ウィンドウを閉じます。再度EXEを開き、「ゲーム開始」→「つづきから」で同じ世代としずくが復元されることを確認します。再開後に世代が進むことを確認して終了します。
5. OS、確認日、照合値、起動・音声・保存・再開・終了の結果を [RELEASE.md](RELEASE.md) に記録します。

掲載文は [RELEASE.md](RELEASE.md) の「掲載文案」、画像のテロップとレイアウトは [dlsite-images.cjs](tools/dlsite-images.cjs) を編集します。`npm.cmd run store:dlsite` は同じバージョンの掲載候補を再生成するため、確定済みの素材は先に保管します。

トレーラーの生成には Google Chrome、FFmpeg、ffprobe が必要です。構成・テロップは [trailer-scenes.cjs](tools/trailer-scenes.cjs)、本編の旋律を使った伴奏は [trailer-score.cjs](tools/trailer-score.cjs)、録画・音声合成と検証は [trailer.cjs](tools/trailer.cjs) で管理します。

1. `npm.cmd run store:trailer -- --draft` で試写用の `.cache/trailer-draft.mp4`（960×540、4fps）を作成します。掲載用MP4は変更しません。
2. `npm.cmd run store:trailer` で本編の自動プレイを再実行し、説明盤の世代交代とボス登場を確認します。映像・音声の形式、長さ、フレーム数と全編のデコードを検証後、`output/DLsite/1.0.0/めぶき前線！_トレーラー.mp4` に保存します。
3. 書き出した動画で、説明盤の＋と×、攻撃と反撃、雷撃、ボス登場、最後の作品名が読めること、クリア演出や戦績が映らないことを確認します。

画像だけの更新には `npm.cmd run store:images` を使います。掲載用の原画は `art/dlsite/`、ロゴ・キャラクター・フォントは `game/assets/` にあります。商品説明画像の01・04・05・06は `output/Store/Windows/` の画面写真を使います。01と02はゲームの処理で世代交代を計算して図示し、03は第1ウェーブの準備画面を撮影します。出力後は `output/DLsite/` の一覧画像で、マーカーの位置や文字の重なりを確認してください。

## 参考資料

別途保管しているSteam向けの設定テンプレートは `npm run steam`、専用の画像は `node tools/store.cjs --steam` で再生成できます。通常の配布手順では使用しません。
