import type { CapacitorConfig } from "@capacitor/cli";

// Point COREX_SERVER_URL to your deployed Next.js URL (default: https://albabyte-kappa.vercel.app)
// so any Android phone running the APK connects to the live AI backend.
const serverUrl = process.env.COREX_SERVER_URL || "https://albabyte-kappa.vercel.app/dashboard";

const config: CapacitorConfig = {
  appId: "in.albabyte.ai",
  appName: "AlbaByte",
  webDir: "public",
  plugins: {
    Keyboard: {
      resize: "body",
      resizeOnFullScreen: true,
    },
  },
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
    allowNavigation: [
      "albabyte-kappa.vercel.app",
      "corex-ai-kappa.vercel.app",
      "albabyte.in",
      "*.albabyte.in",
      "*.vercel.app",
    ],
  },
  android: {
    backgroundColor: "#060a14",
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
