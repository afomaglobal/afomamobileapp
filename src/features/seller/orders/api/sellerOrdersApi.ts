import { apiGet } from '../../../../services/api/request';
import type {
  GetSellerOrdersParams,
  SellerOrderDetail,
  SellerOrderDetailResponse,
  SellerOrdersListResponse,
} from '../types/sellerOrder';

export async function getSellerOrdersPage(
  sellerId: string,
  params: GetSellerOrdersParams = {},
): Promise<SellerOrdersListResponse> {
  return apiGet<SellerOrdersListResponse>(
    `/orders/sellerData/${encodeURIComponent(sellerId)}`,
    { params },
    'Failed to load seller orders',
  );
}

export async function getSellerOrderDetail(
  sellerId: string,
  orderId: string,
): Promise<SellerOrderDetail> {
  const response = await apiGet<SellerOrderDetailResponse>(
    `/orders/single/${encodeURIComponent(sellerId)}/${encodeURIComponent(orderId)}`,
    undefined,
    'Failed to load order',
  );

  const order = response.orders;
  if (!order?._id) {
    throw new Error('Order not found');
  }

  return order;
}
