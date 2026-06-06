import { Telegraf, Context } from "telegraf";
import { message } from "telegraf/filters";
import { getDb } from "../queries/connection";
import { chatMessages, tasks, reminders, botSettings, llmProviders } from "@db/schema";
import { eq } from "drizzle-orm";

let botInstance: Telegraf<Context> | null = null;

export function getBot() {
  return botInstance;
}

export async function initBot() {
  if (botInstance) return botInstance;

  const db = getDb();
  const tokenSetting = await db.query.botSettings.findFirst({
    where: eq(botSettings.key, "telegram_bot_token"),
  });

  if (!tokenSetting?.value) {
    console.log("[Bot] Telegram token not configured, bot not started");
    return null;
  }

  try {
    const bot = new Telegraf(tokenSetting.value);

    // ─── Commands ────────────────────────────────────────────────
    bot.command("start", async (ctx) => {
      await ctx.reply(
        "👋 Привет! Я AI Project Manager бот.\n\n" +
        "Я умею:\n" +
        "• Читать сообщения и создавать задачи\n" +
        "• Напоминать о дедлайнах\n" +
        "• Создавать саммари встреч\n" +
        "• Вести канбан-доску\n\n" +
        "Добавь меня в групповой чат и дай права администратора."
      );
    });

    bot.command("help", async (ctx) => {
      await ctx.reply(
        "📋 Команды:\n\n" +
        "/task <описание> — создать задачу\n" +
        "/tasks — список активных задач\n" +
        "/done <номер> — отметить задачу выполненной\n" +
        "/status — статус команды\n" +
        "/report — отправить ежедневный отчёт"
      );
    });

    bot.command("task", async (ctx) => {
      const text = ctx.message.text.replace("/task", "").trim();
      if (!text) {
        await ctx.reply("❌ Укажи описание задачи: /task Сделать лендинг");
        return;
      }
      const task = await createTaskFromText(text, ctx.from?.username ?? null);
      await ctx.reply(`✅ Задача создана: #${task.id} — ${task.title}`);
    });

    bot.command("tasks", async (ctx) => {
      const db2 = getDb();
      const activeTasks = await db2.query.tasks.findMany({
        where: (t, { not, eq }) => not(eq(t.status, "done")),
        limit: 10,
      });
      if (activeTasks.length === 0) {
        await ctx.reply("🎉 Нет активных задач!");
        return;
      }
      const list = activeTasks.map((t, i) =>
        `${i + 1}. [${t.priority?.toUpperCase() ?? "MED"}] ${t.title} (${t.status})`
      ).join("\n");
      await ctx.reply(`📋 Активные задачи:\n\n${list}`);
    });

    bot.command("done", async (ctx) => {
      const num = ctx.message.text.replace("/done", "").trim();
      const db2 = getDb();
      const activeTasks = await db2.query.tasks.findMany({
        where: (t, { not, eq }) => not(eq(t.status, "done")),
        limit: 20,
      });
      const idx = parseInt(num) - 1;
      if (isNaN(idx) || idx < 0 || idx >= activeTasks.length) {
        await ctx.reply("❌ Укажи номер задачи из списка /tasks");
        return;
      }
      const task = activeTasks[idx];
      await db2.update(tasks).set({ status: "done", completedAt: new Date() }).where(eq(tasks.id, task.id));
      await ctx.reply(`✅ Задача "${task.title}" отмечена как выполненная!`);
    });

    bot.command("status", async (ctx) => {
      const db2 = getDb();
      const allTasks = await db2.query.tasks.findMany();
      const todo = allTasks.filter(t => t.status === "todo").length;
      const inProg = allTasks.filter(t => t.status === "in_progress").length;
      const review = allTasks.filter(t => t.status === "review").length;
      const done = allTasks.filter(t => t.status === "done").length;
      await ctx.reply(
        `📊 Статус команды:\n\n` +
        `📝 To Do: ${todo}\n` +
        `🔄 In Progress: ${inProg}\n` +
        `👀 Review: ${review}\n` +
        `✅ Done: ${done}\n` +
        `━━━━━━━━━━━━\n` +
        `Всего: ${allTasks.length}`
      );
    });

    bot.command("report", async (ctx) => {
      const username = ctx.from?.username;
      if (!username) {
        await ctx.reply("❌ Установи username в Telegram");
        return;
      }
      const report = ctx.message.text.replace("/report", "").trim();
      if (!report) {
        await ctx.reply("❌ Напиши что сделал: /report Исправил баг на главной");
        return;
      }
      // Log the report
      const db2 = getDb();
      await db2.insert(chatMessages).values({
        chatId: String(ctx.chat?.id ?? ""),
        messageId: String(ctx.message.message_id),
        username,
        text: `[DAILY_REPORT] ${report}`,
        processed: true,
      });
      await ctx.reply(`📋 Отчёт принят, @${username}! Спасибо.`);
    });

    // ─── Text messages processing ────────────────────────────────
    bot.on(message("text"), async (ctx) => {
      // Skip commands
      if (ctx.message.text.startsWith("/")) return;

      const db2 = getDb();
      const chatId = String(ctx.chat.id);
      const username = ctx.from?.username ?? "unknown";
      const text = ctx.message.text;

      // Save message
      await db2.insert(chatMessages).values({
        chatId,
        messageId: String(ctx.message.message_id),
        username,
        userId: String(ctx.from?.id ?? ""),
        text,
        processed: false,
      });

      // Try to extract tasks if message looks like a task
      if (looksLikeTask(text)) {
        await tryExtractTasks(text, ctx, db2);
      }
    });

    // ─── Error handling ──────────────────────────────────────────
    bot.catch((err) => {
      console.error("[Bot] Error:", err);
    });

    // Start polling
    await bot.launch({ dropPendingUpdates: true });
    botInstance = bot;

    console.log("[Bot] Telegram bot started successfully");

    // Enable graceful stop
    process.once("SIGINT", () => bot.stop("SIGINT"));
    process.once("SIGTERM", () => bot.stop("SIGTERM"));

    return bot;
  } catch (err) {
    console.error("[Bot] Failed to start:", err);
    return null;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────

function looksLikeTask(text: string): boolean {
  const taskKeywords = [
    "нужно", "надо", "сделать", "сделай", "задача", "task",
    "todo", "срочно", "deadline", "срок", "завтра", "в пятницу",
    "доделать", "поправить", "исправить", "добавить", "обновить",
    "внедрить", "протестировать", "проверить", "написать", "создать",
  ];
  const lower = text.toLowerCase();
  return taskKeywords.some(kw => lower.includes(kw));
}

async function tryExtractTasks(text: string, ctx: Context, db: ReturnType<typeof getDb>) {
  try {
    const provider = await db.query.llmProviders.findFirst({
      where: eq(llmProviders.isDefault, true),
    }) ?? await db.query.llmProviders.findFirst({
      where: eq(llmProviders.isActive, true),
    });

    if (!provider) return;

    const prompt = `Extract tasks from this message. Return JSON array only:
[{"title":"...","assignee":"username or null","priority":"low|medium|high|urgent"}]

Message: "${text}"`;

    let response: string;
    if (provider.provider === "openai" || provider.provider === "custom") {
      const { default: OpenAI } = await import("openai");
      const client = new OpenAI({ apiKey: provider.apiKey ?? "", baseURL: provider.apiUrl ?? undefined });
      const resp = await client.chat.completions.create({
        model: provider.model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 500,
      });
      response = resp.choices[0]?.message?.content ?? "";
    } else {
      return; // Skip other providers for now
    }

    const cleaned = response.replace(/```json\n?|\n?```/g, "").trim();
    const extracted = JSON.parse(cleaned);
    if (!Array.isArray(extracted) || extracted.length === 0) return;

    let created = 0;
    for (const item of extracted) {
      if (!item.title) continue;
      const [newTask] = await db.insert(tasks).values({
        title: item.title,
        status: "todo",
        priority: item.priority ?? "medium",
        source: "telegram",
        sourceRef: ctx.from?.username ?? null,
      }).$returningId();
      created++;

      // Create reminder if deadline mentioned
      if (item.deadline) {
        const deadline = new Date(item.deadline);
        if (!isNaN(deadline.getTime())) {
          await db.insert(reminders).values({
            taskId: newTask.id,
            type: "deadline",
            message: `Дедлайн задачи "${item.title}"`,
            scheduledAt: deadline,
          });
        }
      }
    }

    if (created > 0) {
      await ctx.reply(`🤖 Автоматически создано задач: ${created}\nПосмотреть: /tasks`);
    }
  } catch {
    // Silently fail — don't spam chat with errors
  }
}

async function createTaskFromText(text: string, assignee: string | null) {
  const db = getDb();
  const [task] = await db.insert(tasks).values({
    title: text,
    status: "todo",
    priority: "medium",
    source: "telegram",
    sourceRef: assignee,
  }).$returningId();
  return { id: task.id, title: text };
}
