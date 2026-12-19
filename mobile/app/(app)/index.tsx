import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import { Audio } from "expo-av";
import {
  PanelLeft,
  Plus,
  FolderOpen,
  Sparkles,
  Send,
  Square,
  Copy,
  Check,
  RotateCcw,
  FileText,
  CheckCircle2,
  Share2,
  EyeOff,
  ThumbsUp,
  ThumbsDown,
  Mic,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useAuth } from "../../src/context/AuthContext";
import { useWorkspace } from "../../src/context/WorkspaceContext";
import { useSettings } from "../../src/context/SettingsContext";
import { ChatMessageItem } from "../../src/lib/workspaceApi";
import { phase4Api, MessageFeedbackItem } from "../../src/lib/phase4Api";
import {
  speakAssistantReply,
  stopSpeech,
  startAudioRecording,
  stopAndTranscribeAudio,
} from "../../src/lib/voiceUtils";
import CoreXSidebar from "../../src/components/CoreXSidebar";
import MarkdownText from "../../src/components/MarkdownText";
import ChatActionsModal from "../../src/components/ChatActionsModal";
import FeedbackModal from "../../src/components/FeedbackModal";

const QUICK_PROMPTS = [
  "Summarize my recent work",
  "Write a clean TypeScript helper",
  "Solve a step-by-step math problem",
  "Draft a professional email",
];

export default function WorkspaceScreen() {
  const { user, token, loading: authLoading } = useAuth();
  const { settings, palette } = useSettings();
  const {
    chats,
    projects,
    activeChatId,
    activeProjectId,
    temporaryMode,
    setTemporaryMode,
    pendingDraft,
    setPendingDraft,
    messages,
    generating,
    liveSteps,
    thinkingElapsedMs,
    startNewChat,
    selectChat,
    sendMessage,
    stopGeneration,
    regenerateLastResponse,
  } = useWorkspace();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [selectedShareMessages, setSelectedShareMessages] = useState<
    ChatMessageItem[] | null
  >(null);
  const [feedbackMap, setFeedbackMap] = useState<
    Record<number, MessageFeedbackItem>
  >({});
  const [feedbackModalState, setFeedbackModalState] = useState<{
    visible: boolean;
    messageIndex: number;
    rating: "like" | "dislike";
    reason: string;
    hasExisting: boolean;
  }>({
    visible: false,
    messageIndex: -1,
    rating: "like",
    reason: "",
    hasExisting: false,
  });

  const [draft, setDraft] = useState("");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const prevGeneratingRef = useRef<boolean>(false);

  useEffect(() => {
    if (
      prevGeneratingRef.current &&
      !generating &&
      settings.autoPlayback &&
      messages.length > 0
    ) {
      const last = messages[messages.length - 1];
      if (last?.role === "assistant" && last.text && !last.aborted) {
        const idx = messages.length - 1;
        setSpeakingIdx(idx);
        speakAssistantReply({
          text: last.text,
          language: settings.voiceLanguage,
          voice: settings.ttsVoiceId,
          rate: settings.ttsRate,
          onDone: () => setSpeakingIdx((curr) => (curr === idx ? null : curr)),
        });
      }
    }
    prevGeneratingRef.current = generating;
  }, [generating, messages, settings]);

  useEffect(() => {
    if (pendingDraft) {
      setDraft(pendingDraft);
      setPendingDraft("");
    }
  }, [pendingDraft, setPendingDraft]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(timer);
  }, [messages.length, liveSteps.length, generating]);

  const loadChatFeedback = useCallback(async () => {
    if (!token || !activeChatId || temporaryMode) {
      setFeedbackMap({});
      return;
    }
    try {
      const res = await phase4Api.fetchFeedback(token, activeChatId);
      const next: Record<number, MessageFeedbackItem> = {};
      for (const item of res.feedback || []) {
        next[item.message_index] = item;
      }
      setFeedbackMap(next);
    } catch {
      setFeedbackMap({});
    }
  }, [token, activeChatId, temporaryMode]);

  useEffect(() => {
    void loadChatFeedback();
  }, [loadChatFeedback]);

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  const activeChat = chats.find((c) => c.id === activeChatId);
  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId)
    : undefined;
  const projectChats = activeProject
    ? chats.filter(
        (c) =>
          !c.archived &&
          (c.projectId === activeProject.id || c.project === activeProject.name)
      )
    : [];

  const handleSend = () => {
    const text = draft.trim();
    if (!text || generating) return;
    setDraft("");
    void sendMessage(text);
  };

  const handleToggleMic = async () => {
    if (transcribing) return;
    if (recording) {
      setTranscribing(true);
      try {
        const transcript = await stopAndTranscribeAudio(recording, token);
        setRecording(null);
        if (transcript) {
          setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      } catch {
        setRecording(null);
      } finally {
        setTranscribing(false);
      }
      return;
    }
    try {
      const rec = await startAudioRecording();
      setRecording(rec);
    } catch {}
  };

  const handleToggleSpeak = (idx: number, text: string) => {
    if (speakingIdx === idx) {
      stopSpeech();
      setSpeakingIdx(null);
      return;
    }
    setSpeakingIdx(idx);
    speakAssistantReply({
      text,
      language: settings.voiceLanguage,
      voice: settings.ttsVoiceId,
      rate: settings.ttsRate,
      onDone: () => setSpeakingIdx((curr) => (curr === idx ? null : curr)),
    });
  };

  const handleCopyMessage = async (idx: number, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedIdx(idx);
    setTimeout(() => {
      setCopiedIdx((curr) => (curr === idx ? null : curr));
    }, 1500);
  };

  const handleQuickFeedback = async (
    idx: number,
    rating: "like" | "dislike",
    text: string
  ) => {
    if (!token || temporaryMode) return;
    const existing = feedbackMap[idx];
    if (rating === "dislike" || existing) {
      setFeedbackModalState({
        visible: true,
        messageIndex: idx,
        rating,
        reason: existing?.reason || "",
        hasExisting: Boolean(existing),
      });
      return;
    }
    try {
      const res = await phase4Api.saveFeedback(token, {
        chatId: activeChatId,
        messageIndex: idx,
        messageExcerpt: text.slice(0, 180),
        rating: "like",
        reason: "",
      });
      setFeedbackMap((prev) => ({ ...prev, [idx]: res.feedback }));
    } catch {}
  };

  const handleSubmitFeedbackModal = async (
    rating: "like" | "dislike",
    reason: string
  ) => {
    const idx = feedbackModalState.messageIndex;
    if (!token || idx < 0) return;
    const msgText = messages[idx]?.text || "";
    try {
      const res = await phase4Api.saveFeedback(token, {
        chatId: activeChatId,
        messageIndex: idx,
        messageExcerpt: msgText.slice(0, 180),
        rating,
        reason,
      });
      setFeedbackMap((prev) => ({ ...prev, [idx]: res.feedback }));
    } catch {}
  };

  const handleRemoveFeedback = async () => {
    const idx = feedbackModalState.messageIndex;
    if (!token || idx < 0) return;
    try {
      await phase4Api.deleteFeedback(token, activeChatId, idx);
      setFeedbackMap((prev) => {
        const copy = { ...prev };
        delete copy[idx];
        return copy;
      });
    } catch {}
  };

  const lastAssistantIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return i;
    }
    return -1;
  })();

  const formattedElapsed = `${(thinkingElapsedMs / 1000).toFixed(1)}s`;
  const chatTitle = temporaryMode
    ? "Temporary Chat"
    : activeChat?.title || "CoreX AI";

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      edges={["top", "bottom"]}
    >
      <CoreXSidebar visible={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <ChatActionsModal
        visible={actionsOpen}
        onClose={() => {
          setActionsOpen(false);
          setSelectedShareMessages(null);
        }}
        token={token}
        chatId={activeChatId}
        title={chatTitle}
        messages={messages}
        selectedMessages={selectedShareMessages}
      />

      <FeedbackModal
        visible={feedbackModalState.visible}
        initialRating={feedbackModalState.rating}
        initialReason={feedbackModalState.reason}
        hasExisting={feedbackModalState.hasExisting}
        onClose={() =>
          setFeedbackModalState((prev) => ({ ...prev, visible: false }))
        }
        onSubmit={(r, reason) => void handleSubmitFeedbackModal(r, reason)}
        onRemove={() => void handleRemoveFeedback()}
      />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => setSidebarOpen(true)}
          style={styles.iconBtn}
          accessibilityLabel="Open sidebar"
        >
          <PanelLeft size={18} color={COREX_DARK.text} />
        </TouchableOpacity>

        <View style={styles.centerBadge}>
          {temporaryMode ? (
            <View style={styles.tempPill}>
              <EyeOff size={12} color="#fcd34d" />
              <Text style={styles.tempPillText}>Temporary</Text>
            </View>
          ) : activeProject ? (
            <View style={styles.projectPill}>
              <FolderOpen size={13} color={COREX_DARK.accentSecondary} />
              <Text numberOfLines={1} style={styles.projectPillText}>
                {activeProject.name}
              </Text>
            </View>
          ) : (
            <Text numberOfLines={1} style={styles.headerTitle}>
              {activeChat?.title || "CoreX AI"}
            </Text>
          )}
        </View>

        <View style={styles.rightBtns}>
          <TouchableOpacity
            onPress={() => setTemporaryMode(!temporaryMode)}
            style={[
              styles.iconBtn,
              temporaryMode && styles.iconBtnTempActive,
            ]}
            accessibilityLabel="Toggle Temporary Chat"
          >
            <EyeOff
              size={16}
              color={temporaryMode ? "#fcd34d" : COREX_DARK.textSecondary}
            />
          </TouchableOpacity>
          {messages.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSelectedShareMessages(null);
                setActionsOpen(true);
              }}
              style={styles.iconBtn}
              accessibilityLabel="Share or Export Chat"
            >
              <Share2 size={16} color={COREX_DARK.text} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => startNewChat(activeProjectId)}
            style={styles.iconBtn}
            accessibilityLabel="New Chat"
          >
            <Plus size={18} color={COREX_DARK.text} />
          </TouchableOpacity>
        </View>
      </View>

      {temporaryMode && (
        <View style={styles.tempBanner}>
          <EyeOff size={14} color="#fcd34d" />
          <Text style={styles.tempBannerText}>
            Temporary mode: not saved to history or persistent memory.
          </Text>
          <TouchableOpacity
            onPress={() => setTemporaryMode(false)}
            style={styles.tempExitBtn}
          >
            <Text style={styles.tempExitText}>Exit</Text>
          </TouchableOpacity>
        </View>
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 6 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[
            styles.bodyContent,
            messages.length > 0 && styles.bodyContentTop,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length > 0 ? (
            <View style={styles.messagesList}>
              {messages.map((m, i) => {
                const isUser = m.role === "user";
                const isLastAssistant = !isUser && i === lastAssistantIdx;
                const isCopied = copiedIdx === i;
                const fb = feedbackMap[i];

                return (
                  <View
                    key={`${i}-${m.role}`}
                    style={[
                      styles.msgWrap,
                      isUser ? styles.userMsgWrap : styles.aiMsgWrap,
                    ]}
                  >
                    <View
                      style={[
                        styles.msgBubble,
                        isUser ? styles.userBubble : styles.aiBubble,
                      ]}
                    >
                      {isUser ? (
                        <Text selectable style={styles.userMsgText}>
                          {m.text}
                        </Text>
                      ) : (
                        <MarkdownText content={m.text} />
                      )}
                    </View>

                    {!isUser && (
                      <View style={styles.msgActions}>
                        {typeof m.thinkingTotalMs === "number" &&
                          m.thinkingTotalMs > 0 && (
                            <Text style={styles.metaTime}>
                              {(m.thinkingTotalMs / 1000).toFixed(1)}s
                            </Text>
                          )}

                        <TouchableOpacity
                          onPress={() => void handleCopyMessage(i, m.text)}
                          style={styles.actionChip}
                        >
                          {isCopied ? (
                            <Check size={12} color={COREX_DARK.success} />
                          ) : (
                            <Copy size={12} color={COREX_DARK.textSecondary} />
                          )}
                          <Text
                            style={[
                              styles.actionChipText,
                              isCopied && { color: COREX_DARK.success },
                            ]}
                          >
                            {isCopied ? "Copied" : "Copy"}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => handleToggleSpeak(i, m.text)}
                          style={styles.actionChip}
                        >
                          {speakingIdx === i ? (
                            <VolumeX
                              size={12}
                              color={palette.accentSecondary}
                            />
                          ) : (
                            <Volume2
                              size={12}
                              color={COREX_DARK.textSecondary}
                            />
                          )}
                        </TouchableOpacity>

                        {!temporaryMode && (
                          <>
                            <TouchableOpacity
                              onPress={() =>
                                void handleQuickFeedback(i, "like", m.text)
                              }
                              style={[
                                styles.actionChip,
                                fb?.rating === "like" && styles.likeChipActive,
                              ]}
                            >
                              <ThumbsUp
                                size={12}
                                color={
                                  fb?.rating === "like"
                                    ? "#34d399"
                                    : COREX_DARK.textSecondary
                                }
                              />
                            </TouchableOpacity>

                            <TouchableOpacity
                              onPress={() =>
                                void handleQuickFeedback(i, "dislike", m.text)
                              }
                              style={[
                                styles.actionChip,
                                fb?.rating === "dislike" &&
                                  styles.dislikeChipActive,
                              ]}
                            >
                              <ThumbsDown
                                size={12}
                                color={
                                  fb?.rating === "dislike"
                                    ? "#f87171"
                                    : COREX_DARK.textSecondary
                                }
                              />
                            </TouchableOpacity>
                          </>
                        )}

                        <TouchableOpacity
                          onPress={() => {
                            const prevUser =
                              i > 0 && messages[i - 1]?.role === "user"
                                ? [messages[i - 1], m]
                                : [m];
                            setSelectedShareMessages(prevUser);
                            setActionsOpen(true);
                          }}
                          style={styles.actionChip}
                        >
                          <Share2 size={12} color={COREX_DARK.textSecondary} />
                        </TouchableOpacity>

                        {isLastAssistant && !generating && (
                          <TouchableOpacity
                            onPress={() => void regenerateLastResponse()}
                            style={styles.actionChip}
                          >
                            <RotateCcw
                              size={12}
                              color={COREX_DARK.textSecondary}
                            />
                            <Text style={styles.actionChipText}>Regenerate</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                );
              })}

              {generating && (
                <View style={styles.thinkingCard}>
                  <View style={styles.thinkingHeader}>
                    <View style={styles.thinkingLeft}>
                      <ActivityIndicator
                        size="small"
                        color={COREX_DARK.accentSecondary}
                      />
                      <Text style={styles.thinkingTitle}>
                        CoreX is thinking...
                      </Text>
                    </View>
                    <Text style={styles.thinkingTimer}>{formattedElapsed}</Text>
                  </View>

                  {liveSteps.length > 0 && (
                    <View style={styles.stepsList}>
                      {liveSteps.map((step) => (
                        <View key={step.id} style={styles.stepRow}>
                          {step.status === "done" ? (
                            <CheckCircle2
                              size={13}
                              color={COREX_DARK.success}
                            />
                          ) : (
                            <Sparkles
                              size={13}
                              color={COREX_DARK.accentSecondary}
                            />
                          )}
                          <Text numberOfLines={1} style={styles.stepText}>
                            {step.label}
                          </Text>
                          {typeof step.durationMs === "number" && (
                            <Text style={styles.stepDur}>
                              {(step.durationMs / 1000).toFixed(1)}s
                            </Text>
                          )}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          ) : activeProject ? (
            <View style={styles.welcomeCard}>
              <View style={styles.badgePill}>
                <FolderOpen size={13} color={COREX_DARK.accentSecondary} />
                <Text style={styles.badgeText}>Project Workspace</Text>
              </View>
              <Text style={styles.welcomeHeading}>{activeProject.name}</Text>
              <Text style={styles.welcomeSub}>
                {projectChats.length} conversation(s) •{" "}
                {activeProject.files?.length || 0} file(s)
              </Text>

              {(activeProject.files?.length || 0) > 0 && (
                <View style={styles.filesRow}>
                  {activeProject.files.slice(0, 4).map((f) => (
                    <View key={f.id} style={styles.fileChip}>
                      <FileText size={12} color={COREX_DARK.accentSecondary} />
                      <Text numberOfLines={1} style={styles.fileChipText}>
                        {f.name}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {projectChats.slice(0, 6).map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => selectChat(c.id)}
                  style={styles.projChatRow}
                >
                  <Text numberOfLines={1} style={styles.projChatTitle}>
                    {c.title}
                  </Text>
                  <Text style={styles.projChatMeta}>
                    {c.messages?.length || 0} msgs
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.welcomeCard}>
              <View style={styles.badgePill}>
                <Sparkles size={13} color={COREX_DARK.accentSecondary} />
                <Text style={styles.badgeText}>
                  {temporaryMode
                    ? "Temporary Chat"
                    : `Welcome, ${user?.full_name?.split(" ")[0] || "Creator"}`}
                </Text>
              </View>
              <Text style={styles.welcomeHeading}>
                {temporaryMode
                  ? "Private Temporary Session"
                  : "How can CoreX help you today?"}
              </Text>
              <Text style={styles.welcomeSub}>
                {temporaryMode
                  ? "Messages here won't be saved to your history or used as persistent memory."
                  : `Synced ${chats.length} chat(s) & ${projects.length} project(s). Ask anything or pick a quick prompt below.`}
              </Text>
              {!temporaryMode && (
                <View style={styles.quickGrid}>
                  {QUICK_PROMPTS.map((q) => (
                    <TouchableOpacity
                      key={q}
                      onPress={() => void sendMessage(q)}
                      style={styles.quickChip}
                    >
                      <Text style={styles.quickChipText}>{q}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Native Composer */}
        <View
          style={[
            styles.composerBar,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => void handleToggleMic()}
            disabled={generating || transcribing}
            style={[
              styles.micBtn,
              recording && styles.micBtnRecording,
            ]}
            accessibilityLabel="Voice input"
          >
            {transcribing ? (
              <ActivityIndicator size="small" color={palette.accentSecondary} />
            ) : (
              <Mic
                size={18}
                color={recording ? "#fff" : palette.textSecondary}
              />
            )}
          </TouchableOpacity>

          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={
              recording
                ? "Listening... tap mic to transcribe"
                : temporaryMode
                ? "Ask CoreX (temporary)..."
                : "Ask CoreX..."
            }
            placeholderTextColor={palette.textMuted}
            multiline
            editable={!generating}
            style={[styles.composerInput, { color: palette.text }]}
          />
          {generating ? (
            <TouchableOpacity
              onPress={stopGeneration}
              activeOpacity={0.85}
              style={styles.stopBtn}
              accessibilityLabel="Stop generation"
            >
              <Square size={15} color="#fff" fill="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handleSend}
              disabled={!draft.trim()}
              activeOpacity={0.85}
              style={[
                styles.sendWrap,
                !draft.trim() && styles.sendWrapDisabled,
              ]}
              accessibilityLabel="Send message"
            >
              <LinearGradient
                colors={palette.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.sendBtn}
              >
                <Send size={17} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COREX_DARK.bg },
  flex: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COREX_DARK.border,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnTempActive: {
    borderColor: "rgba(252, 211, 77, 0.55)",
    backgroundColor: "rgba(252, 211, 77, 0.12)",
  },
  centerBadge: { flex: 1, alignItems: "center", paddingHorizontal: 8 },
  headerTitle: { fontSize: 14, fontWeight: "600", color: COREX_DARK.text },
  projectPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(139, 92, 246, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.35)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  projectPillText: { fontSize: 12, fontWeight: "600", color: "#e9d5ff" },
  tempPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(252, 211, 77, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(252, 211, 77, 0.35)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tempPillText: { fontSize: 12, fontWeight: "600", color: "#fcd34d" },
  tempBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "rgba(252, 211, 77, 0.1)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(252, 211, 77, 0.25)",
  },
  tempBannerText: { flex: 1, fontSize: 12, color: "#fde68a" },
  tempExitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(252, 211, 77, 0.2)",
  },
  tempExitText: { fontSize: 11.5, fontWeight: "700", color: "#fcd34d" },
  rightBtns: { flexDirection: "row", gap: 6 },
  bodyContent: { flexGrow: 1, padding: 14, justifyContent: "center" },
  bodyContentTop: { justifyContent: "flex-start", paddingBottom: 22 },
  welcomeCard: {
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 22,
    padding: 20,
    gap: 10,
  },
  badgePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(6, 182, 212, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.3)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 11, fontWeight: "600", color: "#67e8f9" },
  welcomeHeading: { fontSize: 20, fontWeight: "700", color: COREX_DARK.text },
  welcomeSub: {
    fontSize: 13,
    color: COREX_DARK.textSecondary,
    lineHeight: 19,
  },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  quickChip: {
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickChipText: { fontSize: 12.5, color: COREX_DARK.text, fontWeight: "500" },
  filesRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  fileChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(6, 182, 212, 0.1)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: "48%",
  },
  fileChipText: { fontSize: 11.5, color: "#67e8f9" },
  projChatRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COREX_DARK.surfaceElevated,
    borderRadius: 12,
    padding: 12,
  },
  projChatTitle: {
    flex: 1,
    fontSize: 13,
    color: COREX_DARK.text,
    fontWeight: "500",
  },
  projChatMeta: { fontSize: 11, color: COREX_DARK.textMuted, marginLeft: 8 },
  messagesList: { gap: 14 },
  msgWrap: { gap: 4 },
  userMsgWrap: { alignItems: "flex-end" },
  aiMsgWrap: { alignItems: "flex-start" },
  msgBubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userBubble: {
    maxWidth: "85%",
    backgroundColor: "#4f46e5",
    borderBottomRightRadius: 6,
  },
  aiBubble: {
    width: "100%",
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderBottomLeftRadius: 6,
  },
  userMsgText: { color: "#ffffff", fontSize: 14.5, lineHeight: 21 },
  msgActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
    marginTop: 2,
  },
  metaTime: { fontSize: 11, color: COREX_DARK.textMuted },
  actionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  likeChipActive: {
    borderColor: "rgba(52, 211, 153, 0.5)",
    backgroundColor: "rgba(16, 185, 129, 0.14)",
  },
  dislikeChipActive: {
    borderColor: "rgba(248, 113, 113, 0.5)",
    backgroundColor: "rgba(239, 68, 68, 0.14)",
  },
  actionChipText: {
    fontSize: 11,
    color: COREX_DARK.textSecondary,
    fontWeight: "500",
  },
  thinkingCard: {
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.3)",
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  thinkingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  thinkingLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  thinkingTitle: { fontSize: 13, fontWeight: "600", color: COREX_DARK.text },
  thinkingTimer: {
    fontSize: 12,
    color: COREX_DARK.accentSecondary,
    fontWeight: "600",
  },
  stepsList: { gap: 5 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepText: { flex: 1, fontSize: 12, color: COREX_DARK.textSecondary },
  stepDur: { fontSize: 11, color: COREX_DARK.textMuted },
  composerBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginHorizontal: 12,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 24,
  },
  composerInput: {
    flex: 1,
    maxHeight: 120,
    color: COREX_DARK.text,
    fontSize: 14.5,
    paddingVertical: 6,
  },
  micBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnRecording: {
    backgroundColor: "#ef4444",
  },
  sendWrap: { borderRadius: 14, overflow: "hidden" },
  sendWrapDisabled: { opacity: 0.4 },
  sendBtn: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  stopBtn: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
  },
});
