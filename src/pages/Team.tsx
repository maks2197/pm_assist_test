import { useState } from "react";
import { trpc } from "@/providers/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Trash2, Edit, UserPlus } from "lucide-react";
import { toast } from "sonner";

const roleLabels: Record<string, string> = {
  admin: "Admin",
  developer: "Developer",
  designer: "Designer",
  manager: "Manager",
  analyst: "Analyst",
  tester: "Tester",
  other: "Other",
};

const roleColors: Record<string, string> = {
  admin: "bg-red-500/10 text-red-600",
  developer: "bg-blue-500/10 text-blue-600",
  designer: "bg-pink-500/10 text-pink-600",
  manager: "bg-purple-500/10 text-purple-600",
  analyst: "bg-green-500/10 text-green-600",
  tester: "bg-yellow-500/10 text-yellow-600",
  other: "bg-gray-500/10 text-gray-600",
};

export default function Team() {
  const utils = trpc.useUtils();
  const { data: members } = trpc.team.list.useQuery();
  const create = trpc.team.create.useMutation({
    onSuccess: () => {
      utils.team.list.invalidate();
      toast.success("Member added");
    },
  });
  const update = trpc.team.update.useMutation({
    onSuccess: () => {
      utils.team.list.invalidate();
      toast.success("Member updated");
    },
  });
  const remove = trpc.team.delete.useMutation({
    onSuccess: () => {
      utils.team.list.invalidate();
      toast.success("Member removed");
    },
  });
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    telegramUsername: "",
    role: "developer" as string,
    email: "",
    skills: "",
  });

  const reset = () => {
    setForm({ name: "", telegramUsername: "", role: "developer", email: "", skills: "" });
    setEditId(null);
  };

  const handleSubmit = () => {
    if (!form.name.trim()) return;
    if (editId) {
      update.mutate({
        id: editId,
        name: form.name,
        telegramUsername: form.telegramUsername || undefined,
        role: form.role as "admin" | "developer" | "designer" | "manager" | "analyst" | "tester" | "other",
        email: form.email || undefined,
        skills: form.skills || undefined,
      });
    } else {
      create.mutate({
        name: form.name,
        telegramUsername: form.telegramUsername || undefined,
        role: form.role as "admin" | "developer" | "designer" | "manager" | "analyst" | "tester" | "other",
        email: form.email || undefined,
        skills: form.skills || undefined,
      });
    }
    reset();
    setOpen(false);
  };

  const startEdit = (m: NonNullable<typeof members>[0]) => {
    setForm({
      name: m.name,
      telegramUsername: m.telegramUsername ?? "",
      role: m.role,
      email: m.email ?? "",
      skills: m.skills ?? "",
    });
    setEditId(m.id);
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Team</h1>
          <p className="text-muted-foreground">Manage team members and roles</p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); setOpen(v); }}>
          <DialogTrigger asChild>
            <Button size="sm">
              <UserPlus className="h-4 w-4 mr-1" />
              Add Member
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editId ? "Edit Member" : "Add Team Member"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              <Input placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input placeholder="Telegram @username" value={form.telegramUsername} onChange={(e) => setForm({ ...form, telegramUsername: e.target.value })} />
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue placeholder="Role" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(roleLabels).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <Input placeholder="Skills (comma separated)" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
              <Button onClick={handleSubmit} className="w-full" disabled={!form.name.trim()}>
                {editId ? "Update" : "Add"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {members?.map((m) => (
          <Card key={m.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {m.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium">{m.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.telegramUsername ? `@${m.telegramUsername}` : m.email ?? "No contact"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(m)}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => remove.mutate({ id: m.id })}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <Badge variant="secondary" className={`text-xs ${roleColors[m.role]}`}>
                  {roleLabels[m.role]}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Lvl {m.level}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {m.xp} XP
                </Badge>
              </div>

              {m.skills && (
                <p className="text-xs text-muted-foreground mt-2">{m.skills}</p>
              )}

              {!m.isActive && (
                <Badge variant="destructive" className="text-xs mt-2">Inactive</Badge>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
