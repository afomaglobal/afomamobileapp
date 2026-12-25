import { ListCard, ListSwitch, ListText } from '../../../../components/list/ListCard';
import type { AdminSellerListItem } from '../types/adminSellerManagement';
import { isShopOn, listingsFact, sellerPlace, sellerStatus, shopName } from '../utils/adminSellerList';

export interface AdminSellerCardProps {
  seller: AdminSellerListItem;
  onPress: (seller: AdminSellerListItem) => void;
  onMenuPress: (seller: AdminSellerListItem) => void;
  onShop: (seller: AdminSellerListItem, on: boolean) => void;
  isBusy?: boolean;
}

export function AdminSellerCard({
  seller,
  onPress,
  onMenuPress,
  onShop,
  isBusy = false,
}: AdminSellerCardProps) {
  const name = shopName(seller);
  const approved = seller.status === 'Approved';
  const on = isShopOn(seller);
  const listings = listingsFact(seller);
  const place = sellerPlace(seller);

  return (
    <ListCard
      title={name}
      image={seller.storeLogo?.trim() || seller.userProfile?.trim() || null}
      dimmed={approved && !on}
      status={approved && on ? null : sellerStatus(seller)}
      busy={isBusy}
      onPress={() => onPress(seller)}
      onMenuPress={() => onMenuPress(seller)}
      end={
        approved ? (
          <ListSwitch value={on} label={`${name} shop`} onChange={(next) => onShop(seller, next)} disabled={isBusy} />
        ) : null
      }
    >
      <ListText>{listings}</ListText>
      {place ? <ListText>{place}</ListText> : null}
    </ListCard>
  );
}
