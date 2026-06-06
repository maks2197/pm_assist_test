import { getDb } from "../api/queries/connection";
import { kanbanColumns, achievements } from "./schema";

async function seed() {
  const db = getDb();
  console.log("Seeding database...");

  // Seed kanban columns
  const existingColumns = await db.query.kanbanColumns.findMany();
  if (existingColumns.length === 0) {
    await db.insert(kanbanColumns).values([
      { title: "To Do", order: 0, color: "#94A3B8" },
      { title: "In Progress", order: 1, color: "#3B82F6" },
      { title: "Review", order: 2, color: "#F59E0B" },
      { title: "Done", order: 3, color: "#10B981" },
    ]);
    console.log("  - Created default kanban columns");
  }

  // Seed achievements
  const existingAchievements = await db.query.achievements.findMany();
  if (existingAchievements.length === 0) {
    await db.insert(achievements).values([
      { name: "First Task", description: "Complete your first task", icon: "star", xpReward: 10, conditionType: "tasks_completed", conditionValue: 1 },
      { name: "Task Master", description: "Complete 10 tasks", icon: "trophy", xpReward: 50, conditionType: "tasks_completed", conditionValue: 10 },
      { name: "Speed Demon", description: "Complete 5 tasks in one day", icon: "zap", xpReward: 30, conditionType: "tasks_daily", conditionValue: 5 },
      { name: "Team Player", description: "Be assigned to 5 tasks", icon: "users", xpReward: 20, conditionType: "tasks_assigned", conditionValue: 5 },
    ]);
    console.log("  - Created default achievements");
  }

  console.log("Seed complete!");
}

seed().catch(console.error);
