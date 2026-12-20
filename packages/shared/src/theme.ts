export type AlbaByteThemeMode = "dark" | "light";

export type AlbaBytePalette = {
  mode: AlbaByteThemeMode;
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accentPrimary: string;
  accentSecondary: string;
  gradient: readonly [string, string];
  userBubbleGradient: readonly [string, string, string];
  danger: string;
  success: string;
  warning: string;
};

export const ALBABYTE_DARK: AlbaBytePalette = {
  mode: "dark",
  bg: "#060a14",
  surface: "#0c1324",
  surfaceElevated: "#141926",
  border: "rgba(255, 255, 255, 0.10)",
  text: "#f8fafc",
  textSecondary: "#cbd5e1",
  textMuted: "#64748b",
  accentPrimary: "#8b5cf6",
  accentSecondary: "#06b6d4",
  gradient: ["#7c3aed", "#06b6d4"],
  userBubbleGradient: ["#7c3aed", "#4f46e5", "#0891b2"],
  danger: "#f87171",
  success: "#34d399",
  warning: "#fbbf24",
};

export const ALBABYTE_LIGHT: AlbaBytePalette = {
  mode: "light",
  bg: "#f8fafc",
  surface: "#ffffff",
  surfaceElevated: "#f1f5f9",
  border: "rgba(99, 102, 241, 0.22)",
  text: "#0f172a",
  textSecondary: "#334155",
  textMuted: "#64748b",
  accentPrimary: "#7c3aed",
  accentSecondary: "#0891b2",
  gradient: ["#7c3aed", "#0891b2"],
  userBubbleGradient: ["#7c3aed", "#4f46e5", "#0891b2"],
  danger: "#ef4444",
  success: "#10b981",
  warning: "#f59e0b",
};
