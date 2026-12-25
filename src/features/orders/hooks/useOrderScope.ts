import { useEffect, useState } from 'react';

import { orderScopeGroups, type OrderScope } from '../utils/orderScope';

const ALL: OrderScope = {};

/** The orders a list was opened for (its route's params), until the person takes that off. */
export function useOrderScope(params: OrderScope = ALL) {
  const [scope, setScope] = useState(params);

  // Opened again from somewhere else.
  useEffect(() => {
    setScope(params);
  }, [params]);

  return { scope, scopeGroups: orderScopeGroups(scope, setScope) };
}
