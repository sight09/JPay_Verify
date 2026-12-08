import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, requireAuth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { getActivePaymentMode, getPaymentAdapter } from '@/services/open-payments/provider';

const walletSchema = z.object({
  paymentPointer: z.string().min(3),
});

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req, ['VENDOR', 'ADMIN']);
    const body = await req.json();
    const parsed = walletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid payment pointer or wallet URL required' },
        { status: 400 }
      );
    }

    const vendor = await prisma.vendor.findFirst({
      where: { ownerId: user.id },
    });
    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    const mode = await getActivePaymentMode();
    const adapter = getPaymentAdapter(mode);
    const discovered = await adapter.discoverWalletAddress(
      parsed.data.paymentPointer
    );

    const result = await prisma.$transaction(async (tx) => {
      const walletAddress = await tx.walletAddress.upsert({
        where: { walletAddressUrl: discovered.id },
        update: {
          paymentPointer: discovered.paymentPointer,
          assetCode: discovered.assetCode,
          assetScale: discovered.assetScale,
          authServerUrl: discovered.authServer,
          resourceServerUrl: discovered.resourceServer,
          publicName: discovered.publicName ?? vendor.businessName,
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
          publicName: discovered.publicName ?? vendor.businessName,
          isSimulated: discovered.isSimulated,
        },
      });

      await tx.vendorWallet.updateMany({
        where: { vendorId: vendor.id },
        data: { isPrimary: false },
      });

      const link = await tx.vendorWallet.upsert({
        where: {
          vendorId_walletAddressId: {
            vendorId: vendor.id,
            walletAddressId: walletAddress.id,
          },
        },
        update: { isPrimary: true, isVerified: true },
        create: {
          vendorId: vendor.id,
          walletAddressId: walletAddress.id,
          isPrimary: true,
          isVerified: true,
        },
        include: { walletAddress: true },
      });

      await recordAuditLog(
        {
          actorUserId: user.id,
          actorRole: user.role,
          action: 'VENDOR_WALLET_CONFIGURED',
          entityType: 'Vendor',
          entityId: vendor.id,
          metadata: { walletAddressUrl: walletAddress.walletAddressUrl },
        },
        tx
      );

      return link;
    });

    return NextResponse.json({ vendorWallet: serializeBigInt(result) });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Wallet update failed' },
      { status }
    );
  }
}
