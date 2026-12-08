import { NextRequest, NextResponse } from 'next/server';
import { assertSameOrigin, getRequestMeta, requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { SimulationScenario } from '@/services/open-payments/types';
import { verifyOrderPayment } from '@/services/verification-engine';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req);
    const { id } = await context.params;
    const meta = await getRequestMeta(req);

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (
      user.role === 'VENDOR' &&
      !user.vendors.some((v) => v.id === order.vendorId)
    ) {
      return NextResponse.json(
        { error: 'Forbidden: vendor mismatch' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const scenario = body?.scenario as SimulationScenario | undefined;

    const result = await verifyOrderPayment({
      orderId: id,
      triggerSource: 'MANUAL',
      actorUserId: user.id,
      actorRole: user.role,
      scenario,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({ verification: result });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification failed' },
      { status }
    );
  }
}
