import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { getTimeBasedGreeting } from "@albabyte/shared";
import { COREX_DARK } from "../theme/colors";

export default function HomeGreeting() {
  const { greeting, heading } = useMemo(() => {
    return getTimeBasedGreeting();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.greetingText}>{greeting}</Text>
      <Text style={styles.headingText}>{heading}</Text>
      <LinearGradient
        colors={["rgba(139, 92, 246, 0.4)", "rgba(6, 182, 212, 0.4)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.accentLine}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  greetingText: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 3,
    color: "#67e8f9", // Subtle cyan accent
    textTransform: "uppercase",
    marginBottom: 12,
    textAlign: "center",
  },
  headingText: {
    fontSize: 26,
    fontWeight: "700",
    color: "#f8fafc",
    textAlign: "center",
    letterSpacing: -0.5,
    lineHeight: 34,
  },
  accentLine: {
    width: 48,
    height: 3,
    borderRadius: 2,
    marginTop: 20,
  },
});
