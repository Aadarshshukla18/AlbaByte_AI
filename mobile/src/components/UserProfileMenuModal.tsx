import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
  Alert,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import {
  User,
  Settings,
  HelpCircle,
  ArrowLeftRight,
  LogOut,
  X,
  ChevronRight,
  UserPlus,
} from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";
import { useAuth, SavedAccount } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";

type Props = {
  visible: boolean;
  onClose: () => void;
  onSidebarClose: () => void;
};

export default function UserProfileMenuModal({
  visible,
  onClose,
  onSidebarClose,
}: Props) {
  const router = useRouter();
  const { user, signOut, savedAccounts, switchAccount } = useAuth();
  const { palette } = useSettings();
  const [showSwitchList, setShowSwitchList] = useState(false);

  const initialLetter = (user?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase();

  const handleNavigate = (path: string) => {
    onClose();
    onSidebarClose();
    router.push(path as any);
  };

  const handleLogout = () => {
    Alert.alert(
      "Confirm Logout",
      "Are you sure you want to sign out of AlbaByte? Your saved chats and account data will remain safe in the cloud.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            onClose();
            onSidebarClose();
            await signOut();
          },
        },
      ]
    );
  };

  const handleSwitch = async (acc: SavedAccount) => {
    try {
      await switchAccount(acc);
      setShowSwitchList(false);
      onClose();
    } catch (e: any) {
      Alert.alert("Account Switch", e?.message || "Please sign in again.");
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={[styles.sheet, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              {/* Header Profile Info */}
              <View style={[styles.header, { borderBottomColor: palette.border }]}>
                <View style={[styles.avatar, { backgroundColor: palette.accentPrimary }]}>
                  <Text style={styles.avatarText}>{initialLetter}</Text>
                </View>
                <View style={styles.userInfo}>
                  <Text numberOfLines={1} style={[styles.userName, { color: palette.text }]}>
                    {user?.full_name || "AlbaByte User"}
                  </Text>
                  <Text numberOfLines={1} style={[styles.userEmail, { color: palette.textSecondary }]}>
                    {user?.email || ""}
                  </Text>
                  {user?.phone ? (
                    <Text numberOfLines={1} style={[styles.userPhone, { color: palette.textMuted }]}>
                      {user.phone}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <X size={18} color={palette.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Menu Options */}
              <ScrollView style={styles.menuList} bounces={false}>
                {/* 1. My Profile */}
                <TouchableOpacity
                  onPress={() => handleNavigate("/(app)/profile")}
                  style={[styles.menuItem, { borderBottomColor: palette.border }]}
                >
                  <View style={[styles.itemIconWrap, { backgroundColor: "rgba(139, 92, 246, 0.12)" }]}>
                    <User size={18} color={palette.accentPrimary} />
                  </View>
                  <View style={styles.itemTextWrap}>
                    <Text style={[styles.itemTitle, { color: palette.text }]}>My Profile</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>Name, email, phone & edit</Text>
                  </View>
                  <ChevronRight size={16} color={palette.textMuted} />
                </TouchableOpacity>

                {/* 2. CoreX Settings */}
                <TouchableOpacity
                  onPress={() => handleNavigate("/(app)/settings")}
                  style={[styles.menuItem, { borderBottomColor: palette.border }]}
                >
                  <View style={[styles.itemIconWrap, { backgroundColor: "rgba(6, 182, 212, 0.12)" }]}>
                    <Settings size={18} color={palette.accentSecondary} />
                  </View>
                  <View style={styles.itemTextWrap}>
                    <Text style={[styles.itemTitle, { color: palette.text }]}>AlbaByte Settings</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>Appearance, audio, privacy & shortcuts</Text>
                  </View>
                  <ChevronRight size={16} color={palette.textMuted} />
                </TouchableOpacity>

                {/* 3. Help Center */}
                <TouchableOpacity
                  onPress={() => handleNavigate("/(app)/help")}
                  style={[styles.menuItem, { borderBottomColor: palette.border }]}
                >
                  <View style={[styles.itemIconWrap, { backgroundColor: "rgba(16, 185, 129, 0.12)" }]}>
                    <HelpCircle size={18} color="#34d399" />
                  </View>
                  <View style={styles.itemTextWrap}>
                    <Text style={[styles.itemTitle, { color: palette.text }]}>Help Center</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>FAQs, support & contact details</Text>
                  </View>
                  <ChevronRight size={16} color={palette.textMuted} />
                </TouchableOpacity>

                {/* 4. Switch Account */}
                <TouchableOpacity
                  onPress={() => setShowSwitchList((prev) => !prev)}
                  style={[styles.menuItem, { borderBottomColor: palette.border }]}
                >
                  <View style={[styles.itemIconWrap, { backgroundColor: "rgba(251, 191, 36, 0.12)" }]}>
                    <ArrowLeftRight size={18} color="#fbbf24" />
                  </View>
                  <View style={styles.itemTextWrap}>
                    <Text style={[styles.itemTitle, { color: palette.text }]}>Switch Account</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                      {savedAccounts.length} saved account(s)
                    </Text>
                  </View>
                  <ChevronRight size={16} color={palette.textMuted} />
                </TouchableOpacity>

                {showSwitchList && (
                  <View style={[styles.switchListContainer, { backgroundColor: palette.surfaceElevated }]}>
                    {savedAccounts.map((acc) => {
                      const isCurrent = acc.email === user?.email;
                      return (
                        <TouchableOpacity
                          key={acc.email}
                          onPress={() => handleSwitch(acc)}
                          style={[styles.switchAccountRow, isCurrent && { opacity: 0.6 }]}
                          disabled={isCurrent}
                        >
                          <Text numberOfLines={1} style={[styles.switchEmailText, { color: isCurrent ? palette.accentSecondary : palette.text }]}>
                            {acc.email} {isCurrent ? "(active)" : ""}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}

                    <TouchableOpacity
                      onPress={() => {
                        onClose();
                        onSidebarClose();
                        router.push("/(auth)/login");
                      }}
                      style={styles.addAccountRow}
                    >
                      <UserPlus size={14} color={palette.accentSecondary} />
                      <Text style={[styles.addAccountText, { color: palette.accentSecondary }]}>
                        Add another account
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* 5. Logout */}
                <TouchableOpacity
                  onPress={handleLogout}
                  style={[styles.menuItem, { borderBottomWidth: 0, marginTop: 4 }]}
                >
                  <View style={[styles.itemIconWrap, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                    <LogOut size={18} color={COREX_DARK.danger} />
                  </View>
                  <View style={styles.itemTextWrap}>
                    <Text style={[styles.itemTitle, { color: COREX_DARK.danger }]}>Logout</Text>
                    <Text style={[styles.itemSub, { color: palette.textMuted }]}>Sign out of this session</Text>
                  </View>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
    paddingBottom: 24,
    paddingHorizontal: 16,
  },
  sheet: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    maxHeight: "82%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 15,
    fontWeight: "700",
  },
  userEmail: {
    fontSize: 12,
  },
  userPhone: {
    fontSize: 11,
  },
  closeBtn: {
    padding: 4,
  },
  menuList: {
    marginTop: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  itemIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  itemTextWrap: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  itemSub: {
    fontSize: 11.5,
  },
  switchListContainer: {
    borderRadius: 12,
    padding: 8,
    marginVertical: 4,
    marginLeft: 48,
    gap: 4,
  },
  switchAccountRow: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  switchEmailText: {
    fontSize: 12.5,
    fontWeight: "500",
  },
  addAccountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    marginTop: 4,
  },
  addAccountText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
