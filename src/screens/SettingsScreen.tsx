import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  Surface,
  Text,
  TextInput,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDatabaseStats } from '../database/db';
import {
  LocalBackupFile,
  createCompleteBackupZip,
  deleteLocalBackup,
  listLocalBackups,
  pickBackupZipFile,
  restoreFromBackupZip,
} from '../services/backupService';
import { shareBackupZipFile } from '../services/shareService';
import { useAppContext } from '../context/AppContext';
import { Colors } from '../theme/theme';
import { formatDateTime, formatFileSize } from '../utils/formatters';
import { DatabaseStats } from '../types/models';
import { ConfirmDialog } from '../components/ConfirmDialog';

const CURRENCIES = ['₹', '$', '€', '£'];

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    preferences,
    saveShopPreferences,
    refreshPreferences,
    dataVersion,
    bumpDataVersion,
    showToast,
  } = useAppContext();

  const [shopName, setShopName] = useState(preferences.shopName);
  const [ownerName, setOwnerName] = useState(preferences.ownerName);
  const [currencySymbol, setCurrencySymbol] = useState(
    preferences.currencySymbol,
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [backups, setBackups] = useState<LocalBackupFile[]>([]);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [restoreTargetPath, setRestoreTargetPath] = useState<string | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<LocalBackupFile | null>(
    null,
  );

  const loadSettingsData = useCallback(async () => {
    try {
      const [dbStats, localList] = await Promise.all([
        getDatabaseStats(),
        listLocalBackups(),
      ]);
      setStats(dbStats);
      setBackups(localList);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load settings info.',
        true,
      );
    }
  }, [showToast]);

  useFocusEffect(
    useCallback(() => {
      setShopName(preferences.shopName);
      setOwnerName(preferences.ownerName);
      setCurrencySymbol(preferences.currencySymbol);
      loadSettingsData();
    }, [
      preferences.shopName,
      preferences.ownerName,
      preferences.currencySymbol,
      loadSettingsData,
    ]),
  );

  useEffect(() => {
    loadSettingsData();
  }, [dataVersion, loadSettingsData]);

  const handleSavePrefs = async () => {
    if (!shopName.trim()) {
      showToast('Shop name cannot be empty.', true);
      return;
    }
    setSavingPrefs(true);
    try {
      await saveShopPreferences({
        shopName: shopName.trim(),
        ownerName: ownerName.trim() || 'Shop Owner',
        currencySymbol,
      });
      showToast('Shop preferences saved.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save preferences.',
        true,
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleCreateBackup = async (shareAfter: boolean) => {
    setCreatingBackup(true);
    try {
      const result = await createCompleteBackupZip();
      await loadSettingsData();
      const dlInfo = result.downloadsPath
        ? ' Also saved to Downloads.'
        : '';
      showToast(
        `Backup created (${formatFileSize(result.size)}).${dlInfo}`,
      );
      if (shareAfter) {
        await shareBackupZipFile(result.filePath);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create backup ZIP.',
        true,
      );
    } finally {
      setCreatingBackup(false);
    }
  };

  const handlePickAndRestore = async () => {
    try {
      const zipPath = await pickBackupZipFile();
      if (!zipPath) {
        return;
      }
      setRestoreTargetPath(zipPath);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not select backup file.',
        true,
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTargetPath) {
      return;
    }
    setRestoring(true);
    try {
      const summary = await restoreFromBackupZip(restoreTargetPath);
      setRestoreTargetPath(null);
      await refreshPreferences();
      bumpDataVersion();
      await loadSettingsData();
      showToast(
        `Restored ${summary.salesCount} sales, ${summary.wholesalersCount} wholesalers & ${summary.attachmentsRestored} receipts.`,
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to restore backup.',
        true,
      );
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmDeleteBackup = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteLocalBackup(deleteTarget.filePath);
      setDeleteTarget(null);
      await loadSettingsData();
      showToast('Backup file deleted.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete backup.',
        true,
      );
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>
          Settings & Backup
        </Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          100% offline local storage & ZIP backup
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Shop Preferences */}
        <Card style={styles.card} mode="outlined">
          <Card.Content>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons
                name="store-cog-outline"
                size={22}
                color={Colors.primary}
              />
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Shop Profile
              </Text>
            </View>

            <TextInput
              label="Shop Name"
              value={shopName}
              onChangeText={setShopName}
              mode="outlined"
              style={styles.input}
            />
            <TextInput
              label="Owner Name"
              value={ownerName}
              onChangeText={setOwnerName}
              mode="outlined"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Currency Symbol</Text>
            <View style={styles.currencyRow}>
              {CURRENCIES.map(sym => (
                <Chip
                  key={sym}
                  selected={currencySymbol === sym}
                  onPress={() => setCurrencySymbol(sym)}
                  style={[
                    styles.currencyChip,
                    currencySymbol === sym && styles.currencyChipActive,
                  ]}>
                  {sym}
                </Chip>
              ))}
            </View>

            <Button
              mode="contained"
              icon="content-save"
              onPress={handleSavePrefs}
              loading={savingPrefs}
              disabled={savingPrefs}
              style={styles.savePrefsBtn}>
              Save Profile Settings
            </Button>
          </Card.Content>
        </Card>

        {/* Local Storage Stats */}
        <Card style={styles.card} mode="outlined">
          <Card.Content>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons
                name="database-check-outline"
                size={22}
                color={Colors.accent}
              />
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Local SQLite & Media Stats
              </Text>
            </View>

            {stats ? (
              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statVal}>{stats.salesCount}</Text>
                  <Text style={styles.statLbl}>Sales</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statVal}>{stats.wholesalersCount}</Text>
                  <Text style={styles.statLbl}>Wholesalers</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statVal}>{stats.purchasesCount}</Text>
                  <Text style={styles.statLbl}>Purchases</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statVal}>{stats.paymentsCount}</Text>
                  <Text style={styles.statLbl}>Payments</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statVal}>{stats.returnsCount}</Text>
                  <Text style={styles.statLbl}>Returns</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statVal}>{stats.attachmentsCount}</Text>
                  <Text style={styles.statLbl}>Receipts</Text>
                </View>
              </View>
            ) : null}

            <Text style={styles.storageNote}>
              Receipt Images Storage:{' '}
              {formatFileSize(stats?.receiptStorageBytes ?? 0)}
              {preferences.lastBackupAt
                ? `\nLast Backup: ${formatDateTime(preferences.lastBackupAt)}`
                : '\nNo backup created yet'}
            </Text>
          </Card.Content>
        </Card>

        {/* Backup & Restore */}
        <Card style={styles.card} mode="outlined">
          <Card.Content>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons
                name="folder-zip-outline"
                size={22}
                color={Colors.success}
              />
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Backup & Restore (ZIP)
              </Text>
            </View>
            <Text style={styles.backupDesc}>
              Export all sales, wholesalers, purchases, payments, returns,
              messages, and receipt photos into a single portable ZIP archive.
            </Text>

            <View style={styles.backupActions}>
              <Button
                mode="contained"
                icon="archive-arrow-down"
                onPress={() => handleCreateBackup(false)}
                loading={creatingBackup}
                disabled={creatingBackup || restoring}
                style={styles.backupBtn}>
                Save Complete Backup (.zip)
              </Button>
              <Button
                mode="contained-tonal"
                icon="share-variant"
                onPress={() => handleCreateBackup(true)}
                disabled={creatingBackup || restoring}
                style={styles.backupBtn}>
                Create & Share Backup ZIP
              </Button>
              <Button
                mode="outlined"
                icon="archive-arrow-up"
                onPress={handlePickAndRestore}
                loading={restoring}
                disabled={creatingBackup || restoring}
                style={styles.backupBtn}>
                Restore from Backup File (.zip)
              </Button>
            </View>

            {backups.length > 0 ? (
              <>
                <Divider style={styles.divider} />
                <Text style={styles.savedListTitle}>
                  Saved Local Backups ({backups.length})
                </Text>
                {backups.map(b => (
                  <Surface
                    key={b.filePath}
                    style={styles.backupFileRow}
                    elevation={0}>
                    <View style={styles.backupFileInfo}>
                      <Text style={styles.backupFileName} numberOfLines={1}>
                        {b.fileName}
                      </Text>
                      <Text style={styles.backupFileMeta}>
                        {formatFileSize(b.size)} •{' '}
                        {formatDateTime(b.modifiedAt)}
                      </Text>
                    </View>
                    <View style={styles.backupRowBtns}>
                      <IconButton
                        icon="share-variant"
                        size={19}
                        iconColor={Colors.primary}
                        onPress={() => shareBackupZipFile(b.filePath)}
                      />
                      <IconButton
                        icon="backup-restore"
                        size={19}
                        iconColor={Colors.accent}
                        onPress={() => setRestoreTargetPath(b.filePath)}
                      />
                      <IconButton
                        icon="delete-outline"
                        size={19}
                        iconColor={Colors.danger}
                        onPress={() => setDeleteTarget(b)}
                      />
                    </View>
                  </Surface>
                ))}
              </>
            ) : null}
          </Card.Content>
        </Card>
      </ScrollView>

      <ConfirmDialog
        visible={Boolean(restoreTargetPath)}
        title="Restore Backup"
        message="Restoring this ZIP backup will replace your current local database and receipt images with the backup contents. Continue?"
        confirmLabel="Restore Data"
        destructive={false}
        loading={restoring}
        onCancel={() => setRestoreTargetPath(null)}
        onConfirm={handleConfirmRestore}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Local Backup"
        message={
          deleteTarget
            ? `Delete backup file "${deleteTarget.fileName}"?`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteBackup}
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: 16,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  input: {
    marginBottom: 10,
    backgroundColor: Colors.surface,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  currencyChip: {
    backgroundColor: Colors.surfaceVariant,
  },
  currencyChipActive: {
    backgroundColor: Colors.primaryLight,
  },
  savePrefsBtn: {
    borderRadius: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  statBox: {
    width: '31%',
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  statLbl: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  storageNote: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  backupDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 12,
  },
  backupActions: {
    gap: 10,
  },
  backupBtn: {
    borderRadius: 12,
  },
  divider: {
    marginVertical: 14,
  },
  savedListTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  backupFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 6,
    marginBottom: 8,
  },
  backupFileInfo: {
    flex: 1,
    paddingRight: 6,
  },
  backupFileName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  backupFileMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  backupRowBtns: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
