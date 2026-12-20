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
  Keyboard,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import {
  PanelLeft,
  Plus,
  Send,
  Square,
  Copy,
  Check,
  RotateCcw,
  CheckCircle2,
  Share2,
  EyeOff,
  ThumbsUp,
  ThumbsDown,
  Mic,
  Volume2,
  VolumeX,
  Sparkles,
  Paperclip,
  FolderOpen,
  X as CloseIcon,
} from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useAuth } from "../../src/context/AuthContext";
import { useWorkspace } from "../../src/context/WorkspaceContext";
import { useSettings } from "../../src/context/SettingsContext";
import { smartAutocorrectText } from "../../src/lib/autocorrect";
import { ChatMessageItem } from "../../src/lib/workspaceApi";
import { phase4Api, MessageFeedbackItem } from "../../src/lib/phase4Api";
import {
  ActiveRecorder,
  speakAssistantReply,
  stopSpeech,
  startAudioRecording,
  stopAndTranscribeAudio,
} from "../../src/lib/voiceUtils";
import CoreXSidebar from "../../src/components/CoreXSidebar";
import MarkdownText from "../../src/components/MarkdownText";
import ChatActionsModal from "../../src/components/ChatActionsModal";
import FeedbackModal from "../../src/components/FeedbackModal";
import HomeGreeting from "../../src/components/HomeGreeting";
import AttachmentModal, { PickedAttachment } from "../../src/components/AttachmentModal";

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
  const [attachmentModalOpen, setAttachmentModalOpen] = useState(false);
  const [selectedAttachment, setSelectedAttachment] = useState<PickedAttachment | null>(null);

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
  const [recording, setRecording] = useState<ActiveRecorder | null>(null);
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

  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", () => {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      });
    });
    return () => sub.remove();
  }, []);

  if (!authLoading && !user) {
    return <Redirect href="/(auth)/login" />;
  }

  const activeChat = chats.find((c) => c.id === activeChatId);

  const handleSend = async () => {
    if (generating) return;
    const correctedDraft = smartAutocorrectText(draft.trim());
    const pendingAtt = selectedAttachment;
    if (!correctedDraft && !pendingAtt) return;

    setDraft("");
    setSelectedAttachment(null);

    let payloadAttachments:
      | Array<{ name: string; mimeType: string; data?: string; textContent?: string }>
      | undefined;

    if (pendingAtt) {
      const mime = pendingAtt.mimeType || "application/octet-stream";
      try {
        const resp = await fetch(pendingAtt.uri);
        const blob = await resp.blob();
        const isText =
          mime.startsWith("text/") ||
          mime.includes("json") ||
          mime.includes("csv") ||
          /\.(txt|md|csv|json|js|ts|py|html|css)$/i.test(pendingAtt.name);

        if (isText) {
          const textContent = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || "").slice(0, 24000));
            reader.onerror = () => resolve("");
            reader.readAsText(blob);
          });
          payloadAttachments = [{ name: pendingAtt.name, mimeType: mime, textContent }];
        } else {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ""));
            reader.onerror = () => resolve("");
            reader.readAsDataURL(blob);
          });
          const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
          payloadAttachments = [{ name: pendingAtt.name, mimeType: mime, data: base64 }];
        }
      } catch {
        payloadAttachments = [{ name: pendingAtt.name, mimeType: mime }];
      }
    }

    void sendMessage(
      correctedDraft || `Analyze ${pendingAtt?.name || "attached file"}`,
      payloadAttachments
    );
  };

  const handleToggleMic = async () => {
    if (transcribing) return;
    if (recording) {
      setTranscribing(true);
      try {
        const rawTranscript = await stopAndTranscribeAudio(recording, token);
        setRecording(null);
        if (rawTranscript) {
          const transcript = smartAutocorrectText(rawTranscript);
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
  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId)
    : undefined;
  const chatTitle = temporaryMode
    ? "Temporary Chat"
    : activeChat?.title || "AlbaByte";

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      edges={["top", "bottom"]}
    >
      {/* Top 3px Violet-to-Cyan Gradient Accent Bar (Matching AlbaByte Web) */}
      <LinearGradient
        colors={["#7c3aed", "#6366f1", "#06b6d4"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.topGradientBar}
      />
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

      <AttachmentModal
        visible={attachmentModalOpen}
        onClose={() => setAttachmentModalOpen(false)}
        onSelectAttachment={(att) => setSelectedAttachment(att)}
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

      {/* Top Navigation: Sidebar Toggle (Left) | CoreX AI branding (Center) | Temporary Chat eye icon + New Chat (+) icon (Right) */}
      <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          onPress={() => setSidebarOpen(true)}
          style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
          accessibilityLabel="Open sidebar"
        >
          <PanelLeft size={18} color={COREX_DARK.text} />
        </TouchableOpacity>

        <View style={styles.centerBadge}>
          {temporaryMode ? (
            <View style={styles.tempPill}>
              <EyeOff size={12} color="#fcd34d" />
              <Text style={styles.tempPillText}>Temporary Chat</Text>
            </View>
          ) : activeProject ? (
            <View style={styles.projectPill}>
              <FolderOpen size={13} color="#22d3ee" />
              <Text numberOfLines={1} style={styles.projectPillText}>
                {activeProject.name}
              </Text>
            </View>
          ) : (
            <View style={styles.brandBadgeRow}>
              <Image
                source={require("../../assets/albabyte-logo.jpg")}
                style={styles.headerLogo}
              />
              <Text numberOfLines={1} style={[styles.headerTitle, { color: palette.text }]}>
                AlbaByte
              </Text>
            </View>
          )}
        </View>

        <View style={styles.rightBtns}>
          {/* Strict requirement: Preserve existing Temporary Chat eye icon & behavior untouched */}
          <TouchableOpacity
            onPress={() => setTemporaryMode(!temporaryMode)}
            style={[
              styles.iconBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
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
              style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
              accessibilityLabel="Share or Export Chat"
            >
              <Share2 size={16} color={COREX_DARK.text} />
            </TouchableOpacity>
          )}

          {/* New Chat (+) icon with consistent sizing and border */}
          <TouchableOpacity
            onPress={() => startNewChat(activeProjectId)}
            style={[styles.iconBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}
            accessibilityLabel="New Chat"
          >
            <Plus size={18} color={COREX_DARK.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Strict requirement: Preserve existing Temporary Chat top banner */}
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
        behavior={Platform.OS === "ios" ? "padding" : "height"}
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
                    {isUser ? (
                      <LinearGradient
                        colors={palette.userBubbleGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[styles.msgBubble, styles.userBubble]}
                      >
                        <Text selectable style={styles.userMsgText}>
                          {m.text}
                        </Text>
                      </LinearGradient>
                    ) : (
                      <View style={[styles.msgBubble, styles.aiBubble]}>
                        <View style={styles.aiBubbleHeader}>
                          <Image
                            source={require("../../assets/albabyte-logo.jpg")}
                            style={styles.aiAvatar}
                          />
                          <Text style={styles.aiNameLabel}>AlbaByte</Text>
                        </View>
                        <MarkdownText content={m.text} />
                      </View>
                    )}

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
                        color="#a78bfa"
                      />
                      <Text style={styles.thinkingTitle}>
                        AlbaByte Thinking
                      </Text>
                    </View>
                    <Text style={styles.thinkingTimer}>{formattedElapsed}</Text>
                  </View>

                  <View style={styles.stepsList}>
                    {liveSteps.length === 0 ? (
                      <View style={styles.stepRow}>
                        <Sparkles size={13} color={palette.accentSecondary} />
                        <Text style={styles.stepText}>
                          Connecting to AlbaByte brain...
                        </Text>
                      </View>
                    ) : (
                      liveSteps.map((step) => (
                        <View key={step.id} style={styles.stepRow}>
                          {step.status === "done" ? (
                            <CheckCircle2
                              size={13}
                              color={COREX_DARK.success}
                            />
                          ) : (
                            <Sparkles
                              size={13}
                              color={palette.accentSecondary}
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
                      ))
                    )}
                  </View>
                </View>
              )}
            </View>
          ) : (
            /* Requirement 1: Replace Homepage Welcome Dashboard with Time-Based Greeting System */
            <HomeGreeting />
          )}
        </ScrollView>

        {/* Attachment Pill Preview if chosen */}
        {selectedAttachment && (
          <View style={[styles.attachmentPreviewBar, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Paperclip size={14} color={palette.accentSecondary} />
            <Text numberOfLines={1} style={[styles.attachmentPreviewText, { color: palette.text }]}>
              {selectedAttachment.name}
            </Text>
            <TouchableOpacity onPress={() => setSelectedAttachment(null)} style={styles.removeAttachmentBtn}>
              <CloseIcon size={14} color={palette.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        {/* Requirement 2: Redesigned Chat Input Toolbar
            Left to right:
            1. Plus (+) attachment button
            2. Text input field – "Ask CoreX..."
            3. Microphone button
            4. Send button
        */}
        <View
          style={[
            styles.composerBar,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {/* 1. Plus (+) Attachment Button */}
          <TouchableOpacity
            onPress={() => setAttachmentModalOpen(true)}
            style={[styles.plusAttachmentBtn, { backgroundColor: palette.surfaceElevated }]}
            accessibilityLabel="Add attachment"
          >
            <Plus size={18} color={palette.textSecondary} />
          </TouchableOpacity>

          {/* 2. Text Input Field */}
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={
              recording
                ? "Listening... tap mic to finish"
                : temporaryMode
                ? "Ask AlbaByte (temporary)..."
                : "Ask AlbaByte..."
            }
            placeholderTextColor={palette.textMuted}
            multiline
            autoCapitalize="sentences"
            autoCorrect={true}
            spellCheck={true}
            keyboardType="default"
            inputMode="text"
            editable={!generating}
            style={[styles.composerInput, { color: palette.text }]}
          />

          {/* 3. Microphone Button immediately before Send button */}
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

          {/* 4. Send Button */}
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
              disabled={!draft.trim() && !selectedAttachment}
              activeOpacity={0.85}
              style={[
                styles.sendWrap,
                !draft.trim() && !selectedAttachment && styles.sendWrapDisabled,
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
  topGradientBar: { height: 3, width: "100%" },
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
  brandBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerLogo: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.45)",
  },
  headerTitle: { fontSize: 15.5, fontWeight: "700", color: COREX_DARK.text, letterSpacing: -0.3 },
  projectPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(139, 92, 246, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.35)",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 4,
    maxWidth: 190,
  },
  projectPillText: { fontSize: 12, fontWeight: "600", color: "#ddd6fe" },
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
  rightBtns: { flexDirection: "row", gap: 8, alignItems: "center" },
  bodyContent: { flexGrow: 1, padding: 14, justifyContent: "center" },
  bodyContentTop: { justifyContent: "flex-start", paddingBottom: 22 },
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
    borderBottomRightRadius: 6,
  },
  aiBubble: {
    width: "100%",
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
    borderTopLeftRadius: 6,
  },
  aiBubbleHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 8,
  },
  aiAvatar: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.45)",
  },
  aiNameLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#c4b5fd",
    letterSpacing: 0.2,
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
    backgroundColor: "#0c1324",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.3)",
    borderRadius: 16,
    padding: 13,
    gap: 8,
  },
  thinkingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  thinkingLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  thinkingTitle: { fontSize: 12.5, fontWeight: "700", color: "#ddd6fe" },
  thinkingTimer: {
    fontSize: 11.5,
    color: "#67e8f9",
    fontWeight: "600",
  },
  stepsList: {
    gap: 6,
    paddingLeft: 10,
    borderLeftWidth: 1.5,
    borderLeftColor: "rgba(139, 92, 246, 0.35)",
  },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepText: { flex: 1, fontSize: 12, color: COREX_DARK.textSecondary },
  stepDur: { fontSize: 11, color: COREX_DARK.textMuted },
  attachmentPreviewBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  attachmentPreviewText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "500",
  },
  removeAttachmentBtn: {
    padding: 4,
  },
  composerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: "#0d1426",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.28)",
    borderRadius: 24,
  },
  plusAttachmentBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  composerInput: {
    flex: 1,
    maxHeight: 110,
    color: COREX_DARK.text,
    fontSize: 14.5,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnRecording: {
    backgroundColor: "#ef4444",
  },
  sendWrap: { borderRadius: 14, overflow: "hidden" },
  sendWrapDisabled: { opacity: 0.4 },
  sendBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  stopBtn: {
    width: 36,
    height: 36,
    borderRadius: 14,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
  },
});
