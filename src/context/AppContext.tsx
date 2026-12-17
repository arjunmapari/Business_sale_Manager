import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { StyleSheet } from 'react-native';
import { Snackbar } from 'react-native-paper';
import { getDatabase } from '../database/db';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  updatePreferences,
} from '../services/preferences';
import { ShopPreferences } from '../types/models';
import { Colors } from '../theme/theme';

interface AppContextValue {
  dbReady: boolean;
  dbError: string | null;
  preferences: ShopPreferences;
  dataVersion: number;
  bumpDataVersion: () => void;
  refreshPreferences: () => Promise<void>;
  saveShopPreferences: (partial: Partial<ShopPreferences>) => Promise<void>;
  showToast: (message: string, isError?: boolean) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [preferences, setPreferences] =
    useState<ShopPreferences>(DEFAULT_PREFERENCES);
  const [dataVersion, setDataVersion] = useState(0);
  const [snackbar, setSnackbar] = useState<{
    visible: boolean;
    message: string;
    isError: boolean;
  }>({
    visible: false,
    message: '',
    isError: false,
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await getDatabase();
        const prefs = await loadPreferences();
        if (mounted) {
          setPreferences(prefs);
          setDbReady(true);
        }
      } catch (err) {
        if (mounted) {
          setDbError(
            err instanceof Error
              ? err.message
              : 'Failed to initialize local database.',
          );
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const bumpDataVersion = useCallback(() => {
    setDataVersion(v => v + 1);
  }, []);

  const refreshPreferences = useCallback(async () => {
    const prefs = await loadPreferences();
    setPreferences(prefs);
  }, []);

  const saveShopPreferences = useCallback(
    async (partial: Partial<ShopPreferences>) => {
      const updated = await updatePreferences(partial);
      setPreferences(updated);
    },
    [],
  );

  const showToast = useCallback((message: string, isError = false) => {
    setSnackbar({ visible: true, message, isError });
  }, []);

  return (
    <AppContext.Provider
      value={{
        dbReady,
        dbError,
        preferences,
        dataVersion,
        bumpDataVersion,
        refreshPreferences,
        saveShopPreferences,
        showToast,
      }}>
      {children}
      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar(s => ({ ...s, visible: false }))}
        duration={3000}
        style={[
          styles.snackbar,
          { backgroundColor: snackbar.isError ? Colors.danger : Colors.textPrimary },
        ]}>
        {snackbar.message}
      </Snackbar>
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  snackbar: {
    borderRadius: 10,
  },
});
