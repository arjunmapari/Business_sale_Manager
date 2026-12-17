import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  HelperText,
  TextInput,
} from 'react-native-paper';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  addWholesaler,
  getWholesalerById,
  updateWholesaler,
} from '../database/wholesalersRepo';
import { useAppContext } from '../context/AppContext';
import { Colors } from '../theme/theme';
import { RootStackParamList } from '../types/models';

export function WholesalerFormScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<RouteProp<RootStackParamList, 'WholesalerForm'>>();
  const wholesalerId = route.params?.wholesalerId;
  const isEdit = Boolean(wholesalerId);

  const { bumpDataVersion, showToast } = useAppContext();

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!wholesalerId) {
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const w = await getWholesalerById(wholesalerId);
        if (w && mounted) {
          setName(w.name);
          setPhone(w.phone);
          setShopName(w.shop_name);
          setAddress(w.address ?? '');
          setNotes(w.notes ?? '');
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load wholesaler details.',
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [wholesalerId]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Wholesaler name is required.');
      return;
    }
    if (!phone.trim()) {
      setError('Mobile number is required.');
      return;
    }
    if (!shopName.trim()) {
      setError('Shop / business name is required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (wholesalerId) {
        await updateWholesaler(wholesalerId, {
          name,
          phone,
          shop_name: shopName,
          address,
          notes,
        });
        showToast('Wholesaler updated.');
        bumpDataVersion();
        navigation.goBack();
      } else {
        const newId = await addWholesaler({
          name,
          phone,
          shop_name: shopName,
          address,
          notes,
        });
        showToast('Wholesaler added.');
        bumpDataVersion();
        navigation.replace('WholesalerDetail', { wholesalerId: newId });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save wholesaler.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <Appbar.Header style={styles.appbar}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content
          title={isEdit ? 'Edit Wholesaler' : 'Add New Wholesaler'}
        />
      </Appbar.Header>

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled">
            <TextInput
              label="Wholesaler Name *"
              placeholder="e.g., Ramesh Agarwal"
              value={name}
              onChangeText={t => {
                setName(t);
                setError(null);
              }}
              mode="outlined"
              left={<TextInput.Icon icon="account" />}
              style={styles.input}
            />

            <TextInput
              label="Mobile Number *"
              placeholder="e.g., 9876543210"
              value={phone}
              onChangeText={t => {
                setPhone(t);
                setError(null);
              }}
              keyboardType="phone-pad"
              mode="outlined"
              left={<TextInput.Icon icon="phone" />}
              style={styles.input}
            />

            <TextInput
              label="Shop / Business Name *"
              placeholder="e.g., Laxmi Textiles Pvt Ltd"
              value={shopName}
              onChangeText={t => {
                setShopName(t);
                setError(null);
              }}
              mode="outlined"
              left={<TextInput.Icon icon="store" />}
              style={styles.input}
            />

            <TextInput
              label="Address"
              placeholder="e.g., Shop 42, Ring Road Cloth Market, Surat"
              value={address}
              onChangeText={setAddress}
              mode="outlined"
              multiline
              numberOfLines={2}
              left={<TextInput.Icon icon="map-marker" />}
              style={styles.input}
            />

            <TextInput
              label="Optional Notes"
              placeholder="e.g., Deals in cotton kurtis & ethnic wear, 30-day credit"
              value={notes}
              onChangeText={setNotes}
              mode="outlined"
              multiline
              numberOfLines={3}
              left={<TextInput.Icon icon="note-text" />}
              style={styles.input}
            />

            {error ? (
              <HelperText type="error" visible>
                {error}
              </HelperText>
            ) : null}

            <Button
              mode="contained"
              icon="check-circle"
              onPress={handleSave}
              loading={saving}
              disabled={saving}
              style={styles.saveBtn}
              contentStyle={styles.saveBtnContent}>
              {isEdit ? 'Update Wholesaler' : 'Save Wholesaler'}
            </Button>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  appbar: {
    backgroundColor: Colors.surface,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formContent: {
    padding: 16,
    paddingBottom: 32,
  },
  input: {
    marginBottom: 14,
    backgroundColor: Colors.surface,
  },
  saveBtn: {
    marginTop: 8,
    borderRadius: 14,
  },
  saveBtnContent: {
    height: 50,
  },
});
