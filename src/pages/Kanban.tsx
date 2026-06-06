import { useState } from "react";
import { trpc } from "@/providers/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

const priorityColors: Record<string, string> = {
  low: "bg-blue-500/10 text-blue-600",
  medium: "bg-yellow-500/10 text-yellow-600",
  high: "bg-orange-500/10 text-orange-600",
  urgent: "bg-red-500/10 text-red-600",
};

export default function Kanban() {
  const utils = trpc.useUtils();
  const { data: columns, isLoading } = trpc.kanban.listColumns.useQuery();
  const { data: team } = trpc.team.list.useQuery();
  const createTask = trpc.kanban.createTask.useMutation({
    onSuccess: () => {
      utils.kanban.listColumns.invalidate();
      utils.kanban.stats.invalidate();
      toast.success("Task created");
    },
  });
  const deleteTask = trpc.kanban.deleteTask.useMutation({
    onSuccess: () => {
      utils.kanban.listColumns.invalidate();
      utils.kanban.stats.invalidate();
      toast.success("Task deleted");
    },
  });
  const moveTask = trpc.kanban.moveTask.useMutation({
    onSuccess: () => utils.kanban.listColumns.invalidate(),
  });

  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    priority: "medium" as string,
    assigneeId: "",
    columnId: "",
  });

  const handleCreateTask = () => {
    if (!newTask.title.trim()) return;
    createTask.mutate({
      title: newTask.title,
      description: newTask.description,
      priority: newTask.priority as "low" | "medium" | "high" | "urgent",
      assigneeId: newTask.assigneeId ? parseInt(newTask.assigneeId) : null,
      columnId: newTask.columnId ? parseInt(newTask.columnId) : null,
    });
    setNewTask({ title: "", description: "", priority: "medium", assigneeId: "", columnId: "" });
    setNewTaskOpen(false);
  };

  if (isLoading) return <div className="text-muted-foreground">Loading board...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kanban Board</h1>
          <p className="text-muted-foreground">Manage your team's tasks</p>
        </div>
        <Dialog open={newTaskOpen} onOpenChange={setNewTaskOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              New Task
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Task</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <Input
                placeholder="Task title"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              />
              <Textarea
                placeholder="Description (optional)"
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              />
              <Select
                value={newTask.priority}
                onValueChange={(v) => setNewTask({ ...newTask, priority: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={newTask.assigneeId}
                onValueChange={(v) => setNewTask({ ...newTask, assigneeId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Assignee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                  {team?.map((m) => (
                    <SelectItem key={m.id} value={String(m.id)}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={newTask.columnId}
                onValueChange={(v) => setNewTask({ ...newTask, columnId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Column" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No column</SelectItem>
                  {columns?.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleCreateTask} className="w-full" disabled={!newTask.title.trim()}>
                Create Task
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Kanban columns */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns?.map((col) => (
          <div key={col.id} className="min-w-[300px] w-[300px] flex-shrink-0">
            <div className="flex items-center gap-2 mb-3">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: col.color ?? "#7C3AED" }}
              />
              <h3 className="font-semibold text-sm">{col.title}</h3>
              <Badge variant="secondary" className="text-xs">
                {col.tasks?.length ?? 0}
              </Badge>
            </div>

            <div className="space-y-2">
              {col.tasks?.map((task) => (
                <Card
                  key={task.id}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => {
                    // Quick status cycle
                    const statuses = ["todo", "in_progress", "review", "done"] as const;
                    const idx = statuses.indexOf(task.status as typeof statuses[number]);
                    const next = statuses[(idx + 1) % statuses.length];
                    moveTask.mutate({ id: task.id, columnId: col.id, status: next });
                    toast.info(`Moved to ${next}`);
                  }}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {task.description}
                          </p>
                        )}
                        <div className="flex items-center gap-1 mt-2 flex-wrap">
                          <Badge
                            variant="secondary"
                            className={`text-[10px] ${priorityColors[task.priority ?? "medium"]}`}
                          >
                            {task.priority}
                          </Badge>
                          {task.assignee && (
                            <span className="text-[10px] text-muted-foreground">
                              @{task.assignee.telegramUsername ?? task.assignee.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTask.mutate({ id: task.id });
                        }}
                      >
                        <Trash2 className="h-3 w-3 text-muted-foreground" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
