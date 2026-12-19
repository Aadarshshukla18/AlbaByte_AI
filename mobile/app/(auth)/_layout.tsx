import { Stack } from "expo-router";
import { COREX_DARK } from "../../src/theme/colors";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COREX_DARK.bg },
        animation: "slide_from_right",
      }}
    />
  );
}
