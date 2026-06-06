import { Link } from "react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/providers/trpc";
import {
  Columns3,
  Users,
  Activity,
  ArrowRight,
  Bot,
  Sparkles,
  Zap,
  Shield,
} from "lucide-react";

const features = [
  {
    title: "Kanban Board",
    description: "Manage tasks with your own kanban board. Create, move, and track tasks.",
    icon: Columns3,
    path: "/kanban",
    color: "text-purple-500",
  },
  {
    title: "Team Management",
    description: "Add team members, assign roles, track XP and achievements.",
    icon: Users,
    path: "/team",
    color: "text-blue-500",
  },
  {
    title: "AI-Powered Bot",
    description: "Telegram bot that reads chats, extracts tasks, and sends reminders.",
    icon: Bot,
    path: "/settings",
    color: "text-green-500",
  },
  {
    title: "Multi-LLM Support",
    description: "Connect OpenAI, Anthropic, Yandex GPT, or custom OpenAI-compatible APIs.",
    icon: Sparkles,
    path: "/settings",
    color: "text-yellow-500",
  },
  {
    title: "Diagnostics",
    description: "Check all connections: database, Telegram, LLM providers, webhooks.",
    icon: Activity,
    path: "/diagnostics",
    color: "text-red-500",
  },
  {
    title: "Admin Controls",
    description: "Role-based access, activity logs, bot configuration.",
    icon: Shield,
    path: "/settings",
    color: "text-indigo-500",
  },
];

export default function Home() {
  const { data: stats } = trpc.kanban.stats.useQuery();

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="text-center space-y-4 py-8">
        <div className="flex items-center justify-center gap-3">
          <Bot className="h-10 w-10 text-primary" />
          <h1 className="text-4xl font-bold">AI PM Assistant</h1>
        </div>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Your personal AI project manager. Reads Telegram chats, listens to meetings,
          manages kanban board, and sends proactive reminders — fully autonomously.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/kanban">
            <Button size="lg">
              <Columns3 className="h-4 w-4 mr-2" />
              Open Kanban
            </Button>
          </Link>
          <Link to="/diagnostics">
            <Button variant="outline" size="lg">
              <Activity className="h-4 w-4 mr-2" />
              Run Diagnostics
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Tasks", value: stats?.total ?? 0, icon: Zap },
          { label: "In Progress", value: stats?.inProgress ?? 0, icon: Activity },
          { label: "Completed", value: stats?.done ?? 0, icon: Shield },
          { label: "Completion", value: `${stats?.completionRate ?? 0}%`, icon: Sparkles },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4 text-center">
              <s.icon className="h-5 w-5 mx-auto mb-1 text-primary" />
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {features.map((f) => (
          <Link key={f.title} to={f.path}>
            <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer group">
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <f.icon className={`h-6 w-6 ${f.color}`} />
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <h3 className="font-semibold mt-3">{f.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{f.description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Setup Guide */}
      <Card className="bg-primary/5 border-primary/20">
        <CardHeader>
          <CardTitle className="text-lg">Quick Setup Guide</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>1. Go to <Link to="/settings" className="text-primary underline">Settings</Link> and add your Telegram bot token</p>
          <p>2. Add at least one <Link to="/settings" className="text-primary underline">LLM Provider</Link> (OpenAI, Anthropic, etc.)</p>
          <p>3. Add your <Link to="/team" className="text-primary underline">Team Members</Link> with Telegram usernames</p>
          <p>4. Run <Link to="/diagnostics" className="text-primary underline">Diagnostics</Link> to verify all connections</p>
          <p>5. Restart the server — bot will start automatically</p>
        </CardContent>
      </Card>
    </div>
  );
}
