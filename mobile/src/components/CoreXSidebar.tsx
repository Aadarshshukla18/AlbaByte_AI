import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Image,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Plus,
  Search,
  FolderOpen,
  FolderPlus,
  Pin,
  MessageSquare,
  LogOut,
  ArrowLeftRight,
  Trash2,
  BookOpen,
  Settings,
} from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceContext";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function CoreXSidebar({ visible, onClose }: Props) {
  const router = useRouter();
  const { user, signOut, savedAccounts, switchAccount } = useAuth();
  const {
    chats,
    projects,
    activeChatId,
    activeProjectId,
    selectChat,
    startNewChat,
    openProject,
    createProject,
    deleteProject,
  } = useWorkspace();

  const [search, setSearch] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [showAccounts, setShowAccounts] = useState(false);

  const needle = search.trim().toLowerCase();
  const pinnedChats = useMemo(
    () =>
      chats.filter(
        (c) =>
          !c.archived &&
          c.pinned &&
          (!needle || c.title.toLowerCase().includes(needle))
      ),
    [chats, needle]
  );

  const recentChats = useMemo(
    () =>
      chats.filter(
        (c) =>
          !c.archived &&
          !c.pinned &&
          (!needle || c.title.toLowerCase().includes(needle))
      ),
    [chats, needle]
  );

  const handleCreateProject = async () => {
    if (!projectName.trim()) return;
    try {
      await createProject(projectName.trim());
      setProjectName("");
      setCreatingProject(false);
      onClose();
    } catch (err: any) {
      Alert.alert("Project Error", err?.message || "Could not create project.");
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <SafeAreaView style={styles.drawer} edges={["top", "bottom"]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/corex-logo.jpg")}
                style={styles.logo}
              />
              <Text style={styles.brandName}>CoreX AI</Text>
            </View>
            <View style={styles.versionBadge}>
              <Text style={styles.versionText}>V2.0</Text>
            </View>
          </View>

          {/* New Chat */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              startNewChat(null);
              onClose();
            }}
            style={styles.newChatWrap}
          >
            <LinearGradient
              colors={COREX_DARK.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.newChatBtn}
            >
              <Plus size={16} color="#ffffff" />
              <Text style={styles.newChatText}>New Chat</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Search */}
          <View style={styles.searchWrap}>
            <Search size={14} color={COREX_DARK.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search chats & projects..."
              placeholderTextColor={COREX_DARK.textMuted}
              style={styles.searchInput}
            />
          </View>

          <TouchableOpacity
            onPress={() => {
              onClose();
              router.push("/(app)/prompts");
            }}
            style={styles.navLinkRow}
          >
            <BookOpen size={15} color={COREX_DARK.accentSecondary} />
            <Text style={styles.navLinkText}>Prompt Library</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              onClose();
              router.push("/(app)/settings");
            }}
            style={styles.navLinkRow}
          >
            <Settings size={15} color={COREX_DARK.accentPrimary} />
            <Text style={styles.navLinkText}>CoreX Settings</Text>
          </TouchableOpacity>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Projects Section */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>Projects</Text>
              <TouchableOpacity
                onPress={() => setCreatingProject((p) => !p)}
                style={styles.newProjBtn}
              >
                <FolderPlus size={12} color="#c4b5fd" />
                <Text style={styles.newProjText}>New Project</Text>
              </TouchableOpacity>
            </View>

            {creatingProject && (
              <View style={styles.createProjBox}>
                <TextInput
                  value={projectName}
                  onChangeText={setProjectName}
                  placeholder="Project name (e.g. CoreBase)"
                  placeholderTextColor={COREX_DARK.textMuted}
                  style={styles.createProjInput}
                  onSubmitEditing={handleCreateProject}
                />
                <TouchableOpacity
                  onPress={handleCreateProject}
                  style={styles.createProjSave}
                >
                  <Text style={styles.createProjSaveText}>Add</Text>
                </TouchableOpacity>
              </View>
            )}

            {projects.length === 0 ? (
              <Text style={styles.emptyHint}>No projects yet</Text>
            ) : (
              projects.map((proj) => {
                const isActive = activeProjectId === proj.id;
                return (
                  <View key={proj.id} style={styles.itemRowWrap}>
                    <TouchableOpacity
                      onPress={() => {
                        openProject(proj.id);
                        onClose();
                      }}
                      style={[styles.itemRow, isActive && styles.itemRowActive]}
                    >
                      <FolderOpen
                        size={15}
                        color={isActive ? "#67e8f9" : "#a78bfa"}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.itemText, isActive && styles.itemTextActive]}
                      >
                        {proj.name}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        Alert.alert("Delete Project", `Delete "${proj.name}"?`, [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Delete",
                            style: "destructive",
                            onPress: () => void deleteProject(proj.id),
                          },
                        ])
                      }
                      style={styles.deleteIconBtn}
                    >
                      <Trash2 size={13} color={COREX_DARK.textMuted} />
                    </TouchableOpacity>
                  </View>
                );
              })
            )}

            {/* Pinned Chats */}
            {pinnedChats.length > 0 && (
              <>
                <View style={[styles.sectionHeader, { marginTop: 14 }]}>
                  <Text style={styles.sectionLabel}>Pinned</Text>
                  <Text style={styles.countText}>{pinnedChats.length}</Text>
                </View>
                {pinnedChats.map((chat) => {
                  const active = chat.id === activeChatId;
                  return (
                    <TouchableOpacity
                      key={chat.id}
                      onPress={() => {
                        selectChat(chat.id);
                        onClose();
                      }}
                      style={[styles.itemRow, active && styles.itemRowActive]}
                    >
                      <Pin size={13} color="#fbbf24" />
                      <Text
                        numberOfLines={1}
                        style={[styles.itemText, active && styles.itemTextActive]}
                      >
                        {chat.title || "New Chat"}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}

            {/* Recent Chats */}
            <View style={[styles.sectionHeader, { marginTop: 14 }]}>
              <Text style={styles.sectionLabel}>Recent Chats</Text>
              <Text style={styles.countText}>{recentChats.length}</Text>
            </View>

            {recentChats.length === 0 ? (
              <Text style={styles.emptyHint}>No recent chats yet</Text>
            ) : (
              recentChats.map((chat) => {
                const active = chat.id === activeChatId;
                return (
                  <TouchableOpacity
                    key={chat.id}
                    onPress={() => {
                      selectChat(chat.id);
                      onClose();
                    }}
                    style={[styles.itemRow, active && styles.itemRowActive]}
                  >
                    <MessageSquare
                      size={14}
                      color={active ? "#67e8f9" : COREX_DARK.textMuted}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.itemText, active && styles.itemTextActive]}
                    >
                      {chat.title || "New Chat"}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          {/* Bottom User & Account Switcher */}
          <View style={styles.footer}>
            {showAccounts && savedAccounts.length > 1 && (
              <View style={styles.switcherBox}>
                {savedAccounts
                  .filter((a) => a.email !== user?.email)
                  .map((acc) => (
                    <TouchableOpacity
                      key={acc.email}
                      onPress={async () => {
                        try {
                          await switchAccount(acc);
                          setShowAccounts(false);
                        } catch (e: any) {
                          Alert.alert("Switch Account", e?.message || "Please sign in again.");
                        }
                      }}
                      style={styles.switchItem}
                    >
                      <Text numberOfLines={1} style={styles.switchEmail}>
                        {acc.email}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </View>
            )}

            <View style={styles.userRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase()}
                </Text>
              </View>
              <View style={styles.userInfo}>
                <Text numberOfLines={1} style={styles.userName}>
                  {user?.full_name || "User"}
                </Text>
                <Text numberOfLines={1} style={styles.userEmail}>
                  {user?.email || ""}
                </Text>
              </View>
              {savedAccounts.length > 1 && (
                <TouchableOpacity
                  onPress={() => setShowAccounts((p) => !p)}
                  style={styles.footerActionBtn}
                  accessibilityLabel="Switch Account"
                >
                  <ArrowLeftRight size={16} color={COREX_DARK.accentSecondary} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  void signOut();
                }}
                style={styles.footerActionBtn}
                accessibilityLabel="Log out"
              >
                <LogOut size={16} color={COREX_DARK.danger} />
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: "row", backgroundColor: "rgba(0,0,0,0.65)" },
  backdrop: { flex: 1 },
  drawer: {
    width: "80%",
    maxWidth: 310,
    backgroundColor: COREX_DARK.bg,
    borderRightWidth: 1,
    borderRightColor: COREX_DARK.border,
    paddingHorizontal: 14,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 28, height: 28, borderRadius: 14 },
  brandName: { fontSize: 16, fontWeight: "700", color: COREX_DARK.text },
  versionBadge: {
    backgroundColor: "rgba(139, 92, 246, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.35)",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  versionText: { fontSize: 10, fontWeight: "700", color: "#c4b5fd" },
  newChatWrap: { borderRadius: 12, overflow: "hidden", marginBottom: 10 },
  newChatBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
  },
  newChatText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: COREX_DARK.text, fontSize: 12, padding: 0 },
  scroll: { flex: 1 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  sectionLabel: { fontSize: 11, fontWeight: "700", color: COREX_DARK.textMuted },
  countText: { fontSize: 10, color: COREX_DARK.textMuted },
  newProjBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.3)",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  newProjText: { fontSize: 10, fontWeight: "600", color: "#c4b5fd" },
  createProjBox: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 8,
  },
  createProjInput: {
    flex: 1,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: COREX_DARK.text,
    fontSize: 12,
  },
  createProjSave: {
    backgroundColor: COREX_DARK.accentPrimary,
    borderRadius: 8,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  createProjSaveText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  emptyHint: { fontSize: 11, color: COREX_DARK.textMuted, paddingHorizontal: 8, paddingVertical: 6 },
  itemRowWrap: { flexDirection: "row", alignItems: "center" },
  itemRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
  },
  itemRowActive: { backgroundColor: "rgba(255,255,255,0.08)" },
  itemText: { flex: 1, fontSize: 13, color: COREX_DARK.textSecondary },
  itemTextActive: { color: COREX_DARK.text, fontWeight: "600" },
  deleteIconBtn: { padding: 6 },
  navLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 10,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "rgba(6, 182, 212, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.25)",
  },
  navLinkText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: COREX_DARK.text,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COREX_DARK.border,
    paddingVertical: 10,
    gap: 8,
  },
  switcherBox: {
    backgroundColor: COREX_DARK.surfaceElevated,
    borderRadius: 10,
    padding: 6,
    gap: 4,
  },
  switchItem: { paddingVertical: 6, paddingHorizontal: 8, borderRadius: 6 },
  switchEmail: { fontSize: 12, color: COREX_DARK.accentSecondary },
  userRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COREX_DARK.accentPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  userInfo: { flex: 1 },
  userName: { fontSize: 12, fontWeight: "600", color: COREX_DARK.text },
  userEmail: { fontSize: 10, color: COREX_DARK.textMuted },
  footerActionBtn: { padding: 6 },
});
