import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '../../services/api/errors';
import { apiGet } from '../../services/api/request';
import type { DashboardPerformance, DashboardPeriod } from './types';

export interface DashboardAnswer<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** GET `path` (null: not yet). The last answer stays while a new one loads. */
function useAnswer<T>(path: string | null, params: Record<string, string>) {
  const [state, setState] = useState<DashboardAnswer<T>>({ data: null, error: null, loading: true });
  const latest = useRef(0);
  const query = JSON.stringify(params);

  const load = useCallback(async () => {
    if (!path) {
      return;
    }
    const request = ++latest.current;
    setState((s) => ({ ...s, error: null, loading: true }));
    try {
      const data = await apiGet<T>(path, { params: JSON.parse(query) }, 'Failed to load the dashboard');
      if (request === latest.current) {
        setState({ data, error: null, loading: false });
      }
    } catch (error) {
      if (request === latest.current) {
        setState((s) => ({ data: s.data, error: getErrorMessage(error, 'Failed to load the dashboard'), loading: false }));
      }
    }
  }, [path, query]);

  useEffect(() => {
    void load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  return { ...state, load };
}

/** The two answers a dashboard is made of. `base`: "/admin-dashboard", or null while nobody is signed in. */
export function useDashboard<Overview>(base: string | null) {
  const [period, setPeriod] = useState<DashboardPeriod>('30d');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const tz = timeZone();
  const overview = useAnswer<Overview>(base ? `${base}/overview` : null, { tz });
  const performance = useAnswer<DashboardPerformance>(base ? `${base}/performance` : null, { period, tz });
  const { load: loadOverview } = overview;
  const { load: loadPerformance } = performance;

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([loadOverview(), loadPerformance()]);
    setIsRefreshing(false);
  }, [loadOverview, loadPerformance]);

  return { overview, performance, period, setPeriod, isRefreshing, refresh };
}
