import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, requireAuth } from '@/lib/auth';
import { parseDecimalToMinor, serializeBigInt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

const productSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(300).optional(),
  priceDecimal: z.string().regex(/^\d+(\.\d{1,2})?$/),
});

export async function POST(req: NextRequest) {
  try {
    await assertSameOrigin(req);
    const user = await requireAuth(req, ['VENDOR', 'ADMIN']);
    const vendor = await prisma.vendor.findFirst({
      where: { ownerId: user.id },
    });
    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid product data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const priceMinor = parseDecimalToMinor(parsed.data.priceDecimal, 2);
    const product = await prisma.vendorProduct.create({
      data: {
        vendorId: vendor.id,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        priceMinor,
        assetCode: 'ETB',
        assetScale: 2,
      },
    });

    return NextResponse.json(
      { product: serializeBigInt(product) },
      { status: 201 }
    );
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create product' },
      { status }
    );
  }
}
