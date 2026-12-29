import { useEffect, useState } from 'react';

import { AppText } from '../../../../components/ui/AppText';
import { checkPickupCity } from '../api/sellerShippingApi';
import { Notice } from './SellerDeliveryParts';

/** Under the shop's city: couriers may not know it. Waits for a pause in typing. The seller can still go on (web: PickupCityWarning.jsx). */
export function PickupCityWarning({ city, countryCode }: { city: string; countryCode: string }) {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setMessage(null);
    const timer = setTimeout(() => {
      if (!city) return;
      checkPickupCity(city, countryCode)
        .then((found) => {
          if (current) setMessage(found);
        })
        .catch(() => undefined); // only a hint
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [city, countryCode]);
  return message ? (
    <Notice tone="warning">
      <AppText variant="bodySmall">{message}</AppText>
    </Notice>
  ) : null;
}
