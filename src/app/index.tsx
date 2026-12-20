import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, SectionList, StyleSheet, View } from "react-native";
import { Screen } from "../shared/ui/Screen";
import { AppText } from "../shared/ui/AppText";
import { ActionSheet } from "../shared/ui/ActionSheet";
import { EchoDock } from "../shared/ui/EchoDock";
import { useReducedMotion } from "../shared/ui/useReducedMotion";
import { StatusBanner } from "../shared/ui/StatusBanner";
import { RecorderPanel } from "../features/recorder/RecorderPanel";
import { PlaybackStrip, RecordingRow } from "../features/player/RecordingRow";
import { CircularSeek } from "../features/player/CircularSeek";
import { MiniPlayer } from "../features/player/MiniPlayer";
import { Icon, IconAction } from "../shared/ui/IconAction";
import { EchoRings } from "../features/recorder/EchoRings";
import { useTheme } from "../theme/ThemeProvider";
import { formatClock, formatDateTime } from "../shared/format";
import { MS_PER_SECOND } from "../shared/constants";
import { useLibrary } from "../features/library/useLibrary";
import { groupRecordingsByDate } from "../features/library/groupRecordingsByDate";
import { ArchiveInput } from "../features/library/ArchiveInput";
import { RenameRecordingDialog } from "../features/library/RenameRecordingDialog";
import { CompactAction } from "../shared/ui/PrimaryAction";
import { readCaptureMode } from "../storage/captureMode";
import { purgeRecording, scheduleRecordingDeletion, setRecordingFavourite, undoRecordingDeletion, type Recording } from "../storage/recordingsRepository";
import { toMessage } from "../shared/errors";
import { useRecorderSession } from "../audio/useRecorderSession";
import { usePlayback } from "../audio/usePlayback";
import { SPACING } from "../theme/tokens";

export default function HomeScreen() {
  const { palette } = useTheme();
  const reduceMotion = useReducedMotion();
  const library = useLibrary();
  const playback = usePlayback();
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [openingRecorder, setOpeningRecorder] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [savedRecording, setSavedRecording] = useState<Recording | null>(null);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const openingRecorderRef = useRef(false);
  const session = useRecorderSession((saved) => {
    setRecorderOpen(false);
    setSavedRecording(saved);
    void library.reload();
  });
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState<Recording | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recording | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [favouriteError, setFavouriteError] = useState<string | null>(null);
  const deleteInFlight = useRef(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const query = search.trim().toLowerCase();
  const recordings = library.items.filter((item) =>
    item.state !== "pending_delete" && (!query || item.title.toLowerCase().includes(query)),
  );
  const pendingDeletes = library.items.filter((item) => item.state === "pending_delete");
  const favourites = recordings.filter((item) => item.state === "ready" && item.favourite);
  const activeRecording = library.items.find((item) =>
    item.state === "ready" && item.id === playback.activeId,
  );

  const toggleFavourite = async (recording: Recording) => {
    setFavouriteError(null);
    try {
      await setRecordingFavourite(recording.id, !recording.favourite);
      await library.reload();
    } catch (cause) {
      setFavouriteError(toMessage(cause));
    }
  };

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
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.archive}>
      <SectionList
        sections={groupRecordingsByDate(recordings)}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={styles.archiveIntro}>
            <View style={styles.archiveHeader}>
              <View accessible accessibilityLabel="Echo" style={styles.wordmark}>
                <AppText variant="meta" style={styles.brand} importantForAccessibility="no">ECH</AppText>
                <View style={styles.wordmarkRing}><EchoRings peaks={[]} color={palette.text} thumbnail /></View>
              </View>
              <IconAction icon="settings"
                label="Settings"
                disabled={openingRecorder}
                onPress={() => router.push("/settings")}
              />
            </View>
            {recorderError ? <StatusBanner message={recorderError} /> : null}
            {playback.error ? <StatusBanner message={playback.error} /> : null}
            {library.error ? <StatusBanner message={library.error} /> : null}
            {favouriteError ? <StatusBanner message={favouriteError} /> : null}
            {undoError ? <StatusBanner message={undoError} /> : null}
            <AppText variant="display" accessibilityRole="header">
              Your echoes
            </AppText>
            <AppText variant="meta" tone="textMuted">
              {recordings.length} {recordings.length === 1 ? "recording" : "recordings"}
            </AppText>
            <View style={[styles.searchField, { backgroundColor: palette.surface }]}>
              <Icon name="search" color={palette.textMuted} size={18} />
              <ArchiveInput
                accessibilityLabel="Search recording titles"
                placeholder="Search recordings"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.searchInput}
              />
              {search ? <IconAction icon="close" label="Clear search" onPress={() => setSearch("")} /> : null}
            </View>
            {favourites.length > 0 ? (
              <View style={styles.favourites}>
                <AppText variant="section" accessibilityRole="header">Favourites</AppText>
                <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.favouriteItems}>
                  {favourites.map((item) => {
                    const playing = playback.activeId === item.id && playback.isPlaying;
                    return (
                      <View key={item.id} style={[styles.favouriteCard, { backgroundColor: palette.surface }]}>
                        <View style={styles.favouriteArt}><EchoRings peaks={item.envelope?.peaks ?? []} thumbnail /></View>
                        <AppText numberOfLines={2}>{item.title}</AppText>
                        <IconAction icon={playing ? "pause" : "play"}
                          label={playing ? "Pause" : "Play"}
                          onPress={() => void playback.toggle(item)}
                        />
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            {!query ? <View style={styles.emptyArt}><EchoRings peaks={[]} /></View> : null}
            <AppText variant="section">{query ? "No matching echoes" : "Room for a first echo"}</AppText>
            <AppText tone="textMuted">{query ? "Try another title or clear the search." : "Tap Record to capture a moment worth keeping."}</AppText>
            {query ? <CompactAction label="Clear search" onPress={() => setSearch("")} /> : null}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <AppText variant="meta" tone="textMuted" accessibilityRole="header" style={styles.dateHeading}>
            {section.title}
          </AppText>
        )}
        renderItem={({ item }) => (
          <RecordingRow
            recording={item}
            isActive={playback.activeId === item.id}
            isPlaying={playback.isPlaying}
            onToggle={() => void playback.toggle(item)}
            onRename={() => setRenaming(item)}
            onFavourite={() => void toggleFavourite(item)}
            onDelete={() => setDeleteTarget(item)}
            deleting={deleting && deleteTarget?.id === item.id}
          />
        )}
      />
      {!keyboardVisible ? <View style={styles.chrome}>
        {pendingDeletes.map((item) => (
          <View key={item.id} style={[styles.undo, { backgroundColor: palette.surface }]}>
            <AppText variant="meta" style={styles.undoTitle} numberOfLines={2} accessibilityLiveRegion="polite">
              {`Removed “${item.title}”`}
            </AppText>
            <CompactAction label="Undo" accessibilityHint={`Restore ${item.title}`} onPress={() => void undoDelete(item.id)} />
          </View>
        ))}
        {pendingDeletes.length === 0 && savedRecording && library.items.some((item) => item.id === savedRecording.id && item.state === "ready") ? (
          <View style={[styles.undo, { backgroundColor: palette.surface }]}>
            <AppText variant="meta" style={styles.undoTitle} accessibilityLiveRegion="polite">Recording saved</AppText>
            <CompactAction label="Rename" onPress={() => { setRenaming(savedRecording); setSavedRecording(null); }} />
            <IconAction icon="close" label="Dismiss saved message" onPress={() => setSavedRecording(null)} />
          </View>
        ) : null}
        {activeRecording ? <MiniPlayer recording={activeRecording} playing={playback.isPlaying}
          position={playback.positionMs} duration={playback.durationMs}
          onExpand={() => setPlayerExpanded(true)} onToggle={() => void playback.toggle(activeRecording)}
          onClose={() => { setPlayerExpanded(false); playback.unload(activeRecording.id); }} /> : null}
        <EchoDock
          start={<View accessible accessibilityRole="tab" accessibilityState={{ selected: true }} accessibilityLabel="Archive" style={styles.dockLabel}>
            <Icon name="archive" color={palette.text} size={20} />
            <AppText variant="meta">Archive</AppText>
          </View>}
          center={<IconAction icon="record" label="Record" tone="signal" disabled={openingRecorder} onPress={() => void openRecorder()} />}
          end={<View style={styles.dockLabel}>
            <IconAction icon="studio" label="Open Studio" disabled={openingRecorder} onPress={() => router.push("/studio")} />
            <AppText variant="meta" tone="textMuted" importantForAccessibility="no" style={styles.studioLabel}>Studio</AppText>
          </View>}
        />
      </View> : null}
      </KeyboardAvoidingView>
      {playerExpanded && activeRecording ? (
        <Modal animationType={reduceMotion ? "none" : "slide"} onRequestClose={() => setPlayerExpanded(false)}>
          <Screen>
            <ScrollView contentContainerStyle={styles.recorderContent}>
              <IconAction icon="down" label="Collapse player" onPress={() => setPlayerExpanded(false)} />
              <CircularSeek
                peaks={activeRecording.envelope?.peaks ?? []}
                positionMs={playback.positionMs}
                durationMs={playback.durationMs}
                bookmarks={activeRecording.bookmarks}
                onSeek={(seconds) => void playback.seek(seconds)}
              />
              <AppText variant="section" accessibilityRole="header" style={styles.playerTitle}>{activeRecording.title}</AppText>
              <AppText variant="meta" tone="textMuted" style={styles.playerTitle}>{formatDateTime(activeRecording.createdAtMs)}</AppText>
              {playback.error ? <StatusBanner message={playback.error} /> : null}
              <PlaybackStrip
                recording={activeRecording}
                positionMs={playback.positionMs}
                playerDurationMs={playback.durationMs}
                onSkip={(direction) => void playback.skip(direction)}
                onSeek={(seconds) => void playback.seek(seconds)}
                playing={playback.isPlaying}
                onToggle={() => void playback.toggle(activeRecording)}
              />
              {activeRecording.bookmarks.length > 0 ? (
                <View style={styles.favourites}>
                  <AppText variant="section" accessibilityRole="header">Bookmarks</AppText>
                  <ScrollView horizontal contentContainerStyle={styles.playerActions}>
                    {activeRecording.bookmarks.map((position, index) => (
                      <CompactAction
                        key={position}
                        label={formatClock(position)}
                        accessibilityHint={`Jump to bookmark ${index + 1}`}
                        disabled={playback.durationMs <= 0}
                        onPress={() => void playback.seek(position / MS_PER_SECOND)}
                      />
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </ScrollView>
          </Screen>
        </Modal>
      ) : null}
      {recorderOpen ? (
        <Modal animationType={reduceMotion ? "none" : "slide"} onRequestClose={closeRecorder}>
          <Screen>
            <ScrollView contentContainerStyle={styles.recorderContent}>
              <View style={styles.recorderHeader}>
                <IconAction icon="back" label="Back to recordings" onPress={closeRecorder}
                  disabled={session.phase === "preparing" || session.phase === "finalising"} />
                <AppText variant="section" accessibilityRole="header">Recorder</AppText>
              </View>
              <RecorderPanel {...session} onStart={startRecording} onPause={session.pause} onResume={session.resume} onStop={() => void session.stop()} />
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
        <ActionSheet onClose={closeDelete}>
              <AppText variant="section" accessibilityRole="header">Delete recording?</AppText>
              <AppText>
                {deleteTarget.state === "purging"
                  ? `Finish permanently deleting “${deleteTarget.title}”.`
                  : `Remove “${deleteTarget.title}”? You’ll have 5 seconds to undo.`}
              </AppText>
              {deleteError ? <StatusBanner message={deleteError} /> : null}
              <View style={styles.search}>
                <CompactAction label="Cancel" onPress={closeDelete} disabled={deleting} />
                <CompactAction
                  destructive
                  label={deleting ? "Deleting…" : "Delete recording"}
                  onPress={() => void confirmDelete()}
                  disabled={deleting}
                />
              </View>
        </ActionSheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  archive: { flex: 1 },
  archiveIntro: { gap: SPACING.sm },
  brand: { letterSpacing: 3 },
  archiveHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: SPACING.sm, marginVertical: SPACING.md },
  wordmark: { flexDirection: "row", alignItems: "center" },
  wordmarkRing: { width: 22 },
  dateHeading: { marginTop: SPACING.md },
  favourites: { gap: SPACING.sm, marginBottom: SPACING.md },
  favouriteItems: { gap: SPACING.md },
  favouriteCard: { width: 128, gap: SPACING.xs, borderRadius: 14, padding: SPACING.sm },
  favouriteArt: { width: 66, alignSelf: "center" },
  undo: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, borderRadius: 12, paddingLeft: SPACING.md, marginTop: SPACING.xs },
  undoTitle: { flex: 1 },
  chrome: { gap: SPACING.xs, paddingTop: SPACING.xs, paddingBottom: SPACING.sm },
  dockLabel: { alignItems: "center" },
  studioLabel: { marginTop: -SPACING.xs },
  playerActions: { flexDirection: "row", gap: SPACING.xs },
  playerTitle: { textAlign: "center" },
  recorderHeader: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  recorderContent: { gap: SPACING.md, paddingVertical: SPACING.lg },
  search: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm, marginBottom: SPACING.md },
  searchField: { flexDirection: "row", alignItems: "center", paddingLeft: SPACING.md, borderRadius: 14, marginVertical: SPACING.sm },
  searchInput: { flex: 1, minWidth: 0, borderWidth: 0 },
  empty: { gap: SPACING.sm, alignItems: "flex-start", paddingVertical: SPACING.xl },
  emptyArt: { width: 84 },
});
