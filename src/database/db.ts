import { DB, open } from '@op-engineering/op-sqlite';
import { DatabaseStats } from '../types/models';
import { calculateReceiptsStorageSize } from '../services/imageStorage';

const DB_NAME = 'clothshop_v1.sqlite';

let dbInstance: DB | null = null;
let initPromise: Promise<DB> | null = null;

interface Migration {
  version: number;
  name: string;
  statements: string[];
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    statements: [
      `CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount REAL NOT NULL,
        sale_date TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);`,

      `CREATE TABLE IF NOT EXISTS wholesalers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        address TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_wholesalers_name ON wholesalers(name);`,

      `CREATE TABLE IF NOT EXISTS wholesaler_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wholesaler_id INTEGER NOT NULL,
        message_type TEXT NOT NULL DEFAULT 'text',
        content TEXT,
        reference_table TEXT,
        reference_id INTEGER,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (wholesaler_id) REFERENCES wholesalers(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_messages_wholesaler ON wholesaler_messages(wholesaler_id, created_at);`,

      `CREATE TABLE IF NOT EXISTS wholesaler_purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wholesaler_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        purchase_date TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (wholesaler_id) REFERENCES wholesalers(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_purchases_wholesaler_date ON wholesaler_purchases(wholesaler_id, purchase_date);`,

      `CREATE TABLE IF NOT EXISTS wholesaler_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wholesaler_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        payment_date TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (wholesaler_id) REFERENCES wholesalers(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_payments_wholesaler_date ON wholesaler_payments(wholesaler_id, payment_date);`,

      `CREATE TABLE IF NOT EXISTS wholesaler_returns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wholesaler_id INTEGER NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        return_date TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (wholesaler_id) REFERENCES wholesalers(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_returns_wholesaler_date ON wholesaler_returns(wholesaler_id, return_date);`,

      `CREATE TABLE IF NOT EXISTS attachments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wholesaler_id INTEGER NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        file_name TEXT NOT NULL,
        file_path TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
        file_size INTEGER NOT NULL DEFAULT 0,
        caption TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (wholesaler_id) REFERENCES wholesalers(id) ON DELETE CASCADE
      );`,
      `CREATE INDEX IF NOT EXISTS idx_attachments_entity ON attachments(entity_type, entity_id);`,
      `CREATE INDEX IF NOT EXISTS idx_attachments_wholesaler ON attachments(wholesaler_id);`,
    ],
  },
];

async function runMigrations(db: DB): Promise<void> {
  await db.execute('PRAGMA foreign_keys = ON;');
  await db.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );`,
  );

  const res = await db.execute(
    'SELECT COALESCE(MAX(version), 0) AS current_version FROM schema_migrations;',
  );
  const currentVersion = Number(res.rows[0]?.current_version ?? 0);

  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion) {
      await db.transaction(async tx => {
        for (const stmt of migration.statements) {
          await tx.execute(stmt);
        }
        await tx.execute(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?);',
          [migration.version, migration.name, new Date().toISOString()],
        );
      });
    }
  }
}

export async function getDatabase(): Promise<DB> {
  if (dbInstance) {
    return dbInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = open({ name: DB_NAME });
    await runMigrations(db);
    dbInstance = db;
    return db;
  })();

  try {
    return await initPromise;
  } catch (error) {
    initPromise = null;
    throw error;
  }
}

export async function getDatabaseStats(): Promise<DatabaseStats> {
  const db = await getDatabase();
  const [salesR, wholR, msgR, purR, payR, retR, attR, storageBytes] =
    await Promise.all([
      db.execute('SELECT COUNT(*) AS cnt FROM sales;'),
      db.execute('SELECT COUNT(*) AS cnt FROM wholesalers;'),
      db.execute('SELECT COUNT(*) AS cnt FROM wholesaler_messages;'),
      db.execute('SELECT COUNT(*) AS cnt FROM wholesaler_purchases;'),
      db.execute('SELECT COUNT(*) AS cnt FROM wholesaler_payments;'),
      db.execute('SELECT COUNT(*) AS cnt FROM wholesaler_returns;'),
      db.execute('SELECT COUNT(*) AS cnt FROM attachments;'),
      calculateReceiptsStorageSize(),
    ]);

  return {
    salesCount: Number(salesR.rows[0]?.cnt ?? 0),
    wholesalersCount: Number(wholR.rows[0]?.cnt ?? 0),
    messagesCount: Number(msgR.rows[0]?.cnt ?? 0),
    purchasesCount: Number(purR.rows[0]?.cnt ?? 0),
    paymentsCount: Number(payR.rows[0]?.cnt ?? 0),
    returnsCount: Number(retR.rows[0]?.cnt ?? 0),
    attachmentsCount: Number(attR.rows[0]?.cnt ?? 0),
    receiptStorageBytes: storageBytes,
  };
}
