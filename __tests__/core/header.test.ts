import {
  calculateHeaderRowLayout,
  capsuleRightInsetForRange,
  normalizeCapsuleRect,
} from '../../src/utils/headerLayout';

const viewport = { width: 390, height: 844 };

test('keeps logical-point capsule coordinates unchanged', () => {
  expect(
    normalizeCapsuleRect(
      { left: 286, top: 52, right: 376, bottom: 84, width: 90, height: 32 },
      viewport,
      3,
    ),
  ).toEqual({
    left: 286,
    top: 52,
    right: 376,
    bottom: 84,
    width: 90,
    height: 32,
  });
});

test('rejects out-of-window coordinates instead of guessing physical pixels', () => {
  expect(
    normalizeCapsuleRect(
      { left: 858, top: 156, right: 1128, bottom: 252, width: 270, height: 96 },
      viewport,
      3,
    ),
  ).toBeNull();
});

test.each([1, 3])(
  'keeps wide logical capsules unchanged at %ix density',
  density => {
    const raw = {
      left: 180,
      top: 52,
      right: 380,
      bottom: 84,
      width: 200,
      height: 32,
    };
    expect(normalizeCapsuleRect(raw, viewport, density)).toEqual(raw);
  },
);

test.each([NaN, Infinity, -1])(
  'invalid capsule geometry creates no exclusion (%s)',
  width => {
    expect(
      normalizeCapsuleRect({ left: 280, top: 52, width, height: 32 }, viewport),
    ).toBeNull();
  },
);

test('falls back to full width when capsule data is unavailable', () => {
  expect(normalizeCapsuleRect(null, viewport, 3)).toBeNull();
  expect(
    calculateHeaderRowLayout({ viewportWidth: 390, capsule: null, rowTop: 47 }),
  ).toEqual(expect.objectContaining({ rightInset: 0, contentRight: 374 }));
});

test('restores full width below the capsule bottom', () => {
  const capsule = normalizeCapsuleRect(
    { left: 286, top: 52, right: 376, bottom: 84, width: 90, height: 32 },
    viewport,
    3,
  );
  expect(capsuleRightInsetForRange(capsule, 390, 84, 140)).toBe(0);
});

test('fits multiple actions into the area left of the capsule', () => {
  const capsule = normalizeCapsuleRect(
    { left: 286, top: 52, right: 376, bottom: 84, width: 90, height: 32 },
    viewport,
    3,
  );
  const layout = calculateHeaderRowLayout({
    viewportWidth: 390,
    capsule,
    rowTop: 47,
    leftActionCount: 1,
    rightActionCount: 2,
  });
  expect(layout.contentRight).toBe(276);
  expect(layout.contentRight).toBeLessThanOrEqual(capsule!.left - 10);
  expect(layout.titleMaxWidth).toBe(128);
});

test('constrains a long title before it enters the capsule area', () => {
  const capsule = normalizeCapsuleRect(
    { left: 286, top: 52, right: 376, bottom: 84, width: 90, height: 32 },
    viewport,
    3,
  );
  const layout = calculateHeaderRowLayout({
    viewportWidth: 390,
    capsule,
    rowTop: 47,
    leftActionCount: 1,
  });
  expect(layout.contentRight).toBeLessThanOrEqual(capsule!.left - 10);
  expect(layout.titleMaxWidth).toBe(layout.contentRight - 16 - 44);
});
