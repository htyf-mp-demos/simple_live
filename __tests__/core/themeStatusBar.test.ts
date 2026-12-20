import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { StatusBar } from 'react-native';
import ThemeStatusBar from '../../src/components/theme-status-bar';

jest.mock('react-native', () => {
  const StatusBar = Object.assign(() => null, {
    pushStackEntry: jest.fn((entry: unknown) => entry),
    popStackEntry: jest.fn(),
  });
  return { StatusBar };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test('delayed entries are cancelled on early unmount and released on replacement/unmount', async () => {
  jest.useFakeTimers();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(ThemeStatusBar, { dark: false }),
    );
  });
  await act(async () => {
    tree.unmount();
  });
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  expect(StatusBar.pushStackEntry).not.toHaveBeenCalled();
  await act(async () => {
    tree = Renderer.create(
      React.createElement(ThemeStatusBar, { dark: false }),
    );
  });
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  expect(StatusBar.pushStackEntry).toHaveBeenLastCalledWith({
    barStyle: 'dark-content',
  });
  await act(async () => {
    tree.update(React.createElement(ThemeStatusBar, { dark: true }));
  });
  expect(StatusBar.popStackEntry).toHaveBeenCalledTimes(1);
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  expect(StatusBar.pushStackEntry).toHaveBeenLastCalledWith({
    barStyle: 'light-content',
  });
  await act(async () => {
    tree.unmount();
  });
  expect(StatusBar.popStackEntry).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
