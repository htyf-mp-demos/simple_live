import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  AppState,
  Easing,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import ReorderRow, { TagRowContents, tagRowStyles } from './tag-reorder-row';
import { useAppTheme } from '../../app/theme';
import { FollowUserTag } from '../../models/FollowUser';
import {
  TAG_REORDER_ANIMATION,
  TAG_ROW_HEIGHT,
  TagReorderSession,
} from './tag-reorder';

interface Props {
  tags: FollowUserTag[];
  enabled: boolean;
  hidden: boolean;
  onRename: (tag: FollowUserTag) => void;
  onDelete: (tag: FollowUserTag) => void;
  onMove: (
    id: string,
    index: number,
    expectedIds: readonly string[],
  ) => Promise<void>;
  children: (list: React.ReactNode) => React.ReactNode;
}
interface Metrics {
  rootX: number;
  rootY: number;
  left: number;
  top: number;
  width: number;
  height: number;
}
interface ActiveDrag {
  model: TagReorderSession;
  tag: FollowUserTag;
  pointerY: number;
  metrics: Metrics;
  committing: boolean;
}
const gapCurve = Easing.bezier(0.42, 0, 0.58, 1);

/** Native recognizers live in the manager's actual portal. A page-level root
 * cannot own gestures mounted by ScopedOverlayProvider beside that page. */
export default function TagReorderSurface(props: Props) {
  const { colors } = useAppTheme();
  const [drag, setDrag] = useState<ActiveDrag>();
  const live = useRef(true),
    current = useRef(props),
    active = useRef<ActiveDrag | undefined>(undefined);
  const appState = useRef(AppState.currentState ?? 'active');
  current.current = props;
  const root = useRef<React.ComponentRef<typeof View>>(null),
    viewport = useRef<React.ComponentRef<typeof View>>(null),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const metrics = useRef<Metrics | undefined>(undefined),
    measurement = useRef(0),
    offset = useRef(0);
  const heights = useRef(new Map<string, number>());
  const frame = useRef<number | undefined>(undefined),
    lastFrame = useRef<number | undefined>(undefined);
  const proxyY = useRef(new Animated.Value(0)).current;
  const elevation = useRef(new Animated.Value(0)).current;
  const dropAnimation = useRef<Animated.CompositeAnimation | undefined>(
    undefined,
  );
  const scrollGesture = useMemo(
    () => Gesture.Native().disallowInterruption(false),
    [],
  );
  const ids = props.tags.map(tag => tag.id),
    orderKey = JSON.stringify(ids);

  const stopScroll = () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    lastFrame.current = undefined;
  };
  const clear = () => {
    stopScroll();
    active.current?.model.cancel();
    active.current = undefined;
    dropAnimation.current?.stop();
    dropAnimation.current = undefined;
    proxyY.stopAnimation();
    elevation.stopAnimation();
    if (live.current) setDrag(undefined);
  };
  const actions = useRef({ clear });
  actions.current = { clear };
  useEffect(() => {
    live.current = true;
    const subscription = AppState.addEventListener('change', state => {
      appState.current = state;
      if (state !== 'active') actions.current.clear();
    });
    return () => {
      live.current = false;
      ++measurement.current;
      actions.current.clear();
      subscription.remove();
    };
  }, []);
  useLayoutEffect(() => {
    const session = active.current;
    if (
      session &&
      !session.committing &&
      (!props.enabled || !session.model.matches(ids))
    )
      clear();
  }, [props.enabled, orderKey]);

  const measure = () => {
    const revision = ++measurement.current;
    root.current?.measureInWindow((rootX, rootY) => {
      viewport.current?.measureInWindow((left, top, width, height) => {
        if (!live.current || revision !== measurement.current) return;
        const next = { rootX, rootY, left, top, width, height };
        if (
          !Object.values(next).every(Number.isFinite) ||
          height <= 0 ||
          width <= 0
        )
          return;
        const previous = metrics.current;
        if (
          previous &&
          Object.keys(next).some(
            key =>
              next[key as keyof Metrics] !== previous[key as keyof Metrics],
          )
        )
          clear();
        metrics.current = next;
      });
    });
  };
  const move = (
    id: string,
    pointerY: number,
    scrollOffset = offset.current,
  ) => {
    const session = active.current;
    if (
      !live.current ||
      !session ||
      session.model.id !== id ||
      session.model.snapshot.phase !== 'dragging'
    )
      return;
    if (!session.model.matches(current.current.tags.map(tag => tag.id))) {
      clear();
      return;
    }
    const before = session.model.snapshot.targetIndex;
    session.pointerY = pointerY;
    session.model.move(pointerY, scrollOffset);
    proxyY.setValue(session.model.snapshot.proxyTop - session.metrics.rootY);
    if (before !== session.model.snapshot.targetIndex) setDrag({ ...session });
  };
  const tick = (time: number) => {
    frame.current = undefined;
    const session = active.current;
    if (!session || session.model.snapshot.phase !== 'dragging') return;
    const elapsed =
      lastFrame.current === undefined ? 0 : time - lastFrame.current;
    lastFrame.current = time;
    const next = session.model.scrollStep(elapsed);
    if (next !== undefined) {
      // During a drag, only these bounded commands own scrolling. Queued native
      // onScroll events must not rewind the requested offset.
      offset.current = next;
      scroll.current?.scrollTo({ y: next, animated: false });
      move(session.tag.id, session.pointerY, next);
    }
    if (
      active.current === session &&
      session.model.snapshot.phase === 'dragging'
    )
      frame.current = requestAnimationFrame(tick);
  };
  const begin = (id: string, downY: number, pointerY: number) => {
    const m = metrics.current,
      latest = current.current;
    const tag = latest.tags.find(item => item.id === id);
    if (
      !live.current ||
      appState.current !== 'active' ||
      !latest.enabled ||
      active.current ||
      !m ||
      !tag
    )
      return;
    const model = TagReorderSession.begin(
      latest.tags.map(item => item.id),
      id,
      {
        viewportTop: m.top,
        viewportHeight: m.height,
        scrollOffset: offset.current,
        pointerY: downY,
        rowHeights: latest.tags.map(
          item => heights.current.get(item.id) ?? TAG_ROW_HEIGHT,
        ),
      },
    );
    if (!model) return;
    if (pointerY !== downY) model.move(pointerY, offset.current);
    const session = {
      model,
      tag: { ...tag },
      pointerY,
      metrics: { ...m },
      committing: false,
    };
    active.current = session;
    proxyY.setValue(model.snapshot.proxyTop - m.rootY);
    elevation.setValue(0);
    setDrag(session);
    Animated.timing(elevation, {
      toValue: 6,
      duration: TAG_REORDER_ANIMATION,
      easing: gapCurve,
      useNativeDriver: true,
    }).start();
    frame.current = requestAnimationFrame(tick);
  };
  const release = (id: string) => {
    const session = active.current;
    if (
      !session ||
      session.tag.id !== id ||
      session.model.snapshot.phase !== 'dragging'
    )
      return;
    // Source Drag.end has no new position. Only native pointer updates move
    // the row; terminal recognizer coordinates may already be reset on UP.
    session.model.release();
    stopScroll();
    const toValue =
      session.metrics.top -
      session.metrics.rootY +
      session.model.snapshot.dropContentTop -
      offset.current;
    Animated.timing(elevation, {
      toValue: 0,
      duration: TAG_REORDER_ANIMATION,
      easing: gapCurve,
      useNativeDriver: true,
    }).start();
    dropAnimation.current = Animated.timing(proxyY, {
      toValue,
      duration: TAG_REORDER_ANIMATION,
      // Flutter lerps(drop, origin, easeOut(reverseValue)).
      easing: Easing.bezier(0.42, 0, 1, 1),
      useNativeDriver: true,
    });
    dropAnimation.current.start(({ finished }) => {
      if (!finished || !live.current || active.current !== session) return;
      const commit = session.model.complete(
        current.current.tags.map(tag => tag.id),
      );
      if (!commit) {
        clear();
        return;
      }
      session.committing = true;
      // Manager owns save errors. Keep the preview until its atomic write has
      // completed, then show the current saved list on either result.
      const done = () => {
        if (live.current && active.current === session) clear();
      };
      Promise.resolve()
        .then(() =>
          current.current.onMove(commit.id, commit.index, commit.expectedIds),
        )
        .then(done, done);
    });
  };
  const cancel = (id: string) => {
    if (
      active.current?.tag.id === id &&
      active.current.model.snapshot.phase === 'dragging'
    )
      clear();
  };
  const callbacks = useRef({ begin, move, release, cancel });
  callbacks.current = { begin, move, release, cancel };
  const matches = drag?.model.matches(ids);
  const list = (
    <View
      testID="tag-reorder-viewport"
      ref={viewport}
      onLayout={measure}
      style={styles.viewport}
    >
      <GestureDetector gesture={scrollGesture}>
        <ScrollView
          testID="tag-reorder-list"
          ref={scroll}
          scrollEnabled={!drag}
          scrollEventThrottle={16}
          onScroll={event => {
            if (!active.current)
              offset.current = event.nativeEvent.contentOffset.y;
          }}
        >
          {props.tags.map((tag, index) => (
            <ReorderRow
              key={tag.id}
              tag={tag}
              index={index}
              count={props.tags.length}
              enabled={props.enabled && !drag}
              dragging={drag?.tag.id === tag.id}
              hasSession={!!drag}
              offset={matches ? drag!.model.offsetFor(tag.id) : 0}
              scrollGesture={scrollGesture}
              onBegin={(downY, y) => callbacks.current.begin(tag.id, downY, y)}
              onMove={y => callbacks.current.move(tag.id, y)}
              onRelease={() => callbacks.current.release(tag.id)}
              onCancel={() => callbacks.current.cancel(tag.id)}
              onHeight={height => {
                if (
                  !Number.isFinite(height) ||
                  height < TAG_ROW_HEIGHT ||
                  heights.current.get(tag.id) === height
                )
                  return;
                heights.current.set(tag.id, height);
                if (active.current && !active.current.committing) clear();
              }}
              onRename={() => {
                const latest = current.current;
                const found = latest.tags.find(item => item.id === tag.id);
                if (
                  appState.current === 'active' &&
                  latest.enabled &&
                  !active.current &&
                  found
                )
                  latest.onRename(found);
              }}
              onDelete={() => {
                const latest = current.current;
                const found = latest.tags.find(item => item.id === tag.id);
                if (latest.enabled && !active.current && found)
                  latest.onDelete(found);
              }}
              onAccessibleMove={target => {
                const latest = current.current;
                if (latest.enabled && !active.current)
                  void latest.onMove(
                    tag.id,
                    target,
                    latest.tags.map(item => item.id),
                  );
              }}
            />
          ))}
        </ScrollView>
      </GestureDetector>
    </View>
  );
  return (
    <GestureHandlerRootView style={styles.root}>
      <View
        testID="tag-reorder-root"
        ref={root}
        onLayout={measure}
        style={styles.root}
        accessibilityElementsHidden={props.hidden}
        importantForAccessibility={
          props.hidden ? 'no-hide-descendants' : 'auto'
        }
      >
        {props.children(list)}
        {!!drag && (
          <Animated.View
            testID="tag-reorder-proxy"
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.proxy,
              {
                left: drag.metrics.left - drag.metrics.rootX,
                width: drag.metrics.width,
                backgroundColor: colors.background,
                transform: [{ translateY: proxyY }],
                // The two shadow properties are supported by the native
                // driver. Keep this shared props graph native across drags.
                shadowOpacity: elevation.interpolate({
                  inputRange: [0, 6],
                  outputRange: [0, 0.2],
                }),
                shadowRadius: elevation.interpolate({
                  inputRange: [0, 6],
                  outputRange: [0, 5],
                }),
              },
            ]}
          >
            <View
              style={[
                tagRowStyles.row,
                { height: drag.model.snapshot.proxyHeight },
              ]}
            >
              <TagRowContents tag={drag.tag} />
            </View>
          </Animated.View>
        )}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  viewport: { flex: 1 },
  proxy: {
    position: 'absolute',
    top: 0,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
  },
});
