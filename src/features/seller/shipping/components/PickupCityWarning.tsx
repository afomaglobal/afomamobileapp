import { useEffect, useState } from 'react';

import { AppText } from '../../../../components/ui/AppText';
import { checkPickupCity } from '../api/sellerShippingApi';
import { Notice } from './SellerDeliveryParts';

/** Under the pickup address: couriers may not know its city. The seller can still go on (web: PickupCityWarning.jsx). */
export function PickupCityWarning({ city, countryCode }: { city: string; countryCode: string }) {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setMessage(null);
    if (city) {
      checkPickupCity(city, countryCode)
        .then((found) => {
          if (current) setMessage(found);
        })
        .catch(() => undefined); // only a hint
    }
    return () => {
      current = false;
    };
  }, [city, countryCode]);
  return message ? (
    <Notice tone="warning">
      <AppText variant="bodySmall">{message}</AppText>
    </Notice>
  ) : null;
}
