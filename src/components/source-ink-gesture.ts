import { SourceInkTimeline } from './source-ink-timeline';

interface InkGesturePorts {
  now(): number;
  after(milliseconds: number, work: () => void): unknown;
  cancel(handle: unknown): void;
  changed(): void;
  activate(): void;
  center(): [number, number];
}
interface InkTouch {
  origin: [number, number];
  started: boolean;
  timer?: unknown;
}
/** Scrollable source TapGestureRecognizer:100ms tap-down deadline,18pt primary
 * pointer slop, and immediate confirmation on a valid release. No RN130ms
 * minimum-press feedback delay; termination never invokes the room action.
 */
export class SourceInkGesture {
  private touch?: InkTouch;
  private disposed = false;
  constructor(
    private ink: SourceInkTimeline,
    private ports: InkGesturePorts,
  ) {}
  down(position: [number, number]) {
    if (this.disposed || this.touch || !position.every(Number.isFinite)) return;
    const touch: InkTouch = { origin: position, started: false };
    this.touch = touch;
    touch.timer = this.ports.after(100, () => {
      if (this.disposed || this.touch !== touch) return;
      touch.timer = undefined;
      touch.started = true;
      this.ink.press(this.ports.now(), touch.origin);
      this.ports.changed();
    });
  }
  move(position: [number, number]) {
    if (!this.touch || !position.every(Number.isFinite)) return;
    if (
      Math.hypot(
        position[0] - this.touch.origin[0],
        position[1] - this.touch.origin[1],
      ) > 18
    )
      this.terminate();
  }
  up() {
    const touch = this.touch;
    if (this.disposed || !touch) return;
    this.clearTimer();
    this.touch = undefined;
    const now = this.ports.now();
    if (!touch.started) this.ink.press(now, touch.origin);
    this.ink.confirm(now);
    this.ports.changed();
    this.ports.activate();
  }
  terminate() {
    if (this.disposed || !this.touch) return;
    this.clearTimer();
    this.touch = undefined;
    this.ink.cancel(this.ports.now());
    this.ports.changed();
  }
  focus(active: boolean) {
    if (this.disposed) return;
    this.ink.highlight('focus', active, this.ports.now());
    this.ports.changed();
  }
  hover(active: boolean) {
    if (this.disposed) return;
    this.ink.highlight('hover', active, this.ports.now());
    this.ports.changed();
  }
  accessibilityActivate() {
    if (this.disposed) return;
    this.clearTimer();
    this.touch = undefined;
    const now = this.ports.now();
    this.ink.press(now, this.ports.center());
    this.ink.confirm(now);
    this.ports.changed();
    this.ports.activate();
  }
  dispose() {
    this.clearTimer();
    this.touch = undefined;
    this.disposed = true;
    this.ink.clear();
  }
  private clearTimer() {
    if (this.touch?.timer !== undefined) this.ports.cancel(this.touch.timer);
  }
}
