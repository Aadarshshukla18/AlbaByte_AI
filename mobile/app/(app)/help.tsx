import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  HelpCircle,
  Mail,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react-native";
import { COREX_DARK } from "../../src/theme/colors";
import { useSettings } from "../../src/context/SettingsContext";

type FAQ = {
  q: string;
  a: string;
};

const FAQS: FAQ[] = [
  {
    q: "How does AlbaByte differ from regular chatbots?",
    a: "AlbaByte connects deeply into your project workspaces, files, and multi-turn conversational context with advanced tool integrations and accurate mathematical calculations.",
  },
  {
    q: "What is Temporary Chat?",
    a: "Temporary Chat operates completely off-the-record. Messages exchanged during temporary mode are never saved to your chat history or used as persistent memory.",
  },
  {
    q: "Can I export my chat conversations?",
    a: "Yes. From the chat actions menu, you can export your chats into PDF, DOCX (Word), Markdown (.md), or Plain Text (.txt) formats.",
  },
  {
    q: "How do external keyboard shortcuts work?",
    a: "AlbaByte natively supports external keyboards on tablets and Android devices. You can view and customize shortcuts in AlbaByte Settings.",
  },
];

export default function HelpCenterScreen() {
  const router = useRouter();
  const { palette } = useSettings();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setExpandedIndex((prev) => (prev === index ? null : index));
  };

  const handleEmailSupport = () => {
    Linking.openURL("mailto:support@corex-ai.app?subject=AlbaByte%20Support%20Inquiry").catch(() => {});
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.bg }]}
      edges={["top", "bottom"]}
    >
      <View style={[styles.topBar, { borderBottomColor: palette.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.iconBtn,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <ArrowLeft size={18} color={palette.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          Help Center
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Support Card */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.cardHeader}>
            <HelpCircle size={18} color={palette.accentSecondary} />
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Customer Support
            </Text>
          </View>
          <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
            Have questions or encountered an issue? Our engineering and support team is ready to assist you.
          </Text>

          <TouchableOpacity
            onPress={handleEmailSupport}
            style={[styles.contactBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
          >
            <Mail size={16} color={palette.accentSecondary} />
            <Text style={[styles.contactBtnText, { color: palette.text }]}>
              support@corex-ai.app
            </Text>
            <ExternalLink size={14} color={palette.textMuted} style={{ marginLeft: "auto" }} />
          </TouchableOpacity>
        </View>

        {/* FAQs */}
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.cardTitle, { color: palette.text, marginBottom: 8 }]}>
            Frequently Asked Questions
          </Text>

          {FAQS.map((faq, index) => {
            const isExpanded = expandedIndex === index;
            return (
              <View
                key={index}
                style={[
                  styles.faqItem,
                  { borderBottomColor: palette.border },
                  index === FAQS.length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                <TouchableOpacity
                  onPress={() => toggleFaq(index)}
                  style={styles.faqQuestionRow}
                >
                  <Text style={[styles.faqQuestion, { color: palette.text }]}>
                    {faq.q}
                  </Text>
                  {isExpanded ? (
                    <ChevronUp size={16} color={palette.textSecondary} />
                  ) : (
                    <ChevronDown size={16} color={palette.textSecondary} />
                  )}
                </TouchableOpacity>

                {isExpanded && (
                  <Text style={[styles.faqAnswer, { color: palette.textSecondary }]}>
                    {faq.a}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontWeight: "700" },
  content: { padding: 18, gap: 16 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  cardDesc: { fontSize: 13, lineHeight: 19 },
  contactBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  contactBtnText: { fontSize: 13.5, fontWeight: "600" },
  faqItem: { paddingVertical: 12, borderBottomWidth: 1, gap: 8 },
  faqQuestionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  faqQuestion: { fontSize: 14, fontWeight: "600", flex: 1 },
  faqAnswer: { fontSize: 13, lineHeight: 19, paddingLeft: 2 },
});
