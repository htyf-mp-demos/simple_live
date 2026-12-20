import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import SourceToastText from '../../src/components/source-toast-text';
import samples from '../fixtures/native-toast-lines.json';
jest.mock('react-native', () => ({
  View: 'View',
  Text: 'Text',
  Platform: { OS: 'ios' },
  StyleSheet: { create: (value: unknown) => value },
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const Text = 'Text' as React.ElementType;
const native = (tree: Renderer.ReactTestRenderer, id: string) =>
  tree.root.findAll(n => n.type === Text && n.props.testID === id);
test('mixed multiline toast paints separate native paragraphs and retains one full accessible message', async () => {
  const sample = samples.find(s => s.lines.length === 8)!;
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(SourceToastText, { message: sample.message }),
    );
  });
  const measure = native(tree, 'source-toast-measure')[0];
  expect(measure.props.style.at(-1).opacity).toBe(1);
  await act(async () =>
    measure.props.onTextLayout({ nativeEvent: { lines: sample.lines } }),
  );
  const lines = native(tree, 'source-toast-line');
  expect(lines).toHaveLength(8);
  expect(lines[7].props.style[1].top).toBe(140);
  expect(
    lines.every(
      line => line.props.numberOfLines === 1 && line.props.accessible === false,
    ),
  ).toBe(true);
  expect(measure.props.style.at(-1).opacity).toBe(0);
  expect(
    tree.root.findAll(
      n =>
        n.props.accessible === true &&
        n.props.accessibilityLabel === sample.message,
    ).length,
  ).toBeGreaterThan(0);
  await act(async () => {
    tree.update(React.createElement(SourceToastText, { message: '新提示' }));
  });
  expect(native(tree, 'source-toast-line')).toHaveLength(0);
  expect(
    native(tree, 'source-toast-measure')[0].props.style.at(-1).opacity,
  ).toBe(1);
  await act(async () => tree.unmount());
});
