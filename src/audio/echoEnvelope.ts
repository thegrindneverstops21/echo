import { METER_FLOOR_DB } from "../shared/constants";
import type { MeterSample } from "./meterSummary";

const MAX_RINGS = 12;
const INITIAL_RING_MS = 1000;

export interface EchoEnvelope {
  spanMs: number;
  peaks: (number | null)[];
}

export const EMPTY_ENVELOPE: EchoEnvelope = { spanMs: INITIAL_RING_MS, peaks: [] };

export function appendEchoSample(
  envelope: EchoEnvelope,
  { timeMs, db }: MeterSample,
): EchoEnvelope {
  if (!Number.isFinite(timeMs) || timeMs < 0) return envelope;
  let { spanMs, peaks } = envelope;
  while (timeMs / spanMs >= MAX_RINGS) {
    const merged: (number | null)[] = [];
    for (let i = 0; i < peaks.length; i += 2) {
      merged.push(mergePeaks(peaks[i], peaks[i + 1] ?? null));
    }
    peaks = merged;
    spanMs *= 2;
  }
  const index = Math.floor(timeMs / spanMs);
  const next = [...peaks];
  while (next.length <= index) next.push(null);
  const level = db !== null && Number.isFinite(db)
    ? Math.min(1, Math.max(0, (db - METER_FLOOR_DB) / -METER_FLOOR_DB))
    : null;
  next[index] = mergePeaks(next[index], level);
  return { spanMs, peaks: next };
}

function mergePeaks(first: number | null, second: number | null): number | null {
  if (first === null) return second;
  if (second === null) return first;
  return Math.max(first, second);
}
