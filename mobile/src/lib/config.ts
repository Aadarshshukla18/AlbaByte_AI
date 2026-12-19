export const COREX_CONFIG = {
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_URL || "https://corex-ai-kappa.vercel.app").replace(/\/+$/, ""),
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "",
} as const;
