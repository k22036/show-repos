<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Repository Guidelines

## プロジェクト構成

Show Repos は GitHub のプロフィールと公開リポジトリを表示する Next.js アプリです。

- `app/` に App Router のページ、レイアウト、共通スタイルを置きます。表示コンポーネントは `app/components/` にあります。
- `libs/` はサーバー側の GitHub API アクセスを担当します。`libs/catalog/` に共有型、検索条件の初期値、カタログの取得処理を置きます。
- `tests/` にテスト、`tests/fixtures/` にテストデータと本番モード用の補助コード、`public/` に静的アセットを置きます。

## 開発コマンド

`package.json` の `packageManager` に記載されたバージョンの Bun を使います。

- `bun install --frozen-lockfile` で `bun.lock` に従って依存関係をインストールします。
- `bun run dev` で開発サーバーを起動します。既定の URL は `http://localhost:3000` です。
- `bun run format` で整形し、`bun run verify` で lint、整形、型を検証します。
- `bun test --randomize` で実行順を入れ替えて全テストを実行します。
- `bun run build` で Next.js の本番ビルドを作り、`bun run start` で動作を確認します。

## コーディング規約

TypeScript は strict モードを使い、インデントは半角スペース2つにします。React コンポーネント名と対応するファイル名には `PascalCase`、関数や変数には `camelCase` を使います。整形と lint の設定は `bunfig.toml` を参照し、import と Tailwind CSS のクラスは Bun のフォーマッターで整えます。Tailwind CSS のクラスは必要なものに絞ります。

## テスト

`bun:test` を使い、`tests/` に `*.test.ts` または `*.test.tsx` を置きます。テスト名には確認する挙動を書きます。GitHub の応答はモックし、取得処理を変更したときはページ境界や途中失敗を、ISR を変更したときは表示の更新やキャッシュの再利用を確認します。

## コミットとプルリクエスト

コミットは変更の目的ごとに分け、`Verify ISR recovery and cache reuse` のように英語の動詞で始まる短い件名を付けます。PR には変更内容と実行した検証を記載し、対応する Issue があれば `Closes #4` の形式で関連付けます。UI を変更した場合は、確認用のスクリーンショットを添えます。
