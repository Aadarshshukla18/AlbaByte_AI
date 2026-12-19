import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  TextInput,
  StyleSheet,
  Alert,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {
  ArrowLeft,
  Palette,
  Volume2,
  Shield,
  Bell,
  Keyboard,
  RotateCcw,
  Trash2,
  Download,
} from "lucide-react-native";
import {
  useSettings,
  ACCENT_PRESETS,
  AccentId,
  AppearanceMode,
  ShortcutAction,
} from "../../src/context/SettingsContext";
import { useAuth } from "../../src/context/AuthContext";
import { useWorkspace } from "../../src/context/WorkspaceContext";
import { speakAssistantReply, stopSpeech } from "../../src/lib/voiceUtils";

const VOICE_LANGUAGES = [
  { code: "en-IN", label: "English (India)" },
  { code: "en-US", label: "English (US)" },
  { code: "hi-IN", label: "Hindi (India)" },
];

const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  newChat: "New Chat",
  searchChats: "Search Chats",
  focusInput: "Focus Message Input",
  sendMessage: "Send Message",
  newLine: "New Line",
  stopGeneration: "Stop Generation",
  toggleSidebar: "Toggle Sidebar",
};

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { chats, projects, startNewChat } = useWorkspace();
  const {
    settings,
    palette,
    notificationPermission,
    updateSettings,
    updateShortcut,
    resetShortcuts,
    requestNotificationPermission,
  } = useSettings();

  const [voices, setVoices] = useState<Speech.Voice[]>([]);
  const [testingSpeech, setTestingSpeech] = useState(false);

  useEffect(() => {
    void Speech.getAvailableVoicesAsync()
      .then((list) => {
        const filtered = list
          .filter(
            (v) =>
              v.language?.startsWith("en") || v.language?.startsWith("hi")
          )
          .slice(0, 8);
        setVoices(filtered);
      })
      .catch(() => {});
  }, []);

  const handleTestVoice = () => {
    if (testingSpeech) {
      stopSpeech();
      setTestingSpeech(false);
      return;
    }
    setTestingSpeech(true);
    speakAssistantReply({
      text: "Hello! AlbaByte voice playback is active and ready.",
      language: settings.voiceLanguage,
      voice: settings.ttsVoiceId,
      rate: settings.ttsRate,
      onDone: () => setTestingSpeech(false),
    });
  };

  const handleExportAllData = async () => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        user: { id: user?.id, email: user?.email, full_name: user?.full_name },
        chatsCount: chats.length,
        projectsCount: projects.length,
        chats,
        projects,
      };
      const dest = `${FileSystem.cacheDirectory}albabyte_account_export.json`;
      await FileSystem.writeAsStringAsync(dest, JSON.stringify(payload, null, 2), {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(dest, {
          mimeType: "application/json",
          dialogTitle: "Export AlbaByte Data",
        });
      }
    } catch (e: any) {
      Alert.alert("Export failed", e?.message || "Could not export data.");
    }
  };

  const handleAccountDeletionRequest = () => {
    Alert.alert(
      "Request Account Deletion",
      "This will open a deletion request for your AlbaByte account and sign you out of this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Request Deletion",
          style: "destructive",
          onPress: async () => {
            const subject = encodeURIComponent(
              `AlbaByte Account Deletion Request (${user?.email || ""})`
            );
            const body = encodeURIComponent(
              `Please delete my AlbaByte account and associated data.\nUser ID: ${user?.id || ""}\nEmail: ${user?.email || ""}`
            );
            await Linking.openURL(
              `mailto:support@corex-ai.app?subject=${subject}&body=${body}`
            ).catch(() => {});
            await signOut();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      edges={["top", "bottom"]}
    >
      {/* Header */}
      <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <ArrowLeft size={18} color={palette.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          AlbaByte Settings
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 1. APPEARANCE */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHead}>
            <Palette size={16} color={palette.accentSecondary} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Appearance
            </Text>
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Theme Mode
          </Text>
          <View style={styles.pillRow}>
            {(["dark", "light", "system"] as AppearanceMode[]).map((mode) => {
              const active = settings.appearanceMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  onPress={() => updateSettings({ appearanceMode: mode })}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: active
                        ? palette.accentSecondary
                        : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: active ? "700" : "500",
                      color: active ? palette.accentSecondary : palette.text,
                      textTransform: "capitalize",
                    }}
                  >
                    {mode}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Accent Color
          </Text>
          <View style={styles.pillRow}>
            {(Object.keys(ACCENT_PRESETS) as AccentId[]).map((id) => {
              const preset = ACCENT_PRESETS[id];
              const active = settings.accentId === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => updateSettings({ accentId: id })}
                  style={[
                    styles.accentChip,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: active ? preset.primary : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: preset.primary },
                    ]}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      color: palette.text,
                      fontWeight: active ? "700" : "500",
                    }}
                  >
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 2. VOICE & AUDIO */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHead}>
            <Volume2 size={16} color={palette.accentSecondary} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Voice &amp; Audio
            </Text>
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Speech Language
          </Text>
          <View style={styles.pillRow}>
            {VOICE_LANGUAGES.map((lang) => {
              const active = settings.voiceLanguage === lang.code;
              return (
                <TouchableOpacity
                  key={lang.code}
                  onPress={() => updateSettings({ voiceLanguage: lang.code })}
                  style={[
                    styles.choicePill,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: active
                        ? palette.accentSecondary
                        : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      color: active ? palette.accentSecondary : palette.text,
                      fontWeight: active ? "700" : "500",
                    }}
                  >
                    {lang.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {voices.length > 0 && (
            <>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                TTS Voice
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {voices.map((v) => {
                    const active = settings.ttsVoiceId === v.identifier;
                    return (
                      <TouchableOpacity
                        key={v.identifier}
                        onPress={() =>
                          updateSettings({ ttsVoiceId: v.identifier })
                        }
                        style={[
                          styles.choicePill,
                          {
                            backgroundColor: palette.surfaceElevated,
                            borderColor: active
                              ? palette.accentPrimary
                              : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: active
                              ? palette.accentPrimary
                              : palette.textSecondary,
                          }}
                        >
                          {v.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </>
          )}

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                Auto-playback AI replies
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                Automatically read responses aloud when streaming completes
              </Text>
            </View>
            <Switch
              value={settings.autoPlayback}
              onValueChange={(val) => updateSettings({ autoPlayback: val })}
              trackColor={{ false: "#334155", true: palette.accentPrimary }}
            />
          </View>

          <TouchableOpacity
            onPress={handleTestVoice}
            style={[
              styles.actionBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <Volume2 size={15} color={palette.accentSecondary} />
            <Text style={[styles.actionBtnText, { color: palette.text }]}>
              {testingSpeech ? "Stop Voice Test" : "Test Voice Playback"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 3. DATA & PRIVACY */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHead}>
            <Shield size={16} color={palette.accentSecondary} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Data &amp; Privacy
            </Text>
          </View>

          <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
            {chats.length} synced chat(s) • {projects.length} project(s). Use
            Temporary Chat from the top bar for off-the-record sessions.
          </Text>

          <TouchableOpacity
            onPress={() => void handleExportAllData()}
            style={[
              styles.actionBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <Download size={15} color={palette.accentSecondary} />
            <Text style={[styles.actionBtnText, { color: palette.text }]}>
              Export Account Data (JSON)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              startNewChat(null);
              router.back();
            }}
            style={[
              styles.actionBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <RotateCcw size={15} color={palette.textSecondary} />
            <Text style={[styles.actionBtnText, { color: palette.text }]}>
              Clear Active Chat View
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleAccountDeletionRequest}
            style={[
              styles.actionBtn,
              {
                backgroundColor: "rgba(239, 68, 68, 0.12)",
                borderColor: "rgba(239, 68, 68, 0.35)",
              },
            ]}
          >
            <Trash2 size={15} color={palette.danger} />
            <Text style={[styles.actionBtnText, { color: palette.danger }]}>
              Request Account Deletion
            </Text>
          </TouchableOpacity>
        </View>

        {/* 4. NOTIFICATIONS */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHead}>
            <Bell size={16} color={palette.accentSecondary} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Notifications
            </Text>
          </View>

          <View style={styles.permRow}>
            <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
              Device permission: {notificationPermission}
            </Text>
            {notificationPermission !== "granted" && (
              <TouchableOpacity
                onPress={() => void requestNotificationPermission()}
                style={[
                  styles.smallPill,
                  { backgroundColor: palette.accentPrimary },
                ]}
              >
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#fff" }}>
                  Enable
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {(
            [
              { key: "notifyTaskCompletion", label: "Task Completion" },
              { key: "notifyReminders", label: "Reminders" },
              { key: "notifyUpdates", label: "Important Updates" },
              { key: "notifyBackgroundStatus", label: "Background Task Status" },
              { key: "notifyAnnouncements", label: "Product Announcements" },
            ] as const
          ).map((item) => (
            <View key={item.key} style={styles.switchRow}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {item.label}
              </Text>
              <Switch
                value={settings[item.key]}
                onValueChange={(val) => updateSettings({ [item.key]: val })}
                trackColor={{ false: "#334155", true: palette.accentPrimary }}
              />
            </View>
          ))}
        </View>

        {/* 5. KEYBOARD SHORTCUTS */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeadBetween}>
            <View style={styles.sectionHead}>
              <Keyboard size={16} color={palette.accentSecondary} />
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Keyboard Shortcuts
              </Text>
            </View>
            <TouchableOpacity onPress={resetShortcuts}>
              <Text
                style={{
                  fontSize: 12,
                  color: palette.accentSecondary,
                  fontWeight: "600",
                }}
              >
                Reset Defaults
              </Text>
            </TouchableOpacity>
          </View>

          {(Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((action) => (
            <View key={action} style={styles.shortcutRow}>
              <Text style={[styles.rowTitle, { color: palette.text, flex: 1 }]}>
                {SHORTCUT_LABELS[action]}
              </Text>
              <TextInput
                value={settings.shortcuts[action]}
                onChangeText={(txt) => updateShortcut(action, txt)}
                style={[
                  styles.shortcutInput,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                    color: palette.accentSecondary,
                  },
                ]}
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontWeight: "700" },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 32 },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionHeadBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { fontSize: 15, fontWeight: "700" },
  label: { fontSize: 12.5, fontWeight: "600" },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  accentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  swatch: { width: 12, height: 12, borderRadius: 6 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  rowTitle: { fontSize: 13.5, fontWeight: "600" },
  rowSub: { fontSize: 12, lineHeight: 17 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 13.5, fontWeight: "600" },
  permRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  smallPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  shortcutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  shortcutInput: {
    minWidth: 120,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
});
