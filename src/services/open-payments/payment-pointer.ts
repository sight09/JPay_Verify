/**
 * Payment Pointer & Wallet Address Resolution Utilities
 * Follows Open Payments & Payment Pointers specification:
 *  - "$ilp.interledger-test.dev/alice" -> "https://ilp.interledger-test.dev/alice"
 *  - "$example.com" -> "https://example.com/.well-known/pay"
 */

export function normalizePaymentPointerToUrl(pointerOrUrl: string): {
  paymentPointer: string;
  walletAddressUrl: string;
} {
  const trimmed = pointerOrUrl.trim();
  if (!trimmed) {
    throw new Error('Payment pointer or wallet address cannot be empty');
  }

  if (trimmed.startsWith('$')) {
    const withoutDollar = trimmed.slice(1);
    const slashIndex = withoutDollar.indexOf('/');
    if (slashIndex === -1) {
      return {
        paymentPointer: trimmed,
        walletAddressUrl: `https://${withoutDollar}/.well-known/pay`,
      };
    }
    const host = withoutDollar.slice(0, slashIndex);
    const path = withoutDollar.slice(slashIndex);
    return {
      paymentPointer: trimmed,
      walletAddressUrl: `https://${host}${path}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid wallet address URL or payment pointer: "${trimmed}"`);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Wallet address must use http or https protocol');
  }

  const pointerPath = parsed.pathname === '/.well-known/pay' ? '' : parsed.pathname;
  return {
    paymentPointer: `$${parsed.host}${pointerPath}`,
    walletAddressUrl: parsed.toString().replace(/\/$/, ''),
  };
}

export function isLocalRafikiUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname.includes('cloud-nine-wallet') ||
      parsed.hostname.includes('happy-life-bank')
    );
  } catch {
    return false;
  }
}
