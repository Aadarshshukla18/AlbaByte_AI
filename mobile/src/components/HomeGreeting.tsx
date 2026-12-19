import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { COREX_DARK } from "../theme/colors";

export default function HomeGreeting() {
  const { greeting, heading } = useMemo(() => {
    const hours = new Date().getHours();
    if (hours >= 5 && hours < 12) {
      return {
        greeting: "GOOD MORNING",
        heading: "A fresh start, endless possibilities.",
      };
    } else if (hours >= 12 && hours < 17) {
      return {
        greeting: "GOOD AFTERNOON",
        heading: "Let's make things happen.",
      };
    } else if (hours >= 17 && hours < 21) {
      return {
        greeting: "GOOD EVENING",
        heading: "What's on your mind?",
      };
    } else {
      return {
        greeting: "GOOD NIGHT",
        heading: "Big ideas never sleep.",
      };
    }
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
