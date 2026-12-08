import { NextRequest, NextResponse } from 'next/server';
import { assertSameOrigin, clearSessionCookie, getAuthenticatedUser } from '@/lib/auth';
import { serializeBigInt } from '@/lib/money';

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const { passwordHash: _, ...safeUser } = user;
  return NextResponse.json({ user: serializeBigInt(safeUser) });
}

export async function POST(req: NextRequest) {
  await assertSameOrigin(req);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
