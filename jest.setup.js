jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(() => ({
    execute: jest.fn(async () => ({ rows: [], rowsAffected: 0 })),
    transaction: jest.fn(async fn => {
      await fn({
        execute: jest.fn(async () => ({ rows: [], rowsAffected: 0 })),
      });
    }),
    close: jest.fn(),
  })),
}));

jest.mock('@dr.pogodin/react-native-fs', () => ({
  DocumentDirectoryPath: '/mock/documents',
  CachesDirectoryPath: '/mock/caches',
  DownloadDirectoryPath: '/mock/downloads',
  exists: jest.fn(async () => false),
  mkdir: jest.fn(async () => undefined),
  copyFile: jest.fn(async () => undefined),
  writeFile: jest.fn(async () => undefined),
  readFile: jest.fn(async () => ''),
  readDir: jest.fn(async () => []),
  unlink: jest.fn(async () => undefined),
  stat: jest.fn(async () => ({ size: 1024 })),
}));

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({ didCancel: true })),
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
}));

jest.mock('react-native-share', () => ({
  __esModule: true,
  default: {
    open: jest.fn(async () => ({ success: true, message: 'ok' })),
  },
}));

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(async () => []),
  keepLocalCopy: jest.fn(async () => []),
  types: { zip: 'application/zip', allFiles: '*/*' },
}));

jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
