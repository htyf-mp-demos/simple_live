import {
  getNavigationLayout,
  getRoomGridLayout,
  normalizePageOrder,
} from '../../src/app/navigationLayout';

test('portrait and landscape use the source 56 pt bar and 72 pt rail', () => {
  expect(getNavigationLayout(393, 852)).toEqual({
    landscape: false,
    barHeight: 56,
    railWidth: 72,
  });
  expect(getNavigationLayout(852, 393).landscape).toBe(true);
});

test('stored first tab is retained and malformed orders cannot hide or duplicate routes', () => {
  const keys = ['recommend', 'follow', 'category', 'user'];
  expect(normalizePageOrder('user,removed,user,follow', keys)).toEqual([
    'user',
    'follow',
    'recommend',
    'category',
  ]);
  expect(normalizePageOrder(null, keys)).toEqual(keys);
});

test.each([
  [390, 2, 177],
  [800, 4, 185],
  [1600, 8, 186.5],
])(
  'grid at %i pt follows source column calculation',
  (width, columns, itemWidth) => {
    expect(getRoomGridLayout(width)).toEqual({ columns, itemWidth });
  },
);
