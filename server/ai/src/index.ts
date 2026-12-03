import { GoogleGenAI } from '@google/genai';
import { initializeApp } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineBoolean, defineInt, defineSecret, defineString } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';
import { z } from 'zod';

import { MAX_INPUT_CHARS, PLAN_VERSION, planResponseSchema, planSchema, SYSTEM_INSTRUCTION } from './plan.js';

/**
 * POST /assist  { text, locale? }  →  { version, plan }
 *
 * - Caller must send a Firebase ID token (anonymous sign-in is enough): Authorization: Bearer <token>.
 * - Optional App Check (REQUIRE_APP_CHECK=true) once the app ships the App Check SDK.
 * - Per-user monthly quota and a global daily cap, both counted before Gemini is called.
 * - AI_ENABLED=false turns the endpoint off immediately (kill switch).
 * - The user's text is never logged or stored. Only counts, latency and token usage are logged.
 */

initializeApp();

const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
// No default on purpose: pick the model in the console so nobody ships a guessed model id.
const GEMINI_MODEL = defineString('GEMINI_MODEL', { description: 'Gemini model id, e.g. a current Flash model from ai.google.dev/gemini-api/docs/models' });
const AI_ENABLED = defineBoolean('AI_ENABLED', { default: true, description: 'Kill switch. false = every request gets 503.' });
const AI_MONTHLY_LIMIT = defineInt('AI_MONTHLY_LIMIT', { default: 50, description: 'Requests per user per calendar month (UTC).' });
const AI_DAILY_GLOBAL_LIMIT = defineInt('AI_DAILY_GLOBAL_LIMIT', { default: 200, description: 'Requests across all users per UTC day. Hard cost cap.' });
const REQUIRE_APP_CHECK = defineBoolean('REQUIRE_APP_CHECK', { default: false, description: 'Reject requests without a valid App Check token.' });
const ALLOWED_ORIGINS = ['https://operopro.app'];

const requestSchema = z.object({ text: z.string().trim().min(1).max(MAX_INPUT_CHARS), locale: z.string().max(35).optional() }).strict();

type ErrorCode = 'bad_request' | 'unauthenticated' | 'forbidden' | 'quota' | 'disabled' | 'upstream';
const STATUS: Record<ErrorCode, number> = { bad_request: 400, unauthenticated: 401, forbidden: 403, quota: 429, disabled: 503, upstream: 502 };

class HttpError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

let client: GoogleGenAI | null = null;
const gemini = () => (client ??= new GoogleGenAI({ apiKey: GEMINI_API_KEY.value() }));

/** Counts the request against the user's month and the global day, or throws `quota`. */
async function takeQuota(uid: string): Promise<{ used: number; limit: number }> {
  const db = getFirestore();
  const now = new Date().toISOString();
  const month = now.slice(0, 7);
  const day = now.slice(0, 10);
  const userRef = db.doc(`aiUsage/${uid}/months/${month}`);
  const globalRef = db.doc(`aiUsageGlobal/${day}`);
  const limit = AI_MONTHLY_LIMIT.value();
  const globalLimit = AI_DAILY_GLOBAL_LIMIT.value();
  return db.runTransaction(async (tx) => {
    const [u, g] = await Promise.all([tx.get(userRef), tx.get(globalRef)]);
    const used = (u.get('count') as number | undefined) ?? 0;
    const global = (g.get('count') as number | undefined) ?? 0;
    if (used >= limit) throw new HttpError('quota', `You've used this month's ${limit} AI requests.`);
    if (global >= globalLimit) throw new HttpError('disabled', 'Opero AI is busy right now.');
    tx.set(userRef, { count: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(globalRef, { count: FieldValue.increment(1) }, { merge: true });
    return { used: used + 1, limit };
  });
}

async function authenticate(authorization: string | undefined, appCheckToken: string | undefined): Promise<string> {
  const m = /^Bearer (.+)$/.exec(authorization ?? '');
  if (!m) throw new HttpError('unauthenticated', 'Sign-in required.');
  let uid: string;
  try {
    uid = (await getAuth().verifyIdToken(m[1]!)).uid;
  } catch {
    throw new HttpError('unauthenticated', 'Your session expired. Try again.');
  }
  if (REQUIRE_APP_CHECK.value()) {
    if (!appCheckToken) throw new HttpError('forbidden', 'This app build is not allowed to use Opero AI.');
    try {
      await getAppCheck().verifyToken(appCheckToken);
    } catch {
      throw new HttpError('forbidden', 'This app build is not allowed to use Opero AI.');
    }
  }
  return uid;
}

export const assist = onRequest(
  {
    region: 'us-central1',
    secrets: [GEMINI_API_KEY],
    // Small and bounded: a runaway client can't scale this into a large bill.
    maxInstances: 5,
    concurrency: 40,
    memory: '256MiB',
    timeoutSeconds: 30,
    cors: ALLOWED_ORIGINS,
    invoker: 'public', // auth is checked in code (Firebase ID token), not by IAM
  },
  async (req, res) => {
    const started = Date.now();
    try {
      if (req.method !== 'POST') throw new HttpError('bad_request', 'Use POST.');
      if (!AI_ENABLED.value()) throw new HttpError('disabled', 'Opero AI is turned off right now.');
      const uid = await authenticate(req.get('authorization'), req.get('x-firebase-appcheck'));
      const body = requestSchema.safeParse(req.body);
      if (!body.success) throw new HttpError('bad_request', `Instruction must be 1–${MAX_INPUT_CHARS} characters.`);
      const quota = await takeQuota(uid);

      const response = await gemini().models.generateContent({
        model: GEMINI_MODEL.value(),
        contents: [{ role: 'user', parts: [{ text: `Locale: ${body.data.locale ?? 'unknown'}\nInstruction:\n"""\n${body.data.text}\n"""` }] }],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
          responseSchema: planResponseSchema,
        },
      });
      let data: unknown;
      try {
        data = JSON.parse(response.text ?? '');
      } catch {
        throw new HttpError('upstream', 'The AI response could not be read.');
      }
      const plan = planSchema.safeParse(data);
      if (!plan.success) throw new HttpError('upstream', 'The AI response did not match the expected format.');

      const u = response.usageMetadata;
      logger.info('assist ok', { uid, ms: Date.now() - started, used: quota.used, inTokens: u?.promptTokenCount, outTokens: u?.candidatesTokenCount });
      res.set('Cache-Control', 'no-store');
      res.status(200).json({ version: PLAN_VERSION, plan: plan.data, quota: { used: quota.used, limit: quota.limit } });
    } catch (e) {
      const err = e instanceof HttpError ? e : new HttpError('upstream', 'Opero AI is unavailable right now.');
      if (!(e instanceof HttpError)) logger.error('assist failed', { ms: Date.now() - started, error: e instanceof Error ? e.name + ': ' + e.message.slice(0, 200) : 'unknown' });
      else logger.warn('assist refused', { code: err.code, ms: Date.now() - started });
      res.set('Cache-Control', 'no-store');
      res.status(STATUS[err.code]).json({ error: { code: err.code, message: err.message } });
    }
  },
);
