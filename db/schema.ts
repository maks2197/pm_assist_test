import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  bigint,
  int,
  boolean,
} from "drizzle-orm/mysql-core";

// ─── Users (OAuth auth) ───────────────────────────────────────────
export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Kanban Columns ────────────────────────────────────────────────
export const kanbanColumns = mysqlTable("kanban_columns", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 100 }).notNull(),
  order: int("order").notNull().default(0),
  color: varchar("color", { length: 20 }).default("#7C3AED"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type KanbanColumn = typeof kanbanColumns.$inferSelect;

// ─── Tasks ─────────────────────────────────────────────────────────
export const tasks = mysqlTable("tasks", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["todo", "in_progress", "review", "done", "archived"])
    .default("todo")
    .notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high", "urgent"])
    .default("medium")
    .notNull(),
  columnId: bigint("column_id", { mode: "number", unsigned: true })
    .references(() => kanbanColumns.id),
  assigneeId: bigint("assignee_id", { mode: "number", unsigned: true })
    .references(() => teamMembers.id),
  source: mysqlEnum("source", ["manual", "telegram", "meeting", "voice"])
    .default("manual")
    .notNull(),
  sourceRef: varchar("source_ref", { length: 255 }),
  deadline: timestamp("deadline"),
  tags: text("tags"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  completedAt: timestamp("completedAt"),
});

export type Task = typeof tasks.$inferSelect;

// ─── Team Members ──────────────────────────────────────────────────
export const teamMembers = mysqlTable("team_members", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  telegramUsername: varchar("telegram_username", { length: 100 }),
  telegramId: varchar("telegram_id", { length: 100 }),
  role: mysqlEnum("role", [
    "admin",
    "developer",
    "designer",
    "manager",
    "analyst",
    "tester",
    "other",
  ])
    .default("developer")
    .notNull(),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  skills: text("skills"),
  level: int("level").default(1),
  xp: int("xp").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TeamMember = typeof teamMembers.$inferSelect;

// ─── Bot Settings ──────────────────────────────────────────────────
export const botSettings = mysqlTable("bot_settings", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: text("value"),
  description: text("description"),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export type BotSetting = typeof botSettings.$inferSelect;

// ─── LLM Providers ─────────────────────────────────────────────────
export const llmProviders = mysqlTable("llm_providers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  provider: mysqlEnum("provider", [
    "openai",
    "anthropic",
    "yandex",
    "custom",
  ]).notNull(),
  apiKey: text("api_key"),
  apiUrl: varchar("api_url", { length: 500 }),
  model: varchar("model", { length: 100 }).notNull(),
  isActive: boolean("is_active").default(false),
  isDefault: boolean("is_default").default(false),
  temperature: varchar("temperature", { length: 10 }).default("0.7"),
  maxTokens: int("max_tokens").default(2000),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type LlmProvider = typeof llmProviders.$inferSelect;

// ─── Chat Messages (from Telegram) ─────────────────────────────────
export const chatMessages = mysqlTable("chat_messages", {
  id: serial("id").primaryKey(),
  chatId: varchar("chat_id", { length: 100 }).notNull(),
  messageId: varchar("message_id", { length: 100 }).notNull(),
  username: varchar("username", { length: 100 }),
  userId: varchar("user_id", { length: 100 }),
  text: text("text"),
  processed: boolean("processed").default(false),
  extractedTasks: int("extracted_tasks").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatMessage = typeof chatMessages.$inferSelect;

// ─── Meetings ──────────────────────────────────────────────────────
export const meetings = mysqlTable("meetings", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  platform: mysqlEnum("platform", ["yandex_telemost", "zoom", "teams", "other"])
    .default("yandex_telemost")
    .notNull(),
  meetingUrl: varchar("meeting_url", { length: 500 }),
  status: mysqlEnum("status", ["scheduled", "ongoing", "completed", "cancelled"])
    .default("scheduled")
    .notNull(),
  summary: text("summary"),
  transcript: text("transcript"),
  startedAt: timestamp("startedAt"),
  endedAt: timestamp("endedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Meeting = typeof meetings.$inferSelect;

// ─── Meeting Tasks ─────────────────────────────────────────────────
export const meetingTasks = mysqlTable("meeting_tasks", {
  id: serial("id").primaryKey(),
  meetingId: bigint("meeting_id", { mode: "number", unsigned: true })
    .references(() => meetings.id),
  taskId: bigint("task_id", { mode: "number", unsigned: true })
    .references(() => tasks.id),
  extractedText: text("extracted_text"),
  assigneeName: varchar("assignee_name", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MeetingTask = typeof meetingTasks.$inferSelect;

// ─── Reminders ─────────────────────────────────────────────────────
export const reminders = mysqlTable("reminders", {
  id: serial("id").primaryKey(),
  taskId: bigint("task_id", { mode: "number", unsigned: true })
    .references(() => tasks.id),
  teamMemberId: bigint("team_member_id", { mode: "number", unsigned: true })
    .references(() => teamMembers.id),
  type: mysqlEnum("type", ["deadline", "daily_report", "status_update", "custom"])
    .notNull(),
  message: text("message"),
  scheduledAt: timestamp("scheduledAt").notNull(),
  sentAt: timestamp("sentAt"),
  status: mysqlEnum("status", ["pending", "sent", "failed"])
    .default("pending")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Reminder = typeof reminders.$inferSelect;

// ─── Activity Logs ─────────────────────────────────────────────────
export const activityLogs = mysqlTable("activity_logs", {
  id: serial("id").primaryKey(),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }),
  entityId: bigint("entity_id", { mode: "number", unsigned: true }),
  details: text("details"),
  performedBy: varchar("performed_by", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLog = typeof activityLogs.$inferSelect;

// ─── Achievements ──────────────────────────────────────────────────
export const achievements = mysqlTable("achievements", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 100 }),
  xpReward: int("xp_reward").default(0),
  conditionType: varchar("condition_type", { length: 100 }),
  conditionValue: int("condition_value"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Achievement = typeof achievements.$inferSelect;

// ─── Member Achievements ───────────────────────────────────────────
export const memberAchievements = mysqlTable("member_achievements", {
  id: serial("id").primaryKey(),
  memberId: bigint("member_id", { mode: "number", unsigned: true })
    .references(() => teamMembers.id),
  achievementId: bigint("achievement_id", { mode: "number", unsigned: true })
    .references(() => achievements.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
