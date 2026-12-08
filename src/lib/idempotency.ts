import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export function hashRequestPayload(payload: unknown): string {
  const serialized =
    typeof payload === 'string' ? payload : JSON.stringify(payload ?? {});
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

export class IdempotencyConflictError extends Error {
  constructor(message = 'Idempotency key reused with different request payload') {
    super(message);
  }
}

export async function executeIdempotent<T>(
  key: string | null | undefined,
  scope: string,
  payload: unknown,
  handler: () => Promise<{ statusCode: number; body: T }>
): Promise<{ statusCode: number; body: T; replayed: boolean }> {
  if (!key || !key.trim()) {
    const fresh = await handler();
    return { ...fresh, replayed: false };
  }

  const trimmedKey = `${scope}:${key.trim()}`;
  const requestHash = hashRequestPayload(payload);

  const existing = await prisma.idempotencyRecord.findUnique({
    where: { key: trimmedKey },
  });

  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new IdempotencyConflictError();
    }
    return {
      statusCode: existing.statusCode,
      body: existing.responseBody as T,
      replayed: true,
    };
  }

  const result = await handler();

  try {
    await prisma.idempotencyRecord.create({
      data: {
        key: trimmedKey,
        scope,
        requestHash,
        statusCode: result.statusCode,
        responseBody: result.body as Prisma.InputJsonValue,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  } catch (err) {
    // Handle concurrent race on identical idempotency key
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      const raced = await prisma.idempotencyRecord.findUnique({
        where: { key: trimmedKey },
      });
      if (raced) {
        if (raced.requestHash !== requestHash) {
          throw new IdempotencyConflictError();
        }
        return {
          statusCode: raced.statusCode,
          body: raced.responseBody as T,
          replayed: true,
        };
      }
    }
    throw err;
  }

  return { ...result, replayed: false };
}
