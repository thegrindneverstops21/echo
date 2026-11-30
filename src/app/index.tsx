import { useRef, useState } from "react";
import { router } from "expo-router";
import { FlatList, Modal, StyleSheet, View } from "react-native";
import { Screen } from "../shared/ui/Screen";
import { AppText } from "../shared/ui/AppText";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { RecorderPanel } from "../features/recorder/RecorderPanel";
import { RecordingRow } from "../features/player/RecordingRow";
import { useLibrary } from "../features/library/useLibrary";
import { ArchiveInput } from "../features/library/ArchiveInput";
import { RenameRecordingDialog } from "../features/library/RenameRecordingDialog";
import { CompactAction } from "../shared/ui/PrimaryAction";
import { deleteRecording, type Recording } from "../storage/recordingsRepository";
import { toMessage } from "../shared/errors";
import { useRecorderSession } from "../audio/useRecorderSession";
import { usePlayback } from "../audio/usePlayback";
import { SPACING } from "../theme/tokens";

export default function HomeScreen() {
  const library = useLibrary();
  const playback = usePlayback();
  const session = useRecorderSession(() => void library.reload());
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState<Recording | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recording | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteInFlight = useRef(false);
  const query = search.trim().toLowerCase();
  const recordings = query
    ? library.items.filter((item) => item.title.toLowerCase().includes(query))
    : library.items;

  const startRecording = () => {
    playback.pause();
    void session.start();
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
      await deleteRecording(deleteTarget.id);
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

  return (
    <Screen>
      <FlatList
        data={recordings}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            <AppText variant="display">ECHO</AppText>
            <CompactAction
              label="Settings"
              disabled={session.phase !== "idle"}
              onPress={() => router.push("/settings")}
            />
            <RecorderPanel
              {...session}
              onStart={startRecording}
              onStop={() => void session.stop()}
            />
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
              <AppText>{`“${deleteTarget.title}” will be permanently deleted.`}</AppText>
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
  search: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm, marginBottom: SPACING.md },
  searchInput: { flex: 1, minWidth: 120 },
  deleteContent: { gap: SPACING.md },
});
