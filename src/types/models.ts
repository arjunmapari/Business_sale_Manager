export type PaymentMethod = 'Cash' | 'UPI' | 'Cheque' | 'Other';

export type MessageCategory = 'text' | 'purchase' | 'payment' | 'return' | 'image' | 'note';

export type AttachmentEntityType = 'message' | 'purchase' | 'payment' | 'return';

export interface SaleRecord {
  id: number;
  amount: number;
  sale_date: string; // YYYY-MM-DD
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface Wholesaler {
  id: number;
  name: string;
  phone: string;
  shop_name: string;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WholesalerSummary extends Wholesaler {
  total_purchases: number;
  total_payments: number;
  total_returns: number;
  balance: number;
  last_activity_at: string | null;
}

export interface WholesalerMessage {
  id: number;
  wholesaler_id: number;
  message_type: MessageCategory;
  content: string | null;
  reference_table: string | null;
  reference_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface WholesalerPurchase {
  id: number;
  wholesaler_id: number;
  amount: number;
  purchase_date: string; // YYYY-MM-DD
  description: string;
  created_at: string;
  updated_at: string;
}

export interface WholesalerPayment {
  id: number;
  wholesaler_id: number;
  amount: number;
  payment_date: string; // YYYY-MM-DD
  payment_method: PaymentMethod;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WholesalerReturn {
  id: number;
  wholesaler_id: number;
  amount: number;
  return_date: string; // YYYY-MM-DD
  description: string;
  created_at: string;
  updated_at: string;
}

export interface AttachmentRecord {
  id: number;
  wholesaler_id: number;
  entity_type: AttachmentEntityType;
  entity_id: number;
  file_name: string;
  file_path: string; // relative path inside DocumentDirectoryPath (e.g. receipts/w_1/img_123.jpg)
  mime_type: string;
  file_size: number;
  caption: string | null;
  created_at: string;
}

export type TimelineItemType = 'message' | 'purchase' | 'payment' | 'return';

export interface TimelineItem {
  key: string;
  type: TimelineItemType;
  id: number;
  wholesaler_id: number;
  record_date: string; // YYYY-MM-DD
  sort_timestamp: string; // ISO timestamp for chronological sorting
  created_at: string;
  updated_at: string;
  message?: WholesalerMessage;
  purchase?: WholesalerPurchase;
  payment?: WholesalerPayment;
  returnItem?: WholesalerReturn;
  attachments: AttachmentRecord[];
}

export interface DashboardStats {
  todayTotal: number;
  todayCount: number;
  monthTotal: number;
  monthCount: number;
  yearTotal: number;
  yearCount: number;
  totalWholesalers: number;
  totalPurchasesAll: number;
  totalPaymentsAll: number;
  totalReturnsAll: number;
}

export interface MonthlyBreakdownRow {
  month: number; // 1..12
  monthKey: string; // YYYY-MM
  total: number;
  entries: number;
}

export interface DailyBreakdownRow {
  sale_date: string; // YYYY-MM-DD
  total: number;
  entries: number;
}

export interface ShopPreferences {
  shopName: string;
  ownerName: string;
  currencySymbol: string;
  lastBackupAt: string | null;
}

export interface DatabaseStats {
  salesCount: number;
  wholesalersCount: number;
  messagesCount: number;
  purchasesCount: number;
  paymentsCount: number;
  returnsCount: number;
  attachmentsCount: number;
  receiptStorageBytes: number;
}

export interface BackupPayload {
  version: number;
  appName: string;
  exportedAt: string;
  preferences: ShopPreferences;
  tables: {
    sales: SaleRecord[];
    wholesalers: Wholesaler[];
    wholesaler_messages: WholesalerMessage[];
    wholesaler_purchases: WholesalerPurchase[];
    wholesaler_payments: WholesalerPayment[];
    wholesaler_returns: WholesalerReturn[];
    attachments: AttachmentRecord[];
  };
}

export type MainTabParamList = {
  Home: undefined;
  Sales: undefined;
  Wholesalers: undefined;
  Reports: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  MainTabs: { screen?: keyof MainTabParamList } | undefined;
  WholesalerDetail: { wholesalerId: number };
  WholesalerForm: { wholesalerId?: number } | undefined;
  ImageViewer: {
    attachmentId: number;
    filePath: string;
    fileName: string;
    caption?: string | null;
    createdAt?: string;
    wholesalerName?: string;
  };
};
