import { z } from "zod";
import { eq } from "drizzle-orm";
import OpenAI from "openai";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { llmProviders } from "@db/schema";

async function callLlm(provider: typeof llmProviders.$inferSelect, prompt: string) {
  if (provider.provider === "openai" || provider.provider === "custom") {
    const client = new OpenAI({
      apiKey: provider.apiKey ?? "",
      baseURL: provider.apiUrl ?? undefined,
    });
    const resp = await client.chat.completions.create({
      model: provider.model,
      messages: [{ role: "user", content: prompt }],
      temperature: parseFloat(provider.temperature ?? "0.7"),
      max_tokens: provider.maxTokens ?? 2000,
    });
    return resp.choices[0]?.message?.content ?? "No response";
  }

  if (provider.provider === "anthropic") {
    const client = new OpenAI({
      apiKey: provider.apiKey ?? "",
      baseURL: provider.apiUrl ?? "https://api.anthropic.com/v1",
    });
    const resp = await client.chat.completions.create({
      model: provider.model,
      messages: [{ role: "user", content: prompt }],
      temperature: parseFloat(provider.temperature ?? "0.7"),
      max_tokens: provider.maxTokens ?? 2000,
    });
    return resp.choices[0]?.message?.content ?? "No response";
  }

  // Yandex GPT
  if (provider.provider === "yandex") {
    const resp = await fetch(provider.apiUrl ?? "https://llm.api.cloud.yandex.net/foundationModels/v1/completion", {
      method: "POST",
      headers: {
        "Authorization": `Api-Key ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        modelUri: `gpt://${provider.model}`,
        completionOptions: {
          temperature: parseFloat(provider.temperature ?? "0.7"),
          maxTokens: String(provider.maxTokens ?? "2000"),
        },
        messages: [{ role: "user", text: prompt }],
      }),
    });
    if (!resp.ok) throw new Error(`Yandex API error: ${resp.status}`);
    const data = await resp.json() as { result?: { alternatives?: Array<{ message?: { text?: string } }> } };
    return data.result?.alternatives?.[0]?.message?.text ?? "No response";
  }

  throw new Error("Unknown provider");
}

export const llmRouter = createRouter({
  testProvider: publicQuery
    .input(z.object({ id: z.number(), prompt: z.string().default("Say hello and your model name") }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const provider = await db.query.llmProviders.findFirst({
        where: eq(llmProviders.id, input.id),
      });
      if (!provider) throw new Error("Provider not found");
      if (!provider.isActive) throw new Error("Provider is not active");

      const start = Date.now();
      try {
        const response = await callLlm(provider, input.prompt);
        return {
          success: true,
          response,
          latency: Date.now() - start,
          provider: provider.name,
          model: provider.model,
        };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        return {
          success: false,
          error: message,
          latency: Date.now() - start,
          provider: provider.name,
          model: provider.model,
        };
      }
    }),

  extractTasks: publicQuery
    .input(z.object({ text: z.string(), providerId: z.number().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      let provider = input.providerId
        ? await db.query.llmProviders.findFirst({ where: eq(llmProviders.id, input.providerId) })
        : await db.query.llmProviders.findFirst({ where: eq(llmProviders.isDefault, true) })
          ?? await db.query.llmProviders.findFirst({ where: eq(llmProviders.isActive, true) });

      if (!provider) throw new Error("No LLM provider configured");

      const prompt = `Analyze the following message and extract tasks. Return ONLY a JSON array in this exact format (no markdown, no extra text):
[
  {"title": "task description", "assignee": "username or null", "deadline": "YYYY-MM-DD or null", "priority": "low|medium|high|urgent"}
]

Message: "${input.text}"`;

      const response = await callLlm(provider, prompt);
      try {
        const cleaned = response.replace(/```json\n?|\n?```/g, "").trim();
        const tasks = JSON.parse(cleaned);
        return { success: true, tasks, provider: provider.name };
      } catch {
        return { success: false, rawResponse: response, provider: provider.name };
      }
    }),

  summarizeMeeting: publicQuery
    .input(z.object({ transcript: z.string(), providerId: z.number().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      let provider = input.providerId
        ? await db.query.llmProviders.findFirst({ where: eq(llmProviders.id, input.providerId) })
        : await db.query.llmProviders.findFirst({ where: eq(llmProviders.isDefault, true) })
          ?? await db.query.llmProviders.findFirst({ where: eq(llmProviders.isActive, true) });

      if (!provider) throw new Error("No LLM provider configured");

      const prompt = `Summarize this meeting transcript. Extract key decisions, action items with assignees, and deadlines. Format as markdown.

Transcript:
${input.transcript}`;

      const response = await callLlm(provider, prompt);
      return { success: true, summary: response, provider: provider.name };
    }),
});
