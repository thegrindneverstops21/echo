import { getDatabase } from "./database";

export type EchoForm = "Ripple" | "Pulse" | "Bloom";
export const ECHO_FORMS: readonly EchoForm[] = ["Ripple", "Pulse", "Bloom"];
export const ECHO_ACCENTS = {
  sage: { label: "Sage", studio: "#667360", midnight: "#AFB8A6" },
  clay: { label: "Clay", studio: "#865C51", midnight: "#D3A498" },
  slate: { label: "Slate", studio: "#586C78", midnight: "#A7BBC8" },
} as const;
export type EchoAccent = keyof typeof ECHO_ACCENTS;

export interface EchoAppearance { form: EchoForm; accent: EchoAccent }
export const DEFAULT_APPEARANCE: EchoAppearance = { form: "Ripple", accent: "sage" };

export async function readEchoAppearance(): Promise<EchoAppearance> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM preferences WHERE key IN ('echo_form', 'echo_accent')",
  );
  const form = ECHO_FORMS.find((option) => option === rows.find((row) => row.key === "echo_form")?.value);
  const accent = (Object.keys(ECHO_ACCENTS) as EchoAccent[]).find((option) =>
    option === rows.find((row) => row.key === "echo_accent")?.value,
  );
  return { form: form ?? DEFAULT_APPEARANCE.form, accent: accent ?? DEFAULT_APPEARANCE.accent };
}

export async function saveEchoAppearance({ form, accent }: EchoAppearance) {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO preferences (key, value) VALUES ('echo_form', ?), ('echo_accent', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [form, accent],
  );
}
