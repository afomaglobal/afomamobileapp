import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';

import type { ShippingAddress } from '../../checkout/types/shippingAddress';
import { getMissingContact } from '../utils/missingContact';

interface UseCartContactPromptParams {
  /** Signed in, with something in the cart. Guests give both in the guest form. */
  enabled: boolean;
  shippingAddress: ShippingAddress;
  requiresShipping: boolean;
  isLoadingAddress: boolean;
  addressLoadFailed: boolean;
  reloadAddress: () => Promise<void>;
  openAddress: () => void;
}

/** Opens the address form or the phone pop-up, once per visit to the cart, when one is missing. */
export function useCartContactPrompt({
  enabled,
  shippingAddress,
  requiresShipping,
  isLoadingAddress,
  addressLoadFailed,
  reloadAddress,
  openAddress,
}: UseCartContactPromptParams) {
  const isFocused = useIsFocused();
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const visit = useRef(0);
  const checkedVisit = useRef(-1);
  const promptedVisit = useRef(-1);

  const missing =
    enabled && !isLoadingAddress ? getMissingContact(shippingAddress, requiresShipping) : null;

  useEffect(() => {
    if (!isFocused) {
      visit.current += 1;
      setIsChecked(false);
    }
  }, [isFocused]);

  // The cart tab stays open in the background: ask the account again before prompting, in case
  // the buyer added it on another screen.
  useEffect(() => {
    if (!isFocused || !missing || checkedVisit.current === visit.current) {
      return;
    }
    const current = visit.current;
    checkedVisit.current = current;
    void reloadAddress().finally(() => {
      if (visit.current === current) {
        setIsChecked(true);
      }
    });
  }, [isFocused, missing, reloadAddress]);

  useEffect(() => {
    if (
      !isFocused ||
      !isChecked ||
      !missing ||
      addressLoadFailed ||
      promptedVisit.current === visit.current
    ) {
      return;
    }
    promptedVisit.current = visit.current;
    if (missing === 'phone') {
      setPhoneModalVisible(true);
    } else {
      openAddress();
    }
  }, [addressLoadFailed, isChecked, isFocused, missing, openAddress]);

  return {
    needsPhone: missing === 'phone',
    phoneModalVisible: phoneModalVisible && missing === 'phone',
    openPhoneModal: () => setPhoneModalVisible(true),
    closePhoneModal: () => setPhoneModalVisible(false),
  };
}
