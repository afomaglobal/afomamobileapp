import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { ApiError, getErrorMessage } from '../../../../services/api/errors';
import { formatCodeMoney } from '../../../../utils/currencyFormat';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { ScrollableOrderStatusTabs } from '../../../orders/components/ScrollableOrderStatusTabs';
import { AdminCommissionCardSkeleton } from '../../commission/components/AdminCommissionCardSkeleton';
import { useRequireFullAccess } from '../../hooks/useRequireFullAccess';
import { getPayoutsToRelease, postReleasePayout } from '../api/payoutReleaseApi';
import type { PayoutsToRelease, ReleasePayee, ReleasePayeeType, ReleaseResult } from '../types/payoutRelease';
import {
  canRelease,
  releaseAll,
  releaseByDefault,
  releaseQuestion,
  releaseSummary,
  releaseTotals,
  whereTo,
} from '../utils/payoutRelease';

type TypeFilter = '' | ReleasePayeeType;

const TYPE_TABS: { value: TypeFilter; label: string }[] = [
  { value: '', label: 'Everyone' },
  { value: 'seller', label: 'Sellers' },
  { value: 'affiliate', label: 'Affiliates' },
  { value: 'referral', label: 'Referrals' },
];
const TYPE_LABEL: Record<ReleasePayeeType, string> = { seller: 'Seller', affiliate: 'Affiliate', referral: 'Referral' };
const SKELETON_ITEMS = ['p1', 'p2', 'p3'] as const;

/** An answer of the server says what happened; without one the money may be on its way. */
const problemText = (error: unknown): string =>
  error instanceof ApiError && error.statusCode
    ? getErrorMessage(error)
    : "We got no answer, so we can't tell if this was sent. Refresh the list before trying again.";

/** One line of a sum; `sum` is the line under it. */
function TotalLine({ label, note, value, sum = false }: { label: string; note?: string; value: string; sum?: boolean }) {
  return (
    <View style={[styles.titleRow, sum && styles.sumRow]}>
      <View style={styles.name}>
        <AppText variant={sum ? 'label' : 'bodySmall'} color={sum ? undefined : 'textSecondary'}>
          {label}
        </AppText>
        {note ? (
          <AppText variant="caption" color="textSecondary">
            {note}
          </AppText>
        ) : null}
      </View>
      <AppText variant={sum ? 'label' : 'bodySmall'}>{value}</AppText>
    </View>
  );
}

/** Everyone who can be paid now. The admin selects who to pay; the payouts are sent one by one. */
export function AdminReleasePayoutsScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthorized, isLoading: isGateLoading } = useRequireFullAccess(authReturnTo.adminReleasePayouts());
  const [data, setData] = useState<PayoutsToRelease | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [type, setType] = useState<TypeFilter>('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState<ReleaseResult[]>([]);
  const busy = useRef(false); // a fast double tap comes before the button is disabled
  const stop = useRef(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const next = await getPayoutsToRelease();
      setData(next);
      setPicked(new Set(next.people.filter(releaseByDefault).map((p) => p.id)));
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load the payouts. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      void load();
    }
  }, [isAuthorized, load]);

  // Leaving the screen: the payout under way is finished, no other is started.
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );

  const people = data?.people ?? [];
  const rows = people.filter((p) => !type || p.type === type);
  const chosen = people.filter((p) => picked.has(p.id));
  const totals = releaseTotals(people, picked, data?.balances);
  const short = totals.filter((t) => t.short).map((t) => t.currency);
  const open = rows.filter(canRelease);
  const allPicked = open.length > 0 && open.every((p) => picked.has(p.id));
  const isReleasing = progress !== null;

  const pick = (list: ReleasePayee[], on: boolean) => {
    setPicked((before) => {
      const next = new Set(before);
      for (const { id } of list) {
        if (on) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  };

  const release = async () => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    stop.current = false;
    setFailed([]);
    setProgress({ done: 0, total: chosen.length });
    const results = await releaseAll(chosen, postReleasePayout, {
      errorText: problemText,
      onResult: (sofar) => setProgress({ done: sofar.length, total: chosen.length }),
      stopped: () => stop.current,
    });
    setProgress(null);
    setFailed(results.filter((r) => !r.ok));
    busy.current = false;
    const left = chosen.length - results.length;
    Alert.alert('Release Finished', `${releaseSummary(results)}${left ? `. ${left} not started` : ''}.`);
    void load();
  };

  const ask = () => {
    const toCheck = chosen.filter((p) => p.warnings.length).map((p) => p.name);
    Alert.alert(
      'Release Payouts',
      [
        releaseQuestion(chosen),
        short.length ? `There isn't enough ${short.join(', ')} in Korapay for all of them, so some will not be sent.` : '',
        toCheck.length ? `Please look at these first: ${toCheck.join(', ')}. They have a warning in the list.` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Release Now', onPress: () => void release() },
      ],
    );
  };

  const showOrders = (person: ReleasePayee) =>
    Alert.alert(
      person.name,
      person.orders
        .map((o) => `${o.orderNo ? `Order ${o.orderNo}` : o.title || 'Seller reward'}: ${formatCodeMoney(o.amount, o.currency)}`)
        .join('\n'),
    );

  const renderItem = ({ item }: { item: ReleasePayee }) => {
    const isOpen = canRelease(item);
    const isPicked = picked.has(item.id);
    return (
      <AppCard variant="flat" style={styles.card}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Pay ${item.name}, ${formatCodeMoney(item.amount, item.currency)}`}
          accessibilityState={{ checked: isPicked, disabled: !isOpen || isReleasing }}
          disabled={!isOpen || isReleasing}
          onPress={() => pick([item], !isPicked)}
          style={styles.row}
        >
          <Ionicons
            name={isPicked ? 'checkbox' : 'square-outline'}
            size={24}
            color={isOpen ? colors.primary : colors.border}
          />
          <View style={styles.copy}>
            <View style={styles.titleRow}>
              <AppText variant="label" style={styles.name}>
                {item.name}
              </AppText>
              <AppText variant="label">{formatCodeMoney(item.amount, item.currency)}</AppText>
            </View>
            <AppText variant="caption" color="textMuted">
              {TYPE_LABEL[item.type]}
            </AppText>
            <AppText variant="bodySmall" color="textSecondary">
              {whereTo(item)}
            </AppText>
            {item.warnings.map((warning) => (
              <AppText key={warning} variant="caption" style={styles.warningText}>
                {warning}
              </AppText>
            ))}
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => showOrders(item)} hitSlop={8} style={styles.orders}>
          <AppText variant="bodySmall" color="textLink">
            {item.orders.length} {item.orders.length === 1 ? 'Order' : 'Orders'}
          </AppText>
        </Pressable>
      </AppCard>
    );
  };

  const header = (
    <View style={styles.header}>
      <AppText variant="bodySmall" color="textSecondary">
        Everyone who can be paid now: sellers, affiliates and earlier referrals, for delivered orders.
      </AppText>

      {totals.map((t) => (
        <AppCard key={t.currency} variant="flat" style={[styles.card, t.short && styles.attention]}>
          <View style={styles.sendingRow}>
            <AppText variant="label">Sending now</AppText>
            <AppText variant="h3">{formatCodeMoney(t.sending, t.currency)}</AppText>
          </View>
          <TotalLine label="Not sending yet" note={t.why} value={formatCodeMoney(t.later, t.currency)} />
          <TotalLine sum label="Total owed" value={formatCodeMoney(t.owed, t.currency)} />
          {t.available !== null && t.left !== null ? (
            <>
              <AppText variant="caption" color="textSecondary" style={styles.accountTitle}>
                Your Korapay account
              </AppText>
              <TotalLine label="Available now" value={formatCodeMoney(t.available, t.currency)} />
              <TotalLine label="Sending now" value={`- ${formatCodeMoney(t.sending, t.currency)}`} />
              {t.short ? (
                <TotalLine sum label="Missing" value={formatCodeMoney(-t.left, t.currency)} />
              ) : (
                <TotalLine
                  sum
                  label="Left after sending"
                  note="Before Korapay's fee per transfer"
                  value={formatCodeMoney(t.left, t.currency)}
                />
              )}
              {t.pending ? (
                <AppText variant="caption" color="textSecondary">
                  {formatCodeMoney(t.pending, t.currency)} more from customers is on its way to this account.
                </AppText>
              ) : null}
            </>
          ) : null}
        </AppCard>
      ))}

      {data && !data.balances ? (
        <AppText variant="bodySmall" style={styles.notice}>
          Korapay's balance could not be loaded. You can still release payouts; Korapay refuses a transfer when there isn't
          enough money.
        </AppText>
      ) : null}
      {short.length ? (
        <AppText variant="bodySmall" accessibilityRole="alert" style={styles.notice}>
          Not enough money in Korapay for what you selected in {short.join(', ')}. Select fewer people, or add money first.
          Korapay also takes a small fee per transfer.
        </AppText>
      ) : null}
      {failed.length ? (
        <View style={styles.notice} accessibilityRole="alert">
          <AppText variant="label">Not Sent</AppText>
          {failed.map(({ person, text }) => (
            <AppText key={person.id} variant="bodySmall">
              {person.name}, {formatCodeMoney(person.amount, person.currency)}: {text}
            </AppText>
          ))}
        </View>
      ) : null}

      <ScrollableOrderStatusTabs tabs={TYPE_TABS} activeValue={type} onChange={setType} />

      {open.length ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: allPicked, disabled: isReleasing }}
          disabled={isReleasing}
          onPress={() => pick(open, !allPicked)}
          style={styles.selectAll}
          hitSlop={8}
        >
          <Ionicons name={allPicked ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
          <AppText variant="label">Select All</AppText>
        </Pressable>
      ) : null}

      {error && data ? <ErrorState message={error} onAction={() => void load()} style={styles.inlineError} /> : null}
      {isLoading && !data ? (
        <View style={styles.header}>
          {SKELETON_ITEMS.map((key) => (
            <AdminCommissionCardSkeleton key={key} />
          ))}
        </View>
      ) : null}
    </View>
  );

  if (isGateLoading || !isAuthorized) {
    return <View style={[styles.screen, { paddingTop: insets.top }]} />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={header}
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          isLoading ? null : error && !data ? (
            <ErrorState message={error} onAction={() => void load()} style={styles.inlineError} />
          ) : (
            <EmptyState
              title={type ? 'Nobody Here Right Now' : 'Everyone Has Been Paid'}
              message="New payouts show here once an order is delivered."
            />
          )
        }
        ListFooterComponent={
          data?.waiting ? (
            <AppText variant="bodySmall" color="textSecondary" style={styles.waiting}>
              {data.waiting} more {data.waiting === 1 ? 'payout is' : 'payouts are'} waiting for delivery, or for the refund
              time of a subscription to end.
            </AppText>
          ) : null
        }
        refreshControl={
          <RefreshControl
            refreshing={isLoading && Boolean(data) && !isReleasing}
            onRefresh={() => {
              if (!busy.current) {
                void load();
              }
            }}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {progress ? (
          <>
            <AppText variant="bodySmall" accessibilityLiveRegion="polite" style={styles.progress}>
              {progress.done} of {progress.total} done. Please keep this screen open.
            </AppText>
            <AppButton
              label="Stop After This One"
              variant="outline"
              onPress={() => {
                stop.current = true;
              }}
              fullWidth
            />
          </>
        ) : (
          <AppButton
            label={`Release ${chosen.length} ${chosen.length === 1 ? 'Payout' : 'Payouts'}`}
            disabled={!chosen.length || isLoading}
            onPress={ask}
            fullWidth
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, flexGrow: 1 },
  header: { gap: spacing.md, paddingBottom: spacing.md },
  separator: { height: spacing.md },
  card: { gap: spacing.xs },
  attention: { backgroundColor: colors.warningBg },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  copy: { flex: 1, gap: spacing.xs },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  name: { flex: 1 },
  sendingRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: spacing.md },
  sumRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs },
  accountTitle: { marginTop: spacing.md },
  warningText: { color: colors.warningText, fontWeight: '600' },
  orders: { alignSelf: 'flex-end', paddingVertical: spacing.xs },
  notice: { backgroundColor: colors.warningBg, color: colors.warningText, padding: spacing.md, borderRadius: 8, gap: spacing.xs },
  selectAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  inlineError: { marginTop: 0 },
  waiting: { paddingTop: spacing.lg },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  progress: { textAlign: 'center' },
});
