import { useEffect, useMemo, useRef } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { SOURCE_REORDER_DELAY } from './source-reorder';

interface Props {
  enabled: boolean;
  dragging: boolean;
  scrollGesture: ReturnType<typeof Gesture.Native>;
  titleGesture?: ReturnType<typeof Gesture.LongPress>;
  onBegin: (downY: number, currentY: number) => void;
  onMove: (y: number) => void;
  onRelease: () => void;
  onCancel: () => void;
}

/** Pinned source delayed drag, with native async confirmation/ACTIVE buffering.
 * Optional nested title recognizer retains the tag editor's priority. */
export function useDelayedReorderGesture({
  enabled,
  dragging,
  scrollGesture,
  titleGesture,
  ...callbacks
}: Props) {
  const current = useRef({ accepts: enabled || dragging, ...callbacks });
  current.current = { accepts: enabled || dragging, ...callbacks };
  const mounted = useRef(true);
  const pointer = useRef<
    | {
        id: number;
        downX: number;
        downY: number;
        y: number;
        activationY: number;
        pendingMoves: number[];
        confirmed: boolean;
        started: boolean;
        ended: boolean;
        cancelled: boolean;
        manager: {
          begin: () => void;
          activate: () => void;
          fail: () => void;
          end: () => void;
        };
      }
    | undefined
  >(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pointer.current = undefined;
    };
  }, []);
  // LongPress only confirms the500ms hold. Its native iOS maxDistance
  // remains active after recognition, so a separate Manual recognizer must
  // own movement/end. RN's supported JS-runtime state-manager binding queues
  // these state changes onto the main thread; no host/native patch is needed.
  const dragGesture = useMemo(
    () =>
      Gesture.Manual()
        .shouldCancelWhenOutside(false)
        .blocksExternalGesture(scrollGesture)
        .runOnJS(true)
        .onTouchesDown((event, manager) => {
          if (!mounted.current || !current.current.accepts || pointer.current)
            return;
          const touch = event.changedTouches[0];
          if (
            !touch ||
            !Number.isFinite(touch.absoluteX) ||
            !Number.isFinite(touch.absoluteY)
          )
            return;
          pointer.current = {
            id: touch.id,
            downX: touch.absoluteX,
            downY: touch.absoluteY,
            y: touch.absoluteY,
            activationY: touch.absoluteY,
            pendingMoves: [],
            manager,
            confirmed: false,
            started: false,
            ended: false,
            cancelled: false,
          };
          manager.begin();
        })
        .onStart(() => {
          const touch = pointer.current;
          if (
            !mounted.current ||
            !touch ||
            !touch.confirmed ||
            touch.cancelled ||
            touch.started
          )
            return;
          touch.started = true;
          current.current.onBegin(touch.downY, touch.activationY);
          // RN's state manager crosses the main thread before ACTIVE returns
          // to JS. Preserve moves and a confirmed UP during that window, in
          // order, rather than cancelling a source-valid quick drop.
          for (const y of touch.pendingMoves) current.current.onMove(y);
          touch.pendingMoves = [];
          if (touch.ended) touch.manager.end();
        })
        .onTouchesMove((event, manager) => {
          const initial = pointer.current;
          if (!mounted.current || !initial || initial.ended) return;
          const touch = event.changedTouches.find(
            item => item.id === initial.id,
          );
          if (!touch) return;
          initial.y = touch.absoluteY;
          if (!initial.confirmed) {
            const dx = touch.absoluteX - initial.downX,
              dy = touch.absoluteY - initial.downY;
            if (dx * dx + dy * dy > 18 * 18) {
              initial.ended = true;
              initial.cancelled = true;
              manager.fail();
            }
          } else if (initial.started) current.current.onMove(touch.absoluteY);
          else initial.pendingMoves.push(touch.absoluteY);
        })
        .onTouchesUp((event, manager) => {
          const initial = pointer.current;
          if (!mounted.current || !initial || initial.ended) return;
          const touch = event.changedTouches.find(
            item => item.id === initial.id,
          );
          if (!touch) return;
          if (touch.absoluteY !== initial.y) {
            if (initial.started) current.current.onMove(touch.absoluteY);
            else if (initial.confirmed)
              initial.pendingMoves.push(touch.absoluteY);
          }
          initial.y = touch.absoluteY;
          initial.ended = true;
          if (initial.started) manager.end();
          else if (!initial.confirmed) {
            initial.cancelled = true;
            manager.fail();
          }
        })
        .onTouchesCancelled((_event, manager) => {
          const touch = pointer.current;
          if (!mounted.current || !touch || touch.ended) return;
          touch.ended = true;
          touch.cancelled = true;
          manager.fail();
          current.current.onCancel();
        })
        .onEnd((_event, success) => {
          if (!mounted.current) return;
          if (!success && pointer.current) pointer.current.cancelled = true;
          if (success && pointer.current?.started) current.current.onRelease();
          else current.current.onCancel();
        })
        .onFinalize((_event, success) => {
          pointer.current = undefined;
          if (mounted.current && !success) current.current.onCancel();
        }),
    [scrollGesture],
  );
  const holdGesture = useMemo(() => {
    const hold = Gesture.LongPress()
      .minDuration(SOURCE_REORDER_DELAY)
      .maxDistance(18)
      .shouldCancelWhenOutside(false)
      .runOnJS(true)
      .onStart(event => {
        const touch = pointer.current;
        if (
          !mounted.current ||
          !current.current.accepts ||
          !touch ||
          touch.ended ||
          touch.confirmed
        )
          return;
        touch.y = event.absoluteY;
        touch.activationY = event.absoluteY;
        touch.confirmed = true;
        touch.manager.activate();
      })
      .onFinalize(() => {
        const touch = pointer.current;
        // The hold may fail beyond18pt after confirming. It no longer owns drag
        // cancellation; the independent recognizer continues until UP/CANCEL.
        if (mounted.current && touch && !touch.confirmed && !touch.ended) {
          touch.ended = true;
          touch.cancelled = true;
          touch.manager.fail();
        }
      });
    if (titleGesture) hold.requireExternalGestureToFail(titleGesture);
    return hold;
  }, [titleGesture]);
  const rowGesture = useMemo(
    () => Gesture.Simultaneous(holdGesture, dragGesture),
    [holdGesture, dragGesture],
  );
  // Keep the active recognizers enabled until native END/CANCEL arrives.
  dragGesture.enabled(enabled || dragging);
  holdGesture.enabled(enabled || dragging);
  return rowGesture;
}
