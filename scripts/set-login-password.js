import "dotenv/config";
import crypto from "node:crypto";
import readline from "node:readline";
import { createPool } from "../src/app.js";

const loginId = process.argv[2];
if (!loginId) throw new Error("IDを指定してください。");
const normalized = loginId === "Admin" ? loginId : String(Number(loginId));
if (normalized !== "Admin" && (!/^\d+$/.test(normalized) || Number(normalized) < 1)) {
  throw new Error("IDはAdminまたは1以上の利用者IDを指定してください。");
}

function ask(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

const password = await ask("パスワード: ");
const confirmation = await ask("パスワード（確認）: ");
if (password !== confirmation) {
  throw new Error("パスワードが一致しません。");
}
if (password.length < 12) {
  throw new Error("パスワードは12文字以上にしてください。");
}

const pool = createPool();
try {
  if (normalized !== "Admin") {
    const user = await pool.query("SELECT 1 FROM m_user WHERE user_id = $1", [Number(normalized)]);
    if (user.rowCount === 0) throw new Error("指定した利用者IDが見つかりません。");
  }
  const salt = crypto.randomBytes(16).toString("base64").replaceAll("/", ".");
  const iterations = 600000;
  const digest = crypto.pbkdf2Sync(password, salt, iterations, 32, "sha256").toString("hex");
  const passwordHash = `pbkdf2:sha256:${iterations}$${salt}$${digest}`;
  await pool.query(
    `INSERT INTO login_credentials (login_id, password_hash, user_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (login_id) DO UPDATE
     SET password_hash = EXCLUDED.password_hash,
         user_id = EXCLUDED.user_id`,
    [normalized, passwordHash, normalized === "Admin" ? null : Number(normalized)],
  );
  console.log(`${normalized} のパスワードを設定しました。`);
} finally {
  await pool.end();
}
