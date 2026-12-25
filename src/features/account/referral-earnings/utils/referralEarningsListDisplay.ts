import type { ReferralCommissionRecord } from '../types/referralEarning';
import { formatCommissionCustomerName, formatCommissionOrderId } from '../../utils/referralEarningsDisplay';

/** "ORDER #AM261223-0001", or "SUBSCRIPTION" for a fee paid by a shop they brought. */
export function getReferralEarningLabel(record: ReferralCommissionRecord): string {
  return record.description ? 'SUBSCRIPTION' : `ORDER #${formatCommissionOrderId(record)}`;
}

/** Who bought, or which shop paid its subscription. */
export function getReferralEarningName(record: ReferralCommissionRecord): string {
  return record.description?.replace(/^Subscription: /, '') ?? formatCommissionCustomerName(record);
}
