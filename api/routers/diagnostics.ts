import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { botSettings, llmProviders } from "@db/schema";
import { eq } from "drizzle-orm";

export const diagnosticsRouter = createRouter({
  runAll: publicQuery.query(async () => {
    const results: Record<string, { status: "ok" | "error" | "warning"; message: string; latency?: number }> = {};

    // ─── Database ────────────────────────────────────────────────
    const dbStart = Date.now();
    try {
      const db = getDb();
      await db.query.botSettings.findMany({ limit: 1 });
      results.database = { status: "ok", message: "Connected", latency: Date.now() - dbStart };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      results.database = { status: "error", message: msg };
    }

    // ─── Telegram Bot ────────────────────────────────────────────
    const tgStart = Date.now();
    try {
      const db = getDb();
      const token = await db.query.botSettings.findFirst({ where: eq(botSettings.key, "telegram_bot_token") });
      if (!token?.value) {
        results.telegram = { status: "warning", message: "Bot token not configured" };
      } else {
        const resp = await fetch(`https://api.telegram.org/bot${token.value}/getMe`);
        if (resp.ok) {
          const data = await resp.json() as { result?: { username?: string } };
          results.telegram = { status: "ok", message: `@${data.result?.username ?? "unknown"}`, latency: Date.now() - tgStart };
        } else {
          results.telegram = { status: "error", message: `HTTP ${resp.status}` };
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      results.telegram = { status: "error", message: msg };
    }

    // ─── LLM Providers ───────────────────────────────────────────
    const llmStart = Date.now();
    try {
      const db = getDb();
      const providers = await db.query.llmProviders.findMany({ where: eq(llmProviders.isActive, true) });
      if (providers.length === 0) {
        results.llm = { status: "warning", message: "No active LLM providers" };
      } else {
        const defaultProv = providers.find(p => p.isDefault);
        results.llm = {
          status: "ok",
          message: `${providers.length} active (${defaultProv?.name ?? "no default"})`,
          latency: Date.now() - llmStart,
        };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      results.llm = { status: "error", message: msg };
    }

    // ─── Webhook URL ─────────────────────────────────────────────
    try {
      const db = getDb();
      const webhook = await db.query.botSettings.findFirst({ where: eq(botSettings.key, "webhook_url") });
      if (!webhook?.value) {
        results.webhook = { status: "warning", message: "Webhook URL not set (using polling)" };
      } else {
        results.webhook = { status: "ok", message: webhook.value };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      results.webhook = { status: "error", message: msg };
    }

    const allOk = Object.values(results).every(r => r.status === "ok");
    const hasErrors = Object.values(results).some(r => r.status === "error");

    return {
      overall: allOk ? "healthy" : hasErrors ? "critical" : "degraded",
      checks: results,
      timestamp: new Date().toISOString(),
    };
  }),

  testTelegram: publicQuery
    .input(z.object({ token: z.string() }))
    .mutation(async ({ input }) => {
      try {
        const resp = await fetch(`https://api.telegram.org/bot${input.token}/getMe`);
        const data = await resp.json() as { ok: boolean; result?: { id: number; first_name: string; username: string }; description?: string };
        if (data.ok && data.result) {
          return { success: true, bot: data.result };
        }
        return { success: false, error: data.description ?? "Invalid token" };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        return { success: false, error: msg };
      }
    }),

  testLlm: publicQuery
    .input(z.object({ providerId: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const provider = await db.query.llmProviders.findFirst({ where: eq(llmProviders.id, input.providerId) });
      if (!provider) return { success: false, error: "Provider not found" };

      const start = Date.now();
      try {
        if (provider.provider === "openai" || provider.provider === "custom") {
          const { default: OpenAI } = await import("openai");
          const client = new OpenAI({ apiKey: provider.apiKey ?? "", baseURL: provider.apiUrl ?? undefined });
          const resp = await client.chat.completions.create({
            model: provider.model,
            messages: [{ role: "user", content: "Say 'OK' and your model name" }],
            max_tokens: 50,
          });
          return { success: true, response: resp.choices[0]?.message?.content, latency: Date.now() - start };
        }

        if (provider.provider === "yandex") {
          const resp = await fetch(provider.apiUrl ?? "https://llm.api.cloud.yandex.net/foundationModels/v1/completion", {
            method: "POST",
            headers: { "Authorization": `Api-Key ${provider.apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              modelUri: `gpt://${provider.model}`,
              completionOptions: { temperature: 0.3, maxTokens: "50" },
              messages: [{ role: "user", text: "Say OK" }],
            }),
          });
          if (!resp.ok) return { success: false, error: `HTTP ${resp.status}` };
          const data = await resp.json() as { result?: { alternatives?: Array<{ message?: { text?: string } }> } };
          return { success: true, response: data.result?.alternatives?.[0]?.message?.text, latency: Date.now() - start };
        }

        return { success: false, error: "Provider type not supported for test" };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Unknown error";
        return { success: false, error: msg, latency: Date.now() - start };
      }
    }),
});
