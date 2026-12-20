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
| `bun run build`     | `next build` で型チェックと本番用ビルドを実行             |
| `bun run start`     | 本番用ビルドを起動                                        |
