import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useAuthContext } from '../../features/auth/context/AuthProvider';
import {
  bootstrapPricingContext,
  arePricingInfosEqual,
  isValidStoredPricingInfo,
  refreshGuestGeoPricing,
  resolveLoginCountry,
  updateLoginPricingFromCountry,
} from '../../services/pricing/geoPricingService';
import type { UserPricingInfo } from '../../services/pricing/types';
import { primeCurrencyCatalog } from '../../features/seller/shipping/utils/currencyCatalog';
import { setViewerCountry } from '../../features/services/utils/viewerTimezone';
import { getStoredUserPricingInfo } from '../../services/storage/userPricingStorage';

interface PricingContextValue {
  userInfo: UserPricingInfo;
  pricingEpoch: number;
  isPricingReady: boolean;
  refreshPricing: () => Promise<void>;
}

const defaultUserInfo: UserPricingInfo = {
  currency: 'CAD',
  currencyRate: 1,
};

/** Longest wait for currency detection on first launch before showing CAD prices. */
const PRICING_DETECT_TIMEOUT_MS = 8000;

const PricingContext = createContext<PricingContextValue | undefined>(undefined);

export function PricingProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    primeCurrencyCatalog();
  }, []);

  const { isAuthenticated, isLoading, user } = useAuthContext();
  const [userInfo, setUserInfo] = useState<UserPricingInfo>(defaultUserInfo);
  // While rendering, so every screen below already shows times for this country.
  setViewerCountry(userInfo.country);
  const [pricingEpoch, setPricingEpoch] = useState(0);
  // False until the shopper's currency is known (saved, or detected); prices show a skeleton until then.
  const [isPricingReady, setIsPricingReady] = useState(false);
  const bootstrapStartedRef = useRef(false);
  const prevAuthenticatedRef = useRef<boolean | null>(null);
  /** Each pricing lookup takes a number; only the newest one may apply (a slow guest lookup must not undo sign-in). */
  const pricingRunRef = useRef(0);

  const applyPricingUpdate = useCallback((nextInfo: UserPricingInfo, changed: boolean) => {
    setUserInfo((prev) => {
      if (!changed && arePricingInfosEqual(prev, nextInfo)) {
        return prev;
      }
      return nextInfo;
    });

    if (changed) {
      setPricingEpoch((value) => value + 1);
    }
  }, []);

  /** Re-prices for the current account (or guest). Returns false when a newer lookup took over. */
  const runPricingRefresh = useCallback(async (): Promise<boolean> => {
    const run = ++pricingRunRef.current;
    const loginCountry = isAuthenticated && user ? resolveLoginCountry(user) : undefined;
    const { userInfo: nextInfo, changed } = loginCountry
      ? await updateLoginPricingFromCountry(loginCountry)
      : await refreshGuestGeoPricing();
    if (run !== pricingRunRef.current) {
      return false;
    }
    applyPricingUpdate(nextInfo, changed);
    return true;
  }, [applyPricingUpdate, isAuthenticated, user]);

  const refreshPricing = useCallback(async () => {
    await runPricingRefresh();
  }, [runPricingRefresh]);

  useEffect(() => {
    if (isLoading || bootstrapStartedRef.current) {
      return;
    }

    bootstrapStartedRef.current = true;

    void (async () => {
      const stored = await getStoredUserPricingInfo();
      if (isValidStoredPricingInfo(stored)) {
        setUserInfo({ ...defaultUserInfo, ...stored });
        setIsPricingReady(true);
      }

      // First launch: wait for detection, but never longer than this (then CAD).
      const fallbackTimer = setTimeout(() => setIsPricingReady(true), PRICING_DETECT_TIMEOUT_MS);
      const run = ++pricingRunRef.current;
      try {
        const loginCountry =
          isAuthenticated && user ? resolveLoginCountry(user) : undefined;
        const result = await bootstrapPricingContext({
          isAuthenticated,
          loginCountry,
        });
        // Signed in (or out) while this ran: that newer lookup decides the currency.
        if (run === pricingRunRef.current) {
          applyPricingUpdate(result.userInfo, result.changed);
        }
      } catch {
        // Detection failed: show cached pricing, or CAD.
      } finally {
        clearTimeout(fallbackTimer);
        if (run === pricingRunRef.current) {
          setIsPricingReady(true);
        }
      }
    })();
  }, [applyPricingUpdate, isAuthenticated, isLoading, user]);

  // Match web logout/login: account country while signed in, IP geo as guest.
  useEffect(() => {
    if (isLoading) {
      return;
    }

    const prevAuthenticated = prevAuthenticatedRef.current;
    prevAuthenticatedRef.current = isAuthenticated;

    if (prevAuthenticated === null || prevAuthenticated === isAuthenticated) {
      return;
    }

    // The currency is about to change: show price skeletons, not the old currency's prices.
    setIsPricingReady(false);
    const fallbackTimer = setTimeout(() => setIsPricingReady(true), PRICING_DETECT_TIMEOUT_MS);
    void (async () => {
      let applied = true;
      try {
        applied = await runPricingRefresh();
      } catch {
        // Keep the current pricing.
      } finally {
        if (applied) {
          clearTimeout(fallbackTimer);
          setIsPricingReady(true);
        }
      }
    })();
  }, [isAuthenticated, isLoading, runPricingRefresh]);

  const value = useMemo(
    () => ({
      userInfo,
      pricingEpoch,
      isPricingReady,
      refreshPricing,
    }),
    [isPricingReady, pricingEpoch, refreshPricing, userInfo],
  );

  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>;
}

export function usePricing(): PricingContextValue {
  const context = useContext(PricingContext);
  if (!context) {
    throw new Error('usePricing must be used within PricingProvider');
  }
  return context;
}

export function useDisplayCurrency(): string {
  const { userInfo } = usePricing();

  if (userInfo.currency?.trim()) {
    return userInfo.currency.trim();
  }

  return 'CAD';
}
