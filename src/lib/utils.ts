import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinorString(
  valueMinor: string | number | bigint,
  assetCode: string,
  assetScale = 2
): string {
  const raw = BigInt(valueMinor || 0);
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const div = 10n ** BigInt(assetScale);
  const whole = abs / div;
  const frac = assetScale > 0 ? `.${(abs % div).toString().padStart(assetScale, '0')}` : '';
  return `${neg ? '-' : ''}${whole.toString()}${frac} ${assetCode}`;
}
