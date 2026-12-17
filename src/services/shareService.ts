import Share from 'react-native-share';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {
  AttachmentRecord,
  TimelineItem,
  WholesalerSummary,
} from '../types/models';
import {
  ensureDirExists,
  resolveAttachmentFullPath,
} from './imageStorage';
import {
  formatCurrency,
  formatDateTime,
  formatShortDate,
} from '../utils/formatters';

function getShareStagingDir(): string {
  return `${RNFS.CachesDirectoryPath}/share_out`;
}

async function stageFileForShare(
  sourceFullPath: string,
  preferredFileName?: string,
): Promise<string | null> {
  if (!sourceFullPath) {
    return null;
  }
  const exists = await RNFS.exists(sourceFullPath);
  if (!exists) {
    return null;
  }

  const stagingDir = getShareStagingDir();
  await ensureDirExists(stagingDir);

  const safeName =
    (preferredFileName || sourceFullPath.split('/').pop() || `file_${Date.now()}`)
      .replace(/[^a-zA-Z0-9._-]/g, '_');
  const destPath = `${stagingDir}/${Date.now()}_${Math.floor(Math.random() * 10000)}_${safeName}`;
  await RNFS.copyFile(sourceFullPath, destPath);
  return `file://${destPath}`;
}

async function stageAttachmentsForShare(
  attachments: AttachmentRecord[],
): Promise<string[]> {
  const stagedUrls: string[] = [];
  for (const att of attachments) {
    const fullPath = resolveAttachmentFullPath(att.file_path);
    const staged = await stageFileForShare(fullPath, att.file_name);
    if (staged) {
      stagedUrls.push(staged);
    }
  }
  return stagedUrls;
}

export async function shareTextOnly(
  title: string,
  message: string,
): Promise<void> {
  await Share.open({
    title,
    subject: title,
    message,
    failOnCancel: false,
  });
}

export async function shareFilesAndText(params: {
  title: string;
  message?: string;
  attachments?: AttachmentRecord[];
  rawFilePaths?: { path: string; fileName?: string; mimeType?: string }[];
  mimeType?: string;
}): Promise<void> {
  const stagedUrls: string[] = [];

  if (params.attachments && params.attachments.length > 0) {
    const urls = await stageAttachmentsForShare(params.attachments);
    stagedUrls.push(...urls);
  }

  if (params.rawFilePaths && params.rawFilePaths.length > 0) {
    for (const item of params.rawFilePaths) {
      const staged = await stageFileForShare(item.path, item.fileName);
      if (staged) {
        stagedUrls.push(staged);
      }
    }
  }

  if (stagedUrls.length === 0) {
    if (params.message) {
      await shareTextOnly(params.title, params.message);
      return;
    }
    throw new Error('No file or message available to share.');
  }

  if (stagedUrls.length === 1) {
    await Share.open({
      title: params.title,
      subject: params.title,
      message: params.message,
      url: stagedUrls[0],
      type: params.mimeType || params.attachments?.[0]?.mime_type || 'image/*',
      useInternalStorage: true,
      failOnCancel: false,
    });
  } else {
    await Share.open({
      title: params.title,
      subject: params.title,
      message: params.message,
      urls: stagedUrls,
      type: params.mimeType || 'image/*',
      useInternalStorage: true,
      failOnCancel: false,
    });
  }
}

export async function shareSingleAttachment(
  attachment: AttachmentRecord,
  wholesalerName?: string,
): Promise<void> {
  const captionPart = attachment.caption ? `\nNote: ${attachment.caption}` : '';
  const header = wholesalerName ? `Receipt - ${wholesalerName}` : 'Receipt Image';
  await shareFilesAndText({
    title: header,
    message: `${header}\nDate: ${formatDateTime(attachment.created_at)}${captionPart}`,
    attachments: [attachment],
    mimeType: attachment.mime_type || 'image/*',
  });
}

export function formatTimelineItemText(
  item: TimelineItem,
  wholesalerName: string,
  currencySymbol: string,
): string {
  if (item.type === 'purchase' && item.purchase) {
    const p = item.purchase;
    return [
      `PURCHASE RECORD`,
      `Wholesaler: ${wholesalerName}`,
      `Date: ${formatShortDate(p.purchase_date)}`,
      `Amount: ${formatCurrency(p.amount, currencySymbol)}`,
      `Details: ${p.description}`,
      item.attachments.length > 0
        ? `Receipts Attached: ${item.attachments.length}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (item.type === 'payment' && item.payment) {
    const pay = item.payment;
    return [
      `PAYMENT RECORD`,
      `Wholesaler: ${wholesalerName}`,
      `Date: ${formatShortDate(pay.payment_date)}`,
      `Amount Paid: ${formatCurrency(pay.amount, currencySymbol)}`,
      `Method: ${pay.payment_method}`,
      pay.notes ? `Notes: ${pay.notes}` : null,
      item.attachments.length > 0
        ? `Proof Attached: ${item.attachments.length}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (item.type === 'return' && item.returnItem) {
    const r = item.returnItem;
    return [
      `RETURN RECORD`,
      `Wholesaler: ${wholesalerName}`,
      `Date: ${formatShortDate(r.return_date)}`,
      r.amount > 0
        ? `Return Amount: ${formatCurrency(r.amount, currencySymbol)}`
        : null,
      `Details: ${r.description}`,
      item.attachments.length > 0
        ? `Proof Attached: ${item.attachments.length}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (item.type === 'message' && item.message) {
    const m = item.message;
    const label = m.message_type.toUpperCase();
    return [
      `${label} - ${wholesalerName}`,
      `Time: ${formatDateTime(m.created_at)}`,
      m.content ? m.content : '(Image attachment)',
    ].join('\n');
  }

  return '';
}

export async function shareTimelineItem(
  item: TimelineItem,
  wholesalerName: string,
  shopName: string,
  currencySymbol: string,
): Promise<void> {
  const body = formatTimelineItemText(item, wholesalerName, currencySymbol);
  const message = `${shopName}\n------------------\n${body}`;
  await shareFilesAndText({
    title: `${wholesalerName} - ${item.type}`,
    message,
    attachments: item.attachments,
  });
}

export async function shareSelectedTimelineItems(params: {
  items: TimelineItem[];
  wholesaler: WholesalerSummary;
  shopName: string;
  currencySymbol: string;
  extraAttachments?: AttachmentRecord[];
}): Promise<void> {
  const { items, wholesaler, shopName, currencySymbol, extraAttachments = [] } =
    params;

  const sorted = [...items].sort((a, b) =>
    a.sort_timestamp.localeCompare(b.sort_timestamp),
  );

  const lines: string[] = [
    `*${shopName}*`,
    `Wholesaler: ${wholesaler.name} (${wholesaler.shop_name})`,
    `Phone: ${wholesaler.phone}`,
    `Selected Records: ${sorted.length}`,
    `==============================`,
  ];

  const allAttachmentsMap = new Map<number, AttachmentRecord>();

  for (const item of sorted) {
    lines.push(
      formatTimelineItemText(item, wholesaler.name, currencySymbol),
      '------------------------------',
    );
    for (const att of item.attachments) {
      allAttachmentsMap.set(att.id, att);
    }
  }

  for (const att of extraAttachments) {
    allAttachmentsMap.set(att.id, att);
  }

  const attachments = Array.from(allAttachmentsMap.values());
  await shareFilesAndText({
    title: `${wholesaler.name} Records`,
    message: lines.join('\n'),
    attachments,
  });
}

export async function shareCompleteWholesalerHistory(params: {
  items: TimelineItem[];
  wholesaler: WholesalerSummary;
  shopName: string;
  currencySymbol: string;
  includeImages: boolean;
}): Promise<void> {
  const { items, wholesaler, shopName, currencySymbol, includeImages } = params;

  const lines: string[] = [
    `*${shopName} - Wholesaler Statement*`,
    `Wholesaler: ${wholesaler.name}`,
    `Business: ${wholesaler.shop_name}`,
    `Phone: ${wholesaler.phone}`,
    wholesaler.address ? `Address: ${wholesaler.address}` : '',
    ``,
    `*SUMMARY*`,
    `Total Purchases: ${formatCurrency(wholesaler.total_purchases, currencySymbol)}`,
    `Total Payments: ${formatCurrency(wholesaler.total_payments, currencySymbol)}`,
    `Total Returns: ${formatCurrency(wholesaler.total_returns, currencySymbol)}`,
    `Net Balance: ${formatCurrency(wholesaler.balance, currencySymbol)}`,
    `==============================`,
    `*CHRONOLOGICAL HISTORY (${items.length} entries)*`,
    ``,
  ].filter(line => line !== '');

  const attachments: AttachmentRecord[] = [];

  for (const item of items) {
    lines.push(
      formatTimelineItemText(item, wholesaler.name, currencySymbol),
      '------------------------------',
    );
    if (includeImages) {
      attachments.push(...item.attachments);
    }
  }

  await shareFilesAndText({
    title: `${wholesaler.name} Complete History`,
    message: lines.join('\n'),
    attachments: includeImages ? attachments : [],
  });
}

export async function shareBackupZipFile(zipFilePath: string): Promise<void> {
  const fileName = zipFilePath.split('/').pop() || 'ClothShopBackup.zip';
  await shareFilesAndText({
    title: 'Clothing Shop Backup',
    message: `Clothing Shop Manager local backup (${fileName})`,
    rawFilePaths: [
      {
        path: zipFilePath,
        fileName,
        mimeType: 'application/zip',
      },
    ],
    mimeType: 'application/zip',
  });
}
