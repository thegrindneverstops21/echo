import { METER_FLOOR_DB } from "../shared/constants";
import type { MeterSample } from "./meterSummary";

const MAX_RINGS = 12;
const INITIAL_RING_MS = 1000;

export interface EchoEnvelope {
  spanMs: number;
  peaks: (number | null)[];
}

export const EMPTY_ENVELOPE: EchoEnvelope = { spanMs: INITIAL_RING_MS, peaks: [] };

export function encodeEchoEnvelope(envelope: EchoEnvelope): string | null {
  if (!envelope.peaks.some((peak) => peak !== null)) return null;
  return JSON.stringify({ version: 1, ...envelope });
}

export function decodeEchoEnvelope(payload: string | null): EchoEnvelope | null {
  if (!payload) return null;
  try {
    const value = JSON.parse(payload);
    if (
      value?.version === 1 &&
      Number.isSafeInteger(value.spanMs) &&
      value.spanMs >= INITIAL_RING_MS &&
      Array.isArray(value.peaks) &&
      value.peaks.length <= MAX_RINGS &&
      value.peaks.some((peak: unknown) => peak !== null) &&
      value.peaks.every((peak: unknown) =>
        peak === null || (typeof peak === "number" && peak >= 0 && peak <= 1),
      )
    ) {
      return { spanMs: value.spanMs, peaks: value.peaks };
    }
  } catch {
    return null;
  }
  return null;
}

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
