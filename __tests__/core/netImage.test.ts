import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import NetImage from '../../src/components/net-image';
import { emitNativeImage } from '../fixtures/nativeImageBoundary';
import {
  imagePorts,
  resetImageBoundary,
} from '../fixtures/sourceImageBoundary';

jest.mock('../../src/services/imageCacheNative', () => ({
  get sourceImageCache() {
    return require('../fixtures/sourceImageBoundary').currentImageCache();
  },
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
    Image,
    ActivityIndicator: 'ActivityIndicator',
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
jest.mock('../../src/assets/images/logo.png', () => 'source-logo');
jest.mock('../../src/components/follow-source-icon', () => 'SourceGlyph');
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let tree: Renderer.ReactTestRenderer;
type Props = React.ComponentProps<typeof NetImage>;
const open = async (props: Props) => {
  await act(async () => {
    tree = Renderer.create(React.createElement(NetImage, props));
  });
};
const update = async (props: Props) => {
  await act(async () => {
    tree.update(React.createElement(NetImage, props));
  });
};
const native = () => tree.root.findByType('NativeImage' as React.ElementType);
const identity = () => native().props.nativeIdentity as number;
const glyphs = () =>
  tree.root.findAllByType('SourceGlyph' as React.ElementType);
const flat = (styles: unknown): Record<string, unknown> =>
  Array.isArray(styles)
    ? Object.assign({}, ...styles.map(flat))
    : ((styles || {}) as Record<string, unknown>);
const send = async (
  event: Parameters<typeof emitNativeImage>[1],
  id = identity(),
) => {
  let dispatched = false;
  await act(async () => {
    dispatched = emitNativeImage(id, event);
  });
  return dispatched;
};
afterEach(async () => {
  await act(async () => tree?.unmount());
});
beforeEach(() => resetImageBoundary());

test('empty URL renders the original logo and retains dimensions, without network clipping', async () => {
  await open({
    picUrl: '',
    width: 48,
    height: 48,
    borderRadius: 24,
    fit: 'stretch',
  });
  const image = tree.root.findByType('Image' as React.ElementType);
  expect(image.props.source).toBe('source-logo');
  expect(image.props.resizeMode).toBe('contain');
  const box = tree.root.findByType('View' as React.ElementType);
  expect(flat(box.props.style)).toMatchObject({ width: 48, height: 48 });
  expect(flat(image.props.style).borderRadius).toBeUndefined();
  expect(
    tree.root.findAllByType('NativeImage' as React.ElementType),
  ).toHaveLength(0);
});

test('an empty cover also keeps dimensions supplied by the existing style API', async () => {
  await open({ picUrl: '', style: { width: '100%', height: 110 } });
  const image = tree.root.findByType('Image' as React.ElementType);
  expect(
    flat(tree.root.findByType('View' as React.ElementType).props.style),
  ).toMatchObject({ width: '100%', height: 110 });
});

test('blank wide cover scales the complete source logo into its frame without native center clipping', async () => {
  await open({ picUrl: '', width: 183, height: 110 });
  const image = tree.root.findByType('Image' as React.ElementType);
  // Native iOS red: center rendered blue bounds305px wide; unchanged Flutter
  // asset rendered197px at3x. Contain on a capped intrinsic asset box matches
  // source scaleDown for wide and tall frames, while preserving the outer box.
  expect(image.props.resizeMode).toBe('contain');
  expect(
    flat(tree.root.findByType('View' as React.ElementType).props.style),
  ).toMatchObject({ width: 183, height: 110 });
  expect(flat(image.props.style)).toMatchObject({
    width: '100%',
    height: '100%',
    maxWidth: 512,
    maxHeight: 512,
  });
});

test.each([
  [
    { width: 600, height: 600 },
    { width: 600, height: 600 },
  ],
  [{ width: 80 }, { width: 80, aspectRatio: 1 }],
  [{ height: 48 }, { height: 48, aspectRatio: 1 }],
  [{}, { width: 512, height: 512 }],
] as const)(
  'blank intrinsic sizing preserves the source frame and caps only painting: %j',
  async (dimensions, expected) => {
    await open({ picUrl: '', ...dimensions });
    const image = tree.root.findByType('Image' as React.ElementType);
    expect(
      flat(tree.root.findByType('View' as React.ElementType).props.style),
    ).toMatchObject(expected);
    expect(flat(image.props.style)).toMatchObject({
      maxWidth: 512,
      maxHeight: 512,
    });
  },
);

test('loading reserves the image box with only the source24pt gray image icon', async () => {
  await open({
    picUrl: 'https://example.invalid/a.png',
    width: 180,
    height: 110,
    borderRadius: 8,
  });
  expect(glyphs()).toHaveLength(1);
  expect(glyphs()[0].props).toMatchObject({
    name: 'image',
    color: '#9e9e9e',
    size: 24,
  });
  expect(
    tree.root.findAllByType('ActivityIndicator' as React.ElementType),
  ).toHaveLength(0);
  const box = tree.root
    .findAllByType('View' as React.ElementType)
    .find(node => flat(node.props.style).height === 110)!;
  expect(flat(box.props.style)).toMatchObject({
    width: 180,
    height: 110,
    borderRadius: 8,
    overflow: 'hidden',
  });
  for (const node of tree.root.findAllByType('View' as React.ElementType))
    expect(flat(node.props.style).backgroundColor).toBeUndefined();
});

test('failed image stays broken after end notification; a real load start can retry', async () => {
  await open({
    picUrl: 'https://example.invalid/a.png',
    width: 48,
    height: 48,
  });
  await send('onFastImageError');
  await send('onFastImageLoadEnd');
  expect(glyphs()[0].props).toMatchObject({
    name: 'brokenImage',
    color: '#9e9e9e',
    size: 24,
  });
  await send('onFastImageLoadStart');
  expect(glyphs()[0].props.name).toBe('image');
  await send('onFastImageLoad');
  expect(glyphs()).toHaveLength(0);
});

test('success is determined by load, and end alone does not remove the loading icon', async () => {
  await open({
    picUrl: 'https://example.invalid/a.png',
    width: 48,
    height: 48,
  });
  await send('onFastImageLoadEnd');
  expect(glyphs()[0].props.name).toBe('image');
  await send('onFastImageLoad');
  expect(glyphs()).toHaveLength(0);
});

test.each([
  ['cover', 'cover'],
  ['contain', 'contain'],
  ['stretch', 'fill'],
  ['center', 'none'],
] as const)(
  'keeps explicit %s fit at the real FastImage native boundary',
  async (fit, objectFit) => {
    await open({
      picUrl: '//example.invalid/a.png',
      width: 48,
      height: 48,
      fit,
    });
    expect(imagePorts.request).toHaveBeenCalledWith(
      'https://example.invalid/a.png',
    );
    expect(native().props.source.uri).toBe(
      'file://owned-image-cache/https%3A%2F%2Fexample.invalid%2Fa.png',
    );
    expect(native().props.objectFit).toBe(objectFit);
    expect(native().props.resizeMode).toBeUndefined();
    expect(native().props.transitionDuration).toBe(0);
  },
);

test('a loaded image survives blank→same URL without a second request or loading glyph', async () => {
  const a = {
    picUrl: 'https://example.invalid/once.png',
    width: 48,
    height: 48,
  };
  await open(a);
  const first = identity();
  await send('onFastImageLoad');
  await update({ ...a, picUrl: '' });
  await update(a);
  expect(identity()).not.toBe(first);
  expect(glyphs()).toHaveLength(0);
  await send('onFastImageLoadStart');
  expect(glyphs()).toHaveLength(0);
  expect(imagePorts.request).toHaveBeenCalledTimes(1);
});

test('a reused row resets immediately and retires the previous native view and callbacks', async () => {
  const a = { picUrl: 'https://example.invalid/a.png', width: 48, height: 48 };
  await open(a);
  const first = identity(),
    oldCallback = native().props.onFastImageError;
  await send('onFastImageLoad');
  await update({ ...a, picUrl: 'https://example.invalid/b.png' });
  expect(identity()).not.toBe(first);
  expect(glyphs()[0].props.name).toBe('image');
  expect(await send('onFastImageError', first)).toBe(false);
  await send('onFastImageLoad');
  await act(async () => oldCallback({ nativeEvent: {} }));
  expect(glyphs()).toHaveLength(0);
});

test('A→B→A owns a fresh native identity even though the final URL equals the first', async () => {
  const a = { picUrl: 'https://example.invalid/a.png', width: 48, height: 48 };
  await open(a);
  const first = identity();
  await send('onFastImageError');
  await update({ ...a, picUrl: 'https://example.invalid/b.png' });
  const second = identity();
  await update(a);
  expect(identity()).not.toBe(first);
  expect(identity()).not.toBe(second);
  expect(glyphs()[0].props.name).toBe('image');
  expect(await send('onFastImageLoad', first)).toBe(false);
  expect(await send('onFastImageError', second)).toBe(false);
  expect(glyphs()[0].props.name).toBe('image');
});

test('layout/fit and equivalent protocol-relative URL changes keep a loaded request', async () => {
  await open({ picUrl: '//example.invalid/a.png', width: 48, height: 48 });
  const first = identity();
  await send('onFastImageLoad');
  await update({
    picUrl: 'https://example.invalid/a.png',
    width: 80,
    height: 80,
    fit: 'contain',
  });
  expect(identity()).toBe(first);
  expect(native().props.objectFit).toBe('contain');
  expect(glyphs()).toHaveLength(0);
});

test('empty transition and unmount retire native events without reviving old state', async () => {
  const a = { picUrl: 'https://example.invalid/a.png', width: 48, height: 48 };
  await open(a);
  const first = identity();
  await update({ ...a, picUrl: '' });
  expect(await send('onFastImageError', first)).toBe(false);
  await update(a);
  const next = identity();
  expect(next).not.toBe(first);
  await act(async () => tree.unmount());
  expect(await send('onFastImageLoad', next)).toBe(false);
});

test.each([
  [{}, { width: 24, height: 24 }, { width: 1920, height: 1080 }],
  [
    { width: 160 },
    { width: 160, height: 24 },
    { width: 160, aspectRatio: 1920 / 1080 },
  ],
  [
    { height: 90 },
    { width: 24, height: 90 },
    { height: 90, aspectRatio: 1920 / 1080 },
  ],
])(
  'unconstrained axes use Icon24 while loading and decoded proportions after success: %j',
  async (dimensions, loading, loaded) => {
    await open({ picUrl: 'https://example.invalid/a.png', ...dimensions });
    const box = () =>
      flat(tree.root.findAllByType('View' as React.ElementType)[0].props.style);
    expect(box()).toMatchObject(loading);
    await send('onFastImageLoad');
    expect(box()).toMatchObject(loaded);
    if ('width' in dimensions) expect(box().height).toBeUndefined();
    if ('height' in dimensions) expect(box().width).toBeUndefined();
    await send('onFastImageError');
    expect(box()).toMatchObject(loading);
  },
);
