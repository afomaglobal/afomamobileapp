import { useCallback, useEffect, useState } from 'react';

import { getErrorMessage } from '../../../services/api/errors';
import { fetchServiceVerticals, fetchServiceVerticalBySlug } from '../api/servicesApi';
import type { ServiceSubcategory, ServiceVertical } from '../types/service';
import { rememberServiceVerticals } from '../utils/serviceCategoryConfig';

/**
 * Service vertical + subcategory options for the seller service form. The form sets the slug from
 * the chosen category; with only one category the wizard chooses it.
 */
export function useServiceVerticalPicker(initialVerticalSlug = '') {
  const [verticals, setVerticals] = useState<ServiceVertical[]>([]);
  const [verticalSlug, setVerticalSlug] = useState(initialVerticalSlug);
  const [subcategories, setSubcategories] = useState<ServiceSubcategory[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadVerticals = useCallback(async () => {
    try {
      const list = await fetchServiceVerticals();
      rememberServiceVerticals(list);
      setVerticals(list);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load service categories'));
    }
  }, []);

  const loadSubcategories = useCallback(async (slug: string) => {
    try {
      const detail = await fetchServiceVerticalBySlug(slug);
      setSubcategories(detail.subcategories ?? []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load subcategories'));
      setSubcategories([]);
    }
  }, []);

  useEffect(() => {
    void loadVerticals();
  }, [loadVerticals]);

  useEffect(() => {
    if (verticalSlug) {
      void loadSubcategories(verticalSlug);
    } else {
      // No category chosen yet: no subcategories to offer.
      setSubcategories([]);
    }
  }, [loadSubcategories, verticalSlug]);

  return {
    verticals,
    verticalSlug,
    setVerticalSlug,
    subcategories,
    error,
    reload: loadVerticals,
  };
}
