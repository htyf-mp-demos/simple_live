import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { FlatList } from 'react-native';
import FollowUserPage from '../../src/pages/follow-user';
import FilterButton from '../../src/components/filter-button';
import { FollowService } from '../../src/services/FollowService';
import FollowTransferField from '../../src/pages/follow-user/follow-transfer-field';
import SourceTextInput from '../../src/components/source-text-input';

let mockViewportWidth = 402;

jest.mock('react-native', () => ({
  Animated: require('../fixtures/nativeGestureBoundary').animatedBoundary(),
  Easing: { bezier: () => 'curve' },
  AppState: {
    currentState: 'active',
    addEventListener: () => ({ remove() {} }),
  },
  Platform: { OS: 'ios' },
  View: 'View',
  ScrollView: 'ScrollView',
  FlatList: 'FlatList',
  TouchableOpacity: 'TouchableOpacity',
  RefreshControl: 'RefreshControl',
  ActivityIndicator: 'ActivityIndicator',
  Alert: { alert() {} },
  Modal: 'Modal',
  Pressable: 'Pressable',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  PanResponder: { create: (spec: unknown) => ({ panHandlers: spec }) },
  useWindowDimensions: () => ({ width: mockViewportWidth, height: 874 }),
  StyleSheet: { create: (x: unknown) => x },
}));
jest.mock('react-native-gesture-handler', () => ({
  ...require('../fixtures/nativeGestureBoundary').nativeGestureBoundary(),
  GestureHandlerRootView: 'Root',
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate() {} }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0 }),
}));
jest.mock('react-native-vector-icons/Feather', () => 'Icon');
jest.mock('lottie-react-native', () => 'Lottie');
jest.mock('../../src/components/in-tree-overlay', () => ({
  __esModule: true,
  default: ({ visible, children }: any) => (visible ? children : null),
}));
jest.mock('../../src/components/in-tree-dialog', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ visible, title, children, actions, width }: any) =>
      !visible
        ? null
        : React.createElement(
            'Dialog',
            { title, width },
            children,
            ...actions.map((a: any) =>
              React.createElement('Action', {
                key: a.label,
                accessibilityLabel: a.label,
                onPress: a.onPress,
              }),
            ),
          ),
  };
});
jest.mock('../../src/components/use-in-tree-dialog', () => ({
  useInTreeDialog: () => ({
    confirm: async () => true,
    showMessage: async () => {},
    dialog: null,
  }),
}));
jest.mock('../../src/components/text', () => ({ Text: 'Text' }));
jest.mock('../../src/components/PageHeader', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: (props: any) =>
      React.createElement(
        'Header',
        props,
        props.leftContent,
        props.rightContent,
      ),
  };
});
jest.mock('../../src/components/follow-source-icon', () => 'FollowIcon');
jest.mock('../../src/utils/header', () => ({
  useHeaderLayout: () => ({ paddingTop: 62, getRightInsetForRange: () => 124 }),
}));
jest.mock('../../src/services/followFiles', () => ({
  pickFollowFile: jest.fn(),
  saveFollowFile: jest.fn(),
}));
jest.mock('@htyf-mp/js-sdk', () => ({
  __esModule: true,
  default: { getClipboardString: jest.fn(), setClipboardString: jest.fn() },
}));
jest.mock('../../src/components/theme-controls', () => ({
  ThemeTextInput: 'TextInput',
}));
jest.mock('../../src/components/follow-user-item', () => 'FollowUserItem');
jest.mock('../../src/components/filter-button', () => 'FilterButton');
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (f: (c: unknown) => unknown) => f({}),
  useAppTheme: () => ({ colors: {} }),
}));
jest.mock('../../src/app/sites', () => ({ Sites: { allSites: {} } }));
jest.mock('../../src/utils', () => ({ Utils: {} }));
jest.mock('../../src/services/DBService', () => ({
  DBService: { getInstance: () => ({}) },
}));
jest.mock('../../src/services/FollowService', () => {
  const service = new (require('events').EventEmitter)();
  const tags = [{ id: 'custom', tag: '测试标签', userId: ['a'] }];
  const set = (rows: unknown[]) => {
    service.followList = rows;
    service.liveList = rows.filter((r: any) => r.liveStatus === 2);
    service.notLiveList = rows.filter((r: any) => r.liveStatus === 1);
    service.followTagList = tags;
  };
  set([
    { id: 'a', liveStatus: 2 },
    { id: 'b', liveStatus: 1 },
  ]);
  service.loadData = async () => {};
  service.filterDataByTag = (tag: any) => {
    service.curTagFollowList = service.followList.filter((r: any) =>
      tag.userId.includes(r.id),
    );
  };
  return { FollowService: { getInstance: () => service } };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// iOS Fabric appends props.text (the value prop) and attributed children.
// Read both channels so this boundary mock detects native value duplication.
const nativeFieldText = (field: Renderer.ReactTestInstance): string => {
  // Resolve the host boundary even when findByProps first matches the shared
  // SourceTextInput wrapper, whose controlled value is intentionally retained.
  const native =
    field.type === ('TextInput' as React.ElementType)
      ? field
      : field.findByType('TextInput' as React.ElementType);
  const content = (node: Renderer.ReactTestInstance | string): string =>
    typeof node === 'string' ? node : node.children.map(content).join('');
  return (
    (native.props.value ?? native.props.defaultValue ?? '') +
    native.children.map(content).join('')
  );
};

test('controlled attributed input cannot append an uncontrolled default text channel', async () => {
  let tree!: Renderer.ReactTestRenderer;
  // A caller spreading JS/native input props can supply this even after the
  // controlled component removes defaultValue from its TypeScript interface.
  const callerProps = { defaultValue: 'uncontrolled' };
  try {
    await act(async () => {
      tree = Renderer.create(
        React.createElement(SourceTextInput, {
          ...callerProps,
          value: 'HTYF标签',
          size: 16,
          spacing: 0.5,
          onChangeText() {},
        }),
      );
    });
    expect(
      nativeFieldText(tree.root.findByType('TextInput' as React.ElementType)),
    ).toBe('HTYF标签');
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('attributed input retains a native range through same-text restyling and retires it on edits', async () => {
  let tree!: Renderer.ReactTestRenderer;
  const changed = jest.fn();
  const field = (value: string, width = 322) =>
    React.createElement(FollowTransferField, {
      value,
      onChangeText: changed,
      editable: true,
      dialogWidth: width,
      height: 200,
      measurementReady: true,
      onIntrinsicWidth() {},
      onHeight() {},
    });
  const input = () => tree.root.findByType('TextInput' as React.ElementType);
  try {
    await act(async () => {
      tree = Renderer.create(field('HTYF导入验收'));
    });
    expect(input().props.onSelectionChange).toEqual(expect.any(Function));
    await act(async () =>
      input().props.onSelectionChange({
        nativeEvent: {
          text: 'HTYF导入验收',
          eventCount: 0,
          timeStamp: performance.now(),
          selection: { start: 1, end: 7 },
        },
      }),
    );
    await act(async () => tree.update(field('HTYF导入验收', 280)));
    expect(input().props.selection).toEqual({ start: 1, end: 7 });
    await act(async () => tree.update(field('other')));
    expect(input().props.selection).toBeUndefined();
    await act(async () => tree.update(field('HTYF导入验收')));
    expect(input().props.selection).toBeUndefined();
    await act(async () =>
      input().props.onSelectionChange({
        nativeEvent: {
          text: 'HTYF导入验收',
          eventCount: 0,
          timeStamp: performance.now(),
          selection: { start: 1, end: 7 },
        },
      }),
    );
    await act(async () => input().props.onChangeText('new draft'));
    expect(changed).toHaveBeenCalledWith('new draft');
    expect(input().props.selection).toBeUndefined();
    await act(async () => tree.update(field('')));
    await act(async () =>
      input().props.onSelectionChange({
        nativeEvent: {
          text: 'HTYF导入验收',
          eventCount: 0,
          timeStamp: performance.now(),
          selection: { start: 1, end: 7 },
        },
      }),
    );
    expect(input().props.selection).toBeUndefined();
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('late native selection payloads cannot select replacement text or retire a newer edit', async () => {
  let tree!: Renderer.ReactTestRenderer;
  const field = (value: string) =>
    React.createElement(FollowTransferField, {
      value,
      onChangeText() {},
      editable: true,
      dialogWidth: 280,
      height: 152,
      measurementReady: true,
      onIntrinsicWidth() {},
      onHeight() {},
    });
  const input = () => tree.root.findByType('TextInput' as React.ElementType);
  const event = (text: string, eventCount: number) => ({
    nativeEvent: {
      text,
      eventCount,
      timeStamp: performance.now(),
      selection: { start: 1, end: 3 },
    },
  });
  try {
    await act(async () => {
      tree = Renderer.create(field('AAAA'));
    });
    const oldHandler = input().props.onSelectionChange;
    await act(async () => tree.update(field('BBBB')));
    await act(async () => oldHandler(event('AAAA', 0)));
    expect(input().props.selection).toBeUndefined();
    await act(async () => input().props.onSelectionChange(event('AAAA', 0)));
    expect(input().props.selection).toBeUndefined();
    await act(async () =>
      input().props.onChange({ nativeEvent: { text: 'BBBB', eventCount: 5 } }),
    );
    await act(async () => input().props.onSelectionChange(event('BBBB', 4)));
    expect(input().props.selection).toBeUndefined();
    await act(async () => input().props.onSelectionChange(event('BBBB', 5)));
    expect(input().props.selection).toEqual({ start: 1, end: 3 });
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('a queued native selection cannot survive external A to B to A replacements', async () => {
  let tree!: Renderer.ReactTestRenderer;
  const clock = jest.spyOn(performance, 'now').mockReturnValue(100);
  const field = (value: string) =>
    React.createElement(FollowTransferField, {
      value,
      onChangeText() {},
      editable: true,
      dialogWidth: 280,
      height: 152,
      measurementReady: true,
      onIntrinsicWidth() {},
      onHeight() {},
    });
  const input = () => tree.root.findByType('TextInput' as React.ElementType);
  const event = (timeStamp: number) => ({
    nativeEvent: {
      text: 'AAAA',
      eventCount: 0,
      timeStamp,
      selection: { start: 1, end: 3 },
    },
  });
  try {
    await act(async () => {
      tree = Renderer.create(field('AAAA'));
    });
    clock.mockReturnValue(200);
    await act(async () => tree.update(field('BBBB')));
    clock.mockReturnValue(300);
    await act(async () => tree.update(field('AAAA')));
    // Fabric resolves the CURRENT listener when delivering an older native
    // event. JS text replacements leave eventCount at zero, even across ABA.
    await act(async () => input().props.onSelectionChange(event(150)));
    expect(input().props.selection).toBeUndefined();
    await act(async () => input().props.onSelectionChange(event(350)));
    expect(input().props.selection).toEqual({ start: 1, end: 3 });
    // An out-of-order selection from the same text generation is stale too.
    await act(async () =>
      input().props.onSelectionChange({
        nativeEvent: {
          ...event(325).nativeEvent,
          selection: { start: 0, end: 4 },
        },
      }),
    );
    expect(input().props.selection).toEqual({ start: 1, end: 3 });
  } finally {
    await act(async () => tree?.unmount());
    clock.mockRestore();
  }
});

test('initial All filtering has no highlighted source chip until a filter is tapped', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  try {
    expect(tree.root.findByType(FlatList).props.data).toHaveLength(2);
    expect(
      tree.root.findAllByType(FilterButton).filter(n => n.props.selected),
    ).toHaveLength(0);
    await act(async () => {
      tree.root
        .findAllByType(FilterButton)
        .find(n => n.props.text === '未开播')!
        .props.onTap();
    });
    expect(
      tree.root.findByType(FlatList).props.data.map((r: any) => r.id),
    ).toEqual(['b']);
    expect(
      tree.root
        .findAllByType(FilterButton)
        .filter(n => n.props.selected)
        .map(n => n.props.text),
    ).toEqual(['未开播']);
  } finally {
    await act(async () => tree.unmount());
  }
});

test('the original empty status retries and displays a newly available follow', async () => {
  const service = FollowService.getInstance();
  const previousRows = service.followList,
    previousLoad = service.loadData;
  service.followList = [];
  let calls = 0;
  service.loadData = async () => {
    if (++calls === 2) service.followList = previousRows;
  };
  let tree!: Renderer.ReactTestRenderer, empty!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(React.createElement(FollowUserPage));
    });
    await act(async () => {
      empty = Renderer.create(
        tree.root.findByType(FlatList).props.ListEmptyComponent(),
      );
    });
    const retry = empty.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(n => n.props.accessibilityLabel === '这里什么都没有，点击刷新');
    expect(retry).toBeDefined();
    await act(async () => {
      await retry!.props.onPress();
    });
    expect(
      tree.root.findByType(FlatList).props.data.map((r: any) => r.id),
    ).toEqual(['a', 'b']);
  } finally {
    await act(async () => {
      empty?.unmount();
      tree?.unmount();
    });
    service.followList = previousRows;
    service.loadData = previousLoad;
  }
});

test('background refresh retains the selected live filter and copies changed rows into React state', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  const data = () =>
    tree.root.findByType(FlatList).props.data.map((r: any) => r.id);
  expect(data()).toEqual(['a', 'b']);
  await act(async () => {
    tree.root
      .findAllByType(FilterButton)
      .find(n => n.props.text === '直播中')!
      .props.onTap();
  });
  expect(data()).toEqual(['a']);
  const service = FollowService.getInstance();
  service.liveList = [
    {
      id: 'b',
      roomId: 'b',
      siteId: 'a',
      userName: 'B',
      face: '',
      tag: '全部',
      addTime: '2026-01-01',
      liveStatus: 2,
    },
  ];
  await act(async () => {
    service.emit('updated');
  });
  expect(data()).toEqual(['b']);
  await act(async () => {
    tree.unmount();
  });
  expect(service.listenerCount('updated')).toBe(0);
});

test('tag selection offers All/custom only, and a draft does not persist before confirmation', async () => {
  const service = FollowService.getInstance();
  service.setItemTag = jest.fn(async () => {});
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  const item = service.followList[0];
  await act(async () => {
    tree.root
      .findByType(FlatList)
      .props.renderItem({ item })
      .props.onLongPress();
  });
  const choices = tree.root.findAllByProps({ accessibilityRole: 'radio' });
  expect(choices.map(n => n.props.accessibilityLabel)).toEqual([
    '全部',
    '测试标签',
  ]);
  await act(async () => {
    choices[1].props.onPress();
  });
  expect(service.setItemTag).not.toHaveBeenCalled();
  await act(async () => {
    tree.root.findByProps({ accessibilityLabel: '确定标签' }).props.onPress();
  });
  expect(service.setItemTag).toHaveBeenCalledWith(item, 'custom');
  await act(async () => {
    tree.unmount();
  });
});

test('a custom filter follows renamed membership and returns to All when its tag is deleted', async () => {
  const service = FollowService.getInstance();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  await act(async () => {
    tree.root
      .findAllByType(FilterButton)
      .find(n => n.props.text === '测试标签')!
      .props.onTap();
  });
  expect(
    tree.root.findByType(FlatList).props.data.map((r: any) => r.id),
  ).toEqual(['a']);
  service.followTagList = [{ id: 'custom', tag: '新标签', userId: ['b'] }];
  await act(async () => {
    service.emit('updated');
  });
  expect(
    tree.root.findAllByType(FilterButton).find(n => n.props.selected)!.props
      .text,
  ).toBe('新标签');
  expect(
    tree.root.findByType(FlatList).props.data.map((r: any) => r.id),
  ).toEqual(['b']);
  service.followTagList = [];
  await act(async () => {
    service.emit('updated');
  });
  expect(
    tree.root.findAllByType(FilterButton).find(n => n.props.selected)!.props
      .text,
  ).toBe('全部');
  expect(
    tree.root.findByType(FlatList).props.data.map((r: any) => r.id),
  ).toEqual(['a', 'b']);
  await act(async () => {
    tree.unmount();
  });
});

test('the source refresh leading and five overflow actions replace the two ad-hoc header actions', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  const header = tree.root.findByType('Header' as React.ElementType);
  expect(header.props.showBack).toBe(false);
  expect(header.props.leftContent.props.accessibilityLabel).toBe('刷新关注');
  await act(async () => {
    tree.root.findByProps({ accessibilityLabel: '关注菜单' }).props.onPress();
  });
  expect(
    tree.root
      .findAllByProps({ accessibilityRole: 'menuitem' })
      .map(node => node.props.accessibilityLabel),
  ).toEqual(['导出文件', '导入文件', '导出文本', '导入文本', '标签管理']);
  await act(async () => {
    tree.unmount();
  });
});

test('text import keeps failed drafts, retries on confirmation and refreshes after success', async () => {
  const service = FollowService.getInstance();
  service.inputJson = jest
    .fn()
    .mockRejectedValueOnce(Error('invalid'))
    .mockResolvedValueOnce(undefined);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  const press = async (label: string) =>
    act(async () => {
      tree.root.findByProps({ accessibilityLabel: label }).props.onPress();
    });
  await press('关注菜单');
  await press('导入文本');
  const input = () =>
    tree.root.findByProps({ accessibilityLabel: '关注列表文本' });
  await act(async () => {
    input().props.onChangeText('bad');
  });
  await press('导入');
  expect(nativeFieldText(input())).toBe('bad');
  expect(
    tree.root.findAllByProps({ accessibilityRole: 'alert' }).length,
  ).toBeGreaterThan(0);
  await act(async () => {
    input().props.onChangeText('[]');
  });
  await press('导入');
  expect(service.inputJson).toHaveBeenNthCalledWith(1, 'bad');
  expect(service.inputJson).toHaveBeenNthCalledWith(2, '[]');
  expect(
    tree.root.findAllByProps({ accessibilityLabel: '关注列表文本' }),
  ).toHaveLength(0);
  await act(async () => {
    tree.unmount();
  });
});

test('a native picker resolving after miniapp unmount cannot import into a retired page', async () => {
  const service = FollowService.getInstance();
  service.inputJson = jest.fn();
  let resolve!: (value: string) => void;
  const files = jest.requireMock('../../src/services/followFiles');
  files.pickFollowFile.mockImplementation(
    () =>
      new Promise<string>(done => {
        resolve = done;
      }),
  );
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  await act(async () => {
    tree.root.findByProps({ accessibilityLabel: '关注菜单' }).props.onPress();
  });
  await act(async () => {
    tree.root.findByProps({ accessibilityLabel: '导入文件' }).props.onPress();
  });
  await act(async () => {
    tree.unmount();
  });
  await act(async () => {
    resolve('[]');
  });
  expect(service.inputJson).not.toHaveBeenCalled();
});

test('text export copies the full source snapshot and a pasted import remains a draft until confirmation', async () => {
  const service = FollowService.getInstance();
  const content = JSON.stringify([
    {
      siteId: 'bilibili',
      id: 'full',
      roomId: '1',
      userName: '全部关注',
      face: '',
      addTime: '2026-01-01',
      tag: '全部',
    },
  ]);
  service.generateJson = jest.fn(() => content);
  service.inputJson = jest.fn();
  const sdk = jest.requireMock('@htyf-mp/js-sdk').default;
  sdk.setClipboardString.mockResolvedValue(undefined);
  sdk.getClipboardString.mockResolvedValue(content);
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(FollowUserPage));
  });
  const press = async (label: string) =>
    act(async () => {
      tree.root.findByProps({ accessibilityLabel: label }).props.onPress();
    });
  await act(async () => {
    tree.root
      .findAllByType(FilterButton)
      .find(node => node.props.text === '直播中')!
      .props.onTap();
  });
  await press('关注菜单');
  await press('导出文本');
  expect(
    nativeFieldText(
      tree.root.findByProps({ accessibilityLabel: '关注列表文本' }),
    ),
  ).toBe(content);
  await press('复制');
  expect(sdk.setClipboardString).toHaveBeenCalledWith(content);
  await press('关注菜单');
  await press('导入文本');
  await press('粘贴');
  expect(
    nativeFieldText(
      tree.root.findByProps({ accessibilityLabel: '关注列表文本' }),
    ),
  ).toBe(content);
  await press('关闭');
  expect(service.inputJson).not.toHaveBeenCalled();
  await act(async () => tree.unmount());
});

const textLayout = (widths: number[]) => ({
  nativeEvent: {
    lines: widths.map((width, index) => ({
      width,
      height: 24,
      x: 0,
      y: index * 24,
      ascender: 19,
      descender: 5,
      capHeight: 12,
      xHeight: 9,
      text: `line${index}`,
    })),
  },
});
const fieldHeight = (tree: Renderer.ReactTestRenderer) =>
  Object.assign(
    {},
    ...[tree.root.findByProps({ testID: 'follow-text-field' }).props.style]
      .flat(Infinity)
      .filter(Boolean),
  ).height;

test('programmatic paste measures source dialog and field sizes without a native content-size event', async () => {
  const sdk = jest.requireMock('@htyf-mp/js-sdk').default;
  sdk.getClipboardString.mockResolvedValue('a long pasted follow JSON');
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(React.createElement(FollowUserPage));
    });
    const press = async (label: string) =>
      act(async () =>
        tree.root.findByProps({ accessibilityLabel: label }).props.onPress(),
      );
    await press('关注菜单');
    await press('导入文本');
    await press('粘贴');
    const natural = tree.root.findAllByProps({
      testID: 'follow-text-intrinsic',
    });
    expect(natural).toHaveLength(1);
    const earlyWrap = tree.root.findAllByProps({
      testID: 'follow-text-wrapped',
    });
    if (earlyWrap.length)
      await act(async () =>
        earlyWrap[0].props.onTextLayout(textLayout(Array(12).fill(190))),
      );
    expect(fieldHeight(tree)).toBe(152);
    await act(async () => natural[0].props.onTextLayout(textLayout([214.5])));
    expect(
      tree.root.findByType('Dialog' as React.ElementType).props.width,
    ).toBe(297.5);
    await act(async () => natural[0].props.onTextLayout(textLayout([1400])));
    expect(
      tree.root.findByType('Dialog' as React.ElementType).props.width,
    ).toBe(322);
    await act(async () =>
      tree.root
        .findByProps({ testID: 'follow-text-wrapped' })
        .props.onTextLayout(textLayout([220, 220, 220, 220, 220, 220, 100])),
    );
    expect(fieldHeight(tree)).toBe(200);
    await act(async () =>
      tree.root
        .findByProps({ testID: 'follow-text-wrapped' })
        .props.onTextLayout(textLayout(Array(12).fill(220))),
    );
    expect(fieldHeight(tree)).toBe(224);
    // Source RenderEditable's viewport is192 inside its224 field; content
    // padding must not become extra space where a ninth line is painted.
    expect(
      Object.assign(
        {},
        ...[
          tree.root.findByProps({ accessibilityLabel: '关注列表文本' }).props
            .style,
        ]
          .flat(Infinity)
          .filter(Boolean),
      ).height,
    ).toBe(192);
    await act(async () =>
      tree.root
        .findByProps({ accessibilityLabel: '关注列表文本' })
        .props.onChangeText(''),
    );
    expect(
      tree.root.findByType('Dialog' as React.ElementType).props.width,
    ).toBe(280);
    expect(fieldHeight(tree)).toBe(152);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('old text, wrapping-width and closed-dialog measurements cannot resize the current draft', async () => {
  const sdk = jest.requireMock('@htyf-mp/js-sdk').default;
  sdk.getClipboardString.mockResolvedValue('first long draft');
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(React.createElement(FollowUserPage));
    });
    const press = async (label: string) =>
      act(async () =>
        tree.root.findByProps({ accessibilityLabel: label }).props.onPress(),
      );
    await press('关注菜单');
    await press('导入文本');
    await press('粘贴');
    const natural = tree.root.findAllByProps({
      testID: 'follow-text-intrinsic',
    });
    expect(natural).toHaveLength(1);
    const oldText = natural[0].props.onTextLayout;
    await act(async () => oldText(textLayout([1400])));
    const oldWrap = tree.root.findByProps({ testID: 'follow-text-wrapped' })
      .props.onTextLayout;
    mockViewportWidth = 600;
    await act(async () => tree.update(React.createElement(FollowUserPage)));
    expect(
      tree.root.findByType('Dialog' as React.ElementType).props.width,
    ).toBe(520);
    await act(async () => oldWrap(textLayout(Array(12).fill(220))));
    expect(fieldHeight(tree)).toBe(152);
    await act(async () =>
      tree.root
        .findByProps({ accessibilityLabel: '关注列表文本' })
        .props.onChangeText('short'),
    );
    await act(async () =>
      tree.root
        .findByProps({ testID: 'follow-text-intrinsic' })
        .props.onTextLayout(textLayout([50])),
    );
    expect(
      tree.root.findByType('Dialog' as React.ElementType).props.width,
    ).toBe(280);
    await act(async () => oldText(textLayout([1400])));
    expect(
      tree.root.findByType('Dialog' as React.ElementType).props.width,
    ).toBe(280);
    const late = tree.root.findByProps({ testID: 'follow-text-wrapped' }).props
      .onTextLayout;
    await press('关闭');
    await press('关注菜单');
    await press('导入文本');
    await act(async () => late(textLayout(Array(12).fill(220))));
    expect(fieldHeight(tree)).toBe(152);
  } finally {
    await act(async () => tree?.unmount());
    mockViewportWidth = 402;
  }
});

test('field padding forwards focus to the real input only while editing is allowed', async () => {
  let focused = 0,
    tree!: Renderer.ReactTestRenderer;
  const props = {
    value: '',
    onChangeText() {},
    dialogWidth: 280,
    height: 152,
    measurementReady: false,
    onIntrinsicWidth() {},
    onHeight() {},
  };
  try {
    await act(async () => {
      tree = Renderer.create(
        React.createElement(FollowTransferField, { ...props, editable: true }),
        {
          createNodeMock: element =>
            element.type === 'TextInput'
              ? {
                  focus: () => {
                    focused++;
                  },
                }
              : null,
        },
      );
    });
    for (const pad of tree.root.findAllByProps({
      testID: 'follow-text-focus-pad',
    }))
      await act(async () => pad.props.onPress());
    expect(focused).toBe(4);
    await act(async () =>
      tree.update(
        React.createElement(FollowTransferField, { ...props, editable: false }),
      ),
    );
    for (const pad of tree.root.findAllByProps({
      testID: 'follow-text-focus-pad',
    }))
      await act(async () => pad.props.onPress());
    expect(focused).toBe(4);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('clipboard work does not temporarily disable or blur the source editable field', async () => {
  const sdk = jest.requireMock('@htyf-mp/js-sdk').default;
  let finish: ((value: string) => void) | undefined;
  sdk.getClipboardString.mockImplementation(
    () =>
      new Promise<string>(resolve => {
        finish = resolve;
      }),
  );
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = Renderer.create(React.createElement(FollowUserPage));
    });
    const press = async (label: string) =>
      act(async () =>
        tree.root.findByProps({ accessibilityLabel: label }).props.onPress(),
      );
    await press('关注菜单');
    await press('导入文本');
    await press('粘贴');
    const input = () =>
      tree.root.findByProps({ accessibilityLabel: '关注列表文本' });
    expect(input().props.editable).toBe(true);
    await act(async () =>
      input().props.onChangeText('editing while clipboard waits'),
    );
    expect(nativeFieldText(input())).toBe('editing while clipboard waits');
    await act(async () => finish!('clipboard result'));
    expect(nativeFieldText(input())).toBe('clipboard result');
  } finally {
    await act(async () => {
      finish?.('');
      tree?.unmount();
    });
  }
});
