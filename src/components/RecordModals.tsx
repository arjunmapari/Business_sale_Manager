import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Button,
  Chip,
  Dialog,
  HelperText,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  MessageCategory,
  PaymentMethod,
  WholesalerMessage,
  WholesalerPayment,
  WholesalerPurchase,
  WholesalerReturn,
} from '../types/models';
import { Colors } from '../theme/theme';
import { formatDisplayDate, getTodayISO } from '../utils/formatters';
import { DatePickerModal } from './DatePickerModal';
import {
  SavedImageMeta,
  captureImageFromCamera,
  deleteStoredAttachmentFile,
  pickImagesFromGallery,
} from '../services/imageStorage';

interface ImageAttachmentDraftBarProps {
  wholesalerId: number;
  draftImages: SavedImageMeta[];
  onAddImages: (imgs: SavedImageMeta[]) => void;
  onRemoveDraft: (index: number) => void;
  onError: (msg: string) => void;
}

function ImageAttachmentDraftBar({
  wholesalerId,
  draftImages,
  onAddImages,
  onRemoveDraft,
  onError,
}: ImageAttachmentDraftBarProps) {
  const [busy, setBusy] = useState(false);

  const handleGallery = async () => {
    setBusy(true);
    try {
      const picked = await pickImagesFromGallery(wholesalerId, 5);
      if (picked.length > 0) {
        onAddImages(picked);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to pick images.');
    } finally {
      setBusy(false);
    }
  };

  const handleCamera = async () => {
    setBusy(true);
    try {
      const photo = await captureImageFromCamera(wholesalerId);
      if (photo) {
        onAddImages([photo]);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to capture photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.attachBlock}>
      <Text style={styles.attachLabel}>Receipt / Proof Photos (Optional)</Text>
      <View style={styles.attachButtonsRow}>
        <Button
          mode="outlined"
          icon="camera"
          compact
          onPress={handleCamera}
          disabled={busy}
          style={styles.attachBtn}>
          Camera
        </Button>
        <Button
          mode="outlined"
          icon="image-multiple"
          compact
          onPress={handleGallery}
          disabled={busy}
          style={styles.attachBtn}>
          Gallery
        </Button>
      </View>
      {draftImages.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.thumbScroll}>
          {draftImages.map((img, idx) => (
            <View key={img.relativePath} style={styles.thumbWrap}>
              <Image
                source={{ uri: `file://${img.fullPath}` }}
                style={styles.thumbImg}
              />
              <TouchableOpacity
                style={styles.thumbRemove}
                onPress={() => onRemoveDraft(idx)}>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={20}
                  color={Colors.danger}
                />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

/* ==================== PURCHASE MODAL ==================== */

interface PurchaseModalProps {
  visible: boolean;
  wholesalerId: number;
  currencySymbol: string;
  editing?: WholesalerPurchase | null;
  onDismiss: () => void;
  onSave: (data: {
    id?: number;
    amount: number;
    purchaseDate: string;
    description: string;
    images: SavedImageMeta[];
  }) => Promise<void>;
}

export function PurchaseModal({
  visible,
  wholesalerId,
  currencySymbol,
  editing,
  onDismiss,
  onSave,
}: PurchaseModalProps) {
  const [amountText, setAmountText] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [draftImages, setDraftImages] = useState<SavedImageMeta[]>([]);
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editing) {
        setAmountText(String(editing.amount));
        setPurchaseDate(editing.purchase_date);
        setDescription(editing.description);
      } else {
        setAmountText('');
        setPurchaseDate(getTodayISO());
        setDescription('');
      }
      setDraftImages([]);
      setError(null);
      setSaving(false);
    }
  }, [visible, editing]);

  const handleCancel = async () => {
    for (const img of draftImages) {
      await deleteStoredAttachmentFile(img.relativePath);
    }
    onDismiss();
  };

  const handleSubmit = async () => {
    const amount = Number(amountText.replace(/,/g, '').trim());
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid purchase amount greater than 0.');
      return;
    }
    if (!description.trim()) {
      setError('Enter product or purchase description.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: editing?.id,
        amount,
        purchaseDate,
        description: description.trim(),
        images: draftImages,
      });
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save purchase.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Portal>
        <Dialog visible={visible} onDismiss={handleCancel} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>
            {editing ? 'Edit Purchase Record' : 'Add Purchase Record'}
          </Dialog.Title>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <TextInput
                label={`Purchase Amount (${currencySymbol})`}
                value={amountText}
                onChangeText={t => {
                  setAmountText(t);
                  setError(null);
                }}
                keyboardType="decimal-pad"
                mode="outlined"
                left={<TextInput.Affix text={currencySymbol} />}
                style={styles.input}
              />

              <TouchableOpacity
                style={styles.dateField}
                onPress={() => setDateOpen(true)}>
                <MaterialCommunityIcons
                  name="calendar"
                  size={20}
                  color={Colors.accent}
                />
                <View style={styles.dateFieldBody}>
                  <Text style={styles.dateFieldLabel}>Purchase Date</Text>
                  <Text style={styles.dateFieldValue}>
                    {formatDisplayDate(purchaseDate)} ({purchaseDate})
                  </Text>
                </View>
              </TouchableOpacity>

              <TextInput
                label="Items / Purchase Description"
                placeholder="e.g., 25 pcs Cotton Kurtis, 10 Denim Jeans"
                value={description}
                onChangeText={t => {
                  setDescription(t);
                  setError(null);
                }}
                mode="outlined"
                multiline
                numberOfLines={3}
                style={styles.input}
              />

              <ImageAttachmentDraftBar
                wholesalerId={wholesalerId}
                draftImages={draftImages}
                onAddImages={imgs => setDraftImages(prev => [...prev, ...imgs])}
                onRemoveDraft={async idx => {
                  const removed = draftImages[idx];
                  if (removed) {
                    await deleteStoredAttachmentFile(removed.relativePath);
                  }
                  setDraftImages(prev => prev.filter((_, i) => i !== idx));
                }}
                onError={setError}
              />

              {error ? (
                <HelperText type="error" visible>
                  {error}
                </HelperText>
              ) : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={handleCancel} disabled={saving}>
              Cancel
            </Button>
            <Button
              mode="contained"
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}>
              {editing ? 'Update' : 'Save Purchase'}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <DatePickerModal
        visible={dateOpen}
        value={purchaseDate}
        title="Select Purchase Date"
        onDismiss={() => setDateOpen(false)}
        onSelect={setPurchaseDate}
      />
    </>
  );
}

/* ==================== PAYMENT MODAL ==================== */

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Cheque', 'Other'];

interface PaymentModalProps {
  visible: boolean;
  wholesalerId: number;
  currencySymbol: string;
  editing?: WholesalerPayment | null;
  onDismiss: () => void;
  onSave: (data: {
    id?: number;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    notes: string;
    images: SavedImageMeta[];
  }) => Promise<void>;
}

export function PaymentModal({
  visible,
  wholesalerId,
  currencySymbol,
  editing,
  onDismiss,
  onSave,
}: PaymentModalProps) {
  const [amountText, setAmountText] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [draftImages, setDraftImages] = useState<SavedImageMeta[]>([]);
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editing) {
        setAmountText(String(editing.amount));
        setPaymentDate(editing.payment_date);
        setPaymentMethod(editing.payment_method);
        setNotes(editing.notes ?? '');
      } else {
        setAmountText('');
        setPaymentDate(getTodayISO());
        setPaymentMethod('UPI');
        setNotes('');
      }
      setDraftImages([]);
      setError(null);
      setSaving(false);
    }
  }, [visible, editing]);

  const handleCancel = async () => {
    for (const img of draftImages) {
      await deleteStoredAttachmentFile(img.relativePath);
    }
    onDismiss();
  };

  const handleSubmit = async () => {
    const amount = Number(amountText.replace(/,/g, '').trim());
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid payment amount greater than 0.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: editing?.id,
        amount,
        paymentDate,
        paymentMethod,
        notes: notes.trim(),
        images: draftImages,
      });
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Portal>
        <Dialog visible={visible} onDismiss={handleCancel} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>
            {editing ? 'Edit Payment Record' : 'Record Payment'}
          </Dialog.Title>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <TextInput
                label={`Payment Amount (${currencySymbol})`}
                value={amountText}
                onChangeText={t => {
                  setAmountText(t);
                  setError(null);
                }}
                keyboardType="decimal-pad"
                mode="outlined"
                left={<TextInput.Affix text={currencySymbol} />}
                style={styles.input}
              />

              <TouchableOpacity
                style={styles.dateField}
                onPress={() => setDateOpen(true)}>
                <MaterialCommunityIcons
                  name="calendar"
                  size={20}
                  color={Colors.success}
                />
                <View style={styles.dateFieldBody}>
                  <Text style={styles.dateFieldLabel}>Payment Date</Text>
                  <Text style={styles.dateFieldValue}>
                    {formatDisplayDate(paymentDate)} ({paymentDate})
                  </Text>
                </View>
              </TouchableOpacity>

              <Text style={styles.attachLabel}>Payment Method</Text>
              <View style={styles.methodRow}>
                {PAYMENT_METHODS.map(method => (
                  <Chip
                    key={method}
                    selected={paymentMethod === method}
                    onPress={() => setPaymentMethod(method)}
                    style={[
                      styles.methodChip,
                      paymentMethod === method && styles.methodChipActive,
                    ]}
                    textStyle={
                      paymentMethod === method
                        ? styles.methodTextActive
                        : undefined
                    }>
                    {method}
                  </Chip>
                ))}
              </View>

              <TextInput
                label="Payment Notes (Optional)"
                placeholder="e.g., GPay ref #4589, settled bill #12"
                value={notes}
                onChangeText={setNotes}
                mode="outlined"
                multiline
                numberOfLines={2}
                style={styles.input}
              />

              <ImageAttachmentDraftBar
                wholesalerId={wholesalerId}
                draftImages={draftImages}
                onAddImages={imgs => setDraftImages(prev => [...prev, ...imgs])}
                onRemoveDraft={async idx => {
                  const removed = draftImages[idx];
                  if (removed) {
                    await deleteStoredAttachmentFile(removed.relativePath);
                  }
                  setDraftImages(prev => prev.filter((_, i) => i !== idx));
                }}
                onError={setError}
              />

              {error ? (
                <HelperText type="error" visible>
                  {error}
                </HelperText>
              ) : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={handleCancel} disabled={saving}>
              Cancel
            </Button>
            <Button
              mode="contained"
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}>
              {editing ? 'Update' : 'Save Payment'}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <DatePickerModal
        visible={dateOpen}
        value={paymentDate}
        title="Select Payment Date"
        onDismiss={() => setDateOpen(false)}
        onSelect={setPaymentDate}
      />
    </>
  );
}

/* ==================== RETURN MODAL ==================== */

interface ReturnModalProps {
  visible: boolean;
  wholesalerId: number;
  currencySymbol: string;
  editing?: WholesalerReturn | null;
  onDismiss: () => void;
  onSave: (data: {
    id?: number;
    amount: number;
    returnDate: string;
    description: string;
    images: SavedImageMeta[];
  }) => Promise<void>;
}

export function ReturnModal({
  visible,
  wholesalerId,
  currencySymbol,
  editing,
  onDismiss,
  onSave,
}: ReturnModalProps) {
  const [returnDate, setReturnDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [draftImages, setDraftImages] = useState<SavedImageMeta[]>([]);
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editing) {
        setReturnDate(editing.return_date);
        setDescription(editing.description);
        setAmountText(editing.amount > 0 ? String(editing.amount) : '');
      } else {
        setReturnDate(getTodayISO());
        setDescription('');
        setAmountText('');
      }
      setDraftImages([]);
      setError(null);
      setSaving(false);
    }
  }, [visible, editing]);

  const handleCancel = async () => {
    for (const img of draftImages) {
      await deleteStoredAttachmentFile(img.relativePath);
    }
    onDismiss();
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      setError('Enter return goods description.');
      return;
    }
    const parsedAmount = amountText.trim()
      ? Number(amountText.replace(/,/g, '').trim())
      : 0;
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('Return amount cannot be negative.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: editing?.id,
        amount: parsedAmount,
        returnDate,
        description: description.trim(),
        images: draftImages,
      });
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save return.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Portal>
        <Dialog visible={visible} onDismiss={handleCancel} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>
            {editing ? 'Edit Return Record' : 'Record Returned Goods'}
          </Dialog.Title>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <TouchableOpacity
                style={styles.dateField}
                onPress={() => setDateOpen(true)}>
                <MaterialCommunityIcons
                  name="calendar"
                  size={20}
                  color={Colors.warning}
                />
                <View style={styles.dateFieldBody}>
                  <Text style={styles.dateFieldLabel}>Return Date</Text>
                  <Text style={styles.dateFieldValue}>
                    {formatDisplayDate(returnDate)} ({returnDate})
                  </Text>
                </View>
              </TouchableOpacity>

              <TextInput
                label="Return Description"
                placeholder="e.g., 4 pcs damaged shirts returned via courier"
                value={description}
                onChangeText={t => {
                  setDescription(t);
                  setError(null);
                }}
                mode="outlined"
                multiline
                numberOfLines={3}
                style={styles.input}
              />

              <TextInput
                label={`Return Credit Amount (${currencySymbol}) (Optional)`}
                value={amountText}
                onChangeText={t => {
                  setAmountText(t);
                  setError(null);
                }}
                keyboardType="decimal-pad"
                mode="outlined"
                left={<TextInput.Affix text={currencySymbol} />}
                style={styles.input}
              />

              <ImageAttachmentDraftBar
                wholesalerId={wholesalerId}
                draftImages={draftImages}
                onAddImages={imgs => setDraftImages(prev => [...prev, ...imgs])}
                onRemoveDraft={async idx => {
                  const removed = draftImages[idx];
                  if (removed) {
                    await deleteStoredAttachmentFile(removed.relativePath);
                  }
                  setDraftImages(prev => prev.filter((_, i) => i !== idx));
                }}
                onError={setError}
              />

              {error ? (
                <HelperText type="error" visible>
                  {error}
                </HelperText>
              ) : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={handleCancel} disabled={saving}>
              Cancel
            </Button>
            <Button
              mode="contained"
              onPress={handleSubmit}
              loading={saving}
              disabled={saving}>
              {editing ? 'Update' : 'Save Return'}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <DatePickerModal
        visible={dateOpen}
        value={returnDate}
        title="Select Return Date"
        onDismiss={() => setDateOpen(false)}
        onSelect={setReturnDate}
      />
    </>
  );
}

/* ==================== EDIT MESSAGE MODAL ==================== */

const MESSAGE_TAGS: { value: MessageCategory; label: string }[] = [
  { value: 'text', label: 'General' },
  { value: 'purchase', label: 'Purchase Note' },
  { value: 'payment', label: 'Payment Note' },
  { value: 'return', label: 'Return Note' },
  { value: 'note', label: 'Important' },
];

interface MessageEditModalProps {
  visible: boolean;
  editing?: WholesalerMessage | null;
  initialCategory?: MessageCategory;
  onDismiss: () => void;
  onSave: (data: {
    id?: number;
    content: string;
    category: MessageCategory;
  }) => Promise<void>;
}

export function MessageEditModal({
  visible,
  editing,
  initialCategory = 'note',
  onDismiss,
  onSave,
}: MessageEditModalProps) {
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MessageCategory>(initialCategory);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editing) {
        setContent(editing.content ?? '');
        setCategory(editing.message_type);
      } else {
        setContent('');
        setCategory(initialCategory);
      }
      setError(null);
      setSaving(false);
    }
  }, [visible, editing, initialCategory]);

  const handleSubmit = async () => {
    if (!content.trim()) {
      setError('Message cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: editing?.id,
        content: content.trim(),
        category,
      });
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save message.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title style={styles.dialogTitle}>
          {editing ? 'Edit Message' : 'Add Tagged Note'}
        </Dialog.Title>
        <Dialog.Content>
          <View style={styles.methodRow}>
            {MESSAGE_TAGS.map(t => (
              <Chip
                key={t.value}
                selected={category === t.value}
                onPress={() => setCategory(t.value)}
                style={[
                  styles.methodChip,
                  category === t.value && styles.methodChipActive,
                ]}
                textStyle={
                  category === t.value ? styles.methodTextActive : undefined
                }>
                {t.label}
              </Chip>
            ))}
          </View>
          <TextInput
            label="Message / Details"
            value={content}
            onChangeText={t => {
              setContent(t);
              setError(null);
            }}
            mode="outlined"
            multiline
            numberOfLines={4}
            style={styles.input}
            autoFocus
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
            Save
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    borderRadius: 18,
    backgroundColor: Colors.surface,
    maxHeight: '85%',
  },
  dialogTitle: {
    fontWeight: '700',
    fontSize: 18,
  },
  scrollArea: {
    paddingHorizontal: 20,
    maxHeight: 420,
  },
  input: {
    marginBottom: 12,
    backgroundColor: Colors.surface,
  },
  dateField: {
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
  dateFieldBody: {
    marginLeft: 10,
    flex: 1,
  },
  dateFieldLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  dateFieldValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  methodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  methodChip: {
    backgroundColor: Colors.surfaceVariant,
  },
  methodChipActive: {
    backgroundColor: Colors.primaryLight,
  },
  methodTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  attachBlock: {
    marginTop: 4,
    marginBottom: 8,
  },
  attachLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  attachButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  attachBtn: {
    borderRadius: 10,
  },
  thumbScroll: {
    marginTop: 10,
  },
  thumbWrap: {
    marginRight: 10,
    position: 'relative',
  },
  thumbImg: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: Colors.surfaceVariant,
  },
  thumbRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: Colors.white,
    borderRadius: 12,
  },
});
