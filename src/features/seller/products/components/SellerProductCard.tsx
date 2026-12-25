import type { Product } from '../../../../services/types/product';
import { ListCard, ListFix, ListLine, ListSwitch } from '../../../../components/list/ListCard';
import { getProductDisplayName, getProductImageUrl } from '../../../products/utils/productDisplay';
import { listingPrice, listingStatus, refusedText, stockLine } from '../utils/sellerListings';

export interface SellerProductCardProps {
  product: Product;
  onPress: (product: Product) => void;
  onMenuPress: (product: Product) => void;
  onQuickEdit: (product: Product, focus: 'price' | 'quantity') => void;
  onShow: (product: Product, status: 0 | 1) => void;
  isBusy?: boolean;
}

export function SellerProductCard({
  product,
  onPress,
  onMenuPress,
  onQuickEdit,
  onShow,
  isBusy = false,
}: SellerProductCardProps) {
  const name = getProductDisplayName(product) || 'Untitled product';
  const approved = product.productStatus === 'Approved';
  const shown = product.status === 1;
  const price = listingPrice(product);
  const stock = stockLine(product);
  const status = listingStatus(product);
  const refused = product.productStatus === 'Disapproved';
  const reasons = product.listing?.reasons ?? [];

  return (
    <ListCard
      title={name}
      image={getProductImageUrl(product) || null}
      dimmed={approved && !shown}
      status={refused || (approved && shown) ? null : status}
      busy={isBusy}
      onPress={() => onPress(product)}
      onMenuPress={() => onMenuPress(product)}
      end={
        approved ? (
          <ListSwitch
            value={shown}
            label={`Show ${name} in shop`}
            onChange={(on) => onShow(product, on ? 1 : 0)}
            disabled={isBusy}
          />
        ) : null
      }
      note={
        refused ? (
          <ListFix
            text={refusedText(reasons.length)}
            button="See and Fix"
            title="What to Fix"
            reasons={reasons.length ? reasons : [{ title: 'Check the listing and send it in again.' }]}
            action="Edit and Resubmit"
            onAction={() => onPress(product)}
          />
        ) : null
      }
    >
      <ListLine
        value={price}
        {...stock}
        label={`Change price${stock.hint ? ' and stock' : ''} of ${name}, ${[price, stock.hint].filter(Boolean).join(', ')}`}
        onPress={() => onQuickEdit(product, 'price')}
        disabled={isBusy}
      />
    </ListCard>
  );
}
