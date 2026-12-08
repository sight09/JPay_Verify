import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req, ['STUDENT', 'ADMIN']);

    const orders = await prisma.order.findMany({
      where: user.role === 'ADMIN' ? undefined : { studentUserId: user.id },
      include: {
        vendor: {
          select: {
            id: true,
            businessName: true,
            category: true,
            campusLocation: true,
          },
        },
        paymentRequests: { orderBy: { createdAt: 'desc' }, take: 1 },
        quotes: { orderBy: { createdAt: 'desc' }, take: 1 },
        outgoingPayments: { orderBy: { createdAt: 'desc' }, take: 1 },
        incomingPayments: { orderBy: { createdAt: 'desc' }, take: 1 },
        verificationAttempts: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const openRequests = await prisma.order.findMany({
      where: {
        status: { in: ['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED'] },
        expiresAt: { gt: new Date() },
      },
      include: {
        vendor: { select: { businessName: true, campusLocation: true } },
        paymentRequests: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return NextResponse.json(
      serializeBigInt({
        student: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profile: user.studentProfile,
        },
        orders,
        openRequests,
      })
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load student dashboard' },
      { status }
    );
  }
}
