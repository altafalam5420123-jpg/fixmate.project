// FixMate API with PostgreSQL database
// Booking flow (state machine):
// requested -> assigned -> on_the_way -> inspecting -> quoted -> in_progress -> completed -> (paid)
//                                                         \-> closed (customer rejects quote, only visit fee due)
const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { openDb, CATEGORIES } = require('./db');
const { createAiRouter } = require('./aiRoutes');
const { smartFindService, isOpenAIRealtimeConfigured, isGeminiConfigured } = require('./aiService');
const { isMsg91Configured, getOtpExpiryMinutes, sendOtp: sendMsg91Otp, verifyOtp: verifyMsg91Otp } = require('./msg91Service');
const { normalizeLang, resolveLangFromRequest, STATUS_LABELS, NOTIF_TEMPLATES, translateBackendMessage } = require('./i18n');

const COMMISSION = 0.15; // platform cut from worker earnings
const VISIT_FEE = 99; // charged if customer rejects the quote
const EMERGENCY_FEE = 99; // transparent priority surcharge for live emergency bookings
const CASHBACK = 0.05;
const OTP_RESEND = 20_000, OTP_MAX_TRIES = 3;
const getOtpTtlMs = () => getOtpExpiryMinutes() * 60_000;
const OTP_WINDOW = 60 * 60_000, OTP_PHONE_SEND_MAX = 5, OTP_PHONE_WRONG_MAX = 10;
const PROD = process.env.NODE_ENV === 'production';
const DEV_SHOW_OTP = process.env.DEV_SHOW_OTP === '1';
const ALLOW_DEMO_TOPUP = process.env.ALLOW_DEMO_TOPUP === '1';

const sha = (salt, v) => crypto.createHash('sha256').update(salt + v).digest('hex');
const otpHmac = (key, phone, value) => crypto.createHmac('sha256', key).update(`otp:${phone}:${value}`).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const hashPassword = (pw) => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
};
const verifyPassword = (pw, stored) => {
  if (!stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const derived = crypto.scryptSync(pw, parts[1], 64).toString('hex');
  return same(derived, parts[2]);
};
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const bad = (code, msg) => { throw new HttpError(code, msg); };

async function sendOtpSms(phone, otp) {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER)
    bad(503, 'OTP SMS provider configure nahi hai');

  const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
  const body = new URLSearchParams({
    To: `+91${phone}`,
    From: TWILIO_PHONE_NUMBER,
    Body: `FixMate OTP: ${otp}. Ye code 1 minute mein expire hoga. Kisi ke saath share na karein.`,
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: controller.signal,
    });
  } catch {
    bad(502, 'SMS provider se connection nahi hua');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) bad(502, 'SMS provider OTP nahi bhej saka. Provider settings check karo');
}

async function razorpayRequest(method, endpoint, body) {
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = process.env;
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) bad(503, 'Razorpay payment service configure nahi hai');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${endpoint}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
  } catch {
    bad(502, 'Razorpay se connection nahi hua');
  } finally {
    clearTimeout(timeout);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) bad(502, 'Razorpay request fail hui. Test keys aur account settings check karo');
  return data;
}

function createApp(db = openDb()) {
  const secret = process.env.JWT_SECRET || (PROD ? bad(500, 'JWT_SECRET required') : 'dev-secret-change-me');
  if (PROD && secret.length < 32) bad(500, 'JWT_SECRET must contain at least 32 characters');
  if (PROD && (DEV_SHOW_OTP || ALLOW_DEMO_TOPUP)) bad(500, 'Development-only flags are not allowed in production');
  const otpHmacKey = process.env.OTP_HMAC_KEY || (PROD ? bad(500, 'OTP_HMAC_KEY required') : secret);
  if (PROD && otpHmacKey.length < 32) bad(500, 'OTP_HMAC_KEY must contain at least 32 characters');
  const dailyOtpLimit = Number(process.env.OTP_DAILY_MAX || 1000);
  if (!Number.isSafeInteger(dailyOtpLimit) || dailyOtpLimit < 1) bad(500, 'OTP_DAILY_MAX must be a positive integer');
  const app = express();
  app.disable('x-powered-by');
  const trustProxy = process.env.TRUST_PROXY;
  if (trustProxy) app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
  app.use(express.json({
    limit: '3mb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    }
  }));
  const allowedOrigins = (process.env.CLIENT_ORIGIN || '*').split(',').map((origin) => origin.trim()).filter(Boolean);
  if (PROD && (!allowedOrigins.length || allowedOrigins.includes('*'))) bad(500, 'CLIENT_ORIGIN must list explicit production origins');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
    if (PROD && req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (allowedOrigins.includes('*')) res.setHeader('Access-Control-Allow-Origin', '*');
    else if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.vary('Origin');
    }
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Razorpay-Signature, X-Lang, Accept-Language');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.static(path.join(__dirname, '../../client'))); // serves the frontend at /
  const h = (fn) => (req, res, next) => { try { Promise.resolve(fn(req, res, next)).catch(next); } catch (e) { next(e); } };
  const ok = (res, data = {}, code = 200) => {
    const lang = resolveLangFromRequest(res.req);
    const out = (lang && data && typeof data.message === 'string')
      ? { ...data, message: translateBackendMessage(data.message, lang) }
      : data;
    return res.status(code).json({ success: true, ...out });
  };
  app.use('/api', rateLimit({ windowMs: 15 * 60_000, max: Number(process.env.API_RATE_MAX) || 300, standardHeaders: true, legacyHeaders: false }));

  // ---------- System Health & Credential Readiness (Phase 9) ----------
  app.get('/api/health', h(async (req, res) => {
    let dbOk = false;
    try {
      await db.queryOne('SELECT 1 AS ok');
      dbOk = true;
    } catch {}
    const twilioReady = Boolean(
      process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER &&
      !/xxxx|replace/i.test(process.env.TWILIO_ACCOUNT_SID)
    );
    const razorpayReady = Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET &&
      !/replace/i.test(process.env.RAZORPAY_KEY_ID)
    );
    const razorpayWebhookReady = Boolean(
      process.env.RAZORPAY_WEBHOOK_SECRET && !/replace/i.test(process.env.RAZORPAY_WEBHOOK_SECRET)
    );
    res.status(dbOk ? 200 : 503).json({
      success: dbOk,
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
      environment: PROD ? 'production' : 'development',
      integrations: {
        openai_realtime: isOpenAIRealtimeConfigured() ? 'ready' : 'BLOCKED',
        gemini_chat: isGeminiConfigured() ? 'ready' : 'BLOCKED',
        msg91_sms_otp: isMsg91Configured() ? 'ready' : 'BLOCKED',
        twilio_sms_otp: twilioReady ? 'ready' : 'BLOCKED',
        razorpay_checkout: razorpayReady ? 'ready' : 'BLOCKED',
        razorpay_webhook: razorpayWebhookReady ? 'ready' : 'BLOCKED',
        leaflet_osm_tracking: 'ready'
      }
    });
  }));

  const auth = (...roles) => async (req, res, next) => {
    try {
      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const p = jwt.verify(token, secret);
      const u = await db.queryOne('SELECT * FROM users WHERE id = $1', [p.id]);
      if (!u) return bad(401, 'Login karo');
      if (u.account_status === 'suspended') return bad(403, 'Aapka account suspend kar diya gaya hai. Support se sampark karein.');
      if (p.tokenVersion !== u.token_version) return bad(401, 'Login karo');
      if (roles.length && !roles.includes(u.role)) return bad(403, 'Ye action is role ke liye nahi hai');
      req.user = u;
      next();
    } catch (e) {
      next(e instanceof HttpError ? e : new HttpError(401, 'Login karo'));
    }
  };

  const authOptional = async (req, res, next) => {
    try {
      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) return next();
      const p = jwt.verify(token, secret);
      const u = await db.queryOne('SELECT * FROM users WHERE id = $1', [p.id]);
      if (u && u.account_status !== 'suspended' && p.tokenVersion === u.token_version) req.user = u;
      next();
    } catch {
      next();
    }
  };

  const getProviderCategories = (u) => {
    const cats = [];
    if (u && u.service_categories) {
      try {
        const parsed = JSON.parse(u.service_categories);
        if (Array.isArray(parsed)) parsed.forEach((c) => { if (CATEGORIES.includes(c) && !cats.includes(c)) cats.push(c); });
      } catch {
        String(u.service_categories).split(',').map((s) => s.trim()).forEach((c) => {
          if (CATEGORIES.includes(c) && !cats.includes(c)) cats.push(c);
        });
      }
    }
    if (u && u.skill && !cats.includes(u.skill)) cats.unshift(u.skill);
    return cats;
  };

  const getProviderVerificationStatus = (u) => {
    if (!u) return 'pending';
    if (u.verification_status && ['pending', 'approved', 'rejected', 'suspended'].includes(u.verification_status)) {
      if (u.verification_status === 'approved' && Number(u.id_verified) === 0) return 'pending';
      return u.verification_status;
    }
    return Number(u.id_verified) === 1 ? 'approved' : 'pending';
  };

  const isProviderApproved = (u) => Boolean(u && u.role === 'worker' && getProviderVerificationStatus(u) === 'approved' && Number(u.id_verified ?? 1) === 1);

  const pub = (u) => {
    let pricing = null;
    if (u.pricing_json) {
      try { pricing = JSON.parse(u.pricing_json); } catch { pricing = null; }
    }
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      skill: u.skill,
      service_categories: getProviderCategories(u),
      online: Boolean(u.online),
      phone: u.phone.slice(0, 2) + 'XXXXXX' + u.phone.slice(-2),
      email: u.email || null,
      language: u.language || 'en',
      has_password: Boolean(u.password_hash),
      bio: u.bio || null,
      base_rate: u.base_rate != null ? Number(u.base_rate) : null,
      pricing_json: pricing,
      experience_years: u.experience_years != null ? Number(u.experience_years) : 2,
      id_document_url: u.id_document_url || null,
      id_verified: u.id_verified != null ? Number(u.id_verified) : 1,
      verification_status: getProviderVerificationStatus(u),
      verification_notes: u.verification_notes || null,
      verification_doc_type: u.verification_doc_type || null,
      verification_submitted_at: u.verification_submitted_at || null,
      service_areas: u.service_areas || 'All Dhanbad',
      account_status: u.account_status || 'active',
      created_at: u.created_at || null
    };
  };

  const credit = async (uid, label, amount, runner = db) => {
    await runner.query('UPDATE users SET wallet = wallet + $1 WHERE id = $2', [amount, uid]);
    await runner.query('INSERT INTO wallet_tx (user_id, label, amount) VALUES ($1, $2, $3)', [uid, label, amount]);
  };

  const logAdminAudit = async (adminUserId, action, targetType, targetId = null, details = null, runner = db) => {
    try {
      await runner.query(
        'INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details_json) VALUES ($1, $2, $3, $4, $5)',
        [adminUserId, String(action).slice(0, 80), String(targetType).slice(0, 50), targetId != null ? Number(targetId) : null, details ? JSON.stringify(details) : null]
      );
    } catch {
      // non-fatal audit failsafe
    }
  };

  const isValidCategoryName = async (cat) => {
    const clean = String(cat || '').trim();
    if (!clean) return false;
    if (CATEGORIES.includes(clean)) return true;
    const found = await db.queryOne('SELECT id FROM categories WHERE LOWER(name) = LOWER($1) AND is_active = 1', [clean]).catch(() => null);
    return Boolean(found);
  };

  const sanitizeCsvCell = (val) => {
    let s = val == null ? '' : String(val);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };

  // ---------- Auth (OTP) ----------
  const otpLimiter = rateLimit({ windowMs: 60_000, max: +process.env.OTP_RATE_MAX || 10, standardHeaders: true, legacyHeaders: false,
    message: { success: false, message: 'Bahut zyada requests. Thodi der baad try karo' } });
  const PHONE = /^[6-9]\d{9}$/;
  const phoneHash = (phone) => crypto.createHmac('sha256', otpHmacKey).update(`rate:${phone}`).digest('hex');

  const consumeOtpSendBudget = async (phone) => {
    const now = Date.now(), day = new Date(now).toISOString().slice(0, 10), key = phoneHash(phone);
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM otp_rate_limits WHERE updated_at < $1', [now - 30 * 24 * 60 * 60_000]);
      let row = await tx.queryOne('SELECT * FROM otp_rate_limits WHERE phone_hash = $1', [key]);
      if (!row || now - Number(row.window_start) >= OTP_WINDOW) {
        await tx.query(`
          INSERT INTO otp_rate_limits (phone_hash, window_start, send_count, wrong_count, updated_at)
          VALUES ($1, $2, 0, 0, $3)
          ON CONFLICT (phone_hash) DO UPDATE SET
            window_start = EXCLUDED.window_start, send_count = 0, wrong_count = 0, updated_at = EXCLUDED.updated_at
        `, [key, now, now]);
        row = await tx.queryOne('SELECT * FROM otp_rate_limits WHERE phone_hash = $1', [key]);
      }
      if (row.send_count >= OTP_PHONE_SEND_MAX) bad(429, 'Is number par OTP limit poori ho gayi. Ek ghante baad try karo');
      const daily = await tx.queryOne('SELECT send_count FROM otp_daily_limits WHERE day = $1', [day]);
      if (daily && daily.send_count >= dailyOtpLimit) bad(429, 'Aaj OTP bhejne ki limit poori ho gayi');
      await tx.query('UPDATE otp_rate_limits SET send_count = send_count + 1, updated_at = $1 WHERE phone_hash = $2', [now, key]);
      await tx.query(`
        INSERT INTO otp_daily_limits (day, send_count) VALUES ($1, 1)
        ON CONFLICT (day) DO UPDATE SET send_count = otp_daily_limits.send_count + 1
      `, [day]);
      await tx.query('DELETE FROM otp_daily_limits WHERE day < $1', [day]);
    });
  };

  const recordWrongOtp = async (phone, otpRow) => {
    const now = Date.now(), key = phoneHash(phone);
    await db.transaction(async (tx) => {
      let row = await tx.queryOne('SELECT * FROM otp_rate_limits WHERE phone_hash = $1', [key]);
      if (!row || now - Number(row.window_start) >= OTP_WINDOW) {
        await tx.query(`
          INSERT INTO otp_rate_limits (phone_hash, window_start, send_count, wrong_count, updated_at)
          VALUES ($1, $2, 0, 0, $3)
          ON CONFLICT (phone_hash) DO UPDATE SET
            window_start = EXCLUDED.window_start, send_count = 0, wrong_count = 0, updated_at = EXCLUDED.updated_at
        `, [key, now, now]);
        row = await tx.queryOne('SELECT * FROM otp_rate_limits WHERE phone_hash = $1', [key]);
      }
      if (row.wrong_count >= OTP_PHONE_WRONG_MAX) bad(429, 'Is number par galat OTP tries ki limit poori ho gayi');
      const updated = await tx.query('UPDATE otps SET tries = tries + 1 WHERE phone = $1 AND hash = $2 AND tries < $3', [phone, otpRow.hash, OTP_MAX_TRIES]);
      if (updated.rowCount !== 1) bad(429, 'Naya OTP mangao');
      await tx.query('UPDATE otp_rate_limits SET wrong_count = wrong_count + 1, updated_at = $1 WHERE phone_hash = $2', [now, key]);
    });
  };

  app.post('/api/auth/otp/send', otpLimiter, h(async (req, res) => {
    const phone = String(req.body.phone || '');
    if (!PHONE.test(phone)) bad(400, 'Sahi 10 digit mobile number daalo');
    const showDevOtp = !PROD && DEV_SHOW_OTP;
    const msg91Ready = isMsg91Configured();
    const twilioReady = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
    if (!showDevOtp && !msg91Ready && !twilioReady)
      bad(503, 'OTP SMS provider configure nahi hai; MSG91_AUTH_KEY aur MSG91_TEMPLATE_ID set karo ya local demo ke liye DEV_SHOW_OTP=1 set karo');
    const prev = await db.queryOne('SELECT last_sent FROM otps WHERE phone = $1', [phone]);
    if (prev && Date.now() - Number(prev.last_sent) < OTP_RESEND) bad(429, 'Thoda ruko, phir dobara OTP mangao');
    await consumeOtpSendBudget(phone);
    const ttl = getOtpTtlMs();
    const salt = crypto.randomBytes(8).toString('hex');

    if (msg91Ready && !showDevOtp) {
      try {
        await sendMsg91Otp(phone);
      } catch (error) {
        await db.query('DELETE FROM otps WHERE phone = $1', [phone]);
        throw error;
      }
      await db.query(`
        INSERT INTO otps (phone, hash, salt, exp, tries, last_sent, hash_version)
        VALUES ($1, $2, $3, $4, 0, $5, 1)
        ON CONFLICT (phone) DO UPDATE SET
          hash = EXCLUDED.hash, salt = EXCLUDED.salt, exp = EXCLUDED.exp, tries = 0, last_sent = EXCLUDED.last_sent, hash_version = 1
      `, [phone, 'MSG91_PENDING', salt, Date.now() + ttl, Date.now()]);
      ok(res, { message: 'OTP bhej diya' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    await db.query(`
      INSERT INTO otps (phone, hash, salt, exp, tries, last_sent, hash_version)
      VALUES ($1, $2, $3, $4, 0, $5, 1)
      ON CONFLICT (phone) DO UPDATE SET
        hash = EXCLUDED.hash, salt = EXCLUDED.salt, exp = EXCLUDED.exp, tries = 0, last_sent = EXCLUDED.last_sent, hash_version = 1
    `, [phone, otpHmac(otpHmacKey, phone, otp), salt, Date.now() + ttl, Date.now()]);

    if (!showDevOtp) {
      try {
        await sendOtpSms(phone, otp);
      } catch (error) {
        await db.query('DELETE FROM otps WHERE phone = $1', [phone]);
        throw error;
      }
    }
    ok(res, { message: 'OTP bhej diya', ...(showDevOtp ? { devOtp: otp } : {}) });
  }));

  app.post('/api/auth/otp/verify', otpLimiter, h(async (req, res) => {
    const { phone, otp, name, role, skill } = req.body;
    const normalizedPhone = String(phone || '');
    const code = String(otp || '');
    if (!PHONE.test(normalizedPhone) || !/^\d{6}$/.test(code)) bad(400, 'Mobile number ya OTP sahi nahi hai');
    const row = await db.queryOne('SELECT * FROM otps WHERE phone = $1', [normalizedPhone]);
    if (!row) bad(400, 'Pehle OTP mangao');
    if (Date.now() > Number(row.exp)) bad(400, 'OTP expire ho gaya');
    if (row.tries >= OTP_MAX_TRIES) bad(429, '3 galat try ho gaye. Naya OTP mangao');
    const rate = await db.queryOne('SELECT window_start, wrong_count FROM otp_rate_limits WHERE phone_hash = $1', [phoneHash(normalizedPhone)]);
    if (rate && Date.now() - Number(rate.window_start) < OTP_WINDOW && rate.wrong_count >= OTP_PHONE_WRONG_MAX)
      bad(429, 'Is number par galat OTP tries ki limit poori ho gayi');

    if (row.hash === 'MSG91_VERIFIED_PENDING_PROFILE') {
      // Previously verified by MSG91, now submitting name and role for registration
    } else if (row.hash === 'MSG91_PENDING') {
      const verifyRes = await verifyMsg91Otp(normalizedPhone, code);
      if (!verifyRes.success) {
        await recordWrongOtp(normalizedPhone, row);
        bad(400, verifyRes.message || 'Galat OTP');
      }
    } else {
      const digest = row.hash_version === 1 ? otpHmac(otpHmacKey, normalizedPhone, code) : sha(row.salt, code);
      if (!same(row.hash, digest)) {
        await recordWrongOtp(normalizedPhone, row);
        bad(400, 'Galat OTP');
      }
    }

    let user = await db.queryOne('SELECT * FROM users WHERE phone = $1', [row.phone]), isNew = false;
    if (user && user.account_status === 'suspended') {
      bad(403, 'Aapka account suspend kar diya gaya hai. Support se sampark karein.');
    }
    const requestedPanelRole = typeof req.body?.intendedRole === 'string' && ['customer', 'worker'].includes(req.body.intendedRole)
      ? req.body.intendedRole
      : null;
    if (user && user.role !== 'admin' && requestedPanelRole && requestedPanelRole !== user.role) {
      if (requestedPanelRole === 'worker') {
        const nextSkill = user.skill || 'Electrician';
        const nextCats = user.service_categories || JSON.stringify([nextSkill]);
        const nextVerif = user.verification_status || 'pending';
        await db.query(
          'UPDATE users SET role = $1, skill = $2, service_categories = $3, verification_status = $4 WHERE id = $5',
          ['worker', nextSkill, nextCats, nextVerif, user.id]
        );
      } else {
        await db.query('UPDATE users SET role = $1 WHERE id = $2', ['customer', user.id]);
      }
      user = await db.queryOne('SELECT * FROM users WHERE id = $1', [user.id]);
    }
    if (!user) {
      if (role === 'admin') bad(403, 'Admin privileges public signup se assign nahi ki ja sakti');
      if (String(name || '').trim().length < 2 || !['customer', 'worker'].includes(role)) {
        if (row.hash === 'MSG91_PENDING') {
          await db.query('UPDATE otps SET hash = $1 WHERE phone = $2', ['MSG91_VERIFIED_PENDING_PROFILE', row.phone]);
        }
        return res.status(400).json({ success: false, needsProfile: true, message: 'Naam aur role chuno' });
      }
      if (role === 'worker' && !(await isValidCategoryName(skill))) bad(400, 'Worker ke liye sahi kaam chuno');
      const isWorker = role === 'worker';
      const signupLang = normalizeLang(req.body?.language || req.headers?.['x-lang']) || 'en';
      const insRes = await db.query(
        'INSERT INTO users (phone, name, role, skill, wallet, id_verified, verification_status, service_categories, language) VALUES ($1, $2, $3, $4, 0, $5, $6, $7, $8) RETURNING id',
        [
          row.phone,
          String(name).trim().slice(0, 60),
          role,
          isWorker ? skill : null,
          isWorker ? 0 : 1,
          isWorker ? 'pending' : 'approved',
          isWorker ? JSON.stringify([skill]) : null,
          signupLang
        ]
      );
      const id = insRes.rows[0].id;
      if (role === 'customer') await credit(id, 'Welcome bonus', 150);
      user = await db.queryOne('SELECT * FROM users WHERE id = $1', [id]);
      isNew = true;
    }
    await db.query('DELETE FROM otps WHERE phone = $1', [row.phone]);
    ok(res, { token: jwt.sign({ id: user.id, tokenVersion: user.token_version }, secret, { expiresIn: '30d' }), user: pub(user), isNew });
  }));

  app.get('/api/me', auth(), h((req, res) => ok(res, { user: pub(req.user), wallet: req.user.wallet })));

  app.post('/api/me/switch-panel', auth('customer', 'worker'), h(async (req, res) => {
    const nextRole = req.body?.role === 'worker' ? 'worker' : (req.body?.role === 'customer' ? 'customer' : null);
    if (!nextRole) bad(400, 'Role customer ya worker hona chahiye');
    if (req.user.role !== nextRole) {
      if (nextRole === 'worker') {
        const nextSkill = req.user.skill || 'Electrician';
        const nextCats = req.user.service_categories || JSON.stringify([nextSkill]);
        const nextVerif = req.user.verification_status || 'pending';
        await db.query(
          'UPDATE users SET role = $1, skill = $2, service_categories = $3, verification_status = $4 WHERE id = $5',
          ['worker', nextSkill, nextCats, nextVerif, req.user.id]
        );
      } else {
        await db.query('UPDATE users SET role = $1 WHERE id = $2', ['customer', req.user.id]);
      }
    }
    const updated = await db.queryOne('SELECT * FROM users WHERE id = $1', [req.user.id]);
    ok(res, { user: pub(updated) });
  }));

  app.put('/api/me/profile', auth(), h(async (req, res) => {
    const { name, email, language } = req.body || {};
    const updates = [];
    const values = [];
    let idx = 1;

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (cleanName.length < 2 || cleanName.length > 60) bad(400, 'Name must be between 2 and 60 characters');
      updates.push(`name = $${idx++}`);
      values.push(cleanName);
    }

    if (email !== undefined) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (cleanEmail) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 150) {
          bad(400, 'Please enter a valid email address');
        }
        const existing = await db.queryOne('SELECT id FROM users WHERE LOWER(email) = $1 AND id != $2', [cleanEmail, req.user.id]);
        if (existing) bad(409, 'This email is already associated with another account');
        updates.push(`email = $${idx++}`);
        values.push(cleanEmail);
      } else {
        updates.push(`email = $${idx++}`);
        values.push(null);
      }
    }

    if (language !== undefined) {
      const cleanLang = String(language).trim().toLowerCase();
      if (!['en', 'hi', 'hinglish'].includes(cleanLang)) {
        bad(400, 'Language must be en, hi, or hinglish');
      }
      updates.push(`language = $${idx++}`);
      values.push(cleanLang);
    }

    if (!updates.length) bad(400, 'No profile fields provided to update');
    values.push(req.user.id);
    await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}`, values);
    const updatedUser = await db.queryOne('SELECT * FROM users WHERE id = $1', [req.user.id]);
    ok(res, { user: pub(updatedUser), message: 'Profile updated successfully' });
  }));

  app.put('/api/me/password', auth(), h(async (req, res) => {
    const { current_password, new_password } = req.body || {};
    const nextPw = String(new_password || '');
    if (nextPw.length < 8 || nextPw.length > 128) {
      bad(400, 'New password must be between 8 and 128 characters');
    }
    if (req.user.password_hash) {
      if (!current_password || !verifyPassword(String(current_password), req.user.password_hash)) {
        bad(400, 'Current password is incorrect');
      }
    }
    const hashed = hashPassword(nextPw);
    await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashed, req.user.id]);
    ok(res, { has_password: true, message: req.user.password_hash ? 'Password updated successfully' : 'Password set successfully' });
  }));

  app.post('/api/auth/logout-all', auth(), h(async (req, res) => {
    await db.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [req.user.id]);
    ok(res, { message: 'Sabhi devices se logout ho gaya' });
  }));

  app.post('/api/me/online', auth('worker'), h(async (req, res) => {
    if (typeof req.body.online !== 'boolean') bad(400, 'Online status sahi nahi hai');
    await db.query('UPDATE users SET online = $1 WHERE id = $2', [req.body.online ? 1 : 0, req.user.id]);
    ok(res, { online: req.body.online });
  }));

  // ---------- Worker / Technician Dashboard & Reviews ----------
  app.get('/api/worker/stats', auth('worker'), h(async (req, res) => {
    const uid = req.user.id;
    const completedRes = await db.queryOne(
      "SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status IN ('completed', 'closed')",
      [uid]
    );
    const activeRes = await db.queryOne(
      "SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status NOT IN ('completed', 'closed', 'cancelled')",
      [uid]
    );
    const upcomingRes = await db.queryOne(
      "SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status = 'assigned'",
      [uid]
    );
    const inMotionRes = await db.queryOne(
      "SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status IN ('on_the_way', 'inspecting', 'quoted', 'in_progress')",
      [uid]
    );
    const cancelledRes = await db.queryOne(
      "SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status = 'cancelled'",
      [uid]
    );
    const totalEarningsRes = await db.queryOne(
      "SELECT COALESCE(SUM(amount), 0) AS total FROM wallet_tx WHERE user_id = $1 AND amount > 0",
      [uid]
    );
    const ratingRes = await db.queryOne(
      "SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE worker_id = $1 AND COALESCE(is_hidden, 0) = 0",
      [uid]
    );

    let pendingRequests = 0;
    if (isProviderApproved(req.user)) {
      const openRows = await db.query(
        "SELECT b.id, s.cat FROM bookings b JOIN services s ON s.id = b.service_id WHERE b.status = 'requested'"
      );
      const rejectedRows = await db.query('SELECT booking_id FROM provider_job_rejections WHERE worker_id = $1', [uid]);
      const rejectedSet = new Set((rejectedRows.rows || []).map((r) => Number(r.booking_id)));
      const cats = getProviderCategories(req.user);
      pendingRequests = (openRows.rows || []).filter((r) => cats.includes(r.cat) && !rejectedSet.has(Number(r.id))).length;
    }

    ok(res, {
      stats: {
        pending_requests: pendingRequests,
        upcoming_jobs: Number(upcomingRes ? upcomingRes.c : 0),
        in_progress_jobs: Number(inMotionRes ? inMotionRes.c : 0),
        completed_jobs: Number(completedRes ? completedRes.c : 0),
        active_jobs: Number(activeRes ? activeRes.c : 0),
        cancelled_jobs: Number(cancelledRes ? cancelledRes.c : 0),
        total_earnings: Number(totalEarningsRes ? totalEarningsRes.total : 0),
        avg_rating: ratingRes && ratingRes.avg_rating ? Number(ratingRes.avg_rating) : 0,
        review_count: Number(ratingRes ? ratingRes.review_count : 0),
        verification_status: getProviderVerificationStatus(req.user)
      }
    });
  }));

  app.put('/api/worker/profile', auth('worker'), h(async (req, res) => {
    const {
      name, skill, service_categories, experience_years, service_areas,
      id_document_url, bio, base_rate, pricing_json, language
    } = req.body || {};
    const updates = [];
    const values = [];
    let idx = 1;

    if (name !== undefined) {
      const cleanName = String(name).trim();
      if (cleanName.length < 2 || cleanName.length > 60) bad(400, 'Name must be between 2 and 60 characters');
      updates.push(`name = $${idx++}`);
      values.push(cleanName);
    }

    let chosenPrimarySkill = null;
    if (Array.isArray(service_categories)) {
      const validCats = [...new Set(service_categories.filter((c) => CATEGORIES.includes(c)))];
      if (!validCats.length) bad(400, 'Kam se kam ek valid service category chunein');
      updates.push(`service_categories = $${idx++}`);
      values.push(JSON.stringify(validCats));
      chosenPrimarySkill = (skill && validCats.includes(skill)) ? skill : validCats[0];
      updates.push(`skill = $${idx++}`);
      values.push(chosenPrimarySkill);
    } else if (skill && CATEGORIES.includes(skill)) {
      updates.push(`skill = $${idx++}`);
      values.push(skill);
      const existingCats = getProviderCategories(req.user);
      if (!existingCats.includes(skill)) existingCats.unshift(skill);
      updates.push(`service_categories = $${idx++}`);
      values.push(JSON.stringify(existingCats));
    }

    if (experience_years !== undefined) {
      const exp = Math.max(0, Math.min(50, Number(experience_years) || 0));
      updates.push(`experience_years = $${idx++}`);
      values.push(exp);
    }
    if (service_areas !== undefined) {
      updates.push(`service_areas = $${idx++}`);
      values.push(String(service_areas).trim().slice(0, 255));
    }
    if (bio !== undefined) {
      updates.push(`bio = $${idx++}`);
      values.push(String(bio || '').trim().slice(0, 500) || null);
    }
    if (base_rate !== undefined) {
      const rateNum = base_rate === null || base_rate === '' ? null : Math.max(0, Math.min(50000, Math.round(Number(base_rate) || 0)));
      updates.push(`base_rate = $${idx++}`);
      values.push(rateNum);
    }
    if (pricing_json !== undefined) {
      let cleanPricing = {};
      if (pricing_json && typeof pricing_json === 'object' && !Array.isArray(pricing_json)) {
        Object.entries(pricing_json).forEach(([k, v]) => {
          const num = Number(v);
          if (CATEGORIES.includes(k) && Number.isFinite(num) && num >= 0 && num <= 50000) {
            cleanPricing[k] = Math.round(num);
          }
        });
      }
      updates.push(`pricing_json = $${idx++}`);
      values.push(JSON.stringify(cleanPricing));
    }
    if (language !== undefined) {
      const cleanLang = String(language).trim().toLowerCase();
      if (!['en', 'hi', 'hinglish'].includes(cleanLang)) bad(400, 'Language must be en, hi, or hinglish');
      updates.push(`language = $${idx++}`);
      values.push(cleanLang);
    }
    if (id_document_url) {
      updates.push(`id_document_url = $${idx++}`);
      values.push(String(id_document_url).trim().slice(0, 100000));
    }

    if (updates.length > 0) {
      values.push(req.user.id);
      await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}`, values);
    }

    const updatedUser = await db.queryOne('SELECT * FROM users WHERE id = $1', [req.user.id]);
    ok(res, { user: pub(updatedUser), message: 'Technician profile update ho gaya' });
  }));

  app.post('/api/worker/verification', auth('worker'), h(async (req, res) => {
    const docType = String(req.body?.doc_type || '').trim().slice(0, 50);
    const docUrl = String(req.body?.id_document_url || '').trim().slice(0, 100000);
    const allowedDocTypes = ['Aadhaar Card', 'PAN Card', 'Driving License', 'Voter ID', 'Skill Certificate'];
    if (!allowedDocTypes.includes(docType)) bad(400, 'Valid verification document type chunein');
    if (!docUrl || docUrl.length < 10) bad(400, 'Verification document image ya reference upload karein');

    const submittedAt = new Date().toISOString();
    await db.query(
      `UPDATE users
       SET verification_doc_type = $1,
           id_document_url = $2,
           verification_status = 'pending',
           id_verified = 0,
           verification_notes = NULL,
           verification_submitted_at = $3
       WHERE id = $4`,
      [docType, docUrl, submittedAt, req.user.id]
    );
    const updatedUser = await db.queryOne('SELECT * FROM users WHERE id = $1', [req.user.id]);
    ok(res, { user: pub(updatedUser), message: 'Verification document review ke liye submit ho gaya' });
  }));

  app.get('/api/worker/availability', auth('worker'), h(async (req, res) => {
    const rows = await db.query(
      'SELECT day_of_week, is_available, start_time, end_time, updated_at FROM provider_availability WHERE provider_id = $1 ORDER BY day_of_week ASC',
      [req.user.id]
    );
    const map = new Map((rows.rows || []).map((r) => [Number(r.day_of_week), r]));
    const days = [];
    for (let d = 0; d < 7; d++) {
      const existing = map.get(d);
      days.push({
        day_of_week: d,
        is_available: existing ? Boolean(existing.is_available) : d !== 0,
        start_time: existing?.start_time || '09:00',
        end_time: existing?.end_time || '20:00'
      });
    }
    ok(res, { availability: days });
  }));

  app.put('/api/worker/availability', auth('worker'), h(async (req, res) => {
    const days = req.body?.days;
    if (!Array.isArray(days) || !days.length) bad(400, 'Weekly availability schedule bhejein');
    const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

    await db.transaction(async (tx) => {
      for (const item of days) {
        const dayIdx = Number(item.day_of_week);
        if (!Number.isInteger(dayIdx) || dayIdx < 0 || dayIdx > 6) bad(400, 'Invalid day_of_week');
        const avail = item.is_available ? 1 : 0;
        const start = String(item.start_time || '09:00').trim();
        const end = String(item.end_time || '20:00').trim();
        if (!timeRegex.test(start) || !timeRegex.test(end)) bad(400, 'Time HH:MM format mein hona chahiye');
        if (avail && start >= end) bad(400, 'End time start time se bada hona chahiye');

        await tx.query(
          `INSERT INTO provider_availability (provider_id, day_of_week, is_available, start_time, end_time, updated_at)
           VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
           ON CONFLICT (provider_id, day_of_week) DO UPDATE SET
             is_available = EXCLUDED.is_available,
             start_time = EXCLUDED.start_time,
             end_time = EXCLUDED.end_time,
             updated_at = CURRENT_TIMESTAMP`,
          [req.user.id, dayIdx, avail, start, end]
        );
      }
    });

    const refreshed = await db.query(
      'SELECT day_of_week, is_available, start_time, end_time FROM provider_availability WHERE provider_id = $1 ORDER BY day_of_week ASC',
      [req.user.id]
    );
    ok(res, {
      availability: (refreshed.rows || []).map((r) => ({
        day_of_week: Number(r.day_of_week),
        is_available: Boolean(r.is_available),
        start_time: r.start_time,
        end_time: r.end_time
      })),
      message: 'Weekly availability save ho gayi'
    });
  }));

  app.get('/api/worker/payments', auth('worker'), h(async (req, res) => {
    const uid = req.user.id;
    const txRes = await db.query(
      'SELECT id, label, amount, created_at FROM wallet_tx WHERE user_id = $1 ORDER BY id DESC LIMIT 100',
      [uid]
    );
    const jobsRes = await db.query(
      `SELECT b.id AS booking_id, s.name AS service, s.cat, b.total, b.pay, b.paid, b.status,
              b.scheduled_date, b.completed_at, b.created_at
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       WHERE b.worker_id = $1 AND b.status IN ('completed', 'closed')
       ORDER BY b.id DESC LIMIT 100`,
      [uid]
    );

    const jobPayouts = (jobsRes.rows || []).map((j) => {
      const gross = Number(j.total || 0);
      const commission = Math.floor(gross * COMMISSION);
      const net = Math.max(0, gross - commission);
      return {
        booking_id: j.booking_id,
        service: j.service,
        category: j.cat,
        gross_amount: gross,
        platform_fee: commission,
        net_payout: net,
        pay_mode: j.pay,
        paid: Boolean(j.paid),
        status: j.status,
        completed_at: j.completed_at || j.created_at
      };
    });

    const totalGross = jobPayouts.filter((p) => p.paid).reduce((a, b) => a + b.gross_amount, 0);
    const totalCommission = jobPayouts.filter((p) => p.paid).reduce((a, b) => a + b.platform_fee, 0);
    const totalNet = jobPayouts.filter((p) => p.paid).reduce((a, b) => a + b.net_payout, 0);
    const pendingPayout = jobPayouts.filter((p) => !p.paid).reduce((a, b) => a + b.net_payout, 0);

    ok(res, {
      summary: {
        wallet_balance: Number(req.user.wallet || 0),
        total_gross: totalGross,
        total_commission: totalCommission,
        total_net_earned: totalNet,
        pending_payout: pendingPayout
      },
      job_payouts: jobPayouts,
      wallet_transactions: txRes.rows || []
    });
  }));

  app.get('/api/worker/reviews', auth('worker'), h(async (req, res) => {
    try {
      const result = await db.query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS customer_name, s.name AS service_name
         FROM reviews r
         JOIN bookings b ON b.id = r.booking_id
         JOIN services s ON s.id = b.service_id
         JOIN users u ON u.id = r.customer_id
         WHERE r.worker_id = $1 AND COALESCE(r.is_hidden, 0) = 0
         ORDER BY r.id DESC LIMIT 50`,
        [req.user.id]
      );
      ok(res, { reviews: result.rows });
    } catch {
      ok(res, { reviews: [] });
    }
  }));

  // ---------- Services & Verified Providers ----------
  app.get('/api/services', h(async (req, res) => {
    const { cat, q, sort } = req.query;
    const orderClause = sort === 'price_asc'
      ? 'ORDER BY price ASC, id ASC'
      : (sort === 'price_desc' ? 'ORDER BY price DESC, id ASC' : (sort === 'rating' ? 'ORDER BY rating DESC, id ASC' : 'ORDER BY id ASC'));
    const result = await db.query(
      `SELECT * FROM services
       WHERE ($1::text IS NULL OR cat = $1)
         AND ($2::text IS NULL OR name ILIKE '%' || $2 || '%' OR cat ILIKE '%' || $2 || '%')
       ${orderClause}`,
      [cat || null, q || null]
    );
    ok(res, { categories: CATEGORIES, services: result.rows });
  }));

  // ---------- Smart Service Finder & Emergency Availability (must precede /api/services/:id) ----------
  app.post('/api/services/smart-find', h(async (req, res) => {
    const query = (req.body && req.body.query) || '';
    const result = await smartFindService({ query, db });
    if (!result.success) return bad(400, result.error);
    ok(res, result);
  }));

  app.get('/api/services/smart-find', h(async (req, res) => {
    const query = req.query.q || req.query.query || '';
    const result = await smartFindService({ query, db });
    if (!result.success) return bad(400, result.error);
    ok(res, result);
  }));

  app.get('/api/services/emergency-availability', h(async (req, res) => {
    let cat = req.query.cat ? String(req.query.cat).trim() : null;
    if (!cat && req.query.serviceId) {
      const s = await db.queryOne('SELECT cat FROM services WHERE id = $1', [Number(req.query.serviceId)]);
      if (s) cat = s.cat;
    }
    const row = cat
      ? await db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'worker' AND online = 1 AND skill = $1", [cat])
      : await db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'worker' AND online = 1");
    const onlineCount = Number(row?.c || 0);
    ok(res, {
      category: cat || 'All',
      available: onlineCount > 0,
      online_technicians: onlineCount,
      emergency_fee: EMERGENCY_FEE,
      message: onlineCount > 0
        ? `${onlineCount} verified technician(s) abhi online hain (₹${EMERGENCY_FEE} express priority fee)`
        : `Abhi ${cat || 'is category'} mein koi live emergency technician online nahi hai`
    });
  }));

  app.get('/api/services/:id', h(async (req, res) => {
    const sId = Number(req.params.id);
    if (!Number.isInteger(sId) || sId <= 0) bad(400, 'Invalid service ID');
    const service = await db.queryOne('SELECT * FROM services WHERE id = $1', [sId]);
    if (!service) bad(404, 'Service nahi mili');

    const [provStats, reviewStats, reviewsRes] = await Promise.all([
      db.queryOne(
        `SELECT COUNT(*) AS total_verified,
                SUM(CASE WHEN online = 1 THEN 1 ELSE 0 END) AS online_count
         FROM users WHERE role = 'worker' AND COALESCE(id_verified, 1) = 1 AND skill = $1`,
        [service.cat]
      ),
      db.queryOne(
        `SELECT ROUND(AVG(r.rating)::numeric, 1) AS avg_rating, COUNT(*) AS review_count
         FROM reviews r JOIN bookings b ON b.id = r.booking_id
         WHERE b.service_id = $1 AND COALESCE(r.is_hidden, 0) = 0`,
        [sId]
      ).catch(() => ({ avg_rating: null, review_count: 0 })),
      db.query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS customer_name
         FROM reviews r
         JOIN bookings b ON b.id = r.booking_id
         JOIN users u ON u.id = r.customer_id
         WHERE b.service_id = $1 AND COALESCE(r.is_hidden, 0) = 0
         ORDER BY r.id DESC LIMIT 15`,
        [sId]
      ).catch(() => ({ rows: [] }))
    ]);

    ok(res, {
      service: {
        ...service,
        duration_minutes: Number(service.duration_minutes || 60),
        warranty_days: Number(service.warranty_days || 30),
        avg_rating: reviewStats && reviewStats.avg_rating ? Number(reviewStats.avg_rating) : Number(service.rating || 4.8),
        review_count: Number(reviewStats?.review_count || 0),
        verified_providers: Number(provStats?.total_verified || 0),
        online_providers: Number(provStats?.online_count || 0)
      },
      reviews: reviewsRes.rows
    });
  }));

  app.get('/api/providers', h(async (req, res) => {
    const { cat, q, area, min_rating, online, sort } = req.query;
    const conditions = ["u.role = 'worker'", 'COALESCE(u.id_verified, 1) = 1', "COALESCE(u.verification_status, 'approved') = 'approved'"];
    const params = [];
    let idx = 1;

    if (cat && cat !== 'All' && cat !== 'Sab') {
      conditions.push(`u.skill = $${idx++}`);
      params.push(String(cat).trim());
    }
    if (online === '1' || online === 'true') {
      conditions.push('u.online = 1');
    }
    if (q && String(q).trim()) {
      conditions.push(`(u.name ILIKE $${idx} OR u.skill ILIKE $${idx} OR COALESCE(u.service_areas, '') ILIKE $${idx})`);
      params.push(`%${String(q).trim()}%`);
      idx++;
    }
    if (area && String(area).trim()) {
      conditions.push(`COALESCE(u.service_areas, '') ILIKE $${idx++}`);
      params.push(`%${String(area).trim()}%`);
    }

    const rowsRes = await db.query(
      `SELECT u.id, u.name, u.skill, u.online, u.experience_years, u.service_areas, u.bio, u.base_rate,
              COALESCE(u.id_verified, 1) AS id_verified
       FROM users u
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.online DESC, u.id ASC
       LIMIT 100`,
      params
    );

    const providers = [];
    for (const w of rowsRes.rows) {
      const [revRes, compRes] = await Promise.all([
        db.queryOne('SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE worker_id = $1 AND COALESCE(is_hidden, 0) = 0', [w.id])
          .catch(() => ({ avg_rating: null, review_count: 0 })),
        db.queryOne("SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status = 'completed'", [w.id])
          .catch(() => ({ c: 0 }))
      ]);
      const avgRating = revRes && revRes.avg_rating ? Number(revRes.avg_rating) : 0;
      if (min_rating && Number(min_rating) > 0 && avgRating < Number(min_rating)) continue;
      providers.push({
        id: w.id,
        name: w.name,
        skill: w.skill,
        online: Boolean(w.online),
        verified: Boolean(w.id_verified),
        experience_years: w.experience_years != null ? Number(w.experience_years) : 0,
        service_areas: w.service_areas || '',
        bio: w.bio || '',
        base_rate: w.base_rate != null ? Number(w.base_rate) : null,
        avg_rating: avgRating,
        review_count: Number(revRes?.review_count || 0),
        completed_jobs: Number(compRes?.c || 0)
      });
    }

    if (sort === 'exp') providers.sort((a, b) => b.experience_years - a.experience_years);
    else if (sort === 'jobs') providers.sort((a, b) => b.completed_jobs - a.completed_jobs);
    else providers.sort((a, b) => (Number(b.online) - Number(a.online)) || (b.avg_rating - a.avg_rating));

    ok(res, { providers });
  }));

  app.get('/api/providers/:id', h(async (req, res) => {
    const pId = Number(req.params.id);
    if (!Number.isInteger(pId) || pId <= 0) bad(400, 'Invalid provider ID');
    const w = await db.queryOne(
      `SELECT id, name, skill, online, experience_years, service_areas, bio, base_rate, COALESCE(id_verified, 1) AS id_verified
       FROM users WHERE id = $1 AND role = 'worker' AND COALESCE(id_verified, 1) = 1`,
      [pId]
    );
    if (!w) bad(404, 'Verified provider nahi mila');

    const [revStats, compRes, reviewsRes, svcRes] = await Promise.all([
      db.queryOne('SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE worker_id = $1 AND COALESCE(is_hidden, 0) = 0', [w.id])
        .catch(() => ({ avg_rating: null, review_count: 0 })),
      db.queryOne("SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status = 'completed'", [w.id])
        .catch(() => ({ c: 0 })),
      db.query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS customer_name, s.name AS service_name
         FROM reviews r
         JOIN bookings b ON b.id = r.booking_id
         JOIN services s ON s.id = b.service_id
         JOIN users u ON u.id = r.customer_id
         WHERE r.worker_id = $1 AND COALESCE(r.is_hidden, 0) = 0
         ORDER BY r.id DESC LIMIT 20`,
        [w.id]
      ).catch(() => ({ rows: [] })),
      db.query('SELECT id, cat, name, price, rating FROM services WHERE cat = $1 ORDER BY id ASC', [w.skill])
        .catch(() => ({ rows: [] }))
    ]);

    ok(res, {
      provider: {
        id: w.id,
        name: w.name,
        skill: w.skill,
        online: Boolean(w.online),
        verified: Boolean(w.id_verified),
        experience_years: w.experience_years != null ? Number(w.experience_years) : 0,
        service_areas: w.service_areas || '',
        bio: w.bio || '',
        base_rate: w.base_rate != null ? Number(w.base_rate) : null,
        avg_rating: revStats && revStats.avg_rating ? Number(revStats.avg_rating) : 0,
        review_count: Number(revStats?.review_count || 0),
        completed_jobs: Number(compRes?.c || 0)
      },
      reviews: reviewsRes.rows,
      services: svcRes.rows
    });
  }));

  // ---------- Categories ----------
  app.get('/api/categories', h(async (req, res) => {
    let categories = [];
    try {
      const result = await db.query('SELECT id, name, slug, icon, description FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
      categories = result.rows;
    } catch {
      categories = CATEGORIES.map((c, i) => ({ id: i + 1, name: c, slug: c.toLowerCase().replace(/[^a-z0-9]+/g, '-'), icon: 'tool', description: `${c} services in Dhanbad` }));
    }
    ok(res, { categories: categories.length ? categories : CATEGORIES.map((c, i) => ({ id: i + 1, name: c, slug: c.toLowerCase().replace(/[^a-z0-9]+/g, '-'), icon: 'tool' })) });
  }));

  // ---------- Customer Saved Addresses ----------
  app.get('/api/addresses', auth('customer'), h(async (req, res) => {
    try {
      const result = await db.query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, id DESC', [req.user.id]);
      ok(res, { addresses: result.rows });
    } catch {
      ok(res, { addresses: [] });
    }
  }));

  app.post('/api/addresses', auth('customer'), h(async (req, res) => {
    const { label, address_line, landmark, city, pincode, is_default, lat, lng } = req.body;
    if (!String(address_line || '').trim()) bad(400, 'Address line required hai');
    const lbl = String(label || 'Home').trim().slice(0, 50);
    const line = String(address_line).trim().slice(0, 300);
    const lmark = String(landmark || '').trim().slice(0, 150);
    const cty = String(city || 'Dhanbad').trim().slice(0, 100);
    const pin = String(pincode || '826001').trim().slice(0, 10);
    const def = is_default ? 1 : 0;
    const nLat = lat != null && Number.isFinite(Number(lat)) && Number(lat) >= -90 && Number(lat) <= 90 ? Number(lat) : null;
    const nLng = lng != null && Number.isFinite(Number(lng)) && Number(lng) >= -180 && Number(lng) <= 180 ? Number(lng) : null;

    await db.transaction(async (tx) => {
      if (def === 1) {
        await tx.query('UPDATE addresses SET is_default = 0 WHERE user_id = $1', [req.user.id]);
      }
      const ins = await tx.query(
        `INSERT INTO addresses (user_id, label, address_line, landmark, city, pincode, lat, lng, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [req.user.id, lbl, line, lmark, cty, pin, nLat, nLng, def]
      );
      const newAddress = await tx.queryOne('SELECT * FROM addresses WHERE id = $1', [ins.rows[0].id]);
      ok(res, { address: newAddress, message: 'Address save ho gaya' }, 201);
    });
  }));

  app.delete('/api/addresses/:id', auth('customer'), h(async (req, res) => {
    const id = Number(req.params.id);
    const r = await db.query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (r.rowCount === 0) bad(404, 'Address nahi mila');
    ok(res, { message: 'Address delete kar diya gaya' });
  }));

  // ---------- Coupons & Offers ----------
  app.get('/api/coupons', h(async (req, res) => {
    try {
      const result = await db.query('SELECT code, title, discount_type, discount_value, min_order_amount, max_discount FROM coupons WHERE is_active = 1 ORDER BY id DESC');
      ok(res, { coupons: result.rows });
    } catch {
      ok(res, { coupons: [] });
    }
  }));

  app.post('/api/coupons/apply', authOptional, h(async (req, res) => {
    const { code, amount } = req.body;
    if (!code || !amount) bad(400, 'Coupon code aur amount required hain');
    const orderAmt = Number(amount);
    if (!Number.isFinite(orderAmt) || orderAmt <= 0) bad(400, 'Valid amount daalein');

    const coupon = await db.queryOne('SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) AND is_active = 1', [String(code).trim()]);
    if (!coupon) bad(404, 'Coupon invalid ya expired hai');

    if (orderAmt < coupon.min_order_amount) {
      bad(400, `Ye coupon minimum ₹${coupon.min_order_amount} ke order par hi valid hai`);
    }

    let discount = 0;
    if (coupon.discount_type === 'percentage') {
      discount = Math.round((orderAmt * coupon.discount_value) / 100);
      if (coupon.max_discount && discount > coupon.max_discount) {
        discount = coupon.max_discount;
      }
    } else {
      discount = Math.min(coupon.discount_value, orderAmt);
    }

    const finalAmount = Math.max(0, orderAmt - discount);
    ok(res, {
      valid: true,
      code: coupon.code,
      title: coupon.title,
      discount_amount: discount,
      final_amount: finalAmount
    });
  }));

  // ---------- Bookings ----------
  const LABEL = {
    requested: 'Booking confirm', assigned: 'Worker assign hua', on_the_way: 'Worker raste mein hai', inspecting: 'Worker jaanch kar raha hai',
    quoted: 'Quote taiyaar', in_progress: 'Kaam chal raha hai', completed: 'Kaam poora', closed: 'Quote reject, visit fee baaki', cancelled: 'Booking cancel hui'
  };
  const ACTIVE_TRACKING_STATUSES = ['assigned', 'on_the_way', 'inspecting', 'quoted', 'in_progress'];

  const isProviderAvailableForDate = async (workerId, dateStr) => {
    if (!workerId || !dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())) {
      return { available: true, reason: null };
    }
    try {
      const dow = new Date(`${String(dateStr).trim()}T00:00:00Z`).getUTCDay();
      const availRow = await db.queryOne(
        'SELECT is_available, start_time, end_time FROM provider_availability WHERE provider_id = $1 AND day_of_week = $2',
        [Number(workerId), dow]
      );
      if (availRow && Number(availRow.is_available) === 0) {
        return { available: false, reason: 'Provider marked unavailable on selected date' };
      }
      return { available: true, reason: null, window: availRow || null };
    } catch {
      return { available: true, reason: null };
    }
  };

  const notifyAdmins = async ({ bookingId = null, title, body, type = 'admin_alert', dedupePrefix = null }) => {
    try {
      const adminsRes = await db.query("SELECT id FROM users WHERE role = 'admin' AND COALESCE(account_status, 'active') = 'active'");
      for (const adm of (adminsRes.rows || [])) {
        await notifyUser({
          userId: adm.id,
          bookingId,
          title,
          body,
          type,
          dedupeKey: dedupePrefix ? `${dedupePrefix}_u${adm.id}` : null
        });
      }
    } catch {}
  };

  const calcDistanceAndEta = (lat1, lng1, lat2, lng2) => {
    if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) {
      return { distance_km: null, eta_minutes: null };
    }
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(Number(lat2) - Number(lat1));
    const dLng = toRad(Number(lng2) - Number(lng1));
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(Number(lat1))) * Math.cos(toRad(Number(lat2))) * Math.sin(dLng / 2) ** 2;
    const distanceKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const urbanKm = distanceKm * 1.35;
    const eta = distanceKm <= 0.15 ? 1 : Math.max(2, Math.round((urbanKm / 22) * 60));
    return { distance_km: Number(distanceKm.toFixed(2)), eta_minutes: eta };
  };

  const notifyUser = async ({ userId, bookingId = null, title, body, type = 'booking_status', dedupeKey = null }) => {
    if (!userId || !body) return;
    try {
      await db.query(
        `INSERT INTO notifications (user_id, booking_id, title, body, type, dedupe_key)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id, dedupe_key) DO NOTHING`,
        [userId, bookingId, String(title || 'FixMate Update').slice(0, 140), String(body).slice(0, 500), type, dedupeKey]
      );
    } catch {
      // non-fatal notification failsafe
    }
  };

  const SELECT = `SELECT b.*, s.name AS service, s.cat, s.price,
    c.name AS customer_name, c.phone AS customer_phone,
    w.name AS worker_name, w.phone AS worker_phone, w.skill AS worker_skill, w.id_verified AS worker_verified,
    r.rating AS customer_rating, r.comment AS customer_comment, r.created_at AS reviewed_at
    FROM bookings b
    JOIN services s ON s.id = b.service_id
    JOIN users c ON c.id = b.customer_id
    LEFT JOIN users w ON w.id = b.worker_id
    LEFT JOIN reviews r ON r.booking_id = b.id`;

  const view = (b, u) => {
    const {
      start_code, customer_phone, worker_phone,
      worker_lat, worker_lng, eta_minutes, tracking_active, location_updated_at,
      ...rest
    } = b;
    const workerAuthorizedCustomer = u.role !== 'worker' || (b.worker_id === u.id && !['requested', 'cancelled'].includes(b.status));
    const address = workerAuthorizedCustomer
      ? b.address
      : 'Address accept karne ke baad milega';
    const formattedAddress = workerAuthorizedCustomer ? b.formatted_address : null;
    const customerName = workerAuthorizedCustomer ? b.customer_name : 'FixMate Customer';
    const customerLat = workerAuthorizedCustomer ? b.customer_lat : null;
    const customerLng = workerAuthorizedCustomer ? b.customer_lng : null;
    const contactPhone = u.role === 'customer'
      ? (b.worker_id && !['requested', 'cancelled'].includes(b.status) ? worker_phone : null)
      : (workerAuthorizedCustomer ? customer_phone : null);

    // Strictly expose technician live coordinates ONLY during an active tracking job
    const canSeeLocation = ACTIVE_TRACKING_STATUSES.includes(b.status) &&
      Boolean(tracking_active) &&
      worker_lat != null && worker_lng != null;

    const trackingFields = canSeeLocation
      ? {
          tracking_active: true,
          worker_lat: Number(worker_lat),
          worker_lng: Number(worker_lng),
          eta_minutes: eta_minutes != null ? Number(eta_minutes) : null,
          location_updated_at
        }
      : {
          tracking_active: false,
          worker_lat: null,
          worker_lng: null,
          eta_minutes: null,
          location_updated_at: null
        };

    return {
      ...rest,
      ...trackingFields,
      customer_name: customerName,
      customer_lat: customerLat,
      customer_lng: customerLng,
      formatted_address: formattedAddress,
      address,
      contact_phone: contactPhone,
      label: (STATUS_LABELS[u?.language || 'en'] && STATUS_LABELS[u?.language || 'en'][b.status]) || LABEL[b.status] || b.status,
      ...(u.id === b.customer_id ? { start_code } : {})
    };
  };

  const load = async (id) => (await db.queryOne(`${SELECT} WHERE b.id = $1`, [+id])) || bad(404, 'Booking nahi mili');
  const mine = (b, u) => { if (u.role === 'customer' ? b.customer_id !== u.id : b.worker_id !== u.id) bad(403, 'Ye booking tumhari nahi hai'); };

  const NOTIF_TEXT = {
    assigned: ['Technician Assigned', 'Verified technician ne aapka job accept kar liya hai.'],
    on_the_way: ['Technician On The Way', 'Aapka technician aapke ghar ke liye nikal chuka hai. Live map par track karein!'],
    inspecting: ['Technician Arrived', 'Technician pahuch chuka hai aur inspection shuru ho gayi hai.'],
    quoted: ['Inspection Quote Ready', 'Technician ne repair estimate bhej diya hai. Kripya approve karein.'],
    in_progress: ['Work In Progress', 'Aapke quote ke anusaar kaam shuru ho gaya hai.'],
    completed: ['Service Completed', 'Kaam poora ho gaya hai! Apna digital invoice aur 30-day warranty dekhein.'],
    cancelled: ['Booking Cancelled', 'Aapki booking cancel kar di gayi hai.']
  };

  const move = async (b, from, to, setFields = {}, actorId = null, notes = null) => {
    const mergedFields = { ...setFields };
    // Immediately wipe & stop technician GPS coordinates whenever booking leaves active tracking phase
    if (['completed', 'closed', 'cancelled'].includes(to)) {
      mergedFields.worker_lat = null;
      mergedFields.worker_lng = null;
      mergedFields.tracking_active = 0;
      mergedFields.eta_minutes = null;
      mergedFields.location_updated_at = null;
    }

    const fields = ['status = $1'];
    const values = [to];
    let idx = 2;
    for (const [key, val] of Object.entries(mergedFields)) {
      fields.push(`${key} = $${idx++}`);
      values.push(val);
    }
    const idIdx = idx++;
    const statusIdx = idx++;
    values.push(b.id, from);
    const sql = `UPDATE bookings SET ${fields.join(', ')} WHERE id = $${idIdx} AND status = $${statusIdx}`;
    const r = await db.query(sql, values);
    if (r.rowCount !== 1) bad(409, `Abhi ye action possible nahi (status: ${b.status})`);
    try {
      await db.query(
        'INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by_user_id, notes) VALUES ($1, $2, $3, $4, $5)',
        [b.id, from, to, actorId, notes]
      );
    } catch {
      // audit history failsafe
    }

    if (NOTIF_TEXT[to]) {
      let custLang = 'en';
      try {
        const custRow = await db.queryOne('SELECT language FROM users WHERE id = $1', [b.customer_id]);
        custLang = normalizeLang(custRow?.language) || 'en';
      } catch {}
      const tpl = (NOTIF_TEMPLATES[custLang] && NOTIF_TEMPLATES[custLang][to]) || NOTIF_TEXT[to];
      const [nTitle, nBody] = tpl;
      await notifyUser({
        userId: b.customer_id,
        bookingId: b.id,
        title: `${nTitle} (#${b.id})`,
        body: nBody,
        type: 'booking_status',
        dedupeKey: `booking_${b.id}_${to}`
      });
    }

    const assignedWorkerId = mergedFields.worker_id || b.worker_id;
    if (assignedWorkerId && ['in_progress', 'closed', 'cancelled'].includes(to) && actorId !== assignedWorkerId) {
      const wMsgMap = {
        in_progress: ['Quote Approved', `Customer ne Booking #${b.id} ka quote approve kar diya hai.`],
        closed: ['Quote Rejected', `Customer ne Booking #${b.id} ka quote reject kiya.`],
        cancelled: ['Booking Cancelled', `Booking #${b.id} cancel ho gayi hai.`]
      };
      const [wt, wb] = wMsgMap[to];
      await notifyUser({
        userId: assignedWorkerId,
        bookingId: b.id,
        title: `${wt} (#${b.id})`,
        body: wb,
        type: 'booking_status',
        dedupeKey: `booking_${b.id}_worker_${to}`
      });
    }

    if (['assigned', 'completed', 'cancelled'].includes(to)) {
      await notifyAdmins({
        bookingId: b.id,
        title: `Booking #${b.id} -> ${to.replace(/_/g, ' ').toUpperCase()}`,
        body: `Booking #${b.id} (${b.service || 'Service'}) ka status ab '${to}' hai.`,
        type: 'admin_booking_update',
        dedupePrefix: `adm_b${b.id}_${to}`
      });
    }
  };

  app.post('/api/bookings', auth('customer'), h(async (req, res) => {
    const {
      serviceId, slot, address, formatted_address, pay, issue_desc, instructions, photo_url,
      coupon_code, is_emergency, customer_lat, customer_lng,
      pincode, family_member_name, amc_subscription_id,
      scheduled_date, scheduled_time, preferred_worker_id
    } = req.body;
    const s = (await db.queryOne('SELECT id, cat, name, price FROM services WHERE id = $1', [+serviceId])) || bad(400, 'Service nahi mili');

    const cleanDate = scheduled_date ? String(scheduled_date).trim().slice(0, 20) : null;
    const cleanTime = scheduled_time ? String(scheduled_time).trim().slice(0, 40) : null;
    const resolvedSlot = String(slot || (cleanDate && cleanTime ? `${cleanDate} (${cleanTime})` : '')).trim();
    const resolvedAddress = String(address || formatted_address || '').trim();
    const resolvedFormattedAddr = formatted_address ? String(formatted_address).trim().slice(0, 300) : resolvedAddress.slice(0, 300);

    if (!resolvedSlot || !resolvedAddress) bad(400, 'Slot aur address zaruri hain');
    if (!['wallet', 'cash', 'razorpay'].includes(pay)) bad(400, 'Payment wallet, cash ya online hona chahiye');

    let validPreferredWorkerId = null;
    let preferredWorkerName = null;
    if (preferred_worker_id) {
      const pw = await db.queryOne(
        "SELECT * FROM users WHERE id = $1 AND role = 'worker'",
        [Number(preferred_worker_id)]
      );
      if (!pw || !isProviderApproved(pw) || pw.account_status === 'suspended') {
        bad(400, 'Selected provider verified nahi hai');
      }
      if (!getProviderCategories(pw).includes(s.cat)) {
        bad(400, `Selected provider ${s.cat} category mein nahi hai`);
      }
      if (cleanDate) {
        const availCheck = await isProviderAvailableForDate(pw.id, cleanDate);
        if (!availCheck.available) {
          bad(409, 'Selected provider is date par unavailable hai');
        }
      }
      if (cleanDate && cleanTime) {
        const slotConflict = await db.queryOne(
          `SELECT id FROM bookings
           WHERE (worker_id = $1 OR preferred_worker_id = $1)
             AND scheduled_date = $2 AND scheduled_time = $3
             AND status NOT IN ('completed', 'closed', 'cancelled')`,
          [pw.id, cleanDate, cleanTime]
        );
        if (slotConflict) {
          bad(409, `Selected provider is time slot (${cleanTime}) mein pehle se booked hai`);
        }
      }
      validPreferredWorkerId = pw.id;
      preferredWorkerName = pw.name || null;
    }

    // Optional Pincode Serviceability check (Section 21)
    if (pincode && String(pincode).trim()) {
      const cleanPin = String(pincode).trim();
      const area = await db.queryOne('SELECT * FROM service_areas WHERE pincode = $1 AND is_active = 1', [cleanPin]);
      if (!area) bad(400, `Pincode ${cleanPin} abhi FixMate service zone mein nahi hai`);
    }

    // Real Emergency Availability Check (Section 11: Never promise instant service unless technician is online)
    const emergency = is_emergency ? 1 : 0;
    let emergencyFee = 0;
    if (emergency) {
      const onlineRow = await db.queryOne(
        "SELECT COUNT(*) AS c FROM users WHERE role = 'worker' AND online = 1 AND skill = $1",
        [s.cat]
      );
      if (Number(onlineRow?.c || 0) === 0) {
        bad(409, `Abhi ${s.cat} mein koi online emergency technician available nahi hai. Kripya normal scheduled slot chunein.`);
      }
      emergencyFee = EMERGENCY_FEE;
    }

    const code = String(crypto.randomInt(1000, 10000));

    // Optional Active AMC Subscription Check & Visit Redemption (Section 13)
    let validDiscount = 0;
    let validCouponCode = null;
    let validAmcSubId = null;

    if (amc_subscription_id) {
      const sub = await db.queryOne(
        `SELECT sub.*, p.category FROM amc_subscriptions sub
         JOIN amc_plans p ON p.id = sub.plan_id
         WHERE sub.id = $1 AND sub.user_id = $2 AND sub.status = 'active'`,
        [Number(amc_subscription_id), req.user.id]
      );
      if (!sub) bad(404, 'Active AMC subscription nahi mili');
      if (sub.visits_used >= sub.visits_total) bad(409, 'Is AMC plan ki sabhi free visits use ho chuki hain');
      if (new Date(sub.end_date).getTime() < Date.now()) bad(409, 'Ye AMC subscription expire ho chuki hai');
      validAmcSubId = sub.id;
      validDiscount = s.price;
      validCouponCode = `AMC-#${sub.id}`;
    } else if (coupon_code) {
      const cpn = await db.queryOne('SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) AND is_active = 1', [String(coupon_code).trim()]);
      if (cpn && Number(s.price) >= cpn.min_order_amount) {
        validCouponCode = cpn.code;
        if (cpn.discount_type === 'percentage') {
          validDiscount = Math.round((s.price * cpn.discount_value) / 100);
          if (cpn.max_discount && validDiscount > cpn.max_discount) validDiscount = cpn.max_discount;
        } else {
          validDiscount = Math.min(cpn.discount_value, s.price);
        }
      }
    }

    const desc = (issue_desc || instructions) ? String(issue_desc || instructions).trim().slice(0, 500) : null;
    const cleanInstructions = instructions ? String(instructions).trim().slice(0, 500) : desc;
    const photo = photo_url ? String(photo_url).trim().slice(0, 100000) : null;
    const famName = family_member_name ? String(family_member_name).trim().slice(0, 100) : null;

    let cLat = null;
    let cLng = null;
    if (customer_lat != null && customer_lng != null) {
      const pLat = Number(customer_lat);
      const pLng = Number(customer_lng);
      if (Number.isFinite(pLat) && pLat >= -90 && pLat <= 90 && Number.isFinite(pLng) && pLng >= -180 && pLng <= 180) {
        cLat = pLat;
        cLng = pLng;
      }
    } else {
      try {
        const defAddr = await db.queryOne('SELECT lat, lng FROM addresses WHERE user_id = $1 AND lat IS NOT NULL AND lng IS NOT NULL ORDER BY is_default DESC, id DESC LIMIT 1', [req.user.id]);
        if (defAddr) {
          cLat = Number(defAddr.lat);
          cLng = Number(defAddr.lng);
        }
      } catch {}
    }

    const id = await db.transaction(async (tx) => {
      if (validAmcSubId) {
        const upd = await tx.query(
          `UPDATE amc_subscriptions SET visits_used = visits_used + 1 WHERE id = $1 AND visits_used < visits_total`,
          [validAmcSubId]
        );
        if (upd.rowCount !== 1) bad(409, 'AMC visit limit poori ho chuki hai');
      }
      const ins = await tx.query(
        `INSERT INTO bookings (customer_id, preferred_worker_id, service_id, slot, scheduled_date, scheduled_time, address, formatted_address, pay, start_code, issue_desc, instructions, photo_url, coupon_code, discount_amount, is_emergency, customer_lat, customer_lng, emergency_fee, family_member_name, amc_subscription_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21) RETURNING id`,
        [req.user.id, validPreferredWorkerId, s.id, resolvedSlot.slice(0, 60), cleanDate, cleanTime, resolvedAddress.slice(0, 200), resolvedFormattedAddr, pay, code, desc, cleanInstructions, photo, validCouponCode, validDiscount, emergency, cLat, cLng, emergencyFee, famName, validAmcSubId]
      );
      const createdId = ins.rows[0].id;
      await tx.query(
        'INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by_user_id, notes) VALUES ($1, $2, $3, $4, $5)',
        [createdId, null, 'requested', req.user.id, preferredWorkerName ? `Booking created (Preferred: ${preferredWorkerName})` : 'Booking created by customer']
      );
      return createdId;
    });

    await notifyUser({
      userId: req.user.id,
      bookingId: id,
      title: `Booking Confirmed (#${id})`,
      body: `Aapki service booking confirm ho gayi hai. Safety Code: ${code}.`,
      type: 'booking_status',
      dedupeKey: `booking_${id}_requested`
    });
    if (validPreferredWorkerId) {
      await notifyUser({
        userId: validPreferredWorkerId,
        bookingId: id,
        title: `New Customer Request (#${id})`,
        body: `${s.name} ke liye naya request (${resolvedSlot.slice(0, 60)}) aaya hai.`,
        type: 'job_request',
        dedupeKey: `booking_${id}_pref_w_${validPreferredWorkerId}`
      });
    }
    await notifyAdmins({
      bookingId: id,
      title: `New Booking Request (#${id})`,
      body: `${s.name} · Slot: ${resolvedSlot.slice(0, 50)} · ${resolvedAddress.slice(0, 70)}`,
      type: 'admin_booking_update',
      dedupePrefix: `adm_b${id}_new`
    });
    ok(res, { booking: view(await load(id), req.user) }, 201);
  }));

  app.get('/api/bookings', auth(), h(async (req, res) => {
    const u = req.user;
    if (u.role === 'customer') {
      const result = await db.query(`${SELECT} WHERE b.customer_id = $1 ORDER BY b.id DESC`, [u.id]);
      return ok(res, { bookings: result.rows.map((b) => view(b, u)) });
    }
    if (!isProviderApproved(u)) {
      const result = await db.query(`${SELECT} WHERE b.worker_id = $1 ORDER BY b.id DESC`, [u.id]);
      return ok(res, { bookings: result.rows.map((b) => view(b, u)) });
    }
    const cats = getProviderCategories(u);
    const rejRes = await db.query('SELECT booking_id FROM provider_job_rejections WHERE worker_id = $1', [u.id]);
    const rejectedIds = new Set((rejRes.rows || []).map((r) => Number(r.booking_id)));
    const result = await db.query(`${SELECT} WHERE b.worker_id = $1 OR b.status = 'requested' ORDER BY b.id DESC`, [u.id]);
    const visible = (result.rows || []).filter((b) =>
      b.worker_id === u.id || (b.status === 'requested' && cats.includes(b.cat) && !rejectedIds.has(Number(b.id)))
    );
    ok(res, { bookings: visible.map((b) => view(b, u)) });
  }));

  // Available Time Slots for Date Selection (placed BEFORE /api/bookings/:id)
  app.get('/api/bookings/available-slots', h(async (req, res) => {
    const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const todayStr = nowIst.toISOString().slice(0, 10);
    const reqDate = String(req.query.date || todayStr).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reqDate)) bad(400, 'Date YYYY-MM-DD format mein honi chahiye');
    const isToday = reqDate === todayStr;
    const isPastDate = reqDate < todayStr;
    const currentHour = nowIst.getUTCHours();

    const baseWindows = [
      { id: 'express', label: 'Express (Within 60 min)', startHour: 0, endHour: 22, onlyToday: true },
      { id: '09_11', label: '09:00 AM - 11:00 AM', startHour: 9, endHour: 11 },
      { id: '11_13', label: '11:00 AM - 01:00 PM', startHour: 11, endHour: 13 },
      { id: '14_16', label: '02:00 PM - 04:00 PM', startHour: 14, endHour: 16 },
      { id: '16_18', label: '04:00 PM - 06:00 PM', startHour: 16, endHour: 18 },
      { id: '18_20', label: '06:00 PM - 08:00 PM', startHour: 18, endHour: 20 }
    ];

    let bookedTimes = new Set();
    let providerDayBlocked = false;
    const providerId = req.query.provider_id ? Number(req.query.provider_id) : null;
    if (providerId) {
      const availDay = await isProviderAvailableForDate(providerId, reqDate);
      if (!availDay.available) providerDayBlocked = true;
      const existing = await db.query(
        `SELECT scheduled_time, slot FROM bookings
         WHERE (worker_id = $1 OR preferred_worker_id = $1)
           AND scheduled_date = $2
           AND status NOT IN ('completed', 'closed', 'cancelled')`,
        [providerId, reqDate]
      );
      existing.rows.forEach((r) => {
        if (r.scheduled_time) bookedTimes.add(r.scheduled_time);
      });
    }

    const slots = baseWindows
      .filter((w) => !w.onlyToday || isToday)
      .map((w) => {
        let available = !isPastDate && !providerDayBlocked;
        let reason = isPastDate ? 'Past date' : (providerDayBlocked ? 'Provider unavailable on this day' : null);
        if (available && isToday && !w.onlyToday && currentHour >= w.endHour - 1) {
          available = false;
          reason = 'Time window passed';
        }
        if (available && bookedTimes.has(w.label)) {
          available = false;
          reason = 'Provider booked in this slot';
        }
        return { id: w.id, label: w.label, available, reason };
      });

    ok(res, { date: reqDate, slots });
  }));

  // Service History & Warranty Eligibility (Section 10 — placed BEFORE /api/bookings/:id)
  app.get('/api/bookings/warranty-history', auth('customer'), h(async (req, res) => {
    const rows = await db.query(
      `${SELECT} WHERE b.customer_id = $1 AND b.status IN ('completed', 'closed') ORDER BY b.id DESC LIMIT 50`,
      [req.user.id]
    );
    const items = rows.rows.map((b) => {
      const days = b.status === 'closed' ? 0 : (Number(b.warranty_days) || 30);
      const baseTime = new Date(b.completed_at || b.created_at || Date.now()).getTime();
      const expiryMs = baseTime + days * 24 * 60 * 60 * 1000;
      return {
        booking_id: b.id,
        service: b.service,
        category: b.cat,
        booked_at: b.created_at,
        completed_at: b.completed_at || b.created_at,
        technician_name: b.worker_name || 'Verified Partner',
        technician_verified: Boolean(b.worker_verified),
        parts_desc: b.parts_desc || null,
        parts_cost: Number(b.parts || 0),
        total_paid: Number(b.total || b.price || 0),
        paid: Boolean(b.paid),
        warranty_days: days,
        parts_warranty_days: b.parts > 0 ? 90 : 0,
        warranty_valid_until: days > 0 ? new Date(expiryMs).toISOString() : null,
        warranty_active: days > 0 && Date.now() <= expiryMs,
        warranty_terms: days > 0
          ? `${days}-day service rework warranty${b.parts > 0 ? ' + 90-day genuine spare parts coverage' : ''}`
          : 'No service warranty (inspection quote rejected)'
      };
    });
    ok(res, { history: items });
  }));

  // 1-Click Repeat Booking Preview with Live Price & Availability Recheck (Section 12)
  app.get('/api/bookings/:id/repeat-preview', auth('customer'), h(async (req, res) => {
    const b = await load(req.params.id);
    mine(b, req.user);
    const svc = await db.queryOne('SELECT * FROM services WHERE id = $1', [b.service_id]);
    if (!svc) bad(404, 'Ye service ab catalog mein uplabdh nahi hai');
    const techRow = await db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'worker' AND online = 1 AND skill = $1", [svc.cat]);
    const onlineCount = Number(techRow?.c || 0);
    let priceChanged = false;
    if (b.status === 'completed' || (Number(b.total) > 0 && b.status !== 'closed')) {
      const origBase = Math.max(0, Number(b.total) - Number(b.parts || 0) - Number(b.emergency_fee || 0) + Number(b.discount_amount || 0));
      priceChanged = origBase > 0 && origBase !== Number(svc.price);
    }
    ok(res, {
      service: svc,
      previous_booking: {
        id: b.id,
        address: b.address,
        slot: b.slot,
        pay: b.pay,
        issue_desc: b.issue_desc,
        family_member_name: b.family_member_name || null
      },
      price_changed: priceChanged,
      availability: {
        available: onlineCount > 0,
        online_technicians: onlineCount
      }
    });
  }));

  app.get('/api/bookings/:id', auth(), h(async (req, res) => {
    const b = await load(req.params.id);
    const canWorkerViewOpen = req.user.role === 'worker' && b.status === 'requested' && isProviderApproved(req.user) && getProviderCategories(req.user).includes(b.cat);
    if (!(b.customer_id === req.user.id || b.worker_id === req.user.id || canWorkerViewOpen))
      bad(403, 'Ye booking tumhari nahi hai');
    ok(res, { booking: view(b, req.user) });
  }));

  const step = (routePath, role, from, to, fn) => app.post(`/api/bookings/:id/${routePath}`, auth(role), h(async (req, res) => {
    const b = await load(req.params.id);
    if (routePath !== 'accept') mine(b, req.user);
    const extra = (fn && await fn(b, req)) || {};
    await move(b, from, to, extra.setFields || {}, req.user ? req.user.id : null, extra.notes || null);
    ok(res, { booking: view(await load(b.id), req.user) });
  }));

  step('accept', 'worker', 'requested', 'assigned', async (b, req) => {
    if (!isProviderApproved(req.user)) bad(403, 'Aapka provider verification abhi pending/inactive hai. Approval ke baad hi jobs accept kar sakte hain.');
    if (!req.user.online) bad(409, 'Pehle online aao');
    if (!getProviderCategories(req.user).includes(b.cat)) bad(403, 'Ye kaam tumhare skill ka nahi hai');
    if (b.scheduled_date) {
      const availCheck = await isProviderAvailableForDate(req.user.id, b.scheduled_date);
      if (!availCheck.available) bad(409, 'Aapne is din ke liye availability OFF rakhi hai');
    }
    if (b.scheduled_date && b.scheduled_time) {
      const conflict = await db.queryOne(
        `SELECT id FROM bookings
         WHERE worker_id = $1 AND id != $2 AND scheduled_date = $3 AND scheduled_time = $4
           AND status NOT IN ('completed', 'closed', 'cancelled')`,
        [req.user.id, b.id, b.scheduled_date, b.scheduled_time]
      );
      if (conflict) bad(409, `Is time slot (${b.scheduled_time}) mein aapke paas pehle se ek booking hai`);
    }
    return {
      setFields: { worker_id: req.user.id },
      notes: `Accepted by provider ${req.user.name || ('ID ' + req.user.id)}`
    };
  });

  app.post('/api/bookings/:id/reject-job', auth('worker'), h(async (req, res) => {
    const b = await load(req.params.id);
    if (b.status !== 'requested') bad(409, 'Sirf open requests ko reject kiya ja sakta hai');
    const reason = req.body?.reason ? String(req.body.reason).trim().slice(0, 250) : 'Declined by provider';
    await db.query(
      `INSERT INTO provider_job_rejections (booking_id, worker_id, reason)
       VALUES ($1, $2, $3)
       ON CONFLICT (booking_id, worker_id) DO NOTHING`,
      [b.id, req.user.id, reason]
    );
    ok(res, { message: 'Request aapki queue se hata di gayi hai' });
  }));

  step('on-the-way', 'worker', 'assigned', 'on_the_way');

  step('start', 'worker', 'on_the_way', 'inspecting', async (b, req) => {
    if (b.status !== 'on_the_way') return;
    if (b.start_code_tries >= 5) bad(429, 'Start code ke 5 galat try ho gaye');
    if (!same(b.start_code, String(req.body.code || ''))) {
      await db.query(`UPDATE bookings SET start_code_tries = start_code_tries + 1 WHERE id = $1 AND status = 'on_the_way' AND start_code_tries < 5`, [b.id]);
      bad(400, 'Start code galat hai');
    }
    const photo = req.body.start_photo_url ? String(req.body.start_photo_url).trim().slice(0, 100000) : null;
    return photo ? { setFields: { start_photo_url: photo } } : {};
  });

  step('quote', 'worker', 'inspecting', 'quoted', (b, req) => {
    const parts = Number(req.body.parts ?? 0);
    if (!Number.isInteger(parts) || parts < 0 || parts > 20000) bad(400, 'Parts ka amount 0 se 20000 ke beech ho');
    if (b.cat === 'Home Tutor' && parts) bad(400, 'Tutor ke quote mein parts nahi hote');
    const parts_desc = req.body.parts_desc ? String(req.body.parts_desc).trim().slice(0, 300) : null;
    const discount = Number(b.discount_amount || 0);
    const emergencyFee = Number(b.emergency_fee || 0);
    const subtotal = b.price + parts + emergencyFee;
    const total = Math.max(0, subtotal - discount);
    return { setFields: { parts, parts_desc, total } };
  });

  step('approve', 'customer', 'quoted', 'in_progress');
  step('reject', 'customer', 'quoted', 'closed', () => ({ setFields: { total: VISIT_FEE } }));
  step('complete', 'worker', 'in_progress', 'completed', (b, req) => {
    const photo = req.body.complete_photo_url ? String(req.body.complete_photo_url).trim().slice(0, 100000) : null;
    const setFields = { completed_at: new Date().toISOString() };
    if (photo) setFields.complete_photo_url = photo;
    return { setFields };
  });

  app.post('/api/bookings/:id/cancel', auth('customer'), h(async (req, res) => {
    const b = await load(req.params.id);
    mine(b, req.user);
    if (!['requested', 'assigned'].includes(b.status)) {
      bad(409, 'Kaam shuru hone ya raste me hone ke baad cancel nahi ho sakta');
    }
    const reason = req.body && req.body.reason ? String(req.body.reason).trim().slice(0, 300) : 'Cancelled by customer';
    await move(
      b,
      b.status,
      'cancelled',
      { cancellation_reason: reason, cancelled_at: new Date().toISOString() },
      req.user ? req.user.id : null
    );
    ok(res, { booking: view(await load(b.id), req.user), message: 'Booking cancel kar di gayi' });
  }));

  app.post('/api/bookings/:id/reschedule', auth('customer'), h(async (req, res) => {
    const { slot } = req.body;
    if (!slot || !String(slot).trim()) bad(400, 'Naya time slot chunein');
    const b = await load(req.params.id);
    mine(b, req.user);
    if (!['requested', 'assigned'].includes(b.status)) {
      bad(409, 'Worker ke nikalne ke baad slot reschedule nahi ho sakta');
    }
    const cleanSlot = String(slot).trim().slice(0, 60);
    await db.query('UPDATE bookings SET slot = $1 WHERE id = $2', [cleanSlot, b.id]);
    try {
      await db.query(
        'INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by_user_id, notes) VALUES ($1, $2, $3, $4, $5)',
        [b.id, b.status, b.status, req.user.id, 'Rescheduled to: ' + cleanSlot]
      );
    } catch {}
    ok(res, { booking: view(await load(b.id), req.user), message: 'Booking time slot update ho gaya' });
  }));

  // ---------- Live Technician Tracking & Notifications (Phase 7) ----------
  // Permission-based technician location update strictly scoped to active booking
  app.post('/api/bookings/:id/location', auth('worker'), h(async (req, res) => {
    if (req.user.account_status === 'suspended') {
      bad(403, 'Aapka account suspended hai');
    }
    const b = await load(req.params.id);
    mine(b, req.user);

    if (req.body && req.body.stop === true) {
      await db.query(
        'UPDATE bookings SET tracking_active = 0, worker_lat = NULL, worker_lng = NULL, eta_minutes = NULL, location_updated_at = NULL WHERE id = $1',
        [b.id]
      );
      if (b.tracking_active) {
        try {
          await db.query(
            'INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by_user_id, notes) VALUES ($1, $2, $3, $4, $5)',
            [b.id, b.status, b.status, req.user.id, 'Provider stopped live GPS sharing']
          );
        } catch {}
      }
      return ok(res, {
        tracking_active: false,
        worker_location: null,
        message: 'Live location sharing band kar di gayi'
      });
    }

    if (!ACTIVE_TRACKING_STATUSES.includes(b.status)) {
      bad(409, 'Live tracking sirf active job ke dauran hi chalu ho sakti hai');
    }

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      bad(400, 'Valid latitude aur longitude coordinates zaroori hain');
    }

    let calc = { distance_km: null, eta_minutes: null };
    if (b.customer_lat != null && b.customer_lng != null) {
      calc = calcDistanceAndEta(lat, lng, b.customer_lat, b.customer_lng);
    } else if (req.body?.eta_minutes != null && Number.isFinite(Number(req.body.eta_minutes))) {
      calc.eta_minutes = Math.max(1, Math.min(180, Math.round(Number(req.body.eta_minutes))));
    }

    const wasInactive = !b.tracking_active;
    const nowIso = new Date().toISOString();
    await db.query(
      `UPDATE bookings
       SET worker_lat = $1, worker_lng = $2, tracking_active = 1, eta_minutes = $3, location_updated_at = $4
       WHERE id = $5`,
      [lat, lng, calc.eta_minutes, nowIso, b.id]
    );
    if (wasInactive || req.body?.consent_granted === true) {
      try {
        await db.query(
          'INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by_user_id, notes) VALUES ($1, $2, $3, $4, $5)',
          [b.id, b.status, b.status, req.user.id, 'Provider granted consent for live GPS tracking']
        );
      } catch {}
    }

    if (calc.eta_minutes != null && calc.eta_minutes <= 5) {
      await notifyUser({
        userId: b.customer_id,
        bookingId: b.id,
        title: `Technician Arriving Soon (#${b.id})`,
        body: `Aapka technician lagbhag ${calc.eta_minutes} minute mein ghar pahuchne wala hai.`,
        type: 'tracking_eta',
        dedupeKey: `booking_${b.id}_arriving_soon`
      });
    }

    ok(res, {
      tracking_active: true,
      consent_recorded: true,
      worker_location: {
        lat,
        lng,
        eta_minutes: calc.eta_minutes,
        distance_km: calc.distance_km,
        updated_at: nowIso
      }
    });
  }));

  // Customer / Authorized Viewer: Read live technician tracking ONLY when active job
  app.get('/api/bookings/:id/tracking', auth(), h(async (req, res) => {
    const b = await load(req.params.id);
    const isAuthorized = req.user.role === 'admin' || b.customer_id === req.user.id || b.worker_id === req.user.id;
    if (!isAuthorized) {
      bad(403, 'Aapko is booking ki tracking dekhne ki anumati nahi hai');
    }

    let timeline = [];
    try {
      const hist = await db.query(
        'SELECT old_status, new_status, notes, created_at FROM booking_status_history WHERE booking_id = $1 ORDER BY id ASC',
        [b.id]
      );
      timeline = hist.rows;
    } catch {}

    const isJobActive = ACTIVE_TRACKING_STATUSES.includes(b.status);
    const hasCoords = isJobActive && Boolean(b.tracking_active) && b.worker_lat != null && b.worker_lng != null;

    let distInfo = { distance_km: null, eta_minutes: b.eta_minutes != null ? Number(b.eta_minutes) : null };
    if (hasCoords && b.customer_lat != null && b.customer_lng != null) {
      distInfo = calcDistanceAndEta(Number(b.worker_lat), Number(b.worker_lng), Number(b.customer_lat), Number(b.customer_lng));
    }

    const reqLang = normalizeLang(req.user?.language) || resolveLangFromRequest(req) || 'en';
    const localizedStatus = (STATUS_LABELS[reqLang] && STATUS_LABELS[reqLang][b.status]) || LABEL[b.status] || b.status;

    ok(res, {
      booking_id: b.id,
      status: b.status,
      status_label: localizedStatus,
      is_active_job: isJobActive,
      tracking_active: hasCoords,
      consent_granted: hasCoords,
      worker_location: hasCoords ? {
        lat: Number(b.worker_lat),
        lng: Number(b.worker_lng),
        eta_minutes: distInfo.eta_minutes,
        distance_km: distInfo.distance_km,
        updated_at: b.location_updated_at
      } : null,
      customer_location: b.customer_lat != null && b.customer_lng != null ? {
        lat: Number(b.customer_lat),
        lng: Number(b.customer_lng),
        address: b.address
      } : { lat: null, lng: null, address: b.address },
      technician: b.worker_id && isJobActive ? {
        name: b.worker_name,
        skill: b.worker_skill,
        verified: Boolean(b.worker_verified),
        contact_phone: b.worker_phone
      } : null,
      timeline
    });
  }));

  app.get('/api/notifications', auth(), h(async (req, res) => {
    try {
      const list = await db.query(
        'SELECT id, booking_id, title, body, type, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 30',
        [req.user.id]
      );
      const unread = await db.queryOne(
        'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = $1 AND is_read = 0',
        [req.user.id]
      );
      ok(res, { notifications: list.rows, unread_count: Number(unread?.cnt || 0) });
    } catch {
      ok(res, { notifications: [], unread_count: 0 });
    }
  }));

  app.post('/api/notifications/read', auth(), h(async (req, res) => {
    try {
      const nId = req.body && req.body.notification_id ? Number(req.body.notification_id) : null;
      if (nId) {
        await db.query('UPDATE notifications SET is_read = 1 WHERE id = $1 AND user_id = $2', [nId, req.user.id]);
      } else {
        await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = $1 AND is_read = 0', [req.user.id]);
      }
      ok(res, { message: 'Notifications read mark kar diye gaye' });
    } catch {
      ok(res, { message: 'Updated' });
    }
  }));

  app.post('/api/reviews', auth('customer'), h(async (req, res) => {
    const { booking_id, rating, comment } = req.body;
    const bId = Number(booking_id);
    if (!bId) bad(400, 'Booking ID required hai');
    const rVal = Number(rating);
    if (!Number.isFinite(rVal) || rVal < 1 || rVal > 5) bad(400, 'Rating 1 se 5 ke beech honi chahiye');

    const b = await load(bId);
    mine(b, req.user);
    if (b.status !== 'completed' && b.status !== 'closed') {
      bad(409, 'Sirf poore huye kaam par review de sakte hain');
    }

    const existing = await db.queryOne('SELECT id FROM reviews WHERE booking_id = $1', [b.id]);
    if (existing) bad(409, 'Aap is booking par pehle hi review de chuke hain');

    const cleanComment = comment ? String(comment).trim().slice(0, 500) : null;
    const ins = await db.query(
      `INSERT INTO reviews (booking_id, customer_id, worker_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [b.id, req.user.id, b.worker_id || null, rVal, cleanComment]
    );

    // Recalculate average rating for service
    try {
      const avgRes = await db.queryOne(
        `SELECT ROUND(AVG(r.rating)::numeric, 1) AS avg_rating
         FROM reviews r
         JOIN bookings bk ON bk.id = r.booking_id
         WHERE bk.service_id = $1`,
        [b.service_id]
      );
      if (avgRes && avgRes.avg_rating) {
        await db.query('UPDATE services SET rating = $1 WHERE id = $2', [avgRes.avg_rating, b.service_id]);
      }
    } catch {}

    ok(res, { message: 'Review submit ho gaya. Shukriya!', review_id: ins.rows[0].id }, 201);
  }));

  app.get('/api/reviews/service/:id', h(async (req, res) => {
    const sId = Number(req.params.id);
    try {
      const result = await db.query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS customer_name
         FROM reviews r
         JOIN bookings b ON b.id = r.booking_id
         JOIN users u ON u.id = r.customer_id
         WHERE b.service_id = $1
         ORDER BY r.id DESC LIMIT 20`,
        [sId]
      );
      ok(res, { reviews: result.rows });
    } catch {
      ok(res, { reviews: [] });
    }
  }));

  app.post('/api/bookings/:id/pay', auth('customer'), h(async (req, res) => {
    const b = await load(req.params.id);
    mine(b, req.user);
    if (!['completed', 'closed'].includes(b.status)) bad(409, 'Kaam poora hone ke baad hi payment hoga');
    if (b.pay === 'razorpay') bad(409, 'Online payment Razorpay checkout se complete karo');

    await db.transaction(async (tx) => {
      const upd = await tx.query('UPDATE bookings SET paid = 1 WHERE id = $1 AND paid = 0', [b.id]);
      if (upd.rowCount !== 1) bad(409, 'Payment pehle hi ho chuki hai');
      if (b.pay === 'wallet') {
        const u = await tx.queryOne('SELECT wallet FROM users WHERE id = $1', [req.user.id]);
        if (u.wallet < b.total) bad(402, 'Wallet mein paise kam hain');
        await credit(req.user.id, b.service, -b.total, tx);
      }
      await credit(req.user.id, 'Cashback 5%', Math.floor(b.total * CASHBACK), tx);
      if (b.worker_id) {
        if (b.pay === 'wallet' || b.pay === 'razorpay') {
          await credit(b.worker_id, `Kamai: ${b.service}`, Math.floor(b.total * (1 - COMMISSION)), tx);
        } else if (b.pay === 'cash') {
          const w = await tx.queryOne('SELECT wallet FROM users WHERE id = $1', [b.worker_id]);
          const comm = Math.floor(b.total * COMMISSION);
          const deduct = Math.min(w ? w.wallet : 0, comm);
          if (deduct > 0) {
            await credit(b.worker_id, `Platform fee (15% Cash): ${b.service}`, -deduct, tx);
          }
        }
      }
    });

    ok(res, { booking: view(await load(b.id), req.user), message: 'Payment ho gaya' });
  }));

  app.post('/api/bookings/:id/payment/order', auth('customer'), h(async (req, res) => {
    const b = await load(req.params.id);
    mine(b, req.user);
    if (b.pay !== 'razorpay') bad(409, 'Ye booking Razorpay online payment ke liye nahi hai');
    if (!['completed', 'closed'].includes(b.status)) bad(409, 'Kaam poora hone ke baad hi payment hoga');
    if (b.paid) bad(409, 'Payment pehle hi ho chuki hai');
    if (!Number.isSafeInteger(b.total) || b.total < 1 || !Number.isSafeInteger(b.total * 100)) bad(400, 'Payment amount sahi nahi hai');
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) bad(503, 'Razorpay payment service configure nahi hai');

    const now = Date.now(), amountPaise = b.total * 100;
    const attempt = await db.transaction(async (tx) => {
      await tx.query(`UPDATE payment_orders SET status = 'expired', updated_at = $1 WHERE booking_id = $2 AND status = 'created' AND created_at < $3`, [now, b.id, now - 15 * 60_000]);
      await tx.query(`UPDATE payment_orders SET status = 'failed', updated_at = $1 WHERE booking_id = $2 AND status = 'creating' AND created_at < $3`, [now, b.id, now - 2 * 60_000]);
      const existing = await tx.queryOne(`SELECT id, provider_order_id, amount_paise, currency, status FROM payment_orders WHERE booking_id = $1 AND status IN ('creating', 'created')`, [b.id]);
      if (existing) {
        if (existing.status === 'creating') bad(409, 'Payment order ban raha hai. Thodi der baad try karo');
        return existing;
      }
      const ins = await tx.query(
        `INSERT INTO payment_orders (booking_id, amount_paise, currency, status, created_at, updated_at)
         VALUES ($1, $2, 'INR', 'creating', $3, $4) RETURNING id`,
        [b.id, amountPaise, now, now]
      );
      return { id: ins.rows[0].id, provider_order_id: null, amount_paise: amountPaise, currency: 'INR', status: 'creating' };
    });

    if (attempt.status === 'created') {
      return ok(res, { order: { id: attempt.provider_order_id, amount: attempt.amount_paise, currency: attempt.currency }, keyId: process.env.RAZORPAY_KEY_ID });
    }

    try {
      const order = await razorpayRequest('POST', '/orders', {
        amount: amountPaise,
        currency: 'INR',
        receipt: `fixmate-${b.id}-${attempt.id}`,
        notes: { booking_id: String(b.id) },
      });
      if (typeof order.id !== 'string' || order.amount !== amountPaise || order.currency !== 'INR')
        bad(502, 'Razorpay order details match nahi hue');
      await db.query(`UPDATE payment_orders SET provider_order_id = $1, status = 'created', updated_at = $2 WHERE id = $3 AND status = 'creating'`, [order.id, Date.now(), attempt.id]);
      ok(res, { order: { id: order.id, amount: amountPaise, currency: 'INR' }, keyId: process.env.RAZORPAY_KEY_ID });
    } catch (error) {
      await db.query(`UPDATE payment_orders SET status = 'failed', updated_at = $1 WHERE id = $2 AND status = 'creating'`, [Date.now(), attempt.id]);
      throw error;
    }
  }));

  async function settleBookingOnlinePayment({ booking: targetBooking, order: targetOrder, paymentId: pId, ignoreAlreadyPaid = false }) {
    await db.transaction(async (tx) => {
      const current = await tx.queryOne('SELECT status, provider_payment_id FROM payment_orders WHERE id = $1', [targetOrder.id]);
      if (current.status === 'paid' && (ignoreAlreadyPaid || current.provider_payment_id === pId)) return;
      if (current.status !== 'created') {
        if (ignoreAlreadyPaid) return;
        bad(409, 'Razorpay order active nahi hai');
      }
      const updBooking = await tx.query('UPDATE bookings SET paid = 1 WHERE id = $1 AND paid = 0', [targetBooking.id]);
      if (updBooking.rowCount !== 1) {
        if (ignoreAlreadyPaid) return;
        bad(409, 'Booking payment pehle hi ho chuki hai');
      }
      const updOrder = await tx.query(
        `UPDATE payment_orders SET status = 'paid', provider_payment_id = $1, updated_at = $2 WHERE id = $3 AND status = 'created'`,
        [pId, Date.now(), targetOrder.id]
      );
      if (updOrder.rowCount !== 1) {
        if (ignoreAlreadyPaid) return;
        bad(409, 'Payment already processed');
      }
      await credit(targetBooking.customer_id, 'Cashback 5%', Math.floor(targetBooking.total * CASHBACK), tx);
      if (targetBooking.worker_id) {
        if (targetBooking.pay === 'wallet' || targetBooking.pay === 'razorpay') {
          await credit(targetBooking.worker_id, `Kamai: ${targetBooking.service}`, Math.floor(targetBooking.total * (1 - COMMISSION)), tx);
        } else if (targetBooking.pay === 'cash') {
          const w = await tx.queryOne('SELECT wallet FROM users WHERE id = $1', [targetBooking.worker_id]);
          const comm = Math.floor(targetBooking.total * COMMISSION);
          const deduct = Math.min(w ? w.wallet : 0, comm);
          if (deduct > 0) {
            await credit(targetBooking.worker_id, `Platform fee (15% Cash): ${targetBooking.service}`, -deduct, tx);
          }
        }
      }
    });
  }

  app.post('/api/bookings/:id/payment/verify', auth('customer'), h(async (req, res) => {
    const b = await load(req.params.id);
    mine(b, req.user);
    if (b.pay !== 'razorpay') bad(409, 'Ye booking Razorpay online payment ke liye nahi hai');
    if (!['completed', 'closed'].includes(b.status)) bad(409, 'Kaam poora hone ke baad hi payment hoga');
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
    if (typeof orderId !== 'string' || typeof paymentId !== 'string' || !/^[a-f0-9]{64}$/i.test(signature || ''))
      bad(400, 'Razorpay payment response sahi nahi hai');
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) bad(503, 'Razorpay payment service configure nahi hai');

    const order = (await db.queryOne('SELECT * FROM payment_orders WHERE booking_id = $1 AND provider_order_id = $2', [b.id, orderId]))
      || bad(404, 'Razorpay order nahi mila');
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
    if (!same(expected, signature.toLowerCase())) bad(400, 'Razorpay signature verify nahi hua');
    if (order.status === 'paid') {
      if (order.provider_payment_id !== paymentId) bad(409, 'Booking ki payment pehle hi ho chuki hai');
      return ok(res, { booking: view(await load(b.id), req.user), message: 'Payment pehle hi verify ho chuki hai' });
    }
    if (order.status !== 'created') bad(409, 'Razorpay order active nahi hai');

    const payment = await razorpayRequest('GET', `/payments/${encodeURIComponent(paymentId)}`);
    if (payment.id !== paymentId || payment.order_id !== orderId || payment.amount !== order.amount_paise || payment.currency !== 'INR' || payment.status !== 'captured')
      bad(402, 'Razorpay payment captured ya verify nahi hui');

    await settleBookingOnlinePayment({ booking: b, order, paymentId });

    ok(res, { booking: view(await load(b.id), req.user), message: 'Online payment verify ho gaya' });
  }));

  // ---------- Razorpay Webhook Signature Verification (Section 9) ----------
  app.post('/api/webhooks/razorpay', h(async (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || /replace/i.test(webhookSecret)) {
      bad(503, 'RAZORPAY_WEBHOOK_SECRET server par configure nahi hai');
    }
    const sig = String(req.get('x-razorpay-signature') || '').trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(sig) || !req.rawBody) {
      bad(400, 'Razorpay webhook signature invalid ya missing hai');
    }
    const expected = crypto.createHmac('sha256', webhookSecret).update(req.rawBody).digest('hex');
    if (!same(expected, sig)) {
      bad(400, 'Razorpay webhook signature verify nahi hua');
    }

    const event = req.body && req.body.event;
    const entity = req.body?.payload?.payment?.entity;
    if (!entity || !entity.order_id) {
      return ok(res, { received: true, ignored: true });
    }

    const order = await db.queryOne('SELECT * FROM payment_orders WHERE provider_order_id = $1', [entity.order_id]);
    if (!order) {
      return ok(res, { received: true, ignored: true });
    }

    if (event === 'payment.captured' && entity.status === 'captured') {
      const b = await db.queryOne(`${SELECT} WHERE b.id = $1`, [order.booking_id]);
      if (b && Number(entity.amount) === Number(order.amount_paise)) {
        await settleBookingOnlinePayment({ booking: b, order, paymentId: entity.id, ignoreAlreadyPaid: true });
      }
    } else if (event === 'payment.failed') {
      await db.query(
        `UPDATE payment_orders SET status = 'failed', updated_at = $1 WHERE id = $2 AND status IN ('creating', 'created')`,
        [Date.now(), order.id]
      );
    }

    ok(res, { received: true, event });
  }));

  // ---------- Digital Invoices & Tax Receipts (Phase 5) ----------
  const canAccessInvoice = (b, u) => {
    if (!u) return false;
    if (u.role === 'admin') return true;
    if (u.id === b.customer_id) return true;
    if (u.id === b.worker_id) return true;
    return false;
  };

  function buildInvoiceData(b) {
    const isClosed = b.status === 'closed';
    const invoiceNo = `INV-${String(b.id).padStart(5, '0')}`;
    const dateObj = new Date(b.completed_at || b.created_at || Date.now());
    const dateStr = dateObj.toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });

    const items = [];
    if (isClosed) {
      items.push({
        title: 'Inspection & Visiting Fee (Quote rejected)',
        qty: 1,
        rate: VISIT_FEE,
        amount: VISIT_FEE
      });
    } else {
      items.push({
        title: `${b.service} (Base Labor & Service Charge)`,
        qty: 1,
        rate: b.price,
        amount: b.price
      });
      items.push({
        title: 'Inspection & Visiting Fee',
        qty: 1,
        rate: VISIT_FEE,
        amount: 0,
        note: '100% Free with Service (Waived)'
      });
      if (b.parts && b.parts > 0) {
        items.push({
          title: `Genuine Spare Parts: ${b.parts_desc || 'Replacement parts'}`,
          qty: 1,
          rate: b.parts,
          amount: b.parts
        });
      }
      if (b.is_emergency) {
        const emgFee = Number(b.emergency_fee || 0);
        items.push({
          title: 'Priority Emergency Dispatch (Within 60 mins)',
          qty: 1,
          rate: emgFee,
          amount: emgFee,
          note: emgFee > 0 ? 'Express Emergency Surcharge' : 'Priority Dispatch'
        });
      }
      if (b.discount_amount && b.discount_amount > 0) {
        items.push({
          title: `Special Promo Discount (${b.coupon_code || 'Offer'})`,
          qty: 1,
          rate: -b.discount_amount,
          amount: -b.discount_amount
        });
      }
    }

    const subtotal = isClosed ? VISIT_FEE : (b.price + (b.parts || 0) + (b.emergency_fee || 0));
    const discount = isClosed ? 0 : (b.discount_amount || 0);
    const finalPayable = isClosed ? VISIT_FEE : Math.max(0, subtotal - discount);

    // 18% GST calculation (included in total or itemized: 9% CGST + 9% SGST)
    const taxableAmount = Math.round((finalPayable / 1.18) * 100) / 100;
    const totalGst = Math.round((finalPayable - taxableAmount) * 100) / 100;
    const cgst = Math.round((totalGst / 2) * 100) / 100;
    const sgst = Math.round((totalGst / 2) * 100) / 100;

    const warrantyDays = isClosed ? 0 : (b.warranty_days || 30);
    const warrantyExpiry = new Date(Date.now() + warrantyDays * 24 * 60 * 60 * 1000).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });

    return {
      invoice_number: invoiceNo,
      date: dateStr,
      status: b.status,
      paid: Boolean(b.paid),
      payment_method: b.pay,
      customer: {
        id: b.customer_id,
        name: b.customer_name || 'FixMate Customer',
        phone: b.customer_phone || '9XXXXXXXXX',
        address: b.address
      },
      technician: b.worker_id ? {
        id: b.worker_id,
        name: b.worker_name || 'Verified Technician',
        phone: b.worker_phone || '',
        skill: b.worker_skill || b.cat,
        verified: Boolean(b.worker_verified)
      } : null,
      service: {
        name: b.service,
        category: b.cat,
        slot: b.slot
      },
      items,
      subtotal,
      discount,
      gst: {
        rate: '18%',
        cgst_rate: '9%',
        cgst_amount: cgst,
        sgst_rate: '9%',
        sgst_amount: sgst,
        total_tax: totalGst,
        taxable_value: taxableAmount
      },
      total: finalPayable,
      warranty: isClosed ? null : {
        service_warranty_days: warrantyDays,
        parts_warranty_days: (b.parts && b.parts > 0) ? 90 : 0,
        valid_until: warrantyExpiry,
        terms: '30 din ki free rework warranty labor par lagu hai. Genuine spare parts par 90 din replacement guarantee.'
      }
    };
  }

  app.get('/api/bookings/:id/invoice', auth(), h(async (req, res) => {
    const b = await load(req.params.id);
    if (!canAccessInvoice(b, req.user)) bad(403, 'Aapko is invoice ko dekhne ki anumati nahi hai');
    const invoice = buildInvoiceData(b);
    ok(res, { invoice });
  }));

  app.get('/api/bookings/:id/invoice/html', auth(), h(async (req, res) => {
    const b = await load(req.params.id);
    if (!canAccessInvoice(b, req.user)) bad(403, 'Aapko is invoice ko dekhne ki anumati nahi hai');
    const inv = buildInvoiceData(b);

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FixMate Invoice ${escHtml(inv.invoice_number)}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #172B4D; background: #F4F8FC; padding: 24px 16px; }
  .invoice-box { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #DCE7F3; border-radius: 18px; padding: 32px; box-shadow: 0 10px 28px rgba(22, 119, 232, 0.08); }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1677E8; padding-bottom: 20px; margin-bottom: 24px; }
  .logo { font-size: 26px; font-weight: 800; color: #172B4D; letter-spacing: -0.5px; }
  .logo span { color: #1677E8; }
  .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; }
  .badge.paid { background: #DCFCE7; color: #16A34A; }
  .badge.unpaid { background: #FEF3C7; color: #D97706; }
  .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; font-size: 13.5px; line-height: 1.5; }
  .details-col b { color: #1677E8; display: block; margin-bottom: 4px; font-size: 14px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13.5px; }
  th { background: #EAF2FB; color: #172B4D; text-align: left; padding: 10px 12px; font-weight: 700; border-top: 1px solid #DCE7F3; border-bottom: 1px solid #DCE7F3; }
  td { padding: 12px; border-bottom: 1px solid #DCE7F3; }
  .text-right { text-align: right; }
  .summary { margin-left: auto; width: 280px; margin-bottom: 24px; font-size: 13.5px; }
  .summary-row { display: flex; justify-content: space-between; padding: 6px 0; }
  .summary-row.total { border-top: 2px solid #172B4D; font-size: 17px; font-weight: 800; color: #1677E8; padding-top: 10px; margin-top: 6px; }
  .warranty-box { background: #EAF2FB; border: 1.5px solid #1677E8; border-radius: 12px; padding: 14px 18px; margin-bottom: 24px; }
  .warranty-box b { color: #0F56B3; font-size: 14px; display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
  .warranty-box p { font-size: 12.5px; color: #172B4D; }
  .footer { text-align: center; border-top: 1px solid #DCE7F3; padding-top: 18px; font-size: 12px; color: #5E6C84; }
  .print-btn { display: inline-flex; align-items: center; gap: 8px; background: #1677E8; color: #fff; font-weight: 700; padding: 10px 20px; border-radius: 12px; text-decoration: none; border: none; cursor: pointer; margin-bottom: 20px; font-size: 14px; }
  .print-btn:hover { background: #0F56B3; }
  @media print {
    body { background: #fff; padding: 0; }
    .invoice-box { border: none; box-shadow: none; padding: 0; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
  <div style="max-width:720px; margin:0 auto;" class="no-print">
    <button class="print-btn" onclick="window.print()">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect width="12" height="8" x="6" y="14" rx="1"/></svg>
      Print / Save as PDF Receipt
    </button>
  </div>
  <div class="invoice-box">
    <div class="header">
      <div>
        <div class="logo">Fix<span>Mate</span></div>
        <div style="font-size:12px; color:#5E6C84; margin-top:4px;">GSTIN: 20AAACF1234F1Z5 · Dhanbad, Jharkhand</div>
        <div style="font-size:12px; color:#5E6C84;">support@fixmate.in · Helpline: +91 9999999999</div>
      </div>
      <div style="text-align:right;">
        <h2 style="font-size:20px; font-weight:800; color:#172B4D; margin-bottom:4px;">TAX INVOICE</h2>
        <div style="font-size:14px; font-weight:700; color:#1677E8;">${escHtml(inv.invoice_number)}</div>
        <div style="font-size:12px; color:#5E6C84; margin:4px 0 8px;">Date: ${escHtml(inv.date)}</div>
        <span class="badge ${inv.paid ? 'paid' : 'unpaid'}">${inv.paid ? 'PAID' : 'PAYMENT PENDING'}</span>
      </div>
    </div>

    <div class="details-grid">
      <div class="details-col">
        <b>Billed To (Customer):</b>
        <div>${escHtml(inv.customer.name)}</div>
        <div>Phone: ${escHtml(inv.customer.phone)}</div>
        <div>Address: ${escHtml(inv.customer.address)}</div>
      </div>
      <div class="details-col">
        <b>Service &amp; Technician Details:</b>
        <div>Service: ${escHtml(inv.service.name)} (${escHtml(inv.service.category)})</div>
        ${inv.technician ? `
          <div>Technician: ${escHtml(inv.technician.name)} ${inv.technician.verified ? '(Verified Pro)' : ''}</div>
          <div>Contact: ${escHtml(inv.technician.phone)}</div>
        ` : '<div>Technician: FixMate Team</div>'}
        <div>Payment Mode: <span style="text-transform:capitalize;">${escHtml(inv.payment_method)}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Description</th>
          <th class="text-right">Qty</th>
          <th class="text-right">Rate</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${inv.items.map((it, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>
              <b>${escHtml(it.title)}</b>
              ${it.note ? `<div style="font-size:11px; color:#16A34A;">${escHtml(it.note)}</div>` : ''}
            </td>
            <td class="text-right">${Number(it.qty) || 1}</td>
            <td class="text-right">${it.rate < 0 ? '-' : ''}₹${Math.abs(Number(it.rate) || 0)}</td>
            <td class="text-right"><b>${it.amount < 0 ? '-' : ''}₹${Math.abs(Number(it.amount) || 0)}</b></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="summary">
      <div class="summary-row">
        <span>Subtotal</span>
        <span>₹${Number(inv.subtotal) || 0}</span>
      </div>
      ${inv.discount ? `
        <div class="summary-row" style="color:#16A34A; font-weight:700;">
          <span>Promo Discount</span>
          <span>-₹${Number(inv.discount) || 0}</span>
        </div>
      ` : ''}
      <div class="summary-row" style="font-size:12px; color:#5E6C84;">
        <span>Includes GST 18% (CGST 9% + SGST 9%)</span>
        <span>₹${Number(inv.gst.total_tax) || 0}</span>
      </div>
      <div class="summary-row total">
        <span>Final Payable</span>
        <span>₹${Number(inv.total) || 0}</span>
      </div>
    </div>

    ${inv.warranty ? `
      <div class="warranty-box">
        <b>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
          30-Day FixMate Guarantee Certificate
        </b>
        <p>${escHtml(inv.warranty.terms)}</p>
        <div style="font-size:12px; margin-top:6px; font-weight:700; color:#1677E8;">Warranty Valid Till: ${escHtml(inv.warranty.valid_until)}</div>
      </div>
    ` : ''}

    <div class="footer">
      <div>This is a computer-generated tax invoice and requires no physical signature.</div>
      <div style="margin-top:4px;">Thank you for choosing FixMate Dhanbad! Safe · Reliable · Verified Home Services.</div>
    </div>
  </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  }));

  // ---------- Wallet & Customer Payment History ----------
  app.get('/api/wallet', auth(), h(async (req, res) => {
    const u = await db.queryOne('SELECT wallet FROM users WHERE id = $1', [req.user.id]);
    const txs = await db.query('SELECT label, amount, created_at FROM wallet_tx WHERE user_id = $1 ORDER BY id DESC LIMIT 20', [req.user.id]);
    ok(res, { balance: u.wallet, transactions: txs.rows });
  }));

  app.get('/api/payments/my', auth('customer'), h(async (req, res) => {
    const [bookingsRes, walletRes] = await Promise.all([
      db.query(
        `SELECT b.id AS booking_id, s.name AS service_name, s.cat AS category, s.price AS base_price,
                b.parts, b.discount_amount, b.emergency_fee, b.total, b.pay AS payment_method,
                b.paid, b.status AS booking_status, b.created_at, b.completed_at,
                po.provider_order_id, po.provider_payment_id, po.status AS gateway_status
         FROM bookings b
         JOIN services s ON s.id = b.service_id
         LEFT JOIN payment_orders po ON po.id = (
           SELECT MAX(id) FROM payment_orders p2 WHERE p2.booking_id = b.id
         )
         WHERE b.customer_id = $1
         ORDER BY b.id DESC LIMIT 50`,
        [req.user.id]
      ),
      db.query(
        'SELECT id, label, amount, created_at FROM wallet_tx WHERE user_id = $1 ORDER BY id DESC LIMIT 30',
        [req.user.id]
      )
    ]);

    ok(res, {
      payments: bookingsRes.rows.map((r) => ({
        booking_id: r.booking_id,
        service_name: r.service_name,
        category: r.category,
        amount: Number(r.total || r.base_price || 0),
        payment_method: r.payment_method,
        paid: Boolean(r.paid),
        booking_status: r.booking_status,
        gateway_order_id: r.provider_order_id || null,
        gateway_payment_id: r.provider_payment_id || null,
        gateway_status: r.gateway_status || (r.paid ? 'paid' : 'pending'),
        created_at: r.created_at,
        completed_at: r.completed_at || null
      })),
      wallet_transactions: walletRes.rows
    });
  }));

  app.post('/api/wallet/topup', auth('customer'), h(async (req, res) => {
    if (!ALLOW_DEMO_TOPUP) bad(403, 'Demo topup disabled hai');
    const amt = Number(req.body.amount);
    if (!Number.isInteger(amt) || amt < 1 || amt > 5000) bad(400, 'Amount 1 se 5000 ke beech ho');
    await credit(req.user.id, 'Paise jode (demo)', amt);
    const u = await db.queryOne('SELECT wallet FROM users WHERE id = $1', [req.user.id]);
    ok(res, { balance: u.wallet });
  }));

  // ---------- Complaints & Support (Customer + Admin) ----------
  app.post('/api/complaints', auth('customer'), h(async (req, res) => {
    const { booking_id, category, description, refund_requested } = req.body || {};
    if (!category || !String(category).trim()) bad(400, 'Complaint category chunein');
    if (!description || String(description).trim().length < 5) bad(400, 'Problem ka vistaar se vivaran dein (kam se kam 5 akshar)');

    let validBookingId = null;
    if (booking_id) {
      const b = await load(booking_id);
      mine(b, req.user);
      validBookingId = b.id;
    }

    const ins = await db.query(
      `INSERT INTO complaints (booking_id, customer_id, category, description, refund_requested, status)
       VALUES ($1, $2, $3, $4, $5, 'open') RETURNING id`,
      [
        validBookingId,
        req.user.id,
        String(category).trim().slice(0, 50),
        String(description).trim().slice(0, 1000),
        refund_requested ? 1 : 0
      ]
    );

    ok(res, { ticket_id: ins.rows[0].id, message: 'Aapki shikayat darj kar li gayi hai. Hamari team jald sampark karegi.' }, 201);
  }));

  app.get('/api/complaints/my', auth('customer'), h(async (req, res) => {
    const result = await db.query(
      `SELECT c.*, s.name AS service_name, b.slot
       FROM complaints c
       LEFT JOIN bookings b ON b.id = c.booking_id
       LEFT JOIN services s ON s.id = b.service_id
       WHERE c.customer_id = $1
       ORDER BY c.id DESC`,
      [req.user.id]
    );
    ok(res, { complaints: result.rows });
  }));

  // ---------- Admin Dashboard & Platform Management (Role: Admin) ----------
  app.get('/api/admin/analytics', auth('admin'), h(async (req, res) => {
    const [
      customersRes,
      workersRes,
      verifiedWorkersRes,
      pendingVerifRes,
      bookingsCountRes,
      statusCountsRes,
      revenueRes,
      refundsRes,
      complaintsCountRes,
      complaintsByStatusRes,
      topServicesRes,
      revByCatRes
    ] = await Promise.all([
      db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'customer'"),
      db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'worker'"),
      db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'worker' AND COALESCE(id_verified, 0) = 1 AND COALESCE(verification_status, 'approved') = 'approved'"),
      db.queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'worker' AND COALESCE(verification_status, 'approved') = 'pending'"),
      db.queryOne("SELECT COUNT(*) AS c FROM bookings"),
      db.query("SELECT status, COUNT(*) AS count FROM bookings GROUP BY status"),
      db.queryOne("SELECT COALESCE(SUM(total), 0) AS rev FROM bookings WHERE paid = 1"),
      db.queryOne("SELECT COALESCE(SUM(amount), 0) AS total_refunds, COUNT(*) AS refund_count FROM refunds WHERE status = 'processed'").catch(() => ({ total_refunds: 0, refund_count: 0 })),
      db.queryOne("SELECT COUNT(*) AS c FROM complaints"),
      db.query("SELECT status, COUNT(*) AS count FROM complaints GROUP BY status"),
      db.query(
        `SELECT s.id, s.name, s.cat, COUNT(b.id) AS bookings_count, COALESCE(SUM(b.total), 0) AS total_revenue
         FROM services s
         LEFT JOIN bookings b ON b.service_id = s.id
         GROUP BY s.id, s.name, s.cat
         ORDER BY bookings_count DESC, total_revenue DESC
         LIMIT 6`
      ),
      db.query(
        `SELECT s.cat, COUNT(b.id) AS bookings_count, COALESCE(SUM(CASE WHEN b.paid = 1 THEN b.total ELSE 0 END), 0) AS paid_revenue
         FROM services s
         LEFT JOIN bookings b ON b.service_id = s.id
         GROUP BY s.cat
         ORDER BY paid_revenue DESC, bookings_count DESC`
      )
    ]);

    const totalRevenue = Number(revenueRes ? revenueRes.rev : 0);
    const platformCommission = Math.round(totalRevenue * COMMISSION);

    const bookingStatusMap = {};
    (statusCountsRes.rows || []).forEach(r => {
      bookingStatusMap[r.status] = Number(r.count);
    });

    const pendingBookings = Number(bookingStatusMap.requested || 0);
    const acceptedBookings = Number(bookingStatusMap.assigned || 0);
    const activeBookings = Number(bookingStatusMap.on_the_way || 0) + Number(bookingStatusMap.inspecting || 0) + Number(bookingStatusMap.quoted || 0) + Number(bookingStatusMap.in_progress || 0);
    const completedBookings = Number(bookingStatusMap.completed || 0) + Number(bookingStatusMap.closed || 0);
    const cancelledBookings = Number(bookingStatusMap.cancelled || 0);

    const complaintStatusMap = {};
    (complaintsByStatusRes.rows || []).forEach(r => {
      complaintStatusMap[r.status] = Number(r.count);
    });

    ok(res, {
      analytics: {
        total_customers: Number(customersRes ? customersRes.c : 0),
        total_workers: Number(workersRes ? workersRes.c : 0),
        verified_workers: Number(verifiedWorkersRes ? verifiedWorkersRes.c : 0),
        pending_provider_verifications: Number(pendingVerifRes ? pendingVerifRes.c : 0),
        total_bookings: Number(bookingsCountRes ? bookingsCountRes.c : 0),
        pending_bookings: pendingBookings,
        accepted_bookings: acceptedBookings,
        active_bookings: activeBookings,
        completed_bookings: completedBookings,
        cancelled_bookings: cancelledBookings,
        total_revenue: totalRevenue,
        platform_commission: platformCommission,
        worker_payouts: Math.max(0, totalRevenue - platformCommission),
        total_refunds: Number(refundsRes?.total_refunds || 0),
        refund_count: Number(refundsRes?.refund_count || 0),
        bookings_by_status: bookingStatusMap,
        total_complaints: Number(complaintsCountRes ? complaintsCountRes.c : 0),
        complaints_by_status: complaintStatusMap,
        top_services: topServicesRes.rows,
        revenue_by_category: revByCatRes.rows || []
      }
    });
  }));

  app.get('/api/admin/customers', auth('admin'), h(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const status = req.query.status ? String(req.query.status).trim().toLowerCase() : '';
    const q = req.query.q ? String(req.query.q).trim() : '';
    const sort = String(req.query.sort || 'newest');

    const conditions = ["u.role = 'customer'"];
    const params = [];
    let idx = 1;
    if (['active', 'suspended'].includes(status)) {
      conditions.push(`COALESCE(u.account_status, 'active') = $${idx++}`);
      params.push(status);
    }
    if (q) {
      conditions.push(`(u.name ILIKE $${idx} OR COALESCE(u.email, '') ILIKE $${idx} OR u.phone LIKE $${idx})`);
      params.push(`%${q}%`);
      idx++;
    }
    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRow = await db.queryOne(`SELECT COUNT(*) AS total FROM users u ${whereClause}`, params);
    const total = Number(countRow?.total || 0);

    const orderBy = sort === 'name'
      ? 'ORDER BY LOWER(u.name) ASC, u.id DESC'
      : (sort === 'oldest' ? 'ORDER BY u.id ASC' : 'ORDER BY u.id DESC');

    const rowsRes = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.language, u.wallet,
              COALESCE(u.account_status, 'active') AS account_status, u.created_at
       FROM users u ${whereClause} ${orderBy} LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    );

    const customers = [];
    for (const c of rowsRes.rows || []) {
      const agg = await db.queryOne(
        `SELECT COUNT(*) AS bookings_count, COALESCE(SUM(CASE WHEN paid = 1 THEN total ELSE 0 END), 0) AS total_spent
         FROM bookings WHERE customer_id = $1`,
        [c.id]
      );
      customers.push({
        ...c,
        bookings_count: Number(agg?.bookings_count || 0),
        total_spent: Number(agg?.total_spent || 0)
      });
    }
    if (sort === 'bookings') customers.sort((a, b) => b.bookings_count - a.bookings_count);

    ok(res, { customers, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
  }));

  app.get('/api/admin/customers/:id/bookings', auth('admin'), h(async (req, res) => {
    const cid = Number(req.params.id);
    const customer = await db.queryOne("SELECT id, name, email, phone, COALESCE(account_status, 'active') AS account_status, created_at FROM users WHERE id = $1 AND role = 'customer'", [cid]);
    if (!customer) bad(404, 'Customer nahi mila');
    const rowsRes = await db.query(
      `SELECT b.id, b.status, b.total, b.paid, b.pay, b.slot, b.scheduled_date, b.address, b.created_at,
              s.name AS service_name, s.cat, w.name AS worker_name
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       LEFT JOIN users w ON w.id = b.worker_id
       WHERE b.customer_id = $1 ORDER BY b.id DESC LIMIT 100`,
      [cid]
    );
    ok(res, { customer, bookings: rowsRes.rows || [] });
  }));

  app.post('/api/admin/customers/:id/status', auth('admin'), h(async (req, res) => {
    const cid = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim().toLowerCase();
    const reason = req.body?.reason ? String(req.body.reason).trim().slice(0, 250) : null;
    if (!['active', 'suspended'].includes(nextStatus)) bad(400, 'Account status active ya suspended hona chahiye');
    const customer = await db.queryOne("SELECT * FROM users WHERE id = $1 AND role = 'customer'", [cid]);
    if (!customer) bad(404, 'Customer nahi mila');

    await db.query(
      `UPDATE users SET account_status = $1, token_version = CASE WHEN $1 = 'suspended' THEN token_version + 1 ELSE token_version END WHERE id = $2`,
      [nextStatus, cid]
    );
    await logAdminAudit(req.user.id, `customer_${nextStatus}`, 'customer', cid, { reason, previous_status: customer.account_status || 'active' });
    const updated = await db.queryOne('SELECT * FROM users WHERE id = $1', [cid]);
    ok(res, { customer: pub(updated), message: nextStatus === 'suspended' ? 'Customer account suspend kar diya gaya' : 'Customer account reactivate kar diya gaya' });
  }));

  app.get('/api/admin/providers', auth('admin'), h(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const vStatus = req.query.verification_status ? String(req.query.verification_status).trim().toLowerCase() : '';
    const category = req.query.category ? String(req.query.category).trim() : '';
    const online = req.query.online;
    const q = req.query.q ? String(req.query.q).trim() : '';
    const sort = String(req.query.sort || 'newest');

    const conditions = ["u.role = 'worker'"];
    const params = [];
    let idx = 1;
    if (['pending', 'approved', 'rejected', 'suspended'].includes(vStatus)) {
      conditions.push(`COALESCE(u.verification_status, 'approved') = $${idx++}`);
      params.push(vStatus);
    }
    if (category) {
      conditions.push(`u.skill = $${idx++}`);
      params.push(category);
    }
    if (online === '1' || online === '0') {
      conditions.push(`u.online = $${idx++}`);
      params.push(Number(online));
    }
    if (q) {
      conditions.push(`(u.name ILIKE $${idx} OR u.phone LIKE $${idx} OR COALESCE(u.email, '') ILIKE $${idx} OR u.skill ILIKE $${idx})`);
      params.push(`%${q}%`);
      idx++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRow = await db.queryOne(`SELECT COUNT(*) AS total FROM users u ${whereClause}`, params);
    const total = Number(countRow?.total || 0);

    const rowsRes = await db.query(
      `SELECT u.* FROM users u ${whereClause} ORDER BY u.id DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    );

    const providers = [];
    for (const w of rowsRes.rows || []) {
      const [revRes, jobsRes, earnRes] = await Promise.all([
        db.queryOne('SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE worker_id = $1 AND COALESCE(is_hidden, 0) = 0', [w.id]).catch(() => ({ avg_rating: null, review_count: 0 })),
        db.queryOne("SELECT COUNT(*) AS c FROM bookings WHERE worker_id = $1 AND status IN ('completed', 'closed')", [w.id]),
        db.queryOne('SELECT COALESCE(SUM(amount), 0) AS total FROM wallet_tx WHERE user_id = $1 AND amount > 0', [w.id])
      ]);
      providers.push({
        id: w.id,
        name: w.name,
        email: w.email || null,
        phone: w.phone,
        skill: w.skill,
        service_categories: getProviderCategories(w),
        experience_years: w.experience_years != null ? Number(w.experience_years) : 0,
        service_areas: w.service_areas || '',
        online: Boolean(w.online),
        id_verified: Number(w.id_verified ?? 1),
        verification_status: getProviderVerificationStatus(w),
        verification_doc_type: w.verification_doc_type || null,
        verification_notes: w.verification_notes || null,
        verification_submitted_at: w.verification_submitted_at || null,
        id_document_url: w.id_document_url || null,
        account_status: w.account_status || 'active',
        wallet: Number(w.wallet || 0),
        avg_rating: revRes?.avg_rating ? Number(revRes.avg_rating) : 0,
        review_count: Number(revRes?.review_count || 0),
        completed_jobs: Number(jobsRes?.c || 0),
        earnings: Number(earnRes?.total || 0),
        created_at: w.created_at || null
      });
    }

    if (sort === 'rating') providers.sort((a, b) => b.avg_rating - a.avg_rating);
    else if (sort === 'jobs') providers.sort((a, b) => b.completed_jobs - a.completed_jobs);
    else if (sort === 'earnings') providers.sort((a, b) => b.earnings - a.earnings);

    ok(res, { providers, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
  }));

  app.get('/api/admin/users', auth('admin'), h(async (req, res) => {
    const { role, verified, q } = req.query;
    const conditions = [];
    const params = [];
    let idx = 1;

    if (role && ['customer', 'worker', 'admin'].includes(role)) {
      conditions.push(`role = $${idx++}`);
      params.push(role);
    }
    if (verified !== undefined && verified !== '') {
      conditions.push(`id_verified = $${idx++}`);
      params.push(Number(verified) ? 1 : 0);
    }
    if (q && String(q).trim()) {
      conditions.push(`(name ILIKE $${idx} OR phone LIKE $${idx})`);
      params.push(`%${String(q).trim()}%`);
      idx++;
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT id, name, phone, email, role, skill, wallet, online, id_verified, verification_status,
              verification_doc_type, verification_notes, account_status, experience_years, service_areas, created_at
       FROM users
       ${whereClause}
       ORDER BY id DESC LIMIT 100`,
      params
    );
    ok(res, { users: result.rows });
  }));

  app.post('/api/admin/technicians/:id/verify', auth('admin'), h(async (req, res) => {
    const techId = Number(req.params.id);
    const requestedStatus = req.body?.status ? String(req.body.status).trim().toLowerCase() : null;
    const validStatuses = ['pending', 'approved', 'rejected', 'suspended'];
    const nextStatus = requestedStatus && validStatuses.includes(requestedStatus)
      ? requestedStatus
      : (req.body.verified !== false ? 'approved' : 'rejected');
    const verified = nextStatus === 'approved' ? 1 : 0;
    const nextAcctStatus = nextStatus === 'suspended' ? 'suspended' : 'active';
    const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 300) : null;
    const worker = await db.queryOne("SELECT * FROM users WHERE id = $1 AND role = 'worker'", [techId]);
    if (!worker) bad(404, 'Technician nahi mila');

    await db.query(
      `UPDATE users
       SET id_verified = $1,
           verification_status = $2,
           verification_notes = $3,
           account_status = $4,
           token_version = CASE WHEN $4 = 'suspended' THEN token_version + 1 ELSE token_version END
       WHERE id = $5`,
      [verified, nextStatus, notes, nextAcctStatus, techId]
    );
    await logAdminAudit(req.user.id, `provider_${nextStatus}`, 'provider', techId, { notes, verified: Boolean(verified) });
    await notifyUser({
      userId: techId,
      title: `Verification Status: ${nextStatus.toUpperCase()}`,
      body: verified
        ? 'Badhai ho! Aapka FixMate Service Provider account approve ho gaya hai. Ab aap booking requests accept kar sakte hain.'
        : `Aapka verification status "${nextStatus}" update hua hai.${notes ? ' Reason: ' + notes : ''}`,
      type: 'account_verification',
      dedupeKey: `verify_${techId}_${nextStatus}_${Date.now()}`
    });
    const updated = await db.queryOne('SELECT * FROM users WHERE id = $1', [techId]);
    ok(res, {
      user: pub(updated),
      message: verified ? 'Technician ID verify kar di gayi (Badge active)' : `Technician verification status "${nextStatus}" set ho gaya`
    });
  }));

  app.get('/api/admin/bookings', auth('admin'), h(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;
    const status = req.query.status ? String(req.query.status).trim().toLowerCase() : '';
    const q = req.query.q ? String(req.query.q).trim() : '';
    const date = req.query.date ? String(req.query.date).trim().slice(0, 10) : '';
    const sort = String(req.query.sort || 'newest');

    const conditions = [];
    const params = [];
    let idx = 1;

    if (status && status !== 'all') {
      if (status === 'active') {
        conditions.push("b.status IN ('on_the_way', 'inspecting', 'quoted', 'in_progress')");
      } else {
        conditions.push(`b.status = $${idx++}`);
        params.push(status);
      }
    }
    if (date) {
      conditions.push(`(b.scheduled_date = $${idx} OR CAST(b.created_at AS TEXT) LIKE $${idx + 1})`);
      params.push(date, `${date}%`);
      idx += 2;
    }
    if (q) {
      const idMatch = /^\d+$/.test(q) ? Number(q) : null;
      if (idMatch) {
        conditions.push(`(b.id = $${idx} OR c.name ILIKE $${idx + 1} OR s.name ILIKE $${idx + 1})`);
        params.push(idMatch, `%${q}%`);
        idx += 2;
      } else {
        conditions.push(`(c.name ILIKE $${idx} OR c.phone LIKE $${idx} OR s.name ILIKE $${idx} OR COALESCE(w.name, '') ILIKE $${idx})`);
        params.push(`%${q}%`);
        idx++;
      }
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = await db.queryOne(
      `SELECT COUNT(*) AS total
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       JOIN users c ON c.id = b.customer_id
       LEFT JOIN users w ON w.id = b.worker_id
       ${whereClause}`,
      params
    );
    const total = Number(countRow?.total || 0);

    const orderBy = sort === 'oldest'
      ? 'ORDER BY b.id ASC'
      : (sort === 'amount_desc' ? 'ORDER BY b.total DESC, b.id DESC' : 'ORDER BY b.id DESC');

    const querySql = `
      SELECT b.*, s.name AS service_name, s.cat, s.price AS base_price,
             c.name AS customer_name, c.phone AS customer_phone,
             w.name AS worker_name, w.phone AS worker_phone
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      JOIN users c ON c.id = b.customer_id
      LEFT JOIN users w ON w.id = b.worker_id
      ${whereClause}
      ${orderBy}
      LIMIT $${idx} OFFSET $${idx + 1}
    `;
    const result = await db.query(querySql, [...params, limit, offset]);
    const sanitized = result.rows.map((b) => {
      if (ACTIVE_TRACKING_STATUSES.includes(b.status) && b.tracking_active) return b;
      return { ...b, worker_lat: null, worker_lng: null, eta_minutes: null, tracking_active: 0 };
    });
    ok(res, { bookings: sanitized, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
  }));

  app.get('/api/admin/bookings/:id/history', auth('admin'), h(async (req, res) => {
    const b = await load(req.params.id);
    const histRes = await db.query(
      `SELECT h.id, h.old_status, h.new_status, h.notes, h.created_at, u.name AS changed_by_name, u.role AS changed_by_role
       FROM booking_status_history h
       LEFT JOIN users u ON u.id = h.changed_by_user_id
       WHERE h.booking_id = $1
       ORDER BY h.id ASC`,
      [b.id]
    );
    ok(res, { booking: b, history: histRes.rows || [] });
  }));

  app.post('/api/admin/bookings/:id/assign', auth('admin'), h(async (req, res) => {
    const bId = Number(req.params.id);
    const workerId = Number(req.body.worker_id);
    if (!workerId) bad(400, 'Technician select karein');

    const b = await db.queryOne('SELECT * FROM bookings WHERE id = $1', [bId]);
    if (!b) bad(404, 'Booking nahi mili');
    if (['completed', 'closed', 'cancelled'].includes(b.status)) {
      bad(409, 'Completed ya cancelled booking ko reassign nahi kiya ja sakta');
    }

    const worker = await db.queryOne("SELECT * FROM users WHERE id = $1 AND role = 'worker'", [workerId]);
    if (!worker) bad(404, 'Technician nahi mila');
    if (!isProviderApproved(worker) || worker.account_status === 'suspended') {
      bad(400, 'Sirf approved aur active service provider ko assign kiya ja sakta hai');
    }
    if (b.scheduled_date) {
      const availCheck = await isProviderAvailableForDate(worker.id, b.scheduled_date);
      if (!availCheck.available) {
        bad(409, 'Selected provider us din unavailable hai');
      }
    }
    if (b.scheduled_date && b.scheduled_time) {
      const slotConflict = await db.queryOne(
        `SELECT id FROM bookings
         WHERE worker_id = $1 AND id != $2 AND scheduled_date = $3 AND scheduled_time = $4
           AND status NOT IN ('completed', 'closed', 'cancelled')`,
        [worker.id, b.id, b.scheduled_date, b.scheduled_time]
      );
      if (slotConflict) {
        bad(409, `Provider is time slot (${b.scheduled_time}) mein pehle se booked hai`);
      }
    }

    const newStatus = b.status === 'requested' ? 'assigned' : b.status;
    await db.transaction(async (tx) => {
      await tx.query('UPDATE bookings SET worker_id = $1, status = $2 WHERE id = $3', [workerId, newStatus, b.id]);
      await tx.query(
        'INSERT INTO booking_status_history (booking_id, old_status, new_status, changed_by_user_id, notes) VALUES ($1, $2, $3, $4, $5)',
        [b.id, b.status, newStatus, req.user.id, `Founder assignment: Provider ${worker.name} (ID: ${worker.id})`]
      );
    });
    await logAdminAudit(req.user.id, b.worker_id ? 'booking_reassign' : 'booking_assign', 'booking', b.id, {
      previous_worker_id: b.worker_id || null,
      worker_id: worker.id,
      worker_name: worker.name
    });

    await notifyUser({
      userId: b.customer_id,
      bookingId: b.id,
      title: `Technician Assigned (#${b.id})`,
      body: `${worker.name} aapki booking ke liye assign kiye gaye hain.`,
      type: 'booking_status',
      dedupeKey: `booking_${b.id}_admin_assigned_${worker.id}`
    });
    await notifyUser({
      userId: worker.id,
      bookingId: b.id,
      title: `New Job Assigned (#${b.id})`,
      body: `Founder team ne aapko booking #${b.id} (${b.slot}) assign ki hai.`,
      type: 'job_assigned',
      dedupeKey: `booking_${b.id}_worker_assigned_${worker.id}_${Date.now()}`
    });

    const updated = await load(b.id);
    ok(res, { booking: view(updated, req.user), message: `Technician ${worker.name} assign ho gaya` });
  }));

  app.post('/api/admin/bookings/:id/cancel', auth('admin'), h(async (req, res) => {
    const b = await load(req.params.id);
    if (['completed', 'closed', 'cancelled'].includes(b.status)) {
      bad(409, 'Is status mein booking cancel nahi ho sakti');
    }
    const reason = req.body?.reason ? String(req.body.reason).trim().slice(0, 300) : 'Cancelled by Founder/Admin';
    await move(
      b,
      b.status,
      'cancelled',
      { cancellation_reason: reason, cancelled_at: new Date().toISOString(), tracking_active: 0 },
      req.user.id
    );
    await logAdminAudit(req.user.id, 'booking_cancel', 'booking', b.id, { reason, previous_status: b.status });
    if (b.worker_id) {
      await notifyUser({
        userId: b.worker_id,
        bookingId: b.id,
        title: `Booking #${b.id} Cancelled`,
        body: `Booking #${b.id} admin dwara cancel kar di gayi hai. Reason: ${reason}`,
        type: 'booking_status',
        dedupeKey: `booking_${b.id}_admin_cancel_w_${Date.now()}`
      });
    }
    ok(res, { booking: view(await load(b.id), req.user), message: 'Booking cancel kar di gayi' });
  }));

  app.get('/api/admin/categories', auth('admin'), h(async (req, res) => {
    const rowsRes = await db.query(
      `SELECT c.id, c.name, c.slug, c.icon, c.description, c.is_active, c.sort_order, c.created_at,
              COUNT(s.id) AS service_count
       FROM categories c
       LEFT JOIN services s ON LOWER(s.cat) = LOWER(c.name)
       GROUP BY c.id, c.name, c.slug, c.icon, c.description, c.is_active, c.sort_order, c.created_at
       ORDER BY c.sort_order ASC, c.id ASC`
    );
    ok(res, { categories: rowsRes.rows || [] });
  }));

  app.post('/api/admin/categories', auth('admin'), h(async (req, res) => {
    const cleanName = String(req.body?.name || '').trim().slice(0, 80);
    if (cleanName.length < 2) bad(400, 'Category ka naam kam se kam 2 akshar ka ho');
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
    const icon = String(req.body?.icon || 'tool').trim().slice(0, 40);
    const description = req.body?.description ? String(req.body.description).trim().slice(0, 300) : `${cleanName} services`;
    const sortOrder = Number(req.body?.sort_order) || 99;

    const dup = await db.queryOne('SELECT id FROM categories WHERE LOWER(name) = LOWER($1) OR LOWER(slug) = LOWER($2)', [cleanName, slug]);
    if (dup) bad(409, 'Ye category pehle se maujood hai');

    const ins = await db.query(
      'INSERT INTO categories (name, slug, icon, description, is_active, sort_order) VALUES ($1, $2, $3, $4, 1, $5) RETURNING id',
      [cleanName, slug, icon, description, sortOrder]
    );
    const category = await db.queryOne('SELECT * FROM categories WHERE id = $1', [ins.rows[0].id]);
    await logAdminAudit(req.user.id, 'category_create', 'category', category.id, { name: cleanName });
    ok(res, { category, message: 'Nayi service category add ho gayi' }, 201);
  }));

  app.put('/api/admin/categories/:id', auth('admin'), h(async (req, res) => {
    const catId = Number(req.params.id);
    const existing = await db.queryOne('SELECT * FROM categories WHERE id = $1', [catId]);
    if (!existing) bad(404, 'Category nahi mili');
    const { name, icon, description, is_active, sort_order } = req.body || {};
    const updates = [];
    const params = [];
    let idx = 1;
    if (name && String(name).trim().length >= 2) {
      updates.push(`name = $${idx++}`);
      params.push(String(name).trim().slice(0, 80));
    }
    if (icon) {
      updates.push(`icon = $${idx++}`);
      params.push(String(icon).trim().slice(0, 40));
    }
    if (description !== undefined) {
      updates.push(`description = $${idx++}`);
      params.push(String(description || '').trim().slice(0, 300));
    }
    if (is_active !== undefined) {
      updates.push(`is_active = $${idx++}`);
      params.push(is_active ? 1 : 0);
    }
    if (sort_order !== undefined) {
      updates.push(`sort_order = $${idx++}`);
      params.push(Number(sort_order) || 0);
    }
    if (updates.length) {
      params.push(catId);
      await db.query(`UPDATE categories SET ${updates.join(', ')} WHERE id = $${idx}`, params);
      await logAdminAudit(req.user.id, 'category_update', 'category', catId, req.body);
    }
    const category = await db.queryOne('SELECT * FROM categories WHERE id = $1', [catId]);
    ok(res, { category, message: 'Category update ho gayi' });
  }));

  app.post('/api/admin/services', auth('admin'), h(async (req, res) => {
    const { cat, name, price, rating } = req.body || {};
    if (!cat || !(await isValidCategoryName(cat))) bad(400, 'Valid category chunein');
    if (!name || String(name).trim().length < 2) bad(400, 'Service ka naam likhein');
    const p = Number(price);
    if (!Number.isInteger(p) || p < 1 || p > 100000) bad(400, 'Valid service price likhein (₹1 se ₹100,000)');
    const r = rating != null ? Math.min(5, Math.max(1, Number(rating))) : 4.8;

    const ins = await db.query(
      `INSERT INTO services (cat, name, price, rating)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [String(cat).trim(), String(name).trim(), p, r]
    );
    const service = await db.queryOne('SELECT * FROM services WHERE id = $1', [ins.rows[0].id]);
    await logAdminAudit(req.user.id, 'service_create', 'service', service.id, { cat, name: service.name, price: p });
    ok(res, { service, message: 'Nayi service catalog mein add ho gayi' }, 201);
  }));

  app.put('/api/admin/services/:id', auth('admin'), h(async (req, res) => {
    const sId = Number(req.params.id);
    const existing = await db.queryOne('SELECT * FROM services WHERE id = $1', [sId]);
    if (!existing) bad(404, 'Service nahi mili');

    const { cat, name, price, rating } = req.body || {};
    const updates = [];
    const values = [];
    let idx = 1;

    if (cat && (await isValidCategoryName(cat))) {
      updates.push(`cat = $${idx++}`);
      values.push(String(cat).trim());
    }
    if (name && String(name).trim()) {
      updates.push(`name = $${idx++}`);
      values.push(String(name).trim());
    }
    if (price !== undefined) {
      const p = Number(price);
      if (!Number.isInteger(p) || p < 1 || p > 100000) bad(400, 'Price ₹1 se ₹100,000 ke beech ho');
      updates.push(`price = $${idx++}`);
      values.push(p);
    }
    if (rating !== undefined) {
      const r = Number(rating);
      if (Number.isFinite(r) && r >= 1 && r <= 5) {
        updates.push(`rating = $${idx++}`);
        values.push(r);
      }
    }

    if (updates.length > 0) {
      values.push(sId);
      await db.query(`UPDATE services SET ${updates.join(', ')} WHERE id = $${idx}`, values);
      await logAdminAudit(req.user.id, 'service_update', 'service', sId, req.body);
    }

    const updated = await db.queryOne('SELECT * FROM services WHERE id = $1', [sId]);
    ok(res, { service: updated, message: 'Service update ho gayi' });
  }));

  app.get('/api/admin/payments', auth('admin'), h(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;
    const pay = req.query.pay ? String(req.query.pay).trim() : '';
    const paid = req.query.paid;

    const conditions = [];
    const params = [];
    let idx = 1;
    if (['wallet', 'cash', 'razorpay'].includes(pay)) {
      conditions.push(`b.pay = $${idx++}`);
      params.push(pay);
    }
    if (paid === '1' || paid === '0') {
      conditions.push(`b.paid = $${idx++}`);
      params.push(Number(paid));
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = await db.queryOne(`SELECT COUNT(*) AS total FROM bookings b ${whereClause}`, params);
    const total = Number(countRow?.total || 0);

    const rowsRes = await db.query(
      `SELECT b.id AS booking_id, b.total, b.parts, b.discount_amount, b.emergency_fee, b.pay, b.paid, b.status,
              b.completed_at, b.created_at, s.name AS service_name, s.cat, s.price AS base_price,
              c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone,
              w.name AS worker_name,
              (SELECT po.provider_payment_id FROM payment_orders po WHERE po.booking_id = b.id AND po.status = 'paid' ORDER BY po.id DESC LIMIT 1) AS gateway_payment_id
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       JOIN users c ON c.id = b.customer_id
       LEFT JOIN users w ON w.id = b.worker_id
       ${whereClause}
       ORDER BY b.id DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    );
    const sumRow = await db.queryOne(
      `SELECT COALESCE(SUM(CASE WHEN paid = 1 THEN total ELSE 0 END), 0) AS collected,
              COALESCE(SUM(CASE WHEN paid = 0 AND status IN ('completed', 'closed') THEN total ELSE 0 END), 0) AS pending
       FROM bookings`
    );
    const collected = Number(sumRow?.collected || 0);
    ok(res, {
      summary: {
        collected_revenue: collected,
        platform_commission: Math.round(collected * COMMISSION),
        pending_collection: Number(sumRow?.pending || 0)
      },
      payments: rowsRes.rows || [],
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit))
    });
  }));

  app.get('/api/admin/refunds', auth('admin'), h(async (req, res) => {
    const rowsRes = await db.query(
      `SELECT r.*, u.name AS customer_name, u.phone AS customer_phone,
              a.name AS admin_name
       FROM refunds r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN users a ON a.id = r.processed_by_admin_id
       ORDER BY r.id DESC LIMIT 100`
    );
    ok(res, { refunds: rowsRes.rows || [] });
  }));

  app.post('/api/admin/refunds', auth('admin'), h(async (req, res) => {
    const bookingId = req.body?.booking_id ? Number(req.body.booking_id) : null;
    const complaintId = req.body?.complaint_id ? Number(req.body.complaint_id) : null;
    let userId = req.body?.user_id ? Number(req.body.user_id) : null;
    const amount = Math.round(Number(req.body?.amount) || 0);
    const reason = String(req.body?.reason || '').trim().slice(0, 300);

    if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) bad(400, 'Valid positive refund amount daalein');
    if (reason.length < 3) bad(400, 'Refund reason likhein');

    if (bookingId && !userId) {
      const b = await db.queryOne('SELECT customer_id FROM bookings WHERE id = $1', [bookingId]);
      if (!b) bad(404, 'Booking nahi mili');
      userId = b.customer_id;
    }
    if (!userId) bad(400, 'Customer ya Booking ID chunein');

    const targetUser = await db.queryOne('SELECT id, name FROM users WHERE id = $1', [userId]);
    if (!targetUser) bad(404, 'Customer nahi mila');

    let refundId = null;
    await db.transaction(async (tx) => {
      await credit(userId, `FixMate Refund${bookingId ? ` (Booking #${bookingId})` : ''}: ${reason.slice(0, 40)}`, amount, tx);
      const ins = await tx.query(
        `INSERT INTO refunds (booking_id, user_id, complaint_id, amount, reason, status, processed_by_admin_id)
         VALUES ($1, $2, $3, $4, $5, 'processed', $6) RETURNING id`,
        [bookingId, userId, complaintId, amount, reason, req.user.id]
      );
      refundId = ins.rows[0].id;
    });

    await logAdminAudit(req.user.id, 'refund_issued', 'refund', refundId, { booking_id: bookingId, user_id: userId, amount, reason });
    await notifyUser({
      userId,
      bookingId,
      title: `Refund Credited (₹${amount})`,
      body: `Aapke FixMate wallet mein ₹${amount} ka refund credit ho gaya hai. Reason: ${reason}`,
      type: 'refund',
      dedupeKey: `refund_${refundId}`
    });

    const refund = await db.queryOne('SELECT * FROM refunds WHERE id = $1', [refundId]);
    ok(res, { refund, message: `₹${amount} refund ${targetUser.name} ke wallet mein credit ho gaya` }, 201);
  }));

  app.get('/api/admin/reviews', auth('admin'), h(async (req, res) => {
    const q = req.query.q ? String(req.query.q).trim() : '';
    const hidden = req.query.hidden;
    const conditions = [];
    const params = [];
    let idx = 1;
    if (hidden === '1' || hidden === '0') {
      conditions.push(`COALESCE(r.is_hidden, 0) = $${idx++}`);
      params.push(Number(hidden));
    }
    if (q) {
      conditions.push(`(COALESCE(r.comment, '') ILIKE $${idx} OR c.name ILIKE $${idx} OR COALESCE(w.name, '') ILIKE $${idx} OR s.name ILIKE $${idx})`);
      params.push(`%${q}%`);
      idx++;
    }
    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rowsRes = await db.query(
      `SELECT r.*, c.name AS customer_name, w.name AS worker_name, s.name AS service_name, s.id AS service_id
       FROM reviews r
       JOIN bookings b ON b.id = r.booking_id
       JOIN services s ON s.id = b.service_id
       JOIN users c ON c.id = r.customer_id
       LEFT JOIN users w ON w.id = r.worker_id
       ${whereClause}
       ORDER BY r.id DESC LIMIT 100`,
      params
    );
    ok(res, { reviews: rowsRes.rows || [] });
  }));

  app.post('/api/admin/reviews/:id/moderate', auth('admin'), h(async (req, res) => {
    const rId = Number(req.params.id);
    const rev = await db.queryOne('SELECT r.*, b.service_id FROM reviews r JOIN bookings b ON b.id = r.booking_id WHERE r.id = $1', [rId]);
    if (!rev) bad(404, 'Review nahi mila');
    const hidden = req.body?.hidden ? 1 : 0;
    await db.query('UPDATE reviews SET is_hidden = $1 WHERE id = $2', [hidden, rId]);
    try {
      const avgRes = await db.queryOne(
        'SELECT ROUND(AVG(r.rating)::numeric, 1) AS avg_rating FROM reviews r JOIN bookings b ON b.id = r.booking_id WHERE b.service_id = $1 AND COALESCE(r.is_hidden, 0) = 0',
        [rev.service_id]
      );
      if (avgRes && avgRes.avg_rating) {
        await db.query('UPDATE services SET rating = $1 WHERE id = $2', [avgRes.avg_rating, rev.service_id]);
      }
    } catch {}
    await logAdminAudit(req.user.id, hidden ? 'review_hide' : 'review_unhide', 'review', rId, { hidden });
    ok(res, { message: hidden ? 'Review public listing se hide kar diya gaya' : 'Review dubara visible kar diya gaya' });
  }));

  app.delete('/api/admin/reviews/:id', auth('admin'), h(async (req, res) => {
    const rId = Number(req.params.id);
    const rev = await db.queryOne('SELECT id FROM reviews WHERE id = $1', [rId]);
    if (!rev) bad(404, 'Review nahi mila');
    await db.query('DELETE FROM reviews WHERE id = $1', [rId]);
    await logAdminAudit(req.user.id, 'review_delete', 'review', rId, null);
    ok(res, { message: 'Review delete kar diya gaya' });
  }));

  app.get('/api/admin/notifications', auth('admin'), h(async (req, res) => {
    const rowsRes = await db.query(
      `SELECT n.id, n.user_id, n.booking_id, n.title, n.body, n.type, n.is_read, n.created_at,
              u.name AS user_name, u.role AS user_role
       FROM notifications n
       JOIN users u ON u.id = n.user_id
       ORDER BY n.id DESC LIMIT 100`
    );
    ok(res, { notifications: rowsRes.rows || [] });
  }));

  app.post('/api/admin/notifications/broadcast', auth('admin'), h(async (req, res) => {
    const target = String(req.body?.target || 'all').toLowerCase();
    const userId = req.body?.user_id ? Number(req.body.user_id) : null;
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const body = String(req.body?.body || '').trim().slice(0, 500);
    const type = String(req.body?.type || 'admin_broadcast').trim().slice(0, 40);
    if (!title || body.length < 3) bad(400, 'Notification title aur message likhein');

    let recipients = [];
    if (target === 'user' && userId) {
      const u = await db.queryOne('SELECT id FROM users WHERE id = $1', [userId]);
      if (!u) bad(404, 'Target user nahi mila');
      recipients = [u.id];
    } else if (target === 'customers') {
      const r = await db.query("SELECT id FROM users WHERE role = 'customer' AND COALESCE(account_status, 'active') = 'active'");
      recipients = (r.rows || []).map((x) => x.id);
    } else if (target === 'providers') {
      const r = await db.query("SELECT id FROM users WHERE role = 'worker' AND COALESCE(account_status, 'active') = 'active'");
      recipients = (r.rows || []).map((x) => x.id);
    } else {
      const r = await db.query("SELECT id FROM users WHERE role IN ('customer', 'worker') AND COALESCE(account_status, 'active') = 'active'");
      recipients = (r.rows || []).map((x) => x.id);
    }

    const batchKey = Date.now();
    for (const uid of recipients) {
      await notifyUser({
        userId: uid,
        title,
        body,
        type,
        dedupeKey: `adm_bc_${batchKey}_${uid}`
      });
    }
    await logAdminAudit(req.user.id, 'notification_broadcast', 'notification', null, { target, count: recipients.length, title });
    ok(res, { sent_count: recipients.length, message: `${recipients.length} users ko notification bhej diya gaya` }, 201);
  }));

  app.get('/api/admin/audit-logs', auth('admin'), h(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const offset = (page - 1) * limit;
    const targetType = req.query.target_type ? String(req.query.target_type).trim() : '';

    const whereClause = targetType ? 'WHERE l.target_type = $1' : '';
    const params = targetType ? [targetType] : [];
    const countRow = await db.queryOne(`SELECT COUNT(*) AS total FROM admin_audit_logs l ${whereClause}`, params);
    const total = Number(countRow?.total || 0);

    const rowsRes = await db.query(
      `SELECT l.*, u.name AS admin_name
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.id = l.admin_user_id
       ${whereClause}
       ORDER BY l.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    ok(res, { logs: rowsRes.rows || [], page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
  }));

  app.get('/api/admin/export/:type', auth('admin'), h(async (req, res) => {
    const type = String(req.params.type || '').toLowerCase();
    let headers = [];
    let rows = [];

    if (type === 'bookings') {
      headers = ['ID', 'Service', 'Category', 'Customer', 'Customer Phone', 'Provider', 'Status', 'Slot', 'Total (INR)', 'Paid', 'Created At'];
      const r = await db.query(
        `SELECT b.id, s.name AS service_name, s.cat, c.name AS customer_name, c.phone AS customer_phone,
                COALESCE(w.name, 'Unassigned') AS worker_name, b.status, b.slot, b.total, b.paid, b.created_at
         FROM bookings b JOIN services s ON s.id = b.service_id JOIN users c ON c.id = b.customer_id LEFT JOIN users w ON w.id = b.worker_id
         ORDER BY b.id DESC LIMIT 2000`
      );
      rows = (r.rows || []).map((x) => [x.id, x.service_name, x.cat, x.customer_name, x.customer_phone, x.worker_name, x.status, x.slot, x.total, x.paid ? 'Paid' : 'Unpaid', x.created_at]);
    } else if (type === 'customers') {
      headers = ['ID', 'Name', 'Email', 'Phone', 'Account Status', 'Wallet', 'Registered At'];
      const r = await db.query("SELECT id, name, email, phone, COALESCE(account_status, 'active') AS account_status, wallet, created_at FROM users WHERE role = 'customer' ORDER BY id DESC LIMIT 2000");
      rows = (r.rows || []).map((x) => [x.id, x.name, x.email || '', x.phone, x.account_status, x.wallet, x.created_at]);
    } else if (type === 'providers') {
      headers = ['ID', 'Name', 'Email', 'Phone', 'Skill', 'Experience Yrs', 'Verification Status', 'Online', 'Wallet', 'Service Areas', 'Joined At'];
      const r = await db.query("SELECT id, name, email, phone, skill, experience_years, COALESCE(verification_status, 'approved') AS verification_status, online, wallet, service_areas, created_at FROM users WHERE role = 'worker' ORDER BY id DESC LIMIT 2000");
      rows = (r.rows || []).map((x) => [x.id, x.name, x.email || '', x.phone, x.skill, x.experience_years || 0, x.verification_status, x.online ? 'Online' : 'Offline', x.wallet, x.service_areas || '', x.created_at]);
    } else if (type === 'payments') {
      headers = ['Booking ID', 'Service', 'Customer', 'Mode', 'Total (INR)', 'Commission 15%', 'Paid', 'Status', 'Date'];
      const r = await db.query(
        `SELECT b.id, s.name AS service_name, c.name AS customer_name, b.pay, b.total, b.paid, b.status, b.created_at
         FROM bookings b JOIN services s ON s.id = b.service_id JOIN users c ON c.id = b.customer_id
         ORDER BY b.id DESC LIMIT 2000`
      );
      rows = (r.rows || []).map((x) => [x.id, x.service_name, x.customer_name, x.pay, x.total, Math.round(Number(x.total || 0) * COMMISSION), x.paid ? 'Paid' : 'Unpaid', x.status, x.created_at]);
    } else if (type === 'audit-logs') {
      headers = ['Log ID', 'Admin', 'Action', 'Target Type', 'Target ID', 'Details', 'Timestamp'];
      const r = await db.query(
        `SELECT l.id, COALESCE(u.name, 'System') AS admin_name, l.action, l.target_type, l.target_id, l.details_json, l.created_at
         FROM admin_audit_logs l LEFT JOIN users u ON u.id = l.admin_user_id ORDER BY l.id DESC LIMIT 2000`
      );
      rows = (r.rows || []).map((x) => [x.id, x.admin_name, x.action, x.target_type, x.target_id || '', x.details_json || '', x.created_at]);
    } else {
      bad(400, 'Invalid export type');
    }

    await logAdminAudit(req.user.id, 'csv_export', 'export', null, { type, row_count: rows.length });
    const csvLines = [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.map(sanitizeCsvCell).join(','))];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="fixmate-${type}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csvLines.join('\r\n'));
  }));

  app.post('/api/admin/coupons', auth('admin'), h(async (req, res) => {
    const { code, title, discount_type, discount_value, min_order_amount, max_discount, usage_limit } = req.body || {};
    if (!code || String(code).trim().length < 3) bad(400, 'Coupon code kam se kam 3 akshar ka ho');
    if (!title || String(title).trim().length < 2) bad(400, 'Coupon title likhein');
    if (!['percentage', 'flat'].includes(discount_type)) bad(400, 'Discount type percentage ya flat ho');
    const val = Number(discount_value);
    if (!Number.isInteger(val) || val <= 0) bad(400, 'Discount value positive number ho');
    if (discount_type === 'percentage' && val > 90) bad(400, 'Percentage discount 90% se zyada nahi ho sakta');

    const cleanCode = String(code).trim().toUpperCase();
    const minAmt = Number(min_order_amount) || 0;
    const maxDisc = max_discount ? Number(max_discount) : null;
    const limit = Number(usage_limit) || 100;

    const ins = await db.query(
      `INSERT INTO coupons (code, title, discount_type, discount_value, min_order_amount, max_discount, usage_limit, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1) RETURNING id`,
      [cleanCode, String(title).trim(), discount_type, val, minAmt, maxDisc, limit]
    );
    const coupon = await db.queryOne('SELECT * FROM coupons WHERE id = $1', [ins.rows[0].id]);
    ok(res, { coupon, message: 'Coupon offer create ho gaya' }, 201);
  }));

  app.delete('/api/admin/coupons/:id', auth('admin'), h(async (req, res) => {
    const id = Number(req.params.id);
    const r = await db.query('UPDATE coupons SET is_active = 0 WHERE id = $1', [id]);
    if (r.rowCount === 0) bad(404, 'Coupon nahi mila');
    ok(res, { message: 'Coupon deactivate kar diya gaya' });
  }));

  app.get('/api/admin/complaints', auth('admin'), h(async (req, res) => {
    const { status } = req.query;
    const result = await db.query(
      `SELECT c.*, u.name AS customer_name, u.phone AS customer_phone,
              s.name AS service_name, b.total AS booking_total, b.paid AS booking_paid
       FROM complaints c
       JOIN users u ON u.id = c.customer_id
       LEFT JOIN bookings b ON b.id = c.booking_id
       LEFT JOIN services s ON s.id = b.service_id
       WHERE ($1::text IS NULL OR c.status = $1)
       ORDER BY c.id DESC`,
      [status || null]
    );
    ok(res, { complaints: result.rows });
  }));

  app.post('/api/admin/complaints/:id/resolve', auth('admin'), h(async (req, res) => {
    const cId = Number(req.params.id);
    const { status, resolution_notes, refund_amount } = req.body || {};
    const complaint = await db.queryOne('SELECT * FROM complaints WHERE id = $1', [cId]);
    if (!complaint) bad(404, 'Complaint ticket nahi mili');

    const nextStatus = status && ['in_investigation', 'resolved', 'closed'].includes(status) ? status : 'resolved';
    const notes = resolution_notes ? String(resolution_notes).trim().slice(0, 1000) : 'Resolved by FixMate Admin Support';
    const refund = Number(refund_amount) || 0;

    await db.transaction(async (tx) => {
      await tx.query(
        `UPDATE complaints
         SET status = $1, resolution_notes = $2, refund_amount = $3, resolved_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [nextStatus, notes, refund, cId]
      );

      if (refund > 0) {
        await credit(complaint.customer_id, `FixMate Refund (Ticket #${cId}): ${notes.slice(0, 40)}`, refund, tx);
        await tx.query(
          `INSERT INTO refunds (booking_id, user_id, complaint_id, amount, reason, status, processed_by_admin_id)
           VALUES ($1, $2, $3, $4, $5, 'processed', $6)`,
          [complaint.booking_id || null, complaint.customer_id, cId, refund, notes, req.user.id]
        );
      }
    });
    await logAdminAudit(req.user.id, 'complaint_resolve', 'complaint', cId, { status: nextStatus, refund_amount: refund });

    const updated = await db.queryOne('SELECT * FROM complaints WHERE id = $1', [cId]);
    ok(res, {
      complaint: updated,
      message: refund > 0
        ? `Complaint resolve ho gayi aur customer ke wallet mein ₹${refund} refund credit ho gaya`
        : `Complaint status update ho gaya: ${nextStatus}`
    });
  }));

  // ---------- Phase 8: AMC Plans, Family Accounts, Reminders & Service Areas ----------
  app.get('/api/amc/plans', h(async (req, res) => {
    try {
      const plans = await db.query('SELECT * FROM amc_plans WHERE is_active = 1 ORDER BY price ASC');
      ok(res, { plans: plans.rows });
    } catch {
      ok(res, { plans: [] });
    }
  }));

  app.post('/api/admin/amc-plans', auth('admin'), h(async (req, res) => {
    const { name, category, validity_months, price, visits_included, inclusions, exclusions, description } = req.body || {};
    if (!name || String(name).trim().length < 3) bad(400, 'Plan ka naam kam se kam 3 akshar ho');
    if (!category || !CATEGORIES.includes(category)) bad(400, 'Valid category chunein');
    const p = Number(price);
    const months = Number(validity_months) || 12;
    const visits = Number(visits_included) || 2;
    if (!Number.isInteger(p) || p <= 0) bad(400, 'Valid positive price daalein');

    const ins = await db.query(
      `INSERT INTO amc_plans (name, category, description, validity_months, price, visits_included, inclusions, exclusions)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        String(name).trim().slice(0, 140),
        category,
        description ? String(description).trim().slice(0, 500) : null,
        months,
        p,
        visits,
        String(inclusions || 'Preventive servicing and priority dispatch').slice(0, 1000),
        String(exclusions || 'Major hardware parts replacement').slice(0, 1000)
      ]
    );
    const plan = await db.queryOne('SELECT * FROM amc_plans WHERE id = $1', [ins.rows[0].id]);
    ok(res, { plan, message: 'AMC Plan create ho gaya' }, 201);
  }));

  app.post('/api/amc/subscribe', auth('customer'), h(async (req, res) => {
    const { plan_id, payment_method = 'wallet', auto_renew = 0 } = req.body || {};
    const plan = await db.queryOne('SELECT * FROM amc_plans WHERE id = $1 AND is_active = 1', [Number(plan_id)]);
    if (!plan) bad(404, 'AMC plan nahi mila');
    if (!['wallet', 'cash', 'razorpay'].includes(payment_method)) bad(400, 'Valid payment method chunein');

    const start = new Date();
    const end = new Date(start);
    end.setMonth(end.getMonth() + Number(plan.validity_months || 12));

    const subId = await db.transaction(async (tx) => {
      if (payment_method === 'wallet') {
        const u = await tx.queryOne('SELECT wallet FROM users WHERE id = $1', [req.user.id]);
        if (!u || u.wallet < plan.price) bad(402, 'Wallet mein paise kam hain');
        await credit(req.user.id, `AMC Plan: ${plan.name}`, -plan.price, tx);
      }
      const ins = await tx.query(
        `INSERT INTO amc_subscriptions (user_id, plan_id, status, visits_used, visits_total, start_date, end_date, price_paid, payment_method, auto_renew)
         VALUES ($1, $2, 'active', 0, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [req.user.id, plan.id, plan.visits_included, start.toISOString(), end.toISOString(), plan.price, payment_method, auto_renew ? 1 : 0]
      );
      return ins.rows[0].id;
    });

    await notifyUser({
      userId: req.user.id,
      title: `AMC Activated: ${plan.name}`,
      body: `${plan.visits_included} free service visits valid until ${end.toLocaleDateString('en-IN')}.`,
      type: 'amc',
      dedupeKey: `amc_sub_${subId}`
    });

    const sub = await db.queryOne(
      `SELECT s.*, p.name AS plan_name, p.category, p.validity_months, p.inclusions, p.exclusions
       FROM amc_subscriptions s JOIN amc_plans p ON p.id = s.plan_id WHERE s.id = $1`,
      [subId]
    );
    ok(res, { subscription: sub, message: `AMC Plan "${plan.name}" active ho gaya!` }, 201);
  }));

  app.get('/api/amc/my', auth('customer'), h(async (req, res) => {
    const rows = await db.query(
      `SELECT s.*, p.name AS plan_name, p.category, p.validity_months, p.price AS current_price, p.inclusions, p.exclusions
       FROM amc_subscriptions s JOIN amc_plans p ON p.id = s.plan_id
       WHERE s.user_id = $1 ORDER BY s.id DESC`,
      [req.user.id]
    );
    const list = rows.rows.map((s) => {
      const daysLeft = Math.max(0, Math.ceil((new Date(s.end_date).getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
      return {
        ...s,
        visits_remaining: Math.max(0, Number(s.visits_total) - Number(s.visits_used)),
        days_left: daysLeft,
        needs_renewal: daysLeft <= 30 || Number(s.visits_used) >= Number(s.visits_total)
      };
    });
    ok(res, { subscriptions: list });
  }));

  app.post('/api/amc/:id/renew', auth('customer'), h(async (req, res) => {
    const sub = await db.queryOne(
      `SELECT s.*, p.name AS plan_name, p.price, p.validity_months, p.visits_included
       FROM amc_subscriptions s JOIN amc_plans p ON p.id = s.plan_id
       WHERE s.id = $1 AND s.user_id = $2`,
      [Number(req.params.id), req.user.id]
    );
    if (!sub) bad(404, 'AMC subscription nahi mili');
    const payMethod = (req.body && req.body.payment_method) || 'wallet';
    const baseStart = new Date(Math.max(Date.now(), new Date(sub.end_date).getTime()));
    const newEnd = new Date(baseStart);
    newEnd.setMonth(newEnd.getMonth() + Number(sub.validity_months || 12));

    await db.transaction(async (tx) => {
      if (payMethod === 'wallet') {
        const u = await tx.queryOne('SELECT wallet FROM users WHERE id = $1', [req.user.id]);
        if (!u || u.wallet < sub.price) bad(402, 'Wallet mein paise kam hain');
        await credit(req.user.id, `AMC Renewal: ${sub.plan_name}`, -sub.price, tx);
      }
      await tx.query(
        `UPDATE amc_subscriptions
         SET status = 'active', visits_used = 0, visits_total = $1, end_date = $2
         WHERE id = $3`,
        [sub.visits_included, newEnd.toISOString(), sub.id]
      );
    });

    const updated = await db.queryOne(
      `SELECT s.*, p.name AS plan_name, p.category, p.inclusions, p.exclusions
       FROM amc_subscriptions s JOIN amc_plans p ON p.id = s.plan_id WHERE s.id = $1`,
      [sub.id]
    );
    ok(res, { subscription: updated, message: `AMC Plan "${sub.plan_name}" renew ho gaya!` });
  }));

  // ---------- Family Accounts (Section 14) ----------
  app.get('/api/family', auth('customer'), h(async (req, res) => {
    const rows = await db.query('SELECT * FROM family_members WHERE owner_user_id = $1 ORDER BY id DESC', [req.user.id]);
    ok(res, { members: rows.rows });
  }));

  app.post('/api/family', auth('customer'), h(async (req, res) => {
    const { member_name, member_phone, relation = 'Family', can_book = 1 } = req.body || {};
    if (!member_name || String(member_name).trim().length < 2) bad(400, 'Member ka naam likhein');
    if (!PHONE.test(String(member_phone || '').trim())) bad(400, 'Valid 10-digit mobile number daalein');

    const ins = await db.query(
      `INSERT INTO family_members (owner_user_id, member_name, member_phone, relation, can_book)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [req.user.id, String(member_name).trim().slice(0, 80), String(member_phone).trim(), String(relation).trim().slice(0, 40), can_book ? 1 : 0]
    );
    const member = await db.queryOne('SELECT * FROM family_members WHERE id = $1', [ins.rows[0].id]);
    ok(res, { member, message: 'Family member add ho gaya' }, 201);
  }));

  app.delete('/api/family/:id', auth('customer'), h(async (req, res) => {
    const r = await db.query('DELETE FROM family_members WHERE id = $1 AND owner_user_id = $2', [Number(req.params.id), req.user.id]);
    if (r.rowCount === 0) bad(404, 'Member nahi mila');
    ok(res, { message: 'Family member hata diya gaya' });
  }));

  // ---------- Service Maintenance Reminders (Section 18) ----------
  app.get('/api/reminders', auth('customer'), h(async (req, res) => {
    const rows = await db.query('SELECT * FROM service_reminders WHERE user_id = $1 ORDER BY next_due_date ASC', [req.user.id]);
    ok(res, { reminders: rows.rows });
  }));

  app.post('/api/reminders', auth('customer'), h(async (req, res) => {
    const { category, title, interval_months = 6 } = req.body || {};
    if (!category || !CATEGORIES.includes(category)) bad(400, 'Valid category chunein');
    if (!title || String(title).trim().length < 3) bad(400, 'Reminder title likhein');
    const months = Math.max(1, Math.min(24, Number(interval_months) || 6));
    const due = new Date();
    due.setMonth(due.getMonth() + months);

    const ins = await db.query(
      `INSERT INTO service_reminders (user_id, category, title, interval_months, next_due_date, enabled)
       VALUES ($1, $2, $3, $4, $5, 1) RETURNING id`,
      [req.user.id, category, String(title).trim().slice(0, 140), months, due.toISOString()]
    );
    const reminder = await db.queryOne('SELECT * FROM service_reminders WHERE id = $1', [ins.rows[0].id]);
    ok(res, { reminder, message: 'Service reminder set ho gaya' }, 201);
  }));

  app.put('/api/reminders/:id/toggle', auth('customer'), h(async (req, res) => {
    const r = await db.queryOne('SELECT * FROM service_reminders WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.user.id]);
    if (!r) bad(404, 'Reminder nahi mila');
    const nextVal = r.enabled ? 0 : 1;
    await db.query('UPDATE service_reminders SET enabled = $1 WHERE id = $2', [nextVal, r.id]);
    ok(res, { enabled: Boolean(nextVal), message: nextVal ? 'Reminder chalu kiya gaya' : 'Reminder band kiya gaya' });
  }));

  app.delete('/api/reminders/:id', auth('customer'), h(async (req, res) => {
    const r = await db.query('DELETE FROM service_reminders WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.user.id]);
    if (r.rowCount === 0) bad(404, 'Reminder nahi mila');
    ok(res, { message: 'Reminder delete kar diya gaya' });
  }));

  // ---------- Location & Pincode Service Areas (Section 21) ----------
  app.get('/api/service-areas', h(async (req, res) => {
    const rows = await db.query('SELECT * FROM service_areas WHERE is_active = 1 ORDER BY pincode ASC');
    ok(res, { areas: rows.rows });
  }));

  app.get('/api/service-areas/check', h(async (req, res) => {
    const pin = String(req.query.pincode || '').trim();
    if (!/^\d{6}$/.test(pin)) bad(400, '6-digit valid pincode daalein');
    const area = await db.queryOne('SELECT * FROM service_areas WHERE pincode = $1 AND is_active = 1', [pin]);
    ok(res, {
      pincode: pin,
      serviceable: Boolean(area),
      area: area || null,
      message: area ? `Service available in ${area.area_name}, ${area.city}` : `Pincode ${pin} abhi service coverage mein nahi hai`
    });
  }));

  app.post('/api/admin/service-areas', auth('admin'), h(async (req, res) => {
    const { pincode, city = 'Dhanbad', area_name, is_active = 1 } = req.body || {};
    const pin = String(pincode || '').trim();
    if (!/^\d{6}$/.test(pin)) bad(400, '6-digit valid pincode daalein');
    if (!area_name || String(area_name).trim().length < 2) bad(400, 'Area ka naam likhein');

    await db.query(
      `INSERT INTO service_areas (pincode, city, area_name, is_active)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (pincode) DO UPDATE SET city = EXCLUDED.city, area_name = EXCLUDED.area_name, is_active = EXCLUDED.is_active`,
      [pin, String(city).trim().slice(0, 80), String(area_name).trim().slice(0, 140), is_active ? 1 : 0]
    );
    const area = await db.queryOne('SELECT * FROM service_areas WHERE pincode = $1', [pin]);
    ok(res, { area, message: `Pincode ${pin} updated` }, 201);
  }));

  // ---------- AI Assistant (Voice + Chat) ----------
  app.use('/api/ai', createAiRouter({ db, auth, authOptional }));

  app.use((req, res) => {
    const lang = resolveLangFromRequest(req);
    return res.status(404).json({ success: false, message: translateBackendMessage('Route nahi mila', lang) });
  });
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const lang = resolveLangFromRequest(req);
    if (err instanceof HttpError) {
      return res.status(err.code).json({ success: false, message: translateBackendMessage(err.message, lang) });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, message: translateBackendMessage('JSON galat hai', lang) });
    }
    console.error(err);
    res.status(500).json({ success: false, message: translateBackendMessage('Server mein dikkat aayi', lang) });
  });

  return app;
}

module.exports = { createApp };
