import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { chatMessages, activityLogs, botSettings } from "@db/schema";

export const botRouter = createRouter({
  // ─── Statistics ────────────────────────────────────────────────
  stats: publicQuery.query(async () => {
    const db = getDb();
    const messages = await db.query.chatMessages.findMany();
    const totalMessages = messages.length;
    const processedMessages = messages.filter(m => m.processed).length;
    const totalTasksExtracted = messages.reduce((sum, m) => sum + (m.extractedTasks ?? 0), 0);

    const allTasks = await db.query.tasks.findMany();
    const tasksFromChat = allTasks.filter(t => t.source === "telegram").length;
    const tasksFromMeeting = allTasks.filter(t => t.source === "meeting").length;
    const tasksFromVoice = allTasks.filter(t => t.source === "voice").length;

    return {
      totalMessages,
      processedMessages,
      totalTasksExtracted,
      tasksFromChat,
      tasksFromMeeting,
      tasksFromVoice,
      totalTasks: allTasks.length,
    };
  }),

  // ─── Chat Messages ─────────────────────────────────────────────
  listMessages: publicQuery
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      const db = getDb();
      return db.query.chatMessages.findMany({
        orderBy: [desc(chatMessages.createdAt)],
        limit: input?.limit ?? 50,
      });
    }),

  // ─── Activity Logs ─────────────────────────────────────────────
  listLogs: publicQuery
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input }) => {
      const db = getDb();
      return db.query.activityLogs.findMany({
        orderBy: [desc(activityLogs.createdAt)],
        limit: input?.limit ?? 50,
      });
    }),

  // ─── Webhook management ────────────────────────────────────────
  setWebhook: publicQuery
    .input(z.object({ url: z.string().url() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const token = await db.query.botSettings.findFirst({
        where: eq(botSettings.key, "telegram_bot_token"),
      });
      if (!token?.value) return { success: false, error: "Bot token not configured" };

      const resp = await fetch(`https://api.telegram.org/bot${token.value}/setWebhook?url=${encodeURIComponent(input.url)}`);
      const data = await resp.json() as { ok: boolean; description?: string };

      await db.update(botSettings)
        .set({ value: input.url })
        .where(eq(botSettings.key, "webhook_url"));

      return { success: data.ok, message: data.description };
    }),

  deleteWebhook: publicQuery.mutation(async () => {
    const db = getDb();
    const token = await db.query.botSettings.findFirst({
      where: eq(botSettings.key, "telegram_bot_token"),
    });
    if (!token?.value) return { success: false, error: "Bot token not configured" };

    const resp = await fetch(`https://api.telegram.org/bot${token.value}/deleteWebhook`);
    const data = await resp.json() as { ok: boolean; description?: string };
    return { success: data.ok, message: data.description };
  }),
});
