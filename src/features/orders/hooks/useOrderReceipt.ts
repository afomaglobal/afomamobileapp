import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { getErrorMessage } from '../../../services/api/errors';
import { getOrderReceipt } from '../../../services/api/ordersApi';
import { openHtmlShippingLabel as openHtmlAsPdf } from '../../seller/orders/utils/sellerOrderShippingDocuments';
import { buildReceiptHtml } from '../utils/orderReceiptHtml';

/** Saves the order's receipt as a PDF and opens it (share sheet on iOS). */
export function useOrderReceipt(orderId: string) {
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);

  const downloadReceipt = useCallback(async () => {
    setIsDownloadingReceipt(true);
    try {
      const receipt = await getOrderReceipt(orderId);
      await openHtmlAsPdf(buildReceiptHtml(receipt), receipt.fileName);
    } catch (err) {
      Alert.alert(
        'Receipt not downloaded',
        getErrorMessage(err, "We couldn't download your receipt. Please try again."),
      );
    } finally {
      setIsDownloadingReceipt(false);
    }
  }, [orderId]);

  return { downloadReceipt, isDownloadingReceipt };
}
