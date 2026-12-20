import React, { useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Animated } from "react-native";
import { X, Check } from "lucide-react-native";

type Props = {
  recording: boolean;
  transcribing: boolean;
  voiceError: string | null;
  onCancel: () => void;
  onDone: () => void;
  isLight?: boolean;
};

export default function VoiceListeningBar({
  recording,
  transcribing,
  voiceError,
  onCancel,
  onDone,
  isLight = false,
}: Props) {
  const bars = useRef([
    new Animated.Value(0.35),
    new Animated.Value(0.75),
    new Animated.Value(0.5),
    new Animated.Value(0.9),
    new Animated.Value(0.4),
  ]).current;

  useEffect(() => {
    if (!recording) return;
    const animations = bars.map((val, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 1,
            duration: 280 + idx * 65,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0.28,
            duration: 280 + idx * 65,
            useNativeDriver: true,
          }),
        ])
      )
    );
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, [recording, bars]);

  return (
    <View style={styles.wrap}>
      {recording && (
        <View
          style={[
            styles.listeningCard,
            isLight && styles.listeningCardLight,
          ]}
        >
          <View style={styles.leftRow}>
            <View style={styles.waveRow}>
              {bars.map((val, idx) => (
                <Animated.View
                  key={idx}
                  style={[
                    styles.waveBar,
                    { transform: [{ scaleY: val }] },
                  ]}
                />
              ))}
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.listeningText,
                isLight && { color: "#065f46" },
              ]}
            >
              Listening... speak clearly
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={onCancel}
              style={styles.cancelBtn}
              accessibilityLabel="Cancel voice"
            >
              <X size={15} color="#cbd5e1" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onDone}
              style={styles.doneBtn}
              accessibilityLabel="Done speaking"
            >
              <Check size={15} color="#020617" strokeWidth={2.8} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {transcribing && (
        <View style={styles.transcribingRow}>
          <View style={styles.transcribingDot} />
          <Text style={styles.transcribingText}>Understanding your voice...</Text>
        </View>
      )}

      {voiceError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{voiceError}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 14, gap: 6 },
  listeningCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "rgba(13, 20, 38, 0.96)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.42)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 4,
  },
  listeningCardLight: {
    backgroundColor: "#ecfdf5",
    borderColor: "#6ee7b7",
  },
  leftRow: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  waveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 16,
  },
  waveBar: {
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: "#34d399",
  },
  listeningText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#6ee7b7",
    flex: 1,
  },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  cancelBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  doneBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
  },
  transcribingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  transcribingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#a78bfa",
  },
  transcribingText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#c4b5fd",
  },
  errorBox: {
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.35)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 4,
  },
  errorText: { fontSize: 11.5, color: "#fcd34d" },
});
