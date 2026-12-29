import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import type { SellerNavigation } from '../../../../app/navigation/sellerTypes';
import { useSellerProfile } from '../../hooks/useSellerProfile';
import { canSellerCreateProducts } from '../../utils/sellerProductGate';
import { navigateToIncompleteSellerSetup } from '../utils/sellerProductCreationNavigation';

/**
 * A new listing form opened by a seller who can't list yet: sends them to setup, or says selling
 * isn't available (web AddListing). Saved listings can still be edited.
 */
export function useSellerListingGate(
  navigation: SellerNavigation,
  sellerId: string | undefined,
  isEditMode: boolean,
) {
  const { profile, isLoading } = useSellerProfile(isEditMode ? undefined : sellerId);

  useFocusEffect(
    useCallback(() => {
      if (isEditMode || !sellerId || isLoading || !profile || canSellerCreateProducts(profile)) {
        return;
      }
      navigateToIncompleteSellerSetup(navigation, profile);
    }, [isEditMode, isLoading, navigation, profile, sellerId]),
  );
}
