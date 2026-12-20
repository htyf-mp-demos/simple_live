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
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import {
  SourceReorderSession,
  SOURCE_REORDER_ANIMATION,
} from './source-reorder';
import { useDelayedReorderGesture } from './use-delayed-reorder-gesture';

export interface SortItem {
  id: string;
  label: string;
  leading: React.ReactNode;
}
export interface SortSection {
  id: string;
  items: readonly SortItem[];
  onMove: (
    id: string,
    index: number,
    expected: readonly string[],
  ) => Promise<void>;
}
interface Metrics {
  rootX: number;
  rootY: number;
  left: number;
  top: number;
  width: number;
  height: number;
}
interface Session {
  sectionId: string;
  item: SortItem;
  model: SourceReorderSession;
  metrics: Metrics;
  committing: boolean;
}
const curve = Easing.bezier(0.42, 0, 0.58, 1);
interface Props {
  sections: readonly SortSection[];
  enabled: boolean;
  rowHeight: number;
  rowStyle: ViewStyle;
  cardStyle: ViewStyle;
  cardOutline: ViewStyle;
  proxyColor: string;
  renderItem: (item: SortItem) => React.ReactNode;
  onError: (error: unknown) => void;
  children: (
    lists: Record<string, React.ReactNode>,
    scroll: ReturnType<typeof Gesture.Native>,
    dragging: boolean,
    measure: () => void,
  ) => React.ReactNode;
}

/** Source shrink-wrapped NeverScrollable lists share the outer page scroll.
 * One page-root proxy can leave either card; neither list starts edge scrolling.
 * Insertion rules and delayed native recognizers are shared with tag management.
 */
export default function FixedReorderGroup(props: Props) {
  const current = useRef(props);
  current.current = props;
  const live = useRef(true),
    appState = useRef(AppState.currentState ?? 'active');
  const root = useRef<React.ComponentRef<typeof View>>(null),
    lists = useRef(new Map<string, React.ComponentRef<typeof View>>());
  const metrics = useRef(new Map<string, Metrics>()),
    revisions = useRef(new Map<string, number>());
  const active = useRef<Session | undefined>(undefined);
  const [drag, setDrag] = useState<Session>();
  const position = useRef(new Animated.Value(0)).current;
  // shadowOpacity/shadowRadius use the native driver. All animated
  // values in this proxy share a props graph and must keep the same driver;
  // native promotion survives after a drop/unmount and into the next drag.
  const elevation = useRef(new Animated.Value(0)).current;
  const drop = useRef<Animated.CompositeAnimation | undefined>(undefined);
  const scroll = useMemo(
    () => Gesture.Native().disallowInterruption(false),
    [],
  );
  const clear = () => {
    active.current?.model.cancel();
    active.current = undefined;
    drop.current?.stop();
    drop.current = undefined;
    position.stopAnimation();
    elevation.stopAnimation();
    if (live.current) setDrag(undefined);
  };
  const clearRef = useRef(clear);
  clearRef.current = clear;
  useEffect(() => {
    live.current = true;
    const subscription = AppState.addEventListener('change', state => {
      appState.current = state;
      if (state !== 'active') clearRef.current();
    });
    return () => {
      live.current = false;
      clearRef.current();
      subscription.remove();
    };
  }, []);
  const orderKey = JSON.stringify(
    props.sections.map(s => [s.id, s.items.map(i => i.id)]),
  );
  useLayoutEffect(() => {
    const session = active.current;
    const section = props.sections.find(s => s.id === session?.sectionId);
    if (
      session &&
      !session.committing &&
      (!props.enabled ||
        !section ||
        !session.model.matches(section.items.map(i => i.id)))
    )
      clear();
  }, [props.enabled, orderKey]);

  const measure = () => {
    for (const section of current.current.sections) {
      const id = section.id,
        revision = (revisions.current.get(id) ?? 0) + 1;
      revisions.current.set(id, revision);
      root.current?.measureInWindow((rootX, rootY) => {
        lists.current.get(id)?.measureInWindow((left, top, width, height) => {
          if (!live.current || revisions.current.get(id) !== revision) return;
          const next = { rootX, rootY, left, top, width, height };
          if (
            !Object.values(next).every(Number.isFinite) ||
            width <= 0 ||
            height <= 0
          )
            return;
          const previous = metrics.current.get(id);
          if (
            active.current?.sectionId === id &&
            previous &&
            Object.keys(next).some(
              k => next[k as keyof Metrics] !== previous[k as keyof Metrics],
            )
          )
            clear();
          metrics.current.set(id, next);
        });
      });
    }
  };
  const begin = (sectionId: string, id: string, downY: number, y: number) => {
    const latest = current.current,
      section = latest.sections.find(s => s.id === sectionId);
    const m = metrics.current.get(sectionId),
      item = section?.items.find(i => i.id === id);
    if (
      !live.current ||
      appState.current !== 'active' ||
      !latest.enabled ||
      active.current ||
      !section ||
      !m ||
      !item
    )
      return;
    const model = SourceReorderSession.begin(
      section.items.map(i => i.id),
      id,
      {
        viewportTop: m.top,
        viewportHeight: m.height,
        scrollOffset: 0,
        pointerY: downY,
        rowHeights: section.items.map(() => latest.rowHeight),
      },
    );
    if (!model) return;
    model.move(y, 0);
    const session = {
      sectionId,
      item,
      model,
      metrics: { ...m },
      committing: false,
    };
    active.current = session;
    setDrag(session);
    position.setValue(model.snapshot.proxyTop - m.rootY);
    elevation.setValue(0);
    Animated.timing(elevation, {
      toValue: 6,
      duration: SOURCE_REORDER_ANIMATION,
      easing: curve,
      useNativeDriver: true,
    }).start();
  };
  const move = (sectionId: string, id: string, y: number) => {
    const session = active.current;
    if (
      !session ||
      session.sectionId !== sectionId ||
      session.item.id !== id ||
      session.model.snapshot.phase !== 'dragging'
    )
      return;
    const before = session.model.snapshot.targetIndex;
    session.model.move(y, 0);
    position.setValue(session.model.snapshot.proxyTop - session.metrics.rootY);
    if (before !== session.model.snapshot.targetIndex) setDrag({ ...session });
  };
  const release = (sectionId: string, id: string) => {
    const session = active.current;
    if (
      !session ||
      session.sectionId !== sectionId ||
      session.item.id !== id ||
      session.model.snapshot.phase !== 'dragging'
    )
      return;
    session.model.release();
    Animated.timing(elevation, {
      toValue: 0,
      duration: SOURCE_REORDER_ANIMATION,
      easing: curve,
      useNativeDriver: true,
    }).start();
    drop.current = Animated.timing(position, {
      toValue:
        session.metrics.top -
        session.metrics.rootY +
        session.model.snapshot.dropContentTop,
      duration: SOURCE_REORDER_ANIMATION,
      easing: Easing.bezier(0.42, 0, 1, 1),
      useNativeDriver: true,
    });
    drop.current.start(({ finished }) => {
      if (!finished || !live.current || active.current !== session) return;
      const section = current.current.sections.find(s => s.id === sectionId);
      const commit =
        section && session.model.complete(section.items.map(i => i.id));
      if (!commit || !current.current.enabled) {
        clear();
        return;
      }
      session.committing = true;
      void section!
        .onMove(commit.id, commit.index, commit.expectedIds)
        .catch(error => {
          if (live.current) current.current.onError(error);
        })
        .finally(() => {
          if (active.current === session) clear();
        });
    });
  };
  const cancel = (sectionId: string, id: string) => {
    const session = active.current;
    if (
      session?.sectionId === sectionId &&
      session.item.id === id &&
      session.model.snapshot.phase === 'dragging'
    )
      clear();
  };
  const callbacks = useRef({ begin, move, release, cancel });
  callbacks.current = { begin, move, release, cancel };
  const rendered: Record<string, React.ReactNode> = {};
  for (const section of props.sections) {
    rendered[section.id] = (
      <View
        key={section.id}
        testID={`sort-list-${section.id}`}
        ref={view => {
          if (view) lists.current.set(section.id, view);
          else lists.current.delete(section.id);
        }}
        onLayout={measure}
        style={props.cardStyle}
      >
        {section.items.map((item, index) => (
          <SortRow
            key={item.id}
            item={item}
            index={index}
            count={section.items.length}
            testID={`sort-${section.id}-${item.id}`}
            enabled={props.enabled && !drag}
            dragging={
              drag?.sectionId === section.id && drag.item.id === item.id
            }
            hasSession={drag?.sectionId === section.id}
            offset={
              drag?.sectionId === section.id ? drag.model.offsetFor(item.id) : 0
            }
            height={props.rowHeight}
            rowStyle={props.rowStyle}
            scroll={scroll}
            onBegin={(down, y) =>
              callbacks.current.begin(section.id, item.id, down, y)
            }
            onMove={y => callbacks.current.move(section.id, item.id, y)}
            onRelease={() => callbacks.current.release(section.id, item.id)}
            onCancel={() => callbacks.current.cancel(section.id, item.id)}
            onAccessibleMove={target => {
              const latest = current.current,
                found = latest.sections.find(s => s.id === section.id);
              if (!latest.enabled || active.current || !found) return;
              void found
                .onMove(
                  item.id,
                  target,
                  found.items.map(i => i.id),
                )
                .catch(error => {
                  if (live.current) latest.onError(error);
                });
            }}
          >
            {props.renderItem(item)}
          </SortRow>
        ))}
        <View
          pointerEvents="none"
          accessible={false}
          style={props.cardOutline}
        />
      </View>
    );
  }
  return (
    <GestureHandlerRootView style={styles.root}>
      <View
        testID="source-reorder-root"
        ref={root}
        onLayout={measure}
        style={styles.root}
      >
        {props.children(rendered, scroll, !!drag, measure)}
        {!!drag && (
          <Animated.View
            testID="source-reorder-proxy"
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.proxy,
              props.rowStyle,
              {
                height: props.rowHeight,
                left: drag.metrics.left - drag.metrics.rootX,
                width: drag.metrics.width,
                backgroundColor: props.proxyColor,
                transform: [{ translateY: position }],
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
            {props.renderItem(drag.item)}
          </Animated.View>
        )}
      </View>
    </GestureHandlerRootView>
  );
}

function SortRow({
  item,
  index,
  count,
  testID,
  enabled,
  dragging,
  hasSession,
  offset,
  height,
  rowStyle,
  scroll,
  onAccessibleMove,
  children,
  ...callbacks
}: {
  item: SortItem;
  index: number;
  count: number;
  testID: string;
  enabled: boolean;
  dragging: boolean;
  hasSession: boolean;
  offset: number;
  height: number;
  rowStyle: ViewStyle;
  scroll: ReturnType<typeof Gesture.Native>;
  children: React.ReactNode;
  onBegin: (downY: number, y: number) => void;
  onMove: (y: number) => void;
  onRelease: () => void;
  onCancel: () => void;
  onAccessibleMove: (index: number) => void;
}) {
  const shift = useRef(new Animated.Value(0)).current;
  useLayoutEffect(() => {
    if (!hasSession || dragging) {
      shift.stopAnimation();
      shift.setValue(0);
      return;
    }
    const animation = Animated.timing(shift, {
      toValue: offset,
      duration: SOURCE_REORDER_ANIMATION,
      easing: curve,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [hasSession, dragging, offset, shift]);
  const gesture = useDelayedReorderGesture({
    enabled,
    dragging,
    scrollGesture: scroll,
    ...callbacks,
  });
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        testID={testID}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={item.label}
        accessibilityValue={{ text: `第 ${index + 1} 项，共 ${count} 项` }}
        accessibilityState={{ disabled: !enabled }}
        accessibilityActions={[
          ...(index < count - 1
            ? [
                { name: 'increment', label: '下移' },
                { name: 'last', label: '移到末尾' },
              ]
            : []),
          ...(index > 0
            ? [
                { name: 'first', label: '移到开头' },
                { name: 'decrement', label: '上移' },
              ]
            : []),
        ]}
        onAccessibilityAction={event => {
          if (!enabled) return;
          const action = event.nativeEvent.actionName;
          const target =
            action === 'decrement'
              ? index - 1
              : action === 'increment'
                ? index + 1
                : action === 'first'
                  ? 0
                  : action === 'last'
                    ? count - 1
                    : -1;
          if (target >= 0 && target < count && target !== index)
            onAccessibleMove(target);
        }}
        style={[
          rowStyle,
          {
            height,
            opacity: dragging ? 0 : 1,
            transform: [{ translateY: shift }],
          },
        ]}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  proxy: {
    position: 'absolute',
    top: 0,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
});
