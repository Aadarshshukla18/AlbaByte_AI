import React, { useState, useEffect, useCallback } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Share,
  Alert,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  X,
  Share2,
  Download,
  Copy,
  Check,
  Trash2,
  FileText,
  Shield,
} from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";
import { ChatMessageItem } from "../lib/workspaceApi";
import { phase4Api, ShareLinkItem } from "../lib/phase4Api";
import { exportChatFile, ExportFormat } from "../lib/exportChat";

type Props = {
  visible: boolean;
  onClose: () => void;
  token: string | null;
  chatId: string;
  title: string;
  messages: ChatMessageItem[];
  selectedMessages?: ChatMessageItem[] | null;
};

export default function ChatActionsModal({
  visible,
  onClose,
  token,
  chatId,
  title,
  messages,
  selectedMessages,
}: Props) {
  const [tab, setTab] = useState<"share" | "export">("share");
  const [expiryDays, setExpiryDays] = useState<number | null>(30);
  const [creatingShare, setCreatingShare] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string>("");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [shares, setShares] = useState<ShareLinkItem[]>([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
    null
  );

  const loadShares = useCallback(async () => {
    if (!token) return;
    setLoadingShares(true);
    try {
      const res = await phase4Api.listSharedLinks(token);
      setShares(Array.isArray(res.shares) ? res.shares : []);
    } catch {
    } finally {
      setLoadingShares(false);
    }
  }, [token]);

  useEffect(() => {
    if (visible) {
      setGeneratedUrl("");
      setCopiedUrl(false);
      void loadShares();
    }
  }, [visible, loadShares]);

  const targetMessages =
    selectedMessages && selectedMessages.length > 0
      ? selectedMessages
      : messages;
  const scope: "full" | "selected" =
    selectedMessages && selectedMessages.length > 0 ? "selected" : "full";

  const handleCreateLink = async () => {
    if (!token) {
      Alert.alert("Sign in required", "Please sign in to create share links.");
      return;
    }
    if (targetMessages.length === 0) {
      Alert.alert("Empty chat", "Send a message before sharing.");
      return;
    }
    setCreatingShare(true);
    try {
      const res = await phase4Api.createShareLink(token, {
        chatId,
        title,
        messages: targetMessages,
        scope,
        expiresInDays: expiryDays,
      });
      setGeneratedUrl(res.shareUrl);
      await loadShares();
    } catch (e: any) {
      Alert.alert("Share failed", e?.message || "Could not create share link.");
    } finally {
      setCreatingShare(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!generatedUrl) return;
    await Clipboard.setStringAsync(generatedUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1600);
  };

  const handleNativeShareLink = async () => {
    if (!generatedUrl) return;
    await Share.share({
      title,
      message: `${title}\n${generatedUrl}`,
      url: generatedUrl,
    });
  };

  const handleRevoke = async (shareId: string) => {
    if (!token) return;
    try {
      await phase4Api.revokeShareLink(token, shareId);
      setShares((prev) =>
        prev.map((s) => (s.id === shareId ? { ...s, revoked: true } : s))
      );
    } catch (e: any) {
      Alert.alert("Revoke failed", e?.message || "Could not revoke link.");
    }
  };

  const handleExport = async (format: ExportFormat) => {
    setExportingFormat(format);
    try {
      await exportChatFile({
        format,
        title,
        messages: targetMessages,
        token,
      });
    } catch (e: any) {
      Alert.alert("Export failed", e?.message || "Could not export chat.");
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {scope === "selected" ? "Selected Message Actions" : "Chat Actions"}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COREX_DARK.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.tabs}>
            <TouchableOpacity
              onPress={() => setTab("share")}
              style={[styles.tabBtn, tab === "share" && styles.tabBtnActive]}
            >
              <Share2
                size={14}
                color={
                  tab === "share"
                    ? COREX_DARK.accentSecondary
                    : COREX_DARK.textSecondary
                }
              />
              <Text
                style={[
                  styles.tabText,
                  tab === "share" && styles.tabTextActive,
                ]}
              >
                Share Link
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setTab("export")}
              style={[styles.tabBtn, tab === "export" && styles.tabBtnActive]}
            >
              <Download
                size={14}
                color={
                  tab === "export"
                    ? COREX_DARK.accentSecondary
                    : COREX_DARK.textSecondary
                }
              />
              <Text
                style={[
                  styles.tabText,
                  tab === "export" && styles.tabTextActive,
                ]}
              >
                Export Chat
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {tab === "share" ? (
              <View style={styles.section}>
                <View style={styles.privacyRow}>
                  <Shield size={14} color={COREX_DARK.accentSecondary} />
                  <Text style={styles.privacyLabel}>Link expiry:</Text>
                  {[
                    { label: "7d", val: 7 },
                    { label: "30d", val: 30 },
                    { label: "Never", val: null },
                  ].map((opt) => (
                    <TouchableOpacity
                      key={opt.label}
                      onPress={() => setExpiryDays(opt.val)}
                      style={[
                        styles.expiryChip,
                        expiryDays === opt.val && styles.expiryChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.expiryText,
                          expiryDays === opt.val && styles.expiryTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={handleCreateLink}
                  disabled={creatingShare}
                  style={styles.primaryBtn}
                >
                  {creatingShare ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Share2 size={15} color="#fff" />
                      <Text style={styles.primaryBtnText}>
                        {scope === "selected"
                          ? "Create Selected Message Link"
                          : "Create Shareable Link"}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {!!generatedUrl && (
                  <View style={styles.linkBox}>
                    <Text numberOfLines={1} style={styles.linkUrl}>
                      {generatedUrl}
                    </Text>
                    <View style={styles.linkBtns}>
                      <TouchableOpacity
                        onPress={handleCopyUrl}
                        style={styles.smallBtn}
                      >
                        {copiedUrl ? (
                          <Check size={13} color={COREX_DARK.success} />
                        ) : (
                          <Copy size={13} color={COREX_DARK.text} />
                        )}
                        <Text style={styles.smallBtnText}>
                          {copiedUrl ? "Copied" : "Copy"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleNativeShareLink}
                        style={styles.smallBtn}
                      >
                        <Share2 size={13} color={COREX_DARK.accentSecondary} />
                        <Text style={styles.smallBtnText}>Share</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <Text style={styles.subHeading}>Your Shared Links</Text>
                {loadingShares ? (
                  <ActivityIndicator
                    size="small"
                    color={COREX_DARK.accentSecondary}
                    style={{ marginVertical: 12 }}
                  />
                ) : shares.length === 0 ? (
                  <Text style={styles.emptyText}>No shared links yet.</Text>
                ) : (
                  shares.slice(0, 10).map((s) => (
                    <View key={s.id} style={styles.shareItem}>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={styles.shareTitle}>
                          {s.title}
                        </Text>
                        <Text style={styles.shareMeta}>
                          {s.scope === "selected" ? "Selected msg" : "Full chat"}{" "}
                          • {s.revoked ? "Revoked" : "Active"}
                        </Text>
                      </View>
                      {!s.revoked && (
                        <TouchableOpacity
                          onPress={() => void handleRevoke(s.id)}
                          style={styles.revokeBtn}
                        >
                          <Trash2 size={13} color={COREX_DARK.danger} />
                          <Text style={styles.revokeText}>Revoke</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))
                )}
              </View>
            ) : (
              <View style={styles.section}>
                <Text style={styles.exportDesc}>
                  Export preserves headings, code blocks, and formatting using
                  your device&apos;s native share sheet.
                </Text>
                {(
                  [
                    {
                      fmt: "pdf" as ExportFormat,
                      label: "PDF Document (.pdf)",
                      sub: "Formatted print-ready document",
                    },
                    {
                      fmt: "docx" as ExportFormat,
                      label: "Word Document (.docx)",
                      sub: "Editable Microsoft Word format",
                    },
                    {
                      fmt: "md" as ExportFormat,
                      label: "Markdown (.md)",
                      sub: "Raw Markdown with code fences",
                    },
                    {
                      fmt: "txt" as ExportFormat,
                      label: "Plain Text (.txt)",
                      sub: "Clean universal text transcript",
                    },
                  ] as const
                ).map((item) => (
                  <TouchableOpacity
                    key={item.fmt}
                    onPress={() => void handleExport(item.fmt)}
                    disabled={exportingFormat !== null}
                    style={styles.exportCard}
                  >
                    <FileText size={18} color={COREX_DARK.accentSecondary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.exportTitle}>{item.label}</Text>
                      <Text style={styles.exportSub}>{item.sub}</Text>
                    </View>
                    {exportingFormat === item.fmt ? (
                      <ActivityIndicator
                        size="small"
                        color={COREX_DARK.accentSecondary}
                      />
                    ) : (
                      <Download size={16} color={COREX_DARK.textSecondary} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COREX_DARK.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    maxHeight: "82%",
    paddingBottom: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COREX_DARK.border,
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: COREX_DARK.text },
  closeBtn: { padding: 4 },
  tabs: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  tabBtnActive: {
    borderColor: COREX_DARK.accentSecondary,
    backgroundColor: "rgba(6, 182, 212, 0.12)",
  },
  tabText: { fontSize: 13, fontWeight: "600", color: COREX_DARK.textSecondary },
  tabTextActive: { color: COREX_DARK.text },
  body: { paddingHorizontal: 16, paddingTop: 14 },
  section: { gap: 12, paddingBottom: 16 },
  privacyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  privacyLabel: { fontSize: 12.5, color: COREX_DARK.textSecondary },
  expiryChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  expiryChipActive: {
    borderColor: COREX_DARK.accentPrimary,
    backgroundColor: "rgba(139, 92, 246, 0.2)",
  },
  expiryText: { fontSize: 12, color: COREX_DARK.textSecondary },
  expiryTextActive: { color: "#fff", fontWeight: "600" },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COREX_DARK.accentPrimary,
    borderRadius: 14,
    paddingVertical: 12,
  },
  primaryBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  linkBox: {
    backgroundColor: COREX_DARK.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.35)",
    padding: 12,
    gap: 8,
  },
  linkUrl: { fontSize: 12.5, color: "#67e8f9" },
  linkBtns: { flexDirection: "row", gap: 8 },
  smallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  smallBtnText: { fontSize: 12, color: COREX_DARK.text, fontWeight: "600" },
  subHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: COREX_DARK.textMuted,
    textTransform: "uppercase",
    marginTop: 4,
  },
  emptyText: { fontSize: 13, color: COREX_DARK.textMuted },
  shareItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  shareTitle: { fontSize: 13, fontWeight: "600", color: COREX_DARK.text },
  shareMeta: { fontSize: 11, color: COREX_DARK.textMuted, marginTop: 2 },
  revokeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(239, 68, 68, 0.14)",
  },
  revokeText: { fontSize: 11.5, color: COREX_DARK.danger, fontWeight: "600" },
  exportDesc: {
    fontSize: 12.5,
    color: COREX_DARK.textSecondary,
    lineHeight: 18,
  },
  exportCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 14,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  exportTitle: { fontSize: 14, fontWeight: "600", color: COREX_DARK.text },
  exportSub: { fontSize: 11.5, color: COREX_DARK.textMuted, marginTop: 2 },
});
