import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Checkbox,
  Chip,
  Dialog,
  IconButton,
  Menu,
  Portal,
  Surface,
  Text,
} from 'react-native-paper';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getWholesalerById } from '../database/wholesalersRepo';
import {
  addWholesalerMessage,
  addWholesalerPayment,
  addWholesalerPurchase,
  addWholesalerReturn,
  deleteWholesalerMessage,
  deleteWholesalerPayment,
  deleteWholesalerPurchase,
  deleteWholesalerReturn,
  getWholesalerTimeline,
  updateWholesalerMessage,
  updateWholesalerPayment,
  updateWholesalerPurchase,
  updateWholesalerReturn,
} from '../database/wholesalerRecordsRepo';
import {
  captureImageFromCamera,
  pickImagesFromGallery,
  resolveAttachmentUri,
} from '../services/imageStorage';
import {
  shareCompleteWholesalerHistory,
  shareSelectedTimelineItems,
  shareSingleAttachment,
  shareTimelineItem,
} from '../services/shareService';
import { useAppContext } from '../context/AppContext';
import { Colors } from '../theme/theme';
import {
  formatCurrency,
  formatDisplayDate,
  formatShortDate,
  formatTime,
  getInitials,
  getMonthName,
  getTodayISO,
} from '../utils/formatters';
import {
  AttachmentRecord,
  MessageCategory,
  PaymentMethod,
  RootStackParamList,
  TimelineItem,
  WholesalerMessage,
  WholesalerPayment,
  WholesalerPurchase,
  WholesalerReturn,
  WholesalerSummary,
} from '../types/models';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DatePickerModal } from '../components/DatePickerModal';
import { EmptyState } from '../components/EmptyState';
import {
  MessageEditModal,
  PaymentModal,
  PurchaseModal,
  ReturnModal,
} from '../components/RecordModals';

type FilterTab =
  | 'all'
  | 'purchase'
  | 'payment'
  | 'return'
  | 'message'
  | 'receipts';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'purchase', label: 'Purchases' },
  { key: 'payment', label: 'Payments' },
  { key: 'return', label: 'Returns' },
  { key: 'message', label: 'Notes' },
  { key: 'receipts', label: 'Receipts' },
];

export function WholesalerDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<RouteProp<RootStackParamList, 'WholesalerDetail'>>();
  const { wholesalerId } = route.params;
  const { preferences, dataVersion, bumpDataVersion, showToast } =
    useAppContext();

  const listRef = useRef<FlatList<TimelineItem>>(null);
  const now = new Date();

  const [wholesaler, setWholesaler] = useState<WholesalerSummary | null>(null);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & search
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilterMode, setDateFilterMode] = useState<'none' | 'date' | 'month'>('none');
  const [filterDate, setFilterDate] = useState(getTodayISO());
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [dateFilterPickerOpen, setDateFilterPickerOpen] = useState(false);

  // Composer & menus
  const [composerText, setComposerText] = useState('');
  const [menuVisible, setMenuVisible] = useState(false);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [profileDialogVisible, setProfileDialogVisible] = useState(false);

  // Multi-select share mode
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useState<Set<number>>(
    new Set(),
  );

  // Record Modals
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] =
    useState<WholesalerPurchase | null>(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] =
    useState<WholesalerPayment | null>(null);

  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [editingReturn, setEditingReturn] =
    useState<WholesalerReturn | null>(null);

  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [editingMessage, setEditingMessage] =
    useState<WholesalerMessage | null>(null);

  // Delete confirmation
  const [deletingItem, setDeletingItem] = useState<TimelineItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [w, items] = await Promise.all([
        getWholesalerById(wholesalerId),
        getWholesalerTimeline(wholesalerId, {
          type: activeTab,
          searchQuery,
          date: dateFilterMode === 'date' ? filterDate : undefined,
          month: dateFilterMode === 'month' ? filterMonth : undefined,
          year: dateFilterMode === 'month' ? filterYear : undefined,
        }),
      ]);
      setWholesaler(w);
      setTimeline(items);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load wholesaler data.',
        true,
      );
    } finally {
      setLoading(false);
    }
  }, [
    wholesalerId,
    activeTab,
    searchQuery,
    dateFilterMode,
    filterDate,
    filterMonth,
    filterYear,
    showToast,
  ]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  useEffect(() => {
    loadData();
  }, [dataVersion, loadData]);

  const currency = preferences.currencySymbol;

  const handleSendQuickText = async () => {
    const trimmed = composerText.trim();
    if (!trimmed) {
      return;
    }
    setComposerText('');
    try {
      await addWholesalerMessage({
        wholesalerId,
        messageType: 'text',
        content: trimmed,
      });
      bumpDataVersion();
      await loadData();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to send message.',
        true,
      );
    }
  };

  const handleQuickCamera = async () => {
    try {
      const img = await captureImageFromCamera(wholesalerId);
      if (!img) {
        return;
      }
      await addWholesalerMessage({
        wholesalerId,
        messageType: 'image',
        content: 'Receipt photo',
        images: [img],
      });
      showToast('Receipt photo saved.');
      bumpDataVersion();
      await loadData();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Camera capture failed.',
        true,
      );
    }
  };

  const handleQuickGallery = async () => {
    try {
      const imgs = await pickImagesFromGallery(wholesalerId, 5);
      if (imgs.length === 0) {
        return;
      }
      await addWholesalerMessage({
        wholesalerId,
        messageType: 'image',
        content:
          imgs.length === 1
            ? 'Receipt image'
            : `${imgs.length} receipt images`,
        images: imgs,
      });
      showToast(
        imgs.length === 1
          ? 'Receipt image saved.'
          : `${imgs.length} receipt images saved.`,
      );
      bumpDataVersion();
      await loadData();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gallery selection failed.',
        true,
      );
    }
  };

  const handleSavePurchase = async (data: {
    id?: number;
    amount: number;
    purchaseDate: string;
    description: string;
    images: any[];
  }) => {
    if (data.id) {
      await updateWholesalerPurchase({
        id: data.id,
        wholesalerId,
        amount: data.amount,
        purchaseDate: data.purchaseDate,
        description: data.description,
        newImages: data.images,
      });
      showToast('Purchase updated.');
    } else {
      await addWholesalerPurchase({
        wholesalerId,
        amount: data.amount,
        purchaseDate: data.purchaseDate,
        description: data.description,
        images: data.images,
      });
      showToast('Purchase recorded.');
    }
    bumpDataVersion();
    await loadData();
  };

  const handleSavePayment = async (data: {
    id?: number;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    notes: string;
    images: any[];
  }) => {
    if (data.id) {
      await updateWholesalerPayment({
        id: data.id,
        wholesalerId,
        amount: data.amount,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        notes: data.notes,
        newImages: data.images,
      });
      showToast('Payment updated.');
    } else {
      await addWholesalerPayment({
        wholesalerId,
        amount: data.amount,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        notes: data.notes,
        images: data.images,
      });
      showToast('Payment recorded.');
    }
    bumpDataVersion();
    await loadData();
  };

  const handleSaveReturn = async (data: {
    id?: number;
    amount: number;
    returnDate: string;
    description: string;
    images: any[];
  }) => {
    if (data.id) {
      await updateWholesalerReturn({
        id: data.id,
        wholesalerId,
        amount: data.amount,
        returnDate: data.returnDate,
        description: data.description,
        newImages: data.images,
      });
      showToast('Return updated.');
    } else {
      await addWholesalerReturn({
        wholesalerId,
        amount: data.amount,
        returnDate: data.returnDate,
        description: data.description,
        images: data.images,
      });
      showToast('Return recorded.');
    }
    bumpDataVersion();
    await loadData();
  };

  const handleSaveMessage = async (data: {
    id?: number;
    content: string;
    category: MessageCategory;
  }) => {
    if (data.id) {
      await updateWholesalerMessage(data.id, data.content, data.category);
      showToast('Message updated.');
    } else {
      await addWholesalerMessage({
        wholesalerId,
        messageType: data.category,
        content: data.content,
      });
      showToast('Note added.');
    }
    bumpDataVersion();
    await loadData();
  };

  const handleConfirmDeleteItem = async () => {
    if (!deletingItem) {
      return;
    }
    try {
      if (deletingItem.type === 'message') {
        await deleteWholesalerMessage(deletingItem.id);
      } else if (deletingItem.type === 'purchase') {
        await deleteWholesalerPurchase(deletingItem.id);
      } else if (deletingItem.type === 'payment') {
        await deleteWholesalerPayment(deletingItem.id);
      } else if (deletingItem.type === 'return') {
        await deleteWholesalerReturn(deletingItem.id);
      }
      setDeletingItem(null);
      showToast('Record deleted.');
      bumpDataVersion();
      await loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete record.',
        true,
      );
    }
  };

  const toggleItemSelection = (key: string) => {
    setSelectedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleAttachmentSelection = (id: number) => {
    setSelectedAttachmentIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedKeys(new Set());
    setSelectedAttachmentIds(new Set());
  };

  const allAttachmentsInTimeline = useMemo(() => {
    const map = new Map<number, AttachmentRecord>();
    for (const item of timeline) {
      for (const att of item.attachments) {
        map.set(att.id, att);
      }
    }
    return map;
  }, [timeline]);

  const handleShareSelected = async () => {
    if (!wholesaler) {
      return;
    }
    const chosenItems = timeline.filter(i => selectedKeys.has(i.key));
    const extraAtts: AttachmentRecord[] = [];
    selectedAttachmentIds.forEach(id => {
      const found = allAttachmentsInTimeline.get(id);
      if (found) {
        extraAtts.push(found);
      }
    });

    if (chosenItems.length === 0 && extraAtts.length === 0) {
      showToast('Select at least one record or image to share.', true);
      return;
    }

    try {
      await shareSelectedTimelineItems({
        items: chosenItems,
        wholesaler,
        shopName: preferences.shopName,
        currencySymbol: currency,
        extraAttachments: extraAtts,
      });
      exitSelectionMode();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to share selected items.',
        true,
      );
    }
  };

  const handleShareCompleteHistory = async (includeImages: boolean) => {
    setMenuVisible(false);
    if (!wholesaler) {
      return;
    }
    try {
      const fullItems = await getWholesalerTimeline(wholesalerId, { type: 'all' });
      await shareCompleteWholesalerHistory({
        items: fullItems,
        wholesaler,
        shopName: preferences.shopName,
        currencySymbol: currency,
        includeImages,
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to share history.',
        true,
      );
    }
  };

  const handleShareItem = async (item: TimelineItem) => {
    if (!wholesaler) {
      return;
    }
    try {
      await shareTimelineItem(
        item,
        wholesaler.name,
        preferences.shopName,
        currency,
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to share record.',
        true,
      );
    }
  };

  const handleShareImage = async (att: AttachmentRecord) => {
    try {
      await shareSingleAttachment(att, wholesaler?.name);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to share image.',
        true,
      );
    }
  };

  const stepFilterMonth = (delta: number) => {
    let m = filterMonth + delta;
    let y = filterYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setFilterMonth(m);
    setFilterYear(y);
  };

  const renderAttachmentsGrid = (item: TimelineItem) => {
    if (item.attachments.length === 0) {
      return null;
    }
    return (
      <View style={styles.attGrid}>
        {item.attachments.map(att => {
          const uri = resolveAttachmentUri(att.file_path);
          const isImgSelected = selectedAttachmentIds.has(att.id);
          return (
            <View key={att.id} style={styles.attCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  if (selectionMode) {
                    toggleAttachmentSelection(att.id);
                  } else {
                    navigation.navigate('ImageViewer', {
                      attachmentId: att.id,
                      filePath: att.file_path,
                      fileName: att.file_name,
                      caption: att.caption,
                      createdAt: att.created_at,
                      wholesalerName: wholesaler?.name,
                    });
                  }
                }}
                onLongPress={() => {
                  if (!selectionMode) {
                    setSelectionMode(true);
                  }
                  toggleAttachmentSelection(att.id);
                }}>
                <Image source={{ uri }} style={styles.attThumb} />
                {selectionMode ? (
                  <View
                    style={[
                      styles.imgSelectBadge,
                      isImgSelected && styles.imgSelectBadgeActive,
                    ]}>
                    <MaterialCommunityIcons
                      name={isImgSelected ? 'check-circle' : 'circle-outline'}
                      size={20}
                      color={isImgSelected ? Colors.white : Colors.white}
                    />
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.imgShareBadge}
                    onPress={() => handleShareImage(att)}>
                    <MaterialCommunityIcons
                      name="share-variant"
                      size={15}
                      color={Colors.white}
                    />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    );
  };

  const renderTimelineItem = ({
    item,
    index,
  }: {
    item: TimelineItem;
    index: number;
  }) => {
    const prevDate = index > 0 ? timeline[index - 1].record_date : null;
    const showDatePill = item.record_date !== prevDate;
    const isSelected = selectedKeys.has(item.key);

    return (
      <View>
        {showDatePill ? (
          <View style={styles.datePillWrap}>
            <View style={styles.datePill}>
              <Text style={styles.datePillText}>
                {formatDisplayDate(item.record_date)}
              </Text>
            </View>
          </View>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.92}
          onPress={() => {
            if (selectionMode) {
              toggleItemSelection(item.key);
            }
          }}
          onLongPress={() => {
            if (!selectionMode) {
              setSelectionMode(true);
            }
            toggleItemSelection(item.key);
          }}
          style={[
            styles.itemRowWrap,
            isSelected && styles.itemRowSelected,
          ]}>
          {selectionMode ? (
            <Checkbox
              status={isSelected ? 'checked' : 'unchecked'}
              onPress={() => toggleItemSelection(item.key)}
              color={Colors.primary}
            />
          ) : null}

          <View style={styles.itemCardFlex}>
            {/* MESSAGE BUBBLE */}
            {item.type === 'message' && item.message ? (
              <View style={styles.messageAlignRight}>
                <Surface style={styles.messageBubble} elevation={1}>
                  {item.message.message_type !== 'text' ? (
                    <View style={styles.msgTagRow}>
                      <Text style={styles.msgTagText}>
                        {item.message.message_type.toUpperCase()}
                      </Text>
                    </View>
                  ) : null}
                  {item.message.content ? (
                    <Text style={styles.msgBodyText}>
                      {item.message.content}
                    </Text>
                  ) : null}
                  {renderAttachmentsGrid(item)}
                  <View style={styles.bubbleFooter}>
                    <Text style={styles.bubbleTime}>
                      {formatTime(item.created_at)}
                      {item.updated_at !== item.created_at ? ' • edited' : ''}
                    </Text>
                    <View style={styles.bubbleActions}>
                      <TouchableOpacity
                        style={styles.miniAction}
                        onPress={() => handleShareItem(item)}>
                        <MaterialCommunityIcons
                          name="share-variant"
                          size={15}
                          color={Colors.whatsappGreen}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.miniAction}
                        onPress={() => {
                          setEditingMessage(item.message ?? null);
                          setMessageModalOpen(true);
                        }}>
                        <MaterialCommunityIcons
                          name="pencil-outline"
                          size={15}
                          color={Colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.miniAction}
                        onPress={() => setDeletingItem(item)}>
                        <MaterialCommunityIcons
                          name="delete-outline"
                          size={15}
                          color={Colors.danger}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Surface>
              </View>
            ) : null}

            {/* PURCHASE RECORD */}
            {item.type === 'purchase' && item.purchase ? (
              <Surface
                style={[styles.structuredCard, styles.purchaseBorder]}
                elevation={1}>
                <View style={styles.cardHeaderRow}>
                  <View
                    style={[
                      styles.typeBadge,
                      { backgroundColor: Colors.accentLight },
                    ]}>
                    <MaterialCommunityIcons
                      name="package-variant-closed"
                      size={14}
                      color={Colors.accent}
                    />
                    <Text style={[styles.typeBadgeText, { color: Colors.accent }]}>
                      PURCHASE
                    </Text>
                  </View>
                  <Text style={styles.recordDateText}>
                    {formatShortDate(item.purchase.purchase_date)}
                  </Text>
                </View>

                <Text style={[styles.recordAmount, { color: Colors.accent }]}>
                  {formatCurrency(item.purchase.amount, currency)}
                </Text>
                <Text style={styles.recordDesc}>
                  {item.purchase.description}
                </Text>
                {renderAttachmentsGrid(item)}

                <View style={styles.recordFooter}>
                  <Text style={styles.bubbleTime}>
                    {formatTime(item.created_at)}
                  </Text>
                  <View style={styles.recordActions}>
                    <Button
                      compact
                      mode="text"
                      icon="share-variant"
                      onPress={() => handleShareItem(item)}>
                      Share
                    </Button>
                    <IconButton
                      icon="pencil-outline"
                      size={18}
                      onPress={() => {
                        setEditingPurchase(item.purchase ?? null);
                        setPurchaseModalOpen(true);
                      }}
                    />
                    <IconButton
                      icon="delete-outline"
                      size={18}
                      iconColor={Colors.danger}
                      onPress={() => setDeletingItem(item)}
                    />
                  </View>
                </View>
              </Surface>
            ) : null}

            {/* PAYMENT RECORD */}
            {item.type === 'payment' && item.payment ? (
              <Surface
                style={[styles.structuredCard, styles.paymentBorder]}
                elevation={1}>
                <View style={styles.cardHeaderRow}>
                  <View
                    style={[
                      styles.typeBadge,
                      { backgroundColor: Colors.successLight },
                    ]}>
                    <MaterialCommunityIcons
                      name="cash-check"
                      size={14}
                      color={Colors.success}
                    />
                    <Text style={[styles.typeBadgeText, { color: Colors.success }]}>
                      PAYMENT • {item.payment.payment_method}
                    </Text>
                  </View>
                  <Text style={styles.recordDateText}>
                    {formatShortDate(item.payment.payment_date)}
                  </Text>
                </View>

                <Text style={[styles.recordAmount, { color: Colors.success }]}>
                  {formatCurrency(item.payment.amount, currency)}
                </Text>
                {item.payment.notes ? (
                  <Text style={styles.recordDesc}>{item.payment.notes}</Text>
                ) : null}
                {renderAttachmentsGrid(item)}

                <View style={styles.recordFooter}>
                  <Text style={styles.bubbleTime}>
                    {formatTime(item.created_at)}
                  </Text>
                  <View style={styles.recordActions}>
                    <Button
                      compact
                      mode="text"
                      icon="share-variant"
                      onPress={() => handleShareItem(item)}>
                      Share
                    </Button>
                    <IconButton
                      icon="pencil-outline"
                      size={18}
                      onPress={() => {
                        setEditingPayment(item.payment ?? null);
                        setPaymentModalOpen(true);
                      }}
                    />
                    <IconButton
                      icon="delete-outline"
                      size={18}
                      iconColor={Colors.danger}
                      onPress={() => setDeletingItem(item)}
                    />
                  </View>
                </View>
              </Surface>
            ) : null}

            {/* RETURN RECORD */}
            {item.type === 'return' && item.returnItem ? (
              <Surface
                style={[styles.structuredCard, styles.returnBorder]}
                elevation={1}>
                <View style={styles.cardHeaderRow}>
                  <View
                    style={[
                      styles.typeBadge,
                      { backgroundColor: Colors.warningLight },
                    ]}>
                    <MaterialCommunityIcons
                      name="keyboard-return"
                      size={14}
                      color={Colors.warning}
                    />
                    <Text style={[styles.typeBadgeText, { color: Colors.warning }]}>
                      RETURNED GOODS
                    </Text>
                  </View>
                  <Text style={styles.recordDateText}>
                    {formatShortDate(item.returnItem.return_date)}
                  </Text>
                </View>

                {item.returnItem.amount > 0 ? (
                  <Text style={[styles.recordAmount, { color: Colors.warning }]}>
                    Credit: {formatCurrency(item.returnItem.amount, currency)}
                  </Text>
                ) : null}
                <Text style={styles.recordDesc}>
                  {item.returnItem.description}
                </Text>
                {renderAttachmentsGrid(item)}

                <View style={styles.recordFooter}>
                  <Text style={styles.bubbleTime}>
                    {formatTime(item.created_at)}
                  </Text>
                  <View style={styles.recordActions}>
                    <Button
                      compact
                      mode="text"
                      icon="share-variant"
                      onPress={() => handleShareItem(item)}>
                      Share
                    </Button>
                    <IconButton
                      icon="pencil-outline"
                      size={18}
                      onPress={() => {
                        setEditingReturn(item.returnItem ?? null);
                        setReturnModalOpen(true);
                      }}
                    />
                    <IconButton
                      icon="delete-outline"
                      size={18}
                      iconColor={Colors.danger}
                      onPress={() => setDeletingItem(item)}
                    />
                  </View>
                </View>
              </Surface>
            ) : null}
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading && !wholesaler) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!wholesaler) {
    return (
      <View style={styles.loadingScreen}>
        <EmptyState
          icon="account-alert"
          title="Wholesaler not found"
          subtitle="This wholesaler may have been deleted."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  const totalSelectedCount = selectedKeys.size + selectedAttachmentIds.size;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* WhatsApp-style Header */}
      <Appbar.Header style={styles.whatsappHeader}>
        {selectionMode ? (
          <>
            <Appbar.Action
              icon="close"
              color={Colors.white}
              onPress={exitSelectionMode}
            />
            <Appbar.Content
              title={`${totalSelectedCount} selected`}
              titleStyle={styles.headerTitle}
            />
            <Appbar.Action
              icon="share-variant"
              color={Colors.white}
              onPress={handleShareSelected}
            />
          </>
        ) : (
          <>
            <Appbar.BackAction
              color={Colors.white}
              onPress={() => navigation.goBack()}
            />
            <TouchableOpacity
              style={styles.headerProfileTouch}
              activeOpacity={0.8}
              onPress={() => setProfileDialogVisible(true)}>
              <View style={styles.headerAvatar}>
                <Text style={styles.headerAvatarText}>
                  {getInitials(wholesaler.name)}
                </Text>
              </View>
              <View style={styles.headerTitleCol}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {wholesaler.name}
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {wholesaler.shop_name} • {wholesaler.phone}
                </Text>
              </View>
            </TouchableOpacity>

            <Appbar.Action
              icon="magnify"
              color={Colors.white}
              onPress={() => setSearchOpen(s => !s)}
            />
            <Appbar.Action
              icon="checkbox-multiple-marked-outline"
              color={Colors.white}
              onPress={() => setSelectionMode(true)}
            />
            <Menu
              visible={menuVisible}
              onDismiss={() => setMenuVisible(false)}
              anchor={
                <Appbar.Action
                  icon="dots-vertical"
                  color={Colors.white}
                  onPress={() => setMenuVisible(true)}
                />
              }>
              <Menu.Item
                leadingIcon="share-all"
                title="Share Complete History (with Receipts)"
                onPress={() => handleShareCompleteHistory(true)}
              />
              <Menu.Item
                leadingIcon="text-box-outline"
                title="Share History Summary (Text)"
                onPress={() => handleShareCompleteHistory(false)}
              />
              <Menu.Item
                leadingIcon="account-edit"
                title="Edit Wholesaler"
                onPress={() => {
                  setMenuVisible(false);
                  navigation.navigate('WholesalerForm', { wholesalerId });
                }}
              />
              <Menu.Item
                leadingIcon="information-outline"
                title="Wholesaler Profile"
                onPress={() => {
                  setMenuVisible(false);
                  setProfileDialogVisible(true);
                }}
              />
            </Menu>
          </>
        )}
      </Appbar.Header>

      {/* Summary Strip */}
      <View style={styles.summaryStrip}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLbl}>Purchases</Text>
          <Text style={styles.summaryVal}>
            {formatCurrency(wholesaler.total_purchases, currency)}
          </Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLbl}>Paid</Text>
          <Text style={[styles.summaryVal, styles.summaryValPaid]}>
            {formatCurrency(wholesaler.total_payments, currency)}
          </Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLbl}>Returns</Text>
          <Text style={[styles.summaryVal, styles.summaryValReturn]}>
            {formatCurrency(wholesaler.total_returns, currency)}
          </Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLbl}>Balance</Text>
          <Text style={[styles.summaryVal, styles.summaryValBalance]}>
            {formatCurrency(wholesaler.balance, currency)}
          </Text>
        </View>
      </View>

      {/* Filter & Search Controls */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsScroll}>
          {FILTER_TABS.map(tab => (
            <Chip
              key={tab.key}
              selected={activeTab === tab.key}
              onPress={() => setActiveTab(tab.key)}
              compact
              style={[
                styles.filterChip,
                activeTab === tab.key && styles.filterChipActive,
              ]}
              textStyle={
                activeTab === tab.key
                  ? styles.filterChipTextActive
                  : styles.filterChipText
              }>
              {tab.label}
            </Chip>
          ))}
          <Chip
            compact
            icon="calendar"
            selected={dateFilterMode === 'date'}
            onPress={() => {
              if (dateFilterMode === 'date') {
                setDateFilterMode('none');
              } else {
                setDateFilterMode('date');
                setDateFilterPickerOpen(true);
              }
            }}
            style={[
              styles.filterChip,
              dateFilterMode === 'date' && styles.filterChipActive,
            ]}>
            {dateFilterMode === 'date' ? filterDate : 'By Date'}
          </Chip>
          <Chip
            compact
            icon="calendar-month"
            selected={dateFilterMode === 'month'}
            onPress={() =>
              setDateFilterMode(m => (m === 'month' ? 'none' : 'month'))
            }
            style={[
              styles.filterChip,
              dateFilterMode === 'month' && styles.filterChipActive,
            ]}>
            {dateFilterMode === 'month'
              ? `${getMonthName(filterMonth, true)} ${filterYear}`
              : 'By Month'}
          </Chip>
        </ScrollView>

        {searchOpen ? (
          <View style={styles.searchRow}>
            <RNTextInput
              placeholder="Search messages, descriptions, amounts..."
              placeholderTextColor={Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchInput}
              autoFocus
            />
            {searchQuery ? (
              <IconButton
                icon="close"
                size={18}
                onPress={() => setSearchQuery('')}
              />
            ) : null}
          </View>
        ) : null}

        {dateFilterMode === 'month' ? (
          <View style={styles.monthStepper}>
            <IconButton
              icon="chevron-left"
              size={18}
              onPress={() => stepFilterMonth(-1)}
            />
            <Text style={styles.monthStepperText}>
              {getMonthName(filterMonth)} {filterYear}
            </Text>
            <IconButton
              icon="chevron-right"
              size={18}
              onPress={() => stepFilterMonth(1)}
            />
            <Button
              compact
              onPress={() => setDateFilterMode('none')}>
              Clear
            </Button>
          </View>
        ) : null}
      </View>

      {/* Chat & Ledger Timeline */}
      <FlatList
        ref={listRef}
        data={timeline}
        keyExtractor={item => item.key}
        renderItem={renderTimelineItem}
        contentContainerStyle={styles.timelineContent}
        style={styles.chatCanvas}
        ListEmptyComponent={
          <EmptyState
            icon="message-text-outline"
            title="No records yet"
            subtitle="Send a message, capture a receipt photo, or tap + below to record a purchase, payment, or return."
          />
        }
      />

      {/* Multi-Select Bottom Bar OR WhatsApp Composer */}
      {selectionMode ? (
        <Surface
          style={[
            styles.selectionFooter,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
          elevation={4}>
          <Button mode="outlined" onPress={exitSelectionMode}>
            Cancel
          </Button>
          <Button
            mode="contained"
            icon="whatsapp"
            buttonColor={Colors.whatsappTeal}
            onPress={handleShareSelected}
            style={styles.shareSelectedBtn}>
            Share Selected ({totalSelectedCount})
          </Button>
        </Surface>
      ) : (
        <Surface
          style={[
            styles.composerBar,
            { paddingBottom: Math.max(insets.bottom, 8) },
          ]}
          elevation={3}>
          <IconButton
            icon="plus-circle"
            size={26}
            iconColor={Colors.whatsappGreen}
            onPress={() => setActionSheetVisible(true)}
            style={styles.composerIconBtn}
          />
          <View style={styles.composerInputWrap}>
            <RNTextInput
              placeholder="Message or note..."
              placeholderTextColor={Colors.textMuted}
              value={composerText}
              onChangeText={setComposerText}
              multiline
              style={styles.composerInput}
            />
            <IconButton
              icon="image-outline"
              size={21}
              iconColor={Colors.textSecondary}
              onPress={handleQuickGallery}
              style={styles.inlineIcon}
            />
            <IconButton
              icon="camera-outline"
              size={21}
              iconColor={Colors.textSecondary}
              onPress={handleQuickCamera}
              style={styles.inlineIcon}
            />
          </View>
          <TouchableOpacity
            style={[
              styles.sendBtn,
              !composerText.trim() && styles.sendBtnMuted,
            ]}
            onPress={handleSendQuickText}
            disabled={!composerText.trim()}>
            <MaterialCommunityIcons name="send" size={20} color={Colors.white} />
          </TouchableOpacity>
        </Surface>
      )}

      {/* + Action Sheet Dialog */}
      <Portal>
        <Dialog
          visible={actionSheetVisible}
          onDismiss={() => setActionSheetVisible(false)}
          style={styles.actionDialog}>
          <Dialog.Title style={styles.actionDialogTitle}>
            Add to {wholesaler.name}
          </Dialog.Title>
          <Dialog.Content style={styles.actionSheetList}>
            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setActionSheetVisible(false);
                setEditingPurchase(null);
                setPurchaseModalOpen(true);
              }}>
              <View
                style={[
                  styles.sheetIcon,
                  { backgroundColor: Colors.accentLight },
                ]}>
                <MaterialCommunityIcons
                  name="package-variant-closed"
                  size={22}
                  color={Colors.accent}
                />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={styles.sheetTitle}>Add Purchase Record</Text>
                <Text style={styles.sheetSub}>
                  Amount, date, items & receipt photo
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setActionSheetVisible(false);
                setEditingPayment(null);
                setPaymentModalOpen(true);
              }}>
              <View
                style={[
                  styles.sheetIcon,
                  { backgroundColor: Colors.successLight },
                ]}>
                <MaterialCommunityIcons
                  name="cash-check"
                  size={22}
                  color={Colors.success}
                />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={styles.sheetTitle}>Record Payment</Text>
                <Text style={styles.sheetSub}>
                  Cash, UPI, Cheque, date & payment proof
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setActionSheetVisible(false);
                setEditingReturn(null);
                setReturnModalOpen(true);
              }}>
              <View
                style={[
                  styles.sheetIcon,
                  { backgroundColor: Colors.warningLight },
                ]}>
                <MaterialCommunityIcons
                  name="keyboard-return"
                  size={22}
                  color={Colors.warning}
                />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={styles.sheetTitle}>Record Returned Goods</Text>
                <Text style={styles.sheetSub}>
                  Return date, items, amount & proof
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setActionSheetVisible(false);
                setEditingMessage(null);
                setMessageModalOpen(true);
              }}>
              <View
                style={[
                  styles.sheetIcon,
                  { backgroundColor: Colors.primaryLight },
                ]}>
                <MaterialCommunityIcons
                  name="note-plus"
                  size={22}
                  color={Colors.primary}
                />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={styles.sheetTitle}>Add Tagged Note</Text>
                <Text style={styles.sheetSub}>
                  Purchase, payment, return or general note
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setActionSheetVisible(false);
                handleQuickCamera();
              }}>
              <View
                style={[
                  styles.sheetIcon,
                  { backgroundColor: Colors.surfaceVariant },
                ]}>
                <MaterialCommunityIcons
                  name="camera"
                  size={22}
                  color={Colors.textPrimary}
                />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={styles.sheetTitle}>Capture Receipt (Camera)</Text>
                <Text style={styles.sheetSub}>
                  Take a photo and save permanently
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => {
                setActionSheetVisible(false);
                handleQuickGallery();
              }}>
              <View
                style={[
                  styles.sheetIcon,
                  { backgroundColor: Colors.surfaceVariant },
                ]}>
                <MaterialCommunityIcons
                  name="image-multiple"
                  size={22}
                  color={Colors.textPrimary}
                />
              </View>
              <View style={styles.sheetTextWrap}>
                <Text style={styles.sheetTitle}>Upload Receipts (Gallery)</Text>
                <Text style={styles.sheetSub}>
                  Select one or multiple receipt photos
                </Text>
              </View>
            </TouchableOpacity>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setActionSheetVisible(false)}>Close</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Wholesaler Profile Info Dialog */}
        <Dialog
          visible={profileDialogVisible}
          onDismiss={() => setProfileDialogVisible(false)}
          style={styles.actionDialog}>
          <Dialog.Title style={styles.actionDialogTitle}>
            {wholesaler.name}
          </Dialog.Title>
          <Dialog.Content>
            <Text style={styles.profileLine}>
              <Text style={styles.profileKey}>Shop: </Text>
              {wholesaler.shop_name}
            </Text>
            <Text style={styles.profileLine}>
              <Text style={styles.profileKey}>Phone: </Text>
              {wholesaler.phone}
            </Text>
            {wholesaler.address ? (
              <Text style={styles.profileLine}>
                <Text style={styles.profileKey}>Address: </Text>
                {wholesaler.address}
              </Text>
            ) : null}
            {wholesaler.notes ? (
              <Text style={styles.profileLine}>
                <Text style={styles.profileKey}>Notes: </Text>
                {wholesaler.notes}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => {
                setProfileDialogVisible(false);
                navigation.navigate('WholesalerForm', { wholesalerId });
              }}>
              Edit
            </Button>
            <Button onPress={() => setProfileDialogVisible(false)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Record Modals */}
      <PurchaseModal
        visible={purchaseModalOpen}
        wholesalerId={wholesalerId}
        currencySymbol={currency}
        editing={editingPurchase}
        onDismiss={() => setPurchaseModalOpen(false)}
        onSave={handleSavePurchase}
      />

      <PaymentModal
        visible={paymentModalOpen}
        wholesalerId={wholesalerId}
        currencySymbol={currency}
        editing={editingPayment}
        onDismiss={() => setPaymentModalOpen(false)}
        onSave={handleSavePayment}
      />

      <ReturnModal
        visible={returnModalOpen}
        wholesalerId={wholesalerId}
        currencySymbol={currency}
        editing={editingReturn}
        onDismiss={() => setReturnModalOpen(false)}
        onSave={handleSaveReturn}
      />

      <MessageEditModal
        visible={messageModalOpen}
        editing={editingMessage}
        onDismiss={() => setMessageModalOpen(false)}
        onSave={handleSaveMessage}
      />

      <DatePickerModal
        visible={dateFilterPickerOpen}
        value={filterDate}
        title="Filter Records by Date"
        onDismiss={() => setDateFilterPickerOpen(false)}
        onSelect={setFilterDate}
      />

      <ConfirmDialog
        visible={Boolean(deletingItem)}
        title="Delete Record"
        message="Are you sure you want to delete this record and any attached receipt photos?"
        onCancel={() => setDeletingItem(null)}
        onConfirm={handleConfirmDeleteItem}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.whatsappChatBg,
  },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  whatsappHeader: {
    backgroundColor: Colors.whatsappGreen,
    elevation: 2,
  },
  headerProfileTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 4,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.whatsappTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerAvatarText: {
    color: Colors.white,
    fontWeight: '800',
    fontSize: 13,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 16,
  },
  headerSub: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
  },
  summaryStrip: {
    flexDirection: 'row',
    backgroundColor: '#064E46',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLbl: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 10,
    fontWeight: '600',
  },
  summaryVal: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  summaryValPaid: {
    color: '#A7F3D0',
  },
  summaryValReturn: {
    color: '#FDE68A',
  },
  summaryValBalance: {
    color: '#FFFFFF',
  },
  filterBar: {
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 6,
  },
  filterChipsScroll: {
    paddingHorizontal: 10,
    gap: 6,
  },
  filterChip: {
    backgroundColor: Colors.surfaceVariant,
    height: 32,
  },
  filterChipActive: {
    backgroundColor: Colors.primaryLight,
  },
  filterChipText: {
    fontSize: 12,
  },
  filterChipTextActive: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceVariant,
    marginHorizontal: 10,
    marginTop: 6,
    borderRadius: 10,
    paddingLeft: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  monthStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  monthStepperText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    minWidth: 120,
    textAlign: 'center',
  },
  chatCanvas: {
    flex: 1,
    backgroundColor: Colors.whatsappChatBg,
  },
  timelineContent: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 20,
  },
  datePillWrap: {
    alignItems: 'center',
    marginVertical: 8,
  },
  datePill: {
    backgroundColor: '#E1F3FB',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  datePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  itemRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderRadius: 12,
  },
  itemRowSelected: {
    backgroundColor: 'rgba(18, 140, 126, 0.14)',
    padding: 4,
  },
  itemCardFlex: {
    flex: 1,
  },
  messageAlignRight: {
    alignItems: 'flex-end',
  },
  messageBubble: {
    backgroundColor: Colors.whatsappBubbleSent,
    borderRadius: 14,
    borderTopRightRadius: 4,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
    maxWidth: '88%',
    minWidth: 150,
  },
  msgTagRow: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(7, 94, 84, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  msgTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.whatsappGreen,
  },
  msgBodyText: {
    fontSize: 14,
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 10,
  },
  bubbleTime: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  bubbleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniAction: {
    padding: 2,
  },
  structuredCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 12,
    borderLeftWidth: 4,
  },
  purchaseBorder: {
    borderLeftColor: Colors.accent,
  },
  paymentBorder: {
    borderLeftColor: Colors.success,
  },
  returnBorder: {
    borderLeftColor: Colors.warning,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  recordDateText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  recordAmount: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 3,
  },
  recordDesc: {
    fontSize: 14,
    color: Colors.textPrimary,
    lineHeight: 19,
  },
  recordFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  recordActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  attGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  attCard: {
    position: 'relative',
  },
  attThumb: {
    width: 112,
    height: 112,
    borderRadius: 10,
    backgroundColor: Colors.surfaceVariant,
  },
  imgShareBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imgSelectBadge: {
    position: 'absolute',
    right: 6,
    top: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 14,
    padding: 2,
  },
  imgSelectBadgeActive: {
    backgroundColor: Colors.primary,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.surface,
    paddingHorizontal: 6,
    paddingTop: 6,
    gap: 4,
  },
  composerIconBtn: {
    margin: 0,
    marginBottom: 2,
  },
  composerInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.surfaceVariant,
    borderRadius: 22,
    paddingLeft: 14,
    paddingRight: 4,
    minHeight: 44,
    maxHeight: 110,
  },
  composerInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: 10,
    maxHeight: 100,
  },
  inlineIcon: {
    margin: 0,
    marginBottom: 2,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.whatsappTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  sendBtnMuted: {
    backgroundColor: Colors.textMuted,
  },
  selectionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 10,
  },
  shareSelectedBtn: {
    flex: 1,
    borderRadius: 12,
  },
  actionDialog: {
    borderRadius: 18,
    backgroundColor: Colors.surface,
  },
  actionDialogTitle: {
    fontWeight: '800',
    fontSize: 18,
  },
  actionSheetList: {
    gap: 10,
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  sheetIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  sheetTextWrap: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  sheetSub: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  profileLine: {
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 8,
    lineHeight: 20,
  },
  profileKey: {
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});
