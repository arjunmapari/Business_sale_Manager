import { getDatabase } from './db';
import { Wholesaler, WholesalerSummary } from '../types/models';
import { deleteStoredAttachmentFile } from '../services/imageStorage';

export interface WholesalerInput {
  name: string;
  phone: string;
  shop_name: string;
  address?: string | null;
  notes?: string | null;
}

export async function addWholesaler(input: WholesalerInput): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO wholesalers (name, phone, shop_name, address, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      input.name.trim(),
      input.phone.trim(),
      input.shop_name.trim(),
      input.address?.trim() || null,
      input.notes?.trim() || null,
      now,
      now,
    ],
  );
  return Number(res.insertId ?? 0);
}

export async function updateWholesaler(
  id: number,
  input: WholesalerInput,
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE wholesalers
     SET name = ?, phone = ?, shop_name = ?, address = ?, notes = ?, updated_at = ?
     WHERE id = ?;`,
    [
      input.name.trim(),
      input.phone.trim(),
      input.shop_name.trim(),
      input.address?.trim() || null,
      input.notes?.trim() || null,
      now,
      id,
    ],
  );
}

export async function deleteWholesaler(id: number): Promise<void> {
  const db = await getDatabase();
  const attRes = await db.execute(
    'SELECT file_path FROM attachments WHERE wholesaler_id = ?;',
    [id],
  );
  const paths = attRes.rows.map(r => String(r.file_path));

  await db.execute('DELETE FROM wholesalers WHERE id = ?;', [id]);

  for (const p of paths) {
    await deleteStoredAttachmentFile(p);
  }
}

export async function getWholesalerById(
  id: number,
): Promise<WholesalerSummary | null> {
  const db = await getDatabase();
  const res = await db.execute(
    `SELECT
      w.*,
      COALESCE((SELECT SUM(amount) FROM wholesaler_purchases p WHERE p.wholesaler_id = w.id), 0) AS total_purchases,
      COALESCE((SELECT SUM(amount) FROM wholesaler_payments pay WHERE pay.wholesaler_id = w.id), 0) AS total_payments,
      COALESCE((SELECT SUM(amount) FROM wholesaler_returns r WHERE r.wholesaler_id = w.id), 0) AS total_returns,
      (
        SELECT MAX(ts) FROM (
          SELECT MAX(created_at) AS ts FROM wholesaler_messages m WHERE m.wholesaler_id = w.id
          UNION ALL
          SELECT MAX(created_at) AS ts FROM wholesaler_purchases p WHERE p.wholesaler_id = w.id
          UNION ALL
          SELECT MAX(created_at) AS ts FROM wholesaler_payments pay WHERE pay.wholesaler_id = w.id
          UNION ALL
          SELECT MAX(created_at) AS ts FROM wholesaler_returns r WHERE r.wholesaler_id = w.id
        )
      ) AS last_activity_at
    FROM wholesalers w
    WHERE w.id = ?;`,
    [id],
  );

  if (res.rows.length === 0) {
    return null;
  }
  return mapSummaryRow(res.rows[0]);
}

export async function getWholesalers(
  searchQuery = '',
): Promise<WholesalerSummary[]> {
  const db = await getDatabase();
  const q = searchQuery.trim();
  const params: string[] = [];
  let where = '';
  if (q) {
    where =
      'WHERE (w.name LIKE ? OR w.shop_name LIKE ? OR w.phone LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const res = await db.execute(
    `SELECT
      w.*,
      COALESCE((SELECT SUM(amount) FROM wholesaler_purchases p WHERE p.wholesaler_id = w.id), 0) AS total_purchases,
      COALESCE((SELECT SUM(amount) FROM wholesaler_payments pay WHERE pay.wholesaler_id = w.id), 0) AS total_payments,
      COALESCE((SELECT SUM(amount) FROM wholesaler_returns r WHERE r.wholesaler_id = w.id), 0) AS total_returns,
      (
        SELECT MAX(ts) FROM (
          SELECT MAX(created_at) AS ts FROM wholesaler_messages m WHERE m.wholesaler_id = w.id
          UNION ALL
          SELECT MAX(created_at) AS ts FROM wholesaler_purchases p WHERE p.wholesaler_id = w.id
          UNION ALL
          SELECT MAX(created_at) AS ts FROM wholesaler_payments pay WHERE pay.wholesaler_id = w.id
          UNION ALL
          SELECT MAX(created_at) AS ts FROM wholesaler_returns r WHERE r.wholesaler_id = w.id
        )
      ) AS last_activity_at
    FROM wholesalers w
    ${where}
    ORDER BY COALESCE(last_activity_at, w.updated_at) DESC, w.name ASC;`,
    params,
  );

  return res.rows.map(mapSummaryRow);
}

function mapSummaryRow(row: Record<string, unknown>): WholesalerSummary {
  const totalPurchases = Number(row.total_purchases ?? 0);
  const totalPayments = Number(row.total_payments ?? 0);
  const totalReturns = Number(row.total_returns ?? 0);
  const wholesaler: Wholesaler = {
    id: Number(row.id),
    name: String(row.name),
    phone: String(row.phone),
    shop_name: String(row.shop_name),
    address: row.address != null ? String(row.address) : null,
    notes: row.notes != null ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };

  return {
    ...wholesaler,
    total_purchases: totalPurchases,
    total_payments: totalPayments,
    total_returns: totalReturns,
    balance: totalPurchases - totalPayments - totalReturns,
    last_activity_at:
      row.last_activity_at != null ? String(row.last_activity_at) : null,
  };
}
