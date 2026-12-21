import type { CapacitorConfig } from "@capacitor/cli";

// Point COREX_SERVER_URL to your deployed Next.js URL (e.g. https://corex-ai.vercel.app)
// so any Android phone running the APK connects to the live AI backend.
const serverUrl = process.env.COREX_SERVER_URL || "http://10.0.2.2:3000";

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
  },
  android: {
    backgroundColor: "#060a14",
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
