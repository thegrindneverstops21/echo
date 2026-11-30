import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { toMessage } from "../../shared/errors";
import { listArchive, type Recording } from "../../storage/recordingsRepository";

export function useLibrary() {
  const [items, setItems] = useState<Recording[]>([]);
  const [error, setError] = useState<string | null>(null);
  const revision = useRef(0);

  const reload = useCallback(() => {
    const request = ++revision.current;
    return listArchive().then(
      (recordings) => {
        if (request !== revision.current) return;
        setItems(recordings);
        setError(null);
      },
      (cause) => {
        if (request === revision.current) setError(toMessage(cause));
      },
    );
  }, []);

  useEffect(() => {
    void reload();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reload();
    });
    return () => subscription.remove();
  }, [reload]);

  useEffect(() => {
    const deadline = items.reduce((next, item) =>
      item.state === "pending_delete" && item.purgeAfterMs !== null
        ? Math.min(next, item.purgeAfterMs)
        : next,
    Infinity);
    if (!Number.isFinite(deadline)) return;
    const delay = Math.min(2_147_483_647, Math.max(0, deadline - Date.now()));
    const timer = setTimeout(() => void reload(), delay);
    return () => clearTimeout(timer);
  }, [items, reload]);

  return { items, error, reload };
}
