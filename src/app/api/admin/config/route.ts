import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, getRequestMeta, requireAuth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { prisma } from '@/lib/prisma';
import { getPaymentAdapter } from '@/services/open-payments/provider';

const configSchema = z.object({
  activePaymentMode: z.enum(['SIMULATION', 'REAL_TEST_INTEGRATION']).optional(),
  etbToUsdRateMilli: z.number().int().min(1).max(1000).optional(),
  defaultExpiryMins: z.number().int().min(1).max(1440).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const admin = await requireAuth(req, ['ADMIN']);
    const meta = await getRequestMeta(req);
    const body = await req.json();
    const parsed = configSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid config' }, { status: 400 });
    }

    if (parsed.data.activePaymentMode === 'REAL_TEST_INTEGRATION') {
      const realHealth = await getPaymentAdapter('REAL_TEST_INTEGRATION').checkHealth();
      if (!realHealth.reachable) {
        return NextResponse.json(
          {
            error: `Cannot activate REAL_TEST_INTEGRATION: ${realHealth.details}`,
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.systemConfig.upsert({
      where: { id: 'default' },
      update: parsed.data,
      create: {
        id: 'default',
        activePaymentMode: parsed.data.activePaymentMode ?? 'SIMULATION',
        etbToUsdRateMilli: parsed.data.etbToUsdRateMilli ?? 8,
        defaultExpiryMins: parsed.data.defaultExpiryMins ?? 15,
      },
    });

    await recordAuditLog({
      actorUserId: admin.id,
      actorRole: admin.role,
      action: 'SYSTEM_CONFIG_UPDATED',
      entityType: 'SystemConfig',
      entityId: 'default',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: parsed.data,
    });

    return NextResponse.json({ systemConfig: updated });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Config update failed' },
      { status }
    );
  }
}
