import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  IconButton,
  SegmentedButtons,
  Surface,
  Text,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getMonthlyDailyBreakdown,
  getSales,
  getYearlyMonthlyBreakdown,
} from '../database/salesRepo';
import { useAppContext } from '../context/AppContext';
import { Colors } from '../theme/theme';
import {
  formatCurrency,
  formatDisplayDate,
  getMonthName,
  getTodayISO,
  getYesterdayISO,
  parseISODate,
} from '../utils/formatters';
import {
  DailyBreakdownRow,
  MonthlyBreakdownRow,
  SaleRecord,
} from '../types/models';
import { DatePickerModal } from '../components/DatePickerModal';
import { EmptyState } from '../components/EmptyState';

type ReportTab = 'daily' | 'monthly' | 'yearly';

export function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const { preferences, dataVersion, showToast } = useAppContext();

  const now = new Date();
  const [tab, setTab] = useState<ReportTab>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const [dailySales, setDailySales] = useState<SaleRecord[]>([]);
  const [monthlyDays, setMonthlyDays] = useState<DailyBreakdownRow[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [monthlyEntries, setMonthlyEntries] = useState(0);

  const [yearlyMonths, setYearlyMonths] = useState<MonthlyBreakdownRow[]>([]);
  const [yearlyTotal, setYearlyTotal] = useState(0);
  const [yearlyEntries, setYearlyEntries] = useState(0);

  const loadReports = useCallback(async () => {
    try {
      const [dayList, monthData, yearData] = await Promise.all([
        getSales({ mode: 'date', date: selectedDate }),
        getMonthlyDailyBreakdown(selectedYear, selectedMonth),
        getYearlyMonthlyBreakdown(selectedYear),
      ]);
      setDailySales(dayList);
      setMonthlyDays(monthData.days);
      setMonthlyTotal(monthData.total);
      setMonthlyEntries(monthData.entries);
      setYearlyMonths(yearData.months);
      setYearlyTotal(yearData.total);
      setYearlyEntries(yearData.entries);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load sales reports.',
        true,
      );
    }
  }, [selectedDate, selectedMonth, selectedYear, showToast]);

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [loadReports]),
  );

  useEffect(() => {
    loadReports();
  }, [dataVersion, loadReports]);

  const stepMonth = (delta: number) => {
    let m = selectedMonth + delta;
    let y = selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setSelectedMonth(m);
    setSelectedYear(y);
  };

  const currency = preferences.currencySymbol;
  const dailyTotal = dailySales.reduce((acc, s) => acc + s.amount, 0);
  const maxMonthVal = Math.max(
    ...yearlyMonths.map(m => m.total),
    1,
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>
          Sales Reports
        </Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          Auto-calculated from saved daily sales
        </Text>
      </View>

      <View style={styles.segmentedWrap}>
        <SegmentedButtons
          value={tab}
          onValueChange={v => setTab(v as ReportTab)}
          buttons={[
            { value: 'daily', label: 'Daily', icon: 'calendar-today' },
            { value: 'monthly', label: 'Monthly', icon: 'calendar-month' },
            { value: 'yearly', label: 'Yearly', icon: 'calendar-check' },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* DAILY REPORT */}
        {tab === 'daily' ? (
          <>
            <View style={styles.quickDatesRow}>
              <TouchableOpacity
                style={[
                  styles.quickChip,
                  selectedDate === getTodayISO() && styles.quickChipActive,
                ]}
                onPress={() => setSelectedDate(getTodayISO())}>
                <Text
                  style={[
                    styles.quickChipText,
                    selectedDate === getTodayISO() &&
                      styles.quickChipTextActive,
                  ]}>
                  Today
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.quickChip,
                  selectedDate === getYesterdayISO() && styles.quickChipActive,
                ]}
                onPress={() => setSelectedDate(getYesterdayISO())}>
                <Text
                  style={[
                    styles.quickChipText,
                    selectedDate === getYesterdayISO() &&
                      styles.quickChipTextActive,
                  ]}>
                  Yesterday
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.pickDateBtn}
                onPress={() => setDatePickerOpen(true)}>
                <MaterialCommunityIcons
                  name="calendar"
                  size={16}
                  color={Colors.primary}
                />
                <Text style={styles.pickDateText}>{selectedDate}</Text>
              </TouchableOpacity>
            </View>

            <Surface style={styles.summaryHero} elevation={2}>
              <Text style={styles.summaryHeroLabel}>
                {formatDisplayDate(selectedDate)}
              </Text>
              <Text style={styles.summaryHeroValue}>
                {formatCurrency(dailyTotal, currency)}
              </Text>
              <Text style={styles.summaryHeroSub}>
                {dailySales.length}{' '}
                {dailySales.length === 1 ? 'sale entry' : 'sale entries'}
              </Text>
            </Surface>

            {dailySales.length === 0 ? (
              <EmptyState
                icon="calendar-blank"
                title="No sales on this date"
                subtitle={`No daily sales were recorded for ${selectedDate}.`}
              />
            ) : (
              dailySales.map(sale => (
                <Surface key={sale.id} style={styles.rowCard} elevation={1}>
                  <View style={styles.rowLeft}>
                    <Text style={styles.rowTitle}>
                      {sale.note || 'Daily shop sale'}
                    </Text>
                    <Text style={styles.rowSub}>{sale.sale_date}</Text>
                  </View>
                  <Text style={styles.rowAmount}>
                    {formatCurrency(sale.amount, currency)}
                  </Text>
                </Surface>
              ))
            )}
          </>
        ) : null}

        {/* MONTHLY REPORT */}
        {tab === 'monthly' ? (
          <>
            <Surface style={styles.stepperCard} elevation={1}>
              <IconButton
                icon="chevron-left"
                size={22}
                onPress={() => stepMonth(-1)}
              />
              <Text style={styles.stepperTitle}>
                {getMonthName(selectedMonth)} {selectedYear}
              </Text>
              <IconButton
                icon="chevron-right"
                size={22}
                onPress={() => stepMonth(1)}
              />
            </Surface>

            <Surface style={styles.summaryHero} elevation={2}>
              <Text style={styles.summaryHeroLabel}>
                {getMonthName(selectedMonth)} {selectedYear} Total
              </Text>
              <Text style={styles.summaryHeroValue}>
                {formatCurrency(monthlyTotal, currency)}
              </Text>
              <Text style={styles.summaryHeroSub}>
                {monthlyDays.length} active sale{' '}
                {monthlyDays.length === 1 ? 'day' : 'days'} • {monthlyEntries}{' '}
                {monthlyEntries === 1 ? 'entry' : 'entries'}
              </Text>
            </Surface>

            {monthlyDays.length === 0 ? (
              <EmptyState
                icon="chart-line"
                title="No sales this month"
                subtitle={`No daily sales recorded in ${getMonthName(selectedMonth)} ${selectedYear}.`}
              />
            ) : (
              monthlyDays.map(day => (
                <TouchableOpacity
                  key={day.sale_date}
                  activeOpacity={0.75}
                  onPress={() => {
                    setSelectedDate(day.sale_date);
                    setTab('daily');
                  }}>
                  <Surface style={styles.rowCard} elevation={1}>
                    <View style={styles.rowLeft}>
                      <Text style={styles.rowTitle}>
                        {formatDisplayDate(day.sale_date)}
                      </Text>
                      <Text style={styles.rowSub}>
                        {day.entries}{' '}
                        {day.entries === 1 ? 'sale entry' : 'sale entries'} •
                        Tap for details
                      </Text>
                    </View>
                    <Text style={styles.rowAmount}>
                      {formatCurrency(day.total, currency)}
                    </Text>
                  </Surface>
                </TouchableOpacity>
              ))
            )}
          </>
        ) : null}

        {/* YEARLY REPORT */}
        {tab === 'yearly' ? (
          <>
            <Surface style={styles.stepperCard} elevation={1}>
              <IconButton
                icon="chevron-left"
                size={22}
                onPress={() => setSelectedYear(y => y - 1)}
              />
              <Text style={styles.stepperTitle}>Year {selectedYear}</Text>
              <IconButton
                icon="chevron-right"
                size={22}
                onPress={() => setSelectedYear(y => y + 1)}
              />
            </Surface>

            <Surface style={styles.summaryHero} elevation={2}>
              <Text style={styles.summaryHeroLabel}>
                {selectedYear} Annual Total
              </Text>
              <Text style={styles.summaryHeroValue}>
                {formatCurrency(yearlyTotal, currency)}
              </Text>
              <Text style={styles.summaryHeroSub}>
                {yearlyEntries}{' '}
                {yearlyEntries === 1 ? 'sale entry' : 'sale entries'} across{' '}
                {yearlyMonths.filter(m => m.total > 0).length} months
              </Text>
            </Surface>

            {yearlyMonths.map(m => {
              const pct =
                m.total > 0 ? Math.max(0.04, m.total / maxMonthVal) : 0;
              return (
                <TouchableOpacity
                  key={m.monthKey}
                  activeOpacity={0.75}
                  onPress={() => {
                    setSelectedMonth(m.month);
                    setTab('monthly');
                  }}>
                  <Surface style={styles.monthBarCard} elevation={1}>
                    <View style={styles.monthBarTop}>
                      <Text style={styles.monthName}>
                        {getMonthName(m.month)} {selectedYear}
                      </Text>
                      <Text
                        style={[
                          styles.monthAmount,
                          m.total === 0 && styles.zeroAmount,
                        ]}>
                        {formatCurrency(m.total, currency)}
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${Math.round(pct * 100)}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.monthEntriesSub}>
                      {m.entries} {m.entries === 1 ? 'entry' : 'entries'}
                    </Text>
                  </Surface>
                </TouchableOpacity>
              );
            })}
          </>
        ) : null}
      </ScrollView>

      <DatePickerModal
        visible={datePickerOpen}
        value={selectedDate}
        title="Select Report Date"
        onDismiss={() => setDatePickerOpen(false)}
        onSelect={iso => {
          setSelectedDate(iso);
          const parsed = parseISODate(iso);
          setSelectedMonth(parsed.month);
          setSelectedYear(parsed.year);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  title: {
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
    marginTop: 2,
  },
  segmentedWrap: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  quickDatesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  quickChip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  quickChipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  quickChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  pickDateBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  pickDateText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    marginBottom: 12,
  },
  stepperTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  summaryHero: {
    backgroundColor: Colors.primaryDark,
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
  },
  summaryHeroLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
  },
  summaryHeroValue: {
    color: Colors.white,
    fontSize: 30,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 4,
  },
  summaryHeroSub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 12,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  rowLeft: {
    flex: 1,
    paddingRight: 12,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  monthBarCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  monthBarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  monthName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  monthAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  zeroAmount: {
    color: Colors.textMuted,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.surfaceVariant,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 4,
  },
  monthEntriesSub: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
});
