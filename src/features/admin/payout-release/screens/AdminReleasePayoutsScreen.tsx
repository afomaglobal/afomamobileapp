import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../../components/ecommerce/EmptyState';
import { ErrorState } from '../../../../components/ecommerce/ErrorState';
import { ListAmount, ListCard, ListText } from '../../../../components/list/ListCard';
import { filterGroup, ListTop } from '../../../../components/list/ListTop';
import { AppButton } from '../../../../components/ui/AppButton';
import { AppCard } from '../../../../components/ui/AppCard';
import { AppText } from '../../../../components/ui/AppText';
import { colors, spacing } from '../../../../design-system';
import { ApiError, getErrorMessage } from '../../../../services/api/errors';
import { formatCodeMoney } from '../../../../utils/currencyFormat';
import { authReturnTo } from '../../../auth/utils/authNavigation';
import { AdminCommissionCardSkeleton } from '../../commission/components/AdminCommissionCardSkeleton';
import { AdminProductCardActionsMenu } from '../../product-management/components/AdminProductCardActionsMenu';
import { useRequireFullAccess } from '../../hooks/useRequireFullAccess';
import { getPayoutsToRelease, postReleasePayout } from '../api/payoutReleaseApi';
import { ReleasePayeeSheet } from '../components/ReleasePayeeSheet';
import type { PayoutsToRelease, ReleasePayee, ReleaseResult } from '../types/payoutRelease';
import {
  canRelease,
  releaseAll,
  releaseByDefault,
  releaseLabel,
  releaseOverview,
  releaseQuestion,
  releaseSummary,
  releaseTotals,
  whereTo,
} from '../utils/payoutRelease';
import {
  findPeople,
  inFilter,
  PAYEE_FILTERS,
  PAYEE_LABEL,
  payeeInitials,
  releaseFilters,
  releaseStatus,
  type PayeeFilter,
  type ReleaseFilter,
} from '../utils/payoutReleaseList';

const SKELETON_ITEMS = ['p1', 'p2', 'p3'] as const;

/** An answer of the server says what happened; without one the money may be on its way. */
const problemText = (error: unknown): string =>
  error instanceof ApiError && error.statusCode
    ? getErrorMessage(error)
    : "We got no answer, so we can't tell if this was sent. Refresh the list before trying again.";

/** Everyone who can be paid now. The admin selects who to pay; the payouts are sent one by one. */
export function AdminReleasePayoutsScreen() {
  const insets = useSafeAreaInsets();
  const { isAuthorized, isLoading: isGateLoading } = useRequireFullAccess(authReturnTo.adminReleasePayouts());
  const [data, setData] = useState<PayoutsToRelease | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [type, setType] = useState<PayeeFilter>('');
  const [filter, setFilter] = useState<ReleaseFilter>('');
  const [search, setSearch] = useState('');
  const [menuPerson, setMenuPerson] = useState<ReleasePayee | null>(null);
  const [details, setDetails] = useState<ReleasePayee | null>(null);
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
  const found = findPeople(people, { type, search });
  const rows = inFilter(found, filter);
  const chosen = people.filter((p) => picked.has(p.id));
  const totals = releaseTotals(people, picked, data?.balances);
  const short = totals.filter((t) => t.short).map((t) => t.currency);
  const overview = releaseOverview(people, picked, data?.balances);
  const open = rows.filter(canRelease);
  const ticked = open.filter((p) => picked.has(p.id)).length;
  const allPicked = open.length > 0 && ticked === open.length;
  const hidden = chosen.length - ticked; // ticked, but not in the list because of a filter
  const hiddenText = hidden
    ? `${hidden} ticked ${hidden === 1 ? 'person is' : 'people are'} hidden by your search or filter, but still included.`
    : '';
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
        hiddenText,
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

  const renderItem = ({ item }: { item: ReleasePayee }) => {
    const isPicked = picked.has(item.id);
    const amount = formatCodeMoney(item.amount, item.currency);
    return (
      <ListCard
        top
        title={item.name}
        initials={payeeInitials(item)}
        status={releaseStatus(item)}
        end={<ListAmount value={amount} lines={[PAYEE_LABEL[item.type]]} />}
        onPress={() => setDetails(item)}
        onMenuPress={() => setMenuPerson(item)}
        tick={
          canRelease(item)
            ? {
                checked: isPicked,
                label: `Pay ${item.name}, ${amount}`,
                onChange: () => pick([item], !isPicked),
                disabled: isReleasing,
              }
            : undefined
        }
      >
        <ListText lines={2}>{whereTo(item)}</ListText>
        {item.warnings.map((warning) => (
          <AppText key={warning} variant="caption" style={styles.warningText}>
            {warning}
          </AppText>
        ))}
      </ListCard>
    );
  };

  const header = (
    <View style={styles.header}>
      <AppText variant="bodySmall" color="textSecondary">
        Everyone who can be paid now: sellers, affiliates and earlier referrals, for delivered orders.
      </AppText>

      {people.length ? (
        <AppCard variant="flat" style={[styles.card, short.length > 0 && styles.attention]}>
          <AppText variant="label">{overview.title}</AppText>
          {overview.sums.map((sum) => (
            <AppText key={sum} variant="h2">
              {sum}
            </AppText>
          ))}
          {overview.money.map((m) => (
            <View key={m.currency} style={styles.money} accessibilityRole={m.ok ? undefined : 'alert'}>
              <Ionicons
                name={m.ok ? 'checkmark-circle' : 'alert-circle'}
                size={20}
                color={m.ok ? colors.success : colors.warningText}
              />
              <AppText variant="bodySmall" style={[styles.name, m.ok ? styles.enough : styles.warningText]}>
                {m.text}
              </AppText>
            </View>
          ))}
          {overview.notes.map((note) => (
            <AppText key={note} variant="bodySmall" color="textSecondary">
              {note}
            </AppText>
          ))}
        </AppCard>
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

      <ListTop
        search={search}
        onSearch={setSearch}
        placeholder="Search name, email or order"
        searchLabel="Search payouts"
        groups={[
          filterGroup('Can Be Paid', releaseFilters(found), filter, setFilter),
          filterGroup('Payee', PAYEE_FILTERS, type, setType),
        ]}
        count={data ? `${ticked} of ${rows.length} ticked` : undefined}
      />
      {hiddenText ? (
        <AppText variant="bodySmall" color="warningText" accessibilityLiveRegion="polite">
          {hiddenText}
        </AppText>
      ) : null}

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
              title={people.length ? 'Nobody Found' : 'Everyone Has Been Paid'}
              message={people.length ? 'Try another search or filter.' : 'New payouts show here once an order is delivered.'}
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
        keyboardShouldPersistTaps="handled"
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
            label={releaseLabel(chosen)}
            disabled={!chosen.length || isLoading}
            onPress={ask}
            fullWidth
          />
        )}
      </View>

      <AdminProductCardActionsMenu
        visible={Boolean(menuPerson)}
        productName={menuPerson?.name}
        actions={[{ id: 'view', label: 'View Details' }]}
        onClose={() => setMenuPerson(null)}
        onSelect={() => {
          setMenuPerson(null);
          setDetails(menuPerson);
        }}
      />
      <ReleasePayeeSheet person={details} onClose={() => setDetails(null)} />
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
  name: { flex: 1 },
  money: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  enough: { color: colors.success, fontWeight: '600' },
  warningText: { color: colors.warningText, fontWeight: '600' },
  notice: { backgroundColor: colors.warningBg, color: colors.warningText, padding: spacing.md, borderRadius: 8, gap: spacing.xs },
  selectAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: 10 },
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
