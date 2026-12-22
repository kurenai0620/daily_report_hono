import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import nunjucks from "nunjucks";
import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const SQL_DIR = path.join(ROOT_DIR, "sql", "queries");
const ADMIN_LOGIN_ID = "Admin";

const env = nunjucks.configure(path.join(ROOT_DIR, "templates"), {
  autoescape: true,
  noCache: process.env.NODE_ENV !== "production",
});
env.addFilter("string", (value) => String(value));

export function loadSql(filename) {
  let parameterIndex = 0;
  return fs.readFileSync(path.join(SQL_DIR, filename), "utf8")
    .trim()
    .replace(/%s/g, () => `$${++parameterIndex}`);
}

export function createPool() {
  const sslMode = process.env.PGSSLMODE || "require";
  const ssl = sslMode === "disable"
    ? false
    : { rejectUnauthorized: ["verify-full", "verify-ca"].includes(sslMode) };
  const pool = new pg.Pool({
    host: process.env.PGHOST,
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    ssl,
  });
  pool.on("error", (error) => {
    console.error("Unexpected PostgreSQL pool error:", error);
  });
  return pool;
}

const SQL = Object.fromEntries([
  "list_reports", "users_without_reports", "user_info", "user_reports", "insert_report",
  "admin_users", "admin_support_categories", "admin_user", "admin_insert_user",
  "admin_update_user", "admin_delete_user", "admin_user_disabilities",
  "admin_disability_options", "admin_disability", "admin_insert_disability",
  "admin_update_disability", "admin_delete_disability", "auth_lookup", "auth_schema",
].map((name) => [name, loadSql(`${name}.sql`)]));

const ADMIN_STATUS_MESSAGES = {
  "user-created": ["利用者を登録しました。", "success"],
  "user-updated": ["利用者情報を更新しました。", "success"],
  "user-deleted": ["利用者を削除しました。", "success"],
  "user-delete-blocked": ["障害情報または日報が紐付いているため削除できません。", "error"],
  "disability-saved": ["障害情報を保存しました。", "success"],
  "disability-deleted": ["障害情報を削除しました。", "success"],
};

function formatTimeHm(value) {
  if (value == null) return null;
  if (typeof value === "string") return value.trim().slice(0, 5);
  return null;
}

function normalizeReportRow(row) {
  return {
    ...row,
    report_date: row.report_date instanceof Date ? row.report_date.toISOString().slice(0, 10) : String(row.report_date ?? ""),
    recorded_at: row.recorded_at instanceof Date ? row.recorded_at.toLocaleString("ja-JP") : String(row.recorded_at ?? ""),
    bedtime_hm: formatTimeHm(row.bedtime),
    wake_up_hm: formatTimeHm(row.wake_up),
  };
}

function normalizeLoginId(raw) {
  const value = String(raw || "").trim();
  if (value === ADMIN_LOGIN_ID) return value;
  if (!/^[0-9]+$/.test(value)) return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return null;
  return String(id);
}

function parseOptionalFloat(raw, label, min, max, errors) {
  const value = String(raw || "").trim();
  if (!value) return null;
  const num = Number(value);
  if (!Number.isFinite(num)) {
    errors.push(`${label}は数値で入力してください。`);
    return null;
  }
  if (num < min || num > max) {
    errors.push(`${label}は ${min}〜${max} の範囲で入力してください。`);
    return null;
  }
  return Math.round(num * 10) / 10;
}

function parseOptionalInt(raw, label, min, max, errors) {
  const value = String(raw || "").trim();
  if (!value) return null;
  if (!/^[-+]?\d+$/.test(value)) {
    errors.push(`${label}は整数で入力してください。`);
    return null;
  }
  const num = Number(value);
  if (num < min || num > max) {
    errors.push(`${label}は ${min}〜${max} の範囲で入力してください。`);
    return null;
  }
  return num;
}

function parseRequiredInt(raw, label, min, max, errors) {
  const value = String(raw || "").trim();
  if (!/^[-+]?\d+$/.test(value)) {
    errors.push(`${label}を選択してください。`);
    return null;
  }
  const num = Number(value);
  if (num < min || num > max) {
    errors.push(`${label}は ${min}〜${max} の範囲で選択してください。`);
    return null;
  }
  return num;
}

function parseOptionalTime(raw, label, errors) {
  const value = String(raw || "").trim();
  if (!value) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) {
    errors.push(`${label}は HH:MM 形式で入力してください。`);
    return null;
  }
  return value.slice(0, 5);
}

function parseAdminId(raw, label, errors) {
  const value = String(raw || "").trim();
  if (!/^\d+$/.test(value) || Number(value) < 1) {
    errors.push(`${label}は1以上の整数で入力してください。`);
    return null;
  }
  return Number(value);
}

export function verifyWerkzeugHash(encoded, password) {
  const parts = encoded.split("$");
  if (parts.length !== 3) return false;
  const [method, salt, digest] = parts;
  let derived;
  if (method.startsWith("pbkdf2:")) {
    const [, algorithm, iterations] = method.split(":");
    const nodeAlgorithm = algorithm === "sha256" ? "sha256" : algorithm === "sha1" ? "sha1" : null;
    if (!nodeAlgorithm) return false;
    derived = crypto.pbkdf2Sync(password, salt, Number(iterations), Buffer.from(digest, "hex").length, nodeAlgorithm);
  } else if (method.startsWith("scrypt:")) {
    const [, n, r, p] = method.split(":").map((item) => item === "scrypt" ? item : Number(item));
    const keyLength = Buffer.from(digest, "hex").length;
    if (
      ![n, r, p].every(Number.isSafeInteger) ||
      n < 2 || n > 65536 || (n & (n - 1)) !== 0 ||
      r < 1 || r > 8 || p < 1 || p > 4 ||
      keyLength < 1 || keyLength > 128
    ) return false;
    derived = crypto.scryptSync(password, salt, keyLength, {
      N: n,
      r,
      p,
      maxmem: 128 * 1024 * 1024,
    });
  } else {
    return false;
  }
  const actual = Buffer.from(digest, "hex");
  return actual.length === derived.length && crypto.timingSafeEqual(actual, derived);
}

function signValue(value, secret) {
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function encodeSession(session, secret) {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${signValue(payload, secret)}`;
}

function decodeSession(value, secret) {
  if (!value) return {};
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra) return {};
  const expected = signValue(payload, secret);
  if (signature.length !== expected.length) return {};
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return {};
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

function safeText(value) {
  return String(value ?? "");
}

function render(name, data = {}) {
  return nunjucks.render(name, data);
}

async function formBody(c) {
  const body = await c.req.parseBody();
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [key, Array.isArray(value) ? value[0] : String(value)]));
}

export function createApp({ pool: suppliedPool } = {}) {
  const pool = suppliedPool || createPool();
  const secret = process.env.SECRET_KEY || crypto.randomBytes(32).toString("hex");
  const app = new Hono();

  const sessionFor = (c) => decodeSession(getCookie(c, "session"), secret);
  const setSession = (c, session) => setCookie(c, "session", encodeSession(session, secret), {
    httpOnly: true, sameSite: "Lax", path: "/", secure: process.env.COOKIE_SECURE === "true",
  });
  const clearSession = (c) => deleteCookie(c, "session", { path: "/" });

  env.addGlobal("url_for", (name, args = {}) => {
    const query = args.status ? `?status=${encodeURIComponent(args.status)}` : "";
    const routes = {
      static: (args.filename ? `/static/${args.filename}` : "/static"),
      login: "/login",
      logout: "/logout",
      index: "/",
      user_detail: `/user/${args.user_id}`,
      new_report: `/user/${args.user_id}/new`,
      admin_users: `/admin/users${query}`,
      admin_user_new: "/admin/users/new",
      admin_user_edit: `/admin/users/${args.user_id}/edit${query}`,
      admin_user_delete: `/admin/users/${args.user_id}/delete`,
      admin_disability_form: args.disability_id
        ? `/admin/users/${args.user_id}/disabilities/${args.disability_id}/edit`
        : `/admin/users/${args.user_id}/disabilities/new`,
      admin_disability_delete: `/admin/users/${args.user_id}/disabilities/${args.disability_id}/delete`,
    };
    return routes[name] || "/";
  });

  async function getUserProfile(client, userId) {
    const { rows } = await client.query(SQL.user_info, [userId]);
    if (!rows.length) return null;
    const profile = {
      user_id: rows[0].user_id,
      user_name: rows[0].user_name,
      support_category_name: rows[0].support_category_name,
      support_category_short: rows[0].support_category_short,
      disabilities: [],
    };
    for (const row of rows) {
      if (row.disability_type_name != null) {
        profile.disabilities.push({
          is_primary: Boolean(row.is_primary),
          disability_type_name: row.disability_type_name,
          certificate_type: row.certificate_type,
          grade_name: row.grade_name,
        });
      }
    }
    return profile;
  }

  function requireLogin(c) {
    const session = sessionFor(c);
    if (!session.login_id) return c.redirect("/login");
    return null;
  }

  function requireAdmin(c) {
    const session = sessionFor(c);
    if (!session.login_id) return c.redirect("/login");
    if (session.login_id !== ADMIN_LOGIN_ID) return c.text("Forbidden", 403);
    return null;
  }

  function requireUserAccess(c, userId) {
    const session = sessionFor(c);
    if (session.login_id !== ADMIN_LOGIN_ID && Number(session.user_id) !== Number(userId)) {
      return c.text("Forbidden", 403);
    }
    return null;
  }

  app.get("/login", (c) => c.html(render("login.html", { error: null, login_id: "" })));
  app.post("/login", async (c) => {
    const body = await formBody(c);
    const loginIdValue = safeText(body.login_id).trim();
    const loginId = normalizeLoginId(loginIdValue);
    const password = safeText(body.password);
    let account = null;
    if (loginId) {
      const { rows } = await pool.query(SQL.auth_lookup, [loginId]);
      account = rows[0] || null;
    }
    if (account && verifyWerkzeugHash(account.password_hash, password)) {
      const session = { login_id: account.login_id };
      if (account.user_id != null) session.user_id = account.user_id;
      setSession(c, session);
      return c.redirect("/");
    }
    return c.html(render("login.html", {
      error: "IDまたはパスワードが違います。",
      login_id: loginIdValue,
    }));
  });

  app.post("/logout", (c) => {
    clearSession(c);
    return c.redirect("/login");
  });

  app.get("/", async (c) => {
    const denied = requireLogin(c);
    if (denied) return denied;
    const session = sessionFor(c);
    if (session.login_id !== ADMIN_LOGIN_ID) return c.redirect(`/user/${session.user_id}`);
    const { rows } = await pool.query(SQL.list_reports);
    const { rows: usersWithoutReports } = await pool.query(SQL.users_without_reports);
    return c.html(render("index.html", {
      rows: rows.map(normalizeReportRow),
      users_without_reports: usersWithoutReports,
      session,
    }));
  });

  app.get("/user/:userId", async (c) => {
    const denied = requireLogin(c) || requireUserAccess(c, c.req.param("userId"));
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const client = await pool.connect();
    try {
      const profile = await getUserProfile(client, userId);
      if (!profile) return c.notFound();
      const { rows } = await client.query(SQL.user_reports, [userId]);
      return c.html(render("user_detail.html", {
        user: profile,
        reports: rows.map(normalizeReportRow),
        session: sessionFor(c),
      }));
    } finally {
      client.release();
    }
  });

  app.get("/user/:userId/new", async (c) => {
    const denied = requireLogin(c) || requireUserAccess(c, c.req.param("userId"));
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const now = new Date();
    const defaultForm = {
      report_date: new Date().toISOString().slice(0, 10),
      recorded_time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      body_temp_c: "", bp_systolic: "", bp_diastolic: "", pulse_bpm: "", spo2_pct: "",
      condition_score: "3", mood_score: "3", meal_intake_staple: "10", meal_intake_main: "10",
      bedtime: "", wake_up: "", memo: "",
    };
    const client = await pool.connect();
    try {
      const profile = await getUserProfile(client, userId);
      if (!profile) return c.notFound();
      return c.html(render("report_form.html", {
        user: profile, form: defaultForm, errors: [], session: sessionFor(c),
      }));
    } finally {
      client.release();
    }
  });

  app.post("/user/:userId/new", async (c) => {
    const denied = requireLogin(c) || requireUserAccess(c, c.req.param("userId"));
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const body = await formBody(c);
    const form = Object.fromEntries([
      "report_date", "recorded_time", "body_temp_c", "bp_systolic", "bp_diastolic",
      "pulse_bpm", "spo2_pct", "condition_score", "mood_score", "meal_intake_staple",
      "meal_intake_main", "bedtime", "wake_up", "memo",
    ].map((key) => [key, String(body[key] || "").trim()]));
    const errors = [];
    let reportDate = null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.report_date)) {
      errors.push("報告日の日付形式が正しくありません。");
    } else {
      reportDate = new Date(`${form.report_date}T00:00:00Z`);
      if (Number.isNaN(reportDate.valueOf())) errors.push("報告日の日付形式が正しくありません。");
    }
    let recordedAt = null;
    if (reportDate) {
      const timeText = form.recorded_time || "00:00";
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeText)) {
        errors.push("記録時刻は HH:MM 形式で入力してください。");
      } else {
        recordedAt = `${form.report_date} ${timeText}:00`;
      }
    }
    const values = [
      parseOptionalFloat(form.body_temp_c, "体温", 30, 45, errors),
      parseOptionalInt(form.bp_systolic, "収縮期血圧", 50, 300, errors),
      parseOptionalInt(form.bp_diastolic, "拡張期血圧", 30, 200, errors),
      parseOptionalInt(form.pulse_bpm, "脈拍", 20, 250, errors),
      parseOptionalInt(form.spo2_pct, "SpO2", 50, 100, errors),
      parseRequiredInt(form.condition_score, "体調（5段階）", 1, 5, errors),
      parseRequiredInt(form.mood_score, "気分（5段階）", 1, 5, errors),
      parseRequiredInt(form.meal_intake_staple, "主食摂取量（0〜10）", 0, 10, errors),
      parseRequiredInt(form.meal_intake_main, "主菜摂取量（0〜10）", 0, 10, errors),
      parseOptionalTime(form.bedtime, "就寝時刻", errors),
      parseOptionalTime(form.wake_up, "起床時刻", errors),
    ];
    const client = await pool.connect();
    try {
      const profile = await getUserProfile(client, userId);
      if (!profile) return c.notFound();
      if (!errors.length) {
        await client.query(SQL.insert_report, [
          userId, form.report_date, recordedAt, ...values, form.memo || null,
        ]);
        return c.redirect(`/user/${userId}`);
      }
      return c.html(render("report_form.html", {
        user: profile, form, errors, session: sessionFor(c),
      }));
    } finally {
      client.release();
    }
  });

  app.get("/admin/users", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const { rows: users } = await pool.query(SQL.admin_users);
    const pair = ADMIN_STATUS_MESSAGES[c.req.query("status")] || [null, null];
    return c.html(render("admin_users.html", {
      users, status_message: pair[0], status_type: pair[1], session: sessionFor(c),
    }));
  });

  app.get("/admin/users/new", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const { rows: categories } = await pool.query(SQL.admin_support_categories);
    return c.html(render("admin_user_form.html", {
      user: null, categories, form: { user_id: "", user_name: "", support_category_id: "" },
      errors: [], status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  app.post("/admin/users/new", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const body = await formBody(c);
    const form = {
      user_id: String(body.user_id || "").trim(),
      user_name: String(body.user_name || "").trim(),
      support_category_id: String(body.support_category_id || "").trim(),
    };
    const errors = [];
    const userId = parseAdminId(form.user_id, "利用者ID", errors);
    if (!form.user_name) errors.push("氏名を入力してください。");
    else if (form.user_name.length > 100) errors.push("氏名は100文字以内で入力してください。");
    const categoryId = parseAdminId(form.support_category_id, "支援区分", errors);
    const { rows: categories } = await pool.query(SQL.admin_support_categories);
    if (categoryId != null && !categories.some((row) => row.support_category_id === categoryId)) {
      errors.push("選択した支援区分が見つかりません。");
    }
    if (!errors.length) {
      try {
        await pool.query(SQL.admin_insert_user, [userId, form.user_name, categoryId]);
        return c.redirect("/admin/users?status=user-created");
      } catch (error) {
        if (error.code === "23505") errors.push("この利用者IDは既に登録されています。");
        else throw error;
      }
    }
    return c.html(render("admin_user_form.html", {
      user: null, categories, form, errors, status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  async function appRouteAdminUserEdit(c) {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const { rows: users } = await pool.query(SQL.admin_user, [userId]);
    if (!users.length) return c.notFound();
    const user = users[0];
    const [{ rows: categories }, { rows: disabilities }] = await Promise.all([
      pool.query(SQL.admin_support_categories),
      pool.query(SQL.admin_user_disabilities, [userId]),
    ]);
    const pair = ADMIN_STATUS_MESSAGES[c.req.query("status")] || [null, null];
    return c.html(render("admin_user_form.html", {
      user, disabilities, categories,
      form: {
        user_id: String(user.user_id),
        user_name: user.user_name,
        support_category_id: String(user.support_category_id),
      },
      errors: [], status_message: pair[0], status_type: pair[1], session: sessionFor(c),
    }));
  }

  app.get("/admin/users/:userId/edit", appRouteAdminUserEdit);
  app.post("/admin/users/:userId/edit", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const { rows: users } = await pool.query(SQL.admin_user, [userId]);
    if (!users.length) return c.notFound();
    const user = users[0];
    const body = await formBody(c);
    const form = {
      user_id: String(userId),
      user_name: String(body.user_name || "").trim(),
      support_category_id: String(body.support_category_id || "").trim(),
    };
    const errors = [];
    if (!form.user_name) errors.push("氏名を入力してください。");
    else if (form.user_name.length > 100) errors.push("氏名は100文字以内で入力してください。");
    const categoryId = parseAdminId(form.support_category_id, "支援区分", errors);
    const { rows: categories } = await pool.query(SQL.admin_support_categories);
    if (categoryId != null && !categories.some((row) => row.support_category_id === categoryId)) {
      errors.push("選択した支援区分が見つかりません。");
    }
    if (!errors.length) {
      await pool.query(SQL.admin_update_user, [form.user_name, categoryId, userId]);
      return c.redirect(`/admin/users/${userId}/edit?status=user-updated`);
    }
    const { rows: disabilities } = await pool.query(SQL.admin_user_disabilities, [userId]);
    return c.html(render("admin_user_form.html", {
      user, disabilities, categories, form, errors, status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  app.post("/admin/users/:userId/delete", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    let status = "user-deleted";
    try {
      const result = await pool.query(SQL.admin_delete_user, [userId]);
      if (result.rowCount === 0) return c.notFound();
    } catch (error) {
      if (error.code === "23503") status = "user-delete-blocked";
      else throw error;
    }
    return c.redirect(`/admin/users?status=${status}`);
  });

  app.get("/admin/users/:userId/disabilities/new", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const { rows: users } = await pool.query(SQL.admin_user, [userId]);
    if (!users.length) return c.notFound();
    const { rows: options } = await pool.query(SQL.admin_disability_options);
    return c.html(render("admin_disability_form.html", {
      user: users[0], disability: null, options,
      form: { user_disability_id: "", option: "", is_primary: false },
      errors: [], status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  app.post("/admin/users/:userId/disabilities/new", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const { rows: users } = await pool.query(SQL.admin_user, [userId]);
    if (!users.length) return c.notFound();
    const body = await formBody(c);
    const form = {
      user_disability_id: String(body.user_disability_id || "").trim(),
      option: String(body.option || "").trim(),
      is_primary: body.is_primary === "on",
    };
    const errors = [];
    const recordId = parseAdminId(form.user_disability_id, "障害情報ID", errors);
    const { rows: options } = await pool.query(SQL.admin_disability_options);
    const selected = options.find((row) => form.option === `${row.disability_type_id}:${row.grade_id}`);
    if (!selected) errors.push("障害種別と等級を選択してください。");
    if (!errors.length) {
      await pool.query(SQL.admin_insert_disability, [
        recordId, userId, selected.disability_type_id, selected.grade_id, form.is_primary,
      ]);
      return c.redirect(`/admin/users/${userId}/edit?status=disability-saved`);
    }
    return c.html(render("admin_disability_form.html", {
      user: users[0], disability: null, options, form, errors,
      status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  app.get("/admin/users/:userId/disabilities/:disabilityId/edit", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const disabilityId = Number(c.req.param("disabilityId"));
    const { rows: users } = await pool.query(SQL.admin_user, [userId]);
    if (!users.length) return c.notFound();
    const { rows: disabilities } = await pool.query(SQL.admin_disability, [disabilityId, userId]);
    if (!disabilities.length) return c.notFound();
    const disability = disabilities[0];
    const { rows: options } = await pool.query(SQL.admin_disability_options);
    return c.html(render("admin_disability_form.html", {
      user: users[0], disability, options,
      form: {
        user_disability_id: String(disability.user_disability_id),
        option: `${disability.disability_type_id}:${disability.grade_id}`,
        is_primary: Boolean(disability.is_primary),
      },
      errors: [], status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  app.post("/admin/users/:userId/disabilities/:disabilityId/edit", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const disabilityId = Number(c.req.param("disabilityId"));
    const { rows: users } = await pool.query(SQL.admin_user, [userId]);
    if (!users.length) return c.notFound();
    const body = await formBody(c);
    const form = {
      user_disability_id: String(disabilityId),
      option: String(body.option || "").trim(),
      is_primary: body.is_primary === "on",
    };
    const errors = [];
    const { rows: options } = await pool.query(SQL.admin_disability_options);
    const selected = options.find((row) => form.option === `${row.disability_type_id}:${row.grade_id}`);
    if (!selected) errors.push("障害種別と等級を選択してください。");
    if (!errors.length) {
      await pool.query(SQL.admin_update_disability, [
        selected.disability_type_id, selected.grade_id, form.is_primary, disabilityId, userId,
      ]);
      return c.redirect(`/admin/users/${userId}/edit?status=disability-saved`);
    }
    return c.html(render("admin_disability_form.html", {
      user: users[0], disability: null, options, form, errors,
      status_message: null, status_type: null, session: sessionFor(c),
    }));
  });

  app.post("/admin/users/:userId/disabilities/:disabilityId/delete", async (c) => {
    const denied = requireAdmin(c);
    if (denied) return denied;
    const userId = Number(c.req.param("userId"));
    const disabilityId = Number(c.req.param("disabilityId"));
    const result = await pool.query(SQL.admin_delete_disability, [disabilityId, userId]);
    if (result.rowCount === 0) return c.notFound();
    return c.redirect(`/admin/users/${userId}/edit?status=disability-deleted`);
  });

  return app;
}
