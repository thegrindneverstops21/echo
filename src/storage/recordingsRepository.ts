import { getDatabase } from "./database";
import { inspectAudioFile, resolveAudioFile } from "./audioFiles";

export type RecordingState =
  | "capturing"
  | "saving"
  | "ready"
  | "unavailable"
  | "failed"
  | "pending_delete"
  | "purging";

export interface Recording {
  id: string;
  title: string;
  relativeFilename: string | null;
  createdAtMs: number;
  durationMs: number | null;
  fileSizeBytes: number | null;
  state: RecordingState;
  recovered: boolean;
}

interface RecordingRow {
  id: string;
  title: string;
  relative_filename: string | null;
  created_at_ms: number;
  duration_ms: number | null;
  file_size_bytes: number | null;
  state: RecordingState;
  recovered: number;
}

const COLUMNS =
  "id, title, relative_filename, created_at_ms, duration_ms, file_size_bytes, state, recovered";

function toRecording(row: RecordingRow): Recording {
  return {
    id: row.id,
    title: row.title,
    relativeFilename: row.relative_filename,
    createdAtMs: row.created_at_ms,
    durationMs: row.duration_ms,
    fileSizeBytes: row.file_size_bytes,
    state: row.state,
    recovered: row.recovered === 1,
  };
}

export interface NewCapture {
  id: string;
  title: string;
  relativeFilename: string;
  nowMs: number;
}

export async function insertCapturing(input: NewCapture): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO recordings (id, title, relative_filename, created_at_ms, updated_at_ms, state)
     VALUES (?, ?, ?, ?, ?, 'capturing')`,
    [input.id, input.title, input.relativeFilename, input.nowMs, input.nowMs],
  );
}

export interface ReadyFacts {
  id: string;
  relativeFilename: string;
  durationMs: number;
  fileSizeBytes: number;
  nowMs: number;
  recovered?: boolean;
}

export async function markReady(facts: ReadyFacts): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE recordings
        SET relative_filename = ?, duration_ms = ?, file_size_bytes = ?,
            updated_at_ms = ?, recovered = ?, state = 'ready'
      WHERE id = ?`,
    [
      facts.relativeFilename,
      facts.durationMs,
      facts.fileSizeBytes,
      facts.nowMs,
      facts.recovered ? 1 : 0,
      facts.id,
    ],
  );
}

// Keeps the row and any audio file. Recovery is handled by a later checkpoint.
export async function markFailed(id: string, nowMs: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE recordings SET state = 'failed', updated_at_ms = ? WHERE id = ?`,
    [nowMs, id],
  );
}

export async function getById(id: string): Promise<Recording | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<RecordingRow>(
    `SELECT ${COLUMNS} FROM recordings WHERE id = ?`,
    [id],
  );
  return row ? toRecording(row) : null;
}

export async function listArchive(): Promise<Recording[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RecordingRow>(
    `SELECT ${COLUMNS} FROM recordings WHERE state IN ('ready', 'unavailable', 'purging', 'failed') ORDER BY created_at_ms DESC`,
  );
  return rows.map((row) => {
    const recording = toRecording(row);
    if (recording.state === "ready") {
      const path = recording.relativeFilename;
      if (!path || !inspectAudioFile(path).exists) {
        recording.state = "unavailable";
      }
    }
    return recording;
  });
}

export async function listInterruptedCaptures(): Promise<Recording[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RecordingRow>(
    `SELECT ${COLUMNS} FROM recordings WHERE state IN ('capturing', 'saving')`,
  );
  return rows.map(toRecording);
}

export async function deleteRecording(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE recordings SET state = 'purging', updated_at_ms = ? WHERE id = ? AND state IN ('ready', 'unavailable', 'failed')",
    [Date.now(), id],
  );
  const recording = await getById(id);
  if (!recording || recording.state !== "purging") return;

  if (recording.relativeFilename) {
    const file = resolveAudioFile(recording.relativeFilename);
    if (file.exists) file.delete();
  }
  await db.runAsync("DELETE FROM recordings WHERE id = ? AND state = 'purging'", [id]);
}

export const MAX_RECORDING_TITLE_LENGTH = 120;

export async function renameRecording(id: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed || trimmed.length > MAX_RECORDING_TITLE_LENGTH) {
    throw new Error("Enter a title between 1 and 120 characters.");
  }

  const db = await getDatabase();
  const result = await db.runAsync(
    "UPDATE recordings SET title = ?, updated_at_ms = ? WHERE id = ? AND state IN ('ready', 'unavailable', 'failed')",
    [trimmed, Date.now(), id],
  );
  if (result.changes !== 1) throw new Error("This recording is no longer available.");
}
