import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, getRequestOrigin, requireAuth } from '@/lib/auth';
import { initiateGnapAuthorization } from '@/services/order-service';
import { SimulationScenario } from '@/services/open-payments/types';

const authSchema = z.object({
  quoteId: z.string().min(1),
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
    const body = await req.json();
    const parsed = authSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'quoteId is required' },
        { status: 400 }
      );
    }

    const appBaseUrl = getRequestOrigin(req);
    const authSession = await initiateGnapAuthorization({
      orderId: id,
      quoteId: parsed.data.quoteId,
      userId: user.id,
      appBaseUrl,
      scenario: parsed.data.scenario as SimulationScenario | undefined,
    });

    return NextResponse.json({ authorizationSession: authSession }, { status: 201 });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Authorization failed' },
      { status }
    );
  }
}
