import { mutableVLCSource } from '../../src/services/vlcSource';
import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import PlayerSurface, {
  PlayerSurfaceHandle,
} from '../../src/components/player-surface';

let mockMounts = 0;
const mockSnapshot = jest.fn();
beforeEach(() => {
  mockMounts = 0;
  mockSnapshot.mockClear();
});
jest.mock('react-native', () => ({
  View: 'View',
  StyleSheet: { create: (value: unknown) => value },
}));
jest.mock('react-native-vlc-media-player', () => {
  const React = jest.requireActual('react');
  return {
    VLCPlayer: class extends React.Component {
      componentDidMount() {
        mockMounts++;
      }
      changeVideoAspectRatio() {}
      snapshot(path: string) {
        mockSnapshot(path);
      }
      render() {
        const source = this.props.source;
        source.isNetwork = true;
        source.autoplay = this.props.autoplay;
        source.initOptions = source.initOptions || [];
        // RCTVLCPlayer's native props are frozen by RN development rendering.
        Object.freeze(source.initOptions);
        Object.freeze(source);
        return React.createElement('VLC', this.props);
      }
    },
  };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test('actual surface tolerates native freezing across layout, metadata and mode rerenders without remounting VLC', async () => {
  const source = { uri: 'https://example.test/live.flv', initOptions: [] };
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(PlayerSurface, { source, mode: 0 }),
    );
  });
  await act(async () => {
    tree.root
      .findAllByType('View' as React.ElementType)[0]
      .props.onLayout({ nativeEvent: { layout: { width: 400, height: 225 } } });
  });
  await act(async () => {
    tree.root
      .findByType('VLC' as React.ElementType)
      .props.onLoad({ videoSize: { width: 1920, height: 1080 } });
  });
  await act(async () => {
    tree.update(React.createElement(PlayerSurface, { source, mode: 4 }));
  });
  expect(mockMounts).toBe(1);
  expect(source).not.toHaveProperty('isNetwork');
  await act(async () => {
    tree.unmount();
  });
});

test('VLC rerenders may mutate its own source without changing frozen caller props or option arrays', () => {
  const source = {
    uri: 'https://example.test/live.flv',
    initOptions: ['--http-referrer=https://example.test/'],
  };
  Object.freeze(source.initOptions);
  Object.freeze(source);
  const first = mutableVLCSource(source),
    second = mutableVLCSource(source);
  for (const writable of [first, second]) {
    // Existing VLC render's documented side effects, including repeat.
    Object.assign(writable, { isNetwork: true, autoplay: true });
    writable.initOptions.push('--repeat');
    Object.freeze(writable.initOptions);
    Object.freeze(writable);
  }
  expect(first).not.toBe(second);
  expect(source).not.toHaveProperty('isNetwork');
  expect(source.initOptions).toHaveLength(1);
  expect(second.initOptions).toHaveLength(2);
});

test('surface snapshot handle targets the same VLC instance after scaling changes', async () => {
  const ref = React.createRef<PlayerSurfaceHandle>();
  const source = { uri: 'https://example.test/live.flv' };
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(PlayerSurface, { source, mode: 0, ref }),
    );
  });
  await act(async () => {
    tree.update(React.createElement(PlayerSurface, { source, mode: 4, ref }));
  });
  ref.current?.snapshot('/cache/plugin_live/frame-test.png');
  expect(mockSnapshot).toHaveBeenCalledWith(
    '/cache/plugin_live/frame-test.png',
  );
  expect(mockMounts).toBe(1);
  await act(async () => {
    tree.unmount();
  });
  expect(ref.current).toBeNull();
});
