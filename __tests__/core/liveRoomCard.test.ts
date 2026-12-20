import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import LiveRoomCard from '../../src/components/live-room-card';
import ShadowCard from '../../src/components/shadow-card';
import { createThemeColors } from '../../src/app/themeColors';
import { getRoomGridLayout } from '../../src/app/navigationLayout';
import type { Site } from '../../src/app/sites';
import reference from '../fixtures/flutter-live-room-card-3.47.1.json';
import paths from '../../src/assets/icons/follow-source-icons.json';
import { SourceInkPaint } from '../../src/components/source-ink-well';
jest.mock('../../src/services/imageCacheNative', () => ({
  get sourceImageCache() {
    return require('../fixtures/sourceImageBoundary').currentImageCache();
  },
}));

let mockTheme = { dark: false, colors: createThemeColors(0xff3498db, false) };
jest.mock('../../src/app/theme', () => ({
  useAppTheme: () => mockTheme,
  useThemeStyles: (factory: (colors: unknown) => unknown) =>
    factory(mockTheme.colors),
}));
jest.mock('react-native', () => {
  Object.assign(globalThis, { nativeFabricUIManager: {}, __DEV__: false });
  const ReactModule = require('react');
  const Image = Object.assign(
    (props: object) => ReactModule.createElement('Image', props),
    { resolveAssetSource: (source: unknown) => source },
  );
  return {
    Platform: { OS: 'ios' },
    NativeModules: {},
    View: 'View',
    Text: 'Text',
    Image,
    TouchableOpacity: 'TouchableOpacity',
    Pressable: 'Pressable',
    StyleSheet: {
      create: (styles: unknown) => styles,
      absoluteFill: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      },
    },
  };
});
jest.mock(
  'react-native-fast-image/src/specs/FastImageViewNativeComponent',
  () => ({
    __esModule: true,
    default: require('../fixtures/nativeImageBoundary').NativeImageBoundary,
    Commands: { reload: jest.fn() },
  }),
);
jest.mock('react-native-fast-image/src/FastImageAutoView', () => ({
  __esModule: true,
  default: require('../fixtures/nativeImageBoundary').NativeImageBoundary,
}));
jest.mock('react-native-fast-image/src/specs/NativeFastImageModule', () => ({
  __esModule: true,
  default: null,
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  G: 'SvgG',
  Circle: 'SvgCircle',
  ClipPath: 'SvgClipPath',
  Path: 'SvgPath',
  Rect: 'SvgRect',
  Defs: 'SvgDefs',
  Filter: 'SvgFilter',
  FeGaussianBlur: 'GaussianBlur',
}));
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'FontIcon');
jest.mock('react-native-linear-gradient', () => 'Gradient');
jest.mock('@htyf-mp/js-sdk', () => ({}));
jest.mock('../../src/assets/images/logo.png', () => 'source-logo');
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const oldRAF = globalThis.requestAnimationFrame;
const oldCancelRAF = globalThis.cancelAnimationFrame;
beforeAll(() => {
  globalThis.requestAnimationFrame = jest.fn(() => 1);
  globalThis.cancelAnimationFrame = jest.fn();
});
afterAll(() => {
  globalThis.requestAnimationFrame = oldRAF;
  globalThis.cancelAnimationFrame = oldCancelRAF;
});
let tree: Renderer.ReactTestRenderer;
const site = { id: 'bilibili' } as Site;
const item = {
  roomId: 'owned',
  title: 'HTYF卡片标题',
  cover: '',
  userName: 'HTYF主播',
  online: 12345,
};
const style = (value: unknown): Record<string, any> =>
  Array.isArray(value) ? Object.assign({}, ...value.map(style)) : value || {};
const flatText = (node: Renderer.ReactTestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(flatText).join('');
const text = (value: string) =>
  tree.root
    .findAllByType('Text' as React.ElementType)
    .find(node => flatText(node) === value)!;
const containingView = (node: Renderer.ReactTestInstance) => {
  let parent = node.parent;
  while (parent && parent.type !== ('View' as React.ElementType))
    parent = parent.parent;
  return parent!;
};
const mount = async (online = 12345) => {
  await act(async () => {
    tree = Renderer.create(
      React.createElement(LiveRoomCard, { site, item: { ...item, online } }),
    );
  });
};
const shadowRoot = () =>
  tree.root
    .findAllByProps({ testID: 'source-shadow-card' })
    .find(node => node.type === ('View' as React.ElementType))!;
const layout = async (width: number, height: number) => {
  await act(async () =>
    shadowRoot().props.onLayout({
      nativeEvent: { layout: { x: 0, y: 0, width, height } },
    }),
  );
};
beforeEach(() => {
  mockTheme = { dark: false, colors: createThemeColors(0xff3498db, false) };
});
afterEach(async () => {
  await act(async () => tree?.unmount());
});

test('cover keeps110pt, source top-only rounding and original empty-address logo', async () => {
  await mount();
  const image = tree.root.findByType('Image' as React.ElementType);
  expect(style(image.props.style)).toMatchObject({
    width: '100%',
    height: '100%',
  });
  // Find the actual native cover wrapper rather than depending on a component depth.
  const clipped = tree.root
    .findAllByType('View' as React.ElementType)
    .find(node => style(node.props.style).height === 110)!;
  expect(clipped).toBeDefined();
  expect(style(clipped.props.style)).toMatchObject({
    overflow: 'hidden',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  });
  expect(style(clipped.props.style).borderBottomLeftRadius).toBeUndefined();
  expect(image.props.source).toBe('source-logo');
});

test('heat gradient uses its content17+vertical8 padding, exact black87 and source direction', async () => {
  await mount();
  const gradient = tree.root.findByType('Gradient' as React.ElementType);
  // The legacy native gradient view cannot own the intrinsic content/padding
  // layout on Fabric. Keep it a decoration behind a normal measured RN View.
  expect(gradient.props.children).toBeUndefined();
  expect(gradient.props.pointerEvents).toBe('none');
  expect(style(gradient.props.style).height).toBeUndefined();
  expect(style(gradient.parent!.props.style)).toMatchObject({
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 4,
    paddingVertical: 8,
  });
  expect(gradient.props.colors).toEqual(['#00000000', '#000000dd']);
  expect(gradient.props.start).toEqual({ x: 0.5, y: 0 });
  expect(gradient.props.end).toEqual({ x: 0.5, y: 1 });
  expect(style(text('1.2万').props.style)).toMatchObject({
    fontSize: 12,
    lineHeight: reference.cases.light402.heat.rect[3],
    letterSpacing: 0.25,
    marginLeft: 4,
  });
});

test('uses original Remix.fire_fill14 outline, retaining actual font-run text', async () => {
  await mount();
  const glyph = tree.root.findAllByType('SvgPath' as React.ElementType);
  expect(glyph).toHaveLength(1);
  expect(glyph[0].props.d).toBe(
    (paths as Record<string, { path: string }>).fire.path,
  );
  expect(
    tree.root.findAllByType('Svg' as React.ElementType)[0].props,
  ).toMatchObject({ width: 14, height: 14 });
  expect(
    text(item.title).children.some(child => typeof child !== 'string'),
  ).toBe(true);
});

test('source title20/user17 boxes, margins, gray and distinct ellipsis/clip stay intact', async () => {
  await mount();
  expect(style(text(item.title).props.style)).toMatchObject({
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.25,
    fontWeight: '400',
    color: mockTheme.colors.text,
  });
  expect(style(text(item.userName).props.style)).toMatchObject({
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0.25,
    color: '#9e9e9e',
  });
  expect(text(item.title).props).toMatchObject({
    numberOfLines: 1,
    ellipsizeMode: 'tail',
  });
  // Flutter clip keeps word wrapping. Native iOS maximumNumberOfLines=1 with
  // clipping instead paints the unwrapped remainder into that last line.
  expect(text(item.userName).props.numberOfLines).toBeUndefined();
  expect(text(item.userName).props.ellipsizeMode).toBeUndefined();
  const titlePadding = containingView(text(item.title));
  const userClip = containingView(text(item.userName));
  expect(style(userClip.props.style)).toMatchObject({
    height: reference.cases.light402.userName.rect[3],
    overflow: 'hidden',
  });
  const userPadding = containingView(userClip);
  expect(style(titlePadding.props.style)).toMatchObject({
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 4,
  });
  expect(style(userPadding.props.style)).toMatchObject({
    paddingHorizontal: 8,
    paddingBottom: 8,
  });
});

test.each([
  [false, 0xff3498db, reference.cases.light402.cardColor],
  [true, 0xff3498db, reference.cases.dark402.cardColor],
  [false, 0xffff9800, reference.cases.orangeLight402.cardColor],
  [true, 0xffff9800, reference.cases.orangeDark402.cardColor],
])(
  'card retains original base surface for dark=%s seed=%s',
  async (dark, seed, expected) => {
    mockTheme = { dark, colors: createThemeColors(seed, dark) };
    await mount();
    const surface = tree.root
      .findAllByType('View' as React.ElementType)
      .find(
        node =>
          style(node.props.style).backgroundColor === '#' + expected.slice(3),
      );
    expect(surface).toBeDefined();
    expect(style(shadowRoot().props.style).overflow).toBe('visible');
  },
);

test.each(['light320', 'light402', 'light600'] as const)(
  'shadow preserves source Gaussian geometry at %s grid width',
  async key => {
    const source = reference.cases[key];
    await mount();
    expect(getRoomGridLayout(source.viewport[0]).itemWidth).toBe(
      source.card[2],
    );
    await layout(source.card[2], source.card[3]);
    const blur = tree.root.findByType('GaussianBlur' as React.ElementType);
    expect(blur.props.stdDeviation).toBe(source.shadow[0].blurSigma);
    const rect = tree.root.findByType('SvgRect' as React.ElementType);
    expect(rect.props).toMatchObject({
      width: source.card[2],
      height: 167,
      rx: 8,
      ry: 8,
      fill: '#9e9e9e',
      fillOpacity: 50 / 255,
    });
    expect(rect.props.x).toBeGreaterThanOrEqual(4 * source.shadow[0].blurSigma);
    expect(rect.props.y).toBe(rect.props.x);
    expect(rect.props.filter).toMatch(/^url\(#.+\)$/);
    const filter = tree.root.findByType('SvgFilter' as React.ElementType);
    expect(filter.props.filterUnits).toBe('userSpaceOnUse');
    expect(rect.props.filter).toBe(`url(#${filter.props.id})`);
  },
);

test('live theme changes remove the source dark-mode shadow and restore it without losing size', async () => {
  await mount();
  await layout(183, 167);
  expect(
    tree.root.findAllByType('GaussianBlur' as React.ElementType),
  ).toHaveLength(1);
  mockTheme = { dark: true, colors: createThemeColors(0xffff9800, true) };
  await act(async () =>
    tree.update(React.createElement(LiveRoomCard, { site, item })),
  );
  expect(
    tree.root.findAllByType('GaussianBlur' as React.ElementType),
  ).toHaveLength(0);
  mockTheme = { dark: false, colors: createThemeColors(0xff3498db, false) };
  await act(async () =>
    tree.update(React.createElement(LiveRoomCard, { site, item })),
  );
  expect(tree.root.findByType('SvgRect' as React.ElementType).props.width).toBe(
    183,
  );
});

test.each([0, 9999, 10000, 12345])(
  'preserves actual source online formatting at %s',
  async online => {
    await mount(online);
    const expected =
      online >= 10000 ? (online / 10000).toFixed(1) + '万' : String(online);
    expect(text(expected)).toBeDefined();
  },
);

test('activation retains one caller-owned room action and accessible full title/name', async () => {
  const onPress = jest.fn();
  await act(async () => {
    tree = Renderer.create(
      React.createElement(LiveRoomCard, { site, item, onPress }),
    );
  });
  const button = tree.root
    .findAllByType('View' as React.ElementType)
    .find(n => n.props.accessibilityRole === 'button')!;
  expect(button.props.accessibilityRole).toBe('button');
  expect(button.props.accessibilityLabel).toBe(
    `${item.title}，${item.userName}`,
  );
  await act(async () => button.props.onAccessibilityTap());
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('source Material ink preserves fully opaque image/text content during a press', async () => {
  await act(async () => {
    tree = Renderer.create(
      React.createElement(LiveRoomCard, {
        site,
        item,
        onPress: jest.fn(),
      }),
    );
  });
  const button = tree.root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      typeof node.type === 'string',
  )[0];
  // Unchanged source Material paints ink BELOW its child; it never fades
  // the image/title/user subtree. This catches the retained opacity0.8 path.
  expect(button.props.activeOpacity ?? 1).toBe(1);
});

test('an actual card responder paints ink under untouchable content; native scroll cancellation never opens a room', async () => {
  const onPress = jest.fn();
  await act(async () => {
    tree = Renderer.create(
      React.createElement(LiveRoomCard, { site, item, onPress }),
    );
  });
  await layout(183, 167);
  const button = tree.root
    .findAllByType('View' as React.ElementType)
    .find(n => n.props.accessibilityRole === 'button')!;
  const event = (identifier = 'first', x = 35, y = 130) => ({
    nativeEvent: { identifier, locationX: x, locationY: y },
  });
  await act(async () => {
    button.props.onResponderGrant(event());
    await new Promise(resolve => setTimeout(resolve, 110));
  });
  expect(button.children[0]).toHaveProperty('type', SourceInkPaint);
  expect(button.children[1]).toHaveProperty('props.pointerEvents', 'none');
  const circle = button.findByType('SvgCircle' as React.ElementType);
  expect(circle.props.fill).toBe('#c8c8c8');
  expect(button.props.onResponderTerminationRequest()).toBe(true);
  await act(async () => button.props.onResponderTerminate());
  await act(async () => button.props.onResponderRelease(event()));
  expect(onPress).not.toHaveBeenCalled();
});

test('primary release activates once, secondary touch and queued post-unmount events cannot activate another card', async () => {
  const onPress = jest.fn();
  await act(async () => {
    tree = Renderer.create(
      React.createElement(LiveRoomCard, { site, item, onPress }),
    );
  });
  await layout(183, 167);
  const button = tree.root
    .findAllByType('View' as React.ElementType)
    .find(n => n.props.accessibilityRole === 'button')!;
  const event = (identifier: string, x = 35, y = 130) => ({
    nativeEvent: { identifier, locationX: x, locationY: y },
  });
  await act(async () => {
    button.props.onResponderGrant(event('primary'));
    button.props.onResponderMove(event('secondary', 200, 200));
    button.props.onResponderEnd(event('secondary'));
  });
  expect(onPress).not.toHaveBeenCalled();
  await act(async () => {
    button.props.onResponderEnd(event('primary'));
    button.props.onResponderRelease(event('primary'));
  });
  expect(onPress).toHaveBeenCalledTimes(1);
  const stale = button.props.onAccessibilityTap;
  await act(async () => tree.unmount());
  await act(async () => stale());
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('shared source shadow respects a caller radius and ignores invalid native extents', async () => {
  await act(async () => {
    tree = Renderer.create(
      React.createElement(ShadowCard, {
        radius: 20,
        children: React.createElement('View'),
      }),
    );
  });
  await layout(0, 167);
  expect(
    tree.root.findAllByType('GaussianBlur' as React.ElementType),
  ).toHaveLength(0);
  await layout(260, 100);
  expect(
    tree.root.findByType('SvgRect' as React.ElementType).props,
  ).toMatchObject({ rx: 20, ry: 20, width: 260, height: 100 });
});

test('resizing updates filter and shape extents without changing the card layout', async () => {
  await mount();
  await layout(142, 167);
  const filterId = tree.root.findByType('SvgFilter' as React.ElementType).props
    .id;
  await layout(184, 167);
  const shape = tree.root.findByType('SvgRect' as React.ElementType);
  const filter = tree.root.findByType('SvgFilter' as React.ElementType);
  expect(shape.props.width).toBe(184);
  expect(filter.props.id).toBe(filterId);
  expect(filter.props.width).toBe(184 + shape.props.x * 2);
  expect(style(shadowRoot().props.style).width).toBeUndefined();
  expect(style(shadowRoot().props.style).height).toBeUndefined();
});
