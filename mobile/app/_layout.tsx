import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/context/AuthContext";
import { WorkspaceProvider } from "../src/context/WorkspaceContext";
import { SettingsProvider, useSettings } from "../src/context/SettingsContext";

function RootNavigator() {
  const { palette } = useSettings();
  return (
    <>
      <StatusBar style={palette.mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
          animation: "slide_from_right",
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <WorkspaceProvider>
            <RootNavigator />
          </WorkspaceProvider>
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
