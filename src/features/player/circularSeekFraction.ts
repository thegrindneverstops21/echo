const FULL_TURN = 2 * Math.PI;

export function circularSeekFraction(x: number, y: number, size: number): number | null {
  if (!Number.isFinite(size) || size <= 0) return null;
  const dx = x - size / 2;
  const dy = y - size / 2;
  const radius = Math.hypot(dx, dy);
  if (!Number.isFinite(radius) || radius < size * 0.32 || radius > size * 0.55) {
    return null;
  }
  return ((Math.atan2(dx, -dy) + FULL_TURN) % FULL_TURN) / FULL_TURN;
}
