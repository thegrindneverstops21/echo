import { formatLocalDate } from "../../shared/format";
import type { Recording } from "../../storage/recordingsRepository";

export function groupRecordingsByDate(recordings: readonly Recording[]) {
  const sections = new Map<string, { key: string; title: string; data: Recording[] }>();
  for (const recording of recordings) {
    const date = new Date(recording.createdAtMs);
    const key = date.toDateString();
    const existing = sections.get(key);
    if (existing) {
      existing.data.push(recording);
    } else {
      sections.set(key, { key, title: formatLocalDate(recording.createdAtMs), data: [recording] });
    }
  }
  return [...sections.values()];
}
