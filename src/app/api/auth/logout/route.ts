import { NextRequest, NextResponse } from 'next/server';
import { assertSameOrigin, clearSessionCookie } from '@/lib/auth';

export async function POST(req: NextRequest) {
  await assertSameOrigin(req);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
