import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  assertSameOrigin,
  getRequestMeta,
  hashPassword,
  setSessionCookie,
  signSessionToken,
} from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { normalizePaymentPointerToUrl } from '@/services/open-payments/payment-pointer';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2).max(100),
  role: z.enum(['STUDENT', 'VENDOR']),
  // Student fields
  studentIdNumber: z.string().optional(),
  department: z.string().optional(),
  campus: z.string().optional(),
  // Vendor fields
  businessName: z.string().optional(),
  category: z.string().optional(),
  campusLocation: z.string().optional(),
  walletPointer: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const meta = await getRequestMeta(req);
    const rate = checkRateLimit(`register:${meta.ipAddress}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    if (data.role === 'STUDENT' && !data.studentIdNumber) {
      return NextResponse.json(
        { error: 'Student ID number is required for student registration' },
        { status: 400 }
      );
    }

    if (data.role === 'VENDOR' && (!data.businessName || !data.campusLocation)) {
      return NextResponse.json(
        {
          error:
            'Business name and campus location are required for vendor registration',
        },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(data.password);

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName: data.fullName.trim(),
          role: data.role,
        },
      });

      if (data.role === 'STUDENT') {
        const defaultWallet = await tx.walletAddress.findFirst({
          where: { paymentPointer: { contains: 'cloud-nine' } },
        });
        await tx.studentProfile.create({
          data: {
            userId: createdUser.id,
            studentIdNumber: data.studentIdNumber!.trim(),
            department: data.department?.trim() || 'General Studies',
            campus: data.campus?.trim() || 'Jimma University Main Campus',
            defaultWalletId: defaultWallet?.id ?? null,
          },
        });
      } else {
        const vendor = await tx.vendor.create({
          data: {
            ownerId: createdUser.id,
            businessName: data.businessName!.trim(),
            category: data.category?.trim() || 'Campus Services',
            campusLocation: data.campusLocation!.trim(),
            status: 'PENDING',
          },
        });

        if (data.walletPointer) {
          const { paymentPointer, walletAddressUrl } =
            normalizePaymentPointerToUrl(data.walletPointer);
          const host = new URL(walletAddressUrl).hostname;
          const wallet = await tx.walletAddress.upsert({
            where: { walletAddressUrl },
            update: {},
            create: {
              paymentPointer,
              walletAddressUrl,
              providerName: `${host} (Configured)`,
              assetCode: 'USD',
              assetScale: 2,
              authServerUrl: `https://${host}/auth`,
              resourceServerUrl: `https://${host}`,
              publicName: data.businessName!.trim(),
              isSimulated: true,
            },
          });
          await tx.vendorWallet.create({
            data: {
              vendorId: vendor.id,
              walletAddressId: wallet.id,
              isPrimary: true,
              isVerified: true,
            },
          });
        }
      }

      await recordAuditLog(
        {
          actorUserId: createdUser.id,
          actorRole: createdUser.role,
          action: 'USER_REGISTERED',
          entityType: 'User',
          entityId: createdUser.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { role: data.role, email },
        },
        tx
      );

      return createdUser;
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Registration failed' },
      { status: 500 }
    );
  }
}
