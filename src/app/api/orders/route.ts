import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, getRequestMeta, getRequestOrigin, requireAuth } from '@/lib/auth';
import { executeIdempotent, IdempotencyConflictError } from '@/lib/idempotency';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { createVendorOrder } from '@/services/order-service';

const createOrderSchema = z.object({
  vendorId: z.string().optional(),
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  amountDecimal: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Valid decimal amount required'),
  displayCurrency: z.string().default('ETB'),
  expiryMinutes: z.number().int().min(1).max(1440).optional(),
  paymentMode: z.enum(['SIMULATION', 'REAL_TEST_INTEGRATION']).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const where: Record<string, unknown> = {};
    if (status) {
      where.status = status;
    }

    if (user.role === 'STUDENT') {
      where.studentUserId = user.id;
    } else if (user.role === 'VENDOR') {
      const vendorIds = user.vendors.map((v) => v.id);
      where.vendorId = { in: vendorIds };
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        vendor: { select: { id: true, businessName: true, campusLocation: true } },
        paymentRequests: { orderBy: { createdAt: 'desc' }, take: 1 },
        incomingPayments: { orderBy: { createdAt: 'desc' }, take: 1 },
        verificationAttempts: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({ orders: serializeBigInt(orders) });
  } catch (err) {
    const status = (err as { status?: number })?.status || 500;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to list orders' },
      { status }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req, ['VENDOR', 'ADMIN']);
    const meta = await getRequestMeta(req);
    const rate = checkRateLimit(`create-order:${user.id}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded for order creation' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid order payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const vendorId =
      user.role === 'VENDOR'
        ? user.vendors[0]?.id
        : parsed.data.vendorId ?? user.vendors[0]?.id;

    if (!vendorId) {
      return NextResponse.json(
        { error: 'No vendor profile associated with this account' },
        { status: 400 }
      );
    }

    if (
      user.role === 'VENDOR' &&
      !user.vendors.some((v) => v.id === vendorId)
    ) {
      return NextResponse.json(
        { error: 'Forbidden: cannot create orders for another vendor' },
        { status: 403 }
      );
    }

    const idempotencyKey = req.headers.get('idempotency-key');
    const appBaseUrl = getRequestOrigin(req);

    const result = await executeIdempotent(
      idempotencyKey,
      `create-order:${user.id}`,
      parsed.data,
      async () => {
        const created = await createVendorOrder({
          vendorId,
          actorUserId: user.id,
          actorRole: user.role,
          title: parsed.data.title,
          description: parsed.data.description,
          amountDecimal: parsed.data.amountDecimal,
          displayCurrency: parsed.data.displayCurrency,
          expiryMinutes: parsed.data.expiryMinutes,
          paymentMode: parsed.data.paymentMode,
          appBaseUrl,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return { statusCode: 201, body: created };
      }
    );

    return NextResponse.json(result.body, {
      status: result.statusCode,
      headers: result.replayed ? { 'X-Idempotent-Replay': 'true' } : undefined,
    });
  } catch (err) {
    if (err instanceof IdempotencyConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Order creation failed' },
      { status }
    );
  }
}
