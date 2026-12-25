import { ListCard, ListFix, ListLine, ListSwitch, ListText } from '../../../../components/list/ListCard';
import { getProductImageUrl } from '../../../products/utils/productDisplay';
import { adminPrice, listingSeller, listingStatus, refusedText, stockLine } from '../../../seller/products/utils/sellerListings';
import type { AdminProductListItem } from '../types/adminProductManagement';

export interface AdminProductCardProps {
  product: AdminProductListItem;
  onPress: (product: AdminProductListItem) => void;
  onMenuPress: (product: AdminProductListItem) => void;
  onShow: (product: AdminProductListItem, status: 0 | 1) => void;
  isBusy?: boolean;
}

export function AdminProductCard({
  product,
  onPress,
  onMenuPress,
  onShow,
  isBusy = false,
}: AdminProductCardProps) {
  const name = product.productName?.trim() || 'Untitled product';
  const approved = product.productStatus === 'Approved';
  const shown = product.status === 1;
  const seller = listingSeller(product);
  const reasons = product.listing?.reasons ?? [];

  return (
    <ListCard
      title={name}
      image={getProductImageUrl(product) || null}
      dimmed={approved && !shown}
      status={(approved && shown) || reasons.length ? null : listingStatus(product, true)}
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
        reasons.length ? (
          <ListFix text={refusedText(reasons.length, 'reason', '')} button="See Why" title="Not Approved" reasons={reasons} />
        ) : null
      }
    >
      <ListLine value={adminPrice(product).value} {...stockLine(product)} />
      {seller ? <ListText>{seller}</ListText> : null}
    </ListCard>
  );
}
