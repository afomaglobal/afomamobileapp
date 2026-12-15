import type { ServiceFulfillment, ServiceLocationMode } from '../types/service';

export const SERVICE_LOCATION_CUSTOMER_LABELS: Record<ServiceFulfillment, string> = {
  at_salon: 'Shop',
  mobile: 'Home',
  online: 'Online',
};

export function customerMustPickServiceLocation(serviceLocation?: ServiceLocationMode): boolean {
  return serviceLocation === 'both';
}

export function resolveCustomerServiceLocation(
  serviceLocation: ServiceLocationMode | undefined,
  customerChoice: string,
): ServiceFulfillment | null {
  if (serviceLocation && serviceLocation !== 'both') {
    return serviceLocation;
  }
  if (customerChoice === 'at_salon' || customerChoice === 'mobile') {
    return customerChoice;
  }
  return null;
}

export function serviceLocationDetailLabel(loc?: ServiceLocationMode): string {
  if (loc === 'mobile') {
    return 'Home service';
  }
  if (loc === 'both') {
    return 'Shop or home (you choose when booking)';
  }
  if (loc === 'online') {
    return 'Online';
  }
  return 'Shop service';
}
