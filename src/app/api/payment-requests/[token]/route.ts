import { NextResponse } from 'next/server';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const paymentRequest = await prisma.paymentRequest.findUnique({
    where: { token },
    include: {
      order: {
        include: {
          vendor: {
            select: {
              id: true,
              businessName: true,
              category: true,
              campusLocation: true,
              status: true,
              settlementLabel: true,
              wallets: {
                where: { isPrimary: true },
                include: { walletAddress: true },
              },
            },
          },
          incomingPayments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              openPaymentsResourceId: true,
              incomingAmountMinor: true,
              receivedAmountMinor: true,
              assetCode: true,
              assetScale: true,
              completed: true,
            },
          },
          quotes: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { senderWallet: true },
          },
          authorizationSessions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          outgoingPayments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          verificationAttempts: {
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
          verificationLogs: {
            orderBy: { createdAt: 'asc' },
          },
        },
      },
    },
  });

  if (!paymentRequest) {
    return NextResponse.json(
      { error: 'Payment request not found' },
      { status: 404 }
    );
  }

  // Increment scan count non-blockingly
  await prisma.paymentRequest.update({
    where: { id: paymentRequest.id },
    data: { scanCount: { increment: 1 } },
  });

  // Auto-mark expired if past deadline and not terminal
  if (
    paymentRequest.order.expiresAt.getTime() <= Date.now() &&
    paymentRequest.order.status !== 'PAID' &&
    paymentRequest.order.status !== 'EXPIRED'
  ) {
    await prisma.order.update({
      where: { id: paymentRequest.order.id },
      data: { status: 'EXPIRED' },
    });
    paymentRequest.order.status = 'EXPIRED';
  }

  return NextResponse.json({
    paymentRequest: serializeBigInt(paymentRequest),
  });
}
