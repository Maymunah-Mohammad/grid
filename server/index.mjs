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
const ALLOWED_EMAILS = (process.env.ALLOWED_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(GEMINI_API_KEY || GOOGLE_CLIENT_ID || 'local-dev-session-secret')
    .digest('hex');

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

// PostgreSQL pool (enabled when DATABASE_URL is provided on Railway)
let pool = null;
let dbReady = false;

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
    `);

    // One-time seed for the user's Pilates Studio project in cloud PostgreSQL
    const primaryOwner = ALLOWED_EMAILS[0];
    if (primaryOwner) {
      const seedRes = await pool.query(
        'SELECT 1 FROM grid_seeds WHERE seed_key = $1',
        ['pilates_studio_v1']
      );
      if (seedRes.rowCount === 0) {
        const pilatesProject = {
          id: 'proj_pilates_studio',
          name: 'استديو البيلاتس',
          idea: 'استديو بيلاتس متخصص — جاهز لاختيار نقاط The Grid الـ 27 وتقييم توازن الاستراتيجية.',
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
    console.log('[db] PostgreSQL connected and grid_projects table ready.');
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
    if (ALLOWED_EMAILS.length > 0 && !ALLOWED_EMAILS.includes(parsed.email.toLowerCase())) {
      return null;
    }
    return {
      email: parsed.email,
      name: parsed.name || parsed.email,
      picture: parsed.picture || '',
    };
  } catch {
    return null;
  }
}

function getSessionUser(req) {
  const token = req.cookies?.[COOKIE_NAME];
  return verifySession(token);
}

function requireAuthIfEnabled(req, res, next) {
  if (!GOOGLE_CLIENT_ID) {
    // Auth not configured yet -> allow local/fallback mode under default owner
    req.user = { email: ALLOWED_EMAILS[0] || 'local@user', name: 'المستخدم', picture: '' };
    return next();
  }
  const user = getSessionUser(req);
  if (!user) {
    return res.status(401).json({ error: 'يرجى تسجيل الدخول بحساب Google أولاً.' });
  }
  req.user = user;
  return next();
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
    auth: Boolean(GOOGLE_CLIENT_ID),
    ai: Boolean(GEMINI_API_KEY),
  });
});

// Legacy status check compatibility
app.get('/api/ai-status', (_req, res) => {
  res.json({ serverKeyConfigured: Boolean(GEMINI_API_KEY) });
});

// Auth status
app.get('/api/auth/me', (req, res) => {
  const authEnabled = Boolean(GOOGLE_CLIENT_ID);
  const user = authEnabled ? getSessionUser(req) : null;
  res.json({
    authEnabled,
    googleClientId: GOOGLE_CLIENT_ID,
    user,
    cloudEnabled: dbReady,
    aiReady: Boolean(GEMINI_API_KEY),
  });
});

// Verify Google Sign-In ID Token
app.post('/api/auth/google', async (req, res) => {
  if (!googleClient || !GOOGLE_CLIENT_ID) {
    return res.status(400).json({ error: 'لم يتم تفعيل تسجيل الدخول بـ Google على الخادم بعد.' });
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
    if (ALLOWED_EMAILS.length > 0 && !ALLOWED_EMAILS.includes(email)) {
      return res.status(403).json({
        error: 'هذا التطبيق خاص ومقتصر على الحساب المصرّح له فقط.',
      });
    }

    const sessionUser = {
      email,
      name: payload.name || email,
      picture: payload.picture || '',
      exp: Date.now() + SESSION_MAX_AGE_MS,
    };

    const token = signSession(sessionUser);
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: IS_PROD,
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE_MS,
      path: '/',
    });

    return res.json({
      user: {
        email: sessionUser.email,
        name: sessionUser.name,
        picture: sessionUser.picture,
      },
    });
  } catch (err) {
    console.error('[auth] Google token verification failed:', err);
    return res.status(401).json({ error: 'فشل التحقق من جلسة Google. حاولي مرة أخرى.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// ==================== CLOUD PROJECTS CRUD ====================
app.get('/api/projects', requireAuthIfEnabled, async (req, res) => {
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

app.put('/api/projects/:id', requireAuthIfEnabled, async (req, res) => {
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

app.post('/api/projects/import', requireAuthIfEnabled, async (req, res) => {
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

app.delete('/api/projects/:id', requireAuthIfEnabled, async (req, res) => {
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
app.post('/api/analyze-grid', requireAuthIfEnabled, async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(400).json({
      error: 'لم يتم إعداد مفتاح GEMINI_API_KEY على الخادم بعد.',
    });
  }

  try {
    const body = req.body;
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    const systemInstruction = `أنت مستشار استراتيجية أعمال خبير بكتاب "The Grid" لمات واتكنسون (Matt Watkinson)، وتخاطب رائدة أعمال بلغة عربية واضحة، هادئة، صادقة، ومباشرة بدون حشو أو مجاملة.

مهمتك ثلاثية:
1. مراجعة كل نقطة وضعت عليها المستخدمة Check في مصفوفة The Grid، والحكم على تبريرها المكتوب بموضوعية وصرامة لطيفة:
   - "valid": التبرير حقيقي وملموس ويحقق فعلياً معنى النقطة في كتاب The Grid (مثلاً: دليل سوقي، أرقام، ممارسة فعلية، أو ميزة يصعب تقليدها).
   - "needs_proof": الاتجاه سليم لكنه ما زال افتراضاً عاماً أو لم تكتب المستخدمة دليلاً كافياً بعد.
   - "invalid": التبرير غير صحيح استراتيجياً أو يناقض مفهوم النقطة (مثلاً: كتابة "الكل يحب المنتج" في الأهداف، أو "جودتنا عالية وسعرنا أرخص" في الميزة التنافسية، أو خلط مفهوم النقطة بشيء آخر).
2. كتابة قصة واقعية مترابطة ومختصرة (2 إلى 3 فقرات قصيرة فقط) باسم مشروعها تشرح فيها: وش المتوقع إنه يصير فعلياً في السوق والمالية والاستمرارية بناءً على النقاط الصحيحة اللي غطّتها والنقاط اللي تركتها أو أخطأت في تقييمها.
3. تحديد 3 إلى 4 أشياء واضحة ومباشرة يفترض تتجنبها حالياً في مشروعها بالذات ولماذا.

احرص على الإيجاز وعدم التشتّت: كل تعليق على Check يكون جملة واحدة أو جملتين بحد أقصى.`;

    const checkedPoints = Array.isArray(body?.checkedPoints) ? body.checkedPoints : [];
    const uncheckedPoints = Array.isArray(body?.uncheckedPoints) ? body.uncheckedPoints : [];

    const checkedListText =
      checkedPoints.length === 0
        ? 'لا توجد نقاط محددة بعد.'
        : checkedPoints
            .map(
              (p) =>
                `- [${p.id}] ${p.titleAr} (${p.bookTerm} — مربع ${p.boxName}): ${p.briefAr}\n  تبرير المستخدمة: ${p.userReason?.trim() ? `"${p.userReason.trim()}"` : '(لم تكتب تبريراً)'}`
            )
            .join('\n');

    const uncheckedListText = uncheckedPoints
      .map((p) => `${p.titleAr} (${p.bookTerm})`)
      .join('، ');

    const userPrompt = `اسم المشروع: ${body?.projectName || 'مشروع'}
فكرة المشروع: ${body?.projectIdea || 'غير مذكورة'}
المرحلة الحالية: ${body?.stageLabel || ''}

النقاط التي وضعت عليها المستخدمة Check مع تبريرها:
${checkedListText}

النقاط التي تركتها بدون Check:
${uncheckedListText || 'لا يوجد'}

قيّمي كل نقطة من النقاط المحددة بدقة (بنفس id بالضبط)، ثم اكتبي القصة المتوقعة وما يجب تجنّبه حالياً.`;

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

    return res.json(JSON.parse(rawText));
  } catch (err) {
    console.error('[ai] Gemini error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بـ Gemini API',
    });
  }
});

// ==================== MIZAN BETA 24 AI VERIFICATION ENDPOINT ====================
app.post('/api/analyze-mizan', requireAuthIfEnabled, async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(400).json({
      error: 'لم يتم إعداد مفتاح GEMINI_API_KEY على الخادم بعد.',
    });
  }

  try {
    const body = req.body;
    const checkedPoints = Array.isArray(body?.checkedPoints) ? body.checkedPoints : [];
    const uncheckedPoints = Array.isArray(body?.uncheckedPoints) ? body.uncheckedPoints : [];

    if (checkedPoints.length === 0) {
      return res.status(400).json({
        error: 'يرجى تحديد عنصر واحد على الأقل من مصفوفة ميزان قبل الفحص بالذكاء الاصطناعي.',
      });
    }

    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

    const systemInstruction = `أنت مستشار استراتيجية أعمال وامتثال خبير بالسوق السعودي والخليجي، وتعمل كمدقّق موضوعي في منهجية «ميزان» (4 محاور × 6 عناصر = 24 عنصراً: السوق والعميل المحلي، الجدوى المالية والتسعير، الامتثال والبيئة التنظيمية السعودية/الخليجية، الجاهزية التشغيلية والتقنية).
تخاطب رائدة أعمال بلغة عربية واضحة، هادئة، صادقة، وعملية بدون مجاملة أو حشو.

مهمتك:
1. فحص كل عنصر اختارته المستخدمة ومراجعة الدليل/السبب الذي كتبته بصرامة لطيفة وموضوعية:
   - "valid": الدليل ملموس وحقيقي ويثبت فعلياً الجاهزية أو الامتثال لهذا العنصر في بيئة الأعمال السعودية/الخليجية (مثلاً: ترخيص فعلي، حساب رقمي لنقطة التعادل، حجوزات أو مبيعات حقيقية، عقد موثّق، أو نظام فاتورة مفعّل).
   - "needs_proof": الاتجاه صحيح لكن الدليل ما زال عاماً أو افتراضاً أو لم تكتب المستخدمة تبريراً كافياً لإثباته بعد.
   - "invalid": التبرير غير صحيح أو سطحي أو مضلّل ولا يحقق معنى العنصر فعلياً (مثلاً: كتابة "النشاط لا يحتاج ترخيص" وهو نشاط تجاري يتطلب سجلاً وبلدي، أو "أسعارنا أرخص وجودتنا أعلى" كتميّز، أو خلط مفهوم العنصر بشيء آخر).
2. كتابة تشخيص تنفيذي واقعي ومختصر (2 إلى 3 فقرات قصيرة) باسم مشروعها يوضح الصورة الحقيقية بناءً على الأدلة الصحيحة فعلاً والفجوات الموجودة.
3. تحديد 3 مخاطر أو أخطاء يجب تجنّبها حالياً في مشروعها (مع السبب باختصار).
4. اقتراح 3 خطوات عملية تالية مرتّبة بالأولوية.

اجعل كل تعليق على عنصر جملة واحدة إلى جملتين كحد أقصى لتبقى القراءة مريحة ومباشرة.`;

    const checkedListText = checkedPoints
      .map(
        (p) =>
          `- [${p.id}] ${p.titleAr} (محور: ${p.pillarTitle}): ${p.hintAr}\n  دليل/سبب المستخدمة: ${p.userNote?.trim() ? `"${p.userNote.trim()}"` : '(لم تكتب دليلاً أو سبباً)'}`
      )
      .join('\n');

    const uncheckedListText = uncheckedPoints
      .map((p) => `${p.titleAr} (${p.pillarTitle})`)
      .join('، ');

    const userPrompt = `اسم المشروع: ${body?.projectName || 'مشروع'}

العناصر التي اختارتها المستخدمة مع أسبابها وأدلتها (${checkedPoints.length}/24):
${checkedListText}

العناصر غير المحددة بعد (${uncheckedPoints.length}):
${uncheckedListText || 'لا يوجد'}

افحص كل عنصر محدد بدقة (بنفس id بالضبط)، ثم قدّم التشخيص التنفيذي والمخاطر والخطوات العملية التالية.`;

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
        executiveTitle: { type: 'string' },
        executiveParagraphs: { type: 'array', items: { type: 'string' } },
        risks: {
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
        nextActions: { type: 'array', items: { type: 'string' } },
      },
      required: ['reviews', 'executiveTitle', 'executiveParagraphs', 'risks', 'nextActions'],
    };

    const interaction = await createInteractionWithFallback(ai, (model) => ({
      model,
      system_instruction: systemInstruction,
      input: userPrompt,
      store: false,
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

    return res.json(JSON.parse(rawText));
  } catch (err) {
    console.error('[ai] Mizan beta review error:', err);
    const friendlyMsg = isTransientOverloadError(err)
      ? 'يوجد ضغط مؤقت على خوادم Gemini حالياً — اضغطي «إعادة المحاولة» بعد لحظات.'
      : err instanceof Error
        ? err.message
        : 'حدث خطأ أثناء الفحص بـ Gemini AI.';
    return res.status(500).json({ error: friendlyMsg });
  }
});

// ==================== STATIC SPA SERVING (PRODUCTION) ====================
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

initDatabase().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[server] ميزان The Grid listening on http://0.0.0.0:${PORT} (auth=${Boolean(GOOGLE_CLIENT_ID)}, db=${dbReady}, ai=${Boolean(GEMINI_API_KEY)})`
    );
  });
});
