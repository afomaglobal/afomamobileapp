import { useMemo } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { SellerStackParamList } from '../../../../app/navigation/sellerTypes';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { ManageOrder } from '../../../orders/components/ManageOrder';
import { OrderPage } from '../../../orders/components/OrderCards';
import { useRequireSeller } from '../../hooks/useRequireSeller';
import { useSellerOrderDetail } from '../hooks/useSellerOrderDetail';
import { getSellerOrderLineItems } from '../utils/sellerOrderMappers';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerOrderDetail'>;

export function SellerOrderDetailScreen({ route, navigation }: Props) {
  const { orderId, initialOrder } = route.params;
  const { isAuthorized, sellerId } = useRequireSeller(authReturnTo.sellerOrders());
  const { order, isRefreshing, error, isNotFound, refresh, reloadChanged } = useSellerOrderDetail(
    isAuthorized ? sellerId : undefined,
    orderId,
    initialOrder,
  );
  // This shop's items only.
  const shown = useMemo(() => order && { ...order, cart: getSellerOrderLineItems(order) }, [order]);

  return (
    <OrderPage
      ready={isAuthorized && Boolean(shown)}
      error={error}
      isNotFound={isNotFound}
      isRefreshing={isRefreshing}
      onRefresh={() => void refresh()}
    >
      {shown ? (
        <ManageOrder
          order={shown}
          onChanged={() => void reloadChanged()}
          onContactBuyer={() => navigation.getParent()?.navigate('Shopping', { screen: 'ChatList' })}
        />
      ) : null}
    </OrderPage>
  );
}
