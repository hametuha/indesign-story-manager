# InDesign Story Manager

## プロジェクト概要

Adobe InDesign向けのOSSプラグインを開発する。

- Repository: hametuha/indesign-story-manager
- License: GPL-3.0-or-later
- Description: A manuscript-centric story manager for Adobe InDesign.
- 開発主体：破滅派（Hametuha）
- 対応言語：日本語・英語

## 背景

出版社では、外部のタグ付きテキストファイルをInDesignにリンクして組版することがある。

InDesignにはドキュメント内のストーリーを一覧管理する標準パネルがないため、原稿単位でのページ管理や更新状況の把握が難しい。

ページ中心ではなく、原稿中心の管理UIを提供する。

## 既存資産

`story-snapshot.idjs` は動作実績のあるUXPスクリプトのプロトタイプである。まずこのコードを調査し、再利用可能な処理を抽出すること。

## 技術方針

- Adobe UXP Plugin
- Manifest Version 5
- ドッキング可能なパネル
- Vanilla JavaScriptを基本とする
- Adobe公式DOM APIを参照する
- 外部通信なし
- WordPressへの依存なし
- 日本語の縦組み、右綴じ、フレームグリッドに対応する
- AGENTS.mdを作成する

## v0.1.0

- ストーリー一覧
- リンク元ファイル名
- リンクステータス
- 開始・終了ページ
- 使用ページ数
- 文字数
- 400字詰原稿用紙換算
- オーバーセットの検出
- リンク付きストーリーのみ表示するフィルター
- ページ順でのソート
- クリックによる先頭ページへの移動
- 手動更新ボタン

初期バージョンではドキュメントの内容を変更しないこと。

## 将来の機能

- 原稿リンクの個別・一括更新
- 原稿更新前後の差分表示
- 空のテキストフレームの検出
- 指定した段落スタイルからの章題取得
- 小扉のページ位置の検証
- JSON・CSVエクスポート
- ドキュメント変更への自動追従

## 配布

- GitHub ReleasesでのCCX配布を目指す
- README.mdとREADME.ja.mdを用意する
- UXP Developer Toolによる開発・テスト方法を文書化する

## 最初のタスク

1. 既存スクリプトの調査
2. Adobe公式APIの確認
3. AGENTS.mdの作成
4. ディレクトリ構成の決定
5. MVPの実装計画の作成
6. UXP Developer Toolで読み込める最小限のパネルの実装

実機で検証できない項目については、検証手順を明示すること。