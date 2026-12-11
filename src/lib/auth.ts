import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { prisma } from './prisma';
import { UserRole } from '@prisma/client';

const SESSION_COOKIE_NAME = 'jimmapay_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionSecretKey(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    'dev-fallback-secret-replace-before-production-deployment-jimmapay';
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  sub: string;
  email: string;
  fullName: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(
  payload: Omit<SessionPayload, 'iat' | 'exp'>
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSessionSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey());
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.role !== 'string'
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      fullName: String(payload.fullName ?? ''),
      role: payload.role as UserRole,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  const appUrl =
    process.env.APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');
  const isHttps = appUrl.startsWith('https://');
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && isHttps,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(
  req?: NextRequest
): Promise<SessionPayload | null> {
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      const authHeader = req.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.slice(7).trim();
      }
    }
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getAuthenticatedUser(req?: NextRequest) {
  const session = await getSession(req);
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: {
      studentProfile: {
        include: { defaultWallet: true },
      },
      vendors: {
        include: {
          wallets: { include: { walletAddress: true } },
        },
      },
    },
  });
  if (!user || !user.isActive) return null;
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireAuth(
  req?: NextRequest,
  allowedRoles?: UserRole[]
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    throw new AuthError('Authentication required', 401);
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AuthError(
      `Forbidden: requires role ${allowedRoles.join(' or ')}`,
      403
    );
  }
  return user;
}

/**
 * CSRF / Origin check for state-changing requests.
 */
export async function assertSameOrigin(req: NextRequest): Promise<void> {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return;
  }
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin) {
    // Allow non-browser API clients (curl, vitest, server-to-server) when Origin is omitted
    return;
  }
  try {
    const originHost = new URL(origin).host;
    if (host && originHost !== host) {
      throw new AuthError('Cross-origin request blocked (CSRF protection)', 403);
    }
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError('Invalid Origin header', 403);
  }
}

export function getRequestOrigin(req: NextRequest): string {
  const host =
    req.headers.get('x-forwarded-host') ||
    req.headers.get('host') ||
    req.nextUrl.host;
  const proto =
    req.headers.get('x-forwarded-proto') ||
    req.nextUrl.protocol.replace(':', '') ||
    'http';
  return `${proto}://${host}`;
}

export async function getRequestMeta(req?: NextRequest) {
  if (req) {
    return {
      ipAddress:
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        '127.0.0.1',
      userAgent: req.headers.get('user-agent') || 'unknown',
    };
  }
  const hdrs = await headers();
  return {
    ipAddress:
      hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      hdrs.get('x-real-ip') ||
      '127.0.0.1',
    userAgent: hdrs.get('user-agent') || 'unknown',
  };
}
