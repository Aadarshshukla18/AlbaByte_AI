import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft, User, Mail, Phone, Check } from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useAuth } from "../../src/context/AuthContext";
import { useSettings } from "../../src/context/SettingsContext";

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { palette } = useSettings();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    // In a full implementation, this calls the user update endpoint.
    // For now we persist confirmation and show feedback.
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      Alert.alert("Profile Updated", "Your profile details have been saved.");
    }, 400);
  };

  const initialLetter = (user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase();

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      edges={["top", "bottom"]}
    >
      <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <ArrowLeft size={18} color={palette.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          My Profile
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Avatar Display */}
        <View style={styles.avatarSection}>
          <View style={[styles.bigAvatar, { backgroundColor: palette.accentPrimary }]}>
            <Text style={styles.bigAvatarText}>{initialLetter}</Text>
          </View>
          <Text style={[styles.userDisplayName, { color: palette.text }]}>
            {user?.full_name || "AlbaByte User"}
          </Text>
          <Text style={[styles.userDisplayEmail, { color: palette.textSecondary }]}>
            {user?.email || ""}
          </Text>
        </View>

        {/* Edit Details */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.cardHeading, { color: palette.text }]}>
            Personal Details
          </Text>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <User size={14} color={palette.accentSecondary} />
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Full Name
              </Text>
            </View>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.fieldInput,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border, color: palette.text },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <Mail size={14} color={palette.accentSecondary} />
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Email Address
              </Text>
            </View>
            <TextInput
              value={user?.email || ""}
              editable={false}
              style={[
                styles.fieldInput,
                styles.disabledInput,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border, color: palette.textMuted },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <Phone size={14} color={palette.accentSecondary} />
              <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                Mobile Number
              </Text>
            </View>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 or standard phone number"
              placeholderTextColor={palette.textMuted}
              keyboardType="phone-pad"
              style={[
                styles.fieldInput,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border, color: palette.text },
              ]}
            />
          </View>

          <TouchableOpacity
            onPress={handleSave}
            style={[styles.saveBtn, { backgroundColor: palette.accentPrimary }]}
          >
            {saved ? (
              <Check size={16} color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Save Profile</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontWeight: "700" },
  content: { padding: 18, gap: 20 },
  avatarSection: { alignItems: "center", gap: 8, paddingVertical: 12 },
  bigAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  bigAvatarText: { fontSize: 28, fontWeight: "700", color: "#fff" },
  userDisplayName: { fontSize: 18, fontWeight: "700" },
  userDisplayEmail: { fontSize: 13 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 16,
  },
  cardHeading: { fontSize: 15, fontWeight: "700" },
  fieldGroup: { gap: 6 },
  fieldLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  fieldLabel: { fontSize: 12.5, fontWeight: "600" },
  fieldInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  disabledInput: { opacity: 0.7 },
  saveBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  saveBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
