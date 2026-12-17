import AsyncStorage from '@react-native-async-storage/async-storage';
import { ShopPreferences } from '../types/models';

const PREFS_KEY = '@cloth_shop_preferences_v1';

export const DEFAULT_PREFERENCES: ShopPreferences = {
  shopName: 'My Clothing Shop',
  ownerName: 'Shop Owner',
  currencySymbol: '₹',
  lastBackupAt: null,
};

export async function loadPreferences(): Promise<ShopPreferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) {
      return DEFAULT_PREFERENCES;
    }
    const parsed = JSON.parse(raw) as Partial<ShopPreferences>;
    return {
      shopName: parsed.shopName?.trim() || DEFAULT_PREFERENCES.shopName,
      ownerName: parsed.ownerName?.trim() || DEFAULT_PREFERENCES.ownerName,
      currencySymbol: parsed.currencySymbol || DEFAULT_PREFERENCES.currencySymbol,
      lastBackupAt: parsed.lastBackupAt ?? null,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(prefs: ShopPreferences): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function updatePreferences(
  partial: Partial<ShopPreferences>,
): Promise<ShopPreferences> {
  const current = await loadPreferences();
  const next: ShopPreferences = {
    ...current,
    ...partial,
  };
  await savePreferences(next);
  return next;
}
