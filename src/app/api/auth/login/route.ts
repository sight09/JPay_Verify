import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  getRequestMeta,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const meta = await getRequestMeta(req);
    const rate = checkRateLimit(`login:${meta.ipAddress}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait before retrying.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid email or password format' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        studentProfile: true,
        vendors: true,
      },
    });

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      await recordAuditLog({
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: email,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: 'Account has been deactivated' },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });
    await setSessionCookie(token);

    await recordAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        studentProfile: user.studentProfile,
        vendors: user.vendors,
      },
    });
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Login failed' },
      { status }
    );
  }
}
