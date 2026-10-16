import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export const googleSearchTool = tool(
  async ({ query }) => {
    console.log("GOOGLE SEARCH TOOL CALLED:", query);

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: query,
      config: {
        tools: [
          {
            google_search: {},
          },
        ],
      },
    });

    return response.text || "No search results found.";
  },
  {
    name: "google_search",
    description:
      "Search the live public web using Google Search. Use this for current information, latest news, market information, companies, competitors, technology updates, public websites, research, and questions that require up-to-date web information. Do NOT use this for CoreBase CRM data.",
    schema: z.object({
      query: z.string().describe("The search query"),
    }),
  }
);