# daily_report_js

障がい者事業所向け日報管理システムを Hono / JavaScript で動かすアプリケーションです。

## Neonデータベースの設定

Neonの接続情報は `.env` に設定します。`.env.example` を `.env` にコピーし、
Neonの接続情報に置き換えてください。`.env` はGit管理対象外です。

```sh
cp -n .env.example .env
```

Node.js 20 以降、または Bun 1.5 以降を用意し、依存パッケージをインストールしてからアプリを起動してください。

```sh
npm install
npm start
```

Bun を使う場合は次のコマンドです。

```sh
bun install
bun run start
```

開発時はファイル変更を監視できます。

```sh
npm run dev
```

既定の URL は `http://localhost:5000` です。ポートを変更する場合は `PORT` を設定してください。

## 認証テーブルの初期化

`sql/queries/auth_schema.sql` を Neon の SQL コンソールなどで一度実行して、`login_credentials` テーブルを作成してください。
その後、管理者または利用者の `password_hash` には既存 Flask 版と互換性のある Werkzeug の PBKDF2 / scrypt ハッシュを登録できます。

`.env` には従来どおり `PGHOST`、`PGDATABASE`、`PGUSER`、`PGPASSWORD`、`PGSSLMODE`、`PGCHANNELBINDING` を設定します。
