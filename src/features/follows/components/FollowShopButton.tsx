import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import type { StyleProp, ViewStyle } from 'react-native';

import { AppButton } from '../../../components/ui/AppButton';
import { useAuth } from '../../auth/hooks/useAuth';
import { openAuthLogin, type AuthReturnTo } from '../../auth/utils/authNavigation';
import { resolveAuthSellerId } from '../../auth/utils/resolveAuthSellerId';
import { useFollowedShops } from '../hooks/useFollowedShops';

export interface FollowShopButtonProps {
  sellerId?: string;
  shopName: string;
  /** Where a guest lands after signing in. */
  returnTo?: AuthReturnTo;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Follow / Following for one shop. Hidden for sellers on their own shop. */
export function FollowShopButton({ sellerId, shopName, returnTo, fullWidth, style }: FollowShopButtonProps) {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { isAuthenticated, user } = useAuth();
  const { isFollowing, isPending, toggle } = useFollowedShops();

  if (!sellerId || resolveAuthSellerId(user) === sellerId) {
    return null;
  }

  const following = isAuthenticated && isFollowing(sellerId);

  return (
    <AppButton
      label={following ? 'Following' : 'Follow'}
      accessibilityLabel={following ? `Unfollow ${shopName}` : `Follow ${shopName}`}
      accessibilityState={{ selected: following }}
      variant={following ? 'outline' : 'primary'}
      shape="pill"
      fullWidth={fullWidth}
      disabled={isPending(sellerId)}
      onPress={() => (isAuthenticated ? void toggle(sellerId) : openAuthLogin(navigation, returnTo))}
      style={style}
    />
  );
}
