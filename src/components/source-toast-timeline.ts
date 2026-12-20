/** flutter_smart_dialog 4.9.8+10 normal Toast defaults (MIT, see
 * docs/licenses/flutter-smart-dialog-MIT.txt). Verified against the actual
 * locked source widget in __tests__/fixtures/source-toast-reference.json.
 * Keep ownership through fade/gap: the original releases it early and can
 * re-show a disposed OverlayEntry when another request arrives during fade.
 * This explicit safety adaptation serializes that otherwise broken edge. */
export interface SourceToastFrame {
  toast?: { id: number; message: string; opacity: number };
  animating: boolean;
  wakeAt?: number;
}
export class SourceToastTimeline {
  private pending: string[] = [];
  private active?: { id: number; message: string; at: number };
  private resumeAt?: number;
  private nextID = 0;

  show(message: string, now: number) {
    this.advance(now);
    this.pending.push(message);
    this.advance(now);
  }
  clear() {
    this.pending = [];
    this.active = undefined;
    this.resumeAt = undefined;
  }
  snapshot(now: number): SourceToastFrame {
    this.advance(now);
    if (!this.active)
      return {
        animating: false,
        wakeAt: this.pending.length ? this.resumeAt : undefined,
      };
    const elapsed = now - this.active.at;
    return {
      toast: {
        id: this.active.id,
        message: this.active.message,
        opacity: Math.max(
          0,
          Math.min(1, elapsed / 200, (2200 - elapsed) / 200),
        ),
      },
      animating: elapsed < 200 || elapsed >= 2000,
      wakeAt: this.active.at + (elapsed < 2000 ? 2000 : 2200),
    };
  }
  private advance(now: number) {
    for (;;) {
      if (this.active) {
        if (now < this.active.at + 2200) return;
        this.resumeAt = this.active.at + 2300;
        this.active = undefined;
      }
      if (this.resumeAt !== undefined && now < this.resumeAt) return;
      const start = this.resumeAt ?? now;
      this.resumeAt = undefined;
      const message = this.pending.shift();
      if (message === undefined) return;
      this.active = { id: ++this.nextID, message, at: start };
    }
  }
}
