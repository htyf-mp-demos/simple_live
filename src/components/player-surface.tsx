import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { VLCPlayer, VLCPlayerProps } from 'react-native-vlc-media-player';
import { mutableVLCSource } from '../services/vlcSource';
import {
  getPlayerLayout,
  getVideoTransform,
  PlayerScaleMode,
} from '../services/playerLayout';

export interface PlayerSurfaceHandle {
  snapshot: (path: string) => void;
}

/** 缩放只更新同一 VLC 实例的几何和比例，不改播放地址或 key。 */
const PlayerSurface = forwardRef<
  PlayerSurfaceHandle,
  VLCPlayerProps & { mode: PlayerScaleMode }
>(function PlayerSurface({ mode, style, onLoad, ...props }, ref) {
  const player = useRef<VLCPlayer>(null);
  useImperativeHandle(
    ref,
    () => ({
      snapshot: path => {
        if (!player.current) throw new Error('播放器尚未就绪');
        player.current.snapshot(path);
      },
    }),
    [],
  );
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [video, setVideo] = useState({ width: 0, height: 0 });
  const frame = getPlayerLayout(
    mode,
    viewport.width,
    viewport.height,
    video.width,
    video.height,
  );
  const render = getVideoTransform(
    frame.width,
    frame.height,
    video.width,
    video.height,
  );
  return (
    <View
      style={[styles.viewport, style]}
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setViewport(previous =>
          previous.width === width && previous.height === height
            ? previous
            : { width, height },
        );
      }}
    >
      <View
        style={{
          width: render.width || '100%',
          height: render.height || '100%',
          transform: [{ scaleX: render.scaleX }, { scaleY: render.scaleY }],
        }}
      >
        <VLCPlayer
          {...props}
          ref={player}
          source={mutableVLCSource(props.source)}
          style={{ width: '100%', height: '100%' }}
          onLoad={event => {
            const size = event.videoSize;
            if (size?.width > 0 && size?.height > 0) {
              setVideo(previous =>
                previous.width === size.width && previous.height === size.height
                  ? previous
                  : size,
              );
            }
            onLoad?.(event);
          }}
        />
      </View>
    </View>
  );
});
PlayerSurface.displayName = 'PlayerSurface';
export default PlayerSurface;
const styles = StyleSheet.create({
  viewport: {
    backgroundColor: '#000',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
