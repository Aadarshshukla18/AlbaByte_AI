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
import { Link, useRouter } from "expo-router";
import { ArrowLeft, UserPlus } from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useAuth } from "../../src/context/AuthContext";

export default function SignupScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSignup = async () => {
    if (!fullName.trim() || !email.trim() || !phone.trim() || !password) {
      setError("Please fill in all required fields.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        confirmPassword,
      });
      if (res.requiresEmailConfirm) {
        setSuccessMsg(res.message || "Account created! Please sign in.");
      } else {
        router.replace("/(app)");
      }
    } catch (err: any) {
      setError(err?.message || "Could not create account.");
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
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <ArrowLeft size={18} color={COREX_DARK.textSecondary} />
            <Text style={styles.backText}>Back to Sign In</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Create your AlbaByte Account</Text>
          <Text style={styles.subtitle}>
            Your chats, projects, and prompt library sync across mobile and web.
          </Text>

          <View style={styles.card}>
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
            {successMsg && (
              <View style={styles.successBox}>
                <Text style={styles.successText}>{successMsg}</Text>
              </View>
            )}

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Aadarsh Shukla"
              placeholderTextColor={COREX_DARK.textMuted}
              style={styles.input}
            />

            <Text style={styles.label}>Email Address</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={COREX_DARK.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />

            <Text style={styles.label}>Mobile Number (with country code)</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+919876543210"
              placeholderTextColor={COREX_DARK.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="At least 6 characters"
              placeholderTextColor={COREX_DARK.textMuted}
              secureTextEntry
              style={styles.input}
            />

            <Text style={styles.label}>Confirm Password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              placeholderTextColor={COREX_DARK.textMuted}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleSignup}
              style={styles.input}
            />

            <TouchableOpacity
              onPress={handleSignup}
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
                    <UserPlus size={18} color="#ffffff" />
                    <Text style={styles.submitText}>Create Account</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.linkText}>Sign In</Text>
                </TouchableOpacity>
              </Link>
            </View>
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
  successBox: {
    backgroundColor: "rgba(52, 211, 153, 0.14)",
    borderColor: "rgba(52, 211, 153, 0.35)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  successText: { color: "#6ee7b7", fontSize: 12 },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COREX_DARK.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: COREX_DARK.surfaceElevated,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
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
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 16,
  },
  footerText: { color: COREX_DARK.textSecondary, fontSize: 13 },
  linkText: { color: COREX_DARK.accentSecondary, fontSize: 13, fontWeight: "600" },
});
