import { COMMIT_FRACTION, MAX_ROTATION_DEG, project, resolveSwipe, rotationFor } from '../swipe-physics';

const WIDTH = 400;
const threshold = WIDTH * COMMIT_FRACTION;

describe('resolveSwipe', () => {
  it('snaps back for a small slow drag', () => {
    expect(resolveSwipe(40, 0, WIDTH)).toBeNull();
    expect(resolveSwipe(-40, 0, WIDTH)).toBeNull();
  });

  it('commits a long drag past the threshold', () => {
    expect(resolveSwipe(threshold + 1, 0, WIDTH)).toBe('like');
    expect(resolveSwipe(-threshold - 1, 0, WIDTH)).toBe('pass');
  });

  it('commits a short fast flick', () => {
    expect(resolveSwipe(30, 1200, WIDTH)).toBe('like');
    expect(resolveSwipe(-30, -1200, WIDTH)).toBe('pass');
  });

  it('snaps back when a long drag is eased back toward the centre', () => {
    expect(resolveSwipe(threshold + 20, -300, WIDTH)).toBeNull();
  });

  it('a drag right then a hard flick left reads as a pass', () => {
    expect(resolveSwipe(threshold + 20, -1500, WIDTH)).toBe('pass');
  });
});

describe('project', () => {
  it('is zero at rest and signed with velocity', () => {
    expect(project(0)).toBe(0);
    expect(project(1000)).toBeGreaterThan(0);
    expect(project(-1000)).toBeLessThan(0);
  });
});

describe('rotationFor', () => {
  it('is proportional and clamped', () => {
    expect(rotationFor(0, WIDTH)).toBe(0);
    expect(rotationFor(WIDTH / 2, WIDTH)).toBeCloseTo(MAX_ROTATION_DEG / 2);
    expect(rotationFor(WIDTH * 3, WIDTH)).toBe(MAX_ROTATION_DEG);
    expect(rotationFor(-WIDTH * 3, WIDTH)).toBe(-MAX_ROTATION_DEG);
  });
});
