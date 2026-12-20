/** Derived from Flutter3.47.1 (Flutter Authors, BSD; docs/licenses/Flutter.txt).
 * InkRipple/InkHighlight timing, measured on the original
 * ShadowCard. Values are logical points and monotonic milliseconds. Keeping
 * this separate from event recognition allows native paint and gesture gates
 * to verify their own boundaries. Ink paints below the content subtree.
 */
export interface InkColors {
  highlight: number;
  splash: number;
  focus: number;
  hover: number;
}
export const sourceInkColors = (dark: boolean): InkColors =>
  dark
    ? {
        highlight: 0x40cccccc,
        splash: 0x40cccccc,
        focus: 0x1fffffff,
        hover: 0x0affffff,
      }
    : {
        highlight: 0x66bcbcbc,
        splash: 0x66c8c8c8,
        focus: 0x1f000000,
        hover: 0x0a000000,
      };

type HighlightRole = 'pressed' | 'focus' | 'hover';
interface FeatureBase {
  id: number;
  alpha: number;
  corner: number;
}
interface Ripple extends FeatureBase {
  type: 'ripple';
  rgb: number;
  start: number;
  position: [number, number];
  targetRadius: number;
  end?: {
    kind: 'confirm' | 'cancel';
    at: number;
    radiusProgress: number;
    fadeProgress: number;
  };
}
interface Highlight extends FeatureBase {
  type: 'highlight';
  role: HighlightRole;
  at: number;
  progress: number;
  active: boolean;
}
export type InkLayer = {
  id: number;
  alpha: number;
  argb: number;
} & (
  | {
      type: 'ripple';
      center: [number, number];
      radius: number;
      clipRadius: number;
    }
  | {
      type: 'highlight';
      rect: [number, number, number, number];
      radius: number;
    }
);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const cubicValue = (a: number, b: number, t: number) =>
  3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
/** Matches Flutter Cubic(.25,.1,.25,1), including its .001 search bound. */
export function sourceInkEase(value: number): number {
  const x = clamp(value);
  if (x === 0 || x === 1) return x;
  let low = 0,
    high = 1;
  for (;;) {
    const mid = (low + high) / 2;
    const estimate = cubicValue(0.25, 0.25, mid);
    if (Math.abs(x - estimate) < 0.001) return cubicValue(0.1, 1, mid);
    if (estimate < x) low = mid;
    else high = mid;
  }
}
const durationOf = (role: HighlightRole) => (role === 'pressed' ? 200 : 50);
const alphaOf = (argb: number) => Math.floor(argb / 0x1000000);

export class SourceInkTimeline {
  private features: (Ripple | Highlight)[] = [];
  private current: Ripple | undefined;
  private nextID = 0;
  constructor(
    private width: number,
    private height: number,
    private corner: number,
    private colors: InkColors,
  ) {}

  configure(width: number, height: number, corner: number, colors: InkColors) {
    this.width = width;
    this.height = height;
    this.corner = corner;
    this.colors = colors;
    // InkWell.build recolors only _currentSplash. Confirmed/cancelled ripples
    // have left that slot and retain their last RGB through the remaining fade.
    // The feature's alpha tweens continue to use their creation-time alpha.
    if (this.current) this.current.rgb = colors.splash & 0xffffff;
  }

  press(now: number, position: [number, number]) {
    this.prune(now);
    const previous = this.current;
    const ripple: Ripple = {
      id: ++this.nextID,
      type: 'ripple',
      rgb: this.colors.splash & 0xffffff,
      start: now,
      position,
      targetRadius: Math.hypot(this.width, this.height) / 2,
      alpha: alphaOf(this.colors.splash),
      corner: this.corner,
    };
    this.features.push(ripple);
    if (previous) this.endRipple(previous, now, 'cancel');
    this.current = ripple;
    this.highlight('pressed', true, now);
  }

  confirm(now: number) {
    if (this.current) this.endRipple(this.current, now, 'confirm');
    this.current = undefined;
    this.highlight('pressed', false, now);
  }

  cancel(now: number) {
    if (this.current) this.endRipple(this.current, now, 'cancel');
    this.current = undefined;
    this.highlight('pressed', false, now);
  }

  highlight(role: HighlightRole, active: boolean, now: number) {
    this.prune(now);
    let feature = this.features.find(
      (f): f is Highlight => f.type === 'highlight' && f.role === role,
    );
    if (feature?.active === active) return;
    if (!feature) {
      if (!active) return;
      feature = {
        id: ++this.nextID,
        type: 'highlight',
        role,
        at: now,
        progress: 0,
        active: true,
        corner: this.corner,
        alpha: alphaOf(
          role === 'pressed' ? this.colors.highlight : this.colors[role],
        ),
      };
      this.features.push(feature);
    } else {
      feature.progress = this.highlightProgress(feature, now);
      feature.at = now;
      feature.active = active;
      if (!active && feature.progress === 0)
        this.features = this.features.filter(f => f !== feature);
    }
  }

  clear() {
    this.features = [];
    this.current = undefined;
  }

  snapshot(now: number): { layers: InkLayer[]; animating: boolean } {
    this.prune(now);
    const layers: InkLayer[] = this.features.map(feature => {
      if (feature.type === 'highlight') {
        const alpha = Math.round(
          feature.alpha * this.highlightProgress(feature, now),
        );
        const rgb =
          (feature.role === 'pressed'
            ? this.colors.highlight
            : this.colors[feature.role]) & 0xffffff;
        return {
          id: feature.id,
          type: 'highlight',
          rect: [0, 0, this.width, this.height],
          radius: feature.corner,
          alpha,
          argb: rgb + alpha * 0x1000000,
        };
      }
      const p = sourceInkEase(this.radiusProgress(feature, now));
      const fadeIn = clamp((now - feature.start) / 75);
      let opacity = fadeIn;
      if (feature.end?.kind === 'cancel') {
        const q =
          1 -
          feature.end.fadeProgress +
          feature.end.fadeProgress * clamp((now - feature.end.at) / 75);
        // The original cancel changes to its fade-out interval immediately;
        // an early cancel can increase alpha. Keep the measured source quirk.
        opacity = 1 - clamp((q - 0.6) / 0.4);
      } else if (fadeIn === 1) {
        opacity = feature.end
          ? 1 - clamp(((now - feature.end.at) / 375 - 0.6) / 0.4)
          : 1;
      }
      const alpha = Math.round(feature.alpha * opacity);
      return {
        id: feature.id,
        type: 'ripple',
        center: [
          feature.position[0] + (this.width / 2 - feature.position[0]) * p,
          feature.position[1] + (this.height / 2 - feature.position[1]) * p,
        ],
        radius:
          feature.targetRadius * 0.3 + (feature.targetRadius * 0.7 + 5) * p,
        clipRadius: feature.corner,
        alpha,
        argb: feature.rgb + alpha * 0x1000000,
      };
    });
    return {
      layers,
      animating: this.features.some(feature =>
        feature.type === 'ripple'
          ? feature.end
            ? now <=
              feature.end.at + (feature.end.kind === 'confirm' ? 375 : 75)
            : now < feature.start + 1000
          : feature.active
            ? this.highlightProgress(feature, now) < 1
            : true,
      ),
    };
  }

  private endRipple(feature: Ripple, now: number, kind: 'confirm' | 'cancel') {
    const fadeProgress = clamp((now - feature.start) / 75);
    feature.end = {
      kind,
      at: now,
      radiusProgress: this.radiusProgress(feature, now),
      fadeProgress,
    };
    if (kind === 'cancel' && fadeProgress === 0)
      this.features = this.features.filter(f => f !== feature);
  }
  private radiusProgress(feature: Ripple, now: number) {
    return feature.end?.kind === 'confirm'
      ? clamp(feature.end.radiusProgress + (now - feature.end.at) / 225)
      : clamp((now - feature.start) / 1000);
  }
  private highlightProgress(feature: Highlight, now: number) {
    return clamp(
      feature.progress +
        ((feature.active ? 1 : -1) * (now - feature.at)) /
          durationOf(feature.role),
    );
  }
  private prune(now: number) {
    this.features = this.features.filter(feature =>
      feature.type === 'ripple'
        ? !feature.end ||
          now <= feature.end.at + (feature.end.kind === 'confirm' ? 375 : 75)
        : feature.active ||
          now <= feature.at + feature.progress * durationOf(feature.role),
    );
  }
}
