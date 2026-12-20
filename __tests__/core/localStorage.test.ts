jest.mock(
  '@react-native-async-storage/async-storage',
  () => ({
    __esModule: true,
    default: {
      getAllKeys: async () => ['DanmuShield_屏蔽词'],
      getMany: async () => ({ DanmuShield_屏蔽词: '屏蔽词' }),
    },
  }),
  { virtual: true },
);

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('react-native-mmkv', () => {
  const stores = new Map<string, Map<string, string>>();
  return {
    createMMKV: ({ id }: { id: string }) => {
      const values = stores.get(id) || new Map<string, string>();
      stores.set(id, values);
      return {
        getString: (key: string) => values.get(key),
        set: (key: string, value: string) => values.set(key, value),
      };
    },
    __stores: stores,
  };
});
jest.mock('@dr.pogodin/react-native-fs', () => ({
  LibraryDirectoryPath: '/sandbox/Library',
  DocumentDirectoryPath: '/sandbox/Documents',
  exists: async (path: string) =>
    path === '/sandbox/Library/Application Support' ||
    path.endsWith('/app.bundle/RCTAsyncLocalStorage_V1/manifest.json'),
  readDir: async () => [
    {
      path: '/sandbox/Library/Application Support/app.bundle',
      isDirectory: () => true,
    },
  ],
  stat: async () => ({ mtime: new Date(0) }),
  readFile: async () =>
    JSON.stringify({
      DanmuShield_屏蔽词: '屏蔽词',
      WebDAVUser: '00123',
      DanmuSize: '18',
      otherApplicationKey: 'unrelated',
    }),
}));

test('existing shield values survive the iOS persistence migration', async () => {
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const { LocalStorageService } = jest.requireActual<
      typeof import('../../src/services/LocalStorageService')
    >('../../src/services/LocalStorageService');
    const storage = LocalStorageService.getInstance();
    expect([...(await storage.getShieldList())]).toEqual(['屏蔽词']);
  } finally {
    errors.mockRestore();
  }
});
