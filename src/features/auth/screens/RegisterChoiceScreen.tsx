import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable } from 'react-native';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { spacing } from '../../../design-system';
import { AuthFlowScreen } from '../components/AuthFlowScreen';
import { dismissAuthFlow } from '../utils/authNavigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'RegisterChoice'>;

export function RegisterChoiceScreen({ navigation, route }: Props) {
  const { account, returnTo } = route.params ?? {};
  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    dismissAuthFlow(navigation);
  };

  /** With a Google or Apple account: connect it to the AFOMA account they have under another email. */
  const signIn = () => {
    if (account) {
      const { provider, credential } = account;
      navigation.push('Login', { connecting: { provider, credential }, returnTo });
    } else {
      navigation.navigate('Login');
    }
  };

  return (
    <AuthFlowScreen
      title={account ? 'Choose your account type' : 'Create account'}
      subtitle={
        account
          ? `You're continuing with ${account.provider}${account.hidden ? ', and your own email stays private' : ` as ${account.email}`}. Next, you check your details and you're done.`
          : 'What type of account do you want to create?'
      }
      onBack={handleBack}
      footer={
        <Pressable accessibilityRole="button" onPress={signIn}>
          <AppText variant="bodySmall" color="textSecondary" style={{ textAlign: 'center' }}>
            {account ? 'Already have an AFOMA account?' : 'Already have an account?'}{' '}
            <AppText variant="bodySmall" color="textLink" style={{ fontWeight: '600' }}>
              {account ? 'Connect it' : 'Sign in'}
            </AppText>
          </AppText>
        </Pressable>
      }
    >
      <AppButton
        label="Register as a Buyer"
        fullWidth
        size="lg"
        shape="pill"
        onPress={() => navigation.navigate('RegisterAccount', { accountType: 'buyer', account, returnTo })}
        style={{ marginTop: spacing.md }}
      />
      <AppButton
        label="Register as a Seller"
        fullWidth
        size="lg"
        shape="pill"
        variant="outline"
        onPress={() => navigation.navigate('RegisterAccount', { accountType: 'seller', account, returnTo })}
      />
      <AppButton
        label="Become an Affiliate"
        fullWidth
        size="lg"
        shape="pill"
        variant="outline"
        onPress={() => navigation.navigate('RegisterAccount', { accountType: 'affiliate', account, returnTo })}
      />
    </AuthFlowScreen>
  );
}
