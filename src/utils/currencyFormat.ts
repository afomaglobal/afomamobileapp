export function normalizeCurrencyCode(currency?: string): string {
  if (!currency?.trim()) {
    return 'CAD';
  }

  return currency.trim().toUpperCase();
}

export function formatMoneyAmount(
  value: unknown,
  currency = 'CAD',
  fallback = '—',
): string {
  if (value == null || value === '') {
    return fallback;
  }

  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return `${normalizeCurrencyCode(currency)} ${parsed.toFixed(2)}`;
}

const MONEY_SYMBOLS: Record<string, string> = {
  CAD: 'CAD ',
  USD: 'US$',
  GBP: '£',
  EUR: '€',
  NGN: '₦',
  GHS: 'GH₵',
  KES: 'KSh ',
  ZAR: 'R ',
  UGX: 'USh ',
  TZS: 'TSh ',
  RWF: 'RF ',
  XOF: 'CFA ',
  XAF: 'FCFA ',
  INR: '₹',
  PKR: 'Rs ',
  AUD: 'A$',
};

/**
 * Money in any currency, e.g. "₦35,000", "GH₵250.50", "KSh 1,200", "CAD 31.50". Whole amounts drop
 * the decimals, except CAD which always shows cents. Same output as the web (lib/formatMoney.js).
 */
export function formatLocalMoney(value: unknown, currency?: string, fallback = '—'): string {
  if (value == null || value === '') {
    return fallback;
  }
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  const code = normalizeCurrencyCode(currency);
  const rounded = Math.round(parsed * 100) / 100;
  const whole = Number.isInteger(rounded) && code !== 'CAD';
  const text = Math.abs(rounded).toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${rounded < 0 ? '-' : ''}${MONEY_SYMBOLS[code] ?? `${code} `}${text}`;
}

export function formatCadAmount(value: unknown, fallback = '—'): string {
  return formatMoneyAmount(value, 'CAD', fallback);
}

/** The same amount with the currency code, e.g. "NGN 35,000", "CAD 31.50" (admin screens). */
export function formatCodeMoney(value: unknown, currency?: string, fallback = '—'): string {
  const text = formatLocalMoney(value, 'CAD', '');
  if (!text) {
    return fallback;
  }
  const code = normalizeCurrencyCode(currency);
  const number = text.replace('CAD ', '');
  return `${code} ${code === 'CAD' ? number : number.replace(/\.00$/, '')}`;
}
