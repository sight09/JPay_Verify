import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { assertSameOrigin, getRequestMeta, requireAuth } from '@/lib/auth';
import { recordAuditLog } from '@/lib/audit';
import { prisma } from '@/lib/prisma';

const approveSchema = z.object({
  status: z.enum(['APPROVED', 'SUSPENDED', 'PENDING']),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await assertSameOrigin(req);
    const admin = await requireAuth(req, ['ADMIN']);
    const { id } = await context.params;
    const meta = await getRequestMeta(req);
    const body = await req.json();
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const vendor = await prisma.vendor.findUnique({ where: { id } });
    if (!vendor) {
      return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
    }

    const updated = await prisma.vendor.update({
      where: { id },
      data: { status: parsed.data.status },
    });

    await recordAuditLog({
      actorUserId: admin.id,
      actorRole: admin.role,
      action: `VENDOR_STATUS_${parsed.data.status}`,
      entityType: 'Vendor',
      entityId: id,
      previousState: vendor.status,
      newState: parsed.data.status,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({ vendor: updated });
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Approval update failed' },
      { status }
    );
  }
}
