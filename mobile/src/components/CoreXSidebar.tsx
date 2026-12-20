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
  Vibration,
  Pressable,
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
  Trash2,
  BookOpen,
  Pencil,
  Archive,
  Lock,
  Unlock,
  FolderInput,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  X,
  Check,
} from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceContext";
import UserProfileMenuModal from "./UserProfileMenuModal";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function CoreXSidebar({ visible, onClose }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const {
    chats,
    projects,
    activeChatId,
    activeProjectId,
    selectChat,
    startNewChat,
    openProject,
    createProject,
    renameProject,
    deleteProject,
    pinChat,
    renameChat,
    archiveChat,
    lockChat,
    deleteChat,
    assignChatToProject,
  } = useWorkspace();

  const [search, setSearch] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [profileMenuVisible, setProfileMenuVisible] = useState(false);
  const [contextChat, setContextChat] = useState<any | null>(null);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [renamingProjectId, setRenamingProjectId] = useState<string | null>(null);
  const [projectPickerVisible, setProjectPickerVisible] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showAllPinned, setShowAllPinned] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);

  const needle = search.trim().toLowerCase();

  const handleChatPress = (chat: any) => {
    if (chat.locked) {
      Alert.alert(
        "Locked Conversation",
        `"${chat.title}" is protected with chat lock. Open conversation?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Open",
            onPress: () => {
              selectChat(chat.id);
              onClose();
            },
          },
        ]
      );
      return;
    }
    selectChat(chat.id);
    onClose();
  };

  const handleChatLongPress = (chat: any) => {
    try {
      Vibration.vibrate(40);
    } catch {}
    setContextChat(chat);
  };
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

  const archivedChats = useMemo(
    () =>
      chats.filter(
        (c) =>
          c.archived &&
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
    <>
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
                  source={require("../../assets/albabyte-logo.jpg")}
                  style={styles.logo}
                />
                <Text style={styles.brandName}>AlbaByte</Text>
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

            {/* Prompt Library */}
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

            {/* Scrollable middle body */}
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
                        onPress={() => {
                          setContextChat(null);
                          setRenamingProjectId(proj.id);
                          setRenameInput(proj.name);
                          setRenameModalVisible(true);
                        }}
                        style={styles.deleteIconBtn}
                        accessibilityLabel="Rename project"
                      >
                        <Pencil size={13} color={COREX_DARK.textMuted} />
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
              {pinnedChats.length > 0 && (() => {
                const isSearching = needle.length > 0;
                const visiblePinned =
                  isSearching || showAllPinned ? pinnedChats : pinnedChats.slice(0, 5);
                const hiddenPinnedCount = Math.max(0, pinnedChats.length - 5);
                return (
                  <View style={styles.chatGroupWrap}>
                    <View style={styles.premiumSectionHeader}>
                      <View style={styles.sectionTitleRow}>
                        <Pin size={12} color="#fbbf24" />
                        <Text style={styles.premiumSectionLabel}>PINNED</Text>
                      </View>
                      <View style={styles.pinnedCountPill}>
                        <Text style={styles.pinnedCountText}>{pinnedChats.length}</Text>
                      </View>
                    </View>
                    <View style={styles.chatCardsList}>
                      {visiblePinned.map((chat) => {
                        const active = chat.id === activeChatId;
                        return (
                          <TouchableOpacity
                            key={chat.id}
                            activeOpacity={0.8}
                            onPress={() => handleChatPress(chat)}
                            onLongPress={() => handleChatLongPress(chat)}
                            delayLongPress={400}
                            style={[
                              styles.premiumChatCard,
                              active && styles.premiumChatCardActive,
                            ]}
                          >
                            {active && <View style={styles.activeAccentBar} />}
                            <View style={styles.pinnedIconBadge}>
                              <Pin size={12} color="#fbbf24" />
                            </View>
                            <Text
                              numberOfLines={1}
                              style={[styles.itemText, active && styles.itemTextActive]}
                            >
                              {chat.title}
                            </Text>
                            {chat.locked && <Lock size={12} color="#fbbf24" />}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {!isSearching && hiddenPinnedCount > 0 && (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setShowAllPinned((p) => !p)}
                        style={styles.moreChatsBtn}
                      >
                        {showAllPinned ? (
                          <>
                            <ChevronUp size={14} color="#fcd34d" />
                            <Text style={[styles.moreChatsText, { color: "#fcd34d" }]}>
                              Show less
                            </Text>
                          </>
                        ) : (
                          <>
                            <ChevronDown size={14} color="#fcd34d" />
                            <Text style={[styles.moreChatsText, { color: "#fcd34d" }]}>
                              More pinned (+{hiddenPinnedCount})
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })()}

              {/* Recent Chats */}
              {(() => {
                const isSearching = needle.length > 0;
                const visibleRecent =
                  isSearching || showAllRecent ? recentChats : recentChats.slice(0, 5);
                const hiddenRecentCount = Math.max(0, recentChats.length - 5);
                return (
                  <View style={styles.chatGroupWrap}>
                    <View style={styles.premiumSectionHeader}>
                      <View style={styles.sectionTitleRow}>
                        <MessageSquare size={12} color="#67e8f9" />
                        <Text style={styles.premiumSectionLabel}>RECENT CHATS</Text>
                      </View>
                      <View style={styles.countPill}>
                        <Text style={styles.countPillText}>{recentChats.length}</Text>
                      </View>
                    </View>
                    {recentChats.length === 0 ? (
                      <View style={styles.emptyCard}>
                        <Text style={styles.emptyHint}>No saved chats yet</Text>
                      </View>
                    ) : (
                      <>
                        <View style={styles.chatCardsList}>
                          {visibleRecent.map((chat) => {
                            const active = chat.id === activeChatId;
                            return (
                              <TouchableOpacity
                                key={chat.id}
                                activeOpacity={0.8}
                                onPress={() => handleChatPress(chat)}
                                onLongPress={() => handleChatLongPress(chat)}
                                delayLongPress={400}
                                style={[
                                  styles.premiumChatCard,
                                  active && styles.premiumChatCardActive,
                                ]}
                              >
                                {active && <View style={styles.activeAccentBar} />}
                                <View
                                  style={[
                                    styles.recentIconBadge,
                                    active && styles.recentIconBadgeActive,
                                  ]}
                                >
                                  <MessageSquare
                                    size={12}
                                    color={active ? "#67e8f9" : COREX_DARK.textMuted}
                                  />
                                </View>
                                <Text
                                  numberOfLines={1}
                                  style={[styles.itemText, active && styles.itemTextActive]}
                                >
                                  {chat.title}
                                </Text>
                                {chat.locked && <Lock size={12} color="#fbbf24" />}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        {!isSearching && hiddenRecentCount > 0 && (
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => setShowAllRecent((p) => !p)}
                            style={styles.moreChatsBtn}
                          >
                            {showAllRecent ? (
                              <>
                                <ChevronUp size={14} color="#67e8f9" />
                                <Text style={styles.moreChatsText}>Show less</Text>
                              </>
                            ) : (
                              <>
                                <ChevronDown size={14} color="#67e8f9" />
                                <Text style={styles.moreChatsText}>
                                  More chats (+{hiddenRecentCount})
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>
                );
              })()}

              {/* Archived Chats (Collapsible, matching Web) */}
              {archivedChats.length > 0 && (
                <>
                  <TouchableOpacity
                    onPress={() => setShowArchived((p) => !p)}
                    style={[styles.sectionHeader, { marginTop: 14 }]}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Archive size={12} color={COREX_DARK.textMuted} />
                      <Text style={styles.sectionLabel}>
                        Archived ({archivedChats.length})
                      </Text>
                    </View>
                    <Text style={styles.countText}>{showArchived ? "Hide" : "Show"}</Text>
                  </TouchableOpacity>
                  {showArchived &&
                    archivedChats.map((chat) => (
                      <TouchableOpacity
                        key={chat.id}
                        onPress={() => handleChatPress(chat)}
                        onLongPress={() => handleChatLongPress(chat)}
                        delayLongPress={400}
                        style={styles.itemRow}
                      >
                        <Archive size={13} color={COREX_DARK.textMuted} />
                        <Text numberOfLines={1} style={styles.itemText}>
                          {chat.title}
                        </Text>
                        <TouchableOpacity
                          onPress={() => void archiveChat(chat.id)}
                          style={{ paddingHorizontal: 6, paddingVertical: 2 }}
                        >
                          <Text style={{ fontSize: 11, color: "#67e8f9", fontWeight: "600" }}>
                            Restore
                          </Text>
                        </TouchableOpacity>
                      </TouchableOpacity>
                    ))}
                </>
              )}
            </ScrollView>

            {/* Fixed Footer: User Profile triggers UserProfileMenuModal */}
            <View style={styles.footer}>
              <TouchableOpacity
                onPress={() => setProfileMenuVisible(true)}
                activeOpacity={0.8}
                style={styles.userRow}
              >
                <LinearGradient
                  colors={COREX_DARK.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.avatar}
                >
                  <Text style={styles.avatarText}>
                    {(user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase()}
                  </Text>
                </LinearGradient>
                <View style={styles.userInfo}>
                  <Text numberOfLines={1} style={styles.userName}>
                    {user?.full_name || "AlbaByte User"}
                  </Text>
                  <Text numberOfLines={1} style={styles.userEmail}>
                    {user?.email || ""}
                  </Text>
                </View>
                <MoreHorizontal size={16} color={COREX_DARK.textMuted} />
              </TouchableOpacity>
            </View>
          </SafeAreaView>
          <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        </View>
      </Modal>

      {/* Account Profile Menu Modal */}
      <UserProfileMenuModal
        visible={profileMenuVisible}
        onClose={() => setProfileMenuVisible(false)}
        onSidebarClose={onClose}
      />

      {/* ChatGPT-style Floating Contextual Action Menu */}
      <Modal
        visible={!!contextChat && !renameModalVisible && !projectPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setContextChat(null)}
      >
        <Pressable
          style={styles.contextBackdrop}
          onPress={() => setContextChat(null)}
        >
          <View style={styles.contextCard}>
            <View style={styles.contextHeader}>
              <Text numberOfLines={1} style={styles.contextTitle}>
                {contextChat?.title}
              </Text>
              <TouchableOpacity
                onPress={() => setContextChat(null)}
                style={styles.contextCloseBtn}
              >
                <X size={16} color={COREX_DARK.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.contextDivider} />

            {/* 1. Pin / Unpin */}
            <TouchableOpacity
              style={styles.contextItem}
              onPress={async () => {
                if (!contextChat) return;
                await pinChat(contextChat.id);
                setContextChat(null);
              }}
            >
              <Pin size={18} color="#ffffff" />
              <Text style={styles.contextItemText}>
                {contextChat?.pinned ? "Unpin conversation" : "Pin conversation"}
              </Text>
            </TouchableOpacity>

            {/* 2. Rename */}
            <TouchableOpacity
              style={styles.contextItem}
              onPress={() => {
                if (!contextChat) return;
                setRenameInput(contextChat.title);
                setRenameModalVisible(true);
              }}
            >
              <Pencil size={18} color="#ffffff" />
              <Text style={styles.contextItemText}>Rename</Text>
            </TouchableOpacity>

            {/* 3. Add to Project */}
            <TouchableOpacity
              style={styles.contextItem}
              onPress={() => {
                setProjectPickerVisible(true);
              }}
            >
              <FolderInput size={18} color="#ffffff" />
              <Text style={styles.contextItemText}>
                {contextChat?.projectId ? "Change project" : "Add to project"}
              </Text>
            </TouchableOpacity>

            {/* 4. Archive */}
            <TouchableOpacity
              style={styles.contextItem}
              onPress={async () => {
                if (!contextChat) return;
                await archiveChat(contextChat.id);
                setContextChat(null);
              }}
            >
              <Archive size={18} color="#ffffff" />
              <Text style={styles.contextItemText}>
                {contextChat?.archived ? "Unarchive conversation" : "Archive conversation"}
              </Text>
            </TouchableOpacity>

            {/* 5. Lock Chat */}
            <TouchableOpacity
              style={styles.contextItem}
              onPress={async () => {
                if (!contextChat) return;
                await lockChat(contextChat.id);
                setContextChat(null);
              }}
            >
              {contextChat?.locked ? (
                <Unlock size={18} color="#fbbf24" />
              ) : (
                <Lock size={18} color="#ffffff" />
              )}
              <Text style={styles.contextItemText}>
                {contextChat?.locked ? "Unlock conversation" : "Lock conversation"}
              </Text>
            </TouchableOpacity>

            <View style={styles.contextDivider} />

            {/* 6. Delete */}
            <TouchableOpacity
              style={styles.contextItem}
              onPress={() => {
                if (!contextChat) return;
                const target = contextChat;
                Alert.alert(
                  "Delete Conversation",
                  `Are you sure you want to permanently delete "${target.title}"?`,
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: async () => {
                        await deleteChat(target.id);
                        setContextChat(null);
                      },
                    },
                  ]
                );
              }}
            >
              <Trash2 size={18} color="#ef4444" />
              <Text style={[styles.contextItemText, styles.contextItemDelete]}>
                Delete
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Rename Chat Modal */}
      <Modal
        visible={renameModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameModalVisible(false)}
      >
        <Pressable
          style={styles.contextBackdrop}
          onPress={() => setRenameModalVisible(false)}
        >
          <View style={styles.dialogCard}>
            <Text style={styles.dialogTitle}>
              {renamingProjectId ? "Rename Project" : "Rename Conversation"}
            </Text>
            <TextInput
              value={renameInput}
              onChangeText={setRenameInput}
              placeholder={renamingProjectId ? "Enter new project name" : "Enter new conversation title"}
              placeholderTextColor={COREX_DARK.textMuted}
              style={styles.dialogInput}
              autoFocus
              selectTextOnFocus
            />
            <View style={styles.dialogBtnRow}>
              <TouchableOpacity
                style={styles.dialogCancelBtn}
                onPress={() => {
                  setRenameModalVisible(false);
                  setRenamingProjectId(null);
                }}
              >
                <Text style={styles.dialogCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.dialogSaveBtn}
                onPress={async () => {
                  if (renamingProjectId && renameInput.trim()) {
                    await renameProject(renamingProjectId, renameInput.trim());
                  } else if (contextChat && renameInput.trim()) {
                    await renameChat(contextChat.id, renameInput.trim());
                  }
                  setRenameModalVisible(false);
                  setRenamingProjectId(null);
                  setContextChat(null);
                }}
              >
                <Text style={styles.dialogSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Add / Assign to Project Modal */}
      <Modal
        visible={projectPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setProjectPickerVisible(false)}
      >
        <Pressable
          style={styles.contextBackdrop}
          onPress={() => setProjectPickerVisible(false)}
        >
          <View style={styles.dialogCard}>
            <Text style={styles.dialogTitle}>Add to Project</Text>
            <Text style={styles.dialogSub}>
              Select a project workspace for this conversation.
            </Text>
            <ScrollView style={{ maxHeight: 200, marginVertical: 8 }}>
              {projects.length === 0 ? (
                <Text style={styles.emptyHint}>No projects created yet.</Text>
              ) : (
                projects.map((proj) => {
                  const isCurrent = contextChat?.projectId === proj.id;
                  return (
                    <TouchableOpacity
                      key={proj.id}
                      style={[
                        styles.projectPickerItem,
                        isCurrent && styles.projectPickerItemActive,
                      ]}
                      onPress={async () => {
                        if (contextChat) {
                          await assignChatToProject(contextChat.id, proj.id);
                        }
                        setProjectPickerVisible(false);
                        setContextChat(null);
                      }}
                    >
                      <FolderOpen
                        size={16}
                        color={isCurrent ? "#22d3ee" : "#ffffff"}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.projectPickerText,
                          isCurrent && styles.projectPickerTextActive,
                        ]}
                      >
                        {proj.name}
                      </Text>
                      {isCurrent && <Check size={14} color="#22d3ee" />}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            {contextChat?.projectId && (
              <TouchableOpacity
                style={styles.removeProjectBtn}
                onPress={async () => {
                  if (contextChat) {
                    await assignChatToProject(contextChat.id, null);
                  }
                  setProjectPickerVisible(false);
                  setContextChat(null);
                }}
              >
                <Text style={styles.removeProjectText}>Remove from project</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.dialogCancelBtn}
              onPress={() => setProjectPickerVisible(false)}
            >
              <Text style={styles.dialogCancelText}>Done</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </>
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
    marginBottom: 6,
  },
  searchInput: { flex: 1, color: COREX_DARK.text, fontSize: 12, padding: 0 },
  navLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "rgba(6, 182, 212, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.22)",
  },
  navLinkText: {
    fontSize: 13,
    fontWeight: "600",
    color: COREX_DARK.text,
  },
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
  footer: {
    borderTopWidth: 1,
    borderTopColor: COREX_DARK.border,
    paddingVertical: 12,
    marginTop: 6,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderRadius: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COREX_DARK.accentPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  userInfo: { flex: 1 },
  userName: { fontSize: 12.5, fontWeight: "600", color: COREX_DARK.text },
  userEmail: { fontSize: 10.5, color: COREX_DARK.textMuted },
  contextBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  contextCard: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: "#111827",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 20,
  },
  contextHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  contextTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#ffffff",
    letterSpacing: -0.2,
  },
  contextCloseBtn: {
    padding: 4,
    marginLeft: 8,
  },
  contextDivider: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    marginVertical: 4,
  },
  contextItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  contextItemText: {
    fontSize: 14,
    color: "#ffffff",
    fontWeight: "500",
  },
  contextItemDelete: {
    color: "#ef4444",
    fontWeight: "600",
  },
  dialogCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#111827",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 20,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#ffffff",
    marginBottom: 4,
  },
  dialogSub: {
    fontSize: 12,
    color: COREX_DARK.textMuted,
    marginBottom: 12,
  },
  dialogInput: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: "#ffffff",
    fontSize: 14,
    marginBottom: 16,
  },
  dialogBtnRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  dialogCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
  },
  dialogCancelText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
  },
  dialogSaveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COREX_DARK.accentPrimary,
    alignItems: "center",
  },
  dialogSaveText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
  },
  projectPickerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  projectPickerItemActive: {
    backgroundColor: "rgba(6, 182, 212, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.3)",
  },
  projectPickerText: {
    flex: 1,
    fontSize: 13,
    color: "#ffffff",
  },
  projectPickerTextActive: {
    color: "#22d3ee",
    fontWeight: "600",
  },
  removeProjectBtn: {
    paddingVertical: 8,
    alignItems: "center",
    marginBottom: 8,
  },
  removeProjectText: {
    fontSize: 12,
    color: "#f59e0b",
    fontWeight: "500",
  },
  chatGroupWrap: {
    marginTop: 14,
  },
  premiumSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    marginBottom: 8,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  premiumSectionLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    color: COREX_DARK.textMuted,
    letterSpacing: 1.2,
  },
  pinnedCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "rgba(251, 191, 36, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.28)",
  },
  pinnedCountText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#fcd34d",
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  countPillText: {
    fontSize: 10,
    fontWeight: "700",
    color: COREX_DARK.textSecondary,
  },
  chatCardsList: {
    gap: 5,
  },
  premiumChatCard: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9.5,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.02)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.05)",
    overflow: "hidden",
  },
  premiumChatCardActive: {
    backgroundColor: "rgba(139, 92, 246, 0.16)",
    borderColor: "rgba(139, 92, 246, 0.4)",
  },
  activeAccentBar: {
    position: "absolute",
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: "#22d3ee",
  },
  pinnedIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: "rgba(251, 191, 36, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  recentIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  recentIconBadgeActive: {
    backgroundColor: "rgba(6, 182, 212, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(6, 182, 212, 0.3)",
  },
  moreChatsBtn: {
    marginTop: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: "rgba(255, 255, 255, 0.035)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
  },
  moreChatsText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#67e8f9",
  },
  emptyCard: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
});
