import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  GestureResponderEvent,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Rect } from 'react-native-svg';
import {
  InkLayer,
  SourceInkTimeline,
  sourceInkColors,
} from './source-ink-timeline';
import { SourceInkGesture } from './source-ink-gesture';

/** Shared native paint boundary; circles are clipped individually, while the
 * highlights paint rounded rects. This layer precedes all opaque child paint.
 */
export function SourceInkPaint({
  width,
  height,
  layers,
}: {
  width: number;
  height: number;
  layers: InkLayer[];
}) {
  const identity = useId().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (width <= 0 || height <= 0 || layers.length === 0) return null;
  return (
    <Svg
      pointerEvents="none"
      accessible={false}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        {layers
          .filter(layer => layer.type === 'ripple')
          .map(layer => (
            <ClipPath key={layer.id} id={`${identity}_${layer.id}`}>
              <Rect
                width={width}
                height={height}
                rx={layer.type === 'ripple' ? layer.clipRadius : 0}
                ry={layer.type === 'ripple' ? layer.clipRadius : 0}
              />
            </ClipPath>
          ))}
      </Defs>
      {layers.map(layer => {
        const fill = `#${(layer.argb & 0xffffff).toString(16).padStart(6, '0')}`;
        return layer.type === 'highlight' ? (
          <Rect
            key={layer.id}
            x={0}
            y={0}
            width={width}
            height={height}
            rx={layer.radius}
            ry={layer.radius}
            fill={fill}
            fillOpacity={layer.alpha / 255}
          />
        ) : (
          <G key={layer.id} clipPath={`url(#${identity}_${layer.id})`}>
            <Circle
              cx={layer.center[0]}
              cy={layer.center[1]}
              r={layer.radius}
              fill={fill}
              fillOpacity={layer.alpha / 255}
            />
          </G>
        );
      })}
    </Svg>
  );
}

interface SourceInkWellProps {
  children: React.ReactNode;
  width: number;
  height: number;
  radius: number;
  dark: boolean;
  onActivate(): void;
  style: ViewStyle | ViewStyle[];
  accessibilityLabel?: string;
}
const now = () => performance.now();

/** iOS responder boundary for the source tap recognizer. Child paint cannot
 * become a touch coordinate origin or consume gestures; the original card
 * contains no nested controls. Native ScrollView may terminate this responder.
 */
export default function SourceInkWell(props: SourceInkWellProps) {
  const { width, height, radius, dark, children, style, accessibilityLabel } =
    props;
  const latest = useRef(props);
  latest.current = props;
  const alive = useRef(true),
    raf = useRef<number | undefined>(undefined);
  const primary = useRef<
    GestureResponderEvent['nativeEvent']['identifier'] | undefined
  >(undefined);
  const [, repaint] = useState(0);
  const timeline = useRef<SourceInkTimeline | null>(null);
  if (!timeline.current)
    timeline.current = new SourceInkTimeline(
      width,
      height,
      radius,
      sourceInkColors(dark),
    );
  timeline.current.configure(width, height, radius, sourceInkColors(dark));
  const update = useRef<() => void>(() => {});
  update.current = () => {
    if (!alive.current) return;
    repaint(value => value + 1);
    if (
      timeline.current!.snapshot(now()).animating &&
      raf.current === undefined
    )
      raf.current = requestAnimationFrame(() => {
        raf.current = undefined;
        update.current();
      });
  };
  const gesture = useRef<SourceInkGesture | null>(null);
  useLayoutEffect(() => {
    alive.current = true;
    gesture.current = new SourceInkGesture(timeline.current!, {
      now,
      after: (milliseconds, work) => setTimeout(work, milliseconds),
      cancel: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
      changed: () => update.current(),
      activate: () => latest.current.onActivate(),
      center: () => [latest.current.width / 2, latest.current.height / 2],
    });
    return () => {
      alive.current = false;
      gesture.current?.dispose();
      gesture.current = null;
      primary.current = undefined;
      if (raf.current !== undefined) cancelAnimationFrame(raf.current);
      raf.current = undefined;
    };
  }, []);
  const point = (event: GestureResponderEvent): [number, number] => {
    const touch = event.nativeEvent;
    return [touch.locationX, touch.locationY];
  };
  const isPrimary = (event: GestureResponderEvent) =>
    primary.current === undefined ||
    event.nativeEvent.identifier === primary.current;
  const release = (event: GestureResponderEvent) => {
    if (!isPrimary(event)) return;
    primary.current = undefined;
    gesture.current?.up();
  };
  return (
    <View
      style={style}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onStartShouldSetResponder={() => true}
      onResponderGrant={event => {
        primary.current = event.nativeEvent.identifier;
        gesture.current?.down(point(event));
      }}
      onResponderMove={event => {
        if (isPrimary(event)) gesture.current?.move(point(event));
      }}
      onResponderEnd={release}
      onResponderRelease={release}
      onResponderTerminationRequest={() => true}
      onResponderTerminate={() => {
        primary.current = undefined;
        gesture.current?.terminate();
      }}
      onFocus={() => gesture.current?.focus(true)}
      onBlur={() => gesture.current?.focus(false)}
      onPointerEnter={event => {
        if (['mouse', 'pen'].includes(event.nativeEvent.pointerType))
          gesture.current?.hover(true);
      }}
      onPointerLeave={event => {
        if (['mouse', 'pen'].includes(event.nativeEvent.pointerType))
          gesture.current?.hover(false);
      }}
      onAccessibilityTap={() => gesture.current?.accessibilityActivate()}
    >
      <SourceInkPaint
        width={width}
        height={height}
        layers={timeline.current.snapshot(now()).layers}
      />
      <View pointerEvents="none">{children}</View>
    </View>
  );
}
