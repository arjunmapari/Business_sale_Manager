import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Button, Card, Surface, Text } from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addSale,
  getDashboardStats,
  getRecentSales,
  updateSale,
} from '../database/salesRepo';
import { useAppContext } from '../context/AppContext';
import { Colors } from '../theme/theme';
import {
  formatCurrency,
  formatDisplayDate,
  getMonthName,
  getTodayISO,
} from '../utils/formatters';
import {
  DashboardStats,
  MainTabParamList,
  SaleRecord,
} from '../types/models';
import { SaleFormModal } from '../components/SaleFormModal';
import { EmptyState } from '../components/EmptyState';

const EMPTY_STATS: DashboardStats = {
  todayTotal: 0,
  todayCount: 0,
  monthTotal: 0,
  monthCount: 0,
  yearTotal: 0,
  yearCount: 0,
  totalWholesalers: 0,
  totalPurchasesAll: 0,
  totalPaymentsAll: 0,
  totalReturnsAll: 0,
};

export function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const { preferences, dataVersion, bumpDataVersion, showToast } =
    useAppContext();

  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [recentSales, setRecentSales] = useState<SaleRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [saleModalVisible, setSaleModalVisible] = useState(false);
  const [editingSale, setEditingSale] = useState<SaleRecord | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [s, recent] = await Promise.all([
        getDashboardStats(),
        getRecentSales(6),
      ]);
      setStats(s);
      setRecentSales(recent);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load dashboard.',
        true,
      );
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  useEffect(() => {
    loadData();
  }, [dataVersion, loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleSaveSale = async (data: {
    id?: number;
    amount: number;
    sale_date: string;
    note: string;
  }) => {
    if (data.id) {
      await updateSale(data.id, data);
      showToast('Sale updated successfully.');
    } else {
      await addSale(data);
      showToast('Daily sale saved.');
    }
    bumpDataVersion();
    await loadData();
  };

  const now = new Date();
  const currentMonthLabel = `${getMonthName(now.getMonth() + 1)} ${now.getFullYear()}`;
  const currentYearLabel = `${now.getFullYear()}`;
  const currency = preferences.currencySymbol;
  const outstandingBalance =
    stats.totalPurchasesAll - stats.totalPaymentsAll - stats.totalReturnsAll;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text variant="labelMedium" style={styles.datePillText}>
              {formatDisplayDate(getTodayISO())}
            </Text>
            <Text variant="headlineSmall" style={styles.shopTitle} numberOfLines={1}>
              {preferences.shopName}
            </Text>
            <Text variant="bodySmall" style={styles.ownerSubtitle}>
              Welcome back, {preferences.ownerName}
            </Text>
          </View>
          <View style={styles.shopBadge}>
            <MaterialCommunityIcons
              name="hanger"
              size={26}
              color={Colors.primary}
            />
          </View>
        </View>

        {/* Today's Sales Hero Card */}
        <Surface style={styles.heroCard} elevation={2}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroLabelRow}>
              <View style={styles.heroIconWrap}>
                <MaterialCommunityIcons
                  name="cash-register"
                  size={20}
                  color={Colors.white}
                />
              </View>
              <Text style={styles.heroLabel}>Today's Total Sales</Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>
                {stats.todayCount} {stats.todayCount === 1 ? 'entry' : 'entries'}
              </Text>
            </View>
          </View>
          <Text style={styles.heroAmount}>
            {formatCurrency(stats.todayTotal, currency)}
          </Text>
          <View style={styles.heroActionsRow}>
            <Button
              mode="contained"
              icon="plus-circle"
              buttonColor={Colors.white}
              textColor={Colors.primaryDark}
              style={styles.quickAddBtn}
              labelStyle={styles.quickAddLabel}
              onPress={() => {
                setEditingSale(null);
                setSaleModalVisible(true);
              }}>
              Quick Add Sale
            </Button>
            <Button
              mode="outlined"
              icon="chart-bar"
              textColor={Colors.white}
              style={styles.reportShortcutBtn}
              onPress={() => navigation.navigate('Reports')}>
              Reports
            </Button>
          </View>
        </Surface>

        {/* Month & Year KPI Cards */}
        <View style={styles.kpiRow}>
          <Card style={styles.kpiCard} mode="elevated">
            <Card.Content style={styles.kpiContent}>
              <View style={styles.kpiIconRow}>
                <View
                  style={[styles.kpiIconBox, { backgroundColor: Colors.accentLight }]}>
                  <MaterialCommunityIcons
                    name="calendar-month"
                    size={18}
                    color={Colors.accent}
                  />
                </View>
                <Text style={styles.kpiBadge}>{stats.monthCount} sales</Text>
              </View>
              <Text style={styles.kpiTitle}>This Month</Text>
              <Text style={styles.kpiSub}>{currentMonthLabel}</Text>
              <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatCurrency(stats.monthTotal, currency)}
              </Text>
            </Card.Content>
          </Card>

          <Card style={styles.kpiCard} mode="elevated">
            <Card.Content style={styles.kpiContent}>
              <View style={styles.kpiIconRow}>
                <View
                  style={[styles.kpiIconBox, { backgroundColor: Colors.successLight }]}>
                  <MaterialCommunityIcons
                    name="calendar-check"
                    size={18}
                    color={Colors.success}
                  />
                </View>
                <Text style={styles.kpiBadge}>{stats.yearCount} sales</Text>
              </View>
              <Text style={styles.kpiTitle}>This Year</Text>
              <Text style={styles.kpiSub}>FY {currentYearLabel}</Text>
              <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
                {formatCurrency(stats.yearTotal, currency)}
              </Text>
            </Card.Content>
          </Card>
        </View>

        {/* Quick Navigation */}
        <View style={styles.navActionsRow}>
          <TouchableOpacity
            style={styles.navTile}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Wholesalers')}>
            <View style={[styles.navTileIcon, { backgroundColor: Colors.primarySoft }]}>
              <MaterialCommunityIcons
                name="storefront-outline"
                size={24}
                color={Colors.primary}
              />
            </View>
            <Text style={styles.navTileTitle}>Wholesalers</Text>
            <Text style={styles.navTileSub}>
              {stats.totalWholesalers}{' '}
              {stats.totalWholesalers === 1 ? 'supplier' : 'suppliers'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navTile}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Sales')}>
            <View style={[styles.navTileIcon, { backgroundColor: Colors.accentLight }]}>
              <MaterialCommunityIcons
                name="history"
                size={24}
                color={Colors.accent}
              />
            </View>
            <Text style={styles.navTileTitle}>Sales History</Text>
            <Text style={styles.navTileSub}>View, edit & filter</Text>
          </TouchableOpacity>
        </View>

        {/* Wholesaler Ledger Snapshot */}
        <Card style={styles.ledgerCard} mode="outlined">
          <Card.Content>
            <View style={styles.sectionHeaderRow}>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Wholesaler Ledger Summary
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Wholesalers')}>
                <Text style={styles.linkText}>Open</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.ledgerStatsGrid}>
              <View style={styles.ledgerCell}>
                <Text style={styles.ledgerLabel}>Purchases</Text>
                <Text style={[styles.ledgerValue, { color: Colors.accent }]}>
                  {formatCurrency(stats.totalPurchasesAll, currency)}
                </Text>
              </View>
              <View style={styles.ledgerCell}>
                <Text style={styles.ledgerLabel}>Paid</Text>
                <Text style={[styles.ledgerValue, { color: Colors.success }]}>
                  {formatCurrency(stats.totalPaymentsAll, currency)}
                </Text>
              </View>
              <View style={styles.ledgerCell}>
                <Text style={styles.ledgerLabel}>Balance</Text>
                <Text
                  style={[
                    styles.ledgerValue,
                    {
                      color:
                        outstandingBalance > 0 ? Colors.danger : Colors.primary,
                    },
                  ]}>
                  {formatCurrency(outstandingBalance, currency)}
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Recent Sales */}
        <View style={styles.recentHeader}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Recent Sales
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Sales')}>
            <Text style={styles.linkText}>See All</Text>
          </TouchableOpacity>
        </View>

        {recentSales.length === 0 ? (
          <Card style={styles.emptyCard} mode="outlined">
            <EmptyState
              icon="cash-plus"
              title="No sales recorded yet"
              subtitle="Tap Quick Add Sale above to record today's shop sales. Monthly and yearly totals calculate automatically."
              actionLabel="Add First Sale"
              onAction={() => {
                setEditingSale(null);
                setSaleModalVisible(true);
              }}
            />
          </Card>
        ) : (
          recentSales.map(sale => (
            <TouchableOpacity
              key={sale.id}
              activeOpacity={0.75}
              onPress={() => {
                setEditingSale(sale);
                setSaleModalVisible(true);
              }}>
              <Surface style={styles.saleRowCard} elevation={1}>
                <View style={styles.saleRowIcon}>
                  <MaterialCommunityIcons
                    name="receipt"
                    size={20}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.saleRowBody}>
                  <Text style={styles.saleRowDate}>
                    {formatDisplayDate(sale.sale_date)}
                  </Text>
                  <Text style={styles.saleRowNote} numberOfLines={1}>
                    {sale.note || 'Daily shop sale'}
                  </Text>
                </View>
                <Text style={styles.saleRowAmount}>
                  {formatCurrency(sale.amount, currency)}
                </Text>
              </Surface>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <SaleFormModal
        visible={saleModalVisible}
        editingSale={editingSale}
        currencySymbol={currency}
        onDismiss={() => setSaleModalVisible(false)}
        onSave={handleSaveSale}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  datePillText: {
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  shopTitle: {
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  ownerSubtitle: {
    color: Colors.textSecondary,
    marginTop: 2,
  },
  shopBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14,
    fontWeight: '600',
  },
  countBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countBadgeText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  heroAmount: {
    color: Colors.white,
    fontSize: 34,
    fontWeight: '800',
    marginTop: 10,
    marginBottom: 14,
  },
  heroActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickAddBtn: {
    flex: 1,
    borderRadius: 12,
  },
  quickAddLabel: {
    fontWeight: '700',
  },
  reportShortcutBtn: {
    borderRadius: 12,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: Colors.surface,
  },
  kpiContent: {
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  kpiIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  kpiIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiBadge: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  kpiTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  kpiSub: {
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  navActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  navTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  navTileIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  navTileTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  navTileSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  ledgerCard: {
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  linkText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  ledgerStatsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  ledgerCell: {
    flex: 1,
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 12,
    padding: 10,
  },
  ledgerLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 3,
  },
  ledgerValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  emptyCard: {
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
  },
  saleRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  saleRowIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  saleRowBody: {
    flex: 1,
    paddingRight: 8,
  },
  saleRowDate: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  saleRowNote: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  saleRowAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
});
