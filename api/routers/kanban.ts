import { z } from "zod";
import { eq, asc, desc } from "drizzle-orm";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { kanbanColumns, tasks } from "@db/schema";

export const kanbanRouter = createRouter({
  // ─── Columns ────────────────────────────────────────────────────
  listColumns: publicQuery.query(async () => {
    const db = getDb();
    return db.query.kanbanColumns.findMany({
      orderBy: [asc(kanbanColumns.order)],
      with: { tasks: { with: { assignee: true } } },
    });
  }),

  createColumn: publicQuery
    .input(z.object({ title: z.string().min(1), order: z.number().optional(), color: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [col] = await db.insert(kanbanColumns).values({
        title: input.title,
        order: input.order ?? 0,
        color: input.color ?? "#7C3AED",
      }).$returningId();
      return db.query.kanbanColumns.findFirst({ where: eq(kanbanColumns.id, col.id) });
    }),

  updateColumn: publicQuery
    .input(z.object({ id: z.number(), title: z.string().optional(), order: z.number().optional(), color: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...data } = input;
      await db.update(kanbanColumns).set(data).where(eq(kanbanColumns.id, id));
      return db.query.kanbanColumns.findFirst({ where: eq(kanbanColumns.id, id) });
    }),

  deleteColumn: publicQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      // Move tasks to no column first
      await db.update(tasks).set({ columnId: null }).where(eq(tasks.columnId, input.id));
      await db.delete(kanbanColumns).where(eq(kanbanColumns.id, input.id));
      return { success: true };
    }),

  // ─── Tasks ──────────────────────────────────────────────────────
  listTasks: publicQuery.query(async () => {
    const db = getDb();
    return db.query.tasks.findMany({
      orderBy: [desc(tasks.createdAt)],
      with: { assignee: true, column: true },
    });
  }),

  createTask: publicQuery
    .input(z.object({
      title: z.string().min(1),
      description: z.string().optional(),
      status: z.enum(["todo", "in_progress", "review", "done", "archived"]).default("todo"),
      priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
      columnId: z.number().nullable().optional(),
      assigneeId: z.number().nullable().optional(),
      source: z.enum(["manual", "telegram", "meeting", "voice"]).default("manual"),
      sourceRef: z.string().optional(),
      deadline: z.string().nullable().optional(),
      tags: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [task] = await db.insert(tasks).values({
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        columnId: input.columnId,
        assigneeId: input.assigneeId,
        source: input.source,
        sourceRef: input.sourceRef,
        deadline: input.deadline ? new Date(input.deadline) : null,
        tags: input.tags,
      }).$returningId();
      return db.query.tasks.findFirst({
        where: eq(tasks.id, task.id),
        with: { assignee: true, column: true },
      });
    }),

  updateTask: publicQuery
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      description: z.string().optional(),
      status: z.enum(["todo", "in_progress", "review", "done", "archived"]).optional(),
      priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
      columnId: z.number().nullable().optional(),
      assigneeId: z.number().nullable().optional(),
      deadline: z.string().nullable().optional(),
      tags: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...data } = input;
      const updateData: Record<string, unknown> = { ...data };
      if (data.deadline !== undefined) updateData.deadline = data.deadline ? new Date(data.deadline) : null;
      if (data.status === "done") updateData.completedAt = new Date();

      await db.update(tasks).set(updateData).where(eq(tasks.id, id));
      return db.query.tasks.findFirst({
        where: eq(tasks.id, id),
        with: { assignee: true, column: true },
      });
    }),

  moveTask: publicQuery
    .input(z.object({ id: z.number(), columnId: z.number().nullable(), status: z.enum(["todo", "in_progress", "review", "done", "archived"]).optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const updateData: Record<string, unknown> = { columnId: input.columnId };
      if (input.status) {
        updateData.status = input.status;
        if (input.status === "done") updateData.completedAt = new Date();
      }
      await db.update(tasks).set(updateData).where(eq(tasks.id, input.id));
      return db.query.tasks.findFirst({
        where: eq(tasks.id, input.id),
        with: { assignee: true, column: true },
      });
    }),

  deleteTask: publicQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.delete(tasks).where(eq(tasks.id, input.id));
      return { success: true };
    }),

  // ─── Stats ──────────────────────────────────────────────────────
  stats: publicQuery.query(async () => {
    const db = getDb();
    const allTasks = await db.query.tasks.findMany();
    const total = allTasks.length;
    const done = allTasks.filter(t => t.status === "done").length;
    const inProgress = allTasks.filter(t => t.status === "in_progress").length;
    const urgent = allTasks.filter(t => t.priority === "urgent" && t.status !== "done").length;
    return { total, done, inProgress, urgent, completionRate: total > 0 ? Math.round((done / total) * 100) : 0 };
  }),
});
