import {
  createAuthenticatedClient,
  createUnauthenticatedClient,
  isFinalizedGrantWithAccessToken,
  isPendingGrant,
} from '@interledger/open-payments';
import { PaymentMode } from '@prisma/client';
import { normalizePaymentPointerToUrl } from './payment-pointer';
import {
  DiscoveredWalletAddress,
  OpenPaymentsAmount,
  PaymentProviderAdapter,
  ProviderGrantResponse,
  ProviderIncomingPayment,
  ProviderOutgoingPayment,
  ProviderQuote,
} from './types';

function getClientCredentials() {
  const walletAddressUrl = process.env.RAFIKI_CLIENT_WALLET_ADDRESS;
  const keyId = process.env.RAFIKI_CLIENT_KEY_ID;
  const privateKeyRaw = process.env.RAFIKI_CLIENT_PRIVATE_KEY;

  if (!walletAddressUrl || !keyId || !privateKeyRaw) {
    throw new Error(
      'REAL_TEST_INTEGRATION requires RAFIKI_CLIENT_WALLET_ADDRESS, RAFIKI_CLIENT_KEY_ID, and RAFIKI_CLIENT_PRIVATE_KEY to be configured.'
    );
  }

  const privateKey = privateKeyRaw.includes('\\n')
    ? privateKeyRaw.replace(/\\n/g, '\n')
    : privateKeyRaw;

  return { walletAddressUrl, keyId, privateKey };
}

export class RealOpenPaymentsAdapter implements PaymentProviderAdapter {
  readonly mode: PaymentMode = 'REAL_TEST_INTEGRATION';

  private async getUnauthClient() {
    return createUnauthenticatedClient();
  }

  private async getAuthClient() {
    const creds = getClientCredentials();
    return createAuthenticatedClient({
      walletAddressUrl: creds.walletAddressUrl,
      keyId: creds.keyId,
      privateKey: creds.privateKey,
    });
  }

  async discoverWalletAddress(
    pointerOrUrl: string
  ): Promise<DiscoveredWalletAddress> {
    const { paymentPointer, walletAddressUrl } =
      normalizePaymentPointerToUrl(pointerOrUrl);
    const client = await this.getUnauthClient();
    const wallet = await client.walletAddress.get({ url: walletAddressUrl });

    return {
      id: wallet.id,
      paymentPointer,
      publicName: wallet.publicName,
      assetCode: wallet.assetCode,
      assetScale: wallet.assetScale,
      authServer: wallet.authServer,
      resourceServer: wallet.resourceServer,
      providerName: new URL(wallet.id).hostname,
      isSimulated: false,
    };
  }

  async createIncomingPayment(params: {
    receiverWallet: DiscoveredWalletAddress;
    amount: OpenPaymentsAmount;
    expiresAt: Date;
    externalRef: string;
  }): Promise<ProviderIncomingPayment> {
    const client = await this.getAuthClient();
    const grant = await client.grant.request(
      { url: params.receiverWallet.authServer },
      {
        access_token: {
          access: [
            {
              type: 'incoming-payment',
              actions: ['create', 'read', 'complete'],
            },
          ],
        },
      }
    );

    if (isPendingGrant(grant) || !isFinalizedGrantWithAccessToken(grant)) {
      throw new Error(
        'Expected non-interactive finalized grant with access token for incoming-payment creation'
      );
    }

    const incoming = await client.incomingPayment.create(
      {
        url: params.receiverWallet.resourceServer,
        accessToken: grant.access_token.value,
      },
      {
        walletAddress: params.receiverWallet.id,
        incomingAmount: params.amount,
        expiresAt: params.expiresAt.toISOString(),
        metadata: {
          externalRef: params.externalRef,
          platform: 'JimmaPay Verify',
        },
      }
    );

    return {
      id: incoming.id,
      walletAddress: incoming.walletAddress,
      completed: incoming.completed,
      incomingAmount: incoming.incomingAmount,
      receivedAmount: incoming.receivedAmount,
      expiresAt: incoming.expiresAt,
      metadata: incoming.metadata as Record<string, unknown> | undefined,
      accessToken: grant.access_token.value,
      raw: incoming as unknown as Record<string, unknown>,
    };
  }

  async getIncomingPayment(params: {
    incomingPaymentId: string;
    accessToken?: string | null;
  }): Promise<ProviderIncomingPayment> {
    if (params.accessToken) {
      const client = await this.getAuthClient();
      const incoming = await client.incomingPayment.get({
        url: params.incomingPaymentId,
        accessToken: params.accessToken,
      });
      return {
        id: incoming.id,
        walletAddress: incoming.walletAddress,
        completed: incoming.completed,
        incomingAmount: incoming.incomingAmount,
        receivedAmount: incoming.receivedAmount,
        expiresAt: incoming.expiresAt,
        metadata: incoming.metadata as Record<string, unknown> | undefined,
        raw: incoming as unknown as Record<string, unknown>,
      };
    }

    const unauth = await this.getUnauthClient();
    const pub = await unauth.incomingPayment.get({
      url: params.incomingPaymentId,
    });
    return {
      id: params.incomingPaymentId,
      walletAddress: '',
      completed: false,
      receivedAmount: pub.receivedAmount ?? {
        value: '0',
        assetCode: 'USD',
        assetScale: 2,
      },
      raw: pub as unknown as Record<string, unknown>,
    };
  }

  async createQuote(params: {
    senderWallet: DiscoveredWalletAddress;
    incomingPaymentId: string;
  }): Promise<ProviderQuote> {
    const client = await this.getAuthClient();
    const grant = await client.grant.request(
      { url: params.senderWallet.authServer },
      {
        access_token: {
          access: [{ type: 'quote', actions: ['create', 'read'] }],
        },
      }
    );

    if (isPendingGrant(grant) || !isFinalizedGrantWithAccessToken(grant)) {
      throw new Error('Expected finalized grant with access token for quote creation');
    }

    const quote = await client.quote.create(
      {
        url: params.senderWallet.resourceServer,
        accessToken: grant.access_token.value,
      },
      {
        walletAddress: params.senderWallet.id,
        receiver: params.incomingPaymentId,
        method: 'ilp',
      }
    );

    return {
      id: quote.id,
      walletAddress: quote.walletAddress,
      receiver: quote.receiver,
      debitAmount: quote.debitAmount,
      receiveAmount: quote.receiveAmount,
      expiresAt: quote.expiresAt,
      raw: quote as unknown as Record<string, unknown>,
    };
  }

  async requestOutgoingPaymentGrant(params: {
    senderWallet: DiscoveredWalletAddress;
    debitAmount: OpenPaymentsAmount;
    receiveAmount: OpenPaymentsAmount;
    redirectCallbackUrl: string;
    nonce: string;
  }): Promise<ProviderGrantResponse> {
    const client = await this.getAuthClient();
    const grant = await client.grant.request(
      { url: params.senderWallet.authServer },
      {
        access_token: {
          access: [
            {
              type: 'outgoing-payment',
              actions: ['create', 'read'],
              identifier: params.senderWallet.id,
              limits: {
                debitAmount: params.debitAmount,
              },
            },
          ],
        },
        interact: {
          start: ['redirect'],
          finish: {
            method: 'redirect',
            uri: params.redirectCallbackUrl,
            nonce: params.nonce,
          },
        },
      }
    );

    if (isPendingGrant(grant)) {
      return {
        status: 'PENDING_INTERACTION',
        interactRedirectUri: grant.interact.redirect,
        continueUri: grant.continue.uri,
        continueAccessToken: grant.continue.access_token.value,
        raw: grant as unknown as Record<string, unknown>,
      };
    }

    if (isFinalizedGrantWithAccessToken(grant)) {
      return {
        status: 'GRANTED',
        accessToken: grant.access_token.value,
        expiresInSeconds: grant.access_token.expires_in,
        raw: grant as unknown as Record<string, unknown>,
      };
    }

    return {
      status: 'DENIED',
      raw: grant as unknown as Record<string, unknown>,
    };
  }

  async continueGrant(params: {
    continueUri: string;
    continueAccessToken: string;
    interactRef: string;
  }): Promise<ProviderGrantResponse> {
    const client = await this.getAuthClient();
    const grant = await client.grant.continue(
      {
        url: params.continueUri,
        accessToken: params.continueAccessToken,
      },
      { interact_ref: params.interactRef }
    );

    if (isFinalizedGrantWithAccessToken(grant)) {
      return {
        status: 'GRANTED',
        accessToken: grant.access_token.value,
        expiresInSeconds: grant.access_token.expires_in,
        raw: grant as unknown as Record<string, unknown>,
      };
    }

    return {
      status: 'DENIED',
      raw: grant as unknown as Record<string, unknown>,
    };
  }

  async createOutgoingPayment(params: {
    senderWallet: DiscoveredWalletAddress;
    quoteId: string;
    accessToken: string;
  }): Promise<ProviderOutgoingPayment> {
    const client = await this.getAuthClient();
    const outgoing = await client.outgoingPayment.create(
      {
        url: params.senderWallet.resourceServer,
        accessToken: params.accessToken,
      },
      {
        walletAddress: params.senderWallet.id,
        quoteId: params.quoteId,
      }
    );

    return {
      id: outgoing.id,
      walletAddress: outgoing.walletAddress,
      quoteId: outgoing.quoteId,
      receiver: outgoing.receiver,
      debitAmount: outgoing.debitAmount,
      sentAmount: outgoing.sentAmount,
      receiveAmount: outgoing.receiveAmount,
      failed: outgoing.failed,
      raw: outgoing as unknown as Record<string, unknown>,
    };
  }

  async checkHealth() {
    try {
      const creds = getClientCredentials();
      const wallet = await this.discoverWalletAddress(creds.walletAddressUrl);
      return {
        reachable: true,
        mode: this.mode,
        details: `Connected to ${wallet.resourceServer} (${wallet.assetCode})`,
      };
    } catch (err) {
      return {
        reachable: false,
        mode: this.mode,
        details: err instanceof Error ? err.message : 'Rafiki unreachable',
      };
    }
  }
}
