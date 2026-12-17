import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Chip,
  FAB,
  IconButton,
  Searchbar,
  Surface,
  Text,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  addSale,
  deleteSale,
  getSales,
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
import { SaleRecord } from '../types/models';
import { SaleFormModal } from '../components/SaleFormModal';
import { DatePickerModal } from '../components/DatePickerModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';

type FilterMode = 'all' | 'date' | 'month' | 'year';

export function SalesScreen() {
  const insets = useSafeAreaInsets();
  const { preferences, dataVersion, bumpDataVersion, showToast } =
    useAppContext();

  const now = new Date();
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [saleModalVisible, setSaleModalVisible] = useState(false);
  const [editingSale, setEditingSale] = useState<SaleRecord | null>(null);
  const [deletingSale, setDeletingSale] = useState<SaleRecord | null>(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getSales({
        mode: filterMode,
        date: selectedDate,
        month: selectedMonth,
        year: selectedYear,
        searchQuery,
      });
      setSales(list);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load sales.',
        true,
      );
    } finally {
      setLoading(false);
    }
  }, [
    filterMode,
    selectedDate,
    selectedMonth,
    selectedYear,
    searchQuery,
    showToast,
  ]);

  useFocusEffect(
    useCallback(() => {
      loadSales();
    }, [loadSales]),
  );

  useEffect(() => {
    loadSales();
  }, [dataVersion, loadSales]);

  const totalFiltered = useMemo(
    () => sales.reduce((acc, item) => acc + item.amount, 0),
    [sales],
  );

  const handleSaveSale = async (data: {
    id?: number;
    amount: number;
    sale_date: string;
    note: string;
  }) => {
    if (data.id) {
      await updateSale(data.id, data);
      showToast('Sale updated.');
    } else {
      await addSale(data);
      showToast('Sale added.');
    }
    bumpDataVersion();
    await loadSales();
  };

  const handleConfirmDelete = async () => {
    if (!deletingSale) {
      return;
    }
    try {
      await deleteSale(deletingSale.id);
      setDeletingSale(null);
      showToast('Sale deleted.');
      bumpDataVersion();
      await loadSales();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete sale.',
        true,
      );
    }
  };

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

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View>
          <Text variant="headlineSmall" style={styles.title}>
            Sales History
          </Text>
          <Text variant="bodySmall" style={styles.subtitle}>
            Manage daily shop sales records
          </Text>
        </View>
        <Surface style={styles.totalPill} elevation={1}>
          <Text style={styles.totalPillLabel}>Total ({sales.length})</Text>
          <Text style={styles.totalPillValue}>
            {formatCurrency(totalFiltered, currency)}
          </Text>
        </Surface>
      </View>

      <View style={styles.controlsWrap}>
        <Searchbar
          placeholder="Search by date (YYYY-MM-DD) or note"
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchBar}
          inputStyle={styles.searchInput}
        />

        <View style={styles.filterChipsRow}>
          {(['all', 'date', 'month', 'year'] as FilterMode[]).map(mode => (
            <Chip
              key={mode}
              selected={filterMode === mode}
              onPress={() => setFilterMode(mode)}
              style={[
                styles.filterChip,
                filterMode === mode && styles.filterChipActive,
              ]}
              textStyle={
                filterMode === mode ? styles.filterChipTextActive : undefined
              }>
              {mode === 'all'
                ? 'All'
                : mode === 'date'
                  ? 'By Date'
                  : mode === 'month'
                    ? 'By Month'
                    : 'By Year'}
            </Chip>
          ))}
        </View>

        {filterMode === 'date' ? (
          <TouchableOpacity
            style={styles.selectorBar}
            onPress={() => setDatePickerOpen(true)}>
            <MaterialCommunityIcons
              name="calendar-search"
              size={18}
              color={Colors.primary}
            />
            <Text style={styles.selectorText}>
              Date: {formatDisplayDate(selectedDate)} ({selectedDate})
            </Text>
            <Text style={styles.changeLink}>Change</Text>
          </TouchableOpacity>
        ) : null}

        {filterMode === 'month' ? (
          <View style={styles.stepperBar}>
            <IconButton
              icon="chevron-left"
              size={20}
              onPress={() => stepMonth(-1)}
            />
            <Text style={styles.selectorTextCenter}>
              {getMonthName(selectedMonth)} {selectedYear}
            </Text>
            <IconButton
              icon="chevron-right"
              size={20}
              onPress={() => stepMonth(1)}
            />
          </View>
        ) : null}

        {filterMode === 'year' ? (
          <View style={styles.stepperBar}>
            <IconButton
              icon="chevron-left"
              size={20}
              onPress={() => setSelectedYear(y => y - 1)}
            />
            <Text style={styles.selectorTextCenter}>Year {selectedYear}</Text>
            <IconButton
              icon="chevron-right"
              size={20}
              onPress={() => setSelectedYear(y => y + 1)}
            />
          </View>
        ) : null}
      </View>

      <FlatList
        data={sales}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshing={loading}
        onRefresh={loadSales}
        ListEmptyComponent={
          <EmptyState
            icon="cash-remove"
            title="No sales found"
            subtitle="No sales match your current filter. Tap + Add Sale to record a daily sale."
            actionLabel="Add Sale"
            onAction={() => {
              setEditingSale(null);
              setSaleModalVisible(true);
            }}
          />
        }
        renderItem={({ item }) => (
          <Surface style={styles.saleCard} elevation={1}>
            <View style={styles.saleCardLeft}>
              <Text style={styles.saleDate}>
                {formatDisplayDate(item.sale_date)}
              </Text>
              <Text style={styles.saleIso}>{item.sale_date}</Text>
              {item.note ? (
                <Text style={styles.saleNote}>{item.note}</Text>
              ) : null}
            </View>
            <View style={styles.saleCardRight}>
              <Text style={styles.saleAmount}>
                {formatCurrency(item.amount, currency)}
              </Text>
              <View style={styles.actionsRow}>
                <IconButton
                  icon="pencil-outline"
                  size={19}
                  iconColor={Colors.accent}
                  onPress={() => {
                    setEditingSale(item);
                    setSaleModalVisible(true);
                  }}
                />
                <IconButton
                  icon="delete-outline"
                  size={19}
                  iconColor={Colors.danger}
                  onPress={() => setDeletingSale(item)}
                />
              </View>
            </View>
          </Surface>
        )}
      />

      <FAB
        icon="plus"
        label="Add Sale"
        style={styles.fab}
        color={Colors.white}
        onPress={() => {
          setEditingSale(null);
          setSaleModalVisible(true);
        }}
      />

      <SaleFormModal
        visible={saleModalVisible}
        editingSale={editingSale}
        currencySymbol={currency}
        onDismiss={() => setSaleModalVisible(false)}
        onSave={handleSaveSale}
      />

      <DatePickerModal
        visible={datePickerOpen}
        value={selectedDate}
        title="Filter Sales by Date"
        onDismiss={() => setDatePickerOpen(false)}
        onSelect={setSelectedDate}
      />

      <ConfirmDialog
        visible={Boolean(deletingSale)}
        title="Delete Sale Record"
        message={
          deletingSale
            ? `Delete sale of ${formatCurrency(deletingSale.amount, currency)} on ${deletingSale.sale_date}? This will automatically update monthly and yearly totals.`
            : ''
        }
        onCancel={() => setDeletingSale(null)}
        onConfirm={handleConfirmDelete}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
  },
  totalPill: {
    backgroundColor: Colors.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'flex-end',
  },
  totalPillLabel: {
    fontSize: 11,
    color: Colors.primaryDark,
    fontWeight: '600',
  },
  totalPillValue: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primary,
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchBar: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    elevation: 1,
    height: 46,
    marginBottom: 10,
  },
  searchInput: {
    fontSize: 14,
    minHeight: 0,
  },
  filterChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  filterChip: {
    backgroundColor: Colors.surface,
  },
  filterChipActive: {
    backgroundColor: Colors.primaryLight,
  },
  filterChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  selectorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  stepperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    height: 44,
  },
  selectorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  selectorTextCenter: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  changeLink: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 92,
    paddingTop: 4,
  },
  saleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 10,
    marginBottom: 10,
  },
  saleCardLeft: {
    flex: 1,
    paddingRight: 8,
  },
  saleDate: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  saleIso: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 1,
  },
  saleNote: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  saleCardRight: {
    alignItems: 'flex-end',
  },
  saleAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primaryDark,
    paddingRight: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    backgroundColor: Colors.primary,
    borderRadius: 16,
  },
});
