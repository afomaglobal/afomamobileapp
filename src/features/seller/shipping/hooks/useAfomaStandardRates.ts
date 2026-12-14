import { useEffect, useState } from 'react';

import { getAfomaStandardRates } from '../api/sellerShippingApi';
import { DEFAULT_AFOMA_STANDARD, type AfomaStandardRates } from '../utils/sellerDeliveryUtils';

let cached: AfomaStandardRates | null = null;

/** Live AFOMA Standard rates (set by admins); the defaults until they load or if loading fails. */
export function useAfomaStandardRates(enabled = true): AfomaStandardRates {
  const [rates, setRates] = useState<AfomaStandardRates>(cached ?? DEFAULT_AFOMA_STANDARD);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    getAfomaStandardRates()
      .then((r) => {
        if (r) cached = r;
        if (alive && r) setRates(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled]);
  return rates;
}
