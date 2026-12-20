import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { LinearGradient } from "expo-linear-gradient";
import {
  FolderOpen,
  Plus,
  Upload,
  FileText,
  Trash2,
  MessageSquare,
} from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";
import { ChatSessionItem, ProjectItem } from "../lib/workspaceApi";

type Props = {
  project: ProjectItem;
  chats: ChatSessionItem[];
  onStartNewChat: () => void;
  onSelectChat: (chatId: string) => void;
  onRemoveChatFromProject: (chatId: string) => void;
  onUploadFile: (file: {
    name: string;
    mimeType: string;
    sizeBytes?: number;
    data?: string;
    textContent?: string;
  }) => Promise<void>;
  onDeleteFile: (fileId: string) => Promise<void>;
};

export default function ProjectWorkspaceView({
  project,
  chats,
  onStartNewChat,
  onSelectChat,
  onRemoveChatFromProject,
  onUploadFile,
  onDeleteFile,
}: Props) {
  const [uploading, setUploading] = useState(false);

  const handlePickProjectFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "text/plain",
          "text/csv",
          "application/json",
          "*/*",
        ],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;

      const asset = res.assets[0];
      const mime = asset.mimeType || "application/octet-stream";
      setUploading(true);

      const resp = await fetch(asset.uri);
      const blob = await resp.blob();
      const isText =
        mime.startsWith("text/") ||
        mime.includes("json") ||
        mime.includes("csv") ||
        /\.(txt|md|csv|json|js|ts|py|html|css)$/i.test(asset.name);

      if (isText) {
        const textContent = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || "").slice(0, 24000));
          reader.onerror = () => resolve("");
          reader.readAsText(blob);
        });
        await onUploadFile({
          name: asset.name,
          mimeType: mime,
          sizeBytes: asset.size || 0,
          textContent,
        });
      } else {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ""));
          reader.onerror = () => resolve("");
          reader.readAsDataURL(blob);
        });
        const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
        await onUploadFile({
          name: asset.name,
          mimeType: mime,
          sizeBytes: asset.size || 0,
          data: base64,
        });
      }
    } catch (e: any) {
      Alert.alert("Upload Error", e?.message || "Could not upload project file.");
    } finally {
      setUploading(false);
    }
  };

  const files = Array.isArray(project.files) ? project.files : [];

  return (
    <View style={styles.wrap}>
      {/* Header Card */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.iconBox}>
            <FolderOpen size={20} color="#67e8f9" />
          </View>
          <View style={styles.headerInfo}>
            <View style={styles.titleRow}>
              <Text numberOfLines={1} style={styles.title}>
                {project.name}
              </Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Project Workspace</Text>
              </View>
            </View>
            <Text style={styles.desc}>
              {project.description ||
                "Shared project memory & files — all chats here remember your project context."}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onStartNewChat}
          style={styles.newChatWrap}
        >
          <LinearGradient
            colors={COREX_DARK.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.newChatBtn}
          >
            <Plus size={15} color="#fff" />
            <Text style={styles.newChatText}>New Chat in Project</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Project Files */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>PROJECT FILES ({files.length})</Text>
          <TouchableOpacity
            onPress={() => void handlePickProjectFile()}
            disabled={uploading}
            style={styles.uploadBtn}
          >
            {uploading ? (
              <ActivityIndicator size="small" color="#67e8f9" />
            ) : (
              <>
                <Upload size={13} color="#67e8f9" />
                <Text style={styles.uploadText}>Upload File</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {files.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No project files yet. Add specs, docs, PDFs, or spreadsheets for AlbaByte to reference.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {files.map((f) => (
              <View key={f.id} style={styles.rowItem}>
                <FileText size={16} color="#a78bfa" />
                <View style={styles.rowInfo}>
                  <Text numberOfLines={1} style={styles.rowTitle}>
                    {f.name}
                  </Text>
                  <Text numberOfLines={1} style={styles.rowSub}>
                    {f.mimeType || "file"}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert("Remove File", `Delete "${f.name}" from project?`, [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () => void onDeleteFile(f.id),
                      },
                    ])
                  }
                  style={styles.iconAction}
                >
                  <Trash2 size={14} color="#f87171" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Project Conversations */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          PROJECT CONVERSATIONS ({chats.length})
        </Text>
        {chats.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No conversations in this project yet. Type below to start your first project chat!
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {chats.map((c) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => onSelectChat(c.id)}
                style={styles.rowItem}
              >
                <MessageSquare size={15} color="#67e8f9" />
                <View style={styles.rowInfo}>
                  <Text numberOfLines={1} style={styles.rowTitle}>
                    {c.title}
                  </Text>
                  <Text style={styles.rowSub}>
                    {c.messages?.length || 0} messages
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => onRemoveChatFromProject(c.id)}
                  style={styles.removeChip}
                >
                  <Text style={styles.removeChipText}>Remove</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14, paddingVertical: 6 },
  card: {
    backgroundColor: "#0c1324",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    padding: 15,
    gap: 12,
  },
  headerRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(139,92,246,0.2)",
    borderWidth: 1,
    borderColor: "rgba(139,92,246,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerInfo: { flex: 1, gap: 4 },
  titleRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  title: { fontSize: 16, fontWeight: "700", color: "#fff" },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "rgba(139,92,246,0.16)",
    borderWidth: 1,
    borderColor: "rgba(139,92,246,0.35)",
  },
  badgeText: { fontSize: 10, fontWeight: "600", color: "#c4b5fd" },
  desc: { fontSize: 12, color: COREX_DARK.textSecondary, lineHeight: 18 },
  newChatWrap: { borderRadius: 12, overflow: "hidden" },
  newChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  newChatText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: COREX_DARK.textSecondary,
    letterSpacing: 0.7,
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: "rgba(6,182,212,0.14)",
    borderWidth: 1,
    borderColor: "rgba(6,182,212,0.35)",
  },
  uploadText: { fontSize: 11.5, fontWeight: "600", color: "#67e8f9" },
  emptyBox: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    padding: 14,
  },
  emptyText: { fontSize: 12, color: COREX_DARK.textMuted, textAlign: "center", lineHeight: 18 },
  list: { gap: 8 },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
  },
  rowInfo: { flex: 1 },
  rowTitle: { fontSize: 13, fontWeight: "600", color: "#fff" },
  rowSub: { fontSize: 11, color: COREX_DARK.textMuted },
  iconAction: { padding: 6 },
  removeChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  removeChipText: { fontSize: 11, color: "#fbbf24", fontWeight: "500" },
});
