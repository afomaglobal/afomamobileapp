/** Maps Stripe SDK errors to clearer checkout messages. */
export function formatStripeCheckoutError(message: string | undefined, fallback: string): string {
  const normalized = message?.trim() ?? '';

  if (/no such payment.?intent/i.test(normalized)) {
    // Stripe keys from different accounts: a setup problem, not something the buyer can fix.
    return "Card payment couldn't be started. Please try again or choose another payment method.";
  }

  return normalized || fallback;
}
