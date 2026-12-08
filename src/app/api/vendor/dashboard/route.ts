import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req, ['VENDOR', 'ADMIN']);

    const vendor = await prisma.vendor.findFirst({
      where: user.role === 'ADMIN' ? undefined : { ownerId: user.id },
      include: {
        wallets: { include: { walletAddress: true } },
        products: { where: { isActive: true }, orderBy: { createdAt: 'asc' } },
      },
    });

    if (!vendor) {
      return NextResponse.json({ error: 'Vendor profile not found' }, { status: 404 });
    }

    const orders = await prisma.order.findMany({
      where: { vendorId: vendor.id },
      include: {
        studentUser: {
          select: {
            fullName: true,
            email: true,
            studentProfile: { select: { studentIdNumber: true } },
          },
        },
        paymentRequests: { orderBy: { createdAt: 'desc' }, take: 1 },
        incomingPayments: { orderBy: { createdAt: 'desc' }, take: 1 },
        verificationAttempts: { orderBy: { createdAt: 'desc' }, take: 3 },
        verificationLogs: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // Compute real database-derived metrics using BigInt (zero floating point)
    let verifiedEtbMinor = 0n;
    let verifiedSettlementMinor = 0n;
    let paidCount = 0;
    let pendingCount = 0;
    let alertCount = 0;

    for (const o of orders) {
      if (o.status === 'PAID') {
        verifiedEtbMinor += o.displayAmountMinor;
        verifiedSettlementMinor += o.settlementAmountMinor;
        paidCount += 1;
      } else if (
        o.status === 'AWAITING_PAYMENT' ||
        o.status === 'PAYMENT_PENDING' ||
        o.status === 'AUTHORIZATION_REQUIRED' ||
        o.status === 'AUTHORIZED' ||
        o.status === 'PROCESSING'
      ) {
        pendingCount += 1;
      } else if (
        o.status === 'NOT_CONFIRMED' ||
        o.status === 'PARTIAL' ||
        o.status === 'FAILED' ||
        o.status === 'DECLINED'
      ) {
        alertCount += 1;
      }
    }

    const sysConfig = await prisma.systemConfig.findUnique({
      where: { id: 'default' },
    });

    return NextResponse.json(
      serializeBigInt({
        vendor,
        orders,
        activePaymentMode: sysConfig?.activePaymentMode ?? 'SIMULATION',
        metrics: {
          totalOrders: orders.length,
          paidCount,
          pendingCount,
          alertCount,
          verifiedEtbMinor: verifiedEtbMinor.toString(),
          verifiedSettlementMinor: verifiedSettlementMinor.toString(),
          settlementAssetCode:
            vendor.wallets[0]?.walletAddress.assetCode ?? 'USD',
        },
      })
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load vendor dashboard' },
      { status }
    );
  }
}
