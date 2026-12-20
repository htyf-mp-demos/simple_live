import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import {
  ScopedOverlay,
  ScopedOverlayProvider,
} from '../../src/components/scoped-overlay';

jest.mock('react-native', () => ({
  View: 'View',
  StyleSheet: {
    create: (value: unknown) => value,
    absoluteFillObject: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },
  },
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const View = 'View' as React.ElementType;
function Harness({ page = true, label = '声明', other = false }) {
  return React.createElement(ScopedOverlayProvider, {
    children: [
      React.createElement(
        View,
        { key: 'page', testID: 'tab-page', style: { height: 784 } },
        page &&
          React.createElement(
            ScopedOverlay,
            null,
            React.createElement(View, {
              testID: 'dialog',
              accessibilityLabel: label,
            }),
          ),
      ),
      React.createElement(View, { key: 'tabs', testID: 'tab-bar' }),
      other &&
        React.createElement(
          ScopedOverlay,
          {
            key: 'other',
            children: React.createElement(View, { testID: 'other-dialog' }),
          },
        ),
    ],
  });
}

test('a tab page overlay renders above navigation in the current miniapp root and updates without duplication', async () => {
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(React.createElement(Harness));
  });
  const page = tree.root.findByProps({ testID: 'tab-page' });
  const host = tree.root.findByProps({ testID: 'miniapp-overlay-host' });
  expect(page.findAllByProps({ testID: 'dialog' })).toHaveLength(0);
  expect(host.findByProps({ testID: 'dialog' }).props.accessibilityLabel).toBe(
    '声明',
  );
  expect(host.props.style).toMatchObject({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  });
  await act(async () => {
    tree.update(React.createElement(Harness, { label: '更新', other: true }));
  });
  expect(host.findAllByProps({ testID: 'dialog' })).toHaveLength(1);
  expect(host.findByProps({ testID: 'dialog' }).props.accessibilityLabel).toBe(
    '更新',
  );
  expect(host.findAllByProps({ testID: 'other-dialog' })).toHaveLength(1);
  await act(async () => {
    tree.update(React.createElement(Harness, { page: false, other: true }));
  });
  expect(host.findAllByProps({ testID: 'dialog' })).toHaveLength(0);
  expect(host.findAllByProps({ testID: 'other-dialog' })).toHaveLength(1);
  await act(async () => {
    tree.unmount();
  });
});

test('separate miniapp roots cannot see each other overlays', async () => {
  let first!: Renderer.ReactTestRenderer, second!: Renderer.ReactTestRenderer;
  await act(async () => {
    first = Renderer.create(React.createElement(Harness));
    second = Renderer.create(React.createElement(Harness, { page: false }));
  });
  expect(first.root.findAllByProps({ testID: 'dialog' })).toHaveLength(1);
  expect(second.root.findAllByProps({ testID: 'dialog' })).toHaveLength(0);
  await act(async () => {
    first.unmount();
    second.unmount();
  });
});
