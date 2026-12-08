import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, requireAuth } from '@/lib/auth';
import { createOrderQuote } from '@/services/order-service';
import { SimulationScenario } from '@/services/open-payments/types';

const quoteSchema = z.object({
  senderWalletId: z.string().optional(),
  senderPaymentPointer: z.string().optional(),
  scenario: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req, ['STUDENT', 'ADMIN']);
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid quote request' }, { status: 400 });
    }

    const quote = await createOrderQuote({
      orderId: id,
      studentUserId: user.id,
      senderWalletId: parsed.data.senderWalletId,
      senderPaymentPointer: parsed.data.senderPaymentPointer,
      scenario: parsed.data.scenario as SimulationScenario | undefined,
    });

    return NextResponse.json({ quote }, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Quote creation failed' },
      { status }
    );
  }
}
