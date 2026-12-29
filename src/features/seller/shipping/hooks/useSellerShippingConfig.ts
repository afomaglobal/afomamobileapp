import { useCallback, useEffect, useRef, useState } from 'react';

import { getSellerProfileCache, setSellerProfileCache } from '../../../../services/cache/screenCache';
import { mergeProfileSetupFromShippingConfig } from '../utils/sellerProfileShippingSetup';
import { mergeSellerProfileProgress } from '../../utils/mergeSellerProfileProgress';
import { getErrorMessage } from '../../../../services/api/errors';
import { getSellerProfile } from '../../../../services/api/sellersApi';
import type { SellerProfile } from '../../types/sellerProfile';
import { getSellerShippingConfig, saveSellerShippingConfig } from '../api/sellerShippingApi';
import {
  canEnableDomesticAfomaShipping,
  type SellerShippingConfig,
  type SellerShippingFormState,
} from '../types/sellerShipping';
import {
  buildShippingSavePayload,
  emptySellerShippingFormState,
  fetchCurrencyToCadRate,
  savedRateForCurrency,
  shippingConfigToFormState,
  validateShippingForm,
} from '../utils/sellerShippingMappers';

interface UseSellerShippingConfigOptions {
  includeProfileSetup?: boolean;
}

export function useSellerShippingConfig(
  sellerId?: string,
  { includeProfileSetup = true }: UseSellerShippingConfigOptions = {},
) {
  const [config, setConfig] = useState<SellerShippingConfig | null>(null);
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [form, setForm] = useState<SellerShippingFormState>(emptySellerShippingFormState());
  const [conversionRateCad, setConversionRateCad] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const formRef = useRef(form);
  formRef.current = form;
  /** The form as last loaded or saved, to tell whether there are unsaved changes. */
  const savedFormRef = useRef(JSON.stringify(form));

  const applyCurrencyRate = useCallback(async (currency: string, existingRate?: number | string) => {
    const normalized = currency.trim().toLowerCase();
    if (!normalized || normalized === 'cad') {
      setConversionRateCad(1);
      return 1;
    }

    const parsedExisting = Number(existingRate);
    if (Number.isFinite(parsedExisting) && parsedExisting > 0) {
      setConversionRateCad(parsedExisting);
      return parsedExisting;
    }

    try {
      const rate = await fetchCurrencyToCadRate(currency);
      setConversionRateCad(rate);
      return rate;
    } catch {
      setConversionRateCad(Number(existingRate) || 1);
      return Number(existingRate) || 1;
    }
  }, []);

  const load = useCallback(async () => {
    if (!sellerId) {
      setConfig(null);
      setProfile(null);
      setForm(emptySellerShippingFormState());
      setError(null);
      setIsLoading(false);
      setHasLoaded(false);
      return;
    }

    setIsLoading(true);
    setHasLoaded(false);
    setError(null);

    try {
      const [shippingConfig, sellerProfile] = await Promise.all([
        getSellerShippingConfig(sellerId),
        getSellerProfile(sellerId),
      ]);

      setConfig(shippingConfig);
      setProfile(sellerProfile);
      const loadedForm = shippingConfigToFormState(shippingConfig);
      savedFormRef.current = JSON.stringify(loadedForm);
      setForm(loadedForm);
      await applyCurrencyRate(
        shippingConfig.currency || 'ngn',
        shippingConfig.conversion_rate,
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load shipping configuration'));
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, [applyCurrencyRate, sellerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateForm = useCallback((updater: (current: SellerShippingFormState) => SellerShippingFormState) => {
    setForm((current) => updater(current));
    setSaveSuccessMessage(null);
    setSaveError(null);
  }, []);

  const changeCurrency = useCallback(
    async (currency: string) => {
      updateForm((current) => ({ ...current, currency }));
      await applyCurrencyRate(currency);
    },
    [applyCurrencyRate, updateForm],
  );

  /** Back from the address form: the new address shows, and unsaved shipping changes stay. */
  const refreshProfile = useCallback(async () => {
    if (!sellerId) return;
    try {
      const fresh = await getSellerProfile(sellerId);
      setProfile((current) => ({ ...current, ...fresh }));
    } catch {
      // The page keeps what it has; the server checks the address again on save.
    }
  }, [sellerId]);

  const save = useCallback(async (): Promise<SellerProfile | null> => {
    if (!sellerId) {
      setSaveError('Seller ID unavailable.');
      return null;
    }

    // As on the website: domestic AFOMA Shipping is dropped when the store's country can't use it.
    const currentForm = canEnableDomesticAfomaShipping(profile?.countryCode)
      ? formRef.current
      : { ...formRef.current, domestic: { ...formRef.current.domestic, afoma_shipping: false } };
    const validation = validateShippingForm(currentForm, profile?.countryCode);
    if (!validation.valid) {
      setSaveError(validation.message ?? 'Fix the shipping configuration before saving.');
      return null;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccessMessage(null);

    try {
      // A changed currency gets a fresh rate: the saved one is for the old currency.
      const savedRate = savedRateForCurrency(
        currentForm.currency,
        config?.currency,
        config?.conversion_rate,
      );
      const rate =
        savedRate ??
        (currentForm.currency.trim().toLowerCase() === 'cad'
          ? 1
          : await fetchCurrencyToCadRate(currentForm.currency));
      setConversionRateCad(rate);

      const payload = buildShippingSavePayload({
        form: currentForm,
        sellerId,
        existingConfig: config,
        conversionRateCad: rate,
        includeProfileSetup,
      });

      const saved = await saveSellerShippingConfig(payload);
      const sellerProfile = await getSellerProfile(sellerId);
      const cachedProfile = getSellerProfileCache(sellerId);
      const refreshedProfile = mergeProfileSetupFromShippingConfig(
        mergeSellerProfileProgress(cachedProfile ?? profile, {
          ...sellerProfile,
          shippingConfigId: saved,
        }),
      );

      setConfig(saved);
      setProfile(refreshedProfile);
      setSellerProfileCache(sellerId, refreshedProfile);
      const savedForm = shippingConfigToFormState(saved);
      savedFormRef.current = JSON.stringify(savedForm);
      formRef.current = savedForm;
      setForm(savedForm);

      const newRate = Number(saved.conversion_rate);
      if (Number.isFinite(newRate) && newRate > 0) {
        setConversionRateCad(newRate);
      }

      setSaveSuccessMessage('Shipping configuration saved.');
      return refreshedProfile;
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Failed to save shipping configuration'));
      return null;
    } finally {
      setIsSaving(false);
    }
  }, [applyCurrencyRate, config, conversionRateCad, includeProfileSetup, profile?.countryCode, sellerId]);

  /** Unsaved changes, checked when leaving (reads the latest form, also right after a save). */
  const hasUnsavedChanges = useCallback(
    () => JSON.stringify(formRef.current) !== savedFormRef.current,
    [],
  );

  return {
    hasUnsavedChanges,
    config,
    profile,
    form,
    conversionRateCad,
    isLoading,
    hasLoaded,
    isSaving,
    error,
    saveError,
    saveSuccessMessage,
    updateForm,
    changeCurrency,
    refreshProfile,
    save,
    reload: load,
    setSaveError,
    setSaveSuccessMessage,
  };
}
