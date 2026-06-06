import { relations } from "drizzle-orm";
import {
  kanbanColumns,
  tasks,
  teamMembers,
  meetings,
  meetingTasks,
  reminders,
  achievements,
  memberAchievements,
} from "./schema";

export const kanbanColumnsRelations = relations(kanbanColumns, ({ many }) => ({
  tasks: many(tasks),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  column: one(kanbanColumns, {
    fields: [tasks.columnId],
    references: [kanbanColumns.id],
  }),
  assignee: one(teamMembers, {
    fields: [tasks.assigneeId],
    references: [teamMembers.id],
  }),
}));

export const teamMembersRelations = relations(teamMembers, ({ many }) => ({
  tasks: many(tasks),
  reminders: many(reminders),
  achievements: many(memberAchievements),
}));

export const meetingsRelations = relations(meetings, ({ many }) => ({
  extractedTasks: many(meetingTasks),
}));

export const meetingTasksRelations = relations(meetingTasks, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingTasks.meetingId],
    references: [meetings.id],
  }),
  task: one(tasks, {
    fields: [meetingTasks.taskId],
    references: [tasks.id],
  }),
}));

export const remindersRelations = relations(reminders, ({ one }) => ({
  task: one(tasks, {
    fields: [reminders.taskId],
    references: [tasks.id],
  }),
  teamMember: one(teamMembers, {
    fields: [reminders.teamMemberId],
    references: [teamMembers.id],
  }),
}));

export const achievementsRelations = relations(achievements, ({ many }) => ({
  members: many(memberAchievements),
}));

export const memberAchievementsRelations = relations(memberAchievements, ({ one }) => ({
  member: one(teamMembers, {
    fields: [memberAchievements.memberId],
    references: [teamMembers.id],
  }),
  achievement: one(achievements, {
    fields: [memberAchievements.achievementId],
    references: [achievements.id],
  }),
}));
