# InDesign Story Manager

- 破滅派の InDesign 向け UXP パネル。GPL-3.0-or-later。方針は Development.md、進捗と API 根拠は docs/mvp.md を参照。
- UDT に渡すのは plugin/manifest.json。plugin/ 内は配布対象のため、テスト・資料・試作を入れない。
- Manifest v5、Vanilla JS、ビルド不要を維持。外部通信、WordPress 依存、原稿本文やパスのログ出力を避ける。
- v0.1.0 は読み取り専用。再読み込みは一覧の再取得のみ。リンク更新、選択変更、保存を行わない。
- plugin/stories.js で DOM から表示用データを抽出し、plugin/index.js で日英の文言と描画を扱う。ファイル名は textContent で描画する。
- ページ順は documentOffset、表示は name。右綴じや縦組みで座標順を仮定しない。
- story-snapshot.idjs は比較用の単独スクリプトとして保持する。
- 変更後は node --test tests/*.test.js を実行。UI と DOM の実機確認は README.ja.md に従い、未確認項目を明記する。未検証の UI を無断でコミットしない。
