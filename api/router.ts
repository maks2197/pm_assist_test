import { authRouter } from "./auth-router";
import { createRouter, publicQuery } from "./middleware";
import { kanbanRouter } from "./routers/kanban";
import { teamRouter } from "./routers/team";
import { settingsRouter } from "./routers/settings";
import { llmRouter } from "./routers/llm";
import { diagnosticsRouter } from "./routers/diagnostics";
import { botRouter } from "./routers/bot";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  kanban: kanbanRouter,
  team: teamRouter,
  settings: settingsRouter,
  llm: llmRouter,
  diagnostics: diagnosticsRouter,
  bot: botRouter,
});

export type AppRouter = typeof appRouter;
