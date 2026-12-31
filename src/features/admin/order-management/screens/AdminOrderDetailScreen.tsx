import { useState } from 'react';
import { Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { getErrorMessage } from '../../../../services/api/errors';
import type { AdminStackParamList } from '../../navigation/adminTypes';
import { useRequireAdmin } from '../../hooks/useRequireAdmin';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { ManageOrder } from '../../../orders/components/ManageOrder';
import { OrderButton, OrderPage } from '../../../orders/components/OrderCards';
import { cancelRule } from '../../../orders/utils/orderProgress';
import { cancelAdminOrderShipment, deleteAdminOrder } from '../api/adminOrderManagementApi';
import { AdminShipmentProblem } from '../components/AdminShipmentProblem';
import { useAdminOrderDetail } from '../hooks/useAdminOrderDetail';
import { setAdminOrderSessionPatch } from '../state/adminOrderSessionPatch';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminOrderDetail'>;

export function AdminOrderDetailScreen({ route, navigation }: Props) {
  const { orderId, initialOrder } = route.params;
  const { isAuthorized } = useRequireAdmin(authReturnTo.adminOrderDetail(orderId, initialOrder));
  const { order, isRefreshing, error, isNotFound, refresh, reloadChanged, applyOrderUpdate } = useAdminOrderDetail(
    isAuthorized ? orderId : undefined,
    initialOrder,
  );
  const [cancelling, setCancelling] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const cancel = async () => {
    setCancelling(true);
    try {
      await cancelAdminOrderShipment(orderId);
      await reloadChanged();
    } catch (problem) {
      Alert.alert('Order Not Cancelled', getErrorMessage(problem, "We couldn't cancel this order. Please try again."));
    } finally {
      setCancelling(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteAdminOrder(orderId);
      setAdminOrderSessionPatch(orderId, {}); // the list reads itself again
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.replace('AdminOrderManagement');
    } catch (problem) {
      setDeleting(false);
      Alert.alert('Order Not Deleted', getErrorMessage(problem, "We couldn't delete this order. Please try again."));
    }
  };

  return (
    <OrderPage
      ready={isAuthorized && Boolean(order)}
      error={error}
      isNotFound={isNotFound}
      isRefreshing={isRefreshing}
      onRefresh={() => void refresh()}
    >
      {order ? (
        <>
          <ManageOrder
            order={order}
            admin
            onChanged={() => void reloadChanged()}
            onContactBuyer={() => navigation.getParent()?.navigate('Shopping', { screen: 'ChatList' })}
            notice={
              <AdminShipmentProblem orderId={orderId} shipments={order.unbookedShipments} onOrderUpdated={applyOrderUpdate} />
            }
          />
          {cancelRule(order).allowed ? (
            <OrderButton
              label="Cancel Order"
              kind="danger"
              loading={cancelling}
              onPress={() =>
                Alert.alert('Cancel Order', 'This cancels the whole order and its courier.', [
                  { text: 'Keep Order', style: 'cancel' },
                  { text: 'Yes, Cancel', style: 'destructive', onPress: () => void cancel() },
                ])
              }
            />
          ) : null}
          <OrderButton
            label="Delete Order"
            kind="danger"
            loading={deleting}
            disabled={cancelling}
            onPress={() =>
              Alert.alert(
                'Delete Order',
                "This deletes the order for good, also for the buyer and the seller, with its commission, seller and affiliate pay, and bookings. Nobody is paid for it anymore, and the buyer is not refunded automatically. This can't be undone.",
                [
                  { text: 'Keep Order', style: 'cancel' },
                  { text: 'Yes, Delete', style: 'destructive', onPress: () => void remove() },
                ],
              )
            }
          />
        </>
      ) : null}
    </OrderPage>
  );
}
