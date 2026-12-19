import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useRouter } from "expo-router";
import { Eye, EyeOff, ArrowRight, UserCheck } from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useAuth, SavedAccount } from "../../src/context/AuthContext";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, switchAccount, savedAccounts } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      setError("Please enter your email or mobile number and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn(identifier, password);
      router.replace("/(app)");
    } catch (err: any) {
      setError(err?.message || "Invalid credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSwitch = async (acc: SavedAccount) => {
    setSubmitting(true);
    setError(null);
    try {
      await switchAccount(acc);
      router.replace("/(app)");
    } catch (err: any) {
      setIdentifier(acc.email);
      setError(err?.message || "Please re-enter your password to continue.");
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
          <View style={styles.header}>
            <LinearGradient
              colors={COREX_DARK.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoRing}
            >
              <Image
                source={require("../../assets/albabyte-logo.jpg")}
                style={styles.logo}
              />
            </LinearGradient>
            <Text style={styles.title}>Welcome back to AlbaByte</Text>
            <Text style={styles.subtitle}>
              Sign in with your email or mobile number to sync your chats and projects.
            </Text>
          </View>

          <View style={styles.card}>
            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Text style={styles.label}>Email or Mobile Number</Text>
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="you@example.com or +91 9876543210"
              placeholderTextColor={COREX_DARK.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={COREX_DARK.textMuted}
                secureTextEntry={!showPassword}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                style={[styles.input, styles.passwordInput]}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((p) => !p)}
                style={styles.eyeBtn}
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={18} color={COREX_DARK.textSecondary} />
                ) : (
                  <Eye size={18} color={COREX_DARK.textSecondary} />
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.forgotRow}>
              <Link href="/(auth)/forgot-password" asChild>
                <TouchableOpacity>
                  <Text style={styles.linkText}>Forgot password?</Text>
                </TouchableOpacity>
              </Link>
            </View>

            <TouchableOpacity
              onPress={handleLogin}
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
                    <Text style={styles.submitText}>Sign In</Text>
                    <ArrowRight size={18} color="#ffffff" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>New to AlbaByte? </Text>
              <Link href="/(auth)/signup" asChild>
                <TouchableOpacity>
                  <Text style={styles.linkText}>Create an account</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>

          {savedAccounts.length > 0 && (
            <View style={styles.savedCard}>
              <Text style={styles.savedTitle}>Saved Accounts</Text>
              {savedAccounts.map((acc) => (
                <TouchableOpacity
                  key={acc.email}
                  onPress={() => handleQuickSwitch(acc)}
                  style={styles.savedRow}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(acc.full_name?.[0] || acc.email?.[0] || "U").toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.savedInfo}>
                    <Text style={styles.savedName} numberOfLines={1}>
                      {acc.full_name}
                    </Text>
                    <Text style={styles.savedEmail} numberOfLines={1}>
                      {acc.email}
                    </Text>
                  </View>
                  <UserCheck size={16} color={COREX_DARK.accentSecondary} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COREX_DARK.bg },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    gap: 18,
  },
  header: { alignItems: "center", marginBottom: 4 },
  logoRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  logo: { width: 66, height: 66, borderRadius: 33 },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: COREX_DARK.text,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 6,
    fontSize: 13,
    color: COREX_DARK.textSecondary,
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 320,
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
    marginBottom: 14,
  },
  errorText: { color: "#fca5a5", fontSize: 12, lineHeight: 17 },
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
    paddingVertical: 12,
    fontSize: 14,
    color: COREX_DARK.text,
  },
  passwordWrap: { position: "relative", justifyContent: "center" },
  passwordInput: { paddingRight: 44 },
  eyeBtn: {
    position: "absolute",
    right: 12,
    padding: 4,
  },
  forgotRow: { alignItems: "flex-end", marginTop: 10 },
  linkText: { color: COREX_DARK.accentSecondary, fontSize: 13, fontWeight: "600" },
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
    alignItems: "center",
    marginTop: 16,
  },
  footerText: { color: COREX_DARK.textSecondary, fontSize: 13 },
  savedCard: {
    backgroundColor: COREX_DARK.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    padding: 14,
    gap: 8,
  },
  savedTitle: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    color: COREX_DARK.textMuted,
    marginBottom: 2,
  },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: COREX_DARK.surfaceElevated,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COREX_DARK.accentPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  savedInfo: { flex: 1 },
  savedName: { color: COREX_DARK.text, fontSize: 13, fontWeight: "600" },
  savedEmail: { color: COREX_DARK.textMuted, fontSize: 11 },
});
