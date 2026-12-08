/**
 * Exact monetary arithmetic in minor units using BigInt.
 * Never uses IEEE 754 floating point for financial calculations.
 */

export interface MonetaryValue {
  valueMinor: bigint;
  assetCode: string;
  assetScale: number;
}

/**
 * Parses a decimal string (e.g. "125.50") into integer minor units (e.g. 12550n)
 * for a given assetScale (e.g. 2).
 */
export function parseDecimalToMinor(input: string, assetScale = 2): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid monetary amount format: "${input}"`);
  }
  const [wholePart, fracPart = ''] = trimmed.split('.');
  if (fracPart.length > assetScale) {
    throw new Error(
      `Amount "${input}" exceeds maximum precision of ${assetScale} decimal places`
    );
  }
  const paddedFrac = fracPart.padEnd(assetScale, '0');
  const combined = `${wholePart}${paddedFrac}`;
  return BigInt(combined);
}

/**
 * Formats integer minor units (e.g. 12550n) into a human-readable string ("125.50").
 */
export function formatMinorToDecimal(valueMinor: bigint, assetScale = 2): string {
  const negative = valueMinor < 0n;
  const abs = negative ? -valueMinor : valueMinor;
  const divisor = 10n ** BigInt(assetScale);
  const whole = abs / divisor;
  if (assetScale === 0) {
    return `${negative ? '-' : ''}${whole.toString()}`;
  }
  const frac = (abs % divisor).toString().padStart(assetScale, '0');
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`;
}

/**
 * Formats minor units with currency label, e.g. "125.50 ETB".
 */
export function formatCurrency(
  valueMinor: bigint | number | string,
  assetCode: string,
  assetScale = 2
): string {
  const minor = typeof valueMinor === 'bigint' ? valueMinor : BigInt(valueMinor);
  return `${formatMinorToDecimal(minor, assetScale)} ${assetCode}`;
}

/**
 * Converts a monetary amount from one scale to another cleanly if compatible,
 * or throws if targetScale < sourceScale and precision would be lost.
 */
export function normalizeToScale(
  valueMinor: bigint,
  fromScale: number,
  toScale: number
): bigint {
  if (fromScale === toScale) return valueMinor;
  if (toScale > fromScale) {
    return valueMinor * 10n ** BigInt(toScale - fromScale);
  }
  const factor = 10n ** BigInt(fromScale - toScale);
  if (valueMinor % factor !== 0n) {
    throw new Error(
      `Cannot normalize ${valueMinor.toString()} from scale ${fromScale} to ${toScale} without rounding loss`
    );
  }
  return valueMinor / factor;
}

/**
 * Converts ETB minor units (scale 2) to test-network settlement USD minor units (scale 2)
 * using integer milli-rate (e.g., 8 milli-USD per 1 ETB = 0.008 USD/ETB).
 * Rounds up by 1 minor unit if remainder > 0 so vendor never receives less than owed.
 */
export function convertEtbToTestUsdMinor(
  etbMinor: bigint,
  etbToUsdRateMilli: number
): bigint {
  if (etbMinor <= 0n) throw new Error('Amount must be positive');
  const rate = BigInt(etbToUsdRateMilli);
  const numerator = etbMinor * rate;
  const quotient = numerator / 1000n;
  const remainder = numerator % 1000n;
  const result = remainder > 0n ? quotient + 1n : quotient;
  return result > 0n ? result : 1n;
}

/**
 * Safe JSON serialization helper converting BigInt values to strings.
 */
export function serializeBigInt<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_key, val) => (typeof val === 'bigint' ? val.toString() : val))
  ) as T;
}
