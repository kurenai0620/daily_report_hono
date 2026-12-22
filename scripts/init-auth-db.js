import "dotenv/config";
import { createPool, loadSql } from "../src/app.js";

const pool = createPool();
try {
  await pool.query(loadSql("auth_schema.sql"));
  console.log("ログイン認証テーブルを作成しました。");
} finally {
  await pool.end();
}
