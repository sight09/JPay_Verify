import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, requireAuth } from '@/lib/auth';
import { executeIdempotent, IdempotencyConflictError } from '@/lib/idempotency';
import { checkRateLimit } from '@/lib/rate-limit';
import { finalizeGnapAndSubmitOutgoing } from '@/services/order-service';
import { SimulationScenario } from '@/services/open-payments/types';

const submitSchema = z.object({
  authSessionId: z.string().min(1),
  interactRef: z.string().default('sim_interact_ok'),
  decision: z.enum(['APPROVE', 'DECLINE']).default('APPROVE'),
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
    const rate = checkRateLimit(`submit-pay:${user.id}`, 40, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many payment submission requests' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid submission payload', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const idempotencyKey =
      req.headers.get('idempotency-key') ||
      `submit_${id}_${parsed.data.authSessionId}`;

    const result = await executeIdempotent(
      idempotencyKey,
      `submit-payment:${user.id}`,
      parsed.data,
      async () => {
        const res = await finalizeGnapAndSubmitOutgoing({
          orderId: id,
          authSessionId: parsed.data.authSessionId,
          interactRef: parsed.data.interactRef,
          decision: parsed.data.decision,
          idempotencyKey,
          scenario: parsed.data.scenario as SimulationScenario | undefined,
          actorUserId: user.id,
          actorRole: user.role,
        });
        return { statusCode: 200, body: res };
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
      { error: err instanceof Error ? err.message : 'Payment submission failed' },
      { status }
    );
  }
}
