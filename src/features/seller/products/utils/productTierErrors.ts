import { ApiError, getErrorMessage } from '../../../../services/api/errors';
import type { MembershipPriceQuote } from '../../membership/types/sellerMembership';

export type ProductTierErrorCode =
  | 'LISTING_FEE_REQUIRED'
  | 'CATALOG_LIMIT'
  | 'TRIAL_CATALOG_LIMIT'
  | 'MONTHLY_LISTING_CAP'
  | 'SUBSCRIPTION_REQUIRED'
  | 'SELLING_PAUSED'
  | 'SELLER_NOT_FOUND';

export interface ProductTierGateError {
  code: ProductTierErrorCode;
  message: string;
  statusCode?: number;
  listingFee?: MembershipPriceQuote & {
    required?: boolean;
    listingRenewalMonths?: number | null;
  };
  maxActiveProducts?: number;
  activeCount?: number;
  membershipTier?: string;
  monthlyNewListingAllowance?: number;
  listingCreditsUsedThisMonth?: number;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readListingFee(value: unknown): ProductTierGateError['listingFee'] | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const record = value as Record<string, unknown>;
  const amountCad = readNumber(record.amountCad);
  const amountLocal = readNumber(record.amountLocal);
  const currency = typeof record.currency === 'string' ? record.currency : undefined;

  if (amountCad == null || amountLocal == null || !currency) {
    return undefined;
  }

  return {
    amountCad,
    amountLocal,
    currency,
    conversionRate: readNumber(record.conversionRate) ?? 1,
    required: record.required === true,
    listingRenewalMonths: readNumber(record.listingRenewalMonths) ?? null,
  };
}

export function parseProductTierError(error: unknown): ProductTierGateError | null {
  if (!(error instanceof ApiError) || !error.data) {
    return null;
  }

  const code = error.data.code;
  if (typeof code !== 'string') {
    return null;
  }

  const message =
    typeof error.data.message === 'string' && error.data.message.length > 0
      ? error.data.message
      : error.message;

  return {
    code: code as ProductTierErrorCode,
    message,
    statusCode: error.statusCode,
    listingFee: readListingFee(error.data.listingFee),
    maxActiveProducts: readNumber(error.data.maxActiveProducts),
    activeCount: readNumber(error.data.activeCount),
    membershipTier:
      typeof error.data.membershipTier === 'string' ? error.data.membershipTier : undefined,
    monthlyNewListingAllowance: readNumber(error.data.monthlyNewListingAllowance),
    listingCreditsUsedThisMonth: readNumber(error.data.listingCreditsUsedThisMonth),
  };
}

/** Backend messages may mention payment or upgrading; never show those in the apps. */
const PLAN_STEERING_PATTERN =
  /website|on the web|afomamarketplace|\bupgrade|choose a plan|\bplans?\b|subscri|membership|listing fee|\bpay\b|payment|pay before|free trial/i;

const NEUTRAL_LISTING_MESSAGE = "This listing can't be published right now.";

/**
 * User-facing copy for listing gate errors in the mobile apps. Must stay neutral: no prices,
 * payment prompts, or directions to purchase elsewhere (App Store 3.1.1).
 */
export function getProductTierUserMessage(error: ProductTierGateError): string {
  switch (error.code) {
    case 'LISTING_FEE_REQUIRED':
      return "This listing can't be published from the app.";
    case 'CATALOG_LIMIT':
      return error.maxActiveProducts != null
        ? `You've reached your limit of ${error.maxActiveProducts} active products.`
        : "You've reached your active product limit.";
    case 'TRIAL_CATALOG_LIMIT':
      return "Onboarding has ended, so new listings can't be published right now.";
    case 'MONTHLY_LISTING_CAP':
      return "You've reached this month's new listing allowance.";
    case 'SUBSCRIPTION_REQUIRED':
      return "Your seller account isn't active, so new listings can't be published right now.";
    case 'SELLING_PAUSED':
      return 'Selling is paused on your account, so new listings can\'t be published right now.';
    default: {
      const raw = error.message?.trim() ?? '';
      if (!raw || PLAN_STEERING_PATTERN.test(raw)) {
        return NEUTRAL_LISTING_MESSAGE;
      }
      return raw;
    }
  }
}

/**
 * Message for any failed listing action (save, submit, activate). Plan/limit errors get the
 * neutral copy above; any other server text that mentions plans or paying is replaced too, so
 * the apps never repeat web-only wording such as "upgrade your plan" (App Store 3.1.1).
 */
export function getSellerListingErrorMessage(error: unknown, fallback: string): string {
  const tierError = parseProductTierError(error);
  if (tierError) {
    return getProductTierUserMessage(tierError);
  }
  const message = getErrorMessage(error, fallback);
  return PLAN_STEERING_PATTERN.test(message) ? NEUTRAL_LISTING_MESSAGE : message;
}
