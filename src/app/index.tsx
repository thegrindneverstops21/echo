import { useRef, useState } from "react";
import { router } from "expo-router";
import { Alert, FlatList, Modal, ScrollView, StyleSheet, View } from "react-native";
import { Screen } from "../shared/ui/Screen";
import { AppText } from "../shared/ui/AppText";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { RecorderPanel } from "../features/recorder/RecorderPanel";
import { RecordingRow } from "../features/player/RecordingRow";
import { useLibrary } from "../features/library/useLibrary";
import { ArchiveInput } from "../features/library/ArchiveInput";
import { RenameRecordingDialog } from "../features/library/RenameRecordingDialog";
import { CompactAction, PrimaryAction } from "../shared/ui/PrimaryAction";
import { readCaptureMode } from "../storage/captureMode";
import { purgeRecording, scheduleRecordingDeletion, undoRecordingDeletion, type Recording } from "../storage/recordingsRepository";
import { toMessage } from "../shared/errors";
import { useRecorderSession } from "../audio/useRecorderSession";
import { usePlayback } from "../audio/usePlayback";
import { SPACING } from "../theme/tokens";

export default function HomeScreen() {
  const library = useLibrary();
  const playback = usePlayback();
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [openingRecorder, setOpeningRecorder] = useState(false);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const openingRecorderRef = useRef(false);
  const session = useRecorderSession(() => {
    setRecorderOpen(false);
    void library.reload();
  });
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState<Recording | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recording | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  const deleteInFlight = useRef(false);
  const query = search.trim().toLowerCase();
  const recordings = library.items.filter((item) =>
    item.state !== "pending_delete" && (!query || item.title.toLowerCase().includes(query)),
  );
  const pendingDeletes = library.items.filter((item) => item.state === "pending_delete");

  const startRecording = () => {
    playback.pause();
    void session.start();
  };

  const openRecorder = async () => {
    if (openingRecorderRef.current) return;
    openingRecorderRef.current = true;
    setOpeningRecorder(true);
    setRecorderError(null);
    try {
      const mode = await readCaptureMode();
      session.reset();
      setRecorderOpen(true);
      if (mode === "quick") startRecording();
    } catch (cause) {
      setRecorderError(toMessage(cause));
    } finally {
      openingRecorderRef.current = false;
      setOpeningRecorder(false);
    }
  };

  const closeRecorder = () => {
    if (session.phase === "idle") setRecorderOpen(false);
    if (session.phase === "recording" || session.phase === "paused") {
      Alert.alert("Stop and save?", "Your recording will be saved to the archive.", [
        { text: session.phase === "paused" ? "Stay paused" : "Keep recording", style: "cancel" },
        { text: "Stop and save", onPress: () => void session.stop() },
      ]);
    }
  };

  const closeDelete = () => {
    if (deleteInFlight.current) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      playback.unload(deleteTarget.id);
      if (deleteTarget.state === "purging") {
        await purgeRecording(deleteTarget.id);
      } else {
        setUndoError(null);
        await scheduleRecordingDeletion(deleteTarget.id);
      }
      await library.reload();
      setDeleteTarget(null);
    } catch (cause) {
      setDeleteError(toMessage(cause));
      await library.reload();
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  };

  const undoDelete = async (id: string) => {
    setUndoError(null);
    try {
      if (!(await undoRecordingDeletion(id))) {
        setUndoError("The undo window has closed.");
      }
    } catch (cause) {
      setUndoError(toMessage(cause));
    } finally {
      await library.reload();
    }
  };

  return (
    <Screen>
      {undoError ? <StatusBanner message={undoError} /> : null}
      {pendingDeletes.map((item) => (
        <View key={item.id} style={styles.undo}>
          <AppText style={styles.undoTitle} numberOfLines={2} accessibilityLiveRegion="polite">
            {`Removed “${item.title}”`}
          </AppText>
          <CompactAction label="Undo" accessibilityHint={`Restore ${item.title}`} onPress={() => void undoDelete(item.id)} />
        </View>
      ))}
      <FlatList
        data={recordings}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            <AppText variant="display">ECHO</AppText>
            <CompactAction
              label="Settings"
              disabled={openingRecorder}
              onPress={() => router.push("/settings")}
            />
            <View style={styles.recordAction}>
              <PrimaryAction kind="record" label="Record" disabled={openingRecorder} onPress={() => void openRecorder()} />
            </View>
            {recorderError ? <StatusBanner message={recorderError} /> : null}
            {playback.error ? <StatusBanner message={playback.error} /> : null}
            {library.error ? <StatusBanner message={library.error} /> : null}
            <AppText variant="section" style={styles.heading}>
              Recordings
            </AppText>
            <View style={styles.search}>
              <ArchiveInput
                accessibilityLabel="Search recording titles"
                placeholder="Search recordings"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.searchInput}
              />
              {search ? <CompactAction label="Clear search" onPress={() => setSearch("")} /> : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <AppText tone="textMuted">
            {query ? "No recordings match your search." : "No recordings yet. Press Record to capture your first one."}
          </AppText>
        }
        renderItem={({ item }) => (
          <RecordingRow
            recording={item}
            isActive={playback.activeId === item.id}
            isPlaying={playback.isPlaying}
            positionMs={playback.positionMs}
            playerDurationMs={playback.durationMs}
            onToggle={() => void playback.toggle(item)}
            onRename={() => setRenaming(item)}
            onDelete={() => setDeleteTarget(item)}
            deleting={deleting && deleteTarget?.id === item.id}
            onSkip={(direction) => void playback.skip(direction)}
            onSeek={(seconds) => void playback.seek(seconds)}
          />
        )}
      />
      {recorderOpen ? (
        <Modal animationType="slide" onRequestClose={closeRecorder}>
          <Screen>
            <ScrollView contentContainerStyle={styles.recorderContent}>
              <AppText variant="display" accessibilityRole="header">Recorder</AppText>
              {session.phase === "idle" ? (
                <CompactAction label="Back to recordings" onPress={closeRecorder} />
              ) : null}
              <RecorderPanel {...session} onStart={startRecording} onResume={session.resume} onStop={() => void session.stop()} />
            </ScrollView>
          </Screen>
        </Modal>
      ) : null}
      {renaming ? (
        <RenameRecordingDialog
          recording={renaming}
          onClose={() => setRenaming(null)}
          onSaved={() => {
            setRenaming(null);
            void library.reload();
          }}
        />
      ) : null}
      {deleteTarget ? (
        <Modal animationType="slide" onRequestClose={closeDelete}>
          <Screen>
            <View style={styles.deleteContent}>
              <AppText variant="section">Delete recording?</AppText>
              <AppText>
                {deleteTarget.state === "purging"
                  ? `Finish permanently deleting “${deleteTarget.title}”.`
                  : `Remove “${deleteTarget.title}”? You’ll have 5 seconds to undo.`}
              </AppText>
              {deleteError ? <StatusBanner message={deleteError} /> : null}
              <View style={styles.search}>
                <CompactAction label="Cancel" onPress={closeDelete} disabled={deleting} />
                <CompactAction
                  label={deleting ? "Deleting…" : "Delete recording"}
                  onPress={() => void confirmDelete()}
                  disabled={deleting}
                />
              </View>
            </View>
          </Screen>
        </Modal>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: SPACING.sm },
  undo: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, paddingVertical: SPACING.xs },
  undoTitle: { flex: 1 },
  recordAction: { marginVertical: SPACING.lg },
  recorderContent: { gap: SPACING.md, paddingVertical: SPACING.lg },
  search: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm, marginBottom: SPACING.md },
  searchInput: { flex: 1, minWidth: 120 },
  deleteContent: { gap: SPACING.md },
});
