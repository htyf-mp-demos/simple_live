import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import PageHeader from '../../src/components/PageHeader';
import flutter from '../fixtures/flutter-theme-3.47.1.json';

jest.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  StyleSheet: { create: (value: unknown) => value },
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ canGoBack: () => true, goBack: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 62, left: 0, right: 0, bottom: 34 }),
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  G: 'G',
  Path: 'Path',
}));
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (create: (value: object) => object) => create({}),
  useAppTheme: () => ({
    colors: { surface: '#f7f9ff', appBarText: '#333333' },
  }),
}));
jest.mock('../../src/utils/header', () => ({
  useHeaderLayout: () => ({
    paddingTop: 62,
    paddingLeft: 0,
    paddingRight: 124,
    getRightInsetForRange: () => 124,
  }),
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const flatten = (value: any): any =>
  Array.isArray(value) ? Object.assign({}, ...value.map(flatten)) : value || {};

test('the actual Header back button matches the original measured touch width', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(PageHeader, { title: '外观设置' }),
    );
  });
  const back = tree.root.findByProps({ accessibilityLabel: '返回' });
  expect(flatten(back.props.style).width).toBe(flutter.layout.backWidth);
  await act(async () => tree.unmount());
});

test('a measured short title stays at the source center even with a capsule on the same row', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(PageHeader, { title: '外观设置' }),
    );
  });
  await act(async () => {
    tree.root
      .findAllByType('View' as React.ElementType)[0]
      .props.onLayout({ nativeEvent: { layout: { width: 402 } } });
  });
  await act(async () => {
    tree.root
      .findByType('Text' as React.ElementType)
      .props.onLayout({ nativeEvent: { layout: { width: 64 } } });
  });
  const title = tree.root
    .findAllByType('View' as React.ElementType)
    .find(view => flatten(view.props.style).maxWidth != null)!;
  expect(flatten(title.props.style).left + 32).toBe(
    flutter.layout.titleCenterX,
  );
  expect(flatten(title.props.style).opacity).toBe(1);
  await act(async () => tree.unmount());
});

test('a source leading refresh occupies the leading slot without creating a Back control', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(PageHeader, {
        title: '关注用户',
        showBack: false,
        leftContent: React.createElement('Leading'),
      }),
    );
  });
  const leading = tree.root.findByType('Leading' as React.ElementType);
  expect(flatten(leading.parent!.props.style).width).toBe(
    flutter.layout.backWidth,
  );
  expect(tree.root.findAllByProps({ accessibilityLabel: '返回' })).toHaveLength(
    0,
  );
  await act(async () => tree.unmount());
});
