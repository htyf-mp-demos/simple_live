import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import RoomPlayer from '../../src/pages/home/RoomPlayer';

let mockMounts = 0;
let mockUnmounts = 0;
let mockWindow = { width: 402, height: 874 };
let mockStreamURL = 'https://example.test/live.flv';
let mockAdditionalStreamURLs: string[] = [];
let mockNetworkType = 'wifi';
let mockNetworkFails = false;
let mockNetworkPromise: Promise<{ type: string }> | undefined;
let mockQualities = [{ name: '原画' }];
const mockGetPlayUrls = jest.fn(
  async (_detail: unknown, _quality: unknown) => ({
    urls: [mockStreamURL, ...mockAdditionalStreamURLs],
    headers: {},
  }),
);
let mockAppValues: Record<string, unknown> = {};
const mockAppStateListeners = new Set<(state: string) => void>();
const mockStoreListeners = new Set<() => void>();
let mockTimerStop: (() => void) | undefined;
let mockDanmakuData: string | undefined;
let mockShieldList = async (): Promise<string[]> => [];
const mockDanmakuClients: {
  callback: (message: any) => void;
  resolve: () => void;
  closed: boolean;
}[] = [];
const mockSnapshot = jest.fn();
const mockGetRoomDetail = jest.fn(async () => ({
  roomId: 'fixture-room',
  title: '直播连续性',
  userName: '测试主播',
  userAvatar: '',
  online: 10,
  status: true,
  url: 'https://example.test/room',
  danmakuData: mockDanmakuData,
}));

jest.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  ActivityIndicator: 'ActivityIndicator',
  ScrollView: 'ScrollView',
  FlatList: 'FlatList',
  Image: 'Image',
  RefreshControl: 'RefreshControl',
  Pressable: 'Pressable',
  Platform: { OS: 'ios' },
  AppState: {
    currentState: 'active',
    addEventListener: (_event: string, listener: (state: string) => void) => {
      mockAppStateListeners.add(listener);
      return { remove: () => mockAppStateListeners.delete(listener) };
    },
  },
  StyleSheet: {
    create: (s: unknown) => s,
    absoluteFill: { position: 'absolute' },
  },
  Dimensions: { get: () => mockWindow },
  useWindowDimensions: () => mockWindow,
  StatusBar: Object.assign(() => null, { setHidden: jest.fn() }),
  BackHandler: { addEventListener: () => ({ remove() {} }) },
  Alert: { alert: jest.fn() },
  Share: { share: jest.fn() },
  AccessibilityInfo: { setAccessibilityFocus() {} },
  findNodeHandle: () => null,
}));
jest.mock('@htyf-mp/js-sdk', () => ({
  __esModule: true,
  default: {
    activateKeepAwake() {},
    deactivateKeepAwake() {},
    getNetworkState: async () => {
      if (mockNetworkFails) throw new Error('network unavailable');
      return mockNetworkPromise ?? { type: mockNetworkType };
    },
  },
}));
jest.mock('react-native-orientation-locker', () => ({
  __esModule: true,
  default: { lockToLandscape: jest.fn(), lockToPortrait: jest.fn() },
}));
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => true,
  useNavigation: () => ({ goBack() {}, navigate() {} }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, left: 0, right: 0, bottom: 34 }),
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('react-native-vector-icons/Feather', () => 'Icon');
jest.mock('../../src/app/theme', () => {
  const colors = jest
    .requireActual('../../src/app/themeColors')
    .createThemeColors(0xff3498db, false);
  return {
    useThemeStyles: (factory: (c: unknown) => unknown) => factory(colors),
    useAppTheme: () => ({ colors }),
  };
});
jest.mock('../../src/utils/header', () => ({
  useHeaderLayout: () => ({
    paddingTop: 62,
    paddingLeft: 0,
    paddingRight: 0,
    getRightInsetForRange: () => 0,
  }),
}));
jest.mock('../../src/components/PageHeader', () => 'PageHeader');
jest.mock('../../src/components/theme-controls', () => ({
  ThemeSwitch: 'Switch',
}));
jest.mock('../../src/components/net-image', () => 'NetImage');
jest.mock('../../src/components/follow-user-item', () => 'FollowUserItem');
jest.mock('../../src/components/super-chat-card', () => 'SuperChatCard');
jest.mock('../../src/components/room-auto-exit', () => () => null);
jest.mock('../../src/services/useRoomAutoExit', () => ({
  useRoomAutoExit: (_room: string, stop: () => void) => {
    mockTimerStop = stop;
    return {};
  },
}));
jest.mock('../../src/services/frameCaptureNative', () => ({
  createFrameCapture: () => ({ activate() {}, dispose() {} }),
}));
jest.mock('../../src/services/frameAlbumNative', () => ({
  saveFrameToAlbum: jest.fn(),
}));
jest.mock('../../src/services/storageNative', () => ({
  appDataStore: {
    readValues: async () => mockAppValues,
    subscribe: (listener: () => void) => {
      mockStoreListeners.add(listener);
      return () => mockStoreListeners.delete(listener);
    },
  },
}));
jest.mock('../../src/services/LocalStorageService', () => ({
  LocalStorageService: {
    kAutoFullScreen: 'AutoFullScreen',
    kPlayerForceHttps: 'PlayerForceHttps',
    kPlayerAutoPause: 'PlayerAutoPause',
    kHardwareDecode: 'HardwareDecode',
    kCustomPlayerOutput: 'CustomPlayerOutput',
    kVideoHardwareDecoder: 'VideoHardwareDecoder',
    kQualityLevel: 'QualityLevel',
    kQualityLevelCellular: 'QualityLevelCellular',
    getInstance: () => ({
      getShieldList: () => mockShieldList(),
      setValue: jest.fn(),
    }),
  },
}));
jest.mock('../../src/services/FollowService', () => ({
  FollowService: { getInstance: () => ({ loadData() {} }) },
}));
jest.mock('../../src/services/DBService', () => {
  const db = {
    getFollow: async () => null,
    addOrUpdateHistory: async () => {},
  };
  return { DBService: { getInstance: () => db } };
});
jest.mock('../../src/utils', () => ({ Utils: {} }));
jest.mock('../../src/pages/home/core/api', () => ({
  BilibiliSite: class {},
  DouyuSite: class {},
  HuyaSite: class {},
  DouyinSite: class {},
}));
jest.mock('../../src/app/sites', () => {
  const site = {
    id: 'fixture',
    name: '测试平台',
    liveSite: {
      getRoomDetail: () => mockGetRoomDetail(),
      getPlayQualities: async () => mockQualities,
      getPlayUrls: (detail: unknown, quality: unknown) =>
        mockGetPlayUrls(detail, quality),
    },
  };
  return { Sites: { allSites: { fixture: site, douyu: site } } };
});
jest.mock('../../src/pages/home/core/danmaku/douyuDanmaku', () => ({
  DouyuDanmaku: class {
    callback = (_message: any) => {};
    resolve = () => {};
    closed = false;
    constructor() {
      mockDanmakuClients.push(this);
    }
    onMessage(callback: (message: any) => void) {
      this.callback = callback;
    }
    connect() {
      return new Promise<void>(resolve => {
        this.resolve = resolve;
      });
    }
    async disconnect() {
      this.closed = true;
    }
  },
}));
jest.mock('react-native-vlc-media-player', () => {
  const React = jest.requireActual('react');
  return {
    VLCPlayer: class extends React.Component {
      componentDidMount() {
        mockMounts++;
      }
      componentWillUnmount() {
        mockUnmounts++;
      }
      snapshot(path: string) {
        mockSnapshot(path);
      }
      render() {
        return React.createElement('VLC', this.props);
      }
    },
  };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let tree: Renderer.ReactTestRenderer | undefined;
beforeEach(() => {
  mockMounts = 0;
  mockUnmounts = 0;
  mockStreamURL = 'https://example.test/live.flv';
  mockAdditionalStreamURLs = [];
  mockNetworkType = 'wifi';
  mockNetworkFails = false;
  mockNetworkPromise = undefined;
  mockQualities = [{ name: '原画' }];
  mockGetPlayUrls.mockClear();
  mockGetRoomDetail.mockClear();
  mockAppValues = {};
  mockAppStateListeners.clear();
  mockStoreListeners.clear();
  mockTimerStop = undefined;
  mockDanmakuData = undefined;
  mockShieldList = async () => [];
  mockDanmakuClients.length = 0;
  mockWindow = { width: 402, height: 874 };
  jest
    .requireMock('react-native-orientation-locker')
    .default.lockToLandscape.mockClear();
});
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
});

function pressIcon(name: string) {
  const button = tree!.root
    .findAllByType('TouchableOpacity' as React.ElementType)
    .find(node =>
      node
        .findAllByType('Icon' as React.ElementType)
        .some(icon => icon.props.name === name),
    );
  if (!button) throw Error(`Missing ${name} button`);
  button.props.onPress();
}

test.each([
  ['default', {}, false],
  ['hardware decoding disabled', { HardwareDecode: false }, true],
  [
    'custom software decoder overrides the switch',
    {
      HardwareDecode: true,
      CustomPlayerOutput: true,
      VideoHardwareDecoder: 'no',
    },
    true,
  ],
  [
    'custom automatic decoder overrides the switch',
    {
      HardwareDecode: false,
      CustomPlayerOutput: true,
      VideoHardwareDecoder: 'auto',
    },
    false,
  ],
])(
  '%s selects the expected VLC decoding options',
  async (_name, values, software) => {
    mockAppValues = values;
    const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
    await act(async () => {
      tree = Renderer.create(React.createElement(RoomPlayer, { route }));
    });
    const options = tree!.root.findByType('VLC' as React.ElementType).props
      .source.initOptions as string[];
    expect(options.includes('--no-videotoolbox')).toBe(software);
    expect(options.includes('--avcodec-hw=none')).toBe(software);
  },
);

test('decoder preferences apply to a newly opened room rather than replacing its active player', async () => {
  mockAppValues = { HardwareDecode: false };
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  mockAppValues = { HardwareDecode: true };
  await act(async () => {
    mockStoreListeners.forEach(listener => listener());
    pressIcon('refresh-cw');
  });
  const options = () =>
    tree!.root.findByType('VLC' as React.ElementType).props.source
      .initOptions as string[];
  expect(options()).toContain('--no-videotoolbox');
  await act(async () => {
    tree!.unmount();
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  expect(options()).not.toContain('--no-videotoolbox');
});

test('the previous room stream is not shown while the next room is loading', async () => {
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  let finish!: (detail: Awaited<ReturnType<typeof mockGetRoomDetail>>) => void;
  mockGetRoomDetail.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  await act(async () => {
    tree!.update(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'next-room' } },
      }),
    );
  });
  expect(tree!.root.findAllByType('VLC' as React.ElementType)).toHaveLength(0);
  await act(async () => {
    finish({
      roomId: 'next-room',
      title: '新房间',
      userName: '测试主播',
      userAvatar: '',
      online: 1,
      status: true,
      url: 'https://example.test/room',
      danmakuData: undefined,
    });
  });
  expect(tree!.root.findAllByType('VLC' as React.ElementType)).toHaveLength(1);
});

test('the enabled background pause setting pauses and resumes the active stream', async () => {
  mockAppValues = { PlayerAutoPause: true };
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  const paused = () =>
    tree!.root.findByType('VLC' as React.ElementType).props.paused;
  expect(paused()).toBe(false);
  await act(async () => {
    mockAppStateListeners.forEach(listener => listener('inactive'));
  });
  expect(paused()).toBe(false);
  await act(async () => {
    mockAppStateListeners.forEach(listener => listener('background'));
  });
  expect(paused()).toBe(true);
  await act(async () => {
    mockAppStateListeners.forEach(listener => listener('active'));
  });
  expect(paused()).toBe(false);
});

test('background and transient inactivity leave playback running by default', async () => {
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  const paused = () =>
    tree!.root.findByType('VLC' as React.ElementType).props.paused;
  await act(async () => {
    mockAppStateListeners.forEach(listener => listener('inactive'));
    mockAppStateListeners.forEach(listener => listener('background'));
  });
  expect(paused()).toBe(false);
});

test('returning to the foreground cannot undo a timer stop', async () => {
  mockAppValues = { PlayerAutoPause: true };
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  await act(async () => {
    mockAppStateListeners.forEach(listener => listener('background'));
  });
  await act(async () => {
    mockTimerStop?.();
    mockAppStateListeners.forEach(listener => listener('active'));
  });
  expect(tree!.root.findByType('VLC' as React.ElementType).props.paused).toBe(
    true,
  );
});

test('the saved pause setting updates while a room remains open', async () => {
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  await act(async () => {
    mockAppStateListeners.forEach(listener => listener('background'));
    mockAppValues = { PlayerAutoPause: true };
    mockStoreListeners.forEach(listener => listener());
  });
  expect(tree!.root.findByType('VLC' as React.ElementType).props.paused).toBe(
    true,
  );
});

test('actual room keeps the same VLC instance and metadata through enter, rotation, exit and re-entry', async () => {
  mockMounts = 0;
  mockUnmounts = 0;
  mockWindow = { width: 402, height: 874 };
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  const first = tree!.root.findByType('VLC' as React.ElementType).parent!
    .instance;
  expect(mockMounts).toBe(1);
  await act(async () => {
    tree!.root
      .findByType('VLC' as React.ElementType)
      .props.onLoad({ videoSize: { width: 1920, height: 1080 } });
  });
  await act(async () => {
    pressIcon('maximize');
  });
  expect(
    tree!.root.findByType('VLC' as React.ElementType).parent!.instance ===
      first,
  ).toBe(true);
  mockWindow = { width: 874, height: 402 };
  await act(async () => {
    tree!.update(React.createElement(RoomPlayer, { route }));
  });
  expect(
    tree!.root.findByType('VLC' as React.ElementType).parent!.instance ===
      first,
  ).toBe(true);
  await act(async () => {
    pressIcon('x');
  });
  mockWindow = { width: 402, height: 874 };
  await act(async () => {
    tree!.update(React.createElement(RoomPlayer, { route }));
    pressIcon('maximize');
  });
  expect(
    tree!.root.findByType('VLC' as React.ElementType).parent!.instance ===
      first,
  ).toBe(true);
  expect(
    tree!.root.findByType('VLC' as React.ElementType).props.source.uri,
  ).toBe('https://example.test/live.flv');
  expect(mockMounts).toBe(1);
  expect(mockUnmounts).toBe(0);
  expect(mockGetRoomDetail).toHaveBeenCalledTimes(1);
});

test('a real stream URL change still replaces the previous VLC instance', async () => {
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  mockStreamURL = 'https://example.test/next.flv';
  await act(async () => {
    pressIcon('refresh-cw');
  });
  expect(
    tree!.root.findByType('VLC' as React.ElementType).props.source.uri,
  ).toBe(mockStreamURL);
  expect(mockMounts).toBe(2);
  expect(mockUnmounts).toBe(1);
});

test('a vertical video enters full screen without forcing landscape orientation', async () => {
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
      }),
    );
  });
  await act(async () => {
    tree!.root
      .findByType('VLC' as React.ElementType)
      .props.onLoad({ videoSize: { width: 720, height: 1280 } });
  });
  await act(async () => {
    pressIcon('maximize');
  });
  expect(
    jest.requireMock('react-native-orientation-locker').default.lockToLandscape,
  ).not.toHaveBeenCalled();
  expect(mockMounts).toBe(1);
});

test('saved auto fullscreen applies on room entry once, and a manual exit is respected after metadata arrives', async () => {
  mockAppValues = { AutoFullScreen: true };
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
      }),
    );
  });
  const frame = () =>
    Object.assign(
      {},
      ...tree!.root.findByProps({ testID: 'room-video-frame' }).props.style,
    );
  expect(frame().flex).toBe(1);
  await act(async () => {
    pressIcon('x');
  });
  await act(async () => {
    tree!.root
      .findByType('VLC' as React.ElementType)
      .props.onLoad({ videoSize: { width: 720, height: 1280 } });
  });
  expect(frame().height).toBeCloseTo((402 * 9) / 16);
  expect(frame().flex).toBeUndefined();
  expect(mockMounts).toBe(1);
});

const roomText = () =>
  tree!.root
    .findAllByType('Text' as React.ElementType)
    .flatMap(node =>
      [node.props.children]
        .flat(Infinity)
        .filter(value => typeof value === 'string'),
    )
    .join('');

test('replaced room connection cannot publish a late promise success or close into the active session', async () => {
  mockDanmakuData = '100';
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'douyu', roomId: '100' } },
      }),
    );
  });
  const old = mockDanmakuClients[0];
  await act(async () => {
    pressIcon('refresh-cw');
  });
  expect(old.closed).toBe(true);
  expect(mockDanmakuClients).toHaveLength(2);
  await act(async () => {
    old.resolve();
  });
  expect(roomText()).toMatch(/聊天\s*连接中/);
  const current = mockDanmakuClients[1];
  await act(async () => {
    current.callback({ type: 'ready' });
    current.resolve();
  });
  await act(async () => {
    old.callback({ type: 'close', message: '过期连接关闭' });
  });
  expect(roomText()).toMatch(/聊天\s*已连接/);
  expect(
    tree!.root
      .findByType('FlatList' as React.ElementType)
      .props.data.some((msg: any) => msg.content === '过期连接关闭'),
  ).toBe(false);
});

test('a shield check started in the retired session cannot append old chat after refresh', async () => {
  mockDanmakuData = '100';
  let finish!: (keywords: string[]) => void;
  mockShieldList = () =>
    new Promise<string[]>(resolve => {
      finish = resolve;
    });
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'douyu', roomId: '100' } },
      }),
    );
  });
  await act(async () => {
    mockDanmakuClients[0].callback({
      type: 'chat',
      userName: '旧会话',
      content: '应丢弃的旧消息',
    });
  });
  await act(async () => {
    pressIcon('refresh-cw');
  });
  await act(async () => {
    finish([]);
  });
  expect(
    tree!.root
      .findByType('FlatList' as React.ElementType)
      .props.data.some((msg: any) => msg.content === '应丢弃的旧消息'),
  ).toBe(false);
});

test('force HTTPS applies to every playback line and follows the setting on refresh', async () => {
  mockStreamURL = 'http://first.example/live?redirect=http://origin.example';
  mockAdditionalStreamURLs = ['http://second.example/live'];
  const route = { params: { site_id: 'fixture', roomId: 'fixture-room' } };
  await act(async () => {
    tree = Renderer.create(React.createElement(RoomPlayer, { route }));
  });
  const player = () => tree!.root.findByType('VLC' as React.ElementType);
  expect(player().props.source.uri).toBe(mockStreamURL);
  mockAppValues = { PlayerForceHttps: true };
  await act(async () => {
    pressIcon('refresh-cw');
  });
  expect(player().props.source.uri).toBe(
    'https://first.example/live?redirect=https://origin.example',
  );
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  await act(async () => {
    player().props.onError({});
  });
  expect(player().props.source.uri).toBe('https://second.example/live');
  expect(errorLog).not.toHaveBeenCalled();
  errorLog.mockRestore();
});

test.each([
  ['default middle', {}, 'wifi', false, 2],
  [
    'wifi highest',
    { QualityLevel: 2, QualityLevelCellular: 0 },
    'wifi',
    false,
    0,
  ],
  [
    'wifi lowest',
    { QualityLevel: 0, QualityLevelCellular: 2 },
    'wifi',
    false,
    3,
  ],
  [
    'cellular uses cellular preference',
    { QualityLevel: 2, QualityLevelCellular: 0 },
    'cellular',
    false,
    3,
  ],
  [
    'unknown network uses wifi preference',
    { QualityLevel: 2, QualityLevelCellular: 0 },
    'unknown',
    false,
    0,
  ],
  [
    'network error uses wifi preference',
    { QualityLevel: 0, QualityLevelCellular: 2 },
    'wifi',
    true,
    3,
  ],
])(
  'initial room quality: %s',
  async (_label, preferences, network, fails, expected) => {
    mockAppValues = preferences;
    mockNetworkType = network;
    mockNetworkFails = fails;
    mockQualities = [
      { name: '最高' },
      { name: '高' },
      { name: '中' },
      { name: '低' },
    ];
    await act(async () => {
      tree = Renderer.create(
        React.createElement(RoomPlayer, {
          route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
        }),
      );
    });
    expect(mockGetPlayUrls).toHaveBeenCalledWith(
      expect.anything(),
      mockQualities[expected],
    );
  },
);

test('closing a room while network detection is pending does not start playback later', async () => {
  let finish!: (value: { type: string }) => void;
  mockNetworkPromise = new Promise(resolve => {
    finish = resolve;
  });
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
      }),
    );
  });
  await act(async () => {
    tree!.unmount();
    tree = undefined;
  });
  await act(async () => {
    finish({ type: 'cellular' });
  });
  expect(mockGetPlayUrls).not.toHaveBeenCalled();
});

test('an old room playback response cannot replace the new room stream', async () => {
  let finishOld!: (result: {
    urls: string[];
    headers: Record<string, string>;
  }) => void;
  mockGetPlayUrls.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishOld = resolve;
      }),
  );
  const oldRoute = { params: { site_id: 'fixture', roomId: 'old-room' } };
  const newRoute = { params: { site_id: 'fixture', roomId: 'new-room' } };
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, { route: oldRoute }),
    );
  });
  mockStreamURL = 'https://new.example/live';
  await act(async () => {
    tree!.update(React.createElement(RoomPlayer, { route: newRoute }));
  });
  const current = () =>
    tree!.root.findByType('VLC' as React.ElementType).props.source.uri;
  expect(current()).toBe('https://new.example/live');
  await act(async () => {
    finishOld({ urls: ['https://old.example/live'], headers: {} });
  });
  expect(current()).toBe('https://new.example/live');
});

test('an invalidated initial request cannot later hide a refreshed stream loading state', async () => {
  jest.useFakeTimers();
  let finishOld!: (result: {
    urls: string[];
    headers: Record<string, string>;
  }) => void;
  mockGetPlayUrls.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishOld = resolve;
      }),
  );
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
      }),
    );
  });
  mockStreamURL = 'https://new.example/live';
  await act(async () => {
    pressIcon('refresh-cw');
  });
  await act(async () => {
    finishOld({ urls: ['https://old.example/live'], headers: {} });
  });
  await act(async () => {
    jest.advanceTimersByTime(10001);
  });
  expect(
    tree!.root
      .findAllByType('ActivityIndicator' as React.ElementType)
      .some(node => node.props.size === 'large'),
  ).toBe(true);
  await act(async () => {
    tree!.unmount();
    tree = undefined;
  });
  jest.useRealTimers();
});

test('refresh supersedes a slower initial room-detail request', async () => {
  let finishInitial!: (
    value: Awaited<ReturnType<typeof mockGetRoomDetail>>,
  ) => void;
  mockGetRoomDetail.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishInitial = resolve;
      }),
  );
  const detail = {
    roomId: 'fixture-room',
    title: '旧结果',
    userName: '测试主播',
    userAvatar: '',
    online: 10,
    status: true,
    url: 'https://example.test/room',
    danmakuData: undefined,
  };
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
      }),
    );
  });
  await act(async () => {
    pressIcon('refresh-cw');
  });
  expect(mockGetPlayUrls).toHaveBeenCalledTimes(1);
  await act(async () => {
    finishInitial(detail);
  });
  expect(mockGetPlayUrls).toHaveBeenCalledTimes(1);
  expect(roomText()).not.toContain('旧结果');
});

test('a slower earlier refresh cannot replace the latest refresh result', async () => {
  let finishOld!: (
    value: Awaited<ReturnType<typeof mockGetRoomDetail>>,
  ) => void;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(RoomPlayer, {
        route: { params: { site_id: 'fixture', roomId: 'fixture-room' } },
      }),
    );
  });
  mockGetRoomDetail.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishOld = resolve;
      }),
  );
  await act(async () => {
    pressIcon('refresh-cw');
  });
  await act(async () => {
    pressIcon('refresh-cw');
  });
  expect(mockGetPlayUrls).toHaveBeenCalledTimes(2);
  await act(async () => {
    finishOld({
      roomId: 'fixture-room',
      title: '过期刷新',
      userName: '测试主播',
      userAvatar: '',
      online: 10,
      status: true,
      url: 'https://example.test/room',
      danmakuData: undefined,
    });
  });
  expect(mockGetPlayUrls).toHaveBeenCalledTimes(2);
  expect(roomText()).not.toContain('过期刷新');
});
