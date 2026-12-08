import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { serializeBigInt } from '@/lib/money';
import {
  processWebhookEvent,
  verifyRafikiWebhookSignature,
} from '@/services/webhook-service';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signatureHeader = req.headers.get('x-rafiki-webhook-signature');
    const eventTypeHeader = req.headers.get('x-rafiki-webhook-type');

    const sigCheck = verifyRafikiWebhookSignature({
      rawBody,
      signatureHeader,
    });

    let parsedPayload: Record<string, unknown>;
    try {
      parsedPayload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON webhook body' },
        { status: 400 }
      );
    }

    const externalEventId =
      typeof parsedPayload.id === 'string'
        ? parsedPayload.id
        : crypto.createHash('sha256').update(rawBody).digest('hex');

    const eventType =
      eventTypeHeader ||
      (typeof parsedPayload.type === 'string'
        ? parsedPayload.type
        : 'unknown');

    const dataObj = parsedPayload.data as Record<string, unknown> | undefined;
    const resourceId =
      typeof dataObj?.id === 'string'
        ? dataObj.id
        : typeof parsedPayload.resourceId === 'string'
        ? parsedPayload.resourceId
        : undefined;

    const result = await processWebhookEvent({
      externalEventId,
      eventType,
      resourceId,
      signatureHeader,
      signatureValid: sigCheck.valid,
      payload: parsedPayload,
    });

    if (!sigCheck.valid) {
      return NextResponse.json(
        {
          error: sigCheck.reason || 'Invalid webhook signature',
          webhookEventId: result.webhookEventId,
        },
        { status: 401 }
      );
    }

    return NextResponse.json(serializeBigInt({ received: true, ...result }), {
      status: 200,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
