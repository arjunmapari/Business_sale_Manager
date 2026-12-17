import { getDatabase } from './db';
import {
  DailyBreakdownRow,
  DashboardStats,
  MonthlyBreakdownRow,
  SaleRecord,
} from '../types/models';
import { getMonthKey, getTodayISO, getYearKey, pad2 } from '../utils/formatters';

export interface SaleInput {
  amount: number;
  sale_date: string;
  note?: string | null;
}

export interface SalesFilter {
  mode: 'all' | 'date' | 'month' | 'year';
  date?: string; // YYYY-MM-DD
  year?: number;
  month?: number; // 1..12
  searchQuery?: string;
}

export async function addSale(input: SaleInput): Promise<number> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO sales (amount, sale_date, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?);`,
    [input.amount, input.sale_date, input.note?.trim() || null, now, now],
  );
  return Number(res.insertId ?? 0);
}

export async function updateSale(id: number, input: SaleInput): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.execute(
    `UPDATE sales
     SET amount = ?, sale_date = ?, note = ?, updated_at = ?
     WHERE id = ?;`,
    [input.amount, input.sale_date, input.note?.trim() || null, now, id],
  );
}

export async function deleteSale(id: number): Promise<void> {
  const db = await getDatabase();
  await db.execute('DELETE FROM sales WHERE id = ?;', [id]);
}

export async function getRecentSales(limit = 6): Promise<SaleRecord[]> {
  const db = await getDatabase();
  const res = await db.execute(
    `SELECT * FROM sales
     ORDER BY sale_date DESC, id DESC
     LIMIT ?;`,
    [limit],
  );
  return res.rows.map(row => ({
    id: Number(row.id),
    amount: Number(row.amount),
    sale_date: String(row.sale_date),
    note: row.note != null ? String(row.note) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }));
}

export async function getSales(filter: SalesFilter): Promise<SaleRecord[]> {
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter.mode === 'date' && filter.date) {
    conditions.push('sale_date = ?');
    params.push(filter.date);
  } else if (filter.mode === 'month' && filter.year && filter.month) {
    const monthPrefix = `${filter.year}-${pad2(filter.month)}`;
    conditions.push('sale_date LIKE ?');
    params.push(`${monthPrefix}%`);
  } else if (filter.mode === 'year' && filter.year) {
    conditions.push('sale_date LIKE ?');
    params.push(`${filter.year}-%`);
  }

  if (filter.searchQuery && filter.searchQuery.trim()) {
    const q = `%${filter.searchQuery.trim()}%`;
    conditions.push('(sale_date LIKE ? OR COALESCE(note, \'\') LIKE ?)');
    params.push(q, q);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await db.execute(
    `SELECT * FROM sales ${whereClause}
     ORDER BY sale_date DESC, id DESC;`,
    params,
  );

  return res.rows.map(row => ({
    id: Number(row.id),
    amount: Number(row.amount),
    sale_date: String(row.sale_date),
    note: row.note != null ? String(row.note) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }));
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const db = await getDatabase();
  const today = getTodayISO();
  const monthPrefix = `${getMonthKey()}%`;
  const yearPrefix = `${getYearKey()}%`;

  const [todayR, monthR, yearR, wholR, purR, payR, retR] = await Promise.all([
    db.execute(
      'SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt FROM sales WHERE sale_date = ?;',
      [today],
    ),
    db.execute(
      'SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt FROM sales WHERE sale_date LIKE ?;',
      [monthPrefix],
    ),
    db.execute(
      'SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt FROM sales WHERE sale_date LIKE ?;',
      [yearPrefix],
    ),
    db.execute('SELECT COUNT(*) AS cnt FROM wholesalers;'),
    db.execute('SELECT COALESCE(SUM(amount), 0) AS total FROM wholesaler_purchases;'),
    db.execute('SELECT COALESCE(SUM(amount), 0) AS total FROM wholesaler_payments;'),
    db.execute('SELECT COALESCE(SUM(amount), 0) AS total FROM wholesaler_returns;'),
  ]);

  return {
    todayTotal: Number(todayR.rows[0]?.total ?? 0),
    todayCount: Number(todayR.rows[0]?.cnt ?? 0),
    monthTotal: Number(monthR.rows[0]?.total ?? 0),
    monthCount: Number(monthR.rows[0]?.cnt ?? 0),
    yearTotal: Number(yearR.rows[0]?.total ?? 0),
    yearCount: Number(yearR.rows[0]?.cnt ?? 0),
    totalWholesalers: Number(wholR.rows[0]?.cnt ?? 0),
    totalPurchasesAll: Number(purR.rows[0]?.total ?? 0),
    totalPaymentsAll: Number(payR.rows[0]?.total ?? 0),
    totalReturnsAll: Number(retR.rows[0]?.total ?? 0),
  };
}

export async function getMonthlyDailyBreakdown(
  year: number,
  month: number,
): Promise<{ total: number; entries: number; days: DailyBreakdownRow[] }> {
  const db = await getDatabase();
  const prefix = `${year}-${pad2(month)}%`;
  const res = await db.execute(
    `SELECT sale_date, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS entries
     FROM sales
     WHERE sale_date LIKE ?
     GROUP BY sale_date
     ORDER BY sale_date DESC;`,
    [prefix],
  );

  let total = 0;
  let entries = 0;
  const days: DailyBreakdownRow[] = res.rows.map(row => {
    const t = Number(row.total ?? 0);
    const e = Number(row.entries ?? 0);
    total += t;
    entries += e;
    return {
      sale_date: String(row.sale_date),
      total: t,
      entries: e,
    };
  });

  return { total, entries, days };
}

export async function getYearlyMonthlyBreakdown(
  year: number,
): Promise<{ total: number; entries: number; months: MonthlyBreakdownRow[] }> {
  const db = await getDatabase();
  const res = await db.execute(
    `SELECT substr(sale_date, 1, 7) AS month_key,
            COALESCE(SUM(amount), 0) AS total,
            COUNT(*) AS entries
     FROM sales
     WHERE sale_date LIKE ?
     GROUP BY month_key
     ORDER BY month_key ASC;`,
    [`${year}-%`],
  );

  const byMonthKey = new Map<string, { total: number; entries: number }>();
  for (const row of res.rows) {
    byMonthKey.set(String(row.month_key), {
      total: Number(row.total ?? 0),
      entries: Number(row.entries ?? 0),
    });
  }

  let total = 0;
  let entries = 0;
  const months: MonthlyBreakdownRow[] = [];
  for (let m = 1; m <= 12; m++) {
    const monthKey = `${year}-${pad2(m)}`;
    const found = byMonthKey.get(monthKey);
    const t = found?.total ?? 0;
    const e = found?.entries ?? 0;
    total += t;
    entries += e;
    months.push({
      month: m,
      monthKey,
      total: t,
      entries: e,
    });
  }

  return { total, entries, months };
}

export async function getAvailableSaleYears(): Promise<number[]> {
  const db = await getDatabase();
  const res = await db.execute(
    `SELECT DISTINCT CAST(substr(sale_date, 1, 4) AS INTEGER) AS yr
     FROM sales
     ORDER BY yr DESC;`,
  );
  const currentYear = new Date().getFullYear();
  const set = new Set<number>([currentYear]);
  for (const row of res.rows) {
    const yr = Number(row.yr);
    if (yr > 1990 && yr < 2100) {
      set.add(yr);
    }
  }
  return Array.from(set).sort((a, b) => b - a);
}
