/** User-facing copy when Apple Pay cannot be used on this device (Wallet / Stripe support). */

export function applePayUnavailablePickerSubtitle(showKorapay: boolean): string {
  return showKorapay
    ? 'Set up Apple Pay in Wallet, or choose Korapay below.'
    : 'Set up Apple Pay in Wallet, or choose another payment method.';
}

export function applePayUnavailableCheckoutNotice(showKorapay: boolean): string {
  return showKorapay
    ? 'Apple Pay needs a card in Wallet. Choose Korapay to complete checkout.'
    : 'Apple Pay needs a card in Wallet. Choose another payment method.';
}