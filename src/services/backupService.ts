import * as RNFS from '@dr.pogodin/react-native-fs';
import { pick, types, keepLocalCopy } from '@react-native-documents/picker';
import JSZip from 'jszip';
import { getDatabase } from '../database/db';
import {
  AttachmentRecord,
  BackupPayload,
  SaleRecord,
  Wholesaler,
  WholesalerMessage,
  WholesalerPayment,
  WholesalerPurchase,
  WholesalerReturn,
} from '../types/models';
import {
  ensureDirExists,
  getReceiptsRootDir,
  resolveAttachmentFullPath,
} from './imageStorage';
import {
  loadPreferences,
  savePreferences,
  updatePreferences,
} from './preferences';
import { pad2 } from '../utils/formatters';

export interface LocalBackupFile {
  fileName: string;
  filePath: string;
  size: number;
  modifiedAt: string;
}

export function getBackupsDir(): string {
  return `${RNFS.DocumentDirectoryPath}/backups`;
}

function buildBackupFileName(): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    pad2(now.getMonth() + 1),
    pad2(now.getDate()),
    '_',
    pad2(now.getHours()),
    pad2(now.getMinutes()),
    pad2(now.getSeconds()),
  ].join('');
  return `ClothShopBackup_${stamp}.zip`;
}

export async function listLocalBackups(): Promise<LocalBackupFile[]> {
  const dir = getBackupsDir();
  if (!(await RNFS.exists(dir))) {
    return [];
  }
  const items = await RNFS.readDir(dir);
  return items
    .filter(item => !item.isDirectory() && item.name.endsWith('.zip'))
    .map(item => ({
      fileName: item.name,
      filePath: item.path,
      size: Number(item.size) || 0,
      modifiedAt: item.mtime
        ? new Date(item.mtime).toISOString()
        : new Date().toISOString(),
    }))
    .sort((a, b) => b.fileName.localeCompare(a.fileName));
}

export async function deleteLocalBackup(filePath: string): Promise<void> {
  if (await RNFS.exists(filePath)) {
    await RNFS.unlink(filePath);
  }
}

export async function createCompleteBackupZip(): Promise<{
  fileName: string;
  filePath: string;
  downloadsPath: string | null;
  size: number;
}> {
  const db = await getDatabase();
  const prefs = await loadPreferences();

  const [
    salesRes,
    wholesalersRes,
    messagesRes,
    purchasesRes,
    paymentsRes,
    returnsRes,
    attachmentsRes,
  ] = await Promise.all([
    db.execute('SELECT * FROM sales ORDER BY id ASC;'),
    db.execute('SELECT * FROM wholesalers ORDER BY id ASC;'),
    db.execute('SELECT * FROM wholesaler_messages ORDER BY id ASC;'),
    db.execute('SELECT * FROM wholesaler_purchases ORDER BY id ASC;'),
    db.execute('SELECT * FROM wholesaler_payments ORDER BY id ASC;'),
    db.execute('SELECT * FROM wholesaler_returns ORDER BY id ASC;'),
    db.execute('SELECT * FROM attachments ORDER BY id ASC;'),
  ]);

  const exportedAt = new Date().toISOString();
  const payload: BackupPayload = {
    version: 1,
    appName: 'Clothing Shop Manager',
    exportedAt,
    preferences: prefs,
    tables: {
      sales: salesRes.rows as unknown as SaleRecord[],
      wholesalers: wholesalersRes.rows as unknown as Wholesaler[],
      wholesaler_messages:
        messagesRes.rows as unknown as WholesalerMessage[],
      wholesaler_purchases:
        purchasesRes.rows as unknown as WholesalerPurchase[],
      wholesaler_payments:
        paymentsRes.rows as unknown as WholesalerPayment[],
      wholesaler_returns:
        returnsRes.rows as unknown as WholesalerReturn[],
      attachments: attachmentsRes.rows as unknown as AttachmentRecord[],
    },
  };

  const zip = new JSZip();
  zip.file('backup.json', JSON.stringify(payload, null, 2));

  const filesFolder = zip.folder('files');
  if (filesFolder) {
    for (const att of payload.tables.attachments) {
      const fullPath = resolveAttachmentFullPath(att.file_path);
      if (fullPath && (await RNFS.exists(fullPath))) {
        const base64 = await RNFS.readFile(fullPath, 'base64');
        const normalizedRel = att.file_path.startsWith('receipts/')
          ? att.file_path
          : `receipts/w_${att.wholesaler_id}/${att.file_name}`;
        filesFolder.file(normalizedRel, base64, { base64: true });
      }
    }
  }

  const zipBase64 = await zip.generateAsync({
    type: 'base64',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const backupsDir = getBackupsDir();
  await ensureDirExists(backupsDir);
  const fileName = buildBackupFileName();
  const filePath = `${backupsDir}/${fileName}`;
  await RNFS.writeFile(filePath, zipBase64, 'base64');

  // Also save a copy to Android Download folder if accessible
  let downloadsPath: string | null = null;
  try {
    if (RNFS.DownloadDirectoryPath) {
      const dlTarget = `${RNFS.DownloadDirectoryPath}/${fileName}`;
      await RNFS.writeFile(dlTarget, zipBase64, 'base64');
      downloadsPath = dlTarget;
    }
  } catch {
    downloadsPath = null;
  }

  const stat = await RNFS.stat(filePath);
  await updatePreferences({ lastBackupAt: exportedAt });

  return {
    fileName,
    filePath,
    downloadsPath,
    size: Number(stat.size) || 0,
  };
}

export async function pickBackupZipFile(): Promise<string | null> {
  const picked = await pick({
    type: [types.zip, types.allFiles],
    allowMultiSelection: false,
  });
  const first = picked[0];
  if (!first) {
    return null;
  }

  const copied = await keepLocalCopy({
    files: [
      {
        uri: first.uri,
        fileName: first.name || `restore_${Date.now()}.zip`,
      },
    ],
    destination: 'cachesDirectory',
  });

  const result = copied[0];
  if (!result || result.status !== 'success') {
    throw new Error('Could not read the selected backup file.');
  }
  return result.localUri.replace(/^file:\/\//, '');
}

export async function restoreFromBackupZip(zipFilePath: string): Promise<{
  salesCount: number;
  wholesalersCount: number;
  attachmentsRestored: number;
}> {
  const cleanPath = zipFilePath.startsWith('file://')
    ? decodeURIComponent(zipFilePath.replace(/^file:\/\//, ''))
    : zipFilePath;

  if (!(await RNFS.exists(cleanPath))) {
    throw new Error('Backup ZIP file does not exist.');
  }

  const base64Zip = await RNFS.readFile(cleanPath, 'base64');
  const zip = await JSZip.loadAsync(base64Zip, { base64: true });
  const backupJsonFile = zip.file('backup.json');
  if (!backupJsonFile) {
    throw new Error('Invalid backup archive: backup.json is missing.');
  }

  const rawJson = await backupJsonFile.async('string');
  const payload = JSON.parse(rawJson) as BackupPayload;
  if (!payload || !payload.tables || !Array.isArray(payload.tables.sales)) {
    throw new Error('Invalid backup data format.');
  }

  // Clear existing receipts directory and restore files from ZIP
  const receiptsRoot = getReceiptsRootDir();
  if (await RNFS.exists(receiptsRoot)) {
    await RNFS.unlink(receiptsRoot);
  }
  await ensureDirExists(receiptsRoot);

  let attachmentsRestored = 0;
  const normalizedAttachments: AttachmentRecord[] = [];

  for (const att of payload.tables.attachments ?? []) {
    const normalizedRel = att.file_path.startsWith('receipts/')
      ? att.file_path
      : `receipts/w_${att.wholesaler_id}/${att.file_name}`;

    const zipEntry =
      zip.file(`files/${normalizedRel}`) || zip.file(normalizedRel);

    if (zipEntry) {
      const imgBase64 = await zipEntry.async('base64');
      const targetDir = `${RNFS.DocumentDirectoryPath}/receipts/w_${att.wholesaler_id}`;
      await ensureDirExists(targetDir);
      const targetPath = `${RNFS.DocumentDirectoryPath}/${normalizedRel}`;
      await RNFS.writeFile(targetPath, imgBase64, 'base64');
      attachmentsRestored++;
    }

    normalizedAttachments.push({
      ...att,
      file_path: normalizedRel,
    });
  }

  const db = await getDatabase();
  await db.transaction(async tx => {
    // Delete in reverse foreign-key order
    await tx.execute('DELETE FROM attachments;');
    await tx.execute('DELETE FROM wholesaler_messages;');
    await tx.execute('DELETE FROM wholesaler_returns;');
    await tx.execute('DELETE FROM wholesaler_payments;');
    await tx.execute('DELETE FROM wholesaler_purchases;');
    await tx.execute('DELETE FROM wholesalers;');
    await tx.execute('DELETE FROM sales;');

    for (const s of payload.tables.sales ?? []) {
      await tx.execute(
        `INSERT INTO sales (id, amount, sale_date, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [s.id, s.amount, s.sale_date, s.note ?? null, s.created_at, s.updated_at],
      );
    }

    for (const w of payload.tables.wholesalers ?? []) {
      await tx.execute(
        `INSERT INTO wholesalers (id, name, phone, shop_name, address, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          w.id,
          w.name,
          w.phone,
          w.shop_name,
          w.address ?? null,
          w.notes ?? null,
          w.created_at,
          w.updated_at,
        ],
      );
    }

    for (const p of payload.tables.wholesaler_purchases ?? []) {
      await tx.execute(
        `INSERT INTO wholesaler_purchases (id, wholesaler_id, amount, purchase_date, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [
          p.id,
          p.wholesaler_id,
          p.amount,
          p.purchase_date,
          p.description,
          p.created_at,
          p.updated_at,
        ],
      );
    }

    for (const pay of payload.tables.wholesaler_payments ?? []) {
      await tx.execute(
        `INSERT INTO wholesaler_payments (id, wholesaler_id, amount, payment_date, payment_method, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          pay.id,
          pay.wholesaler_id,
          pay.amount,
          pay.payment_date,
          pay.payment_method,
          pay.notes ?? null,
          pay.created_at,
          pay.updated_at,
        ],
      );
    }

    for (const r of payload.tables.wholesaler_returns ?? []) {
      await tx.execute(
        `INSERT INTO wholesaler_returns (id, wholesaler_id, amount, return_date, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [
          r.id,
          r.wholesaler_id,
          r.amount ?? 0,
          r.return_date,
          r.description,
          r.created_at,
          r.updated_at,
        ],
      );
    }

    for (const m of payload.tables.wholesaler_messages ?? []) {
      await tx.execute(
        `INSERT INTO wholesaler_messages (id, wholesaler_id, message_type, content, reference_table, reference_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          m.id,
          m.wholesaler_id,
          m.message_type,
          m.content ?? null,
          m.reference_table ?? null,
          m.reference_id ?? null,
          m.created_at,
          m.updated_at,
        ],
      );
    }

    for (const att of normalizedAttachments) {
      await tx.execute(
        `INSERT INTO attachments (id, wholesaler_id, entity_type, entity_id, file_name, file_path, mime_type, file_size, caption, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          att.id,
          att.wholesaler_id,
          att.entity_type,
          att.entity_id,
          att.file_name,
          att.file_path,
          att.mime_type || 'image/jpeg',
          att.file_size || 0,
          att.caption ?? null,
          att.created_at,
        ],
      );
    }
  });

  if (payload.preferences) {
    await savePreferences(payload.preferences);
  }

  return {
    salesCount: payload.tables.sales?.length ?? 0,
    wholesalersCount: payload.tables.wholesalers?.length ?? 0,
    attachmentsRestored,
  };
}
