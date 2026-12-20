import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useAudioRecorder } from "expo-audio";
import { randomUUID } from "expo-crypto";
import { toMessage } from "../shared/errors";
import { markFailed, type Recording } from "../storage/recordingsRepository";
import { beginCapture, endCapture } from "./captureSession";
import {
  summariseMetering,
  type MeterSample,
  type MeterSummary,
} from "./meterSummary";
import { ensureMicAccess, type MicAccess } from "./permissions";
import { RECORDING_OPTIONS } from "./recordingOptions";
import { useMeterPolling } from "./useMeterPolling";
import { appendEchoSample, EMPTY_ENVELOPE } from "./echoEnvelope";

export type RecorderPhase = "idle" | "preparing" | "recording" | "paused" | "finalising";

export interface SessionError {
  message: string;
  canOpenSettings: boolean;
}

const PERMISSION_COPY: Record<Exclude<MicAccess, "granted">, SessionError> = {
  denied: {
    message:
      "Microphone access was denied. ECHO needs it to record. Press Record to ask again.",
    canOpenSettings: false,
  },
  blocked: {
    message:
      "Microphone access is blocked. Turn it on for ECHO in system settings, then come back.",
    canOpenSettings: true,
  },
};

export function useRecorderSession(onSaved: (recording: Recording) => void) {
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [levelDb, setLevelDb] = useState<number | null>(null);
  const [error, setError] = useState<SessionError | null>(null);
  const [summary, setSummary] = useState<MeterSummary | null>(null);
  const [envelope, setEnvelope] = useState(EMPTY_ENVELOPE);
  const envelopeRef = useRef(EMPTY_ENVELOPE);
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  const bookmarksRef = useRef<number[]>([]);
  const phaseRef = useRef<RecorderPhase>("idle");
  const busyRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const samplesRef = useRef<MeterSample[]>([]);

  const moveTo = useCallback((next: RecorderPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const onSample = useCallback((sample: MeterSample) => {
    if (phaseRef.current !== "recording") return;
    samplesRef.current.push(sample);
    setElapsedMs(sample.timeMs);
    setLevelDb(sample.db);
    envelopeRef.current = appendEchoSample(envelopeRef.current, sample);
    setEnvelope(envelopeRef.current);
  }, []);
  const onInterrupted = useCallback(() => {
    if (phaseRef.current !== "recording") return;
    setLevelDb(null);
    moveTo("paused");
    setError({
      message: "Recording was interrupted. Resume if available, or stop and save.",
      canOpenSettings: false,
    });
  }, [moveTo]);
  useMeterPolling(recorder, phase === "recording", onSample, onInterrupted);

  const pauseForBackground = useCallback(() => {
    if (phaseRef.current !== "recording") return;
    try {
      if (recorder.getStatus().isRecording) recorder.pause();
    } catch {
      setError({
        message: "Echo could not pause recording. Return to Echo and stop to save.",
        canOpenSettings: false,
      });
      return;
    }
    onInterrupted();
  }, [recorder, onInterrupted]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") pauseForBackground();
    });
    return () => subscription.remove();
  }, [pauseForBackground]);

  const pause = () => {
    if (busyRef.current || phaseRef.current !== "recording") return;
    try {
      recorder.pause();
      if (recorder.getStatus().isRecording) return;
      setLevelDb(null);
      setError(null);
      moveTo("paused");
    } catch (cause) {
      setError({ message: toMessage(cause), canOpenSettings: false });
    }
  };

  const resume = () => {
    if (busyRef.current || phaseRef.current !== "paused") return;
    try {
      const status = recorder.getStatus();
      if (!status.canRecord || status.mediaServicesDidReset) {
        setError({ message: "This recording cannot resume. Stop and save to keep available audio.", canOpenSettings: false });
        return;
      }
      recorder.record();
      setError(null);
      moveTo("recording");
    } catch (cause) {
      setError({ message: toMessage(cause), canOpenSettings: false });
    }
  };

  const fail = useCallback(
    async (cause: unknown) => {
      setError({ message: toMessage(cause), canOpenSettings: false });
      moveTo("idle");
      const id = sessionIdRef.current;
      if (id) await markFailed(id, Date.now()).catch(() => undefined);
    },
    [moveTo],
  );

  const start = useCallback(async () => {
    if (busyRef.current || phaseRef.current !== "idle") return;
    busyRef.current = true;
    sessionIdRef.current = null;
    setError(null);
    setSummary(null);
    try {
      moveTo("preparing");
      const access = await ensureMicAccess();
      if (access !== "granted") {
        setError(PERMISSION_COPY[access]);
        moveTo("idle");
        return;
      }
      const id = randomUUID();
      sessionIdRef.current = id;
      samplesRef.current = [];
      bookmarksRef.current = [];
      setBookmarks([]);
      setElapsedMs(0);
      envelopeRef.current = EMPTY_ENVELOPE;
      setEnvelope(EMPTY_ENVELOPE);
      await beginCapture(recorder, id);
      moveTo("recording");
      if (AppState.currentState === "background") pauseForBackground();
    } catch (cause) {
      await fail(cause);
    } finally {
      busyRef.current = false;
    }
  }, [recorder, moveTo, fail, pauseForBackground]);

  const stop = useCallback(async () => {
    const id = sessionIdRef.current;
    const canStop = phaseRef.current === "recording" || phaseRef.current === "paused";
    if (busyRef.current || !canStop || !id) return;
    busyRef.current = true;
    moveTo("finalising");
    try {
      const saved = await endCapture(recorder, id, envelopeRef.current, bookmarksRef.current);
      setSummary(summariseMetering(samplesRef.current));
      moveTo("idle");
      onSaved(saved);
    } catch (cause) {
      await fail(cause);
    } finally {
      busyRef.current = false;
    }
  }, [recorder, moveTo, fail, onSaved]);

  const reset = () => {
    setElapsedMs(0);
    setLevelDb(null);
    setError(null);
    setSummary(null);
    envelopeRef.current = EMPTY_ENVELOPE;
    setEnvelope(EMPTY_ENVELOPE);
    bookmarksRef.current = [];
    setBookmarks([]);
  };

  const mark = () => {
    if (phaseRef.current !== "recording" || bookmarksRef.current.length >= 100) return;
    const status = recorder.getStatus();
    if (!status.isRecording || !Number.isFinite(status.durationMillis)) return;
    const position = Math.max(0, Math.round(status.durationMillis));
    if (bookmarksRef.current.at(-1) === position) return;
    bookmarksRef.current = [...bookmarksRef.current, position];
    setBookmarks(bookmarksRef.current);
  };

  return { phase, elapsedMs, levelDb, error, summary, envelope, bookmarkCount: bookmarks.length, start, pause, resume, stop, reset, mark };
}
