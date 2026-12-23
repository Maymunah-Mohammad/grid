import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { OAuth2Client } from 'google-auth-library';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

// Load local .env if present (Railway injects env vars directly)
const envPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // ignore if already loaded
  }
}

const PORT = Number(process.env.PORT || 3011);
const IS_PROD = process.env.NODE_ENV === 'production';
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const APPLE_CLIENT_ID = (process.env.APPLE_CLIENT_ID || '').trim();
const HUAWEI_CLIENT_ID = (process.env.HUAWEI_CLIENT_ID || '').trim();
const MOYASAR_PUBLISHABLE_KEY = (process.env.MOYASAR_PUBLISHABLE_KEY || '').trim();
const MOYASAR_SECRET_KEY = (process.env.MOYASAR_SECRET_KEY || '').trim();
const MOYASAR_IS_TEST = MOYASAR_PUBLISHABLE_KEY.startsWith('pk_test_');
const DEFAULT_SITE_URL = 'https://grid-production-8bce75cc.up.railway.app';
const PUBLIC_SITE_URL = (process.env.PUBLIC_SITE_URL || DEFAULT_SITE_URL).trim().replace(/\/+$/, '');
const MARKETING_CONFIG = {
  publicSiteUrl: PUBLIC_SITE_URL,
  ga4Id: (process.env.GA4_MEASUREMENT_ID || '').trim(),
  clarityId: (process.env.CLARITY_PROJECT_ID || '').trim(),
  tiktokPixelId: (process.env.TIKTOK_PIXEL_ID || '').trim(),
  snapPixelId: (process.env.SNAP_PIXEL_ID || '').trim(),
  metaPixelId: (process.env.META_PIXEL_ID || '').trim(),
  xPixelId: (process.env.X_PIXEL_ID || '').trim(),
};
const PLAN_PRICES_HALALAS = {
  monthly_trial: 3500, // 35 SAR VAT-inclusive
  annual: 28500, // 285 SAR VAT-inclusive
};
const AI_QUOTA_LIMITS = {
  monthly_trial: 50, // 50 AI analyses / month
  annual: 300, // 300 AI analyses / year
};
const AI_COOLDOWN_MS = 20000; // 20s anti-double-click guard
const aiLastCallAt = new Map();
const OWNER_EMAILS = (process.env.ALLOWED_EMAILS || process.env.OWNER_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

function isOwnerEmail(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) return false;
  if (OWNER_EMAILS.length > 0) return OWNER_EMAILS.includes(email);
  return !IS_PROD && email === 'wr.maymunah@gmail.com';
}
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(GEMINI_API_KEY || GOOGLE_CLIENT_ID || 'local-dev-session-secret')
    .digest('hex');

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const LOCAL_USERS_PATH = path.join(__dirname, '.local-users.json');
const LOCAL_FEEDBACK_PATH = path.join(__dirname, '.local-feedback.json');
const LOCAL_CONTACTS_PATH = path.join(__dirname, '.local-contacts.json');
const LOCAL_PAYMENTS_PATH = path.join(__dirname, '.local-payments.json');
const LOCAL_AI_USAGE_PATH = path.join(__dirname, '.local-ai-usage.json');
const LOCAL_MARKETING_EVENTS_PATH = path.join(__dirname, '.local-marketing-events.json');

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

// PostgreSQL pool (enabled when DATABASE_URL is provided on Railway)
let pool = null;
let dbReady = false;

function readLocalUsers() {
  try {
    if (fs.existsSync(LOCAL_USERS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_USERS_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore corrupt local file
  }
  return {};
}

function writeLocalUsers(map) {
  try {
    fs.writeFileSync(LOCAL_USERS_PATH, JSON.stringify(map, null, 2), 'utf-8');
  } catch {
    // ignore local write errors
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  return actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function formatPublicUser(record) {
  if (!record) return null;
  const email = String(record.email || '').toLowerCase();
  const isOwner = isOwnerEmail(email);
  const plan = isOwner && (!record.plan || record.plan === 'none') ? 'annual' : record.plan || 'none';
  const planExpiresAt = record.plan_expires_at || record.planExpiresAt || null;
  const notExpired = !planExpiresAt || Date.parse(planExpiresAt) > Date.now();
  const isSubscribed = (plan === 'monthly_trial' || plan === 'annual') && notExpired;
  const maxProjects = isSubscribed ? (plan === 'annual' ? null : 1) : 0;

  return {
    email,
    name: record.name || email,
    picture: record.picture || '',
    provider: record.provider || 'email',
    plan: isSubscribed ? plan : 'none',
    planExpiresAt: isSubscribed ? planExpiresAt : null,
    isSubscribed,
    isOwner,
    maxProjects,
  };
}

async function getUserByEmail(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) return null;
  if (dbReady && pool) {
    const res = await pool.query('SELECT * FROM grid_users WHERE email = $1', [email]);
    return res.rows[0] || null;
  }
  const map = readLocalUsers();
  return map[email] || null;
}

async function upsertUser(user) {
  const email = String(user.email || '').trim().toLowerCase();
  const isOwner = isOwnerEmail(email);
  const existing = await getUserByEmail(email);
  const nextPlan =
    user.plan !== undefined
      ? user.plan
      : existing?.plan && existing.plan !== 'none'
        ? existing.plan
        : isOwner
          ? 'annual'
          : 'none';
  const nextExpires =
    user.planExpiresAt !== undefined
      ? user.planExpiresAt
      : existing?.plan_expires_at || existing?.planExpiresAt || null;

  const record = {
    email,
    name: user.name || existing?.name || email,
    picture: user.picture ?? existing?.picture ?? '',
    provider: user.provider || existing?.provider || 'email',
    password_hash: user.passwordHash ?? existing?.password_hash ?? null,
    plan: nextPlan,
    plan_expires_at: nextExpires,
  };

  if (dbReady && pool) {
    await pool.query(
      `INSERT INTO grid_users (email, name, picture, provider, password_hash, plan, plan_expires_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (email) DO UPDATE SET
         name = EXCLUDED.name,
         picture = COALESCE(NULLIF(EXCLUDED.picture, ''), grid_users.picture),
         provider = EXCLUDED.provider,
         password_hash = COALESCE(EXCLUDED.password_hash, grid_users.password_hash),
         plan = EXCLUDED.plan,
         plan_expires_at = EXCLUDED.plan_expires_at,
         updated_at = NOW()`,
      [
        record.email,
        record.name,
        record.picture,
        record.provider,
        record.password_hash,
        record.plan,
        record.plan_expires_at,
      ]
    );
    return await getUserByEmail(email);
  }

  const map = readLocalUsers();
  map[email] = record;
  writeLocalUsers(map);
  return record;
}

async function initDatabase() {
  if (!DATABASE_URL) return;
  try {
    pool = new pg.Pool({
      connectionString: DATABASE_URL,
      ssl: DATABASE_URL.includes('railway.internal')
        ? false
        : DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: false },
    });
    await pool.query(`
      CREATE TABLE IF NOT EXISTS grid_users (
        email TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        picture TEXT NOT NULL DEFAULT '',
        provider TEXT NOT NULL DEFAULT 'email',
        password_hash TEXT,
        plan TEXT NOT NULL DEFAULT 'none',
        plan_expires_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS grid_projects (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_grid_projects_owner
        ON grid_projects (owner_email, updated_at DESC);
      CREATE TABLE IF NOT EXISTS grid_seeds (
        seed_key TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS grid_feedback (
        id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        project_id TEXT NOT NULL,
        project_name TEXT NOT NULL DEFAULT '',
        rating TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_grid_feedback_created
        ON grid_feedback (created_at DESC);
      CREATE TABLE IF NOT EXISTS grid_contacts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS grid_payments (
        payment_id TEXT PRIMARY KEY,
        user_email TEXT NOT NULL,
        plan TEXT NOT NULL,
        amount_halalas INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'SAR',
        status TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'test',
        verified_by_server BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS grid_ai_usage (
        user_email TEXT NOT NULL,
        period_key TEXT NOT NULL,
        used_count INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_email, period_key)
      );
      CREATE TABLE IF NOT EXISTS grid_marketing_events (
        id TEXT PRIMARY KEY,
        event_name TEXT NOT NULL,
        session_id TEXT NOT NULL DEFAULT '',
        path TEXT NOT NULL DEFAULT '/',
        utm_source TEXT NOT NULL DEFAULT '',
        utm_medium TEXT NOT NULL DEFAULT '',
        utm_campaign TEXT NOT NULL DEFAULT '',
        referrer TEXT NOT NULL DEFAULT '',
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_grid_marketing_events_created
        ON grid_marketing_events (created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_grid_marketing_events_name
        ON grid_marketing_events (event_name, created_at DESC);
    `);

    // One-time seed for the user's Pilates Studio project in cloud PostgreSQL
    const primaryOwner = OWNER_EMAILS[0];
    if (primaryOwner) {
      const seedRes = await pool.query(
        'SELECT 1 FROM grid_seeds WHERE seed_key = $1',
        ['pilates_studio_v1']
      );
      if (seedRes.rowCount === 0) {
        const pilatesProject = {
          id: 'proj_pilates_studio',
          name: 'استديو البيلاتس',
          idea: 'استديو بيلاتس متخصص — جاهز لاختيار نقاط ميزان الـ 30 وتقييم توازن الاستراتيجية.',
          stage: 'idea',
          checkedItems: [],
          reasons: {},
          createdAt: '2026-12-17T11:30:00.000Z',
        };
        await pool.query(
          `INSERT INTO grid_projects (id, owner_email, data, updated_at)
           VALUES ($1, $2, $3::jsonb, NOW())
           ON CONFLICT (id) DO NOTHING`,
          [pilatesProject.id, primaryOwner, JSON.stringify(pilatesProject)]
        );
        await pool.query(
          `INSERT INTO grid_seeds (seed_key) VALUES ($1) ON CONFLICT DO NOTHING`,
          ['pilates_studio_v1']
        );
        console.log('[db] Seeded initial project "استديو البيلاتس" for primary owner.');
      }
    }

    dbReady = true;
    console.log('[db] PostgreSQL connected and grid_users + grid_projects tables ready.');
  } catch (err) {
    console.error('[db] Failed to initialize PostgreSQL:', err);
    dbReady = false;
  }
}

// ==================== SIGNED SESSION COOKIES ====================
const COOKIE_NAME = 'grid_session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function signSession(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!parsed?.email || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return {
      email: parsed.email.toLowerCase(),
      name: parsed.name || parsed.email,
      picture: parsed.picture || '',
    };
  } catch {
    return null;
  }
}

function setSessionCookie(res, user) {
  const token = signSession({
    email: user.email,
    name: user.name,
    picture: user.picture || '',
    exp: Date.now() + SESSION_MAX_AGE_MS,
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE_MS,
    path: '/',
  });
}

async function resolveSessionUser(req) {
  const raw = verifySession(req.cookies?.[COOKIE_NAME]);
  if (!raw) return null;
  const record = await getUserByEmail(raw.email);
  if (record) return formatPublicUser(record);
  const created = await upsertUser({
    email: raw.email,
    name: raw.name,
    picture: raw.picture,
    provider: 'google',
  });
  return formatPublicUser(created);
}

async function requireAuth(req, res, next) {
  try {
    const user = await resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
    }
    req.user = user;
    return next();
  } catch (err) {
    console.error('[auth] Session resolve error:', err);
    return res.status(500).json({ error: 'تعذر التحقق من الجلسة.' });
  }
}

async function requireSubscribed(req, res, next) {
  return requireAuth(req, res, () => {
    if (!req.user?.isSubscribed) {
      return res.status(402).json({
        error: 'يرجى اختيار باقة وإتمام الاشتراك أولاً للوصول إلى المشاريع.',
      });
    }
    return next();
  });
}

async function requireOwner(req, res, next) {
  return requireAuth(req, res, () => {
    if (!isOwnerEmail(req.user?.email)) {
      return res.status(403).json({
        error: 'هذه الصفحة مخصّصة لإدارة المنصة فقط.',
      });
    }
    return next();
  });
}

// ==================== EXPRESS APP ====================
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// Healthcheck
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    db: dbReady,
    auth: true,
    googleAuth: Boolean(GOOGLE_CLIENT_ID),
    ai: Boolean(GEMINI_API_KEY),
  });
});

// Legacy status check compatibility
app.get('/api/ai-status', (_req, res) => {
  res.json({ serverKeyConfigured: Boolean(GEMINI_API_KEY) });
});

// Auth status
app.get('/api/auth/me', async (req, res) => {
  try {
    const user = await resolveSessionUser(req);
    const aiQuota = user ? await getUserAiQuota(user) : null;
    res.json({
      authEnabled: true,
      googleClientId: GOOGLE_CLIENT_ID,
      appleConfigured: Boolean(APPLE_CLIENT_ID),
      huaweiConfigured: Boolean(HUAWEI_CLIENT_ID),
      moyasarPublishableKey: MOYASAR_PUBLISHABLE_KEY,
      moyasarTestMode: MOYASAR_IS_TEST,
      moyasarServerVerifyReady: Boolean(MOYASAR_SECRET_KEY),
      user,
      aiQuota,
      cloudEnabled: dbReady,
      aiReady: Boolean(GEMINI_API_KEY),
      marketingConfig: MARKETING_CONFIG,
    });
  } catch (err) {
    console.error('[auth] /me error:', err);
    res.status(500).json({ error: 'تعذر قراءة حالة الجلسة.' });
  }
});

// Email + Password Registration
app.post('/api/auth/register', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'يرجى كتابة الاسم الكامل.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
  }

  try {
    const existing = await getUserByEmail(email);
    if (existing) {
      return res.status(409).json({
        error: 'هذا البريد مسجّل مسبقاً — يرجى تسجيل الدخول به أو استخدام بريد آخر.',
      });
    }

    const record = await upsertUser({
      email,
      name,
      provider: 'email',
      passwordHash: hashPassword(password),
    });
    const publicUser = formatPublicUser(record);
    setSessionCookie(res, publicUser);
    return res.status(201).json({ user: publicUser });
  } catch (err) {
    console.error('[auth] register error:', err);
    return res.status(500).json({ error: 'تعذر إنشاء الحساب حالياً.' });
  }
});

// Email + Password Login
app.post('/api/auth/login', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
  }

  try {
    const existing = await getUserByEmail(email);
    if (!existing || !existing.password_hash || !verifyPassword(password, existing.password_hash)) {
      return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
    }
    const publicUser = formatPublicUser(existing);
    setSessionCookie(res, publicUser);
    return res.json({ user: publicUser });
  } catch (err) {
    console.error('[auth] login error:', err);
    return res.status(500).json({ error: 'تعذر تسجيل الدخول حالياً.' });
  }
});

// Verify Google Sign-In ID Token
app.post('/api/auth/google', async (req, res) => {
  if (!googleClient || !GOOGLE_CLIENT_ID) {
    return res.status(400).json({ error: 'لم يتم تفعيل تسجيل الدخول بـ Google على هذا الخادم المحلي.' });
  }

  const credential = typeof req.body?.credential === 'string' ? req.body.credential.trim() : '';
  if (!credential) {
    return res.status(400).json({ error: 'بيانات الدخول غير مكتملة.' });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) {
      return res.status(401).json({ error: 'تعذر التحقق من بريد Google.' });
    }

    const email = payload.email.toLowerCase();
    const record = await upsertUser({
      email,
      name: payload.name || email,
      picture: payload.picture || '',
      provider: 'google',
    });
    const publicUser = formatPublicUser(record);
    setSessionCookie(res, publicUser);
    return res.json({ user: publicUser });
  } catch (err) {
    console.error('[auth] Google token verification failed:', err);
    return res.status(401).json({ error: 'فشل التحقق من جلسة Google. حاول مرة أخرى.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: 'lax',
    path: '/',
  });
  res.json({ ok: true });
});

// Permanently delete the authenticated user's own account and all projects
app.delete('/api/auth/account', requireAuth, async (req, res) => {
  const email = req.user.email.toLowerCase();
  try {
    if (dbReady && pool) {
      await pool.query('DELETE FROM grid_projects WHERE owner_email = $1', [email]);
      await pool.query('DELETE FROM grid_ai_usage WHERE user_email = $1', [email]);
      await pool.query('DELETE FROM grid_users WHERE email = $1', [email]);
    } else {
      const users = readLocalUsers();
      if (users[email]) {
        delete users[email];
        writeLocalUsers(users);
      }
      const usage = readLocalAiUsage();
      let usageChanged = false;
      for (const key of Object.keys(usage)) {
        if (key.startsWith(`${email}::`)) {
          delete usage[key];
          usageChanged = true;
        }
      }
      if (usageChanged) writeLocalAiUsage(usage);
    }

    aiLastCallAt.delete(email);
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      secure: IS_PROD,
      sameSite: 'lax',
      path: '/',
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error('[auth] delete account error:', err);
    return res.status(500).json({ error: 'تعذر حذف الحساب حالياً. حاول مرة أخرى.' });
  }
});

// ==================== BILLING / SUBSCRIPTION ACTIVATION ====================
function readLocalPayments() {
  try {
    if (fs.existsSync(LOCAL_PAYMENTS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_PAYMENTS_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore corrupt local file
  }
  return {};
}

function writeLocalPayments(map) {
  try {
    fs.writeFileSync(LOCAL_PAYMENTS_PATH, JSON.stringify(map, null, 2), 'utf-8');
  } catch (err) {
    console.error('[payments] Failed writing local payments:', err);
  }
}

async function getRecordedPayment(paymentId) {
  if (dbReady && pool) {
    const res = await pool.query(
      'SELECT payment_id, user_email, plan, amount_halalas, status FROM grid_payments WHERE payment_id = $1',
      [paymentId]
    );
    return res.rows[0] || null;
  }
  const map = readLocalPayments();
  return map[paymentId] || null;
}

async function recordPayment(entry) {
  if (dbReady && pool) {
    await pool.query(
      `INSERT INTO grid_payments (payment_id, user_email, plan, amount_halalas, currency, status, mode, verified_by_server)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (payment_id) DO NOTHING`,
      [
        entry.payment_id,
        entry.user_email,
        entry.plan,
        entry.amount_halalas,
        entry.currency,
        entry.status,
        entry.mode,
        entry.verified_by_server,
      ]
    );
    return;
  }
  const map = readLocalPayments();
  map[entry.payment_id] = entry;
  writeLocalPayments(map);
}

app.post('/api/billing/moyasar/confirm', requireAuth, async (req, res) => {
  const paymentId = typeof req.body?.paymentId === 'string' ? req.body.paymentId.trim() : '';
  const plan = req.body?.plan === 'annual' ? 'annual' : req.body?.plan === 'monthly_trial' ? 'monthly_trial' : null;
  const callbackStatus = typeof req.body?.status === 'string' ? req.body.status.trim().toLowerCase() : '';

  if (!paymentId || paymentId.length < 6) {
    return res.status(400).json({ error: 'معرّف عملية الدفع مفقود أو غير صالح.' });
  }
  if (!plan) {
    return res.status(400).json({ error: 'يرجى اختيار باقة صالحة (الشهرية أو السنوية).' });
  }
  if (!MOYASAR_PUBLISHABLE_KEY) {
    return res.status(503).json({ error: 'بوابة الدفع ميسّر غير مفعّلة في إعدادات السيرفر بعد.' });
  }

  const expectedHalalas = PLAN_PRICES_HALALAS[plan];

  try {
    // Prevent replaying another user's payment ID
    const existing = await getRecordedPayment(paymentId);
    if (existing && existing.user_email !== req.user.email) {
      return res.status(403).json({ error: 'معرّف عملية الدفع هذا مستخدم لحساب آخر.' });
    }

    let verifiedByServer = false;
    let finalStatus = callbackStatus || 'unknown';
    let paidAmount = expectedHalalas;
    let paidCurrency = 'SAR';

    if (MOYASAR_SECRET_KEY) {
      const auth = Buffer.from(`${MOYASAR_SECRET_KEY}:`).toString('base64');
      const moyasarRes = await fetch(
        `https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`,
        {
          headers: { Authorization: `Basic ${auth}` },
        }
      );
      const payment = await moyasarRes.json().catch(() => ({}));
      if (!moyasarRes.ok) {
        const msg = payment?.message || 'تعذر التحقق من عملية الدفع لدى ميسّر.';
        return res.status(402).json({ error: msg });
      }
      finalStatus = String(payment?.status || '').toLowerCase();
      paidAmount = Number(payment?.amount || 0);
      paidCurrency = String(payment?.currency || '').toUpperCase();

      if (finalStatus !== 'paid') {
        const reason = payment?.source?.message || 'لم تكتمل عملية الدفع بنجاح.';
        return res.status(402).json({ error: `لم يكتمل الدفع (${reason}).` });
      }
      if (paidAmount !== expectedHalalas || paidCurrency !== 'SAR') {
        return res.status(400).json({
          error: 'قيمة المبلغ المدفوع لا تطابق سعر الباقة المختارة.',
        });
      }
      verifiedByServer = true;
    } else {
      // Live payments MUST NEVER be activated without MOYASAR_SECRET_KEY verification
      if (!MOYASAR_IS_TEST) {
        return res.status(503).json({
          error: 'التحقق السيرفري من ميسّر (MOYASAR_SECRET_KEY) غير مضاف لوضع الإنتاج.',
        });
      }
      if (callbackStatus !== 'paid') {
        return res.status(402).json({
          error: 'لم تكتمل عملية الدفع التجريبية. تأكد من استخدام بطاقة اختبار ميسّر والموافقة في شاشة 3DS.',
        });
      }
    }

    await recordPayment({
      payment_id: paymentId,
      user_email: req.user.email,
      plan,
      amount_halalas: paidAmount,
      currency: paidCurrency,
      status: finalStatus,
      mode: MOYASAR_IS_TEST ? 'test' : 'live',
      verified_by_server: verifiedByServer,
      created_at: new Date().toISOString(),
    });

    const durationDays = plan === 'annual' ? 365 : 30;
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
    const updated = await upsertUser({
      email: req.user.email,
      name: req.user.name,
      picture: req.user.picture,
      provider: req.user.provider,
      plan,
      planExpiresAt: expiresAt,
    });
    const publicUser = formatPublicUser(updated);
    setSessionCookie(res, publicUser);
    return res.json({ user: publicUser, verifiedByServer, mode: MOYASAR_IS_TEST ? 'test' : 'live' });
  } catch (err) {
    console.error('[billing] moyasar confirm error:', err);
    return res.status(500).json({ error: 'حدث خطأ أثناء تأكيد الدفع مع ميسّر. حاول مرة أخرى.' });
  }
});

app.post('/api/billing/activate', requireAuth, async (req, res) => {
  // Disable simulated bypass once live Moyasar payments are configured
  if (MOYASAR_PUBLISHABLE_KEY && !MOYASAR_IS_TEST) {
    return res.status(403).json({ error: 'يرجى إتمام الدفع عبر بوابة ميسّر.' });
  }
  const plan = req.body?.plan === 'annual' ? 'annual' : req.body?.plan === 'monthly_trial' ? 'monthly_trial' : null;
  if (!plan) {
    return res.status(400).json({ error: 'يرجى اختيار باقة صالحة (الشهرية أو السنوية).' });
  }

  const durationDays = plan === 'annual' ? 365 : 30;
  const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

  try {
    const updated = await upsertUser({
      email: req.user.email,
      name: req.user.name,
      picture: req.user.picture,
      provider: req.user.provider,
      plan,
      planExpiresAt: expiresAt,
    });
    const publicUser = formatPublicUser(updated);
    setSessionCookie(res, publicUser);
    return res.json({ user: publicUser });
  } catch (err) {
    console.error('[billing] activate error:', err);
    return res.status(500).json({ error: 'تعذر تفعيل الباقة حالياً.' });
  }
});

// ==================== CLOUD PROJECTS CRUD ====================
app.get('/api/projects', requireSubscribed, async (req, res) => {
  if (!dbReady || !pool) {
    return res.json({ projects: [], cloudEnabled: false });
  }
  try {
    const result = await pool.query(
      'SELECT data FROM grid_projects WHERE owner_email = $1 ORDER BY updated_at DESC',
      [req.user.email]
    );
    return res.json({
      projects: result.rows.map((r) => r.data),
      cloudEnabled: true,
    });
  } catch (err) {
    console.error('[projects] GET error:', err);
    return res.status(500).json({ error: 'تعذر تحميل المشاريع من قاعدة البيانات.' });
  }
});

app.put('/api/projects/:id', requireSubscribed, async (req, res) => {
  if (!dbReady || !pool) {
    return res.json({ ok: true, cloudEnabled: false });
  }
  const project = req.body;
  const projectId = String(req.params.id || project?.id || '').trim();
  if (!projectId || !project || typeof project !== 'object') {
    return res.status(400).json({ error: 'بيانات المشروع غير صالحة.' });
  }

  try {
    // Ensure ownership if row already exists
    const existing = await pool.query('SELECT owner_email FROM grid_projects WHERE id = $1', [projectId]);
    if (existing.rows.length > 0 && existing.rows[0].owner_email !== req.user.email) {
      return res.status(403).json({ error: 'غير مصرّح بتعديل هذا المشروع.' });
    }

    // Enforce 1-project limit for monthly trial plan when creating a new project
    if (existing.rows.length === 0 && req.user.maxProjects !== null) {
      const countRes = await pool.query(
        'SELECT COUNT(*)::int AS cnt FROM grid_projects WHERE owner_email = $1',
        [req.user.email]
      );
      if ((countRes.rows[0]?.cnt ?? 0) >= req.user.maxProjects) {
        return res.status(403).json({
          error:
            'الباقة الشهرية (35 ريال) تتيح مشروعاً واحداً فقط. يمكنك الترقية إلى الباقة السنوية (285 ريال) لعدد غير محدود من المشاريع.',
        });
      }
    }

    await pool.query(
      `INSERT INTO grid_projects (id, owner_email, data, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [projectId, req.user.email, JSON.stringify({ ...project, id: projectId })]
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error('[projects] PUT error:', err);
    return res.status(500).json({ error: 'تعذر حفظ المشروع في قاعدة البيانات.' });
  }
});

app.post('/api/projects/import', requireSubscribed, async (req, res) => {
  if (!dbReady || !pool) {
    return res.json({ imported: 0, cloudEnabled: false });
  }
  const incoming = Array.isArray(req.body?.projects) ? req.body.projects : [];
  let imported = 0;
  try {
    for (const proj of incoming) {
      if (!proj?.id || !proj?.name) continue;
      const existing = await pool.query('SELECT owner_email FROM grid_projects WHERE id = $1', [proj.id]);
      if (existing.rows.length > 0 && existing.rows[0].owner_email !== req.user.email) continue;
      await pool.query(
        `INSERT INTO grid_projects (id, owner_email, data, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
        [proj.id, req.user.email, JSON.stringify(proj)]
      );
      imported += 1;
    }
    return res.json({ imported, cloudEnabled: true });
  } catch (err) {
    console.error('[projects] IMPORT error:', err);
    return res.status(500).json({ error: 'تعذر استيراد المشاريع.' });
  }
});

app.delete('/api/projects/:id', requireSubscribed, async (req, res) => {
  if (!dbReady || !pool) {
    return res.json({ ok: true, cloudEnabled: false });
  }
  try {
    await pool.query('DELETE FROM grid_projects WHERE id = $1 AND owner_email = $2', [
      req.params.id,
      req.user.email,
    ]);
    return res.json({ ok: true });
  } catch (err) {
    console.error('[projects] DELETE error:', err);
    return res.status(500).json({ error: 'تعذر حذف المشروع.' });
  }
});

// ==================== AI USAGE QUOTA TRACKING ====================
function readLocalAiUsage() {
  try {
    if (fs.existsSync(LOCAL_AI_USAGE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_AI_USAGE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore corrupt local file
  }
  return {};
}

function writeLocalAiUsage(map) {
  try {
    fs.writeFileSync(LOCAL_AI_USAGE_PATH, JSON.stringify(map, null, 2), 'utf-8');
  } catch (err) {
    console.error('[ai-usage] Failed writing local usage:', err);
  }
}

function getAiPeriodForPlan(plan) {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  if (plan === 'annual') {
    return { periodKey: `year_${year}`, periodLabel: 'سنوياً', limit: AI_QUOTA_LIMITS.annual };
  }
  return { periodKey: `month_${year}-${month}`, periodLabel: 'شهرياً', limit: AI_QUOTA_LIMITS.monthly_trial };
}

async function getAiUsedCount(email, periodKey) {
  if (dbReady && pool) {
    const res = await pool.query(
      'SELECT used_count FROM grid_ai_usage WHERE user_email = $1 AND period_key = $2',
      [email, periodKey]
    );
    return Number(res.rows[0]?.used_count || 0);
  }
  const map = readLocalAiUsage();
  return Number(map[`${email}::${periodKey}`] || 0);
}

async function incrementAiUsedCount(email, periodKey) {
  if (dbReady && pool) {
    const res = await pool.query(
      `INSERT INTO grid_ai_usage (user_email, period_key, used_count, updated_at)
       VALUES ($1, $2, 1, NOW())
       ON CONFLICT (user_email, period_key)
       DO UPDATE SET used_count = grid_ai_usage.used_count + 1, updated_at = NOW()
       RETURNING used_count`,
      [email, periodKey]
    );
    return Number(res.rows[0]?.used_count || 1);
  }
  const map = readLocalAiUsage();
  const key = `${email}::${periodKey}`;
  const next = Number(map[key] || 0) + 1;
  map[key] = next;
  writeLocalAiUsage(map);
  return next;
}

async function getUserAiQuota(user) {
  if (!user || !user.isSubscribed) return null;
  const isOwner = isOwnerEmail(user.email);
  const { periodKey, periodLabel, limit } = getAiPeriodForPlan(user.plan);
  const used = await getAiUsedCount(user.email.toLowerCase(), periodKey);
  return {
    used,
    limit: isOwner ? null : limit,
    remaining: isOwner ? null : Math.max(0, limit - used),
    periodLabel,
    unlimited: isOwner,
  };
}

// ==================== GEMINI AI HELPERS ====================
// Fast, cost-efficient primary model with automatic fallback + per-attempt timeout
const GEMINI_MODEL_CASCADE = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-carbon'];
const GEMINI_ATTEMPT_TIMEOUT_MS = 20000;

function isTransientOverloadError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  const status = err?.status || err?.statusCode;
  return (
    status === 503 ||
    status === 429 ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('resource_exhausted')
  );
}

function isFallbackableModelError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  const status = err?.status || err?.statusCode;
  return (
    isTransientOverloadError(err) ||
    status === 404 ||
    msg.includes('not_found') ||
    msg.includes('no longer available')
  );
}

function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout after ${ms}ms waiting for ${label}`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function createInteractionWithFallback(ai, buildParams) {
  let lastErr;
  for (let i = 0; i < GEMINI_MODEL_CASCADE.length; i++) {
    const model = GEMINI_MODEL_CASCADE[i];
    try {
      const params = buildParams(model, i > 0);
      return await withTimeout(
        ai.interactions.create(params),
        GEMINI_ATTEMPT_TIMEOUT_MS,
        model
      );
    } catch (err) {
      lastErr = err;
      if (isFallbackableModelError(err) && i < GEMINI_MODEL_CASCADE.length - 1) {
        console.warn(`[ai] Model ${model} failed (${err?.message || err?.status || 'err'}), falling back to ${GEMINI_MODEL_CASCADE[i + 1]}...`);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

// ==================== GEMINI AI REVIEW ENDPOINT ====================
app.post('/api/analyze-grid', requireSubscribed, async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(400).json({
      error: 'لم يتم إعداد مفتاح GEMINI_API_KEY على الخادم بعد.',
    });
  }

  const userEmail = req.user.email.toLowerCase();
  const isOwner = isOwnerEmail(userEmail);
  const { periodKey, periodLabel, limit } = getAiPeriodForPlan(req.user.plan);

  // 1. Check plan quota (50/month for Monthly, 300/year for Annual; owner unlimited)
  if (!isOwner) {
    const used = await getAiUsedCount(userEmail, periodKey);
    if (used >= limit) {
      const msg =
        req.user.plan === 'monthly_trial'
          ? `وصلت للحد الشهري للتحليلات (${limit} تحليل شهرياً). يمكنك الترقية للباقة السنوية للحصول على 300 تحليل سنوياً.`
          : `وصلت للحد السنوي للتحليلات (${limit} تحليل سنوياً). يتجدد الرصيد تلقائياً مع بداية الفترة القادمة.`;
      return res.status(429).json({
        error: msg,
        aiQuota: { used, limit, remaining: 0, periodLabel, unlimited: false },
      });
    }
  }

  // 2. Anti-double-click cooldown (20 seconds per user)
  const lastAt = aiLastCallAt.get(userEmail) || 0;
  const elapsed = Date.now() - lastAt;
  if (!isOwner && elapsed < AI_COOLDOWN_MS) {
    const waitSec = Math.ceil((AI_COOLDOWN_MS - elapsed) / 1000);
    return res.status(429).json({
      error: `انتظر ${waitSec} ثانية قبل إعادة تشغيل التحليل.`,
    });
  }
  aiLastCallAt.set(userEmail, Date.now());

  try {
    const body = req.body;
    const safeProjectName = String(body?.projectName || 'مشروع').trim().slice(0, 160);
    const safeProjectIdea = String(body?.projectIdea || 'غير مذكورة').trim().slice(0, 4000);
    const safeStageLabel = String(body?.stageLabel || '').trim().slice(0, 120);
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    const systemInstruction = `أنت مستشار استراتيجية أعمال عملي وواقعي في منصة «ميزان» (10 محاور × 3 عناصر = 30 نقطة مترابطة تغطي الطلب والعميل، الربحية والمالية، والاستدامة والتشغيل). تخاطب صاحب المشروع بلغة عربية واضحة، طبيعية، ومباشرة بدون حشو أكاديمي أو مجاملة أو كلام غريب.

فلسفة التحليل الأساسية في «ميزان» : عناصر المشروع ليست مستقلة بل مترابطة كسلسلة «سبب ← نتيجة» (دومينو). مثلاً : عرض طموح أكثر من اللازم + الاعتماد على مورد قوي ← يرفع التكاليف ← يجبرك على سعر مرتفع ← يصنع عائقاً أمام الشراء ويضر تجربة العميل ← مع قيود تنظيمية تحدّ نطاق السوق ← يضعف حجم المبيعات واكتساب العملاء ← والنتيجة النهائية استنزاف السيولة. وبالمقابل، الاختيارات المتوازنة تصنع سلسلة إيجابية تدعم الهامش والسيولة.

مهمتك ثلاثية :
1. مراجعة كل نقطة وضع عليها المستخدم Check بواقعية ومنطق تجاري سليم (دون تعسّف شكلي أو تعليقات غريبة) مع الانتباه لأي تناقض بين النقاط أو مع تفاصيل المشروع :
   - "valid" : التبرير منطقي وواقعي ويحقق فعلياً معنى النقطة في طبيعة هذا النشاط (دليل سوقي، أرقام، تجربة فعلية، آلية تشغيل واضحة، أو ميزة حقيقية).
   - "needs_proof" : الاتجاه منطقي مبدئياً لكنه ما زال افتراضاً عاماً لم يُختبر فعلياً بعد، أو لم يكتب المستخدم تبريراً كافياً.
   - "invalid" : التبرير غير صحيح استراتيجياً، أو يناقض اختيارات أخرى في المشروع، أو يخلط مفهوم النقطة بشيء آخر، أو يعتمد على عبارة عامة مكررة بلا سند (مثل : "الكل يحب المنتج" أو "سعرنا أرخص من السوق وخلاص").
   - تعليق كل نقطة يكون جملة واحدة إلى جملتين واضحتين فقط، يشرح سبب الحكم وأثر النقطة عملياً على باقي المشروع.

2. كتابة «القصة المتوقعة» (storyParagraphs : من 3 إلى 4 فقرات قصيرة جداً، كل فقرة جملة إلى جملتين فقط) على شكل **سلسلة سبب ونتيجة مترابطة** مخصّصة لهذا المشروع بالذات :
   - ابدأ بجذر القصة (أهم نقطة قوة أو خلل في اختيارات المستخدم وتبريراته).
   - تتبّع الأثر المتسلسل خطوة بخطوة : كيف يؤدي العنصر الأول ← إلى أثر في التكلفة أو السعر أو تجربة العميل أو التنظيم أو النطاق ← ثم يؤثر على حجم المبيعات أو اكتساب العملاء والاحتفاظ بهم.
   - اختم بالنتيجة النهائية الصريحة على الربحية والسيولة واستمرارية المشروع.
   - اربط القصة بما اختاره المستخدم فعلياً وبما تركه بدون Check (أو أخطأ في تقييمه)، بدون تكرار أسماء النقاط كقائمة جافة وبدون مبالغة درامية.

3. تحديد 3 إلى 4 قرارات محددة يُفترض تجنّبها حالياً (avoidList) مرتبطة مباشرةً بحلقات الضعف في سلسلة المشروع، مع سبب واضح ومختصر لكل منها.`;

    const checkedPoints = Array.isArray(body?.checkedPoints)
      ? body.checkedPoints.slice(0, 30)
      : [];
    const uncheckedPoints = Array.isArray(body?.uncheckedPoints)
      ? body.uncheckedPoints.slice(0, 30)
      : [];

    const checkedListText =
      checkedPoints.length === 0
        ? 'لا توجد نقاط محددة بعد.'
        : checkedPoints
            .map((p) => {
              const safeReason =
                typeof p?.userReason === 'string' ? p.userReason.trim().slice(0, 400) : '';
              return `- [${p.id}] ${p.titleAr} (${p.bookTerm} — مربع ${p.boxName}): ${p.briefAr}\n  تبرير المستخدم: ${safeReason ? `"${safeReason}"` : '(لم يكتب تبريراً)'}`;
            })
            .join('\n');

    const uncheckedListText = uncheckedPoints
      .map((p) => `${p.titleAr} (${p.bookTerm})`)
      .join('، ');

    const userPrompt = `اسم المشروع: ${safeProjectName}
تفاصيل المشروع الكاملة التي كتبها صاحبه:
${safeProjectIdea}
المرحلة الحالية: ${safeStageLabel}

النقاط التي وضع عليها المستخدم Check مع تبريره:
${checkedListText}

النقاط التي تركها بدون Check:
${uncheckedListText || 'لا يوجد'}

استفد من كل تفاصيل المشروع المذكورة أعلاه في فحص كل نقطة من النقاط المحددة بدقة (بنفس id بالضبط)، ثم اكتب القصة المتوقعة وما يجب تجنّبه حالياً بشكل مخصّص تماماً لهذا المشروع.`;

    const responseSchema = {
      type: 'object',
      properties: {
        reviews: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              verdict: { type: 'string', enum: ['valid', 'needs_proof', 'invalid'] },
              feedback: { type: 'string' },
            },
            required: ['id', 'verdict', 'feedback'],
          },
        },
        storyTitle: { type: 'string' },
        storyParagraphs: { type: 'array', items: { type: 'string' } },
        avoidList: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['title', 'reason'],
          },
        },
      },
      required: ['reviews', 'storyTitle', 'storyParagraphs', 'avoidList'],
    };

    const interaction = await createInteractionWithFallback(ai, (model) => ({
      model,
      system_instruction: systemInstruction,
      input: userPrompt,
      store: false,
      generation_config: {
        max_output_tokens: 3000,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: responseSchema,
      },
    }));

    const rawText = interaction.output_text;
    if (!rawText) {
      throw new Error('لم يرجع النموذج نتيجة نصية.');
    }

    const parsed = JSON.parse(rawText);
    const nextUsed = await incrementAiUsedCount(userEmail, periodKey);
    const aiQuota = {
      used: nextUsed,
      limit: isOwner ? null : limit,
      remaining: isOwner ? null : Math.max(0, limit - nextUsed),
      periodLabel,
      unlimited: isOwner,
    };

    return res.json({ ...parsed, aiQuota });
  } catch (err) {
    // Release cooldown on error so user can retry immediately
    aiLastCallAt.delete(userEmail);
    console.error('[ai] Gemini error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بـ Gemini API',
    });
  }
});

// ==================== PUBLIC FREE MINI-CHECK AI ENDPOINT (3 POINTS) ====================
const MINI_CHECK_CATALOG = {
  goals: {
    id: 'goals',
    title: 'هدف العميل واضح ومجرّب',
    pillar: 'الطلب والعميل',
    brief: 'النتيجة الفعلية التي يدفع العميل لأجلها محددة ومختبرة في السوق',
  },
  price: {
    id: 'price',
    title: 'التسعير والهامش مدروسان',
    pillar: 'الربحية والمالية',
    brief: 'سعر يحقق هامش ربح صحياً دون الاعتماد على خصومات متكررة',
  },
  retention: {
    id: 'retention',
    title: 'خطة احتفاظ وعودة للعميل',
    pillar: 'الاستدامة والنمو',
    brief: 'تجربة ما بعد البيع تعيد العميل للشراء دون الاعتماد على الإعلانات فقط',
  },
};
const MINI_AI_DAILY_LIMIT_PER_IP = 8;
const MINI_AI_COOLDOWN_MS = 8000;
const miniAiLastCallByIp = new Map();
const miniAiDailyCountByIp = new Map();

app.post('/api/mini-analyze', async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(400).json({
      error: 'خدمة الذكاء الاصطناعي غير مفعّلة على الخادم حالياً.',
    });
  }

  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const seen = new Set();
  const selectedItems = [];
  for (const item of rawItems) {
    const id = typeof item?.id === 'string' ? item.id.trim() : '';
    if (!Object.prototype.hasOwnProperty.call(MINI_CHECK_CATALOG, id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const catalogItem = MINI_CHECK_CATALOG[id];
    const reason = typeof item?.reason === 'string' ? item.reason.trim().slice(0, 300) : '';
    selectedItems.push({ ...catalogItem, reason });
    if (selectedItems.length >= 3) break;
  }

  if (selectedItems.length === 0) {
    return res.status(400).json({
      error: 'اختر نقطة واحدة على الأقل من النقاط الثلاث قبل تشغيل التحليل.',
    });
  }

  const safeProjectIdea =
    typeof req.body?.projectIdea === 'string' ? req.body.projectIdea.trim().slice(0, 250) : '';

  // Allow owner to test freely; rate-limit public visitors per IP to protect API tokens
  let isOwner = false;
  try {
    const sessionUser = await resolveSessionUser(req);
    if (sessionUser?.email && OWNER_EMAILS.includes(sessionUser.email.toLowerCase())) {
      isOwner = true;
    }
  } catch {
    // ignore session errors on public endpoint
  }

  const clientIp = String(req.ip || req.socket?.remoteAddress || 'unknown').trim().slice(0, 80);
  const todayKey = `${clientIp}::${new Date().toISOString().slice(0, 10)}`;

  if (!isOwner) {
    const usedToday = Number(miniAiDailyCountByIp.get(todayKey) || 0);
    if (usedToday >= MINI_AI_DAILY_LIMIT_PER_IP) {
      return res.status(429).json({
        error:
          'وصلت للحد اليومي للتجربة المجانية. يمكنك الاشتراك الآن للحصول على الفحص الكامل للـ 30 سؤالاً.',
      });
    }

    const lastAt = miniAiLastCallByIp.get(clientIp) || 0;
    const elapsed = Date.now() - lastAt;
    if (elapsed < MINI_AI_COOLDOWN_MS) {
      const waitSec = Math.ceil((MINI_AI_COOLDOWN_MS - elapsed) / 1000);
      return res.status(429).json({
        error: `انتظر ${waitSec} ثوانٍ قبل إعادة التحليل.`,
      });
    }
    miniAiLastCallByIp.set(clientIp, Date.now());
  }

  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    const systemInstruction = `أنت مستشار استراتيجية أعمال عملي وواقعي في منصة «ميزان» تراجع تجربة مجانية سريعة من 3 نقاط مترابطة (الطلب والعميل ↔ التسعير والهامش ↔ الاحتفاظ وعودة العميل).
أسلوبك : عربي طبيعي، واضح، وعملي (مستوى قراءة سهل)، صادق بدون تعقيد أو مجاملة أو كلام غريب أو تعسّف شكلي.

مهمتك :
1. مراجعة تبرير المستخدم لكل نقطة اختارها بمنطق تجاري واقعي يناسب طبيعة نشاطه، مع الانتباه لترابط النقاط الثلاث أو وجود تناقض بينها :
   - "valid" : التبرير منطقي وواقعي ويعكس فهماً حقيقياً للنقطة (تجربة فعلية، أرقام، تكلفة وهامش واضحان، أو آلية عملية مقنعة لعودة العميل).
   - "needs_proof" : الفكرة سليمة كمبدأ لكنها ما زالت افتراضاً عاماً يحتاج إثباتاً عملياً أو رقمياً، أو لم يكتب المستخدم تبريراً بعد.
   - "invalid" : التبرير غير صحيح تجارياً أو يناقض النقطة أو النقاط الأخرى (مثل : الاعتماد على السعر الأرخص بلا حساب تكلفة، أو "الكل يحب المنتج" بدون اختبار حقيقي).
2. لكل نقطة، اكتب تعليقاً قصيراً (جملة واحدة إلى جملتين) يفسّر سبب الحكم بوضوح ويبيّن أثر هذه النقطة على باقي المشروع.
3. اكتب خلاصة قصيرة جداً (جملة واحدة إلى جملتين) على شكل «سبب ← نتيجة» تربط النقاط المختارة وما ينقصها وتوضح النتيجة المتوقعة على المبيعات والربحية والسيولة.`;

    const itemsText = selectedItems
      .map(
        (item) =>
          `- [${item.id}] ${item.title} (${item.pillar}) : ${item.brief}\n  تبرير المستخدم : ${item.reason ? `"${item.reason}"` : '(لم يكتب تبريراً بعد)'}`
      )
      .join('\n');

    const userPrompt = `${safeProjectIdea ? `فكرة المشروع : ${safeProjectIdea}\n\n` : ''}النقاط المختارة في التجربة السريعة :
${itemsText}

قيّم كل نقطة من النقاط المذكورة أعلاه فقط (بنفس id بالضبط) واكتب تفسيرك لكل تبرير ثم الخلاصة.`;

    const responseSchema = {
      type: 'object',
      properties: {
        reviews: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', enum: ['goals', 'price', 'retention'] },
              verdict: { type: 'string', enum: ['valid', 'needs_proof', 'invalid'] },
              feedback: { type: 'string' },
            },
            required: ['id', 'verdict', 'feedback'],
          },
        },
        summary: { type: 'string' },
      },
      required: ['reviews', 'summary'],
    };

    const interaction = await createInteractionWithFallback(ai, (model) => ({
      model,
      system_instruction: systemInstruction,
      input: userPrompt,
      store: false,
      generation_config: {
        max_output_tokens: 900,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: responseSchema,
      },
    }));

    const rawText = interaction.output_text;
    if (!rawText) {
      throw new Error('لم يرجع النموذج نتيجة نصية.');
    }

    const parsed = JSON.parse(rawText);
    let remainingToday = null;
    if (!isOwner) {
      if (miniAiDailyCountByIp.size > 2000) {
        const currentDay = new Date().toISOString().slice(0, 10);
        for (const key of miniAiDailyCountByIp.keys()) {
          if (!key.endsWith(`::${currentDay}`)) miniAiDailyCountByIp.delete(key);
        }
      }
      const nextCount = Number(miniAiDailyCountByIp.get(todayKey) || 0) + 1;
      miniAiDailyCountByIp.set(todayKey, nextCount);
      remainingToday = Math.max(0, MINI_AI_DAILY_LIMIT_PER_IP - nextCount);
    }

    return res.json({
      reviews: Array.isArray(parsed?.reviews) ? parsed.reviews : [],
      summary: typeof parsed?.summary === 'string' ? parsed.summary : '',
      remainingToday,
    });
  } catch (err) {
    if (!isOwner) {
      miniAiLastCallByIp.delete(clientIp);
    }
    console.error('[ai] mini-analyze error:', err);
    return res.status(500).json({
      error: 'تعذر تحليل التبرير حالياً. حاول مرة أخرى بعد لحظات.',
    });
  }
});

// ==================== TOOL FEEDBACK ENDPOINT ====================
app.post('/api/feedback', requireSubscribed, async (req, res) => {
  const rating =
    req.body?.rating === 'positive'
      ? 'positive'
      : req.body?.rating === 'negative'
        ? 'negative'
        : null;
  if (!rating) {
    return res.status(400).json({ error: 'يرجى اختيار تقييم إيجابي أو سلبي أولاً.' });
  }

  const projectId = String(req.body?.projectId || '').trim().slice(0, 120);
  const projectName = String(req.body?.projectName || '').trim().slice(0, 200);
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 2000) : '';
  const entry = {
    id: `fb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    userEmail: req.user.email,
    projectId,
    projectName,
    rating,
    comment,
    createdAt: new Date().toISOString(),
  };

  try {
    if (dbReady && pool) {
      await pool.query(
        `INSERT INTO grid_feedback (id, user_email, project_id, project_name, rating, comment, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          entry.id,
          entry.userEmail,
          entry.projectId,
          entry.projectName,
          entry.rating,
          entry.comment,
          entry.createdAt,
        ]
      );
    } else {
      let existing = [];
      try {
        if (fs.existsSync(LOCAL_FEEDBACK_PATH)) {
          existing = JSON.parse(fs.readFileSync(LOCAL_FEEDBACK_PATH, 'utf-8'));
          if (!Array.isArray(existing)) existing = [];
        }
      } catch {
        existing = [];
      }
      existing.unshift(entry);
      fs.writeFileSync(LOCAL_FEEDBACK_PATH, JSON.stringify(existing, null, 2), 'utf-8');
    }

    return res.status(201).json({ ok: true, feedback: entry });
  } catch (err) {
    console.error('[feedback] save error:', err);
    return res.status(500).json({ error: 'تعذر حفظ تقييمك حالياً.' });
  }
});

app.get('/api/feedback', requireAuth, async (req, res) => {
  if (OWNER_EMAILS.length > 0 && !OWNER_EMAILS.includes(req.user.email.toLowerCase())) {
    return res.status(403).json({ error: 'غير مصرّح.' });
  }
  try {
    if (dbReady && pool) {
      const result = await pool.query(
        'SELECT id, user_email, project_id, project_name, rating, comment, created_at FROM grid_feedback ORDER BY created_at DESC LIMIT 200'
      );
      return res.json({ feedback: result.rows });
    }
    const existing = fs.existsSync(LOCAL_FEEDBACK_PATH)
      ? JSON.parse(fs.readFileSync(LOCAL_FEEDBACK_PATH, 'utf-8'))
      : [];
    return res.json({ feedback: existing });
  } catch (err) {
    console.error('[feedback] list error:', err);
    return res.status(500).json({ error: 'تعذر قراءة التقييمات.' });
  }
});

// ==================== PUBLIC CONTACT FORM ENDPOINT ====================
app.post('/api/contact', async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';

  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'يرجى كتابة الاسم.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
  }
  if (!message || message.length < 5) {
    return res.status(400).json({ error: 'يرجى كتابة رسالتك أولاً.' });
  }

  const entry = {
    id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    name,
    email,
    message,
    createdAt: new Date().toISOString(),
  };

  try {
    if (dbReady && pool) {
      await pool.query(
        `INSERT INTO grid_contacts (id, name, email, message, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [entry.id, entry.name, entry.email, entry.message, entry.createdAt]
      );
    } else {
      let existing = [];
      try {
        if (fs.existsSync(LOCAL_CONTACTS_PATH)) {
          existing = JSON.parse(fs.readFileSync(LOCAL_CONTACTS_PATH, 'utf-8'));
          if (!Array.isArray(existing)) existing = [];
        }
      } catch {
        existing = [];
      }
      existing.unshift(entry);
      fs.writeFileSync(LOCAL_CONTACTS_PATH, JSON.stringify(existing, null, 2), 'utf-8');
    }
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('[contact] save error:', err);
    return res.status(500).json({ error: 'تعذر إرسال الرسالة حالياً. حاول مرة أخرى.' });
  }
});

// ==================== FIRST-PARTY MARKETING ANALYTICS ====================
const ALLOWED_MARKETING_EVENTS = new Set([
  'page_view',
  'mini_check_interact',
  'mini_check_ai_analyze',
  'mini_check_complete',
  'click_join_cta',
  'view_auth',
  'sign_up',
  'login',
  'view_checkout',
  'select_plan',
  'purchase',
  'contact_submit',
  'faq_toggle',
]);

app.post('/api/analytics/event', async (req, res) => {
  const rawEvent = typeof req.body?.event === 'string' ? req.body.event.trim() : '';
  if (!ALLOWED_MARKETING_EVENTS.has(rawEvent)) {
    return res.status(400).json({ ok: false });
  }

  const attr = req.body?.attribution && typeof req.body.attribution === 'object' ? req.body.attribution : {};
  const meta = req.body?.metadata && typeof req.body.metadata === 'object' ? req.body.metadata : {};
  const entry = {
    id: `ev_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    event_name: rawEvent,
    session_id: String(req.body?.sessionId || '').trim().slice(0, 64),
    path: String(req.body?.path || '/').trim().slice(0, 120),
    utm_source: String(attr.utm_source || '').trim().slice(0, 100),
    utm_medium: String(attr.utm_medium || '').trim().slice(0, 100),
    utm_campaign: String(attr.utm_campaign || '').trim().slice(0, 120),
    referrer: String(attr.referrer || 'direct').trim().slice(0, 120),
    metadata: meta,
    created_at: new Date().toISOString(),
  };

  try {
    if (dbReady && pool) {
      await pool.query(
        `INSERT INTO grid_marketing_events
         (id, event_name, session_id, path, utm_source, utm_medium, utm_campaign, referrer, metadata, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)`,
        [
          entry.id,
          entry.event_name,
          entry.session_id,
          entry.path,
          entry.utm_source,
          entry.utm_medium,
          entry.utm_campaign,
          entry.referrer,
          JSON.stringify(entry.metadata),
          entry.created_at,
        ]
      );
    } else {
      let list = [];
      try {
        if (fs.existsSync(LOCAL_MARKETING_EVENTS_PATH)) {
          list = JSON.parse(fs.readFileSync(LOCAL_MARKETING_EVENTS_PATH, 'utf-8'));
          if (!Array.isArray(list)) list = [];
        }
      } catch {
        list = [];
      }
      list.unshift(entry);
      if (list.length > 2000) list = list.slice(0, 2000);
      fs.writeFileSync(LOCAL_MARKETING_EVENTS_PATH, JSON.stringify(list, null, 2), 'utf-8');
    }
    return res.status(202).json({ ok: true });
  } catch (err) {
    console.error('[analytics] save error:', err);
    return res.status(202).json({ ok: false });
  }
});

app.get('/api/analytics/summary', requireAuth, async (req, res) => {
  if (OWNER_EMAILS.length > 0 && !OWNER_EMAILS.includes(req.user.email.toLowerCase())) {
    return res.status(403).json({ error: 'غير مصرّح.' });
  }
  try {
    if (dbReady && pool) {
      const [byEvent, bySource] = await Promise.all([
        pool.query(
          `SELECT event_name, COUNT(*)::int AS total, COUNT(DISTINCT session_id)::int AS unique_sessions
           FROM grid_marketing_events
           WHERE created_at >= NOW() - INTERVAL '30 days'
           GROUP BY event_name
           ORDER BY total DESC`
        ),
        pool.query(
          `SELECT COALESCE(NULLIF(utm_source, ''), referrer, 'direct') AS source,
                  COALESCE(NULLIF(utm_campaign, ''), '-') AS campaign,
                  COUNT(DISTINCT session_id)::int AS sessions,
                  COUNT(*) FILTER (WHERE event_name = 'sign_up')::int AS signups,
                  COUNT(*) FILTER (WHERE event_name = 'purchase')::int AS purchases
           FROM grid_marketing_events
           WHERE created_at >= NOW() - INTERVAL '30 days'
           GROUP BY source, campaign
           ORDER BY sessions DESC
           LIMIT 50`
        ),
      ]);
      return res.json({ windowDays: 30, byEvent: byEvent.rows, bySource: bySource.rows });
    }

    const list = fs.existsSync(LOCAL_MARKETING_EVENTS_PATH)
      ? JSON.parse(fs.readFileSync(LOCAL_MARKETING_EVENTS_PATH, 'utf-8'))
      : [];
    const counts = {};
    for (const ev of list) {
      counts[ev.event_name] = (counts[ev.event_name] || 0) + 1;
    }
    return res.json({ windowDays: 30, totalLocalEvents: list.length, counts });
  } catch (err) {
    console.error('[analytics] summary error:', err);
    return res.status(500).json({ error: 'تعذر قراءة ملخص التحليلات.' });
  }
});

// ==================== OWNER ADMIN DASHBOARD ENDPOINTS ====================
app.get('/api/admin/overview', requireOwner, async (_req, res) => {
  try {
    if (dbReady && pool) {
      const [usersRes, feedbackRes, contactsRes, paymentsRes, funnelRes, sourcesRes] =
        await Promise.all([
          pool.query(`
            SELECT
              COUNT(*)::int AS total_users,
              COUNT(*) FILTER (
                WHERE plan IN ('monthly_trial', 'annual')
                  AND (plan_expires_at IS NULL OR plan_expires_at > NOW())
              )::int AS subscribed_users,
              COUNT(*) FILTER (
                WHERE plan = 'monthly_trial'
                  AND (plan_expires_at IS NULL OR plan_expires_at > NOW())
              )::int AS monthly_users,
              COUNT(*) FILTER (
                WHERE plan = 'annual'
                  AND (plan_expires_at IS NULL OR plan_expires_at > NOW())
              )::int AS annual_users
            FROM grid_users
          `),
          pool.query(`
            SELECT id, user_email, project_id, project_name, rating, comment, created_at
            FROM grid_feedback
            ORDER BY created_at DESC
            LIMIT 100
          `),
          pool.query(`
            SELECT id, name, email, message, created_at
            FROM grid_contacts
            ORDER BY created_at DESC
            LIMIT 100
          `),
          pool.query(`
            SELECT payment_id, user_email, plan, amount_halalas, currency, status, mode, verified_by_server, created_at
            FROM grid_payments
            ORDER BY created_at DESC
            LIMIT 60
          `),
          pool.query(`
            SELECT event_name, COUNT(*)::int AS total, COUNT(DISTINCT session_id)::int AS unique_sessions
            FROM grid_marketing_events
            WHERE created_at >= NOW() - INTERVAL '30 days'
            GROUP BY event_name
            ORDER BY total DESC
          `),
          pool.query(`
            SELECT COALESCE(NULLIF(utm_source, ''), referrer, 'direct') AS source,
                   COALESCE(NULLIF(utm_campaign, ''), '-') AS campaign,
                   COUNT(DISTINCT session_id)::int AS sessions,
                   COUNT(*) FILTER (WHERE event_name = 'sign_up')::int AS signups,
                   COUNT(*) FILTER (WHERE event_name = 'purchase')::int AS purchases
            FROM grid_marketing_events
            WHERE created_at >= NOW() - INTERVAL '30 days'
            GROUP BY source, campaign
            ORDER BY sessions DESC
            LIMIT 30
          `),
        ]);

      const u = usersRes.rows[0] || {};
      const feedback = feedbackRes.rows.map((r) => ({
        id: r.id,
        userEmail: r.user_email,
        projectName: r.project_name || '',
        rating: r.rating === 'negative' ? 'negative' : 'positive',
        comment: r.comment || '',
        createdAt: r.created_at,
      }));
      const contacts = contactsRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        message: r.message,
        createdAt: r.created_at,
      }));
      const payments = paymentsRes.rows.map((r) => ({
        paymentId: r.payment_id,
        userEmail: r.user_email,
        plan: r.plan,
        amountSar: Math.round(Number(r.amount_halalas || 0)) / 100,
        status: r.status,
        mode: r.mode,
        verifiedByServer: Boolean(r.verified_by_server),
        createdAt: r.created_at,
      }));

      const positiveFeedback = feedback.filter((f) => f.rating === 'positive').length;
      const negativeFeedback = feedback.filter((f) => f.rating === 'negative').length;
      const liveRevenueSar = payments
        .filter((p) => p.mode === 'live' && p.status === 'paid')
        .reduce((acc, p) => acc + p.amountSar, 0);
      const testPaymentsCount = payments.filter((p) => p.mode === 'test').length;

      return res.json({
        stats: {
          totalUsers: Number(u.total_users || 0),
          subscribedUsers: Number(u.subscribed_users || 0),
          monthlyUsers: Number(u.monthly_users || 0),
          annualUsers: Number(u.annual_users || 0),
          totalFeedback: feedback.length,
          positiveFeedback,
          negativeFeedback,
          totalContacts: contacts.length,
          liveRevenueSar,
          testPaymentsCount,
          moyasarTestMode: MOYASAR_IS_TEST,
        },
        feedback,
        contacts,
        payments,
        funnel: funnelRes.rows,
        sources: sourcesRes.rows,
      });
    }

    // Local dev JSON fallback
    const localUsers = Object.values(readLocalUsers());
    const activeSubs = localUsers.filter((u) => {
      const plan = u.plan || 'none';
      const exp = u.plan_expires_at || u.planExpiresAt || null;
      return (plan === 'monthly_trial' || plan === 'annual') && (!exp || Date.parse(exp) > Date.now());
    });
    const rawFeedback = fs.existsSync(LOCAL_FEEDBACK_PATH)
      ? JSON.parse(fs.readFileSync(LOCAL_FEEDBACK_PATH, 'utf-8'))
      : [];
    const feedback = (Array.isArray(rawFeedback) ? rawFeedback : []).map((r) => ({
      id: r.id,
      userEmail: r.userEmail || r.user_email || '',
      projectName: r.projectName || r.project_name || '',
      rating: r.rating === 'negative' ? 'negative' : 'positive',
      comment: r.comment || '',
      createdAt: r.createdAt || r.created_at || '',
    }));
    const rawContacts = fs.existsSync(LOCAL_CONTACTS_PATH)
      ? JSON.parse(fs.readFileSync(LOCAL_CONTACTS_PATH, 'utf-8'))
      : [];
    const contacts = (Array.isArray(rawContacts) ? rawContacts : []).map((r) => ({
      id: r.id,
      name: r.name || '',
      email: r.email || '',
      message: r.message || '',
      createdAt: r.createdAt || r.created_at || '',
    }));
    const rawPayments = Object.values(readLocalPayments());
    const payments = rawPayments.map((r) => ({
      paymentId: r.payment_id,
      userEmail: r.user_email,
      plan: r.plan,
      amountSar: Math.round(Number(r.amount_halalas || 0)) / 100,
      status: r.status,
      mode: r.mode,
      verifiedByServer: Boolean(r.verified_by_server),
      createdAt: r.created_at || '',
    }));
    const rawEvents = fs.existsSync(LOCAL_MARKETING_EVENTS_PATH)
      ? JSON.parse(fs.readFileSync(LOCAL_MARKETING_EVENTS_PATH, 'utf-8'))
      : [];
    const eventMap = new Map();
    for (const ev of Array.isArray(rawEvents) ? rawEvents : []) {
      const name = ev.event_name || 'unknown';
      const cur = eventMap.get(name) || { event_name: name, total: 0, sessions: new Set() };
      cur.total += 1;
      if (ev.session_id) cur.sessions.add(ev.session_id);
      eventMap.set(name, cur);
    }
    const funnel = Array.from(eventMap.values()).map((e) => ({
      event_name: e.event_name,
      total: e.total,
      unique_sessions: e.sessions.size,
    }));

    return res.json({
      stats: {
        totalUsers: localUsers.length,
        subscribedUsers: activeSubs.length,
        monthlyUsers: activeSubs.filter((u) => u.plan === 'monthly_trial').length,
        annualUsers: activeSubs.filter((u) => u.plan === 'annual').length,
        totalFeedback: feedback.length,
        positiveFeedback: feedback.filter((f) => f.rating === 'positive').length,
        negativeFeedback: feedback.filter((f) => f.rating === 'negative').length,
        totalContacts: contacts.length,
        liveRevenueSar: payments
          .filter((p) => p.mode === 'live' && p.status === 'paid')
          .reduce((acc, p) => acc + p.amountSar, 0),
        testPaymentsCount: payments.filter((p) => p.mode === 'test').length,
        moyasarTestMode: MOYASAR_IS_TEST,
      },
      feedback,
      contacts,
      payments,
      funnel,
      sources: [],
    });
  } catch (err) {
    console.error('[admin] overview error:', err);
    return res.status(500).json({ error: 'تعذر تحميل بيانات لوحة الإدارة حالياً.' });
  }
});

app.post('/api/admin/reset-test-subscriptions', requireOwner, async (_req, res) => {
  try {
    let resetCount = 0;
    if (dbReady && pool) {
      const ownerList = OWNER_EMAILS.length > 0 ? OWNER_EMAILS : ['wr.maymunah@gmail.com'];
      const result = await pool.query(
        `UPDATE grid_users
         SET plan = 'none', plan_expires_at = NULL, updated_at = NOW()
         WHERE LOWER(email) <> ALL($1::text[])
           AND plan <> 'none'
           AND LOWER(email) NOT IN (
             SELECT LOWER(user_email) FROM grid_payments WHERE mode = 'live' AND status = 'paid'
           )`,
        [ownerList]
      );
      resetCount = result.rowCount || 0;
    } else {
      const map = readLocalUsers();
      for (const email of Object.keys(map)) {
        if (!isOwnerEmail(email) && map[email].plan && map[email].plan !== 'none') {
          map[email].plan = 'none';
          map[email].plan_expires_at = null;
          resetCount += 1;
        }
      }
      writeLocalUsers(map);
    }
    return res.json({ ok: true, resetCount });
  } catch (err) {
    console.error('[admin] reset-test-subscriptions error:', err);
    return res.status(500).json({ error: 'تعذر تصفير اشتراكات التجربة حالياً.' });
  }
});

// ==================== DYNAMIC SEO ROUTES (robots.txt & sitemap.xml) ====================
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain; charset=utf-8');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${PUBLIC_SITE_URL}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  res.type('application/xml; charset=utf-8');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${PUBLIC_SITE_URL}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`);
});

// ==================== STATIC SPA SERVING (PRODUCTION) ====================
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  const renderedIndexHtml = fs
    .readFileSync(path.join(DIST_DIR, 'index.html'), 'utf-8')
    .replaceAll(DEFAULT_SITE_URL, PUBLIC_SITE_URL);

  // Serve Apple Pay / domain verification files inside /.well-known/ cleanly
  app.use(
    '/.well-known',
    express.static(path.join(DIST_DIR, '.well-known'), { dotfiles: 'allow' })
  );
  app.use(express.static(DIST_DIR, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/.well-known/')) {
      return next();
    }
    res.type('text/html; charset=utf-8');
    return res.send(renderedIndexHtml);
  });
}

initDatabase().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[server] ميزان listening on http://0.0.0.0:${PORT} (auth=${Boolean(GOOGLE_CLIENT_ID)}, db=${dbReady}, ai=${Boolean(GEMINI_API_KEY)})`
    );
  });
});
