import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import nunjucks from "nunjucks";
import { createApp, loadSql, verifyWerkzeugHash } from "../src/app.js";

test("verifies Werkzeug PBKDF2 password hashes", () => {
  const password = "correct-horse-battery";
  const salt = "test-salt";
  const digest = crypto.pbkdf2Sync(password, salt, 1000, 32, "sha256").toString("hex");
  const hash = `pbkdf2:sha256:1000$${salt}$${digest}`;
  assert.equal(verifyWerkzeugHash(hash, password), true);
  assert.equal(verifyWerkzeugHash(hash, "incorrect"), false);
});

test("verifies Werkzeug default scrypt password hashes", () => {
  const password = "correct-horse-battery";
  const salt = "test-salt";
  const digest = crypto.scryptSync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 128 * 1024 * 1024,
  }).toString("hex");
  const hash = `scrypt:32768:8:1$${salt}$${digest}`;
  assert.equal(verifyWerkzeugHash(hash, password), true);
  assert.equal(verifyWerkzeugHash(hash, "incorrect"), false);
  assert.equal(verifyWerkzeugHash(`scrypt:1048576:8:1$${salt}$${digest}`, password), false);
});

test("converts Flask SQL placeholders to PostgreSQL positional parameters", () => {
  assert.match(loadSql("auth_lookup.sql"), /login_id = \$1/);
  assert.equal((loadSql("insert_report.sql").match(/\$\d+/g) || []).join(","), "$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15");
});

test("login sets a session and redirects users to their own page", async () => {
  let executedQuery = "";
  const pool = {
    async query(query) {
      executedQuery = query;
      return {
        rows: [{
          login_id: "7",
          password_hash: `pbkdf2:sha256:1000$test-salt$${crypto.pbkdf2Sync(
            "correct-horse-battery",
            "test-salt",
            1000,
            32,
            "sha256",
          ).toString("hex")}`,
          user_id: 7,
        }],
      };
    },
  };
  const app = createApp({ pool });
  const response = await app.request("/login", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "login_id=7&password=correct-horse-battery",
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), "/");
  assert.match(response.headers.get("set-cookie") || "", /session=/);
  assert.match(executedQuery, /login_id = \$1/);
});

test("Nunjucks templates compile", () => {
  const env = nunjucks.configure("templates", { autoescape: true });
  env.addFilter("string", (value) => String(value));
  env.addGlobal("url_for", () => "/test");
  const data = {
    session: { login_id: "7" },
    rows: [],
    users_without_reports: [],
    user: { user_id: 7, user_name: "User", support_category_name: "A", disabilities: [] },
    reports: [],
    form: {
      condition_score: "3", mood_score: "3", meal_intake_staple: "10", meal_intake_main: "10",
      support_category_id: "1", option: "1:1",
    },
    errors: [],
    users: [],
    categories: [{ support_category_id: 1 }],
    options: [{ disability_type_id: 1, grade_id: 1 }],
    disabilities: [],
  };
  for (const template of [
    "index.html", "user_detail.html", "report_form.html", "admin_users.html",
    "admin_user_form.html", "admin_disability_form.html",
  ]) {
    assert.doesNotThrow(() => env.render(template, data), template);
  }
});
