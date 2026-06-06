import { z } from "zod";
import { eq } from "drizzle-orm";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { teamMembers } from "@db/schema";

export const teamRouter = createRouter({
  list: publicQuery.query(async () => {
    const db = getDb();
    return db.query.teamMembers.findMany({
      orderBy: (tm, { desc }) => [desc(tm.createdAt)],
    });
  }),

  getById: publicQuery
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      return db.query.teamMembers.findFirst({
        where: eq(teamMembers.id, input.id),
      });
    }),

  create: publicQuery
    .input(z.object({
      name: z.string().min(1),
      telegramUsername: z.string().optional(),
      telegramId: z.string().optional(),
      role: z.enum(["admin", "developer", "designer", "manager", "analyst", "tester", "other"]).default("developer"),
      email: z.string().email().optional(),
      avatar: z.string().optional(),
      skills: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [member] = await db.insert(teamMembers).values(input).$returningId();
      return db.query.teamMembers.findFirst({ where: eq(teamMembers.id, member.id) });
    }),

  update: publicQuery
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      telegramUsername: z.string().optional(),
      telegramId: z.string().optional(),
      role: z.enum(["admin", "developer", "designer", "manager", "analyst", "tester", "other"]).optional(),
      email: z.string().email().optional(),
      avatar: z.string().optional(),
      skills: z.string().optional(),
      level: z.number().optional(),
      xp: z.number().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...data } = input;
      await db.update(teamMembers).set(data).where(eq(teamMembers.id, id));
      return db.query.teamMembers.findFirst({ where: eq(teamMembers.id, id) });
    }),

  delete: publicQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.delete(teamMembers).where(eq(teamMembers.id, input.id));
      return { success: true };
    }),

  addXp: publicQuery
    .input(z.object({ id: z.number(), xp: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const member = await db.query.teamMembers.findFirst({ where: eq(teamMembers.id, input.id) });
      if (!member) return null;
      const newXp = (member.xp ?? 0) + input.xp;
      const newLevel = Math.floor(newXp / 100) + 1;
      await db.update(teamMembers).set({ xp: newXp, level: newLevel }).where(eq(teamMembers.id, input.id));
      return db.query.teamMembers.findFirst({ where: eq(teamMembers.id, input.id) });
    }),
});
