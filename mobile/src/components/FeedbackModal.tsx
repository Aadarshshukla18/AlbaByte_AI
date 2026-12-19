import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from "react-native";
import { X, ThumbsUp, ThumbsDown, Trash2 } from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";

const QUICK_REASONS = [
  "Inaccurate information",
  "Incomplete answer",
  "Wrong formatting",
  "Too verbose",
  "Helpful & clear",
];

type Props = {
  visible: boolean;
  initialRating: "like" | "dislike";
  initialReason?: string;
  hasExisting?: boolean;
  onClose: () => void;
  onSubmit: (rating: "like" | "dislike", reason: string) => void;
  onRemove?: () => void;
};

export default function FeedbackModal({
  visible,
  initialRating,
  initialReason = "",
  hasExisting = false,
  onClose,
  onSubmit,
  onRemove,
}: Props) {
  const [rating, setRating] = useState<"like" | "dislike">(initialRating);
  const [reason, setReason] = useState(initialReason);

  useEffect(() => {
    if (visible) {
      setRating(initialRating);
      setReason(initialReason);
    }
  }, [visible, initialRating, initialReason]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Message Feedback</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COREX_DARK.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.ratingRow}>
            <TouchableOpacity
              onPress={() => setRating("like")}
              style={[
                styles.ratingBtn,
                rating === "like" && styles.ratingLikeActive,
              ]}
            >
              <ThumbsUp
                size={15}
                color={rating === "like" ? "#fff" : COREX_DARK.textSecondary}
              />
              <Text
                style={[
                  styles.ratingText,
                  rating === "like" && { color: "#fff" },
                ]}
              >
                Like
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setRating("dislike")}
              style={[
                styles.ratingBtn,
                rating === "dislike" && styles.ratingDislikeActive,
              ]}
            >
              <ThumbsDown
                size={15}
                color={rating === "dislike" ? "#fff" : COREX_DARK.textSecondary}
              />
              <Text
                style={[
                  styles.ratingText,
                  rating === "dislike" && { color: "#fff" },
                ]}
              >
                Dislike
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.chipsWrap}>
            {QUICK_REASONS.map((chip) => {
              const selected = reason === chip;
              return (
                <TouchableOpacity
                  key={chip}
                  onPress={() => setReason(selected ? "" : chip)}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, selected && styles.chipTextActive]}
                  >
                    {chip}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Optional feedback details..."
            placeholderTextColor={COREX_DARK.textMuted}
            multiline
            style={styles.input}
          />

          <View style={styles.footer}>
            {hasExisting && onRemove ? (
              <TouchableOpacity
                onPress={() => {
                  onRemove();
                  onClose();
                }}
                style={styles.removeBtn}
              >
                <Trash2 size={14} color={COREX_DARK.danger} />
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <TouchableOpacity
              onPress={() => {
                onSubmit(rating, reason.trim());
                onClose();
              }}
              style={styles.saveBtn}
            >
              <Text style={styles.saveText}>Save Feedback</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.68)",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: COREX_DARK.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 16, fontWeight: "700", color: COREX_DARK.text },
  closeBtn: { padding: 4 },
  ratingRow: { flexDirection: "row", gap: 10 },
  ratingBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  ratingLikeActive: {
    backgroundColor: "#10b981",
    borderColor: "#10b981",
  },
  ratingDislikeActive: {
    backgroundColor: "#ef4444",
    borderColor: "#ef4444",
  },
  ratingText: { fontSize: 13, fontWeight: "600", color: COREX_DARK.textSecondary },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
  },
  chipActive: {
    borderColor: COREX_DARK.accentSecondary,
    backgroundColor: "rgba(6, 182, 212, 0.14)",
  },
  chipText: { fontSize: 12, color: COREX_DARK.textSecondary },
  chipTextActive: { color: "#67e8f9", fontWeight: "600" },
  input: {
    minHeight: 74,
    maxHeight: 120,
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    padding: 10,
    color: COREX_DARK.text,
    fontSize: 13.5,
    textAlignVertical: "top",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(239, 68, 68, 0.14)",
  },
  removeText: { fontSize: 12.5, color: COREX_DARK.danger, fontWeight: "600" },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COREX_DARK.accentPrimary,
  },
  saveText: { fontSize: 13.5, fontWeight: "700", color: "#fff" },
});
