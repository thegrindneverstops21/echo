import type { ThemeName } from "../theme/tokens";
import { getDatabase } from "./database";

export type ThemePreference = ThemeName | "system";

export async function readThemePreference(): Promise<ThemePreference> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM preferences WHERE key = 'theme'",
  );
  return row?.value === "studio" || row?.value === "midnight" ? row.value : "system";
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO preferences (key, value) VALUES ('theme', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [preference],
  );
}
