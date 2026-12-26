import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { AuthStackParamList } from '../../../app/navigation/types';
import { AuthFlowScreen } from '../components/AuthFlowScreen';
import { NewPasswordForm } from '../components/NewPasswordForm';
import { completeAuthNavigation } from '../utils/authNavigation';

type Props = NativeStackScreenProps<AuthStackParamList, 'NewPassword'>;

/** After Forgot Password. */
export function NewPasswordScreen({ navigation, route }: Props) {
  const { email, otpToken, returnTo } = route.params;
  return (
    <AuthFlowScreen
      title="Set a New Password"
      subtitle={`We sent a 6-digit code to ${email}. Your other devices will be signed out.`}
      onBack={() => navigation.goBack()}
    >
      <NewPasswordForm
        sent={{ email, otpToken }}
        submitLabel="Save and Sign In"
        onDone={() => completeAuthNavigation(navigation, returnTo)}
      />
    </AuthFlowScreen>
  );
}
