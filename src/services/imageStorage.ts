import { PermissionsAndroid, Platform } from 'react-native';
import * as RNFS from '@dr.pogodin/react-native-fs';
import {
  Asset,
  launchCamera,
  launchImageLibrary,
} from 'react-native-image-picker';

export const RECEIPTS_FOLDER = 'receipts';

export function getReceiptsRootDir(): string {
  return `${RNFS.DocumentDirectoryPath}/${RECEIPTS_FOLDER}`;
}

export function getWholesalerReceiptsDir(wholesalerId: number): string {
  return `${getReceiptsRootDir()}/w_${wholesalerId}`;
}

export function resolveAttachmentFullPath(relativeOrFullPath: string): string {
  if (!relativeOrFullPath) {
    return '';
  }
  if (relativeOrFullPath.startsWith('/')) {
    // Support legacy or full paths cleanly; also normalize if inside DocumentDirectoryPath
    return relativeOrFullPath;
  }
  if (relativeOrFullPath.startsWith('file://')) {
    return relativeOrFullPath.replace(/^file:\/\//, '');
  }
  return `${RNFS.DocumentDirectoryPath}/${relativeOrFullPath}`;
}

export function resolveAttachmentUri(relativeOrFullPath: string): string {
  const fullPath = resolveAttachmentFullPath(relativeOrFullPath);
  if (!fullPath) {
    return '';
  }
  return fullPath.startsWith('file://') ? fullPath : `file://${fullPath}`;
}

export async function ensureDirExists(dirPath: string): Promise<void> {
  const exists = await RNFS.exists(dirPath);
  if (!exists) {
    await RNFS.mkdir(dirPath);
  }
}

export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: 'Camera Permission',
      message:
        'Clothing Shop Manager needs camera access to capture receipt and payment proof photos.',
      buttonNeutral: 'Ask Me Later',
      buttonNegative: 'Cancel',
      buttonPositive: 'Allow',
    },
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

export interface SavedImageMeta {
  fileName: string;
  relativePath: string;
  fullPath: string;
  mimeType: string;
  fileSize: number;
}

function getExtensionFromAsset(asset: Asset): string {
  const fromName = asset.fileName?.split('.').pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) {
    return fromName;
  }
  if (asset.type === 'image/png') {
    return 'png';
  }
  if (asset.type === 'image/webp') {
    return 'webp';
  }
  return 'jpg';
}

export async function persistImageAsset(
  wholesalerId: number,
  asset: Asset,
): Promise<SavedImageMeta | null> {
  if (!asset.uri) {
    return null;
  }

  const dir = getWholesalerReceiptsDir(wholesalerId);
  await ensureDirExists(getReceiptsRootDir());
  await ensureDirExists(dir);

  const ext = getExtensionFromAsset(asset);
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const fileName = `receipt_${uniqueSuffix}.${ext}`;
  const relativePath = `${RECEIPTS_FOLDER}/w_${wholesalerId}/${fileName}`;
  const destPath = `${RNFS.DocumentDirectoryPath}/${relativePath}`;

  let sourcePath = asset.uri;
  if (sourcePath.startsWith('file://')) {
    sourcePath = decodeURIComponent(sourcePath.replace(/^file:\/\//, ''));
  }

  if (sourcePath.startsWith('content://')) {
    await RNFS.copyFile(sourcePath, destPath);
  } else {
    const exists = await RNFS.exists(sourcePath);
    if (exists) {
      await RNFS.copyFile(sourcePath, destPath);
    } else if (asset.base64) {
      await RNFS.writeFile(destPath, asset.base64, 'base64');
    } else {
      throw new Error('Selected image file could not be accessed.');
    }
  }

  let fileSize = asset.fileSize ?? 0;
  try {
    const stat = await RNFS.stat(destPath);
    fileSize = Number(stat.size) || fileSize;
  } catch {
    // keep asset.fileSize
  }

  return {
    fileName,
    relativePath,
    fullPath: destPath,
    mimeType: asset.type || (ext === 'png' ? 'image/png' : 'image/jpeg'),
    fileSize,
  };
}

export async function pickImagesFromGallery(
  wholesalerId: number,
  selectionLimit = 5,
): Promise<SavedImageMeta[]> {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit,
    quality: 0.8,
    includeBase64: false,
  });

  if (result.didCancel) {
    return [];
  }
  if (result.errorCode) {
    throw new Error(result.errorMessage || `Gallery error: ${result.errorCode}`);
  }
  const assets = result.assets ?? [];
  const saved: SavedImageMeta[] = [];
  for (const asset of assets) {
    const item = await persistImageAsset(wholesalerId, asset);
    if (item) {
      saved.push(item);
    }
  }
  return saved;
}

export async function captureImageFromCamera(
  wholesalerId: number,
): Promise<SavedImageMeta | null> {
  const hasPermission = await requestCameraPermission();
  if (!hasPermission) {
    throw new Error('Camera permission was denied.');
  }

  const result = await launchCamera({
    mediaType: 'photo',
    cameraType: 'back',
    quality: 0.8,
    saveToPhotos: false,
    includeBase64: false,
  });

  if (result.didCancel) {
    return null;
  }
  if (result.errorCode) {
    throw new Error(result.errorMessage || `Camera error: ${result.errorCode}`);
  }
  const asset = result.assets?.[0];
  if (!asset) {
    return null;
  }
  return persistImageAsset(wholesalerId, asset);
}

export async function deleteStoredAttachmentFile(relativeOrFullPath: string): Promise<void> {
  try {
    const fullPath = resolveAttachmentFullPath(relativeOrFullPath);
    if (fullPath && (await RNFS.exists(fullPath))) {
      await RNFS.unlink(fullPath);
    }
  } catch {
    // Ignore missing file errors during cleanup
  }
}

export async function calculateReceiptsStorageSize(): Promise<number> {
  const root = getReceiptsRootDir();
  if (!(await RNFS.exists(root))) {
    return 0;
  }

  let total = 0;
  async function walk(dir: string): Promise<void> {
    const items = await RNFS.readDir(dir);
    for (const item of items) {
      if (item.isDirectory()) {
        await walk(item.path);
      } else {
        total += Number(item.size) || 0;
      }
    }
  }
  await walk(root);
  return total;
}
