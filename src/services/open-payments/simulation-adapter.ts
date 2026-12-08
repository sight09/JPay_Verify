import crypto from 'node:crypto';
import { PaymentMode } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { normalizePaymentPointerToUrl } from './payment-pointer';
import {
  DiscoveredWalletAddress,
  OpenPaymentsAmount,
  PaymentProviderAdapter,
  ProviderGrantResponse,
  ProviderIncomingPayment,
  ProviderOutgoingPayment,
  ProviderQuote,
  SimulationScenario,
} from './types';

/**
 * Clearly separated Simulation Adapter for Open Payments & Interledger.
 * Used when PAYMENT_MODE=SIMULATION or when local Rafiki Docker infrastructure
 * is unavailable. Every resource returned is explicitly flagged `simulated: true`
 * and never masquerades as real Interledger settlement.
 */
export class SimulationOpenPaymentsAdapter implements PaymentProviderAdapter {
  readonly mode: PaymentMode = 'SIMULATION';

  async discoverWalletAddress(
    pointerOrUrl: string
  ): Promise<DiscoveredWalletAddress> {
    const { paymentPointer, walletAddressUrl } =
      normalizePaymentPointerToUrl(pointerOrUrl);

    const existing = await prisma.walletAddress.findFirst({
      where: {
        OR: [{ walletAddressUrl }, { paymentPointer }],
      },
    });

    if (existing) {
      return {
        id: existing.walletAddressUrl,
        paymentPointer: existing.paymentPointer,
        publicName: existing.publicName ?? undefined,
        assetCode: existing.assetCode,
        assetScale: existing.assetScale,
        authServer: existing.authServerUrl,
        resourceServer: existing.resourceServerUrl,
        providerName: existing.providerName,
        isSimulated: true,
      };
    }

    const host = new URL(walletAddressUrl).hostname;
    const baseUrl = `https://${host}`;
    return {
      id: walletAddressUrl,
      paymentPointer,
      publicName: `Simulated Wallet (${host})`,
      assetCode: 'USD',
      assetScale: 2,
      authServer: `${baseUrl}/auth`,
      resourceServer: baseUrl,
      providerName: `${host} (Simulated)`,
      isSimulated: true,
    };
  }

  async createIncomingPayment(params: {
    receiverWallet: DiscoveredWalletAddress;
    amount: OpenPaymentsAmount;
    expiresAt: Date;
    externalRef: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderIncomingPayment> {
    const resourceId = `${params.receiverWallet.resourceServer}/incoming-payments/sim_${crypto.randomUUID()}`;
    const accessToken = `sim_inc_tok_${crypto.randomBytes(16).toString('hex')}`;

    const raw = {
      id: resourceId,
      walletAddress: params.receiverWallet.id,
      completed: false,
      incomingAmount: params.amount,
      receivedAmount: {
        value: '0',
        assetCode: params.amount.assetCode,
        assetScale: params.amount.assetScale,
      },
      expiresAt: params.expiresAt.toISOString(),
      metadata: {
        externalRef: params.externalRef,
        simulated: true,
      },
    };

    return {
      id: resourceId,
      walletAddress: params.receiverWallet.id,
      completed: false,
      incomingAmount: params.amount,
      receivedAmount: raw.receivedAmount,
      expiresAt: params.expiresAt.toISOString(),
      metadata: raw.metadata,
      accessToken,
      raw,
    };
  }

  async getIncomingPayment(params: {
    incomingPaymentId: string;
    accessToken?: string | null;
    scenario?: SimulationScenario;
  }): Promise<ProviderIncomingPayment> {
    if (params.scenario === 'NETWORK_INTERRUPTION') {
      throw new Error(
        'SIMULATED_NETWORK_INTERRUPTION: Resource server timed out while querying incoming payment'
      );
    }

    const stored = await prisma.incomingPayment.findUnique({
      where: { openPaymentsResourceId: params.incomingPaymentId },
      include: { walletAddress: true },
    });

    if (!stored) {
      throw new Error(
        `Simulated incoming payment not found: ${params.incomingPaymentId}`
      );
    }

    return {
      id: stored.openPaymentsResourceId,
      walletAddress: stored.walletAddress.walletAddressUrl,
      completed: stored.completed,
      incomingAmount: {
        value: stored.incomingAmountMinor.toString(),
        assetCode: stored.assetCode,
        assetScale: stored.assetScale,
      },
      receivedAmount: {
        value: stored.receivedAmountMinor.toString(),
        assetCode: stored.assetCode,
        assetScale: stored.assetScale,
      },
      expiresAt: stored.expiresAt?.toISOString(),
      metadata: {
        externalRef: stored.externalRef,
        simulated: true,
      },
      raw: (stored.rawResource as Record<string, unknown>) ?? {},
    };
  }

  async createQuote(params: {
    senderWallet: DiscoveredWalletAddress;
    incomingPaymentId: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderQuote> {
    const incoming = await prisma.incomingPayment.findUnique({
      where: { openPaymentsResourceId: params.incomingPaymentId },
    });

    if (!incoming) {
      throw new Error(
        `Cannot create quote: incoming payment ${params.incomingPaymentId} not found`
      );
    }

    const receiveMinor = incoming.incomingAmountMinor;
    // Simulated 1% ILP connector fee (integer BigInt arithmetic)
    const feeMinor = (receiveMinor * 10n + 999n) / 1000n;
    const debitMinor = receiveMinor + feeMinor;

    const expiresAt =
      params.scenario === 'EXPIRED_QUOTE'
        ? new Date(Date.now() - 60_000)
        : new Date(Date.now() + 5 * 60_000);

    const quoteId = `${params.senderWallet.resourceServer}/quotes/sim_${crypto.randomUUID()}`;
    const debitAmount: OpenPaymentsAmount = {
      value: debitMinor.toString(),
      assetCode: params.senderWallet.assetCode,
      assetScale: params.senderWallet.assetScale,
    };
    const receiveAmount: OpenPaymentsAmount = {
      value: receiveMinor.toString(),
      assetCode: incoming.assetCode,
      assetScale: incoming.assetScale,
    };

    const raw = {
      id: quoteId,
      walletAddress: params.senderWallet.id,
      receiver: params.incomingPaymentId,
      debitAmount,
      receiveAmount,
      expiresAt: expiresAt.toISOString(),
      method: 'ilp',
      simulated: true,
      note: 'Simulated quote with illustrative 1% connector fee',
    };

    return {
      id: quoteId,
      walletAddress: params.senderWallet.id,
      receiver: params.incomingPaymentId,
      debitAmount,
      receiveAmount,
      expiresAt: expiresAt.toISOString(),
      feeAmountMinor: feeMinor.toString(),
      exchangeRateDisplay:
        params.senderWallet.assetCode === incoming.assetCode
          ? `1 ${params.senderWallet.assetCode} = 1 ${incoming.assetCode}`
          : 'Simulated test-net rate',
      raw,
    };
  }

  async requestOutgoingPaymentGrant(params: {
    senderWallet: DiscoveredWalletAddress;
    debitAmount: OpenPaymentsAmount;
    receiveAmount: OpenPaymentsAmount;
    redirectCallbackUrl: string;
    nonce: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderGrantResponse> {
    let appBase = process.env.APP_URL || 'http://localhost:3000';
    try {
      appBase = new URL(params.redirectCallbackUrl).origin;
    } catch {
      // keep fallback
    }
    const continueUri = `${appBase}/api/payments/gnap/continue`;
    const continueAccessToken = `sim_cont_${crypto.randomBytes(16).toString('hex')}`;
    const interactRedirectUri = `${appBase}/wallet-consent?nonce=${encodeURIComponent(
      params.nonce
    )}&wallet=${encodeURIComponent(params.senderWallet.paymentPointer)}&amount=${encodeURIComponent(
      params.debitAmount.value
    )}&asset=${encodeURIComponent(params.debitAmount.assetCode)}&scale=${
      params.debitAmount.assetScale
    }&callback=${encodeURIComponent(params.redirectCallbackUrl)}&scenario=${encodeURIComponent(
      params.scenario ?? 'SUCCESS'
    )}`;

    return {
      status: 'PENDING_INTERACTION',
      interactRedirectUri,
      continueUri,
      continueAccessToken,
      raw: {
        interact: { redirect: interactRedirectUri, finish: params.nonce },
        continue: { uri: continueUri, wait: 1 },
        simulated: true,
      },
    };
  }

  async continueGrant(params: {
    continueUri: string;
    continueAccessToken: string;
    interactRef: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderGrantResponse> {
    if (params.scenario === 'DECLINED' || params.interactRef === 'DECLINED') {
      return {
        status: 'DENIED',
        raw: { error: 'access_denied', simulated: true },
      };
    }

    return {
      status: 'GRANTED',
      accessToken: `sim_out_tok_${crypto.randomBytes(20).toString('hex')}`,
      expiresInSeconds: 600,
      raw: {
        access_token: {
          access: [{ type: 'outgoing-payment', actions: ['create', 'read'] }],
          expires_in: 600,
        },
        simulated: true,
      },
    };
  }

  async createOutgoingPayment(params: {
    senderWallet: DiscoveredWalletAddress;
    quoteId: string;
    accessToken: string;
    idempotencyKey: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderOutgoingPayment> {
    const quote = await prisma.quote.findUnique({
      where: { openPaymentsQuoteId: params.quoteId },
      include: { incomingPayment: true },
    });

    if (!quote) {
      throw new Error(`Quote not found: ${params.quoteId}`);
    }

    if (quote.expiresAt && quote.expiresAt.getTime() < Date.now()) {
      throw new Error('QUOTE_EXPIRED: Quote has expired before outgoing payment submission');
    }

    const scenario = params.scenario ?? 'SUCCESS';
    const outgoingId = `${params.senderWallet.resourceServer}/outgoing-payments/sim_${crypto.randomUUID()}`;

    if (scenario === 'FAILED') {
      return {
        id: outgoingId,
        walletAddress: params.senderWallet.id,
        quoteId: params.quoteId,
        receiver: quote.incomingPayment.openPaymentsResourceId,
        debitAmount: {
          value: quote.debitAmountMinor.toString(),
          assetCode: quote.debitAssetCode,
          assetScale: quote.debitAssetScale,
        },
        sentAmount: {
          value: '0',
          assetCode: quote.debitAssetCode,
          assetScale: quote.debitAssetScale,
        },
        receiveAmount: {
          value: quote.receiveAmountMinor.toString(),
          assetCode: quote.receiveAssetCode,
          assetScale: quote.receiveAssetScale,
        },
        failed: true,
        failureReason: 'SIMULATED_ILP_PACKET_REJECTED',
        raw: { id: outgoingId, failed: true, simulated: true },
      };
    }

    // Determine how much the vendor-side incoming payment actually receives under this scenario
    let settledReceiveMinor = quote.receiveAmountMinor;
    let markCompleted = true;

    if (scenario === 'PARTIAL') {
      settledReceiveMinor = quote.receiveAmountMinor / 2n;
      markCompleted = false;
    } else if (scenario === 'WRONG_AMOUNT') {
      settledReceiveMinor =
        quote.receiveAmountMinor > 100n
          ? quote.receiveAmountMinor - 100n
          : quote.receiveAmountMinor + 50n;
      markCompleted = true;
    } else if (scenario === 'PENDING_DELAYED' || scenario === 'NETWORK_INTERRUPTION') {
      // Funds not yet settled on vendor incoming payment when outgoing returns
      settledReceiveMinor = 0n;
      markCompleted = false;
    }

    if (scenario !== 'WRONG_VENDOR' && settledReceiveMinor > 0n) {
      await prisma.incomingPayment.update({
        where: { id: quote.incomingPaymentId },
        data: {
          receivedAmountMinor: settledReceiveMinor,
          completed: markCompleted,
        },
      });
    }

    return {
      id: outgoingId,
      walletAddress: params.senderWallet.id,
      quoteId: params.quoteId,
      receiver: quote.incomingPayment.openPaymentsResourceId,
      debitAmount: {
        value: quote.debitAmountMinor.toString(),
        assetCode: quote.debitAssetCode,
        assetScale: quote.debitAssetScale,
      },
      sentAmount: {
        value:
          scenario === 'PENDING_DELAYED' || scenario === 'NETWORK_INTERRUPTION'
            ? '0'
            : quote.debitAmountMinor.toString(),
        assetCode: quote.debitAssetCode,
        assetScale: quote.debitAssetScale,
      },
      receiveAmount: {
        value: settledReceiveMinor.toString(),
        assetCode: quote.receiveAssetCode,
        assetScale: quote.receiveAssetScale,
      },
      failed: false,
      raw: {
        id: outgoingId,
        quoteId: params.quoteId,
        receiver: quote.incomingPayment.openPaymentsResourceId,
        failed: false,
        simulated: true,
        scenario,
      },
    };
  }

  async checkHealth() {
    return {
      reachable: true,
      mode: this.mode,
      details:
        'Simulation adapter active (clearly isolated from live Interledger settlement)',
    };
  }
}
