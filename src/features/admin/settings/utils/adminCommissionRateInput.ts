import type { AdminCommissionRateSettingType } from '../types/adminSettings';
import { ADMIN_COMMISSION_RATE_MAX, ADMIN_COMMISSION_RATE_MIN } from './adminSettingsConstants';

/** Web parity — integer percent only, up to the highest rate; allow empty while editing. */
export function sanitizeAdminCommissionRateInput(raw: string, rateType: AdminCommissionRateSettingType): string {
  if (raw === '') {
    return '';
  }

  // Decimal input (e.g. 3.5) uses the whole-number part only — not 35.
  const integerPart = raw.split(/[.,]/)[0] ?? '';
  const digitsOnly = integerPart.replace(/\D/g, '');
  if (!digitsOnly) {
    return '';
  }

  const numeric = Number(digitsOnly);
  if (!Number.isFinite(numeric)) {
    return '';
  }

  if (numeric > ADMIN_COMMISSION_RATE_MAX[rateType]) {
    return String(ADMIN_COMMISSION_RATE_MAX[rateType]);
  }

  if (numeric < ADMIN_COMMISSION_RATE_MIN) {
    return String(ADMIN_COMMISSION_RATE_MIN);
  }

  return String(Math.trunc(numeric));
}

export function parseAdminCommissionRateInput(raw: string, rateType: AdminCommissionRateSettingType): number | null {
  const sanitized = sanitizeAdminCommissionRateInput(raw, rateType);
  if (!sanitized) {
    return null;
  }

  const numeric = Number(sanitized);
  return Number.isFinite(numeric) ? numeric : null;
}
