import { TagReorderSession } from '../../src/pages/follow-user/tag-reorder';

const ids = ['a', 'b', 'c', 'd'];
const begin = (id = 'b', values = ids, viewportHeight = 168) => {
  const session = TagReorderSession.begin(values, id, {
    viewportTop: 100,
    viewportHeight,
    scrollOffset: 0,
    pointerY: 100 + values.indexOf(id) * 56 + 28,
  });
  expect(session).toBeDefined();
  return session!;
};

test('source gap uses half-row bounds and retains its shifted target when the pointer returns to origin', () => {
  const s = begin();
  s.move(100 + 84 - 27, 0);
  expect(s.snapshot.targetIndex).toBe(1);
  s.move(100 + 84 - 28, 0);
  expect(s.snapshot.targetIndex).toBe(0);
  expect(s.offsetFor('a')).toBe(56);
  s.move(184, 0);
  // Executed source reference retains the gap above A at this pointer position.
  expect(s.snapshot.targetIndex).toBe(0);
  expect(s.offsetFor('a')).toBe(56);
  const down = begin();
  down.move(184 + 29, 0);
  expect(down.snapshot.targetIndex).toBe(2);
  expect(down.offsetFor('c')).toBe(-56);
  down.move(184 + 56, 0);
  down.release();
  expect(down.complete(ids)).toEqual({ id: 'b', index: 2, expectedIds: ids });
  expect(down.complete(ids)).toBeUndefined();
});

test('a held drag cannot persist before release; cancelled or unchanged sessions never save', () => {
  const s = begin();
  s.move(128, 0);
  expect(s.complete(ids)).toBeUndefined();
  s.cancel();
  s.release();
  s.move(300, 0);
  expect(s.complete(ids)).toBeUndefined();
  expect(s.scrollStep(20)).toBeUndefined();
  const unchanged = begin();
  unchanged.release();
  expect(unchanged.complete(ids)).toBeUndefined();
});

test.each([
  ['a', 'c', 'd'],
  ['b', 'a', 'c', 'd'],
  ['a', 'b', 'c', 'd', 'new'],
])('drop rejects a changed or deleted ID snapshot %j', (...latest) => {
  const s = begin();
  s.move(128, 0);
  s.release();
  expect(s.complete(latest)).toBeUndefined();
});

test('snapshot copies caller IDs and rejects unknown or duplicate starts', () => {
  const values = [...ids];
  const s = begin('b', values);
  values.reverse();
  s.move(128, 0);
  s.release();
  expect(s.complete(ids)?.expectedIds).toEqual(ids);
  const geometry = {
    pointerY: 128,
    viewportTop: 100,
    viewportHeight: 168,
    scrollOffset: 0,
  };
  expect(TagReorderSession.begin(ids, 'missing', geometry)).toBeUndefined();
  expect(TagReorderSession.begin(['a', 'a'], 'a', geometry)).toBeUndefined();
});

test('edge scrolling follows proxy bounds, caps source20pt ticks, updates the gap and stops at bounds/release', () => {
  const many = Array.from({ length: 20 }, (_, i) => String(i));
  const s = begin('0', many, 168);
  expect(s.scrollStep(20)).toBeUndefined();
  s.move(100 + 168 + 30, 0);
  expect(s.scrollStep(20)).toBe(20);
  s.move(298, 20);
  expect(s.snapshot.proxyTop).toBe(270);
  expect(s.scrollStep(10)).toBe(30);
  s.move(298, 200);
  expect(s.snapshot.targetIndex).toBeGreaterThan(5);
  s.move(298, 20 * 56 - 168);
  expect(s.scrollStep(20)).toBeUndefined();
  s.move(90, 100);
  expect(s.scrollStep(20)).toBe(80);
  s.release();
  expect(s.scrollStep(20)).toBeUndefined();
});

test('wrapped source titles use measured row extents for gaps, drop location and scroll limits', () => {
  const s = TagReorderSession.begin(ids, 'b', {
    viewportTop: 100,
    viewportHeight: 168,
    scrollOffset: 0,
    pointerY: 212,
    rowHeights: [56, 112, 88, 56],
  });
  expect(s).toBeDefined();
  s!.move(258, 0);
  expect(s!.snapshot.targetIndex).toBe(2);
  expect(s!.offsetFor('c')).toBe(-112);
  expect(s!.snapshot.dropContentTop).toBe(144);
  s!.move(500, 140);
  expect(s!.scrollStep(20)).toBe(144);
});
