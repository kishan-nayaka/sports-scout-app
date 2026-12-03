import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  getHydratedUserById,
  getOrCreateFirebaseUser,
  getSeedUserByUid,
  type HydratedUser,
} from '../db/repository.ts';

const DEMO_SIGNING_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export const ALLOWED_DEMO_UIDS = [
  'seed-guardian-rajesh',
  'seed-athlete-ananya',
  'seed-scout-vikram',
  'seed-scout-meera',
  'seed-admin-priya',
] as const;

export type DemoPersonaUid = (typeof ALLOWED_DEMO_UIDS)[number];

export interface AuthRequest extends Request {
  currentUser?: HydratedUser | null;
  authMode?: 'firebase' | 'demo' | 'anonymous';
}

export function createSignedDemoToken(uid: DemoPersonaUid): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, iat: Date.now(), exp: Date.now() + 1000 * 60 * 60 * 12 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `demo.${payload}.${sig}`;
}

export function verifySignedDemoToken(token: string): DemoPersonaUid | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'demo') return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    if (!(ALLOWED_DEMO_UIDS as readonly string[]).includes(parsed.uid)) {
      return null;
    }
    return parsed.uid as DemoPersonaUid;
  } catch {
    return null;
  }
}

async function resolveBearerUser(
  authHeader: string | undefined
): Promise<{ user: HydratedUser | null; mode: 'firebase' | 'demo' | 'anonymous' }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { user: null, mode: 'anonymous' };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return { user: null, mode: 'anonymous' };
  }

  if (token.startsWith('demo.')) {
    const demoUid = verifySignedDemoToken(token);
    if (!demoUid) {
      throw new Error('INVALID_TOKEN');
    }
    const seedUser = await getSeedUserByUid(demoUid);
    if (!seedUser) {
      throw new Error('INVALID_TOKEN');
    }
    return { user: seedUser, mode: 'demo' };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const dbUser = await getOrCreateFirebaseUser(
      decoded.uid,
      decoded.email ?? `${decoded.uid}@users.drona.in`,
      decoded.name
    );
    const hydrated = await getHydratedUserById(dbUser.id);
    return { user: hydrated, mode: 'firebase' };
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    throw new Error('INVALID_TOKEN');
  }
}

export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { user, mode } = await resolveBearerUser(req.headers.authorization);
    req.currentUser = user;
    req.authMode = mode;
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
  }
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { user, mode } = await resolveBearerUser(req.headers.authorization);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized: Sign in required.' });
    }
    req.currentUser = user;
    req.authMode = mode;
    next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
  }
};
