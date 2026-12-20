export const SOURCE_ROW_HEIGHT = 56;
export const SOURCE_REORDER_DELAY = 500;
export const SOURCE_REORDER_ANIMATION = 250;

interface Geometry {
  viewportTop: number;
  viewportHeight: number;
  scrollOffset: number;
  pointerY: number;
  rowHeights?: readonly number[];
}

export interface SourceReorderCommit {
  id: string;
  index: number;
  expectedIds: string[];
}

/** Pinned Flutter's insertion index includes the dragged item until drop.
 * Keep its target-gap geometry/hysteresis; rounding total dy loses that rule. */
export class SourceReorderSession {
  private phase: 'dragging' | 'settling' | 'completed' | 'cancelled' =
    'dragging';
  private insertion: number;
  private pointerY: number;
  private scrollOffset: number;
  private readonly anchor: number;
  private readonly heights: readonly number[];
  private readonly positions: readonly number[];
  private readonly indexById: ReadonlyMap<string, number>;

  private constructor(
    private readonly ids: readonly string[],
    readonly id: string,
    readonly from: number,
    private readonly geometry: Geometry,
  ) {
    this.insertion = from;
    this.pointerY = geometry.pointerY;
    this.scrollOffset = geometry.scrollOffset;
    this.heights = geometry.rowHeights
      ? [...geometry.rowHeights]
      : ids.map(() => SOURCE_ROW_HEIGHT);
    const positions = [0];
    for (const height of this.heights)
      positions.push(positions[positions.length - 1] + height);
    this.positions = positions;
    this.indexById = new Map(ids.map((id, index) => [id, index]));
    this.anchor =
      geometry.pointerY -
      (geometry.viewportTop + positions[from] - geometry.scrollOffset);
  }

  static begin(ids: readonly string[], id: string, geometry: Geometry) {
    const from = ids.indexOf(id);
    if (
      from < 0 ||
      new Set(ids).size !== ids.length ||
      ids.some(value => !value) ||
      ![
        geometry.pointerY,
        geometry.viewportTop,
        geometry.viewportHeight,
        geometry.scrollOffset,
      ].every(Number.isFinite) ||
      (geometry.rowHeights &&
        (geometry.rowHeights.length !== ids.length ||
          geometry.rowHeights.some(
            height => !Number.isFinite(height) || height <= 0,
          ))) ||
      geometry.viewportHeight <= 0
    )
      return undefined;
    return new SourceReorderSession([...ids], id, from, { ...geometry });
  }

  get snapshot() {
    const targetIndex = Math.max(
      0,
      Math.min(
        this.ids.length - 1,
        this.insertion > this.from ? this.insertion - 1 : this.insertion,
      ),
    );
    return {
      phase: this.phase,
      id: this.id,
      from: this.from,
      targetIndex,
      proxyTop: this.pointerY - this.anchor,
      proxyHeight: this.heights[this.from],
      dropContentTop:
        targetIndex <= this.from
          ? this.positions[targetIndex]
          : this.positions[targetIndex + 1] - this.heights[this.from],
    };
  }

  matches(ids: readonly string[]) {
    return (
      ids.length === this.ids.length && ids.every((id, i) => id === this.ids[i])
    );
  }

  offsetFor(id: string) {
    if (this.phase === 'cancelled') return 0;
    const index = this.indexById.get(id);
    if (index === undefined) return 0;
    if (
      this.insertion < this.from &&
      index < this.from &&
      index >= this.insertion
    )
      return this.heights[this.from];
    if (
      this.insertion > this.from &&
      index > this.from &&
      index < this.insertion
    )
      return -this.heights[this.from];
    return 0;
  }

  move(pointerY: number, scrollOffset: number) {
    if (
      this.phase !== 'dragging' ||
      !Number.isFinite(pointerY) ||
      !Number.isFinite(scrollOffset)
    )
      return;
    this.pointerY = pointerY;
    this.scrollOffset = scrollOffset;
    const proxyStart = this.snapshot.proxyTop;
    const proxyEnd = proxyStart + this.heights[this.from];
    let next = this.insertion;
    for (let index = 0; index < this.ids.length; index++) {
      const start =
        this.geometry.viewportTop +
        this.positions[index] -
        scrollOffset +
        this.offsetFor(this.ids[index]);
      const middle = start + this.heights[index] / 2;
      const end = start + this.heights[index];
      if (index === this.from) {
        if (middle <= proxyEnd && proxyEnd <= end) next = this.from;
      } else if (start <= proxyStart && proxyStart <= middle) {
        next = index;
        break;
      } else if (middle <= proxyEnd && proxyEnd <= end) {
        next = index + 1;
        break;
      } else if (end < proxyStart && next < index + 1) next = index + 1;
      else if (proxyEnd < start && next > index) next = index;
    }
    this.insertion = next;
  }

  /** Source scalar50: up to20pt overdrag per20ms linear scroll operation.
   * Frame-sized fractions keep JS-driven scroll commands smooth without
   * catching up with a large jump after a stalled frame. */
  scrollStep(elapsedMs: number) {
    if (
      this.phase !== 'dragging' ||
      !Number.isFinite(elapsedMs) ||
      elapsedMs <= 0
    )
      return undefined;
    const top = this.snapshot.proxyTop - this.geometry.viewportTop;
    const bottom = top + this.heights[this.from];
    const over =
      top < 0
        ? Math.max(-20, top)
        : bottom > this.geometry.viewportHeight
          ? Math.min(20, bottom - this.geometry.viewportHeight)
          : 0;
    if (Math.abs(over) < 1) return undefined;
    const maximum = Math.max(
      0,
      this.positions[this.ids.length] - this.geometry.viewportHeight,
    );
    const next = Math.max(
      0,
      Math.min(
        maximum,
        this.scrollOffset + (over * Math.min(20, elapsedMs)) / 20,
      ),
    );
    return Math.abs(next - this.scrollOffset) < 0.001 ? undefined : next;
  }

  release() {
    if (this.phase === 'dragging') this.phase = 'settling';
  }

  complete(latestIds: readonly string[]): SourceReorderCommit | undefined {
    if (this.phase !== 'settling') return undefined;
    this.phase = 'completed';
    const { targetIndex } = this.snapshot;
    if (!this.matches(latestIds) || targetIndex === this.from) return undefined;
    return { id: this.id, index: targetIndex, expectedIds: [...this.ids] };
  }

  cancel() {
    this.phase = 'cancelled';
  }
}
