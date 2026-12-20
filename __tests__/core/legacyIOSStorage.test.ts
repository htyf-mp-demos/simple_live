import md5 from 'md5';
import {
  LegacyFiles,
  readLegacyIOSStorage,
} from '../../src/services/legacyIOSStorage';

function fixture(entries: Record<string, string>) {
  const content = new Map(Object.entries(entries));
  const reader: LegacyFiles = {
    exists: async path => content.has(path),
    readFile: async path => {
      const value = content.get(path);
      if (value === undefined) throw Error('missing');
      return value;
    },
    modifiedAt: async path => (path.includes('newer') ? 2 : 1),
  };
  return { content, reader };
}

test('reads inline and MD5 file values, preserves numeric strings and excludes unrelated host keys', async () => {
  const history = [{ id: 'huya_2', userName: '主播' }];
  const f = fixture({
    '/primary/manifest.json': JSON.stringify({
      DanmuSize: '18',
      DanmuEnable: 'false',
      WebDAVUser: '00123',
      DanmuShield_word: 'word',
      historyList: null,
      unrelated: 'do not copy',
    }),
    [`/primary/${md5('historyList')}`]: JSON.stringify(history),
  });
  expect(await readLegacyIOSStorage(f.reader, ['/primary'], [])).toEqual({
    DanmuSize: 18,
    DanmuEnable: false,
    WebDAVUser: '00123',
    DanmuShield_word: 'word',
    historyList: history,
  });
  expect(f.content.size).toBe(2);
});

test('prefers current Application Support storage over an older Documents copy', async () => {
  const f = fixture({
    '/primary/manifest.json': '{"DanmuSize":"22"}',
    '/fallback-newer/manifest.json': '{"DanmuSize":"16"}',
  });
  expect(
    await readLegacyIOSStorage(f.reader, ['/primary'], ['/fallback-newer']),
  ).toEqual({ DanmuSize: 22 });
});

test('selects the newest eligible directory within a legacy tier', async () => {
  const f = fixture({
    '/old/manifest.json': '{"DanmuSize":"16"}',
    '/newer/manifest.json': '{"DanmuSize":"24"}',
  });
  expect(await readLegacyIOSStorage(f.reader, [], ['/old', '/newer'])).toEqual({
    DanmuSize: 24,
  });
});

test('missing large data and malformed manifests fail without mutating the old files', async () => {
  const f = fixture({ '/primary/manifest.json': '{"followList":null}' });
  await expect(
    readLegacyIOSStorage(f.reader, ['/primary'], []),
  ).rejects.toThrow('followList');
  expect(f.content.get('/primary/manifest.json')).toBe('{"followList":null}');
  f.content.set('/primary/manifest.json', '{broken');
  await expect(
    readLegacyIOSStorage(f.reader, ['/primary'], []),
  ).rejects.toThrow('旧本地数据');
});
