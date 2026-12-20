import React, { useLayoutEffect, useRef, useState } from 'react';
import { View, Image, StyleSheet, ImageStyle } from 'react-native';
import FastImage from 'react-native-fast-image';
import FollowSourceIcon from './follow-source-icon';
import { sourceImageCache } from '../services/imageCacheNative';
import type { DecodedImage } from '../services/SourceImageCache';

interface NetImageProps {
  picUrl: string;
  width?: number;
  height?: number;
  fit?: 'cover' | 'contain' | 'stretch' | 'center';
  borderRadius?: number;
  style?: ImageStyle;
}

type ImageState = {
  phase: 'loading' | 'loaded' | 'failed';
  size?: { width: number; height: number };
  image?: DecodedImage;
};

/** One normalized URL owns one native image and its load state. A recycled row
 * must replace the native view too: Fabric dispatches through current props,
 * so an old event cannot be identified by a JS callback's captured URL alone.
 */
function RequestedImage({
  picUrl,
  width,
  height,
  fit = 'cover',
  borderRadius = 0,
  style,
}: NetImageProps) {
  const [state, setState] = useState<ImageState>(() => {
    const image = sourceImageCache.peek(picUrl);
    return image
      ? { phase: 'loaded', size: image, image }
      : { phase: 'loading' };
  });
  const alive = useRef(true);
  const leaseRef = useRef<ReturnType<typeof sourceImageCache.acquire> | null>(
    null,
  );
  useLayoutEffect(() => {
    alive.current = true;
    const lease = sourceImageCache.acquire(picUrl);
    leaseRef.current = lease;
    void lease.result.then(
      image => {
        if (alive.current)
          setState(previous => ({ ...previous, size: image, image }));
      },
      () => {
        if (alive.current) setState({ phase: 'failed' });
      },
    );
    return () => {
      alive.current = false;
      lease.release();
      leaseRef.current = null;
    };
  }, [picUrl]);

  const boxStyle = { width, height, borderRadius, ...style };
  const widthMissing = boxStyle.width == null;
  const heightMissing = boxStyle.height == null;
  if (state.phase === 'loaded' && state.size) {
    // ExtendedImage's unconstrained axes use the decoded image's natural size.
    // A single fixed axis keeps its aspect ratio. Loading/failed use Icon24.
    if (widthMissing && heightMissing) {
      boxStyle.width = state.size.width;
      boxStyle.height = state.size.height;
    } else if (widthMissing || heightMissing) {
      boxStyle.aspectRatio = state.size.width / state.size.height;
    }
  } else {
    if (widthMissing) boxStyle.width = 24;
    if (heightMissing) boxStyle.height = 24;
  }

  return (
    <View style={[styles.container, boxStyle]}>
      {state.image && (
        <FastImage
          source={{ uri: state.image.uri, priority: FastImage.priority.normal }}
          style={[
            StyleSheet.absoluteFill,
            { opacity: state.phase === 'loaded' ? 1 : 0 },
          ]}
          // FastImage 10 removed resizeMode; keep the existing four fit modes.
          objectFit={
            fit === 'stretch' ? 'fill' : fit === 'center' ? 'none' : fit
          }
          transition={false}
          accessible={false}
          onLoadStart={() => {
            if (alive.current)
              setState(previous =>
                previous.phase === 'loaded'
                  ? previous
                  : { ...previous, phase: 'loading' },
              );
          }}
          onLoad={event => {
            if (!alive.current) return;
            const { width: naturalWidth, height: naturalHeight } =
              event.nativeEvent;
            const size =
              Number.isFinite(naturalWidth) &&
              naturalWidth > 0 &&
              Number.isFinite(naturalHeight) &&
              naturalHeight > 0
                ? { width: naturalWidth, height: naturalHeight }
                : undefined;
            setState(previous => ({
              ...previous,
              phase: 'loaded',
              size: size ?? previous.size,
            }));
          }}
          onError={() => {
            if (alive.current) {
              leaseRef.current?.invalidate();
              setState(previous => ({ ...previous, phase: 'failed' }));
            }
          }}
        />
      )}
      {state.phase !== 'loaded' && (
        <FollowSourceIcon
          name={state.phase === 'failed' ? 'brokenImage' : 'image'}
          color="#9e9e9e"
          size={24}
        />
      )}
    </View>
  );
}

// The unchanged source logo is512×512 with AssetImage scale1. Flutter's
// default BoxFit.scaleDown keeps its whole bitmap within the requested box
// and never enlarges it. RN iOS `center` clips wide rectangles in the actual
// host, so use contain inside an intrinsic-size cap; keep the outer layout.
function BlankImage({ width, height, style }: NetImageProps) {
  const boxStyle = { width, height, ...style };
  if (boxStyle.width == null && boxStyle.height == null) {
    boxStyle.width = 512;
    boxStyle.height = 512;
  } else if (boxStyle.width == null || boxStyle.height == null) {
    boxStyle.aspectRatio ??= 1;
  }
  return (
    <View style={[styles.blank, boxStyle]}>
      <Image
        source={require('../assets/images/logo.png')}
        resizeMode="contain"
        style={styles.logo}
      />
    </View>
  );
}

/** Original shared NetImage contract: blank→logo; loading/failed→Material24
 * on a transparent sized box; // URLs→https. Dimensions are logical points.
 * Empty URLs intentionally bypass network fit/radius, like Image.asset in the
 * source; caller style still supplies the target's existing cover dimensions.
 */
const NetImage: React.FC<NetImageProps> = props => {
  if (!props.picUrl) return <BlankImage {...props} />;
  const picUrl = props.picUrl.startsWith('//')
    ? `https:${props.picUrl}`
    : props.picUrl;
  return <RequestedImage key={picUrl} {...props} picUrl={picUrl} />;
};

const styles = StyleSheet.create({
  blank: { justifyContent: 'center', alignItems: 'center' },
  logo: { width: '100%', height: '100%', maxWidth: 512, maxHeight: 512 },
  container: {
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default NetImage;
