import { sortShippingOptionsByRate } from '../../checkout/utils/formatShippingOption';

/** So many are shown at once; the others behind "Show More". Same as the website's cart. */
const SHOWN = 3;

/** One shop's choices, cheapest first. The chosen one is always there, also when it isn't one of the cheapest. */
export function shippingChoices<T extends { id: string; rate: number }>(options: T[], chosenId: string, all: boolean) {
  const sorted = sortShippingOptionsByRate(options);
  const shown = sorted.filter((option, index) => all || index < SHOWN || option.id === chosenId);
  const cheapestId = sorted.length > 1 && sorted[0].rate < sorted[1].rate ? sorted[0].id : '';
  return { shown, hidden: sorted.length - shown.length, cheapestId };
}
