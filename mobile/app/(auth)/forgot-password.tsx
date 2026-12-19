import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ArrowLeft, KeyRound } from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { corexAuthApi } from "../../src/lib/api";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!identifier.trim()) {
      setError("Enter your registered email address or mobile number.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      const res = await corexAuthApi.forgotPassword({
        identifier: identifier.trim(),
        action: "send",
      });
      setInfo(
        res.message ||
          "Password reset instructions have been sent if an account matches."
      );
    } catch (err: any) {
      setError(err?.message || "Unable to send reset request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={18} color={COREX_DARK.textSecondary} />
            <Text style={styles.backText}>Back to Sign In</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>
            Enter your email address or mobile number to receive a reset link or OTP.
          </Text>

          <View style={styles.card}>
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
            {info && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{info}</Text>
              </View>
            )}

            <Text style={styles.label}>Email or Mobile Number</Text>
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="you@example.com or +919876543210"
              placeholderTextColor={COREX_DARK.textMuted}
              autoCapitalize="none"
              style={styles.input}
            />

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
              style={styles.submitWrap}
            >
              <LinearGradient
                colors={COREX_DARK.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitBtn}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <KeyRound size={18} color="#ffffff" />
                    <Text style={styles.submitText}>Send Reset Link / OTP</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COREX_DARK.bg },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, padding: 20, justifyContent: "center" },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
  },
  backText: { color: COREX_DARK.textSecondary, fontSize: 13 },
  title: { fontSize: 22, fontWeight: "700", color: COREX_DARK.text },
  subtitle: {
    marginTop: 4,
    marginBottom: 16,
    fontSize: 13,
    color: COREX_DARK.textSecondary,
  },
  card: {
    backgroundColor: COREX_DARK.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    padding: 20,
  },
  errorBox: {
    backgroundColor: "rgba(248, 113, 113, 0.14)",
    borderColor: "rgba(248, 113, 113, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: "#fca5a5", fontSize: 12 },
  infoBox: {
    backgroundColor: "rgba(6, 182, 212, 0.14)",
    borderColor: "rgba(6, 182, 212, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  infoText: { color: "#67e8f9", fontSize: 12 },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COREX_DARK.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COREX_DARK.text,
  },
  submitWrap: { marginTop: 18, borderRadius: 14, overflow: "hidden" },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
  },
  submitText: { color: "#ffffff", fontSize: 15, fontWeight: "700" },
});
