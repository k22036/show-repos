# Show Repos

GitHub のプロフィールと公開リポジトリを表示する Next.js アプリです。

## 開発環境

[`package.json`](package.json) の `packageManager` に記載したバージョンの [Bun](https://bun.sh/docs/installation) を使用します。

```sh
bun install --frozen-lockfile
bun run dev
```

[http://localhost:3000](http://localhost:3000) を開きます。GitHub API のレート制限に達する場合は、`.env.local` に `OCTOKIT_AUTH_TOKEN` を設定できます。

## 開発コマンド

| コマンド            | 内容                                                      |
| ------------------- | --------------------------------------------------------- |
| `bun lint`          | 型情報を使って lint を実行し、警告が 1 件でもあれば失敗   |
| `bun fmt`           | 整形し、import と Tailwind CSS クラスを並べ替え           |
| `bun fmt --check`   | フォーマットを検証                                        |
| `bun run typecheck` | Next.js のルート型を生成してから `bun check` で型チェック |
| `bun run verify`    | lint・フォーマット・型チェックをまとめて実行              |
| `bun test`          | Bun のテストを実行                                        |
| `bun run build`     | `next build` で型チェックと本番用ビルドを実行             |
| `bun run start`     | 本番用ビルドを起動                                        |

## カタログのテスト

`bun test` で、検索条件の初期値とサンプルデータを検証できます。GitHub への接続や `OCTOKIT_AUTH_TOKEN` の設定は不要です。

[`createCatalogFixture(count?)`](tests/fixtures/catalog.ts) は共有の [`Catalog`](libs/catalog/types.ts) 型でサンプルを返します。引数を省くと説明・言語の欠損や長い名前などを含むデータを返します。`createCatalogFixture(0)` で空の一覧、`createCatalogFixture(101)` で 100 件を超える一覧を再現できます。

検索条件の初期値は [`DEFAULT_CATALOG_QUERY`](libs/catalog/defaults.ts) を参照してください。`language` の空文字は、言語が未設定のリポジトリを含む全言語を表します。

初回に `bunx playwright install chromium --only-shell` で Chromium をセットアップします。`bun run test:browser` で、一時的な GitHub API エラーから `Try again` を押して一覧に復帰できることを検証します。
