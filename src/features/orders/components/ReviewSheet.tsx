import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppInput } from '../../../components/ui/AppInput';
import { AppText } from '../../../components/ui/AppText';
import { BottomSheet } from '../../../components/ui/BottomSheet';
import { colors, layout, radius, spacing } from '../../../design-system';
import { getErrorMessage } from '../../../services/api/errors';
import { createReview, getCustomizedProductReviews, getProductReviews, updateReview } from '../../../services/api/reviewsApi';
import type { CartLineItem } from '../../../services/types/cart';
import type { Review } from '../../../services/types/review';
import { ownReview, reviewBody, reviewProblem, reviewVariation, STAR_ROWS, writtenOf, type WrittenReview } from '../utils/orderReview';
import { ButtonRow, OrderButton } from './OrderCards';

const FIVE = [1, 2, 3, 4, 5];

function Stars({ label, value, onChange }: { label: string; value: number; onChange: (stars: number) => void }) {
  return (
    <View style={styles.starRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="bodyMedium" style={styles.starLabel}>
        {label}
      </AppText>
      {FIVE.map((stars) => (
        <Pressable
          key={stars}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === stars }}
          accessibilityLabel={`${label}: ${stars} of 5`}
          onPress={() => onChange(stars)}
          style={({ pressed }) => [styles.star, pressed && styles.pressed]}
        >
          <Ionicons name={value >= stars ? 'star' : 'star-outline'} size={26} color={value >= stars ? colors.star : colors.borderForm} />
        </Pressable>
      ))}
    </View>
  );
}

/** The buyer's review of one ordered item: the one they wrote before, or an empty one. */
export function ReviewSheet({ line, userId, onClose }: { line: CartLineItem | null; userId?: string; onClose: () => void }) {
  const [earlier, setEarlier] = useState<Review | undefined>();
  const [written, setWritten] = useState<WrittenReview>(writtenOf());
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'saving'>('loading');
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    const productId = line?.productData?._id;
    if (!line || !productId) return;
    setEarlier(undefined);
    setWritten(writtenOf());
    setError('');
    setState('loading');
    try {
      const variation = reviewVariation(line);
      const reviews = await (variation ? getCustomizedProductReviews(productId, variation) : getProductReviews(productId));
      if (request !== requestRef.current) return;
      const own = ownReview(Array.isArray(reviews) ? reviews : [], userId);
      setEarlier(own);
      if (own) setWritten(writtenOf(own));
      setState('ready');
    } catch (problem) {
      if (request !== requestRef.current) return;
      setError(getErrorMessage(problem, "We couldn't open your review. Please try again."));
      setState('failed');
    }
  }, [line, userId]);
  useEffect(() => {
    void load();
  }, [load]);

  const change = (changes: Partial<WrittenReview>) => {
    setError('');
    setWritten((now) => ({ ...now, ...changes }));
  };

  const save = async () => {
    const problem = reviewProblem(written);
    if (problem || !line || !userId) {
      setError(problem || 'Please sign in again.');
      return;
    }
    setState('saving');
    try {
      const body = reviewBody(line, written, userId);
      await (earlier?._id ? updateReview(earlier._id, body) : createReview(body));
      onClose();
      Alert.alert(earlier ? 'Review Updated' : 'Review Posted', 'Thank you for telling others about it.');
    } catch (failure) {
      setError(getErrorMessage(failure, 'Could not save your review. Please try again.'));
      setState('ready');
    }
  };

  const saving = state === 'saving';
  const failed = state === 'failed';
  return (
    <BottomSheet
      visible={Boolean(line)}
      onClose={() => !saving && onClose()}
      title={earlier ? 'Your Review' : 'Write Review'}
      backgroundColor={colors.background}
      chromeHeight={140}
      withFields
      contentContainerStyle={styles.body}
      footer={
        <ButtonRow>
          <OrderButton label="Cancel" disabled={saving} onPress={onClose} />
          <OrderButton
            label={failed ? 'Try Again' : earlier ? 'Save Changes' : 'Post Review'}
            kind="main"
            loading={saving || state === 'loading'}
            onPress={() => void (failed ? load() : save())}
          />
        </ButtonRow>
      }
    >
      <AppText variant="bodySmall" numberOfLines={2}>
        {line?.productData?.productName ?? ''}
      </AppText>
      {failed ? null : (
        <>
          <View style={styles.stars}>
            {STAR_ROWS.map(({ key, label }) => (
              <Stars key={key} label={label} value={written[key]} onChange={(stars) => change({ [key]: stars })} />
            ))}
          </View>
          <AppInput
            tone="surface"
            label="Title"
            value={written.title}
            onChangeText={(title) => change({ title })}
            placeholder="In a few words"
            maxLength={100}
            editable={state === 'ready'}
          />
          <AppInput
            tone="surface"
            label="Your review"
            value={written.reviewText}
            onChangeText={(reviewText) => change({ reviewText })}
            placeholder="What did you like, or not?"
            multiline
            style={styles.text}
            editable={state === 'ready'}
          />
        </>
      )}
      {error ? (
        <AppText variant="bodySmall" color="error" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  stars: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.large,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  starRow: { flexDirection: 'row', alignItems: 'center' },
  starLabel: { flex: 1, fontWeight: '600' },
  star: { width: 40, height: layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  text: { minHeight: 110, textAlignVertical: 'top' },
});
