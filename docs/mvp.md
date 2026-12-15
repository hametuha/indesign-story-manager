# v0.1.0 実装計画

## 試作からの移行（開発版 0.0.1）

story-snapshot.idjs は doc.stories.item(i) を走査し、有効な外部リンクがあるストーリーをモーダルに最大20件表示する。ダイアログと取得処理が独立しているため、後者を plugin/stories.js に移植した。試作は InDesign で単独実行して照合できるよう残す。

- リンクの状態を言語に依存しないキーに変換。埋め込みは除外する。個別の取得エラーを数え、後続の原稿を表示する。
- フレームを一巡してページ位置の最小・最大を取得。ページを読めないコンテナは飛ばす。読めるページが一部だけなら表示範囲もその分に限られる。全て不明なら末尾。同順位はストーリー ID 順。
- plugin/index.html は単一パネルのレイアウト、plugin/index.js は初回取得、手動再取得、日英表示を担当。ドキュメントの切り替え後は再読み込みが必要。
- tests/ は Node のモックテスト。UDT と実機での検証は README.ja.md を参照。

## Adobe 公式リファレンス

- [InDesign UXP 入門](https://developer.adobe.com/indesign/uxp/plugins/getting-started/) と [Manifest](https://developer.adobe.com/uxp/guides/explanation/concepts/manifest/) に基づき ID、18.5 以上、v5、panel を指定。[host.uiLocale](https://developer.adobe.com/uxp/guides/how-to/recipes/host-info/) で UI 言語を判定。
- [Story](https://developer.adobe.com/indesign/uxp/dom/api/s/story/) の itemLink、textContainers、overflows、characters を利用対象とする。[Link](https://developer.adobe.com/indesign/uxp/dom/api/l/link/) の name と status を読み、[LinkStatus](https://developer.adobe.com/indesign/uxp/dom/api/l/link-status/) の列挙値で判定。
- [TextFrame](https://developer.adobe.com/indesign/uxp/dom/api/t/text-frame/) の parentPage から [Page](https://developer.adobe.com/indesign/uxp/dom/api/p/page/) の documentOffset と name を取得。TextPath や親ページ上のフレームについては実機で挙動を確認する。

## 残りの実装順と受け入れ条件

1. 全ストーリーを取得し、リンクなし・埋め込みにはストーリー ID を表示する。外部リンクのみの絞り込みを切り替え、現在の一覧と一致することを確認する。リンク取得例外とリンクなしを区別する。
2. 使用ページ数は documentOffset の重複を除いて集計済み。親ページと文書ページの混在時の扱いを確認する。1・1・3ページなら範囲は1–3、使用は2ページ。不明とゼロを区別する。親ページを文書ページとして数えない。
3. characters.length とその値を400で割った概算枚数を表示する。端数表示は小数第2位までを候補とする。禁則・改行による空きマスは算入しない。改行、ルビ、異体字、あふれた文字を含む例で InDesign の情報パネルと照合する。
4. 行クリックで [LayoutWindow.activePage](https://developer.adobe.com/indesign/uxp/dom/api/l/layout-window/) を切り替える。文書とストーリーの ID を再確認して先頭ページを再取得する。別文書・削除済み・ページ不明・レイアウトウィンドウなしの場合は移動しない。
5. 日英、縦組み、右綴じ、フレームグリッドの実機確認後に配布用 ID と GPL 表記を確認し、bin/package.py で CCX を作成。インストール検証後に GitHub Releases で配布する。

リンク更新、差分、空フレーム検出、章題、小扉検証、エクスポート、自動追従は対象外。

## 実機確認での補足（InDesign 22.0.1）

- Link.status と LinkStatus.NORMAL は別のオブジェクトで、いずれも文字列表現は NORMAL、数値変換は NaN。[Adobe の比較方法](https://developer.adobe.com/indesign/uxp/resources/migration-guides/extendscript/) に従い equals() で比較する。
- 見出しは stories.json の title → Story.extractLabel("com.hametuha.indesign-story-manager.title") → Story.label（name と同じ）→ 先頭48文字内の最初の空白でない行から最大24文字 → ファイル名の順。抜粋は識別の手がかりで、正式な題名とは限らない。本文全体は取得しない。文書への書き込みは行わない。
