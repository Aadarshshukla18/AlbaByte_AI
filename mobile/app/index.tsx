import { View, ActivityIndicator, Image, StyleSheet } from "react-native";
import { Redirect } from "expo-router";
import { COREX_DARK } from "../src/theme/colors";
import { useAuth } from "../src/context/AuthContext";

export default function IndexGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loader}>
        <Image
          source={require("../assets/corex-logo.jpg")}
          style={styles.logo}
        />
        <ActivityIndicator color={COREX_DARK.accentSecondary} size="small" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Redirect href="/(app)" />;
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: COREX_DARK.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  logo: { width: 64, height: 64, borderRadius: 32 },
});
