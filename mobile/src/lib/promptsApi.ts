import { apiRequest } from "./api";

export const DEFAULT_PROMPT_CATEGORIES = [
  "My Prompts",
  "Business Prompts",
  "Coding Prompts",
  "Study Prompts",
  "Custom Templates",
] as const;

export type PromptItem = {
  id: string;
  title: string;
  content: string;
  category: string;
  is_favorite: boolean;
  builtIn?: boolean;
  updated_at?: string;
};

export const BUILTIN_PROMPTS: PromptItem[] = [
  {
    id: "builtin-biz-1",
    title: "Executive Email Draft",
    category: "Business Prompts",
    is_favorite: false,
    builtIn: true,
    content:
      "Write a concise, professional email to {{recipient}} about {{topic}}. Keep the tone {{tone}} and include clear next steps.",
  },
  {
    id: "builtin-biz-2",
    title: "SWOT & GTM Strategy",
    category: "Business Prompts",
    is_favorite: false,
    builtIn: true,
    content:
      "Create a SWOT analysis and 30-day go-to-market plan for {{product_name}} targeting {{target_audience}}.",
  },
  {
    id: "builtin-code-1",
    title: "Code Review & Bug Audit",
    category: "Coding Prompts",
    is_favorite: false,
    builtIn: true,
    content:
      "Review this {{language}} code for bugs, edge cases, performance bottlenecks, and security issues, then provide a clean refactored version:\n\n{{code}}",
  },
  {
    id: "builtin-code-2",
    title: "API Endpoint Architect",
    category: "Coding Prompts",
    is_favorite: false,
    builtIn: true,
    content:
      "Design a production-ready {{framework}} API endpoint for {{feature}} with input validation, error handling, and TypeScript types.",
  },
  {
    id: "builtin-study-1",
    title: "Concept Feynman Breakdown",
    category: "Study Prompts",
    is_favorite: false,
    builtIn: true,
    content:
      "Explain {{topic}} in simple terms for a {{level}} student, with a real-world analogy and 3 practice questions with answers.",
  },
  {
    id: "builtin-study-2",
    title: "Exam Revision Cheat Sheet",
    category: "Study Prompts",
    is_favorite: false,
    builtIn: true,
    content:
      "Build a high-yield revision summary of {{subject_chapter}} covering key formulas, definitions, and common exam traps.",
  },
  {
    id: "builtin-tpl-1",
    title: "Structured Decision Matrix",
    category: "Custom Templates",
    is_favorite: false,
    builtIn: true,
    content:
      "Compare {{option_a}} vs {{option_b}} for {{use_case}} across cost, speed, scalability, and risks, then recommend one.",
  },
];

export function extractPlaceholders(text: string): string[] {
  const found = new Set<string>();
  const regex = /\{\{\s*([a-zA-Z0-9_ -]+?)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m[1]) found.add(m[1].trim());
  }
  return Array.from(found);
}

export function applyPlaceholders(
  text: string,
  values: Record<string, string>
): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_ -]+?)\s*\}\}/g, (full, key) => {
    const val = values[key.trim()];
    return val && val.trim() ? val.trim() : full;
  });
}

export const promptsApi = {
  list: (token: string) =>
    apiRequest<{ prompts: PromptItem[] }>("/api/corex/prompts", {
      method: "GET",
      token,
    }),

  create: (
    token: string,
    payload: {
      title: string;
      content: string;
      category: string;
      is_favorite?: boolean;
    }
  ) =>
    apiRequest<{ prompt: PromptItem }>("/api/corex/prompts", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    }),

  update: (
    token: string,
    payload: {
      id: string;
      title?: string;
      content?: string;
      category?: string;
      is_favorite?: boolean;
    }
  ) =>
    apiRequest<{ ok: boolean; prompt: PromptItem | null }>("/api/corex/prompts", {
      method: "PATCH",
      token,
      body: JSON.stringify(payload),
    }),

  remove: (token: string, id: string) =>
    apiRequest<{ ok: boolean }>(
      `/api/corex/prompts?id=${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        token,
      }
    ),
};
