import { useState } from 'react';

import { countOf, countText } from '../dashboardFigures';
import type { ShopsToWatch, ShopToWatch } from '../types';
import { Choices } from './Choices';
import { RowsPanel } from './DashboardParts';

type Kind = keyof ShopsToWatch;

const KINDS: Array<{ value: Kind; label: string; note: string; unit: [string, string]; empty: string }> = [
  { value: 'late', label: 'Late', note: 'Orders not sent for over 48 hours', unit: ['order', 'orders'], empty: 'No shop is late with an order.' },
  {
    value: 'cancelled',
    label: 'Cancelled',
    note: 'Two or more cancelled orders in the last 30 days',
    unit: ['order', 'orders'],
    empty: 'No shop had two cancelled orders.',
  },
  {
    value: 'quiet',
    label: 'No Sales',
    note: 'Live listings, but nothing sold in the last 30 days',
    unit: ['listing', 'listings'],
    empty: 'Every shop with live listings sold something.',
  },
];

/** The shops an admin should look at; the same words as the website (components/dashboard/ShopsToWatch.jsx). */
export function ShopsToWatchPanel({ shops, onOpen }: { shops: ShopsToWatch; onOpen: (kind: Kind, shop: ShopToWatch) => void }) {
  // Opens on the first kind that has any.
  const [chosen, setChosen] = useState<Kind>(() => (KINDS.find(({ value }) => shops[value].count) ?? KINDS[0]).value);
  const kind = KINDS.find(({ value }) => value === chosen) ?? KINDS[0];
  const { rows, count } = shops[kind.value];

  return (
    <RowsPanel
      title="Shops that need attention"
      choices={
        <Choices
          options={KINDS.map(({ value, label }) => ({ value, label: `${label} (${countText(shops[value].count)})` }))}
          value={chosen}
          onChange={setChosen}
        />
      }
      note={count > rows.length ? `${kind.note}. The first ${rows.length} of ${countText(count)}.` : kind.note}
      rows={rows.map((shop) => ({
        key: shop.id,
        label: shop.name,
        value: countOf(shop.value, ...kind.unit),
        onPress: () => onOpen(kind.value, shop),
      }))}
      empty={kind.empty}
    />
  );
}
