import { getDatabase } from "./database";

export type CaptureMode = "quick" | "prepared";

export async function readCaptureMode(): Promise<CaptureMode> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM preferences WHERE key = 'capture_mode'",
  );
  return row?.value === "prepared" ? "prepared" : "quick";
}

export async function saveCaptureMode(mode: CaptureMode): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO preferences (key, value) VALUES ('capture_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [mode],
  );
}
