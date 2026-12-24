import { completePhone } from '../../../utils/phoneNumber';
import { pickGeoFields } from '../../../utils/geoFields';
import { useCallback, useEffect, useState } from 'react';

import { getErrorMessage } from '../../../services/api/errors';
import { getUserProfile, type UserProfileResponse } from '../../../services/api/usersApi';
import { loadAddressPhones } from '../../../services/storage/addressPhoneStorage';
import { updateStoredProfile } from '../../../services/auth/authSession';
import {
  clearSelectedDeliveryAddress,
  loadSelectedDeliveryAddress,
} from '../../../services/storage/selectedDeliveryAddressStorage';
import { applyLocalAddressPhones, buildDeliveryAddressList } from '../utils/deliveryAddressUtils';
import type { AuthUser } from '../../auth/types';
import type { ShippingAddress } from '../types/shippingAddress';
import { emptyShippingAddress } from '../types/shippingAddress';
import { authUserToShippingAddress } from '../../cart/utils/cartShippingIdentity';
import {
  mapSavedUserAddressToShippingAddress,
  mapUserProfileToShippingAddress,
  mergeShippingAddress,
} from '../utils/mapUserProfileToShippingAddress';

export function useAuthenticatedShippingAddress(user: AuthUser | null, authUserId?: string) {
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>(() =>
    user ? authUserToShippingAddress(user) : emptyShippingAddress(),
  );
  const [isLoading, setIsLoading] = useState(Boolean(authUserId));
  const [error, setError] = useState<string | null>(null);

  const loadAddress = useCallback(async () => {
    if (!authUserId || !user) {
      setIsLoading(false);
      return;
    }

    if (!user.accessToken?.trim()) {
      setIsLoading(true);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const storedAddress = await loadSelectedDeliveryAddress(authUserId);

      let profile: UserProfileResponse | null = null;
      try {
        profile = await getUserProfile(authUserId, user.accessToken);
      } catch (profileError) {
        // Offline: fall back to the last address this account chose.
        if (!storedAddress?.streetAddress?.trim()) {
          throw profileError;
        }
      }

      // Trust the stored choice only while it is still one of this account's saved addresses,
      // and use the current server copy so edits made elsewhere are not lost.
      let selectedAddress = profile ? undefined : storedAddress;
      if (profile && storedAddress?._id) {
        const savedAddresses = applyLocalAddressPhones(
          buildDeliveryAddressList(profile),
          await loadAddressPhones(authUserId),
        );
        selectedAddress = savedAddresses.find((item) => item._id === storedAddress._id);
        if (!selectedAddress) {
          await clearSelectedDeliveryAddress(authUserId);
        }
      }

      if (selectedAddress?.streetAddress?.trim()) {
        const mappedSelected = mapSavedUserAddressToShippingAddress(selectedAddress);
        // Saved addresses carry no phone, and shipping needs one: take it from the account.
        let accountPhone = '';
        try {
          const profile = await getUserProfile(authUserId, user.accessToken);
          accountPhone = (profile.phone ?? profile.moNumber ?? '').trim();
        } catch {
          // Shipping can still proceed if the phone is already known.
        }
        setShippingAddress((current) =>
          mergeShippingAddress(current, {
            ...mappedSelected,
            email: mappedSelected.email || user.email?.trim() || current.email,
            phone:
              completePhone(mappedSelected.phone, mappedSelected.countryCode || mappedSelected.country) ||
              accountPhone ||
              mappedSelected.phone,
          }),
        );
        return;
      }

      if (!profile) {
        return;
      }
      const mappedProfile = mapUserProfileToShippingAddress(profile, user.email?.trim() ?? '');

      setShippingAddress((current) => mergeShippingAddress(current, mappedProfile));

      await updateStoredProfile({
        userId: profile.userId ?? profile._id ?? authUserId,
        _id: profile._id ?? profile.userId ?? authUserId,
        email: profile.email ?? user.email,
        firstName: profile.firstName ?? user.firstName,
        lastName: profile.lastName ?? user.lastName,
        country: profile.country ?? profile.countryName ?? user.country,
        countryName: profile.countryName ?? profile.country ?? user.countryName,
        Country: profile.Country ?? user.Country,
        countryCode: profile.countryCode,
        stateCode: profile.stateCode,
        streetAddress: profile.streetAddress,
        state: profile.state,
        city: profile.city,
        ZipCode: profile.ZipCode ?? profile.zipcode,
        zipcode: profile.zipcode ?? profile.ZipCode,
        phone: profile.phone ?? profile.moNumber,
        moNumber: profile.moNumber ?? profile.phone,
        company: profile.company,
        ...pickGeoFields(profile),
        sellerId: user.sellerId,
        userRole: user.userRole ?? profile.userRole,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load saved address'));
      setShippingAddress((current) => mergeShippingAddress(current, authUserToShippingAddress(user)));
    } finally {
      setIsLoading(false);
    }
  }, [authUserId, user]);

  useEffect(() => {
    void loadAddress();
  }, [loadAddress]);

  return {
    shippingAddress,
    setShippingAddress,
    isLoading,
    error,
    reload: loadAddress,
  };
}
