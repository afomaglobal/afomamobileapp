import type { OrderReceipt } from '../../../services/types/orderReceipt';
import { RECEIPT_LOGO } from './orderReceiptLogo';

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Same layout as the web receipt (afomaFrontend lib/orderReceiptPdf.js). Amounts come from the server. */
export function buildReceiptHtml(receipt: OrderReceipt): string {
  const info = [
    `Date: ${receipt.date}`,
    receipt.customer ? `Customer: ${receipt.customer}` : '',
    receipt.paymentMethod ? `Payment: ${receipt.paymentMethod}` : '',
    receipt.cancelled ? 'Order cancelled' : '',
  ]
    .filter(Boolean)
    .map((row) => `<div>${escapeHtml(row)}</div>`)
    .join('');

  const lines = receipt.lines
    .map(
      (line) => `<tr>
        <td>${escapeHtml(line.description)}${line.details
          .map((detail) => `<div class="detail">${escapeHtml(detail)}</div>`)
          .join('')}</td>
        <td class="number">${escapeHtml(line.quantity)}</td>
        <td class="number">${escapeHtml(line.unitPrice)}</td>
        <td class="number">${escapeHtml(line.total)}</td>
      </tr>`,
    )
    .join('');

  const totals = receipt.totals
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.label)}</td><td class="number">${escapeHtml(row.value)}</td></tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { margin: 42pt; }
  body { margin: 0; font-family: Montserrat, Helvetica, Arial, sans-serif; font-size: 10pt; color: #000; }
  .logo { width: 130pt; display: block; }
  .info { text-align: right; margin: 40pt 0 44pt; line-height: 1.6; }
  .info strong { font-size: 12pt; }
  table { width: 100%; border-collapse: collapse; border-top: 1.5pt solid #d4d4d4; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th, td { padding: 10pt 8pt; border-bottom: 0.6pt solid #d4d4d4; text-align: left; vertical-align: top; }
  td { color: #6b6b6b; word-break: break-word; }
  .number { text-align: right; white-space: nowrap; }
  .detail { font-size: 8pt; margin-top: 3pt; }
  .totals { width: 55%; margin: 30pt 0 0 auto; page-break-inside: avoid; }
  .total td { color: #000; font-weight: bold; }
  .contact { margin-top: 60pt; line-height: 1.5; page-break-inside: avoid; }
</style>
</head>
<body>
  <img class="logo" src="${RECEIPT_LOGO}" alt="afoma" />
  <div class="info"><strong>ORDER NO: ${escapeHtml(receipt.number)}</strong>${info}</div>
  <table>
    <thead><tr>
      <th>Description / Product</th><th class="number">Qty</th><th class="number">Price</th><th class="number">Total</th>
    </tr></thead>
    <tbody>${lines}</tbody>
  </table>
  <table class="totals">
    ${totals}
    <tr class="total"><td>${escapeHtml(receipt.total.label)}</td><td class="number">${escapeHtml(receipt.total.value)}</td></tr>
  </table>
  <div class="contact">
    Email: ${escapeHtml(receipt.contact.email)}<br />
    Website: ${escapeHtml(receipt.contact.website)}
  </div>
</body>
</html>`;
}
