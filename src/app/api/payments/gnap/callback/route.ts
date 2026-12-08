import { NextRequest, NextResponse } from 'next/server';
import { getRequestOrigin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const orderId = searchParams.get('orderId');
  const nonce = searchParams.get('nonce');
  const interactRef = searchParams.get('interact_ref') || 'approved';
  const result = searchParams.get('result') || 'APPROVE';
  const origin = getRequestOrigin(req);

  if (!orderId || !nonce) {
    return NextResponse.redirect(new URL('/student', origin));
  }

  const session = await prisma.authorizationSession.findUnique({
    where: { nonce },
    include: {
      order: {
        include: {
          paymentRequests: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      },
    },
  });

  const token = session?.order.paymentRequests[0]?.token;
  if (!token || !session) {
    return NextResponse.redirect(new URL('/student', origin));
  }

  const target = new URL(`/pay/${token}`, origin);
  target.searchParams.set('authSessionId', session.id);
  target.searchParams.set('interact_ref', interactRef);
  target.searchParams.set('decision', result === 'DECLINE' ? 'DECLINE' : 'APPROVE');
  return NextResponse.redirect(target);
}
