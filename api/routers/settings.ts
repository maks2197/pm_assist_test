import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { botSettings, llmProviders } from "@db/schema";

export const settingsRouter = createRouter({
  // ─── Bot Settings ───────────────────────────────────────────────
  getSetting: publicQuery
    .input(z.object({ key: z.string() }))
    .query(async ({ input }) => {
      const db = getDb();
      return db.query.botSettings.findFirst({
        where: eq(botSettings.key, input.key),
      });
    }),

  getAllSettings: publicQuery.query(async () => {
    const db = getDb();
    return db.query.botSettings.findMany();
  }),

  setSetting: publicQuery
    .input(z.object({ key: z.string(), value: z.string(), description: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const existing = await db.query.botSettings.findFirst({
        where: eq(botSettings.key, input.key),
      });
      if (existing) {
        await db.update(botSettings).set({ value: input.value }).where(eq(botSettings.key, input.key));
      } else {
        await db.insert(botSettings).values({
          key: input.key,
          value: input.value,
          description: input.description,
        });
      }
      return db.query.botSettings.findFirst({ where: eq(botSettings.key, input.key) });
    }),

  // ─── LLM Providers ──────────────────────────────────────────────
  listProviders: publicQuery.query(async () => {
    const db = getDb();
    return db.query.llmProviders.findMany();
  }),

  getProvider: publicQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      return db.query.llmProviders.findFirst({ where: eq(llmProviders.id, input.id) });
    }),

  createProvider: publicQuery
    .input(z.object({
      name: z.string().min(1),
      provider: z.enum(["openai", "anthropic", "yandex", "custom"]),
      apiKey: z.string().optional(),
      apiUrl: z.string().optional(),
      model: z.string().min(1),
      isActive: z.boolean().default(false),
      isDefault: z.boolean().default(false),
      temperature: z.string().default("0.7"),
      maxTokens: z.number().default(2000),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      if (input.isDefault) {
        await db.update(llmProviders).set({ isDefault: false });
      }
      const [prov] = await db.insert(llmProviders).values(input).$returningId();
      return db.query.llmProviders.findFirst({ where: eq(llmProviders.id, prov.id) });
    }),

  updateProvider: publicQuery
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      provider: z.enum(["openai", "anthropic", "yandex", "custom"]).optional(),
      apiKey: z.string().optional(),
      apiUrl: z.string().optional(),
      model: z.string().optional(),
      isActive: z.boolean().optional(),
      isDefault: z.boolean().optional(),
      temperature: z.string().optional(),
      maxTokens: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...data } = input;
      if (data.isDefault) {
        await db.update(llmProviders).set({ isDefault: false });
      }
      await db.update(llmProviders).set(data).where(eq(llmProviders.id, id));
      return db.query.llmProviders.findFirst({ where: eq(llmProviders.id, id) });
    }),

  deleteProvider: publicQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.delete(llmProviders).where(eq(llmProviders.id, input.id));
      return { success: true };
    }),

  getDefaultProvider: publicQuery.query(async () => {
    const db = getDb();
    return db.query.llmProviders.findFirst({ where: eq(llmProviders.isDefault, true) })
      ?? db.query.llmProviders.findFirst({ where: eq(llmProviders.isActive, true) });
  }),
});
