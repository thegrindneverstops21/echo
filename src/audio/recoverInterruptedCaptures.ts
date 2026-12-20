import { AUDIO_EXTENSION } from "../shared/constants";
import { fileNameFromUri } from "../storage/audioFiles";
import { listInterruptedCaptures, markFailed } from "../storage/recordingsRepository";
import { finalizeRecording } from "./finalizeRecording";

export async function recoverInterruptedCaptures(): Promise<void> {
  for (const recording of await listInterruptedCaptures()) {
    try {
      await finalizeRecording({
        id: recording.id,
        recorderUri: null,
        expectedFileName: recording.relativeFilename
          ? fileNameFromUri(recording.relativeFilename)
          : `${recording.id}${AUDIO_EXTENSION}`,
        recovered: true,
      });
    } catch {
      await markFailed(recording.id, Date.now());
    }
  }
}
