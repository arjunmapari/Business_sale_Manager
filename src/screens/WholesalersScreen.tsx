import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  FAB,
  IconButton,
  Searchbar,
  Surface,
  Text,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  deleteWholesaler,
  getWholesalers,
} from '../database/wholesalersRepo';
import { useAppContext } from '../context/AppContext';
import { Colors } from '../theme/theme';
import {
  formatCurrency,
  getInitials,
} from '../utils/formatters';
import { RootStackParamList, WholesalerSummary } from '../types/models';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';

export function WholesalersScreen() {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { preferences, dataVersion, bumpDataVersion, showToast } =
    useAppContext();

  const [wholesalers, setWholesalers] = useState<WholesalerSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [deletingTarget, setDeletingTarget] =
    useState<WholesalerSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getWholesalers(searchQuery);
      setWholesalers(list);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load wholesalers.',
        true,
      );
    } finally {
      setLoading(false);
    }
  }, [searchQuery, showToast]);

  useFocusEffect(
    useCallback(() => {
      loadList();
    }, [loadList]),
  );

  useEffect(() => {
    loadList();
  }, [dataVersion, loadList]);

  const handleConfirmDelete = async () => {
    if (!deletingTarget) {
      return;
    }
    setDeleting(true);
    try {
      await deleteWholesaler(deletingTarget.id);
      setDeletingTarget(null);
      showToast('Wholesaler and all associated records deleted.');
      bumpDataVersion();
      await loadList();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete wholesaler.',
        true,
      );
    } finally {
      setDeleting(false);
    }
  };

  const currency = preferences.currencySymbol;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View>
          <Text variant="headlineSmall" style={styles.title}>
            Wholesalers
          </Text>
          <Text variant="bodySmall" style={styles.subtitle}>
            Tap a wholesaler to open chat, bills & payments
          </Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Searchbar
          placeholder="Search wholesaler by name, shop, or phone"
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchBar}
          inputStyle={styles.searchInput}
        />
      </View>

      <FlatList
        data={wholesalers}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshing={loading}
        onRefresh={loadList}
        ListEmptyComponent={
          <EmptyState
            icon="account-group-outline"
            title={
              searchQuery.trim()
                ? 'No matching wholesalers'
                : 'No wholesalers added yet'
            }
            subtitle={
              searchQuery.trim()
                ? 'Try a different name, shop name, or phone number.'
                : 'Add your clothing wholesalers to track purchases, payments, returns, messages, and receipt photos.'
            }
            actionLabel={searchQuery.trim() ? undefined : 'Add Wholesaler'}
            onAction={
              searchQuery.trim()
                ? undefined
                : () => navigation.navigate('WholesalerForm')
            }
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() =>
              navigation.navigate('WholesalerDetail', {
                wholesalerId: item.id,
              })
            }>
            <Surface style={styles.card} elevation={1}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {getInitials(item.name)}
                  </Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.nameText} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.shopText} numberOfLines={1}>
                    {item.shop_name}
                  </Text>
                  <View style={styles.phoneRow}>
                    <MaterialCommunityIcons
                      name="phone-outline"
                      size={13}
                      color={Colors.textSecondary}
                    />
                    <Text style={styles.phoneText}>{item.phone}</Text>
                  </View>
                </View>
                <View style={styles.actionIcons}>
                  <IconButton
                    icon="pencil-outline"
                    size={19}
                    iconColor={Colors.accent}
                    onPress={() =>
                      navigation.navigate('WholesalerForm', {
                        wholesalerId: item.id,
                      })
                    }
                  />
                  <IconButton
                    icon="delete-outline"
                    size={19}
                    iconColor={Colors.danger}
                    onPress={() => setDeletingTarget(item)}
                  />
                </View>
              </View>

              <View style={styles.statsBar}>
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Purchased</Text>
                  <Text style={[styles.statVal, { color: Colors.accent }]}>
                    {formatCurrency(item.total_purchases, currency)}
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Paid</Text>
                  <Text style={[styles.statVal, { color: Colors.success }]}>
                    {formatCurrency(item.total_payments, currency)}
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={styles.statLabel}>Balance</Text>
                  <Text
                    style={[
                      styles.statVal,
                      {
                        color:
                          item.balance > 0 ? Colors.danger : Colors.primary,
                      },
                    ]}>
                    {formatCurrency(item.balance, currency)}
                  </Text>
                </View>
              </View>
            </Surface>
          </TouchableOpacity>
        )}
      />

      <FAB
        icon="plus"
        label="Add Wholesaler"
        style={styles.fab}
        color={Colors.white}
        onPress={() => navigation.navigate('WholesalerForm')}
      />

      <ConfirmDialog
        visible={Boolean(deletingTarget)}
        title="Delete Wholesaler"
        message={
          deletingTarget
            ? `Delete "${deletingTarget.name}" (${deletingTarget.shop_name})? All purchases, payments, returns, messages, and receipt images for this wholesaler will be permanently removed.`
            : ''
        }
        loading={deleting}
        onCancel={() => setDeletingTarget(null)}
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
  },
  title: {
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
    marginTop: 2,
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchBar: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    elevation: 1,
    height: 46,
  },
  searchInput: {
    fontSize: 14,
    minHeight: 0,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 92,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.whatsappTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: Colors.white,
    fontWeight: '800',
    fontSize: 17,
  },
  infoCol: {
    flex: 1,
    paddingRight: 4,
  },
  nameText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  shopText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
    marginTop: 1,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  phoneText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  actionIcons: {
    flexDirection: 'row',
    marginRight: -8,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 12,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.border,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  statVal: {
    fontSize: 13,
    fontWeight: '800',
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
