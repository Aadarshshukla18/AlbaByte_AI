import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { COREX_DARK, COREX_LIGHT, CoreXPalette } from "../theme/colors";

const SETTINGS_STORAGE_KEY = "corex_mobile_settings_v1";

export type AppearanceMode = "dark" | "light" | "system";
export type AccentId = "violet-cyan" | "emerald-teal" | "indigo-pink" | "amber-orange";

export const ACCENT_PRESETS: Record<
  AccentId,
  {
    label: string;
    primary: string;
    secondary: string;
    gradient: readonly [string, string];
  }
> = {
  "violet-cyan": {
    label: "AlbaByte Classic",
    primary: "#8b5cf6",
    secondary: "#06b6d4",
    gradient: ["#7c3aed", "#06b6d4"],
  },
  "emerald-teal": {
    label: "Emerald",
    primary: "#10b981",
    secondary: "#14b8a6",
    gradient: ["#059669", "#0d9488"],
  },
  "indigo-pink": {
    label: "Neon Dusk",
    primary: "#6366f1",
    secondary: "#ec4899",
    gradient: ["#4f46e5", "#db2777"],
  },
  "amber-orange": {
    label: "Solar",
    primary: "#f59e0b",
    secondary: "#ef4444",
    gradient: ["#d97706", "#dc2626"],
  },
};

export type ShortcutAction =
  | "newChat"
  | "searchChats"
  | "focusInput"
  | "sendMessage"
  | "newLine"
  | "stopGeneration"
  | "toggleSidebar";

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  newChat: "Cmd/Ctrl + N",
  searchChats: "Cmd/Ctrl + K",
  focusInput: "Cmd/Ctrl + /",
  sendMessage: "Enter",
  newLine: "Shift + Enter",
  stopGeneration: "Esc",
  toggleSidebar: "Cmd/Ctrl + B",
};

export type CoreXSettingsState = {
  appearanceMode: AppearanceMode;
  accentId: AccentId;
  voiceLanguage: string;
  ttsVoiceId: string | null;
  autoPlayback: boolean;
  ttsRate: number;
  notifyTaskCompletion: boolean;
  notifyReminders: boolean;
  notifyUpdates: boolean;
  notifyBackgroundStatus: boolean;
  notifyAnnouncements: boolean;
  shortcuts: Record<ShortcutAction, string>;
};

const DEFAULT_SETTINGS: CoreXSettingsState = {
  appearanceMode: "dark",
  accentId: "violet-cyan",
  voiceLanguage: "en-IN",
  ttsVoiceId: null,
  autoPlayback: false,
  ttsRate: 1.0,
  notifyTaskCompletion: true,
  notifyReminders: true,
  notifyUpdates: true,
  notifyBackgroundStatus: true,
  notifyAnnouncements: false,
  shortcuts: DEFAULT_SHORTCUTS,
};

type SettingsContextValue = {
  settings: CoreXSettingsState;
  palette: CoreXPalette;
  notificationPermission: string;
  updateSettings: (patch: Partial<CoreXSettingsState>) => void;
  updateShortcut: (action: ShortcutAction, combo: string) => void;
  resetShortcuts: () => void;
  requestNotificationPermission: () => Promise<boolean>;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [settings, setSettings] = useState<CoreXSettingsState>(DEFAULT_SETTINGS);
  const [notificationPermission, setNotificationPermission] =
    useState<string>("undetermined");

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setSettings((prev) => ({
            ...prev,
            ...parsed,
            shortcuts: {
              ...DEFAULT_SHORTCUTS,
              ...(parsed.shortcuts || {}),
            },
          }));
        }
      } catch {}

      try {
        const perm = await Notifications.getPermissionsAsync();
        setNotificationPermission(perm.status);
      } catch {}
    })();
  }, []);

  const persist = useCallback((next: CoreXSettingsState) => {
    void AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next)).catch(
      () => {}
    );
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<CoreXSettingsState>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const updateShortcut = useCallback(
    (action: ShortcutAction, combo: string) => {
      setSettings((prev) => {
        const next: CoreXSettingsState = {
          ...prev,
          shortcuts: {
            ...prev.shortcuts,
            [action]: combo.trim() || DEFAULT_SHORTCUTS[action],
          },
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetShortcuts = useCallback(() => {
    updateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } });
  }, [updateSettings]);

  const requestNotificationPermission = useCallback(async () => {
    try {
      const res = await Notifications.requestPermissionsAsync();
      setNotificationPermission(res.status);
      return res.status === "granted";
    } catch {
      return false;
    }
  }, []);

  const palette = useMemo<CoreXPalette>(() => {
    const resolvedDark =
      settings.appearanceMode === "dark" ||
      (settings.appearanceMode === "system" && systemScheme !== "light");
    const base = resolvedDark ? COREX_DARK : COREX_LIGHT;
    const accent = ACCENT_PRESETS[settings.accentId] || ACCENT_PRESETS["violet-cyan"];
    return {
      ...base,
      accentPrimary: accent.primary,
      accentSecondary: accent.secondary,
      gradient: accent.gradient,
    };
  }, [settings.appearanceMode, settings.accentId, systemScheme]);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        palette,
        notificationPermission,
        updateSettings,
        updateShortcut,
        resetShortcuts,
        requestNotificationPermission,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }
  return ctx;
}
