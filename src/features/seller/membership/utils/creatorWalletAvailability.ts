import { Platform } from 'react-native';

/**
 * My Wallet shows plan credits, listing fees and subscription payments for seller plans that are
 * sold on the website only. Keep it out of the iOS app (App Store 3.1.1).
 */
export const IS_CREATOR_WALLET_AVAILABLE = Platform.OS !== 'ios';
