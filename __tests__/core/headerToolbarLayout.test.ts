import { headerToolbarLayout } from '../../src/utils/headerToolbarLayout';
import flutter from '../fixtures/flutter-theme-3.47.1.json';

test('matches measured original Flutter AppBar title, back button and toolbar geometry', () => {
  const result = headerToolbarLayout({
    width: 402,
    hasBack: true,
    titleWidth: 80,
  });
  expect(result.height).toBe(flutter.layout.toolbarHeight);
  expect(result.backSize).toBe(flutter.layout.backWidth);
  expect(result.backLeft + result.backSize / 2).toBe(
    flutter.layout.backCenterX,
  );
  expect(result.titleLeft + 40).toBe(flutter.layout.titleCenterX);
});

test('a short centered title outside the capsule keeps its original position', () => {
  const result = headerToolbarLayout({
    width: 402,
    hasBack: true,
    titleWidth: 64,
    rightInset: 124,
  });
  expect(result.titleLeft).toBe(169);
  expect(result.titleLeft + 64).toBeLessThanOrEqual(278);
  expect(result.backLeft).toBe(4);
});

test('a long title is constrained and moved inside the available area', () => {
  const result = headerToolbarLayout({
    width: 402,
    hasBack: true,
    titleWidth: 500,
    rightInset: 124,
  });
  expect(result.titleLeft).toBe(72);
  expect(result.titleMaxWidth).toBe(206);
  expect(result.titleLeft + result.titleMaxWidth).toBe(278);
});

test('measured actions retain source spacing between title and actions', () => {
  const result = headerToolbarLayout({
    width: 402,
    hasBack: true,
    titleWidth: 64,
    rightInset: 124,
    actionWidth: 48,
  });
  expect(result.actionRight).toBe(124);
  expect(result.titleLeft + 64 + 16).toBeLessThanOrEqual(402 - 124 - 48);
  expect(result.titleLeft).toBeGreaterThanOrEqual(72);
});

test('landscape safe areas preserve centering, and invalid dimensions remain finite', () => {
  const landscape = headerToolbarLayout({
    width: 874,
    hasBack: true,
    titleWidth: 64,
    safeLeft: 59,
    safeRight: 59,
    rightInset: 136,
  });
  expect(landscape.titleLeft + 32).toBe(437);
  const pending = headerToolbarLayout({
    width: NaN,
    hasBack: true,
    titleWidth: Infinity,
  });
  expect(pending.titleMaxWidth).toBe(0);
  expect(Number.isFinite(pending.titleLeft)).toBe(true);
});
