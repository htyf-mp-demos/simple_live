import {
  getPlayerLayout,
  readPlayerScaleMode,
  getVideoTransform,
} from '../../src/services/playerLayout';

test('source five scaling modes retain native ratio, stretch to viewport, crop and force ratios', () => {
  expect(getPlayerLayout(0, 400, 300, 1920, 1080)).toEqual({
    width: 400,
    height: 225,
    aspect: '1920:1080',
  });
  expect(getPlayerLayout(1, 400, 300, 1920, 1080)).toEqual({
    width: 400,
    height: 300,
    aspect: '400:300',
  });
  const crop = getPlayerLayout(2, 400, 300, 1920, 1080);
  expect(crop.width).toBeCloseTo(533.3333);
  expect(crop.height).toBe(300);
  expect(getPlayerLayout(3, 400, 300, 1920, 1080).aspect).toBe('16:9');
  expect(getPlayerLayout(4, 400, 300, 1920, 1080).aspect).toBe('4:3');
  expect(getPlayerLayout(4, 400, 225, 1920, 1080)).toEqual({
    width: 300,
    height: 225,
    aspect: '4:3',
  });
});

test('fixed 4:3 and stretch modes scale the video itself rather than just letterboxing a smaller frame', () => {
  const fixed = getVideoTransform(300, 225, 1920, 1080);
  expect(fixed.width * fixed.scaleX).toBe(300);
  expect(fixed.height * fixed.scaleY).toBe(225);
  expect(fixed.scaleY).toBeCloseTo(4 / 3);
  const portrait = getVideoTransform(400, 225, 720, 1280);
  expect(portrait.width * portrait.scaleX).toBe(400);
  expect(portrait.height * portrait.scaleY).toBe(225);
  const restored = getVideoTransform(400, 225, 1920, 1080);
  expect(restored.scaleX).toBe(1);
  expect(restored.scaleY).toBe(1);
});

test('portrait crop fills landscape viewport and reverts to natural ratio after a forced mode', () => {
  const crop = getPlayerLayout(2, 800, 400, 720, 1280);
  expect(crop.width).toBe(800);
  expect(crop.height).toBeGreaterThan(1400);
  expect(getPlayerLayout(0, 800, 400, 720, 1280).aspect).toBe('720:1280');
  expect(getPlayerLayout(0, 800, 400, 0, 0).aspect).toBeUndefined();
  expect(getPlayerLayout(2, 0, 0, 720, 1280)).toEqual({
    width: 0,
    height: 0,
    aspect: undefined,
  });
  expect(readPlayerScaleMode('4')).toBe(0);
});
