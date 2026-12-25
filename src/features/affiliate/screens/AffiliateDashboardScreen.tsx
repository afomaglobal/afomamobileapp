import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ShoppingStackParamList } from '../../../app/navigation/types';
import { colors, spacing } from '../../../design-system';
import type { AffiliateCommissionRecord } from '../../../services/types/commission';
import { formatLocalMoney } from '../../../utils/currencyFormat';
import {
  affiliateEarningHold,
  affiliateEarningStatus,
  affiliateEarningTitle,
} from '../../account/referral-earnings/utils/referralEarningsList';
import { formatCommissionOrderId, formatReferralAmount } from '../../account/utils/referralEarningsDisplay';
import { useAuth } from '../../auth/hooks/useAuth';
import { Columns, Loaded, RowsPanel } from '../../dashboard/components/DashboardParts';
import { PerformancePanel } from '../../dashboard/components/PerformancePanel';
import { RankPanel } from '../../dashboard/components/RankPanel';
import { countOf, periodText } from '../../dashboard/dashboardFigures';
import type { AffiliateOverview, DashboardPerformance } from '../../dashboard/types';
import { useDashboard } from '../../dashboard/useDashboard';
import { useMyAffiliate } from '../hooks/useMyAffiliate';
import { sourceLabel, topShops } from '../utils/affiliateShops';

type Navigation = NativeStackNavigationProp<ShoppingStackParamList>;

/** In the affiliate's own currency; in CAD when there is no rate now. */
const ownMoney = ({ amount, amountDisplay }: AffiliateOverview['totals']['pending'], currency: string) =>
  amountDisplay == null ? formatLocalMoney(amount || 0, 'CAD') : formatLocalMoney(amountDisplay, currency);

const moneyRows = ({ totals, currency }: AffiliateOverview) => [
  { key: 'pending', label: 'Waiting to be paid to you', value: ownMoney(totals.pending, currency) },
  { key: 'inProcess', label: 'On the way', value: ownMoney(totals.inProcess, currency) },
  { key: 'paid', label: 'Paid to you so far', value: ownMoney(totals.paid, currency) },
];

const sourceRows = ({ from = [], currency }: DashboardPerformance) =>
  from.map(({ key, amount, orders }) => ({
    key,
    label: sourceLabel(key),
    detail: orders ? countOf(orders, 'order', 'orders') : undefined,
    value: formatLocalMoney(amount, currency),
  }));

const latestDetail = (record: AffiliateCommissionRecord) => {
  const { label } = affiliateEarningStatus(record);
  return [label, label === 'Pending' ? affiliateEarningHold(record) : ''].filter(Boolean).join(' · ');
};

/** What an affiliate earned, from what, and through which shops (web: /affiliate/dashboard). */
export function AffiliateDashboardScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Navigation>();
  const { user } = useAuth();
  const links = useMyAffiliate('Could not load your sellers. Please try again.');
  const { overview, performance, period, setPeriod, isRefreshing, refresh } = useDashboard<AffiliateOverview>(
    user ? '/affiliates/me' : null,
  );
  const retry = () => void refresh();
  const busy = performance.loading && !isRefreshing;
  const time = periodText(period).now.toLowerCase();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => void Promise.all([refresh(), links.load()])}
          tintColor={colors.primary}
        />
      }
    >
      <Loaded answer={performance} height={520} onRetry={retry}>
        {(data) => (
          <Columns>
            <PerformancePanel title="How you are doing" data={data} period={period} onPeriod={setPeriod} loading={busy} />
            <>
              <RowsPanel title={`Where it came from, ${time}`} rows={sourceRows(data)} empty="Nothing earned in this time." />
              {data.rankings ? (
                <RankPanel
                  title={`Sold through you, ${time}`}
                  views={[
                    {
                      key: 'products',
                      label: 'Products',
                      rows: data.rankings.products ?? [],
                      onOpen: ({ slug, type }) =>
                        slug && type !== 'Service' ? () => navigation.navigate('ProductDetail', { slug }) : undefined,
                    },
                    {
                      key: 'shops',
                      label: 'Shops',
                      rows: data.rankings.shops ?? [],
                      onOpen: ({ slug }) => (slug ? () => navigation.navigate('SellerShop', { slug }) : undefined),
                    },
                  ]}
                  currency={data.currency}
                  loading={busy}
                />
              ) : null}
            </>
          </Columns>
        )}
      </Loaded>

      <Columns>
        <Loaded answer={overview} height={300} onRetry={retry}>
          {({ latest }) => (
            <RowsPanel
              title="Latest earnings"
              rows={latest.map((record, i) => {
                const { _id: commissionId } = record;
                return {
                  key: commissionId ?? String(i),
                  label: record.orderId ? `Order ${formatCommissionOrderId(record)}` : affiliateEarningTitle(record),
                  detail: latestDetail(record),
                  value: formatReferralAmount(record),
                  onPress: commissionId
                    ? () => navigation.navigate('ReferralEarningDetail', { commissionId, initialRecord: record })
                    : undefined,
                };
              })}
              empty="No earnings yet. Share your links. What you earn shows here."
            />
          )}
        </Loaded>
        <>
          {overview.data ? (
            <RowsPanel
              title="Your money"
              rows={moneyRows(overview.data)}
              action={{ label: 'View Earnings', onPress: () => navigation.navigate('ReferralEarnings') }}
            />
          ) : null}
          {links.data ? (
            <RowsPanel
              title="Your sellers"
              note={links.data.shops.length ? 'What each has earned you so far' : undefined}
              rows={topShops(links.data.shops, links.data.currency).map(({ slug, ...row }) => ({
                ...row,
                onPress: slug ? () => navigation.navigate('SellerShop', { slug }) : undefined,
              }))}
              empty="No sellers yet. Send your seller link to someone who wants to sell on AFOMA."
              action={
                links.data.shops.length
                  ? { label: `View My Sellers (${links.data.shops.length})`, onPress: () => navigation.navigate('AffiliateSellers') }
                  : { label: 'Get Your Link', onPress: () => navigation.navigate('AffiliateLinks') }
              }
            />
          ) : null}
        </>
      </Columns>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg },
});
