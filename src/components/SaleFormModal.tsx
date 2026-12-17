import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import {
  Button,
  Dialog,
  HelperText,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { SaleRecord } from '../types/models';
import { Colors } from '../theme/theme';
import { formatDisplayDate, getTodayISO } from '../utils/formatters';
import { DatePickerModal } from './DatePickerModal';

interface SaleFormModalProps {
  visible: boolean;
  editingSale?: SaleRecord | null;
  currencySymbol: string;
  onDismiss: () => void;
  onSave: (data: {
    id?: number;
    amount: number;
    sale_date: string;
    note: string;
  }) => Promise<void>;
}

export function SaleFormModal({
  visible,
  editingSale,
  currencySymbol,
  onDismiss,
  onSave,
}: SaleFormModalProps) {
  const [amountText, setAmountText] = useState('');
  const [saleDate, setSaleDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editingSale) {
        setAmountText(String(editingSale.amount));
        setSaleDate(editingSale.sale_date);
        setNote(editingSale.note ?? '');
      } else {
        setAmountText('');
        setSaleDate(getTodayISO());
        setNote('');
      }
      setError(null);
      setSaving(false);
    }
  }, [visible, editingSale]);

  const handleSubmit = async () => {
    const parsed = Number(amountText.replace(/,/g, '').trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Please enter a valid sale amount greater than 0.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        id: editingSale?.id,
        amount: parsed,
        sale_date: saleDate,
        note: note.trim(),
      });
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save sale.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Portal>
        <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
          <Dialog.Title style={styles.title}>
            {editingSale ? 'Edit Daily Sale' : 'Add Daily Sale'}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label={`Total Sale Amount (${currencySymbol})`}
              value={amountText}
              onChangeText={t => {
                setAmountText(t);
                if (error) {
                  setError(null);
                }
              }}
              keyboardType="decimal-pad"
              mode="outlined"
              left={<TextInput.Affix text={currencySymbol} />}
              style={styles.input}
              autoFocus={!editingSale}
            />

            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setDatePickerOpen(true)}
              activeOpacity={0.75}>
              <MaterialCommunityIcons
                name="calendar-month"
                size={20}
                color={Colors.primary}
              />
              <View style={styles.dateTextWrap}>
                <Text style={styles.dateLabel}>Sale Date</Text>
                <Text style={styles.dateValue}>
                  {formatDisplayDate(saleDate)} ({saleDate})
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-down"
                size={20}
                color={Colors.textSecondary}
              />
            </TouchableOpacity>

            <TextInput
              label="Optional Note"
              placeholder="e.g., Cash + UPI counter total, festival rush..."
              value={note}
              onChangeText={setNote}
              mode="outlined"
              multiline
              numberOfLines={2}
              style={styles.input}
            />

            {error ? (
              <HelperText type="error" visible>
                {error}
              </HelperText>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={onDismiss} disabled={saving}>
              Cancel
            </Button>
            <Button
              mode="contained"
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}>
              {editingSale ? 'Update Sale' : 'Save Sale'}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <DatePickerModal
        visible={datePickerOpen}
        value={saleDate}
        title="Select Sale Date"
        onDismiss={() => setDatePickerOpen(false)}
        onSelect={setSaleDate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  dialog: {
    borderRadius: 18,
    backgroundColor: Colors.surface,
  },
  title: {
    fontWeight: '700',
    fontSize: 19,
  },
  input: {
    marginBottom: 12,
    backgroundColor: Colors.surface,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    backgroundColor: Colors.surfaceVariant,
  },
  dateTextWrap: {
    flex: 1,
    marginLeft: 10,
  },
  dateLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  dateValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
});
