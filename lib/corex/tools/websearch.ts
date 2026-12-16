import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { MODEL_CANDIDATES } from "../agent";

let _ai: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI {
  if (!_ai) {
    _ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || "",
    });
  }
  return _ai;
}

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchGoogleNewsRss(query: string): Promise<Array<{ title: string; link: string; pubDate: string; source: string }>> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const xml = await res.text();
  const items: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const raw of itemMatches.slice(0, 8)) {
    const title = decodeXml((raw.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
    const link = decodeXml((raw.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || "");
    const pubDate = decodeXml((raw.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || "");
    const source = decodeXml((raw.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || "");
    if (title) items.push({ title, link, pubDate, source });
  }
  return items;
}

async function fetchDuckDuckGoInstant(query: string): Promise<string> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return "";
    const data: any = await res.json();
    const parts: string[] = [];
    if (data?.AbstractText) parts.push(`${data.Heading ? data.Heading + ": " : ""}${data.AbstractText}`);
    if (data?.Answer) parts.push(`Answer: ${data.Answer}`);
    if (Array.isArray(data?.RelatedTopics)) {
      const topics = data.RelatedTopics.filter((t: any) => t?.Text).slice(0, 4).map((t: any) => `- ${t.Text}`);
      if (topics.length > 0) parts.push(topics.join("\n"));
    }
    return parts.join("\n");
  } catch {
    return "";
  }
}

export const googleSearchTool = tool(
  async ({ query }) => {
    const nowIST = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "short",
    });

    // 1. Try Gemini Google Search Grounding across available models
    for (const model of MODEL_CANDIDATES) {
      try {
        const response = await getGenAI().models.generateContent({
          model,
          contents: `Current date & time (IST): ${nowIST}\nQuery: ${query}\nProvide an accurate, up-to-date answer with key facts and dates.`,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });
        const text = (response.text || "").trim();
        const chunks: any[] = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = chunks
          .map((c: any) => c?.web)
          .filter((w: any) => w?.uri)
          .slice(0, 5)
          .map((w: any) => `- [${w.title || w.uri}](${w.uri})`);
        if (text) {
          return sources.length > 0 ? `${text}\n\nSources:\n${sources.join("\n")}` : text;
        }
      } catch {}
    }

    // 2. Reliable live fallback: Google News RSS (India & World) + DuckDuckGo Instant Answer
    const [newsItems, ddgText] = await Promise.all([
      fetchGoogleNewsRss(query).catch(() => []),
      fetchDuckDuckGoInstant(query),
    ]);

    const sections: string[] = [`Live Web Context (as of ${nowIST}):`];
    if (ddgText) {
      sections.push(`\nSummary Facts:\n${ddgText}`);
    }
    if (newsItems.length > 0) {
      sections.push(
        `\nLatest Headlines:\n` +
          newsItems
            .map(
              (n, i) =>
                `${i + 1}. ${n.title}${n.source ? ` (${n.source})` : ""}${n.pubDate ? ` — ${n.pubDate}` : ""}${n.link ? ` [Link](${n.link})` : ""}`
            )
            .join("\n")
      );
    }

    if (sections.length === 1) {
      return `Live search completed at ${nowIST}, but no specific live headlines were returned for "${query}". Answer carefully using verified knowledge and state if real-time figures couldn't be fetched.`;
    }

    return sections.join("\n");
  },
  {
    name: "google_search",
    description:
      "Search the live public web for real-time India & World news, current events, weather, sports/cricket scores, stock/gold/crypto prices, government/RBI/GST updates, technology/AI news, and any up-to-date public information. Do NOT use this for private CoreBase BOS data.",
    schema: z.object({
      query: z.string().describe("The search query"),
    }),
  }
);

function isBlockedPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) {
    return true;
  }
  if (h === "::1" || h === "0.0.0.0") return true;
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)) {
      return true;
    }
  }
  return false;
}

function htmlToReadableText(html: string): { title: string; description: string; text: string; links: string[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i);

  const links: string[] = [];
  const hrefRegex = /href=["']([^"'#]+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRegex.exec(html)) !== null && links.length < 80) {
    if (m[1]) links.push(m[1].trim());
  }

  const bodyOnly = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|li|tr|h1|h2|h3|h4|h5|h6|section|article|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#8377;|&\#x20b9;/gi, "₹")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

  return {
    title: decodeXml(titleMatch?.[1] || ""),
    description: decodeXml(descMatch?.[1] || ""),
    text: bodyOnly,
    links,
  };
}

async function fetchSinglePage(targetUrl: string): Promise<{
  ok: boolean;
  finalUrl: string;
  status: number;
  title: string;
  description: string;
  text: string;
  links: string[];
}> {
  try {
    const parsed = new URL(targetUrl);
    if (!["http:", "https:"].includes(parsed.protocol) || isBlockedPrivateHost(parsed.hostname)) {
      return { ok: false, finalUrl: targetUrl, status: 400, title: "", description: "", text: "", links: [] };
    }
    const res = await fetch(parsed.toString(), {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/json,text/plain;q=0.9,*/*;q=0.8",
      },
    });
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const raw = await res.text();
    if (ct.includes("application/json") || ct.includes("text/plain")) {
      return {
        ok: res.ok,
        finalUrl: res.url || targetUrl,
        status: res.status,
        title: parsed.hostname,
        description: "",
        text: raw.slice(0, 12000),
        links: [],
      };
    }
    const parsedHtml = htmlToReadableText(raw);
    return {
      ok: res.ok,
      finalUrl: res.url || targetUrl,
      status: res.status,
      ...parsedHtml,
    };
  } catch {
    return { ok: false, finalUrl: targetUrl, status: 0, title: "", description: "", text: "", links: [] };
  }
}

export const fetchWebsiteTool = tool(
  async ({ url_or_domain, focus }) => {
    const rawInput = String(url_or_domain || "").trim();
    if (!rawInput) throw new Error("url_or_domain is required");
    const normalizedUrl = /^https?:\/\//i.test(rawInput) ? rawInput : `https://${rawInput}`;
    let baseParsed: URL;
    try {
      baseParsed = new URL(normalizedUrl);
    } catch {
      return JSON.stringify({ ok: false, error: `Invalid URL or domain: ${rawInput}` });
    }
    if (isBlockedPrivateHost(baseParsed.hostname)) {
      return JSON.stringify({ ok: false, error: "Access to local/private network addresses is blocked." });
    }

    const mainPage = await fetchSinglePage(baseParsed.toString());
    const originUrl = new URL(mainPage.finalUrl || baseParsed.toString()).origin;

    // Discover & fetch relevant subpages (e.g., /pricing, /plans, /features, /about, /contact)
    const focusTerms = String(focus || "")
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((w) => w.length >= 3);
    const candidateSubUrls = new Set<string>();

    for (const rawLink of mainPage.links) {
      try {
        const abs = new URL(rawLink, originUrl);
        if (abs.origin !== originUrl) continue;
        if (/\.(png|jpg|jpeg|gif|svg|css|js|ico|woff2?|pdf)$/i.test(abs.pathname)) continue;
        const lowerPath = abs.pathname.toLowerCase();
        if (
          focusTerms.some((t) => lowerPath.includes(t)) ||
          (/pric|plan|cost|fee/i.test(focus || "") && /pric|plan|cost|fee/i.test(lowerPath))
        ) {
          if (abs.toString() !== mainPage.finalUrl && abs.toString() !== baseParsed.toString()) {
            candidateSubUrls.add(abs.toString());
          }
        }
      } catch {}
    }

    if (/pric|plan|cost|fee/i.test(focus || "") && candidateSubUrls.size === 0) {
      candidateSubUrls.add(`${originUrl}/pricing`);
    }

    const subResults = await Promise.all(
      Array.from(candidateSubUrls)
        .slice(0, 2)
        .map((u) => fetchSinglePage(u))
    );

    const validSubs = subResults.filter((s) => s.ok && s.text.length > 80);

    return JSON.stringify({
      ok: mainPage.ok || validSubs.length > 0,
      requested: rawInput,
      final_url: mainPage.finalUrl,
      status: mainPage.status,
      title: mainPage.title,
      description: mainPage.description,
      main_content: mainPage.text.slice(0, 8000),
      subpages: validSubs.map((s) => ({
        url: s.finalUrl,
        title: s.title,
        content: s.text.slice(0, 8000),
      })),
    });
  },
  {
    name: "fetch_website",
    description:
      "Open and read ANY live public website, link, or domain (e.g., 'corebase.in', 'https://stripe.com/pricing', 'https://example.com') and automatically inspect relevant subpages like /pricing, /features, /about, /contact. ALWAYS call this whenever the user shares a domain/link/URL or asks to check a website.",
    schema: z.object({
      url_or_domain: z.string().describe("Full URL or domain name (e.g. corebase.in or https://example.com/page)"),
      focus: z.string().optional().describe("Optional topic to look for on the site (e.g. pricing, features, contact, services)"),
    }),
  }
);

export const deepResearchTool = tool(
  async ({ topic, business_context }) => {
    const nowIST = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "short",
    });

    const angles = [
      `${topic} market trends statistics 2026 India global`,
      `${topic} best practices strategies growth opportunities`,
      `${topic} competitors pricing benchmarks challenges`,
    ];

    const runQuickSearch = async (q: string): Promise<string> => {
      for (const model of MODEL_CANDIDATES.slice(0, 3)) {
        try {
          const response = await getGenAI().models.generateContent({
            model,
            contents: `Current date (IST): ${nowIST}\nResearch angle: ${q}${business_context ? `\nBusiness context: ${business_context}` : ""}\nProvide concise, factual, data-backed findings with dates and source URLs.`,
            config: { tools: [{ googleSearch: {} }] },
          });
          const txt = (response.text || "").trim();
          const chunks: any[] = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const sources = chunks
            .map((c: any) => c?.web)
            .filter((w: any) => w?.uri)
            .slice(0, 4)
            .map((w: any) => `- [${w.title || w.uri}](${w.uri})`);
          if (txt) {
            return sources.length > 0 ? `${txt}\nSources:\n${sources.join("\n")}` : txt;
          }
        } catch {}
      }
      const [news, ddg] = await Promise.all([
        fetchGoogleNewsRss(q).catch(() => []),
        fetchDuckDuckGoInstant(q),
      ]);
      const fallbackParts: string[] = [];
      if (ddg) fallbackParts.push(ddg);
      if (news.length > 0) {
        fallbackParts.push(news.slice(0, 4).map((n) => `- ${n.title} (${n.source || "News"}) ${n.link || ""}`).join("\n"));
      }
      return fallbackParts.join("\n") || "No live results returned for this angle.";
    };

    const findings = await Promise.all(angles.map((a) => runQuickSearch(a)));
    return JSON.stringify({
      researched_at_ist: nowIST,
      topic,
      angles: angles.map((angle, i) => ({ angle, findings: findings[i] })),
    });
  },
  {
    name: "deep_research",
    description:
      "Conduct multi-angle Deep Research on any business, market, competitor, industry trend, compliance/GST rule, or growth strategy by querying multiple live web angles in parallel. Use whenever the user asks for deep research, market analysis, competitor comparison, or business growth strategy.",
    schema: z.object({
      topic: z.string().describe("Main topic or question to research deeply"),
      business_context: z.string().optional().describe("Optional context about the user's business"),
    }),
  }
);
