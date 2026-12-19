import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Modal,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import {
  ArrowLeft,
  Plus,
  Search,
  Star,
  Copy,
  Check,
  Edit3,
  Trash2,
  Send,
  X,
  BookOpen,
} from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useAuth } from "../../src/context/AuthContext";
import { useWorkspace } from "../../src/context/WorkspaceContext";
import {
  BUILTIN_PROMPTS,
  DEFAULT_PROMPT_CATEGORIES,
  PromptItem,
  promptsApi,
  extractPlaceholders,
  applyPlaceholders,
} from "../../src/lib/promptsApi";

export default function PromptLibraryScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const { setPendingDraft } = useWorkspace();

  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<PromptItem | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState<string>("My Prompts");
  const [formCustomCategory, setFormCustomCategory] = useState("");
  const [formContent, setFormContent] = useState("");
  const [saving, setSaving] = useState(false);

  // Placeholder Fill Modal
  const [placeholderPrompt, setPlaceholderPrompt] = useState<PromptItem | null>(
    null
  );
  const [placeholderKeys, setPlaceholderKeys] = useState<string[]>([]);
  const [placeholderValues, setPlaceholderValues] = useState<
    Record<string, string>
  >({});

  const loadPrompts = useCallback(async () => {
    setLoading(true);
    try {
      if (token) {
        const res = await promptsApi.list(token);
        const userPrompts = Array.isArray(res.prompts) ? res.prompts : [];
        setPrompts([...userPrompts, ...BUILTIN_PROMPTS]);
      } else {
        setPrompts(BUILTIN_PROMPTS);
      }
    } catch {
      setPrompts(BUILTIN_PROMPTS);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadPrompts();
  }, [loadPrompts]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All", ...DEFAULT_PROMPT_CATEGORIES]);
    for (const p of prompts) {
      if (p.category?.trim()) set.add(p.category.trim());
    }
    return Array.from(set);
  }, [prompts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prompts.filter((p) => {
      if (favoritesOnly && !p.is_favorite) return false;
      if (selectedCategory !== "All" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [prompts, favoritesOnly, selectedCategory, search]);

  const openCreateModal = () => {
    setEditingPrompt(null);
    setFormTitle("");
    setFormCategory("My Prompts");
    setFormCustomCategory("");
    setFormContent("");
    setEditorOpen(true);
  };

  const openEditModal = (p: PromptItem) => {
    setEditingPrompt(p);
    setFormTitle(p.title);
    const isDefault = (DEFAULT_PROMPT_CATEGORIES as readonly string[]).includes(
      p.category
    );
    setFormCategory(isDefault ? p.category : "__custom__");
    setFormCustomCategory(isDefault ? "" : p.category);
    setFormContent(p.content);
    setEditorOpen(true);
  };

  const handleSavePrompt = async () => {
    if (!token) {
      Alert.alert("Sign in required", "Please sign in to save prompts.");
      return;
    }
    const finalCat =
      formCategory === "__custom__"
        ? formCustomCategory.trim() || "Custom Templates"
        : formCategory;
    if (!formTitle.trim() || !formContent.trim()) {
      Alert.alert("Missing fields", "Enter both a title and prompt content.");
      return;
    }
    setSaving(true);
    try {
      if (editingPrompt && !editingPrompt.builtIn) {
        await promptsApi.update(token, {
          id: editingPrompt.id,
          title: formTitle.trim(),
          category: finalCat,
          content: formContent.trim(),
        });
      } else {
        await promptsApi.create(token, {
          title: formTitle.trim(),
          category: finalCat,
          content: formContent.trim(),
        });
      }
      setEditorOpen(false);
      await loadPrompts();
    } catch (e: any) {
      Alert.alert("Save failed", e?.message || "Could not save prompt.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (p: PromptItem) => {
    if (p.builtIn) {
      // Save a personal copy as favorite
      if (!token) return;
      try {
        await promptsApi.create(token, {
          title: p.title,
          category: p.category,
          content: p.content,
          is_favorite: true,
        });
        await loadPrompts();
      } catch {}
      return;
    }
    if (!token) return;
    const nextFav = !p.is_favorite;
    setPrompts((prev) =>
      prev.map((item) =>
        item.id === p.id ? { ...item, is_favorite: nextFav } : item
      )
    );
    try {
      await promptsApi.update(token, { id: p.id, is_favorite: nextFav });
    } catch {}
  };

  const handleDelete = (p: PromptItem) => {
    if (!token || p.builtIn) return;
    Alert.alert("Delete Prompt", `Delete "${p.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await promptsApi.remove(token, p.id);
            setPrompts((prev) => prev.filter((x) => x.id !== p.id));
          } catch (e: any) {
            Alert.alert("Delete failed", e?.message || "Could not delete.");
          }
        },
      },
    ]);
  };

  const handleCopy = async (p: PromptItem) => {
    await Clipboard.setStringAsync(p.content);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId((c) => (c === p.id ? null : c)), 1500);
  };

  const handleUseInChat = (p: PromptItem) => {
    const keys = extractPlaceholders(p.content);
    if (keys.length > 0) {
      const initVals: Record<string, string> = {};
      for (const k of keys) initVals[k] = "";
      setPlaceholderKeys(keys);
      setPlaceholderValues(initVals);
      setPlaceholderPrompt(p);
      return;
    }
    setPendingDraft(p.content);
    router.back();
  };

  const handleApplyPlaceholders = () => {
    if (!placeholderPrompt) return;
    const filled = applyPlaceholders(
      placeholderPrompt.content,
      placeholderValues
    );
    setPlaceholderPrompt(null);
    setPendingDraft(filled);
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.iconBtn}
          accessibilityLabel="Back"
        >
          <ArrowLeft size={18} color={COREX_DARK.text} />
        </TouchableOpacity>

        <View style={styles.titleWrap}>
          <BookOpen size={16} color={COREX_DARK.accentSecondary} />
          <Text style={styles.headerTitle}>Prompt Library</Text>
        </View>

        <TouchableOpacity
          onPress={openCreateModal}
          style={styles.addBtn}
          accessibilityLabel="New Prompt"
        >
          <Plus size={16} color="#fff" />
          <Text style={styles.addBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* Search + Favorites Filter */}
      <View style={styles.filterRow}>
        <View style={styles.searchBox}>
          <Search size={14} color={COREX_DARK.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search prompts or {{placeholders}}..."
            placeholderTextColor={COREX_DARK.textMuted}
            style={styles.searchInput}
          />
        </View>
        <TouchableOpacity
          onPress={() => setFavoritesOnly((f) => !f)}
          style={[styles.favFilterBtn, favoritesOnly && styles.favFilterActive]}
        >
          <Star
            size={15}
            color={favoritesOnly ? "#fbbf24" : COREX_DARK.textSecondary}
            fill={favoritesOnly ? "#fbbf24" : "transparent"}
          />
        </TouchableOpacity>
      </View>

      {/* Category Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.catScroll}
        contentContainerStyle={styles.catRow}
      >
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => setSelectedCategory(cat)}
              style={[styles.catChip, active && styles.catChipActive]}
            >
              <Text
                style={[styles.catChipText, active && styles.catChipTextActive]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Prompt List */}
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={COREX_DARK.accentSecondary}
            style={{ marginTop: 32 }}
          />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No prompts found</Text>
            <Text style={styles.emptySub}>
              Try another category or tap &quot;+ New&quot; to create a reusable
              prompt template.
            </Text>
          </View>
        ) : (
          filtered.map((p) => {
            const keys = extractPlaceholders(p.content);
            const copied = copiedId === p.id;
            return (
              <View key={p.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{p.title}</Text>
                    <Text style={styles.cardCat}>
                      {p.category}
                      {p.builtIn ? " • Template" : ""}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => void handleToggleFavorite(p)}
                    style={styles.starBtn}
                  >
                    <Star
                      size={16}
                      color={p.is_favorite ? "#fbbf24" : COREX_DARK.textMuted}
                      fill={p.is_favorite ? "#fbbf24" : "transparent"}
                    />
                  </TouchableOpacity>
                </View>

                <Text numberOfLines={3} style={styles.cardBody}>
                  {p.content}
                </Text>

                {keys.length > 0 && (
                  <View style={styles.placeholdersRow}>
                    {keys.map((k) => (
                      <View key={k} style={styles.phBadge}>
                        <Text style={styles.phBadgeText}>{`{{${k}}}`}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    onPress={() => handleUseInChat(p)}
                    style={styles.useBtn}
                  >
                    <Send size={13} color="#fff" />
                    <Text style={styles.useBtnText}>Use in Chat</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => void handleCopy(p)}
                    style={styles.secondaryBtn}
                  >
                    {copied ? (
                      <Check size={13} color={COREX_DARK.success} />
                    ) : (
                      <Copy size={13} color={COREX_DARK.textSecondary} />
                    )}
                    <Text style={styles.secondaryBtnText}>
                      {copied ? "Copied" : "Copy"}
                    </Text>
                  </TouchableOpacity>

                  {!p.builtIn && (
                    <>
                      <TouchableOpacity
                        onPress={() => openEditModal(p)}
                        style={styles.iconActionBtn}
                      >
                        <Edit3 size={14} color={COREX_DARK.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDelete(p)}
                        style={styles.iconActionBtn}
                      >
                        <Trash2 size={14} color={COREX_DARK.danger} />
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Prompt Modal */}
      <Modal
        visible={editorOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setEditorOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingPrompt ? "Edit Prompt" : "New Prompt"}
              </Text>
              <TouchableOpacity onPress={() => setEditorOpen(false)}>
                <X size={18} color={COREX_DARK.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }}>
              <Text style={styles.fieldLabel}>Title</Text>
              <TextInput
                value={formTitle}
                onChangeText={setFormTitle}
                placeholder="e.g. Weekly Status Update"
                placeholderTextColor={COREX_DARK.textMuted}
                style={styles.fieldInput}
              />

              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.catPickRow}>
                {[...DEFAULT_PROMPT_CATEGORIES, "__custom__"].map((c) => {
                  const active = formCategory === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setFormCategory(c)}
                      style={[styles.pickChip, active && styles.pickChipActive]}
                    >
                      <Text
                        style={[
                          styles.pickChipText,
                          active && styles.pickChipTextActive,
                        ]}
                      >
                        {c === "__custom__" ? "+ Custom" : c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {formCategory === "__custom__" && (
                <TextInput
                  value={formCustomCategory}
                  onChangeText={setFormCustomCategory}
                  placeholder="Custom category name..."
                  placeholderTextColor={COREX_DARK.textMuted}
                  style={[styles.fieldInput, { marginTop: 8 }]}
                />
              )}

              <Text style={styles.fieldLabel}>
                Prompt Content (use {"{{placeholder}}"} for variables)
              </Text>
              <TextInput
                value={formContent}
                onChangeText={setFormContent}
                placeholder="Write your prompt template here..."
                placeholderTextColor={COREX_DARK.textMuted}
                multiline
                style={styles.fieldTextArea}
              />
            </ScrollView>

            <TouchableOpacity
              onPress={() => void handleSavePrompt()}
              disabled={saving}
              style={styles.saveBtn}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Save Prompt</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Placeholder Fill Modal */}
      <Modal
        visible={Boolean(placeholderPrompt)}
        transparent
        animationType="fade"
        onRequestClose={() => setPlaceholderPrompt(null)}
      >
        <View style={styles.modalBackdropCenter}>
          <View style={styles.phCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Fill Placeholders</Text>
              <TouchableOpacity onPress={() => setPlaceholderPrompt(null)}>
                <X size={18} color={COREX_DARK.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 320 }}>
              {placeholderKeys.map((k) => (
                <View key={k} style={{ marginBottom: 10 }}>
                  <Text style={styles.fieldLabel}>{k}</Text>
                  <TextInput
                    value={placeholderValues[k] || ""}
                    onChangeText={(val) =>
                      setPlaceholderValues((prev) => ({ ...prev, [k]: val }))
                    }
                    placeholder={`Enter ${k}...`}
                    placeholderTextColor={COREX_DARK.textMuted}
                    style={styles.fieldInput}
                  />
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              onPress={handleApplyPlaceholders}
              style={styles.saveBtn}
            >
              <Text style={styles.saveBtnText}>Insert Into Chat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COREX_DARK.bg },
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
  titleWrap: { flexDirection: "row", alignItems: "center", gap: 7 },
  headerTitle: { fontSize: 16, fontWeight: "700", color: COREX_DARK.text },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COREX_DARK.accentPrimary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
  },
  addBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, color: COREX_DARK.text, fontSize: 13.5 },
  favFilterBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    alignItems: "center",
    justifyContent: "center",
  },
  favFilterActive: {
    borderColor: "#fbbf24",
    backgroundColor: "rgba(251, 191, 36, 0.14)",
  },
  catScroll: { maxHeight: 48, marginTop: 10 },
  catRow: { paddingHorizontal: 14, gap: 8, alignItems: "center" },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  catChipActive: {
    borderColor: COREX_DARK.accentSecondary,
    backgroundColor: "rgba(6, 182, 212, 0.16)",
  },
  catChipText: { fontSize: 12.5, color: COREX_DARK.textSecondary, fontWeight: "500" },
  catChipTextActive: { color: "#67e8f9", fontWeight: "700" },
  listScroll: { flex: 1, marginTop: 8 },
  listContent: { padding: 14, gap: 12, paddingBottom: 28 },
  emptyCard: {
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: COREX_DARK.text },
  emptySub: {
    fontSize: 13,
    color: COREX_DARK.textSecondary,
    textAlign: "center",
  },
  card: {
    backgroundColor: COREX_DARK.surface,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: COREX_DARK.text },
  cardCat: { fontSize: 11.5, color: COREX_DARK.accentSecondary, marginTop: 2 },
  starBtn: { padding: 4 },
  cardBody: { fontSize: 13, color: COREX_DARK.textSecondary, lineHeight: 19 },
  placeholdersRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  phBadge: {
    backgroundColor: "rgba(139, 92, 246, 0.16)",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  phBadgeText: { fontSize: 11, color: "#e9d5ff", fontWeight: "600" },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  useBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COREX_DARK.accentPrimary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  useBtnText: { fontSize: 12.5, fontWeight: "700", color: "#fff" },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: COREX_DARK.textSecondary,
  },
  iconActionBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.68)",
    justifyContent: "flex-end",
  },
  modalBackdropCenter: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.68)",
    justifyContent: "center",
    padding: 20,
  },
  modalSheet: {
    backgroundColor: COREX_DARK.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    padding: 18,
    gap: 12,
  },
  phCard: {
    backgroundColor: COREX_DARK.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: { fontSize: 16, fontWeight: "700", color: COREX_DARK.text },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COREX_DARK.textSecondary,
    marginTop: 10,
    marginBottom: 5,
  },
  fieldInput: {
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COREX_DARK.text,
    fontSize: 13.5,
  },
  fieldTextArea: {
    minHeight: 110,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    padding: 12,
    color: COREX_DARK.text,
    fontSize: 13.5,
    textAlignVertical: "top",
  },
  catPickRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  pickChipActive: {
    borderColor: COREX_DARK.accentSecondary,
    backgroundColor: "rgba(6, 182, 212, 0.16)",
  },
  pickChipText: { fontSize: 12, color: COREX_DARK.textSecondary },
  pickChipTextActive: { color: "#67e8f9", fontWeight: "700" },
  saveBtn: {
    backgroundColor: COREX_DARK.accentPrimary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  saveBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
});
