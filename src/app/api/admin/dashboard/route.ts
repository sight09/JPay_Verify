import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { getActivePaymentMode, getPaymentAdapter } from '@/services/open-payments/provider';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req, ['ADMIN']);

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('q')?.trim() || '';
    const statusFilter = searchParams.get('status') || '';

    const [
      users,
      vendors,
      orders,
      verificationAttempts,
      verificationLogs,
      auditLogs,
      webhookEvents,
      idempotencyRecords,
      sysConfig,
    ] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
          studentProfile: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.vendor.findMany({
        include: {
          owner: { select: { email: true, fullName: true } },
          wallets: { include: { walletAddress: true } },
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.findMany({
        where: {
          ...(statusFilter ? { status: statusFilter as never } : {}),
          ...(search
            ? {
                OR: [
                  { orderReference: { contains: search, mode: 'insensitive' } },
                  { title: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        include: {
          vendor: { select: { businessName: true, campusLocation: true } },
          studentUser: { select: { fullName: true, email: true } },
          verificationAttempts: { orderBy: { createdAt: 'desc' }, take: 2 },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.verificationAttempt.findMany({
        include: {
          order: { select: { orderReference: true, status: true } },
          vendor: { select: { businessName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 60,
      }),
      prisma.verificationLog.findMany({
        include: {
          order: { select: { orderReference: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 80,
      }),
      prisma.auditLog.findMany({
        include: {
          actorUser: { select: { email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 80,
      }),
      prisma.webhookEvent.findMany({
        orderBy: { receivedAt: 'desc' },
        take: 40,
      }),
      prisma.idempotencyRecord.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.systemConfig.findUnique({ where: { id: 'default' } }),
    ]);

    const activeMode = await getActivePaymentMode();
    const [simHealth, realHealth] = await Promise.all([
      getPaymentAdapter('SIMULATION').checkHealth(),
      getPaymentAdapter('REAL_TEST_INTEGRATION').checkHealth(),
    ]);

    const suspiciousAttempts = verificationAttempts.filter(
      (a) => a.outcome !== 'CONFIRMED'
    );
    const suspiciousAuditEvents = auditLogs.filter(
      (l) =>
        l.action.includes('BLOCKED') ||
        l.action.includes('FAILED') ||
        l.action.includes('REJECTED')
    );

    return NextResponse.json(
      serializeBigInt({
        users,
        vendors,
        orders,
        verificationAttempts,
        verificationLogs,
        auditLogs,
        webhookEvents,
        idempotencyRecords,
        suspiciousActivity: {
          failedVerifications: suspiciousAttempts,
          securityAlerts: suspiciousAuditEvents,
        },
        systemConfig: sysConfig,
        health: {
          activeMode,
          simulation: simHealth,
          realTestIntegration: realHealth,
        },
      })
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin dashboard failed' },
      { status }
    );
  }
}
