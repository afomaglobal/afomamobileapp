interface ReceiptRow {
  label: string;
  value: string;
}

/** GET /orders/{id}/receipt — amounts are ready-to-print text in the order currency. */
export interface OrderReceipt {
  number: string;
  fileName: string;
  date: string;
  customer: string;
  paymentMethod: string;
  cancelled: boolean;
  lines: Array<{
    description: string;
    details: string[];
    quantity: number;
    unitPrice: string;
    total: string;
  }>;
  totals: ReceiptRow[];
  total: ReceiptRow;
  contact: { email: string; website: string };
}
