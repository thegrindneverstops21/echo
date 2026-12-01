import { getDatabase } from "./database";
import { decodeEchoEnvelope, encodeEchoEnvelope, type EchoEnvelope } from "../audio/echoEnvelope";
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
  purgeAfterMs: number | null;
  envelope: EchoEnvelope | null;
  favourite: boolean;
  bookmarks: number[];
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
  purge_after_ms: number | null;
  echo_envelope: string | null;
  favourite: number;
  bookmarks: string;
}

const COLUMNS =
  "id, title, relative_filename, created_at_ms, duration_ms, file_size_bytes, state, recovered, purge_after_ms, echo_envelope, favourite, bookmarks";

function readBookmarks(payload: string): number[] {
  try {
    const value: unknown = JSON.parse(payload);
    return Array.isArray(value)
      ? value.filter((position): position is number => Number.isSafeInteger(position) && position >= 0)
      : [];
  } catch {
    return [];
  }
}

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
    purgeAfterMs: row.purge_after_ms,
    envelope: decodeEchoEnvelope(row.echo_envelope),
    favourite: row.favourite === 1,
    bookmarks: readBookmarks(row.bookmarks),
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
  envelope?: EchoEnvelope;
  bookmarks?: readonly number[];
}

export async function markReady(facts: ReadyFacts): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE recordings
        SET relative_filename = ?, duration_ms = ?, file_size_bytes = ?,
            updated_at_ms = ?, recovered = ?, echo_envelope = ?, bookmarks = ?, state = 'ready'
      WHERE id = ?`,
    [
      facts.relativeFilename,
      facts.durationMs,
      facts.fileSizeBytes,
      facts.nowMs,
      facts.recovered ? 1 : 0,
      facts.envelope ? encodeEchoEnvelope(facts.envelope) : null,
      JSON.stringify([...new Set(facts.bookmarks?.map((position) => Math.min(position, facts.durationMs)))]),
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
  const expired = await db.getAllAsync<{ id: string }>(
    "SELECT id FROM recordings WHERE state = 'pending_delete' AND purge_after_ms <= ?",
    [Date.now()],
  );
  for (const { id } of expired) {
    const claim = await db.runAsync(
      "UPDATE recordings SET state = 'purging' WHERE id = ? AND state = 'pending_delete' AND purge_after_ms <= ?",
      [id, Date.now()],
    );
    if (claim.changes === 1) {
      // A failed purge remains visible in the archive with a retry action.
      await purgeRecording(id).catch(() => undefined);
    }
  }
  const rows = await db.getAllAsync<RecordingRow>(
    `SELECT ${COLUMNS} FROM recordings WHERE state IN ('ready', 'unavailable', 'pending_delete', 'purging', 'failed') ORDER BY created_at_ms DESC`,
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

const DELETE_UNDO_MS = 5000;

export async function scheduleRecordingDeletion(id: string): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();
  const result = await db.runAsync(
    `UPDATE recordings SET state_before_delete = state, state = 'pending_delete',
       updated_at_ms = ?, purge_after_ms = ?
       WHERE id = ? AND state IN ('ready', 'unavailable', 'failed')`,
    [now, now + DELETE_UNDO_MS, id],
  );
  if (result.changes !== 1) throw new Error("This recording is no longer available.");
}

export async function undoRecordingDeletion(id: string): Promise<boolean> {
  const db = await getDatabase();
  const now = Date.now();
  const result = await db.runAsync(
    `UPDATE recordings SET state = state_before_delete, state_before_delete = NULL,
       purge_after_ms = NULL, updated_at_ms = ?
       WHERE id = ? AND state = 'pending_delete' AND purge_after_ms > ?`,
    [now, id, now],
  );
  return result.changes === 1;
}

export async function purgeRecording(id: string): Promise<void> {
  const db = await getDatabase();
  const recording = await getById(id);
  if (!recording || recording.state !== "purging") return;

  if (recording.relativeFilename) {
    const file = resolveAudioFile(recording.relativeFilename);
    if (file.exists) file.delete();
  }
  await db.runAsync("DELETE FROM recordings WHERE id = ? AND state = 'purging'", [id]);
}

export const MAX_RECORDING_TITLE_LENGTH = 120;

export async function setRecordingFavourite(id: string, favourite: boolean): Promise<void> {
  const db = await getDatabase();
  const result = await db.runAsync(
    "UPDATE recordings SET favourite = ?, updated_at_ms = ? WHERE id = ? AND state = 'ready'",
    [favourite ? 1 : 0, Date.now(), id],
  );
  if (result.changes !== 1) throw new Error("This recording is no longer available.");
}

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
