import { getDatabase } from './db';
import {
  AttachmentEntityType,
  AttachmentRecord,
  MessageCategory,
  PaymentMethod,
  TimelineItem,
  WholesalerMessage,
  WholesalerPayment,
  WholesalerPurchase,
  WholesalerReturn,
} from '../types/models';
import {
  SavedImageMeta,
  deleteStoredAttachmentFile,
} from '../services/imageStorage';
import { getTodayISO, pad2 } from '../utils/formatters';

export interface TimelineFilter {
  type?: 'all' | 'message' | 'purchase' | 'payment' | 'return' | 'receipts';
  searchQuery?: string;
  date?: string; // exact YYYY-MM-DD (used for payment/return/general date filter)
  month?: number; // 1..12 (used for month/year filter)
  year?: number;
}

export async function addAttachmentsForEntity(
  wholesalerId: number,
  entityType: AttachmentEntityType,
  entityId: number,
  images: SavedImageMeta[],
  caption?: string | null,
): Promise<void> {
  if (images.length === 0) {
    return;
  }
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.transaction(async tx => {
    for (const img of images) {
      await tx.execute(
        `INSERT INTO attachments
          (wholesaler_id, entity_type, entity_id, file_name, file_path, mime_type, file_size, caption, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          wholesalerId,
          entityType,
          entityId,
          img.fileName,
          img.relativePath,
          img.mimeType,
          img.fileSize,
          caption?.trim() || null,
          now,
        ],
      );
    }
  });
}

export async function deleteAttachmentById(attachmentId: number): Promise<void> {
  const db = await getDatabase();
  const res = await db.execute(
    'SELECT file_path FROM attachments WHERE id = ?;',
    [attachmentId],
  );
  const filePath = res.rows[0]?.file_path
    ? String(res.rows[0].file_path)
    : null;
  await db.execute('DELETE FROM attachments WHERE id = ?;', [attachmentId]);
  if (filePath) {
    await deleteStoredAttachmentFile(filePath);
  }
}

export async function addWholesalerMessage(params: {
  wholesalerId: number;
  messageType: MessageCategory;
  content?: string | null;
  images?: SavedImageMeta[];
}): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO wholesaler_messages
      (wholesaler_id, message_type, content, reference_table, reference_id, created_at, updated_at)
     VALUES (?, ?, ?, NULL, NULL, ?, ?);`,
    [
      params.wholesalerId,
      params.messageType,
      params.content?.trim() || null,
      now,
      now,
    ],
  );
  const messageId = Number(res.insertId ?? 0);
  if (params.images && params.images.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'message',
      messageId,
      params.images,
      params.content,
    );
  }
  return messageId;
}

export async function updateWholesalerMessage(
  id: number,
  content: string,
  messageType?: MessageCategory,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  if (messageType) {
    await db.execute(
      `UPDATE wholesaler_messages SET content = ?, message_type = ?, updated_at = ? WHERE id = ?;`,
      [content.trim(), messageType, now, id],
    );
  } else {
    await db.execute(
      `UPDATE wholesaler_messages SET content = ?, updated_at = ? WHERE id = ?;`,
      [content.trim(), now, id],
    );
  }
}

export async function deleteWholesalerMessage(id: number): Promise<void> {
  const db = await getDatabase();
  const attRes = await db.execute(
    `SELECT file_path FROM attachments WHERE entity_type = 'message' AND entity_id = ?;`,
    [id],
  );
  const paths = attRes.rows.map(r => String(r.file_path));

  await db.transaction(async tx => {
    await tx.execute(
      `DELETE FROM attachments WHERE entity_type = 'message' AND entity_id = ?;`,
      [id],
    );
    await tx.execute('DELETE FROM wholesaler_messages WHERE id = ?;', [id]);
  });

  for (const p of paths) {
    await deleteStoredAttachmentFile(p);
  }
}

export async function addWholesalerPurchase(params: {
  wholesalerId: number;
  amount: number;
  purchaseDate: string;
  description: string;
  images?: SavedImageMeta[];
}): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO wholesaler_purchases
      (wholesaler_id, amount, purchase_date, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      params.wholesalerId,
      params.amount,
      params.purchaseDate,
      params.description.trim(),
      now,
      now,
    ],
  );
  const purchaseId = Number(res.insertId ?? 0);
  if (params.images && params.images.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'purchase',
      purchaseId,
      params.images,
      params.description,
    );
  }
  return purchaseId;
}

export async function updateWholesalerPurchase(params: {
  id: number;
  wholesalerId: number;
  amount: number;
  purchaseDate: string;
  description: string;
  newImages?: SavedImageMeta[];
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE wholesaler_purchases
     SET amount = ?, purchase_date = ?, description = ?, updated_at = ?
     WHERE id = ?;`,
    [params.amount, params.purchaseDate, params.description.trim(), now, params.id],
  );
  if (params.newImages && params.newImages.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'purchase',
      params.id,
      params.newImages,
      params.description,
    );
  }
}

export async function deleteWholesalerPurchase(id: number): Promise<void> {
  const db = await getDatabase();
  const attRes = await db.execute(
    `SELECT file_path FROM attachments WHERE entity_type = 'purchase' AND entity_id = ?;`,
    [id],
  );
  const paths = attRes.rows.map(r => String(r.file_path));

  await db.transaction(async tx => {
    await tx.execute(
      `DELETE FROM attachments WHERE entity_type = 'purchase' AND entity_id = ?;`,
      [id],
    );
    await tx.execute('DELETE FROM wholesaler_purchases WHERE id = ?;', [id]);
  });

  for (const p of paths) {
    await deleteStoredAttachmentFile(p);
  }
}

export async function addWholesalerPayment(params: {
  wholesalerId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  images?: SavedImageMeta[];
}): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO wholesaler_payments
      (wholesaler_id, amount, payment_date, payment_method, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      params.wholesalerId,
      params.amount,
      params.paymentDate,
      params.paymentMethod,
      params.notes?.trim() || null,
      now,
      now,
    ],
  );
  const paymentId = Number(res.insertId ?? 0);
  if (params.images && params.images.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'payment',
      paymentId,
      params.images,
      params.notes || `${params.paymentMethod} payment`,
    );
  }
  return paymentId;
}

export async function updateWholesalerPayment(params: {
  id: number;
  wholesalerId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  newImages?: SavedImageMeta[];
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE wholesaler_payments
     SET amount = ?, payment_date = ?, payment_method = ?, notes = ?, updated_at = ?
     WHERE id = ?;`,
    [
      params.amount,
      params.paymentDate,
      params.paymentMethod,
      params.notes?.trim() || null,
      now,
      params.id,
    ],
  );
  if (params.newImages && params.newImages.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'payment',
      params.id,
      params.newImages,
      params.notes || `${params.paymentMethod} payment`,
    );
  }
}

export async function deleteWholesalerPayment(id: number): Promise<void> {
  const db = await getDatabase();
  const attRes = await db.execute(
    `SELECT file_path FROM attachments WHERE entity_type = 'payment' AND entity_id = ?;`,
    [id],
  );
  const paths = attRes.rows.map(r => String(r.file_path));

  await db.transaction(async tx => {
    await tx.execute(
      `DELETE FROM attachments WHERE entity_type = 'payment' AND entity_id = ?;`,
      [id],
    );
    await tx.execute('DELETE FROM wholesaler_payments WHERE id = ?;', [id]);
  });

  for (const p of paths) {
    await deleteStoredAttachmentFile(p);
  }
}

export async function addWholesalerReturn(params: {
  wholesalerId: number;
  amount: number;
  returnDate: string;
  description: string;
  images?: SavedImageMeta[];
}): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO wholesaler_returns
      (wholesaler_id, amount, return_date, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      params.wholesalerId,
      params.amount,
      params.returnDate,
      params.description.trim(),
      now,
      now,
    ],
  );
  const returnId = Number(res.insertId ?? 0);
  if (params.images && params.images.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'return',
      returnId,
      params.images,
      params.description,
    );
  }
  return returnId;
}

export async function updateWholesalerReturn(params: {
  id: number;
  wholesalerId: number;
  amount: number;
  returnDate: string;
  description: string;
  newImages?: SavedImageMeta[];
}): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE wholesaler_returns
     SET amount = ?, return_date = ?, description = ?, updated_at = ?
     WHERE id = ?;`,
    [params.amount, params.returnDate, params.description.trim(), now, params.id],
  );
  if (params.newImages && params.newImages.length > 0) {
    await addAttachmentsForEntity(
      params.wholesalerId,
      'return',
      params.id,
      params.newImages,
      params.description,
    );
  }
}

export async function deleteWholesalerReturn(id: number): Promise<void> {
  const db = await getDatabase();
  const attRes = await db.execute(
    `SELECT file_path FROM attachments WHERE entity_type = 'return' AND entity_id = ?;`,
    [id],
  );
  const paths = attRes.rows.map(r => String(r.file_path));

  await db.transaction(async tx => {
    await tx.execute(
      `DELETE FROM attachments WHERE entity_type = 'return' AND entity_id = ?;`,
      [id],
    );
    await tx.execute('DELETE FROM wholesaler_returns WHERE id = ?;', [id]);
  });

  for (const p of paths) {
    await deleteStoredAttachmentFile(p);
  }
}

export async function getWholesalerTimeline(
  wholesalerId: number,
  filter: TimelineFilter = {},
): Promise<TimelineItem[]> {
  const db = await getDatabase();

  const [msgR, purR, payR, retR, attR] = await Promise.all([
    db.execute(
      'SELECT * FROM wholesaler_messages WHERE wholesaler_id = ? ORDER BY created_at ASC;',
      [wholesalerId],
    ),
    db.execute(
      'SELECT * FROM wholesaler_purchases WHERE wholesaler_id = ? ORDER BY purchase_date ASC, created_at ASC;',
      [wholesalerId],
    ),
    db.execute(
      'SELECT * FROM wholesaler_payments WHERE wholesaler_id = ? ORDER BY payment_date ASC, created_at ASC;',
      [wholesalerId],
    ),
    db.execute(
      'SELECT * FROM wholesaler_returns WHERE wholesaler_id = ? ORDER BY return_date ASC, created_at ASC;',
      [wholesalerId],
    ),
    db.execute(
      'SELECT * FROM attachments WHERE wholesaler_id = ? ORDER BY created_at ASC;',
      [wholesalerId],
    ),
  ]);

  const attMap = new Map<string, AttachmentRecord[]>();
  for (const row of attR.rows) {
    const att: AttachmentRecord = {
      id: Number(row.id),
      wholesaler_id: Number(row.wholesaler_id),
      entity_type: String(row.entity_type) as AttachmentEntityType,
      entity_id: Number(row.entity_id),
      file_name: String(row.file_name),
      file_path: String(row.file_path),
      mime_type: String(row.mime_type || 'image/jpeg'),
      file_size: Number(row.file_size ?? 0),
      caption: row.caption != null ? String(row.caption) : null,
      created_at: String(row.created_at),
    };
    const key = `${att.entity_type}:${att.entity_id}`;
    const list = attMap.get(key) ?? [];
    list.push(att);
    attMap.set(key, list);
  }

  const items: TimelineItem[] = [];

  for (const row of msgR.rows) {
    const msg: WholesalerMessage = {
      id: Number(row.id),
      wholesaler_id: Number(row.wholesaler_id),
      message_type: String(row.message_type) as MessageCategory,
      content: row.content != null ? String(row.content) : null,
      reference_table:
        row.reference_table != null ? String(row.reference_table) : null,
      reference_id: row.reference_id != null ? Number(row.reference_id) : null,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
    items.push({
      key: `message-${msg.id}`,
      type: 'message',
      id: msg.id,
      wholesaler_id: msg.wholesaler_id,
      record_date: getTodayISO(new Date(msg.created_at)),
      sort_timestamp: msg.created_at,
      created_at: msg.created_at,
      updated_at: msg.updated_at,
      message: msg,
      attachments: attMap.get(`message:${msg.id}`) ?? [],
    });
  }

  for (const row of purR.rows) {
    const purchase: WholesalerPurchase = {
      id: Number(row.id),
      wholesaler_id: Number(row.wholesaler_id),
      amount: Number(row.amount),
      purchase_date: String(row.purchase_date),
      description: String(row.description),
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
    const timePart = purchase.created_at.includes('T')
      ? purchase.created_at.slice(10)
      : 'T12:00:00.000Z';
    items.push({
      key: `purchase-${purchase.id}`,
      type: 'purchase',
      id: purchase.id,
      wholesaler_id: purchase.wholesaler_id,
      record_date: purchase.purchase_date,
      sort_timestamp: `${purchase.purchase_date}${timePart}`,
      created_at: purchase.created_at,
      updated_at: purchase.updated_at,
      purchase,
      attachments: attMap.get(`purchase:${purchase.id}`) ?? [],
    });
  }

  for (const row of payR.rows) {
    const payment: WholesalerPayment = {
      id: Number(row.id),
      wholesaler_id: Number(row.wholesaler_id),
      amount: Number(row.amount),
      payment_date: String(row.payment_date),
      payment_method: String(row.payment_method) as PaymentMethod,
      notes: row.notes != null ? String(row.notes) : null,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
    const timePart = payment.created_at.includes('T')
      ? payment.created_at.slice(10)
      : 'T12:00:00.000Z';
    items.push({
      key: `payment-${payment.id}`,
      type: 'payment',
      id: payment.id,
      wholesaler_id: payment.wholesaler_id,
      record_date: payment.payment_date,
      sort_timestamp: `${payment.payment_date}${timePart}`,
      created_at: payment.created_at,
      updated_at: payment.updated_at,
      payment,
      attachments: attMap.get(`payment:${payment.id}`) ?? [],
    });
  }

  for (const row of retR.rows) {
    const returnItem: WholesalerReturn = {
      id: Number(row.id),
      wholesaler_id: Number(row.wholesaler_id),
      amount: Number(row.amount ?? 0),
      return_date: String(row.return_date),
      description: String(row.description),
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    };
    const timePart = returnItem.created_at.includes('T')
      ? returnItem.created_at.slice(10)
      : 'T12:00:00.000Z';
    items.push({
      key: `return-${returnItem.id}`,
      type: 'return',
      id: returnItem.id,
      wholesaler_id: returnItem.wholesaler_id,
      record_date: returnItem.return_date,
      sort_timestamp: `${returnItem.return_date}${timePart}`,
      created_at: returnItem.created_at,
      updated_at: returnItem.updated_at,
      returnItem,
      attachments: attMap.get(`return:${returnItem.id}`) ?? [],
    });
  }

  // Chronological ascending (like WhatsApp chat)
  items.sort((a, b) => a.sort_timestamp.localeCompare(b.sort_timestamp));

  const query = filter.searchQuery?.trim().toLowerCase() ?? '';
  const monthPrefix =
    filter.year && filter.month
      ? `${filter.year}-${pad2(filter.month)}`
      : filter.year
        ? `${filter.year}-`
        : null;

  return items.filter(item => {
    if (filter.type && filter.type !== 'all') {
      if (filter.type === 'receipts') {
        if (item.attachments.length === 0) {
          return false;
        }
      } else if (item.type !== filter.type) {
        return false;
      }
    }

    if (filter.date && item.record_date !== filter.date) {
      return false;
    }

    if (monthPrefix && !item.record_date.startsWith(monthPrefix)) {
      return false;
    }

    if (query) {
      const haystackParts: string[] = [item.record_date];
      if (item.message) {
        haystackParts.push(
          item.message.content ?? '',
          item.message.message_type,
        );
      }
      if (item.purchase) {
        haystackParts.push(
          item.purchase.description,
          String(item.purchase.amount),
        );
      }
      if (item.payment) {
        haystackParts.push(
          item.payment.payment_method,
          item.payment.notes ?? '',
          String(item.payment.amount),
        );
      }
      if (item.returnItem) {
        haystackParts.push(
          item.returnItem.description,
          String(item.returnItem.amount),
        );
      }
      for (const att of item.attachments) {
        haystackParts.push(att.file_name, att.caption ?? '');
      }
      const haystack = haystackParts.join(' ').toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });
}
