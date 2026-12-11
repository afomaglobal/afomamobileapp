/**
 * Coupon amounts by currency — same rules as web lib/couponCurrency.js.
 * - Sellers enter coupon amounts in their own currency (the server saves the CAD value and the
 *   day's rate with it).
 * - Admins enter CAD and see what it comes to in each AFOMA currency.
 */
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { colors, spacing } from '../../design-system';
import { apiGet } from '../../services/api/request';

export interface CouponCurrencyInfo {
  currency: string;
  decimals: number;
  rateCadToCurrency: number;
  loading: boolean;
}

const WHOLE_UNIT_CURRENCIES = new Set(['NGN', 'UGX', 'RWF', 'XOF', 'XAF']);

export function formatCouponAmount(amount: unknown, currency?: string | null): string {
  const code = String(currency || 'CAD').toUpperCase();
  const whole = WHOLE_UNIT_CURRENCIES.has(code);
  return `${code} ${(Number(amount) || 0).toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  })}`;
}

/** The currency the signed-in user enters coupons in (GET /currencies/mine). */
export function useCouponCurrency(): CouponCurrencyInfo {
  const [info, setInfo] = useState<CouponCurrencyInfo>({
    currency: 'CAD',
    decimals: 2,
    rateCadToCurrency: 1,
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    apiGet<Partial<CouponCurrencyInfo>>('/currencies/mine', undefined, 'Failed to load currency')
      .then((data) => {
        if (cancelled) return;
        setInfo({
          currency: String(data?.currency || 'CAD').toUpperCase(),
          decimals: Number(data?.decimals ?? 2),
          rateCadToCurrency: Number(data?.rateCadToCurrency) || 1,
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setInfo((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return info;
}

interface Conversion {
  code: string;
  amount: number | null;
}

/**
 * Hint under a coupon amount field.
 * - CAD amount: "≈ NGN 9,609 · PKR 1,929 · …" (every active AFOMA currency, today's rate)
 * - Other currency: "≈ CAD 5.25 (saved with today's rate; buyers in NGN get exactly NGN 5,000)"
 */
export function CouponAmountHint({
  amount,
  currency = 'CAD',
  rateCadToCurrency = 1,
}: {
  amount: string | number;
  currency?: string;
  rateCadToCurrency?: number;
}) {
  const [conversions, setConversions] = useState<Conversion[]>([]);
  const code = String(currency || 'CAD').toUpperCase();
  const value = Number(amount) || 0;

  useEffect(() => {
    if (code !== 'CAD' || !(value > 0)) {
      setConversions([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      apiGet<{ conversions?: Conversion[] }>(
        '/currencies/preview',
        { params: { amount: value, from: 'CAD' } },
        'Failed to load conversions',
      )
        .then((data) => {
          if (cancelled) return;
          const list = Array.isArray(data?.conversions) ? data.conversions : [];
          setConversions(list.filter((c) => c.code !== 'CAD' && c.amount != null));
        })
        .catch(() => {
          if (!cancelled) setConversions([]);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, value]);

  if (!(value > 0)) return null;

  if (code !== 'CAD') {
    const cad = rateCadToCurrency > 0 ? value / rateCadToCurrency : null;
    if (!cad) return null;
    return (
      <AppText variant="caption" style={styles.hint}>
        ≈ {formatCouponAmount(cad, 'CAD')} (saved with today's rate; buyers in {code} get exactly{' '}
        {formatCouponAmount(value, code)})
      </AppText>
    );
  }

  if (!conversions.length) return null;
  return (
    <AppText variant="caption" style={styles.hint}>
      ≈ {conversions.map((c) => formatCouponAmount(c.amount, c.code)).join(' · ')}
    </AppText>
  );
}

const styles = StyleSheet.create({
  hint: {
    marginTop: -spacing.xs,
    color: colors.textSecondary,
  },
});
