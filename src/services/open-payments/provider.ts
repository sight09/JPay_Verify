import { PaymentMode } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { RealOpenPaymentsAdapter } from './real-adapter';
import { SimulationOpenPaymentsAdapter } from './simulation-adapter';
import { PaymentProviderAdapter } from './types';

const simAdapter = new SimulationOpenPaymentsAdapter();
const realAdapter = new RealOpenPaymentsAdapter();

export function getPaymentAdapter(mode: PaymentMode): PaymentProviderAdapter {
  return mode === 'REAL_TEST_INTEGRATION' ? realAdapter : simAdapter;
}

export async function getActivePaymentMode(): Promise<PaymentMode> {
  try {
    const config = await prisma.systemConfig.findUnique({
      where: { id: 'default' },
    });
    if (config) return config.activePaymentMode;
  } catch {
    // Fallback to env if DB config not initialized yet
  }
  return process.env.PAYMENT_MODE === 'REAL_TEST_INTEGRATION'
    ? 'REAL_TEST_INTEGRATION'
    : 'SIMULATION';
}
