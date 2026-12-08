import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, requireAuth } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { getActivePaymentMode, getPaymentAdapter } from '@/services/open-payments/provider';

const discoverSchema = z.object({
  paymentPointer: z.string().min(3),
  mode: z.enum(['SIMULATION', 'REAL_TEST_INTEGRATION']).optional(),
});

export async function GET() {
  const wallets = await prisma.walletAddress.findMany({
    orderBy: { createdAt: 'asc' },
  });
  return NextResponse.json({ wallets: serializeBigInt(wallets) });
}

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    await requireAuth(req);
    const body = await req.json();
    const parsed = discoverSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid payment pointer', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const mode = parsed.data.mode ?? (await getActivePaymentMode());
    const adapter = getPaymentAdapter(mode);
    const discovered = await adapter.discoverWalletAddress(
      parsed.data.paymentPointer
    );

    const saved = await prisma.walletAddress.upsert({
      where: { walletAddressUrl: discovered.id },
      update: {
        paymentPointer: discovered.paymentPointer,
        assetCode: discovered.assetCode,
        assetScale: discovered.assetScale,
        authServerUrl: discovered.authServer,
        resourceServerUrl: discovered.resourceServer,
        publicName: discovered.publicName ?? null,
        lastDiscoveredAt: new Date(),
      },
      create: {
        paymentPointer: discovered.paymentPointer,
        walletAddressUrl: discovered.id,
        providerName: discovered.providerName,
        assetCode: discovered.assetCode,
        assetScale: discovered.assetScale,
        authServerUrl: discovered.authServer,
        resourceServerUrl: discovered.resourceServer,
        publicName: discovered.publicName ?? null,
        isSimulated: discovered.isSimulated,
      },
    });

    return NextResponse.json({
      discovered,
      wallet: serializeBigInt(saved),
    });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Discovery failed' },
      { status }
    );
  }
}
