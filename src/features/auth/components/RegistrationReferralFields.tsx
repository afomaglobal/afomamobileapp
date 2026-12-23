import { StyleSheet, View } from 'react-native';

import { SelectField } from '../../../components/forms';
import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { spacing } from '../../../design-system';
import {
  REFERRAL_SOURCE_OPTIONS,
  SOCIAL_MEDIA_OPTIONS,
} from '../constants/registrationOptions';
import type { RegistrationFormValues } from '../types/registration';

export interface RegistrationReferralFieldsProps {
  values: Pick<
    RegistrationFormValues,
    'referralSource' | 'affiliateCode' | 'socialMedia' | 'socialMediaHandle'
  >;
  errors?: Partial<
    Record<'referralSource' | 'affiliateCode' | 'socialMedia' | 'socialMediaHandle', string>
  >;
  onChange: <K extends keyof RegistrationFormValues>(field: K, value: RegistrationFormValues[K]) => void;
  disabled?: boolean;
  showSocialFields?: boolean;
  /** New sellers: ask for the code of the affiliate who invited them (they earn on the shop's sales). */
  askAffiliate?: boolean;
  /** Whose code it is, once known. */
  invitedBy?: string;
  onAffiliateCodeBlur?: () => void;
}

export function RegistrationReferralFields({
  values,
  errors = {},
  onChange,
  disabled = false,
  showSocialFields = true,
  askAffiliate = false,
  invitedBy,
  onAffiliateCodeBlur,
}: RegistrationReferralFieldsProps) {
  return (
    <View style={styles.container}>
      <SelectField
        label="How did you hear about us? (optional)"
        value={values.referralSource}
        options={REFERRAL_SOURCE_OPTIONS}
        onChange={(next) => onChange('referralSource', next)}
        placeholder="Select an option"
        error={errors.referralSource}
        disabled={disabled}
        modalTitle="How did you hear about us?"
      />

      {askAffiliate ? (
        <View style={styles.affiliate}>
          <AppInput
            label="Affiliate code (optional)"
            value={values.affiliateCode}
            onChangeText={(next) => onChange('affiliateCode', next.toUpperCase())}
            onBlur={onAffiliateCodeBlur}
            error={errors.affiliateCode}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={20}
            editable={!disabled}
          />
          {errors.affiliateCode ? null : (
            <AppText variant="bodySmall" color="textSecondary" accessibilityLiveRegion="polite">
              {invitedBy ? `Invited by ${invitedBy}` : 'If an AFOMA affiliate invited you, enter their code.'}
            </AppText>
          )}
        </View>
      ) : null}

      {showSocialFields ? (
        <>
          <SelectField
            label="Social media"
            value={values.socialMedia}
            options={SOCIAL_MEDIA_OPTIONS}
            onChange={(next) => onChange('socialMedia', next)}
            placeholder="Select social media"
            error={errors.socialMedia}
            disabled={disabled}
            modalTitle="Social media"
          />
          <AppInput
            label="Social media handle"
            value={values.socialMediaHandle}
            onChangeText={(next) => onChange('socialMediaHandle', next)}
            error={errors.socialMediaHandle}
            autoCapitalize="none"
            editable={!disabled}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  affiliate: {
    gap: spacing.xs,
  },
});
