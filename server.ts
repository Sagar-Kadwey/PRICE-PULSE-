import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_PATH = path.resolve(__dirname, 'dist');
const HAS_DIST_BUILD = fs.existsSync(path.join(DIST_PATH, 'index.html'));
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  process.env.npm_lifecycle_event === 'start' ||
  (process.env.NODE_ENV !== 'development' && HAS_DIST_BUILD);

// Ephemeral in-memory fallback signing secret when SESSION_SECRET is unset
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 32
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
  passwordHash: string; // format: scrypt$<saltHex>$<hashHex>
  consentAcceptedAt: string;
  createdAt: string;
}

interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
  jti: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: SessionPayload;
}

// In-memory account store (per-process; passwords always scrypt-hashed with random 16-byte salts)
const usersByEmail = new Map<string, StoredUser>();
const revokedTokenIds = new Set<string>();
let claimedAdminEmail: string | null = null;

// --- Crypto Helpers (scrypt + timingSafeEqual + HMAC-SHA256 tokens) ---

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  if (!val || val === 'SET_A_STRONG_ADMIN_PASSCODE' || val.length < 8) {
    return null;
  }
  return val;
}

function signSessionToken(user: Pick<StoredUser, 'id' | 'email' | 'name' | 'role'>): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    if (!parsed.jti || revokedTokenIds.has(parsed.jti)) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'member') return null;
    return parsed;
  } catch {
    return null;
  }
}

// --- Input Sanitization Helpers ---

function sanitizeShortText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

function isStrongPassword(pw: string): boolean {
  return pw.length >= 8 && pw.length <= 128 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

function stripDangerousKeys(obj: unknown, depth = 0): unknown {
  if (depth > 8 || obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.slice(0, 200).map((item) => stripDangerousKeys(item, depth + 1));
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    clean[key] = stripDangerousKeys(value, depth + 1);
  }
  return clean;
}

// --- Sliding-Window Rate Limiter ---

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();
  return (req: Request, res: Response, next: NextFunction) => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.ip) || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(ip);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
      next();
      return;
    }

    if (bucket.count >= maxRequests) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({
        error: `Too many requests. Please try again in ${retrySec} seconds.`,
      });
      return;
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - bucket.count)));
    next();
  };
}

// --- Auth & RBAC Middleware ---

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Owner / Admin privileges are required for this action.' });
      return;
    }
    next();
  });
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // 1. Security Headers (iframe-safe for preview environments, strict content & referrer controls)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob:",
        "connect-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ')
    );
    next();
  });

  // 2. Block exposed internal files, build specs, dotfiles, and path traversal attempts
  app.use((req, res, next) => {
    const rawPath = req.path.toLowerCase();
    const blockedPrefixes = [
      '/assets/aistudio',
      '/.env',
      '/.git',
      '/.aistudio',
      '/server.ts',
      '/package.json',
      '/tsconfig.json',
      '/bun.lock',
      '/metadata.json',
    ];
    if (
      rawPath.includes('..') ||
      blockedPrefixes.some((p) => rawPath === p || rawPath.startsWith(`${p}/`) || rawPath.startsWith(`${p}.`))
    ) {
      res.status(404).json({ error: 'Resource not found.' });
      return;
    }
    next();
  });

  // 3. Strict CORS check for API routes (no wildcard '*' on authenticated endpoints)
  const configuredOrigins = new Set<string>(
    [
      process.env.APP_URL,
      ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
    ]
      .map((s) => (s || '').trim().replace(/\/$/, ''))
      .filter((s) => s.startsWith('http://') || s.startsWith('https://'))
  );

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();
      const host = rawHost.split(',')[0].trim();
      const rawProto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString();
      const proto = rawProto.split(',')[0].trim();
      const sameOrigin = `${proto}://${host}`;
      const isAllowed =
        origin === sameOrigin ||
        configuredOrigins.has(origin) ||
        (!IS_PROD && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

      if (!isAllowed) {
        res.status(403).json({ error: 'Cross-origin request blocked by CORS policy.' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Body size limit tightened for API safety
  app.use('/api', express.json({ limit: '100kb' }));

  const generalApiLimiter = createRateLimiter(120, 15 * 60 * 1000);
  const authLimiter = createRateLimiter(10, 15 * 60 * 1000);
  const aiLimiter = createRateLimiter(25, 15 * 60 * 1000);

  app.use('/api', generalApiLimiter);

  // --- Public Health & Auth Status ---

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: getGeminiClient() !== null,
      securityHardened: true,
    });
  });

  app.get('/api/auth/status', (req, res) => {
    const token = extractBearerToken(req);
    const verified = token ? verifySessionToken(token) : null;
    res.json({
      envAdminConfigured: getEnvAdminPasscode() !== null,
      adminClaimed: claimedAdminEmail !== null,
      authenticated: verified !== null,
      user: verified
        ? { id: verified.sub, email: verified.email, name: verified.name, role: verified.role }
        : null,
    });
  });

  // One-time first-run Owner/Admin setup (locks permanently once claimed or when ADMIN_PASSCODE is configured)
  app.post('/api/auth/setup', authLimiter, (req, res) => {
    if (getEnvAdminPasscode() !== null) {
      res.status(403).json({
        error: 'Owner passcode is already configured via server environment variables. Please sign in.',
      });
      return;
    }
    if (claimedAdminEmail !== null) {
      res.status(409).json({
        error: 'Owner account has already been claimed. Please sign in with your owner credentials.',
      });
      return;
    }

    const email = sanitizeShortText(req.body?.email, 120).toLowerCase();
    const name = sanitizeShortText(req.body?.name, 80) || 'Store Owner';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const consentAccepted = req.body?.consentAccepted === true;

    if (!consentAccepted) {
      res.status(400).json({ error: 'Please accept the Privacy Policy and Terms to create an account.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include both letters and numbers.',
      });
      return;
    }

    const user: StoredUser = {
      id: `usr-${crypto.randomBytes(8).toString('hex')}`,
      email,
      name,
      role: 'admin',
      passwordHash: hashPassword(password),
      consentAcceptedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    usersByEmail.set(email, user);
    claimedAdminEmail = email;

    const token = signSessionToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  // Self-registration strictly assigns least-privilege role 'member' (never trusts client-supplied roles)
  app.post('/api/auth/register', authLimiter, (req, res) => {
    const email = sanitizeShortText(req.body?.email, 120).toLowerCase();
    const name = sanitizeShortText(req.body?.name, 80) || 'Team Member';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const consentAccepted = req.body?.consentAccepted === true;

    if (!consentAccepted) {
      res.status(400).json({ error: 'Please accept the Privacy Policy and Terms before registering.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include both letters and numbers.',
      });
      return;
    }
    if (usersByEmail.has(email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const user: StoredUser = {
      id: `usr-${crypto.randomBytes(8).toString('hex')}`,
      email,
      name,
      role: 'member',
      passwordHash: hashPassword(password),
      consentAcceptedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    usersByEmail.set(email, user);

    const token = signSessionToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  // Sign-In (supports server ADMIN_PASSCODE override + scrypt-verified user accounts)
  app.post('/api/auth/login', authLimiter, (req, res) => {
    const email = sanitizeShortText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    if (envPasscode && timingSafeStringEqual(password, envPasscode)) {
      const adminUser = {
        id: 'env-admin',
        email,
        name: 'Store Owner (Admin)',
        role: 'admin' as const,
      };
      const token = signSessionToken(adminUser);
      res.json({ token, user: adminUser });
      return;
    }

    const user = usersByEmail.get(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user);
    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser?.jti) {
      revokedTokenIds.add(req.authUser.jti);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      user: req.authUser
        ? {
            id: req.authUser.sub,
            email: req.authUser.email,
            name: req.authUser.name,
            role: req.authUser.role,
          }
        : null,
    });
  });

  // --- Protected Admin Route (Strictly Admin Role Only) ---

  app.get('/api/admin/security-status', requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({
      verifiedAdmin: req.authUser?.email,
      authMode: getEnvAdminPasscode()
        ? 'Environment ADMIN_PASSCODE + scrypt accounts'
        : claimedAdminEmail
        ? 'Claimed Owner Account (scrypt hashed)'
        : 'Pending Owner Setup',
      registeredAccounts: usersByEmail.size,
      geminiConfigured: getGeminiClient() !== null,
      rateLimitingActive: true,
      strictCorsActive: true,
      securityHeadersActive: true,
      debugModeOff: true,
      exposedSpecsBlocked: true,
    });
  });

  // --- Protected AI Endpoints (Require Auth + Rate Limit + Strict Validation) ---

  app.post('/api/match-assist', requireAuth, aiLimiter, async (req, res) => {
    const ownerTitle = sanitizeShortText(req.body?.ownerTitle, 140);
    const competitorTitle = sanitizeShortText(req.body?.competitorTitle, 140);
    const ownerCategory = sanitizeShortText(req.body?.ownerCategory, 80);
    const competitorCategory = sanitizeShortText(req.body?.competitorCategory, 80);

    if (!ownerTitle || !competitorTitle) {
      res.status(400).json({ error: 'ownerTitle and competitorTitle are required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'AI Match Helper is not configured. Manual confirmation remains active.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Compare these two Indian retail product titles for pricing comparison:
Owner Product: "${ownerTitle}" (Category: ${ownerCategory || 'Unknown'})
Competitor Listing: "${competitorTitle}" (Category: ${competitorCategory || 'Unknown'})

Decide if they are the same product type (even across Hindi/English synonyms like Almond Butter vs Badam Makhan, or Turmeric vs Haldi) and whether there is a variant conflict (e.g. raw vs roasted, whole vs powder, salted vs unsalted, different flavours). Keep reason under 20 words.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              same_product_type: { type: Type.BOOLEAN },
              variant_conflict: { type: Type.BOOLEAN },
              reason: { type: Type.STRING },
            },
            required: ['same_product_type', 'variant_conflict', 'reason'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({
        available: true,
        result: {
          same_product_type: Boolean(parsed.same_product_type),
          variant_conflict: Boolean(parsed.variant_conflict),
          reason: sanitizeShortText(parsed.reason || 'Evaluated by Match Helper.', 180),
        },
      });
    } catch {
      res.status(502).json({
        available: false,
        error: 'AI Match Helper is temporarily unavailable. Deterministic match rules remain active.',
      });
    }
  });

  app.post('/api/assistant', requireAuth, aiLimiter, async (req, res) => {
    const question = sanitizeShortText(req.body?.question, 400);
    const language = req.body?.language === 'hi' ? 'hi' : 'en';
    if (!question) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'AI Assistant is offline — using local deterministic Price Pulse engine.',
      });
      return;
    }

    const targetLang =
      language === 'hi'
        ? 'Hindi (Devanagari script with en-IN ₹ numbers)'
        : 'plain English (with en-IN ₹ numbers)';
    const cleanSnapshot = stripDangerousKeys(req.body?.contextSnapshot ?? {});
    const safeSnapshot = JSON.stringify(cleanSnapshot).slice(0, 24000);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User question: ${question}\n\nGrounded Engine Data JSON:\n${safeSnapshot}`,
        config: {
          systemInstruction: `You are Ask Price Pulse, a friendly pricing advisor for a small shop owner.
STRICT RULES:
1. Answer ONLY in ${targetLang}.
2. Use simple, everyday business language. NEVER use technical jargon like "price elasticity coefficient", "market normalization", "statistical deviation", or "competitive positioning index".
3. Use ONLY numbers, product names, margins, statuses, and sources present in the Grounded Engine Data JSON. NEVER invent prices, percentages, sources, or seasonal demand forecasts.
4. Always label projected profit/revenue figures as "Simulated" (or "सिम्युलेटेड" in Hindi) and note that actual sales effects are uncertain. Never call projected profit "achieved".
5. Never advise coordinating prices with competitors or blindly matching the lowest competitor price.
6. Keep the response warm, practical, and easy to scan (under 130 words).`,
        },
      });

      const answer = (response.text ?? '').trim();
      if (!answer) {
        res.status(502).json({ available: false, error: 'AI Assistant could not generate an answer.' });
        return;
      }
      res.json({ available: true, answer, source: 'gemini' });
    } catch {
      res.status(502).json({
        available: false,
        error: 'AI Assistant is temporarily unavailable. Using local pricing engine.',
      });
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global safe API error handler (never leaks stack traces)
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (!IS_PROD && err instanceof Error) {
      console.error('[API Error]', err.message);
    }
    res.status(400).json({ error: 'Invalid request payload or server error.' });
  });

  // Vite dev middleware vs production static assets
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_PATH, { dotfiles: 'ignore' }));
    app.use((_req, res) => {
      res.sendFile(path.join(DIST_PATH, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PRICE PULSE server listening on port ${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PRICE PULSE server:', err);
  process.exit(1);
});
