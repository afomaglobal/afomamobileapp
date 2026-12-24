import type { ShippingAddress } from '../../checkout/types/shippingAddress';
import { completePhone } from '../../../utils/phoneNumber';
import { validateShippingAddress } from '../../checkout/utils/validateShippingAddress';

/**
 * What the cart must still ask a signed-in buyer for. The address form asks for a phone too, so
 * 'phone' is only for a buyer whose address is complete, or who books a service (no address).
 */
export function getMissingContact(
  address: ShippingAddress,
  requiresShipping: boolean,
): 'address' | 'phone' | null {
  if (requiresShipping) {
    const { errors } = validateShippingAddress(address);
    if (Object.keys(errors).some((field) => field !== 'phone')) {
      return 'address';
    }
  }
  return completePhone(address.phone, address.countryCode || address.country) ? null : 'phone';
}
