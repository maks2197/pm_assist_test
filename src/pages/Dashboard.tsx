import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  Bot,
  MessageSquare,
  Mic,
  TrendingUp,
} from "lucide-react";

export default function Dashboard() {
  const { data: stats } = trpc.kanban.stats.useQuery();
  const { data: botStats } = trpc.bot.stats.useQuery();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your team's AI PM assistant</p>
      </div>

      {/* Kanban Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <ListTodo className="h-5 w-5 text-primary" />
              <span className="text-2xl font-bold">{stats?.total ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              In Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-yellow-500" />
              <span className="text-2xl font-bold">{stats?.inProgress ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <span className="text-2xl font-bold">{stats?.done ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Urgent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              <span className="text-2xl font-bold">{stats?.urgent ?? 0}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bot Stats */}
      <h2 className="text-lg font-semibold pt-2">Bot Activity</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Chat Messages
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{botStats?.totalMessages ?? 0}</span>
            <p className="text-xs text-muted-foreground">
              {botStats?.processedMessages ?? 0} processed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Bot className="h-4 w-4" />
              Tasks from Chat
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{botStats?.tasksFromChat ?? 0}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Mic className="h-4 w-4" />
              From Meetings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{botStats?.tasksFromMeeting ?? 0}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Completion Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-2xl font-bold">{stats?.completionRate ?? 0}%</span>
          </CardContent>
        </Card>
      </div>

      {/* Completion Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Task Completion</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="w-full bg-muted rounded-full h-3">
            <div
              className="bg-primary h-3 rounded-full transition-all duration-500"
              style={{ width: `${stats?.completionRate ?? 0}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            {stats?.done ?? 0} of {stats?.total ?? 0} tasks completed
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
