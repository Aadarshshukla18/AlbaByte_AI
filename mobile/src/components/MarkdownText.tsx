import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Linking,
  TextStyle,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Copy, Check } from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";

type Props = {
  content: string;
  baseStyle?: TextStyle;
};

function cleanMathSnippet(raw: string): string {
  return raw
    .replace(/\\alpha/g, "α")
    .replace(/\\beta/g, "β")
    .replace(/\\gamma/g, "γ")
    .replace(/\\delta/g, "δ")
    .replace(/\\theta/g, "θ")
    .replace(/\\lambda/g, "λ")
    .replace(/\\mu/g, "μ")
    .replace(/\\pi/g, "π")
    .replace(/\\sigma/g, "σ")
    .replace(/\\omega/g, "ω")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\Sigma/g, "Σ")
    .replace(/\\Omega/g, "Ω")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\leq/g, "≤")
    .replace(/\\geq/g, "≥")
    .replace(/\\neq/g, "≠")
    .replace(/\\approx/g, "≈")
    .replace(/\\infty/g, "∞")
    .replace(/\\rightarrow|\\to/g, "→")
    .replace(/\\leftarrow/g, "←")
    .replace(/\\Rightarrow/g, "⇒")
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)")
    .replace(/\^\{([^}]+)\}/g, "^$1")
    .replace(/_\{([^}]+)\}/g, "_$1")
    .trim();
}

function preprocessMath(text: string): string {
  // Replace display math $$...$$ and inline $...$ (non-currency) cleanly
  let out = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, inner) => cleanMathSnippet(inner));
  out = out.replace(/\$([^\s$][^$\n]*?)\$/g, (full, inner) => {
    // Keep pure currency amounts like $100 or $49.99 untouched
    if (/^\d[\d,.]*$/.test(inner.trim())) return full;
    return cleanMathSnippet(inner);
  });
  return out;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View style={styles.codeBlock}>
      <View style={styles.codeHeader}>
        <Text style={styles.codeLang}>{lang || "code"}</Text>
        <TouchableOpacity onPress={handleCopy} style={styles.copyBtn}>
          {copied ? (
            <Check size={13} color={COREX_DARK.success} />
          ) : (
            <Copy size={13} color={COREX_DARK.textSecondary} />
          )}
          <Text style={[styles.copyText, copied && { color: COREX_DARK.success }]}>
            {copied ? "Copied" : "Copy"}
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text selectable style={styles.codeText}>
          {code}
        </Text>
      </ScrollView>
    </View>
  );
}

function renderInline(text: string, baseStyle?: TextStyle, keyPrefix = "in") {
  // Tokenize links, bold, italic, inline code
  const pattern = /(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <Text key={k} style={styles.inlineCode}>
          {token.slice(1, -1)}
        </Text>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <Text key={k} style={[baseStyle, styles.bold]}>
          {token.slice(2, -2)}
        </Text>
      );
    } else if (
      (token.startsWith("*") && token.endsWith("*")) ||
      (token.startsWith("_") && token.endsWith("_"))
    ) {
      parts.push(
        <Text key={k} style={[baseStyle, styles.italic]}>
          {token.slice(1, -1)}
        </Text>
      );
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1];
        const url = linkMatch[2];
        parts.push(
          <Text
            key={k}
            style={styles.link}
            onPress={() => {
              if (/^https?:\/\//i.test(url)) {
                void Linking.openURL(url);
              }
            }}
          >
            {label}
          </Text>
        );
      } else {
        parts.push(token);
      }
    } else {
      parts.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export default function MarkdownText({ content, baseStyle }: Props) {
  const normalized = preprocessMath(content || "");

  // Split by fenced code blocks first
  const segments: Array<{ type: "text" | "code"; content: string; lang?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = fenceRegex.exec(normalized)) !== null) {
    if (m.index > lastIdx) {
      segments.push({ type: "text", content: normalized.slice(lastIdx, m.index) });
    }
    segments.push({ type: "code", lang: m[1] || "", content: m[2].replace(/\n$/, "") });
    lastIdx = fenceRegex.lastIndex;
  }
  if (lastIdx < normalized.length) {
    segments.push({ type: "text", content: normalized.slice(lastIdx) });
  }

  return (
    <View style={styles.container}>
      {segments.map((seg, sIdx) => {
        if (seg.type === "code") {
          return <CodeBlock key={`cb-${sIdx}`} code={seg.content} lang={seg.lang || ""} />;
        }

        const lines = seg.content.split(/\r?\n/);
        return (
          <View key={`txt-${sIdx}`} style={styles.blockGroup}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              const key = `l-${sIdx}-${lIdx}`;

              if (!trimmed) {
                return <View key={key} style={styles.spacer} />;
              }

              if (/^([-*_])\1{2,}$/.test(trimmed)) {
                return <View key={key} style={styles.hr} />;
              }

              const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
              if (hMatch) {
                const level = hMatch[1].length;
                const headingStyle =
                  level === 1
                    ? styles.h1
                    : level === 2
                    ? styles.h2
                    : styles.h3;
                return (
                  <Text key={key} selectable style={[styles.text, headingStyle]}>
                    {renderInline(hMatch[2], headingStyle, key)}
                  </Text>
                );
              }

              if (trimmed.startsWith("> ")) {
                return (
                  <View key={key} style={styles.blockquote}>
                    <Text selectable style={[styles.text, styles.blockquoteText, baseStyle]}>
                      {renderInline(trimmed.slice(2), baseStyle, key)}
                    </Text>
                  </View>
                );
              }

              const ulMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
              if (ulMatch) {
                return (
                  <View key={key} style={styles.listRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text selectable style={[styles.text, styles.listText, baseStyle]}>
                      {renderInline(ulMatch[1], baseStyle, key)}
                    </Text>
                  </View>
                );
              }

              const olMatch = /^(\d+\.)\s+(.+)$/.exec(trimmed);
              if (olMatch) {
                return (
                  <View key={key} style={styles.listRow}>
                    <Text style={styles.bulletNum}>{olMatch[1]}</Text>
                    <Text selectable style={[styles.text, styles.listText, baseStyle]}>
                      {renderInline(olMatch[2], baseStyle, key)}
                    </Text>
                  </View>
                );
              }

              return (
                <Text key={key} selectable style={[styles.text, baseStyle]}>
                  {renderInline(line, baseStyle, key)}
                </Text>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  blockGroup: { gap: 4 },
  spacer: { height: 4 },
  text: {
    color: COREX_DARK.text,
    fontSize: 14.5,
    lineHeight: 21.5,
  },
  bold: { fontWeight: "700", color: "#ffffff" },
  italic: { fontStyle: "italic" },
  inlineCode: {
    fontFamily: "monospace",
    fontSize: 13,
    backgroundColor: "rgba(139, 92, 246, 0.18)",
    color: "#e9d5ff",
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  link: {
    color: COREX_DARK.accentSecondary,
    textDecorationLine: "underline",
  },
  h1: { fontSize: 18, fontWeight: "700", color: "#ffffff", marginTop: 4, marginBottom: 2 },
  h2: { fontSize: 16.5, fontWeight: "700", color: "#ffffff", marginTop: 4, marginBottom: 2 },
  h3: { fontSize: 15, fontWeight: "700", color: "#e2e8f0", marginTop: 3 },
  hr: {
    height: 1,
    backgroundColor: COREX_DARK.border,
    marginVertical: 6,
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: COREX_DARK.accentPrimary,
    paddingLeft: 10,
    paddingVertical: 2,
    marginVertical: 2,
  },
  blockquoteText: {
    color: COREX_DARK.textSecondary,
    fontStyle: "italic",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    paddingLeft: 4,
  },
  bullet: {
    color: COREX_DARK.accentSecondary,
    fontSize: 15,
    lineHeight: 21.5,
    fontWeight: "700",
  },
  bulletNum: {
    color: COREX_DARK.accentSecondary,
    fontSize: 13.5,
    lineHeight: 21.5,
    fontWeight: "600",
    minWidth: 18,
  },
  listText: { flex: 1 },
  codeBlock: {
    backgroundColor: "#060913",
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    borderRadius: 12,
    overflow: "hidden",
    marginVertical: 4,
  },
  codeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderBottomWidth: 1,
    borderBottomColor: COREX_DARK.border,
  },
  codeLang: {
    fontSize: 11,
    fontWeight: "600",
    color: COREX_DARK.textMuted,
    textTransform: "uppercase",
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  copyText: {
    fontSize: 11,
    color: COREX_DARK.textSecondary,
    fontWeight: "500",
  },
  codeText: {
    fontFamily: "monospace",
    fontSize: 12.5,
    lineHeight: 19,
    color: "#e2e8f0",
    padding: 12,
  },
});
