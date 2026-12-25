const WHOLE_UNIT_CURRENCIES = new Set(['NGN', 'UGX', 'RWF', 'XOF', 'XAF']);

export function formatCouponAmount(amount: unknown, currency?: string | null): string {
  const code = String(currency || 'CAD').toUpperCase();
  const whole = WHOLE_UNIT_CURRENCIES.has(code);
  return `${code} ${(Number(amount) || 0).toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`;
}
