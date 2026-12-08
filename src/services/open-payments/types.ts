import { PaymentMode } from '@prisma/client';

export type SimulationScenario =
  | 'SUCCESS'
  | 'DECLINED'
  | 'EXPIRED_QUOTE'
  | 'PENDING_DELAYED'
  | 'FAILED'
  | 'PARTIAL'
  | 'WRONG_AMOUNT'
  | 'WRONG_VENDOR'
  | 'DUPLICATE_SUBMISSION'
  | 'NETWORK_INTERRUPTION';

export interface OpenPaymentsAmount {
  value: string;
  assetCode: string;
  assetScale: number;
}

export interface DiscoveredWalletAddress {
  id: string;
  paymentPointer: string;
  publicName?: string;
  assetCode: string;
  assetScale: number;
  authServer: string;
  resourceServer: string;
  providerName: string;
  isSimulated: boolean;
}

export interface ProviderIncomingPayment {
  id: string;
  walletAddress: string;
  completed: boolean;
  incomingAmount?: OpenPaymentsAmount;
  receivedAmount: OpenPaymentsAmount;
  expiresAt?: string;
  metadata?: Record<string, unknown>;
  accessToken?: string;
  raw: Record<string, unknown>;
}

export interface ProviderQuote {
  id: string;
  walletAddress: string;
  receiver: string;
  debitAmount: OpenPaymentsAmount;
  receiveAmount: OpenPaymentsAmount;
  expiresAt?: string;
  feeAmountMinor?: string;
  exchangeRateDisplay?: string;
  raw: Record<string, unknown>;
}

export interface ProviderGrantResponse {
  status: 'PENDING_INTERACTION' | 'GRANTED' | 'DENIED';
  interactRedirectUri?: string;
  continueUri?: string;
  continueAccessToken?: string;
  accessToken?: string;
  expiresInSeconds?: number;
  raw: Record<string, unknown>;
}

export interface ProviderOutgoingPayment {
  id: string;
  walletAddress: string;
  quoteId?: string;
  receiver: string;
  debitAmount: OpenPaymentsAmount;
  sentAmount: OpenPaymentsAmount;
  receiveAmount: OpenPaymentsAmount;
  failed: boolean;
  failureReason?: string;
  raw: Record<string, unknown>;
}

export interface PaymentProviderAdapter {
  readonly mode: PaymentMode;
  discoverWalletAddress(pointerOrUrl: string): Promise<DiscoveredWalletAddress>;
  createIncomingPayment(params: {
    receiverWallet: DiscoveredWalletAddress;
    amount: OpenPaymentsAmount;
    expiresAt: Date;
    externalRef: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderIncomingPayment>;
  getIncomingPayment(params: {
    incomingPaymentId: string;
    accessToken?: string | null;
    scenario?: SimulationScenario;
  }): Promise<ProviderIncomingPayment>;
  createQuote(params: {
    senderWallet: DiscoveredWalletAddress;
    incomingPaymentId: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderQuote>;
  requestOutgoingPaymentGrant(params: {
    senderWallet: DiscoveredWalletAddress;
    debitAmount: OpenPaymentsAmount;
    receiveAmount: OpenPaymentsAmount;
    redirectCallbackUrl: string;
    nonce: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderGrantResponse>;
  continueGrant(params: {
    continueUri: string;
    continueAccessToken: string;
    interactRef: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderGrantResponse>;
  createOutgoingPayment(params: {
    senderWallet: DiscoveredWalletAddress;
    quoteId: string;
    accessToken: string;
    idempotencyKey: string;
    scenario?: SimulationScenario;
  }): Promise<ProviderOutgoingPayment>;
  checkHealth(): Promise<{
    reachable: boolean;
    mode: PaymentMode;
    details: string;
  }>;
}
